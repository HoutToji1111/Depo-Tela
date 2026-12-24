import type { NextFunction, Request, Response } from 'express';
import pool from '../db/pool';
import type { Role } from '../types';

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

export function adminOnly(message: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.session.user?.role !== 'admin') return res.status(403).json({ errors: [message] });
    next();
  };
}

export function noStore(_req: Request, res: Response, next: NextFunction) {
  res.set('Cache-Control', 'no-store');
  next();
}
