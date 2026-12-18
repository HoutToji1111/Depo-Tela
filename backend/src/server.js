const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const express = require('express');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const pool = require('./db');
const crudRouter = require('./crud');
const { teacherDto, classDto, studentDto, attendanceDto, GENDERS, STATUSES } = require('./dto');
const { authRouter, googleRouter, usersRouter, requireAuth, requirePage, requireAdminPage, ensureReady } = require('./auth');
const { renderHistoryPage } = require('./history');
const { ensurePendingTable, renderApprovalsPage, approvePending, rejectPending } = require('./approvals');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

if (!process.env.SESSION_SECRET) {
  console.warn('SESSION_SECRET is not set. Set one in .env before sharing this app.');
}

app.use(session({
  store: new PgSession({ pool, tableName: 'session', createTableIfMissing: false }),
  name: 'sid',
  secret: process.env.SESSION_SECRET || 'dev-only-change-me',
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

// Public sign-in routes come before requireAuth. Order matters.
app.use('/api/auth', authRouter);
app.use('/auth', googleRouter);
app.use('/api', requireAuth);

app.use('/api/users', usersRouter);
app.use('/api/teachers', crudRouter(teacherDto));
app.use('/api/classes', crudRouter(classDto));
app.use('/api/students', crudRouter(studentDto));
app.use('/api/attendance', crudRouter(attendanceDto));

app.get('/api/options', async (req, res) => {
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

app.get('/history', requirePage, requireAdminPage, renderHistoryPage);
app.get('/approvals', requirePage, renderApprovalsPage);
app.post('/approvals/:id/approve', requirePage, requireAdminPage, approvePending);
app.post('/approvals/:id/reject', requirePage, requireAdminPage, rejectPending);

app.use(express.static(path.join(__dirname, '..', '..', 'frontend')));

ensureReady()
  .then(() => ensurePendingTable())
  .then(() => {
    const PORT = process.env.PORT || 3005;
    app.listen(PORT, () => console.log(`Open http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
