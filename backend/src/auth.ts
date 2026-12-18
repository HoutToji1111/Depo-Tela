import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import pool from './db';
import type { Role, SessionUser, UserRow } from './types';
import { asDbError } from './types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES: Role[] = ['admin', 'operation'];

let dummyHash: string | null = null;

function baseUrl() {
  return (process.env.APP_URL || `http://localhost:${process.env.PORT || 3005}`).replace(/\/$/, '');
}

export function publicUser(row: UserRow): SessionUser {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    hasPassword: Boolean(row.password_hash),
    google: Boolean(row.google_id),
  };
}

function accountJson(row: UserRow) {
  return { ...publicUser(row), createdAt: row.created_at };
}

function parseAccountBody(body: Record<string, unknown> | undefined, { requirePassword } = { requirePassword: false }) {
  const fullName = String(body?.fullName || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  const role = (body?.role || 'operation') as Role;
  const errors: string[] = [];
  if (!fullName) errors.push('Full name is required');
  if (fullName.length > 100) errors.push('Full name must be at most 100 characters');
  if (!EMAIL_RE.test(email)) errors.push('Email is not a valid email');
  if (!ROLES.includes(role)) errors.push('Role must be admin or operation');
  if (requirePassword || password) {
    if (password.length < 8) errors.push('Password must be at least 8 characters');
    if (password.length > 72) errors.push('Password must be at most 72 characters');
  }
  return { value: { fullName, email, password, role }, errors };
}

function startSession(req: Request, row: UserRow) {
  return new Promise<{ user: SessionUser; sessionId: string }>((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.user = publicUser(row);
      req.session.save((saveErr) => {
        if (saveErr) return reject(saveErr);
        resolve({ user: req.session.user!, sessionId: req.sessionID });
      });
    });
  });
}

function sameState(a: unknown, b: unknown) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  if (left.length === 0 || left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export async function ensureReady() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id            SERIAL PRIMARY KEY,
      full_name     VARCHAR(100) NOT NULL,
      email         VARCHAR(120) NOT NULL UNIQUE,
      password_hash TEXT,
      google_id     VARCHAR(255) UNIQUE,
      role          VARCHAR(12) NOT NULL DEFAULT 'operation' CHECK (role IN ('admin', 'operation')),
      created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
      CONSTRAINT users_email_lower CHECK (email = lower(email)),
      CONSTRAINT users_has_login CHECK (password_hash IS NOT NULL OR google_id IS NOT NULL)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "session" (
      "sid" varchar NOT NULL PRIMARY KEY,
      "sess" json NOT NULL,
      "expire" timestamp(6) NOT NULL
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire")');

  await pool.query(`
    DO $$
    DECLARE r record;
    BEGIN
      FOR r IN
        SELECT conname FROM pg_constraint
        WHERE conrelid = 'users'::regclass AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%role%'
          AND conname NOT IN ('users_email_lower', 'users_has_login')
      LOOP
        EXECUTE 'ALTER TABLE users DROP CONSTRAINT ' || quote_ident(r.conname);
      END LOOP;
    END $$
  `);
  await pool.query(`UPDATE users SET role = 'operation' WHERE role = 'user'`);
  await pool.query(`ALTER TABLE users ALTER COLUMN role SET DEFAULT 'operation'`);
  await pool.query(`ALTER TABLE users ALTER COLUMN role TYPE VARCHAR(12)`);
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'operation'));
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `);

  dummyHash = await bcrypt.hash('dummy-password', 10);

  const { rows } = await pool.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM users');
  if (rows[0].n > 0) return;

  const email = String(process.env.ADMIN_EMAIL || 'admin@school.edu').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || 'Admin123!');
  if (!EMAIL_RE.test(email)) throw new Error('ADMIN_EMAIL is not a valid email');
  if (password.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters');

  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role) VALUES ('Admin', $1, $2, 'admin')`,
    [email, hash]
  );
  console.log(`Created admin account: ${email}`);
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.user) return res.status(401).json({ errors: ['Please sign in'] });
  try {
    const { rows } = await pool.query<{ id: number; role: Role }>('SELECT id, role FROM users WHERE id = $1', [req.session.user.id]);
    if (!rows.length) {
      return req.session.destroy(() => {
        res.clearCookie('sid', { path: '/' });
        res.status(401).json({ errors: ['Please sign in'] });
      });
    }
    if (req.session.user.role !== rows[0].role) req.session.user.role = rows[0].role;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
}

