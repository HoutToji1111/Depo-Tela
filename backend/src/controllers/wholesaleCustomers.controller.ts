import type { Request, Response } from 'express';
import pool from '../db/pool';
import { wholesaleCustomerDto as dto } from '../dto';
import { parseInput, toResponse } from '../dto/validate';
import { log } from '../services/history.service';
import { handleDbError } from '../utils/errors';

const COLS = dto.fields.map((field) => field.column);
const LIST_SQL = `SELECT t.* FROM customers t WHERE t.customer_type = 'wholesale' ORDER BY t.id DESC`;
const BY_ID_SQL = `SELECT t.* FROM customers t WHERE t.customer_type = 'wholesale' AND t.id = $1`;

// R — Read (all)
export async function listWholesaleCustomers(_req: Request, res: Response) {
  try {
    const { rows } = await pool.query(LIST_SQL);
    res.json(rows.map((row) => toResponse(dto, row)));
  } catch (err) { handleDbError(err, res); }
}

// R — Read (one)
export async function getWholesaleCustomer(req: Request, res: Response) {
  try {
    const { rows } = await pool.query(BY_ID_SQL, [req.params.id]);
    if (!rows.length) return res.status(404).json({ errors: ['Not found'] });
    res.json(toResponse(dto, rows[0]));
  } catch (err) { handleDbError(err, res); }
}

// C — Create
export async function createWholesaleCustomer(req: Request, res: Response) {
  if (req.body) req.body.customerType = 'wholesale';
  const { value, errors } = parseInput(dto, req.body);
  if (errors.length) return res.status(400).json({ errors });
  try {
    const placeholders = COLS.map((_, i) => `$${i + 1}`).join(', ');
    const ins = await pool.query(
      `INSERT INTO customers (${COLS.join(', ')}) VALUES (${placeholders}) RETURNING id`,
      COLS.map((column) => value[column])
    );
    const id = ins.rows[0].id as number;
    await log('wholesale_customer', id, 'CREATE', value);
    const { rows } = await pool.query(BY_ID_SQL, [id]);
    res.status(201).json(toResponse(dto, rows[0]));
  } catch (err) { handleDbError(err, res); }
}

// U — Update
export async function updateWholesaleCustomer(req: Request, res: Response) {
  if (req.body) req.body.customerType = 'wholesale';
  const { value, errors } = parseInput(dto, req.body);
  if (errors.length) return res.status(400).json({ errors });
  try {
    const before = await pool.query(`SELECT * FROM customers WHERE id = $1 AND customer_type = 'wholesale'`, [req.params.id]);
    if (!before.rows.length) return res.status(404).json({ errors: ['Not found'] });
    const sets = COLS.map((column, i) => `${column} = $${i + 1}`).join(', ');
    await pool.query(
      `UPDATE customers SET ${sets} WHERE id = $${COLS.length + 1}`,
      [...COLS.map((column) => value[column]), req.params.id]
    );
    await log('wholesale_customer', Number(req.params.id), 'UPDATE', { before: before.rows[0], after: value });
    const { rows } = await pool.query(BY_ID_SQL, [req.params.id]);
    res.json(toResponse(dto, rows[0]));
  } catch (err) { handleDbError(err, res); }
}

// D — Delete
export async function deleteWholesaleCustomer(req: Request, res: Response) {
  try {
    const before = await pool.query(`SELECT * FROM customers WHERE id = $1 AND customer_type = 'wholesale'`, [req.params.id]);
    if (!before.rows.length) return res.status(404).json({ errors: ['Not found'] });
    await pool.query(`DELETE FROM customers WHERE id = $1 AND customer_type = 'wholesale'`, [req.params.id]);
    await log('wholesale_customer', Number(req.params.id), 'DELETE', before.rows[0]);
    res.json({ deleted: true });
  } catch (err) { handleDbError(err, res); }
}
