const pool = require('./db');
const history = require('./history');
const { teacherDto, classDto, studentDto, attendanceDto } = require('./dto');
const { pageShell, formatPayload, ENTITY_LABEL, formatWhen, esc } = history;

const DTOS = {
  teacher: teacherDto,
  class: classDto,
  student: studentDto,
  attendance: attendanceDto,
};

async function ensurePendingTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pending_changes (
      id            SERIAL PRIMARY KEY,
      entity        VARCHAR(30) NOT NULL,
      entity_id     INT,
      action        VARCHAR(10) NOT NULL CHECK (action IN ('CREATE','UPDATE','DELETE')),
      payload       JSONB NOT NULL,
      status        VARCHAR(12) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
      requested_by  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reviewed_by   INT REFERENCES users(id) ON DELETE SET NULL,
      created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
      reviewed_at   TIMESTAMP
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS pending_changes_status_idx ON pending_changes (status, created_at DESC)');
}

async function queueChange({ entity, entityId, action, payload, userId }) {
  if (action !== 'CREATE' && entityId) {
    const existing = await pool.query(
      `SELECT id FROM pending_changes WHERE entity = $1 AND entity_id = $2 AND status = 'pending'`,
      [entity, entityId]
    );
    if (existing.rows.length) {
      const err = new Error('This record already has a change waiting for admin approval');
      err.status = 409;
      throw err;
    }
  }
  const ins = await pool.query(
    `INSERT INTO pending_changes (entity, entity_id, action, payload, requested_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [entity, entityId, action, JSON.stringify(payload), userId]
  );
  return ins.rows[0];
}

async function applyChange(client, dto, row) {
  const cols = dto.fields.map((f) => f.column);
  const after = row.payload?.after || row.payload;
  const before = row.payload?.before;

  if (row.action === 'CREATE') {
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
    const ins = await client.query(
      `INSERT INTO ${dto.table} (${cols.join(', ')}) VALUES (${placeholders}) RETURNING id`,
      cols.map((c) => after[c])
    );
    const id = ins.rows[0].id;
    await history.log(dto.entity, id, 'CREATE', after, client);
    return id;
  }

  const id = row.entity_id;
  const current = await client.query(`SELECT * FROM ${dto.table} WHERE id = $1 FOR UPDATE`, [id]);
  if (!current.rows.length) {
    const err = new Error('This record is no longer in the system');
    err.status = 409;
    throw err;
  }

  if (row.action === 'UPDATE') {
    const sets = cols.map((c, i) => `${c} = $${i + 1}`).join(', ');
    await client.query(
      `UPDATE ${dto.table} SET ${sets} WHERE id = $${cols.length + 1}`,
      [...cols.map((c) => after[c]), id]
    );
    await history.log(dto.entity, id, 'UPDATE', { before: before || current.rows[0], after }, client);
    return id;
  }

  await client.query(`DELETE FROM ${dto.table} WHERE id = $1`, [id]);
  await history.log(dto.entity, id, 'DELETE', before || current.rows[0], client);
  return id;
}

function failRedirect(res, message) {
  return res.redirect('/approvals?error=' + encodeURIComponent(message));
}

async function decide(req, res, status) {
  if (req.session.user.role !== 'admin') return res.redirect('/');
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return failRedirect(res, 'Invalid request');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query(
      `SELECT * FROM pending_changes WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (!cur.rows.length) {
      await client.query('ROLLBACK');
      return failRedirect(res, 'Request not found');
    }
    const row = cur.rows[0];
    if (row.status !== 'pending') {
      await client.query('ROLLBACK');
      return failRedirect(res, 'This request was already reviewed');
    }

    let entityId = row.entity_id;
    if (status === 'approved') {
      const dto = DTOS[row.entity];
      if (!dto) {
        await client.query('ROLLBACK');
        return failRedirect(res, 'Unknown record type');
      }
      entityId = await applyChange(client, dto, row);
    }

    await client.query(
      `UPDATE pending_changes
       SET status = $1, reviewed_by = $2, reviewed_at = NOW(), entity_id = COALESCE($3, entity_id)
       WHERE id = $4`,
      [status, req.session.user.id, entityId, id]
    );
    await client.query('COMMIT');
    res.redirect('/approvals?ok=' + (status === 'approved' ? 'approved' : 'rejected'));
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') return failRedirect(res, 'This value already exists (duplicate).');
    if (err.code === '23503') return failRedirect(res, 'Related record not found, or this record is still in use.');
    if (err.status === 409) return failRedirect(res, err.message);
    console.error(err);
    failRedirect(res, 'Could not complete this request');
  } finally {
    client.release();
  }
}

