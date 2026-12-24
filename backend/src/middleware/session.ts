import '../config/env';
import type { NextFunction, Request, Response } from 'express';
import session from 'express-session';
import signature from 'cookie-signature';
import connectPgSimple from 'connect-pg-simple';
import pool from '../db/pool';

const sessionSecret = process.env.SESSION_SECRET || 'dev-only-change-me';

if (!process.env.SESSION_SECRET) {
  console.warn('SESSION_SECRET is not set. Set one in .env before sharing this app.');
}

// The mobile app sends "Authorization: Bearer <session id>" instead of a cookie.
export function bearerToCookie(req: Request, _res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    let sid = auth.slice(7);
    if (!sid.startsWith('s:')) sid = 's:' + signature.sign(sid, sessionSecret);
    const cookie = 'sid=' + encodeURIComponent(sid);
    req.headers.cookie = req.headers.cookie ? `${req.headers.cookie}; ${cookie}` : cookie;
  }
  next();
}

const PgSession = connectPgSimple(session);

export const sessionMiddleware = session({
  store: new PgSession({ pool, tableName: 'session', createTableIfMissing: false }),
  name: 'sid',
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: (process.env.APP_URL || '').startsWith('https'),
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  },
});
