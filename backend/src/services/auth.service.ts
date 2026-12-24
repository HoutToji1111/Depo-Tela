import crypto from 'crypto';
import type { Request } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../db/pool';
import type { Role, SessionUser, UserRow } from '../types';
import { asDbError } from '../types';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const ROLES: Role[] = ['admin', 'operation'];

let dummyHash: string | null = null;

export function getDummyHash() {
  return dummyHash || '';
}

export function baseUrl() {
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

export function accountJson(row: UserRow) {
  return { ...publicUser(row), createdAt: row.created_at };
}

export function parseAccountBody(body: Record<string, unknown> | undefined, { requirePassword } = { requirePassword: false }) {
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

export function startSession(req: Request, row: UserRow) {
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

export function sameState(a: unknown, b: unknown) {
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

export async function findOrCreateGoogleUser(profile: { email?: string; email_verified?: boolean; sub?: string; name?: string }) {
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