async function renderApprovalsPage(req, res) {
  const admin = req.session.user.role === 'admin';
  const params = [];
  const where = [];
  if (!admin) {
    params.push(req.session.user.id);
    where.push(`p.requested_by = $${params.length}`);
  } else if (req.query.status && ['pending', 'approved', 'rejected'].includes(req.query.status)) {
    params.push(req.query.status);
    where.push(`p.status = $${params.length}`);
  } else {
    where.push(`p.status = 'pending'`);
  }

  let rows;
  try {
    ({ rows } = await pool.query(
      `SELECT p.*, u.full_name AS requested_by_name
       FROM pending_changes p
       JOIN users u ON u.id = p.requested_by
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY CASE p.status WHEN 'pending' THEN 0 ELSE 1 END, p.id DESC
       LIMIT 200`,
      params
    ));
  } catch (err) {
    console.error(err);
    return res.status(500).send('Server error');
  }

  const flash = req.query.error
    ? `<div class="message error">${esc(req.query.error)}</div>`
    : req.query.ok === 'approved'
      ? '<div class="message">Change approved and saved to the system.</div>'
      : req.query.ok === 'rejected'
        ? '<div class="message">Change rejected. Nothing was saved.</div>'
        : '';

  const filters = admin ? ['pending', 'approved', 'rejected'].map((status) => {
    const active = (req.query.status || 'pending') === status ? ' class="active"' : '';
    const href = status === 'pending' ? '/approvals' : `/approvals?status=${status}`;
    return `<a${active} href="${href}">${status[0].toUpperCase() + status.slice(1)}</a>`;
  }).join('') : '';

  const table = rows.length ? `
    <div class="table-scroll">
    <table class="history-table">
      <thead>
        <tr>
          <th>When</th>
          ${admin ? '<th>From</th>' : ''}
          <th>What</th>
          <th>Record</th>
          <th>Change</th>
          <th>Details</th>
          <th>Status</th>
          ${admin ? '<th>Actions</th>' : ''}
        </tr>
      </thead>
      <tbody>
        ${rows.map((row) => {
          const lines = formatPayload(row.action, row.payload);
          const actions = admin && row.status === 'pending' ? `
            <td class="actions" data-label="Actions">
              <form method="post" action="/approvals/${row.id}/approve">
                <button type="submit" class="small primary">Approve</button>
              </form>
              <form method="post" action="/approvals/${row.id}/reject">
                <button type="submit" class="small danger">Reject</button>
              </form>
            </td>` : admin ? '<td class="actions" data-label="Actions"></td>' : '';
          return `<tr>
            <td data-label="When">${esc(formatWhen(row.created_at))}</td>
            ${admin ? `<td data-label="From">${esc(row.requested_by_name)}</td>` : ''}
            <td data-label="What">${esc(ENTITY_LABEL[row.entity] || row.entity)}</td>
            <td data-label="Record">${esc(row.entity_id ?? '')}</td>
            <td data-label="Change"><span class="badge ${esc(row.action)}">${esc(row.action)}</span></td>
            <td data-label="Details">${lines.length ? `<ul class="details">${lines.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>` : '—'}</td>
            <td data-label="Status"><span class="badge ${esc(row.status)}">${esc(row.status)}</span></td>
            ${actions}
          </tr>`;
        }).join('')}
      </tbody>
    </table>
    </div>` : `<div class="empty">${admin ? 'No requests waiting for approval.' : 'You have not submitted any changes yet.'}</div>`;

  const title = admin ? 'Approvals' : 'Pending';
  const body = `
    ${flash}
    <div class="toolbar">
      <h2>${title}</h2>
    </div>
    <p class="access-note">${admin
      ? 'Approve an Operation change to save it. Reject it to leave the system as it is.'
      : 'Your Student, Teacher, Class, and Attendance changes wait here until an admin approves them.'}</p>
    ${filters ? `<div class="history-filters">${filters}</div>` : ''}
    ${table}`;

  res.set('Cache-Control', 'no-store');
  res.send(pageShell({
    user: req.session.user,
    active: 'approvals',
    title,
    body,
  }));
}

module.exports = {
  ensurePendingTable,
  queueChange,
  renderApprovalsPage,
  approvePending: (req, res) => decide(req, res, 'approved'),
  rejectPending: (req, res) => decide(req, res, 'rejected'),
};
