import type { Request, Response } from 'express';
import type { Pool, PoolClient } from 'pg';
import pool from './db';
import { customerTruckDto, wholesaleOrderDto } from './dto';
import { toResponse } from './dto/validate';
import type { SessionUser } from './types';

const ENTITIES = [
  { value: 'vehicle_customer', label: 'Vehicle Customer' },
  { value: 'wholesale_customer', label: 'Wholesale' },
  { value: 'fuel_type', label: 'Fuel types' },
  { value: 'vehicle_price', label: 'Vehicle Customer Prices' },
  { value: 'wholesale_price', label: 'Wholesale Prices' },
  { value: 'customer_truck', label: 'Vehicle' },
  { value: 'wholesale_order', label: 'Wholesale order' },
];

export const ENTITY_LABEL: Record<string, string> = {
  customer: 'Customer',
  vehicle_customer: 'Vehicle Customer',
  wholesale_customer: 'Wholesale',
  fuel_type: 'Fuel type',
  price: 'Price',
  vehicle_price: 'Vehicle Customer Price',
  wholesale_price: 'Wholesale Price',
  customer_truck: 'Vehicle',
  wholesale_order: 'Wholesale order',
  delivery: 'Delivery',
};

const FIELD_LABEL: Record<string, string> = {
  full_name: 'Name',
  name: 'Fuel type',
  email: 'Email',
  phone: 'Phone',
  address: 'Address',
  customer_type: 'Customer type',
  fuel_type: 'Fuel type',
  price_per_liter: 'Price per liter (៛)',
  effective_date: 'Effective date',
  plate_number: 'Plate number',
  customer_id: 'Customer',
  customer_truck_id: 'Vehicle',
  model: 'Model',
  driver_name: 'Driver name',
  liters: 'How many liters',
  total_pay: 'Total pay (៛)',
  sale_date: 'Sale date',
  fuel_cans: 'Fuel cans 1',
  total_pay_1: 'Total 1 (៛)',
  fuel_type_2: 'Fuel type 2',
  fuel_cans_2: 'Fuel cans 2',
  liters_2: 'Liters 2',
  price_per_liter_2: 'Price 2 per 30L (៛)',
  total_pay_2: 'Total 2 (៛)',
  order_date: 'Order date',
};

