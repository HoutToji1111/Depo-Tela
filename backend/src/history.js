const pool = require('./db');

const ENTITIES = [
  { value: 'student', label: 'Students' },
  { value: 'teacher', label: 'Teachers' },
  { value: 'class', label: 'Classes' },
  { value: 'attendance', label: 'Attendance' },
];

const ENTITY_LABEL = {
  student: 'Student',
  teacher: 'Teacher',
  class: 'Class',
  attendance: 'Attendance',
};

const FIELD_LABEL = {
  full_name: 'Name',
  email: 'Email',
  phone: 'Phone',
  name: 'Class',
  room: 'Room',
  teacher_id: 'Teacher',
  gender: 'Gender',
  dob: 'Date of birth',
  class_id: 'Class',
  student_id: 'Student',
  date: 'Date',
  status: 'Status',
};

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function display(value) {
  if (value == null || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

const SKIP_FIELDS = new Set(['id', 'teacher_name', 'class_name', 'student_name']);

function fieldEntries(obj, { skipEmpty = false } = {}) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
  return Object.entries(obj).filter(([key, value]) => {
    if (SKIP_FIELDS.has(key)) return false;
    if (skipEmpty && (value == null || value === '')) return false;
    return true;
  });
}

function formatDetails(action, details) {
  if (action === 'UPDATE' && details && typeof details === 'object' && details.before && details.after) {
    const lines = [];
    const keys = new Set([...Object.keys(details.before), ...Object.keys(details.after)]);
    for (const key of keys) {
      if (SKIP_FIELDS.has(key)) continue;
      const before = details.before[key];
      const after = details.after[key];
      if (String(before ?? '') === String(after ?? '')) continue;
      lines.push(`${FIELD_LABEL[key] || key}: ${display(before)} → ${display(after)}`);
    }
    return lines.length ? lines : ['Saved with no field changes'];
  }
  return fieldEntries(details, { skipEmpty: true }).map(([key, value]) => `${FIELD_LABEL[key] || key}: ${display(value)}`);
}

function formatPayload(action, payload) {
  if (!payload || typeof payload !== 'object') return [];
  if (action === 'CREATE') return formatDetails('CREATE', payload.after || payload);
  if (action === 'DELETE') return formatDetails('DELETE', payload.before || payload);
  return formatDetails('UPDATE', payload);
}

function roleLabel(role) {
  return role === 'admin' ? 'Admin' : 'Operation';
}

function formatWhen(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function navHtml(user, active) {
  const items = [
    ['/?view=students', 'Students', 'students'],
    ['/?view=teachers', 'Teachers', 'teachers'],
    ['/?view=classes', 'Classes', 'classes'],
    ['/?view=attendance', 'Attendance', 'attendance'],
  ];
  if (user.role === 'admin') {
    items.push(['/approvals', 'Approvals', 'approvals']);
    items.push(['/history', 'History', 'history']);
    items.push(['/?view=accounts', 'Accounts', 'accounts']);
  } else {
    items.push(['/approvals', 'Pending', 'approvals']);
  }
  return items.map(([href, label, key]) => (
    key === active
      ? `<a class="active" href="${esc(href)}" aria-current="page">${esc(label)}</a>`
      : `<a href="${esc(href)}">${esc(label)}</a>`
  )).join('');
}

function pageShell({ user, active, title, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)} · Student System</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body class="page-open">
  <header>
    <h1><a href="/">Student System</a></h1>
    <nav>${navHtml(user, active)}</nav>
    <div class="account">
      <span class="who">${esc(user.fullName)}</span>
      <span class="role ${esc(user.role)}">${esc(roleLabel(user.role))}</span>
      <form method="post" action="/logout">
        <button type="submit" class="signout">Sign out</button>
      </form>
    </div>
  </header>
  <main>
    ${body}
  </main>
</body>
</html>`;
}

async function log(entity, entityId, action, details, db = pool) {
  try {
    await db.query(
      'INSERT INTO history (entity, entity_id, action, details) VALUES ($1, $2, $3, $4)',
      [entity, entityId, action, JSON.stringify(details ?? null)]
    );
  } catch (err) {
    if (db !== pool) throw err;
    console.error('History log failed:', err.message);
  }
}

async function renderHistoryPage(req, res) {
  const entity = ENTITIES.some((item) => item.value === req.query.entity) ? req.query.entity : '';
  const q = String(req.query.q || '').trim().slice(0, 80);
  const params = [];
  const where = [];
  if (entity) {
    params.push(entity);
    where.push(`entity = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    where.push(`(entity ILIKE $${params.length} OR action ILIKE $${params.length} OR COALESCE(details::text, '') ILIKE $${params.length} OR COALESCE(entity_id::text, '') ILIKE $${params.length})`);
  }
  const sql = `SELECT id, entity, entity_id, action, details, created_at
    FROM history ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY id DESC LIMIT 200`;

  let rows;
  try {
    ({ rows } = await pool.query(sql, params));
  } catch (err) {
    console.error(err);
    return res.status(500).send('Server error');
  }

  const filters = [{ value: '', label: 'All' }, ...ENTITIES].map((item) => {
    const params = new URLSearchParams();
    if (item.value) params.set('entity', item.value);
    if (q) params.set('q', q);
    const query = params.toString();
    const href = query ? `/history?${query}` : '/history';
    const selected = item.value === entity ? ' class="active"' : '';
    return `<a${selected} href="${esc(href)}">${esc(item.label)}</a>`;
  }).join('');

  const table = rows.length ? `
    <div class="table-scroll">
    <table class="history-table">
      <thead>
        <tr>
          <th>When</th>
          <th>What</th>
          <th>Record</th>
          <th>Change</th>
          <th>Details</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map((row) => {
          const lines = formatDetails(row.action, row.details);
          return `<tr>
            <td data-label="When">${esc(formatWhen(row.created_at))}</td>
            <td data-label="What">${esc(ENTITY_LABEL[row.entity] || row.entity)}</td>
            <td data-label="Record">${esc(row.entity_id ?? '')}</td>
            <td data-label="Change"><span class="badge ${esc(row.action)}">${esc(row.action)}</span></td>
            <td data-label="Details">${lines.length ? `<ul class="details">${lines.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>` : '—'}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>
    </div>` : '<div class="empty">No changes recorded yet.</div>';

  const body = `
    <div class="toolbar">
      <h2>History</h2>
      <form class="history-search" method="get" action="/history">
        ${entity ? `<input type="hidden" name="entity" value="${esc(entity)}">` : ''}
        <input type="search" name="q" value="${esc(q)}" placeholder="Search changes...">
        <button type="submit">Search</button>
      </form>
    </div>
    <p class="access-note">Latest 200 creates, updates, and deletes.</p>
    <div class="history-filters">${filters}</div>
    ${table}`;

  res.set('Cache-Control', 'no-store');
  res.send(pageShell({
    user: req.session.user,
    active: 'history',
    title: 'History',
    body,
  }));
}

module.exports = {
  log,
  renderHistoryPage,
  formatPayload,
  pageShell,
  navHtml,
  esc,
  ENTITY_LABEL,
  formatWhen,
  roleLabel,
};
