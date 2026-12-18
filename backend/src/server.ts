import path from 'path';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import session from 'express-session';
import signature from 'cookie-signature';
import connectPgSimple from 'connect-pg-simple';
import { createProxyMiddleware } from 'http-proxy-middleware';
import pool from './db';
import crudRouter from './crud';
import { teacherDto, classDto, studentDto, attendanceDto, GENDERS, STATUSES } from './dto';
import {
  authRouter,
  googleRouter,
  usersRouter,
  requireAuth,
  requireAdmin,
  requirePage,
  requireAdminPage,
  ensureReady,
} from './auth';
import { renderHistoryPage, listHistory } from './history';
import { ensurePendingTable, renderApprovalsPage, listApprovals, approvePending, rejectPending, clearPending, clearReviewed } from './approvals';

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

const sessionSecret = process.env.SESSION_SECRET || 'dev-only-change-me';
const PgSession = connectPgSimple(session);

app.use((req, _res, next) => {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    let sid = auth.slice(7);
    if (!sid.startsWith('s:')) sid = 's:' + signature.sign(sid, sessionSecret);
    const cookie = 'sid=' + encodeURIComponent(sid);
    req.headers.cookie = req.headers.cookie ? `${req.headers.cookie}; ${cookie}` : cookie;
  }
  next();
});

if (!process.env.SESSION_SECRET) {
  console.warn('SESSION_SECRET is not set. Set one in .env before sharing this app.');
}

app.use(session({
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
}));

app.use('/api/auth', authRouter);
app.use('/auth', googleRouter);
app.use('/api', requireAuth);

app.use('/api/users', usersRouter);
app.use('/api/teachers', crudRouter(teacherDto));
app.use('/api/classes', crudRouter(classDto));
app.use('/api/students', crudRouter(studentDto));
app.use('/api/attendance', crudRouter(attendanceDto));

app.get('/api/options', async (_req, res) => {
  try {
    const [teachers, classes, students] = await Promise.all([
      pool.query('SELECT id, full_name AS label FROM teachers ORDER BY full_name'),
      pool.query('SELECT id, name AS label FROM classes ORDER BY name'),
      pool.query('SELECT id, full_name AS label FROM students ORDER BY full_name'),
    ]);
    res.json({
      genders: GENDERS,
      statuses: STATUSES,
      teachers: teachers.rows,
      classes: classes.rows,
      students: students.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('sid', { path: '/' });
    res.redirect('/');
  });
});

app.get('/api/history', requireAdmin, listHistory);
app.get('/api/approvals', listApprovals);
app.post('/api/approvals/clear', requireAdmin, clearReviewed);
app.post('/api/approvals/:id/approve', requireAdmin, approvePending);
app.post('/api/approvals/:id/reject', requireAdmin, rejectPending);
app.post('/api/approvals/:id/clear', requireAdmin, clearPending);

app.get('/history', requirePage, requireAdminPage, renderHistoryPage);
app.get('/approvals', requirePage, renderApprovalsPage);
app.post('/approvals/clear', requirePage, requireAdminPage, clearReviewed);
app.post('/approvals/:id/approve', requirePage, requireAdminPage, approvePending);
app.post('/approvals/:id/reject', requirePage, requireAdminPage, rejectPending);
app.post('/approvals/:id/clear', requirePage, requireAdminPage, clearPending);

const appProxy = process.env.APP_PROXY || 'http://127.0.0.1:8081';
app.use(createProxyMiddleware({
  target: appProxy,
  changeOrigin: true,
  ws: true,
  on: {
    error(_err, _req, res) {
      if (!res || !('writeHead' in res)) return;
      const response = res as { headersSent?: boolean; writeHead: (code: number, headers: Record<string, string>) => void; end: (body: string) => void };
      if (response.headersSent) return;
      response.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end('<p>Student System API is up. The app is still starting — wait a few seconds and refresh.</p>');
    },
  },
}));

ensureReady()
  .then(() => ensurePendingTable())
  .then(() => {
    const PORT = Number(process.env.PORT || 3005);
    app.listen(PORT, () => {
      console.log(`API http://localhost:${PORT}`);
      console.log(`App http://localhost:${PORT} (proxied from ${appProxy})`);
    });
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
