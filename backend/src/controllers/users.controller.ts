import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../db/pool';
import { accountJson, parseAccountBody, publicUser, ROLES } from '../services/auth.service';
import type { Role, UserRow } from '../types';
import { asDbError } from '../types';

function accountId(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ errors: ['Invalid account'] });
    return null;
  }
  return id;
}

// R — Read (all)
export async function listUsers(_req: Request, res: Response) {
  try {
    const { rows } = await pool.query<UserRow>(
      `SELECT * FROM users ORDER BY CASE role WHEN 'admin' THEN 0 ELSE 1 END, full_name`
    );
    res.json(rows.map(accountJson));
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
}

// C — Create
export async function createUser(req: Request, res: Response) {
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
}

// U — Update (password)
export async function setUserPassword(req: Request, res: Response) {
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
}

// U — Update (role)
export async function setUserRole(req: Request, res: Response) {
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
}

// U — Update
export async function updateUser(req: Request, res: Response) {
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
}

// D — Delete
export async function deleteUser(req: Request, res: Response) {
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
}