export async function requirePage(req: Request, res: Response, next: NextFunction) {
  if (!req.session.user) return res.redirect('/');
  try {
    const { rows } = await pool.query<{ id: number; role: Role }>('SELECT id, role FROM users WHERE id = $1', [req.session.user.id]);
    if (!rows.length) {
      return req.session.destroy(() => {
        res.clearCookie('sid', { path: '/' });
        res.redirect('/');
      });
    }
    if (req.session.user.role !== rows[0].role) req.session.user.role = rows[0].role;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
}

export function requireAdminPage(req: Request, res: Response, next: NextFunction) {
  if (req.session.user?.role !== 'admin') return res.redirect('/');
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.session.user?.role !== 'admin') {
    return res.status(403).json({ errors: ['Only an admin can do that'] });
  }
  next();
}

async function findOrCreateGoogleUser(profile: { email?: string; email_verified?: boolean; sub?: string; name?: string }) {
  const email = String(profile.email || '').trim().toLowerCase();
  if (!email || profile.email_verified !== true) {
    throw new Error('Google did not share a verified email');
  }
  const googleId = String(profile.sub || '');
  if (!googleId) throw new Error('Google sign-in failed. Please try again.');
  const name = String(profile.name || email).trim().slice(0, 100) || email;

  const found = await pool.query<UserRow>(
    'SELECT * FROM users WHERE google_id = $1 OR email = $2',
    [googleId, email]
  );
  if (found.rows.length) {
    const user = found.rows[0];
    if (user.google_id && user.google_id !== googleId) {
      throw new Error('This email is already linked to a different Google account');
    }
    if (!user.google_id) {
      await pool.query('UPDATE users SET google_id = $1 WHERE id = $2', [googleId, user.id]);
      user.google_id = googleId;
    }
    return user;
  }

  const count = await pool.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM users');
  const role: Role = count.rows[0].n === 0 ? 'admin' : 'operation';
  try {
    const ins = await pool.query<UserRow>(
      `INSERT INTO users (full_name, email, google_id, role) VALUES ($1, $2, $3, $4) RETURNING *`,
      [name, email, googleId, role]
    );
    return ins.rows[0];
  } catch (err) {
    const error = asDbError(err);
    if (error.code !== '23505') throw err;
    const again = await pool.query<UserRow>('SELECT * FROM users WHERE google_id = $1 OR email = $2', [googleId, email]);
    if (!again.rows.length) throw err;
    return again.rows[0];
  }
}

export const authRouter = express.Router();
authRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

authRouter.get('/config', (_req, res) => {
  res.json({
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  });
});

