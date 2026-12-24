import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../db/pool';
import { EMAIL_RE, getDummyHash, publicUser, startSession } from '../services/auth.service';
import type { Role, UserRow } from '../types';
import { asDbError } from '../types';

export function getAuthConfig(_req: Request, res: Response) {
  res.json({
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  });
}

export async function getMe(req: Request, res: Response) {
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
}

export async function register(req: Request, res: Response) {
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
}

export async function login(req: Request, res: Response) {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  try {
    const { rows } = await pool.query<UserRow>('SELECT * FROM users WHERE email = $1', [email]);
    const user = rows[0];
    if (!user) {
      await bcrypt.compare(password, getDummyHash() || '');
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
}

export function logoutPage(req: Request, res: Response) {
  req.session.destroy(() => {
    res.clearCookie('sid', { path: '/' });
    res.redirect('/');
  });
}

export function logout(req: Request, res: Response) {
  req.session.destroy(() => {
    res.clearCookie('sid', { path: '/' });
    res.json({ ok: true });
  });
}
