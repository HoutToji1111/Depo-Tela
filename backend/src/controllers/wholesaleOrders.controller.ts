import type { Request, Response } from 'express';
import pool from '../db/pool';
import { wholesaleOrderDto as dto } from '../dto';
import { parseInput, toResponse } from '../dto/validate';
import { log } from '../services/history.service';
import { fillWholesaleOrder } from '../services/pricing.service';
import { wholesaleToday } from '../services/report.service';
import { handleDbError, serverError } from '../utils/errors';

const COLS = dto.fields.map((field) => field.column);
const LIST_SQL = `
  SELECT t.*, c.full_name AS customer_name
  FROM wholesale_orders t
  JOIN customers c ON c.id = t.customer_id
  WHERE t.order_date = CURRENT_DATE
  ORDER BY t.id DESC
`;
const BY_ID_SQL = `
  SELECT t.*, c.full_name AS customer_name
  FROM wholesale_orders t
  JOIN customers c ON c.id = t.customer_id
  WHERE t.id = $1
`;

// R — Read (all)
export async function listWholesaleOrders(_req: Request, res: Response) {
  try {
    const { rows } = await pool.query(LIST_SQL);
    res.json(rows.map((row) => toResponse(dto, row)));
  } catch (err) { handleDbError(err, res); }
}

// R — Read (one)
export async function getWholesaleOrder(req: Request, res: Response) {
  try {
    const { rows } = await pool.query(BY_ID_SQL, [req.params.id]);
    if (!rows.length) return res.status(404).json({ errors: ['Not found'] });
    res.json(toResponse(dto, rows[0]));
  } catch (err) { handleDbError(err, res); }
}

// C — Create
export async function createWholesaleOrder(req: Request, res: Response) {
  try {
    await fillWholesaleOrder(req.body);
  } catch (err) { return handleDbError(err, res); }
  const { value, errors } = parseInput(dto, req.body);
  if (errors.length) return res.status(400).json({ errors });
  try {
    const placeholders = COLS.map((_, i) => `$${i + 1}`).join(', ');
    const ins = await pool.query(
      `INSERT INTO wholesale_orders (${COLS.join(', ')}) VALUES (${placeholders}) RETURNING id`,
      COLS.map((column) => value[column])
    );
    const id = ins.rows[0].id as number;
    await log('wholesale_order', id, 'CREATE', value);
    const { rows } = await pool.query(BY_ID_SQL, [id]);
    res.status(201).json(toResponse(dto, rows[0]));
  } catch (err) { handleDbError(err, res); }
}

// U — Update
export async function updateWholesaleOrder(req: Request, res: Response) {
  try {
    await fillWholesaleOrder(req.body);
  } catch (err) { return handleDbError(err, res); }
  const { value, errors } = parseInput(dto, req.body);
  if (errors.length) return res.status(400).json({ errors });
  try {
    const before = await pool.query(`SELECT * FROM wholesale_orders WHERE id = $1`, [req.params.id]);
    if (!before.rows.length) return res.status(404).json({ errors: ['Not found'] });
    const sets = COLS.map((column, i) => `${column} = $${i + 1}`).join(', ');
    await pool.query(
      `UPDATE wholesale_orders SET ${sets} WHERE id = $${COLS.length + 1}`,
      [...COLS.map((column) => value[column]), req.params.id]
    );
    await log('wholesale_order', Number(req.params.id), 'UPDATE', { before: before.rows[0], after: value });
    const { rows } = await pool.query(BY_ID_SQL, [req.params.id]);
    res.json(toResponse(dto, rows[0]));
  } catch (err) { handleDbError(err, res); }
}

// D — Delete
export async function deleteWholesaleOrder(req: Request, res: Response) {
  try {
    const before = await pool.query(`SELECT * FROM wholesale_orders WHERE id = $1`, [req.params.id]);
    if (!before.rows.length) return res.status(404).json({ errors: ['Not found'] });
    await pool.query(`DELETE FROM wholesale_orders WHERE id = $1`, [req.params.id]);
    await log('wholesale_order', Number(req.params.id), 'DELETE', before.rows[0]);
    res.json({ deleted: true });
  } catch (err) { handleDbError(err, res); }
}

// R — Read (today totals)
export async function getWholesaleToday(_req: Request, res: Response) {
  try {
    res.json(await wholesaleToday());
  } catch (err) {
    serverError(err, res);
  }
}
