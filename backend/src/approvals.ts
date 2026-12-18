import type { Request, Response } from 'express';
import type { PoolClient } from 'pg';
import pool from './db';
import { log, pageShell, formatPayload, ENTITY_LABEL, formatWhen, esc } from './history';
import { teacherDto, classDto, studentDto, attendanceDto } from './dto';
import { asDbError, type EntityDto } from './types';

const DTOS: Record<string, EntityDto> = {
  teacher: teacherDto,
  class: classDto,
  student: studentDto,
  attendance: attendanceDto,
};

type PendingRow = {
  id: number;
  entity: string;
  entity_id: number | null;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  payload: { after?: Record<string, unknown>; before?: Record<string, unknown> };
  status: 'pending' | 'approved' | 'rejected';
  requested_by: number;
  requested_by_name: string;
  created_at: Date | string;
};

export async function ensurePendingTable() {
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

export async function queueChange({
  entity,
  entityId,
  action,
  payload,
  userId,
}: {
  entity: string;
  entityId: number | null;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  payload: unknown;
  userId: number;
}) {
  if (action !== 'CREATE' && entityId) {
    const existing = await pool.query(
      `SELECT id FROM pending_changes WHERE entity = $1 AND entity_id = $2 AND status = 'pending'`,
      [entity, entityId]
    );
    if (existing.rows.length) {
      const err = asDbError(new Error('This record already has a change waiting for admin approval'));
      err.status = 409;
      throw err;
    }
  }
  const ins = await pool.query(
    `INSERT INTO pending_changes (entity, entity_id, action, payload, requested_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [entity, entityId, action, JSON.stringify(payload), userId]
  );
  return ins.rows[0] as { id: number };
}

async function applyChange(client: PoolClient, dto: EntityDto, row: PendingRow) {
  const cols = dto.fields.map((field) => field.column);
  const after = row.payload?.after || row.payload;
  const before = row.payload?.before;

  if (row.action === 'CREATE') {
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
    const ins = await client.query(
      `INSERT INTO ${dto.table} (${cols.join(', ')}) VALUES (${placeholders}) RETURNING id`,
      cols.map((column) => (after as Record<string, unknown>)[column])
    );
    const id = ins.rows[0].id as number;
    await log(dto.entity, id, 'CREATE', after, client);
    return id;
  }

  const id = row.entity_id;
  const current = await client.query(`SELECT * FROM ${dto.table} WHERE id = $1 FOR UPDATE`, [id]);
  if (!current.rows.length) {
    const err = asDbError(new Error('This record is no longer in the system'));
    err.status = 409;
    throw err;
  }

  if (row.action === 'UPDATE') {
    const sets = cols.map((column, i) => `${column} = $${i + 1}`).join(', ');
    await client.query(
      `UPDATE ${dto.table} SET ${sets} WHERE id = $${cols.length + 1}`,
      [...cols.map((column) => (after as Record<string, unknown>)[column]), id]
    );
    await log(dto.entity, id!, 'UPDATE', { before: before || current.rows[0], after }, client);
    return id;
  }

  await client.query(`DELETE FROM ${dto.table} WHERE id = $1`, [id]);
  await log(dto.entity, id!, 'DELETE', before || current.rows[0], client);
  return id;
}

function failRedirect(res: Response, message: string) {
  return res.redirect('/approvals?error=' + encodeURIComponent(message));
}

function wantsJson(req: Request) {
  return req.path.startsWith('/api/') || String(req.headers.accept || '').includes('application/json');
}

async function decide(req: Request, res: Response, status: 'approved' | 'rejected') {
  const json = wantsJson(req);
  if (req.session.user?.role !== 'admin') {
    return json ? res.status(403).json({ errors: ['Only an admin can do that'] }) : res.redirect('/');
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return json ? res.status(400).json({ errors: ['Invalid request'] }) : failRedirect(res, 'Invalid request');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query<PendingRow>(
      `SELECT * FROM pending_changes WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (!cur.rows.length) {
      await client.query('ROLLBACK');
      return json ? res.status(404).json({ errors: ['Request not found'] }) : failRedirect(res, 'Request not found');
    }
    const row = cur.rows[0];
    if (row.status !== 'pending') {
      await client.query('ROLLBACK');
      return json
        ? res.status(409).json({ errors: ['This request was already reviewed'] })
        : failRedirect(res, 'This request was already reviewed');
    }

    let entityId = row.entity_id;
    if (status === 'approved') {
      const dto = DTOS[row.entity];
      if (!dto) {
        await client.query('ROLLBACK');
        return json ? res.status(400).json({ errors: ['Unknown record type'] }) : failRedirect(res, 'Unknown record type');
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
    if (json) return res.json({ ok: true, status });
    res.redirect('/approvals?ok=' + (status === 'approved' ? 'approved' : 'rejected'));
  } catch (err) {
    await client.query('ROLLBACK');
    const error = asDbError(err);
    const message = error.code === '23505'
      ? 'This value already exists (duplicate).'
      : error.code === '23503'
        ? 'Related record not found, or this record is still in use.'
        : error.status === 409
          ? error.message
          : 'Could not complete this request';
    if (json) {
      if (!error.status && error.code !== '23505' && error.code !== '23503') console.error(err);
      return res.status(error.status || 400).json({ errors: [message] });
    }
    if (error.code === '23505') return failRedirect(res, message);
    if (error.code === '23503') return failRedirect(res, message);
    if (error.status === 409) return failRedirect(res, error.message);
    console.error(err);
    failRedirect(res, message);
  } finally {
    client.release();
  }
}

async function loadApprovals(req: Request) {
  const admin = req.session.user!.role === 'admin';
  const params: Array<string | number> = [];
  const where: string[] = [];
  if (!admin) {
    params.push(req.session.user!.id);
    where.push(`p.requested_by = $${params.length}`);
  } else if (req.query.status && ['pending', 'approved', 'rejected'].includes(String(req.query.status))) {
    params.push(String(req.query.status));
    where.push(`p.status = $${params.length}`);
  } else {
    where.push(`p.status = 'pending'`);
  }

  const { rows } = await pool.query<PendingRow>(
    `SELECT p.*, u.full_name AS requested_by_name
     FROM pending_changes p
     JOIN users u ON u.id = p.requested_by
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY CASE p.status WHEN 'pending' THEN 0 ELSE 1 END, p.id DESC
     LIMIT 200`,
    params
  );
  return rows;
}

export async function listApprovals(req: Request, res: Response) {
  try {
    const rows = await loadApprovals(req);
    res.json(rows.map((row) => ({
      id: row.id,
      entity: row.entity,
      entityLabel: ENTITY_LABEL[row.entity] || row.entity,
      entityId: row.entity_id,
      action: row.action,
      details: formatPayload(row.action, row.payload),
      status: row.status,
      requestedByName: row.requested_by_name,
      createdAt: row.created_at,
      when: formatWhen(row.created_at),
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
}

export async function renderApprovalsPage(req: Request, res: Response) {
  const admin = req.session.user!.role === 'admin';
  let rows: PendingRow[];
  try {
    rows = await loadApprovals(req);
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
        : req.query.ok === 'cleared'
          ? '<div class="message">Reviewed requests cleared.</div>'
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
            </td>` : admin && row.status !== 'pending' ? `
            <td class="actions" data-label="Actions">
              <form method="post" action="/approvals/${row.id}/clear${req.query.status ? `?status=${esc(req.query.status)}` : ''}">
                <button type="submit" class="small">Clear</button>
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
      ${admin && rows.some((row) => row.status !== 'pending') ? `
      <form method="post" action="/approvals/clear${req.query.status && req.query.status !== 'pending' ? `?status=${esc(req.query.status)}` : ''}">
        <button type="submit">Clear reviewed</button>
      </form>` : ''}
    </div>
    <p class="access-note">${admin
      ? 'Approve an Operation change to save it. Reject it to leave the system as it is.'
      : 'Your Student, Teacher, Class, and Attendance changes wait here until an admin approves them.'}</p>
    ${filters ? `<div class="history-filters">${filters}</div>` : ''}
    ${table}`;

  res.set('Cache-Control', 'no-store');
  res.send(pageShell({
    user: req.session.user!,
    active: 'approvals',
    title,
    body,
  }));
}

export const approvePending = (req: Request, res: Response) => decide(req, res, 'approved');
export const rejectPending = (req: Request, res: Response) => decide(req, res, 'rejected');

function reviewedStatus(value: unknown): 'approved' | 'rejected' | null {
  const status = String(value || '');
  return status === 'approved' || status === 'rejected' ? status : null;
}

export async function clearPending(req: Request, res: Response) {
  const json = wantsJson(req);
  if (req.session.user?.role !== 'admin') {
    return json ? res.status(403).json({ errors: ['Only an admin can do that'] }) : res.redirect('/');
  }
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return json ? res.status(400).json({ errors: ['Invalid request'] }) : failRedirect(res, 'Invalid request');
  }
  try {
    const result = await pool.query(
      `DELETE FROM pending_changes WHERE id = $1 AND status IN ('approved', 'rejected') RETURNING id`,
      [id]
    );
    if (!result.rowCount) {
      return json
        ? res.status(409).json({ errors: ['Pending requests must be approved or rejected first'] })
        : failRedirect(res, 'Pending requests must be approved or rejected first');
    }
    if (json) return res.json({ ok: true });
    const status = String(req.query.status || req.body?.status || '');
    res.redirect(status ? `/approvals?status=${encodeURIComponent(status)}&ok=cleared` : '/approvals?ok=cleared');
  } catch (err) {
    console.error(err);
    if (json) return res.status(500).json({ errors: ['Could not clear this request'] });
    failRedirect(res, 'Could not clear this request');
  }
}

export async function clearReviewed(req: Request, res: Response) {
  const json = wantsJson(req);
  if (req.session.user?.role !== 'admin') {
    return json ? res.status(403).json({ errors: ['Only an admin can do that'] }) : res.redirect('/');
  }
  const status = reviewedStatus(req.query.status || req.body?.status);
  try {
    const result = status
      ? await pool.query(`DELETE FROM pending_changes WHERE status = $1`, [status])
      : await pool.query(`DELETE FROM pending_changes WHERE status IN ('approved', 'rejected')`);
    if (json) return res.json({ ok: true, cleared: result.rowCount || 0 });
    res.redirect(status ? `/approvals?status=${status}&ok=cleared` : '/approvals?ok=cleared');
  } catch (err) {
    console.error(err);
    if (json) return res.status(500).json({ errors: ['Could not clear requests'] });
    failRedirect(res, 'Could not clear requests');
  }
}