authRouter.get('/me', async (req, res) => {
  if (!req.session.user) return res.json({ user: null, sessionId: null });
  try {
    const { rows } = await pool.query<UserRow>('SELECT * FROM users WHERE id = $1', [req.session.user.id]);
    if (!rows.length) {
      return req.session.destroy(() => {
        res.clearCookie('sid', { path: '/' });
        res.json({ user: null });
      });
    }
    req.session.user = publicUser(rows[0]);
    res.json({ user: req.session.user, sessionId: req.sessionID });
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
});

authRouter.post('/register', async (req, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const errors: string[] = [];
  if (!fullName) errors.push('Full name is required');
  if (fullName.length > 100) errors.push('Full name must be at most 100 characters');
  if (!EMAIL_RE.test(email)) errors.push('Email is not a valid email');
  if (password.length < 8) errors.push('Password must be at least 8 characters');
  if (password.length > 72) errors.push('Password must be at most 72 characters');
  if (errors.length) return res.status(400).json({ errors });

  try {
    const count = await pool.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM users');
    const role: Role = count.rows[0].n === 0 ? 'admin' : 'operation';
    const hash = await bcrypt.hash(password, 10);
    const ins = await pool.query<UserRow>(
      `INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING *`,
      [fullName, email, hash, role]
    );
    res.status(201).json(await startSession(req, ins.rows[0]));
  } catch (err) {
    if (asDbError(err).code === '23505') return res.status(409).json({ errors: ['An account with this email already exists.'] });
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
});

authRouter.post('/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  try {
    const { rows } = await pool.query<UserRow>('SELECT * FROM users WHERE email = $1', [email]);
    const user = rows[0];
    if (!user) {
      await bcrypt.compare(password, dummyHash || '');
      return res.status(401).json({ errors: ['Email or password is incorrect'] });
    }
    if (!user.password_hash) {
      return res.status(400).json({ errors: ['This account uses Google sign-in.'] });
    }
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ errors: ['Email or password is incorrect'] });
    res.json(await startSession(req, user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
});

authRouter.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('sid', { path: '/' });
    res.json({ ok: true });
  });
});

export const googleRouter = express.Router();

googleRouter.get('/google', (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.redirect('/?authError=' + encodeURIComponent(
      'Google sign-in is not configured yet. Add the client ID and secret to .env and restart.'
    ));
  }
  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: `${baseUrl()}/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  req.session.save((err) => {
    if (err) {
      console.error(err);
      return res.redirect('/?authError=' + encodeURIComponent('Could not start Google sign-in'));
    }
    res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + params.toString());
  });
});

googleRouter.get('/google/callback', async (req, res) => {
  const fail = (message: string) => res.redirect('/?authError=' + encodeURIComponent(message));
  try {
    if (req.query.error) {
      return fail(req.query.error === 'access_denied' ? 'Google sign-in was cancelled' : 'Google sign-in was rejected');
    }
    if (!req.query.code || !sameState(req.query.state, req.session.oauthState)) {
      return fail('Google sign-in failed. Please try again.');
    }
    delete req.session.oauthState;

    const body = new URLSearchParams({
      code: String(req.query.code),
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirect_uri: `${baseUrl()}/auth/google/callback`,
      grant_type: 'authorization_code',
    });
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const token = await tokenRes.json() as { access_token?: string; error_description?: string };
    if (!tokenRes.ok) throw new Error(token.error_description || 'Google sign-in was rejected');

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    const profile = await profileRes.json() as { email?: string; email_verified?: boolean; sub?: string; name?: string };
    if (!profileRes.ok) throw new Error('Could not read the Google account');

    const row = await findOrCreateGoogleUser(profile);
    await startSession(req, row);
    res.redirect('/');
  } catch (err) {
    console.error('Google sign-in failed:', err instanceof Error ? err.message : err);
    fail('Google sign-in failed. Please try again.');
  }
});

export const usersRouter = express.Router();
usersRouter.use((req, res, next) => {
  if (req.session.user?.role !== 'admin') {
    return res.status(403).json({ errors: ['Only an admin can manage accounts'] });
  }
  next();
});

usersRouter.get('/', async (_req, res) => {
  try {
    const { rows } = await pool.query<UserRow>(
      `SELECT * FROM users ORDER BY CASE role WHEN 'admin' THEN 0 ELSE 1 END, full_name`
    );
    res.json(rows.map(accountJson));
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
});

usersRouter.post('/', async (req, res) => {
  const { value, errors } = parseAccountBody(req.body, { requirePassword: true });
  if (errors.length) return res.status(400).json({ errors });
  try {
    const hash = await bcrypt.hash(value.password, 10);
    const ins = await pool.query<UserRow>(
      `INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING *`,
      [value.fullName, value.email, hash, value.role]
    );
    res.status(201).json(accountJson(ins.rows[0]));
  } catch (err) {
    if (asDbError(err).code === '23505') return res.status(409).json({ errors: ['An account with this email already exists.'] });
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
});

function accountId(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ errors: ['Invalid account'] });
    return null;
  }
  return id;
}

usersRouter.put('/:id/password', async (req, res) => {
  const id = accountId(req, res);
  if (id == null) return;
  const password = String(req.body?.password || '');
  if (password.length < 8) return res.status(400).json({ errors: ['Password must be at least 8 characters'] });
  if (password.length > 72) return res.status(400).json({ errors: ['Password must be at most 72 characters'] });

  try {
    const cur = await pool.query('SELECT id FROM users WHERE id = $1', [id]);
    if (!cur.rows.length) return res.status(404).json({ errors: ['Account not found'] });
    const hash = await bcrypt.hash(password, 10);
    const updated = await pool.query<UserRow>(
      'UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING *',
      [hash, id]
    );
    res.json(accountJson(updated.rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
});

usersRouter.put('/:id/role', async (req, res) => {
  const id = accountId(req, res);
  if (id == null) return;
  const role = req.body?.role as Role;
  if (!ROLES.includes(role)) return res.status(400).json({ errors: ['Role must be admin or operation'] });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query<UserRow>('SELECT * FROM users WHERE id = $1 FOR UPDATE', [id]);
    if (!cur.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ errors: ['Account not found'] });
    }
    if (cur.rows[0].role === 'admin' && role === 'operation') {
      const admins = await client.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin'`);
      if (admins.rows[0].n <= 1) {
        await client.query('ROLLBACK');
        return res.status(400).json({ errors: ['There must be at least one admin'] });
      }
    }
    const updated = await client.query<UserRow>('UPDATE users SET role = $1 WHERE id = $2 RETURNING *', [role, id]);
    await client.query('COMMIT');
    if (req.session.user!.id === id) req.session.user!.role = role;
    res.json(accountJson(updated.rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  } finally {
    client.release();
  }
});