export function esc(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function display(value: unknown) {
  if (value == null || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

const SKIP_FIELDS = new Set(['id', 'customer_name', 'plate_number']);

function fieldEntries(obj: unknown, { skipEmpty = false } = {}) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
  return Object.entries(obj as Record<string, unknown>).filter(([key, value]) => {
    if (SKIP_FIELDS.has(key)) return false;
    if (skipEmpty && (value == null || value === '')) return false;
    return true;
  });
}

function fieldLabel(key: string, entity?: string) {
  if (entity === 'wholesale_order') {
    if (key === 'fuel_type') return 'Fuel type 1';
    if (key === 'price_per_liter') return 'Price 1 per 30L (៛)';
    if (key === 'total_pay') return 'Grand total (៛)';
  }
  if (key === 'price_per_liter') {
    if (entity === 'wholesale_price') return 'Price per 30L (៛)';
    if (entity === 'customer_truck') return 'Price (៛)';
  }
  return FIELD_LABEL[key] || key;
}

export function formatDetails(action: string, details: unknown, entity?: string) {
  if (
    action === 'UPDATE' &&
    details &&
    typeof details === 'object' &&
    'before' in details &&
    'after' in details
  ) {
    const typed = details as { before: Record<string, unknown>; after: Record<string, unknown> };
    const lines: string[] = [];
    const keys = new Set([...Object.keys(typed.before), ...Object.keys(typed.after)]);
    for (const key of keys) {
      if (SKIP_FIELDS.has(key)) continue;
      const before = typed.before[key];
      const after = typed.after[key];
      if (String(before ?? '') === String(after ?? '')) continue;
      lines.push(`${fieldLabel(key, entity)}: ${display(before)} → ${display(after)}`);
    }
    return lines.length ? lines : ['Saved with no field changes'];
  }
  return fieldEntries(details, { skipEmpty: true }).map(
    ([key, value]) => `${fieldLabel(key, entity)}: ${display(value)}`
  );
}

export function formatPayload(action: string, payload: unknown, entity?: string) {
  if (!payload || typeof payload !== 'object') return [];
  const data = payload as { after?: unknown; before?: unknown };
  if (action === 'CREATE') return formatDetails('CREATE', data.after || payload, entity);
  if (action === 'DELETE') return formatDetails('DELETE', data.before || payload, entity);
  return formatDetails('UPDATE', payload, entity);
}

export function roleLabel(role: string) {
  return role === 'admin' ? 'Admin' : 'Operation';
}

export function formatWhen(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function navHtml(user: SessionUser, active: string) {
  const items: [string, string, string][] = [
    ['/?view=vehicle-customers', 'Vehicle Customer', 'vehicle-customers'],
    ['/?view=wholesale-customers', 'Wholesale', 'wholesale-customers'],
    ['/?view=fuel-types', 'Fuel types', 'fuel-types'],
    ['/?view=vehicle-prices', 'Vehicle Customer Prices', 'vehicle-prices'],
    ['/?view=wholesale-prices', 'Wholesale Prices', 'wholesale-prices'],
    ['/?view=customer-trucks', 'Vehicle', 'customer-trucks'],
  ];
  if (user.role === 'admin') {
    items.push(['/history', 'History', 'history']);
    items.push(['/?view=accounts', 'Accounts', 'accounts']);
  }
  return items.map(([href, label, key]) => (
    key === active
      ? `<a class="active" href="${esc(href)}" aria-current="page">${esc(label)}</a>`
      : `<a href="${esc(href)}">${esc(label)}</a>`
  )).join('');
}

export function pageShell({ user, active, title, body }: {
  user: SessionUser;
  active: string;
  title: string;
  body: string;
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)} · Depo Tela Gas Station</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body class="page-open">
  <header>
    <h1><a href="/">Depo Tela Gas Station</a></h1>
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

type Queryable = Pick<Pool, 'query'> | PoolClient;

export async function log(
  entity: string,
  entityId: number,
  action: string,
  details: unknown,
  db: Queryable = pool
) {
  try {
    await db.query(
      'INSERT INTO history (entity, entity_id, action, details) VALUES ($1, $2, $3, $4)',
      [entity, entityId, action, JSON.stringify(details ?? null)]
    );
  } catch (err) {
    if (db !== pool) throw err;
    console.error('History log failed:', err instanceof Error ? err.message : err);
  }
}

function historyQuery(req: Request) {
  const entity = ENTITIES.some((item) => item.value === req.query.entity) ? String(req.query.entity) : '';
  const q = String(req.query.q || '').trim().slice(0, 80);
  const params: string[] = [];
  const where: string[] = [];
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
  return { entity, q, sql, params };
}

type HistoryRow = {
  id: number;
  entity: string;
  entity_id: number | null;
  action: string;
  details: unknown;
  created_at: Date | string;
};

function historyJsonRow(row: HistoryRow) {
  return {
    id: row.id,
    entity: row.entity,
    entityLabel: ENTITY_LABEL[row.entity] || row.entity,
    entityId: row.entity_id,
    action: row.action,
    details: formatDetails(row.action, row.details, row.entity),
    createdAt: row.created_at,
    when: formatWhen(row.created_at),
  };
}

export async function listHistory(req: Request, res: Response) {
  const { sql, params } = historyQuery(req);
  try {
    const { rows } = await pool.query<HistoryRow>(sql, params);
    res.json(rows.map(historyJsonRow));
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
}

export async function listSalesHistory(req: Request, res: Response) {
  const type = String(req.query.type || '');
  try {
    if (type === 'vehicle') {
      const { rows } = await pool.query(
        `${customerTruckDto.select} ORDER BY t.sale_date DESC, t.id DESC`
      );
      res.json(rows.map((row) => toResponse(customerTruckDto, row)));
      return;
    }
    if (type === 'wholesale') {
      const { rows } = await pool.query(
        `${wholesaleOrderDto.select} ORDER BY t.order_date DESC, t.id DESC`
      );
      res.json(rows.map((row) => toResponse(wholesaleOrderDto, row)));
      return;
    }
    res.status(400).json({ errors: ['Choose vehicle or wholesale'] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
}

export async function renderHistoryPage(req: Request, res: Response) {
  const { entity, q, sql, params } = historyQuery(req);

  let rows: HistoryRow[];
  try {
    ({ rows } = await pool.query<HistoryRow>(sql, params));
  } catch (err) {
    console.error(err);
    return res.status(500).send('Server error');
  }

  const filters = [{ value: '', label: 'All' }, ...ENTITIES].map((item) => {
    const search = new URLSearchParams();
    if (item.value) search.set('entity', item.value);
    if (q) search.set('q', q);
    const query = search.toString();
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
          const lines = formatDetails(row.action, row.details, row.entity);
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
    user: req.session.user!,
    active: 'history',
    title: 'History',
    body,
  }));
}
