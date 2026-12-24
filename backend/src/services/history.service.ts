import type { Pool, PoolClient } from 'pg';
import pool from '../db/pool';
import { customerTruckDto, wholesaleOrderDto } from '../dto';
import { toResponse } from '../dto/validate';
import type { AuditRow } from '../views/auditLog.view';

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

export async function auditLog(entity: string, q: string) {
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
  const { rows } = await pool.query<AuditRow>(
    `SELECT id, entity, entity_id, action, details, created_at
     FROM history ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY id DESC LIMIT 200`,
    params
  );
  return rows;
}

export async function salesHistory(type: 'vehicle' | 'wholesale') {
  if (type === 'vehicle') {
    const { rows } = await pool.query(`${customerTruckDto.select} ORDER BY t.sale_date DESC, t.id DESC`);
    return rows.map((row) => toResponse(customerTruckDto, row));
  }
  const { rows } = await pool.query(`${wholesaleOrderDto.select} ORDER BY t.order_date DESC, t.id DESC`);
  return rows.map((row) => toResponse(wholesaleOrderDto, row));
}