usersRouter.put('/:id', async (req, res) => {
  const id = accountId(req, res);
  if (id == null) return;
  const { value, errors } = parseAccountBody(req.body, { requirePassword: false });
  if (errors.length) return res.status(400).json({ errors });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query<UserRow>('SELECT * FROM users WHERE id = $1 FOR UPDATE', [id]);
    if (!cur.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ errors: ['Account not found'] });
    }
    if (cur.rows[0].role === 'admin' && value.role === 'operation') {
      const admins = await client.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin'`);
      if (admins.rows[0].n <= 1) {
        await client.query('ROLLBACK');
        return res.status(400).json({ errors: ['There must be at least one admin'] });
      }
    }
    const params: Array<string | number> = [value.fullName, value.email, value.role, id];
    let sql = `UPDATE users SET full_name = $1, email = $2, role = $3`;
    if (value.password) {
      params.splice(3, 0, await bcrypt.hash(value.password, 10));
      sql += `, password_hash = $4 WHERE id = $5`;
    } else {
      sql += ` WHERE id = $4`;
    }
    const updated = await client.query<UserRow>(sql + ' RETURNING *', params);
    await client.query('COMMIT');
    if (req.session.user!.id === id) req.session.user = publicUser(updated.rows[0]);
    res.json(accountJson(updated.rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    if (asDbError(err).code === '23505') return res.status(409).json({ errors: ['An account with this email already exists.'] });
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  } finally {
    client.release();
  }
});

usersRouter.delete('/:id', async (req, res) => {
  const id = accountId(req, res);
  if (id == null) return;
  if (req.session.user!.id === id) {
    return res.status(400).json({ errors: ['You cannot delete your own account'] });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query<UserRow>('SELECT * FROM users WHERE id = $1 FOR UPDATE', [id]);
    if (!cur.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ errors: ['Account not found'] });
    }
    if (cur.rows[0].role === 'admin') {
      const admins = await client.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin'`);
      if (admins.rows[0].n <= 1) {
        await client.query('ROLLBACK');
        return res.status(400).json({ errors: ['There must be at least one admin'] });
      }
    }
    await client.query('DELETE FROM users WHERE id = $1', [id]);
    await client.query('COMMIT');
    res.json({ deleted: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  } finally {
    client.release();
  }
});
