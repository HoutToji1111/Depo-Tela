import type { Request, Response } from 'express';
import pool from '../db/pool';
import { customerTruckDto as dto } from '../dto';
import { parseInput, toResponse } from '../dto/validate';
import { log } from '../services/history.service';
import { fillVehiclePay } from '../services/pricing.service';
import { handleDbError } from '../utils/errors';

const COLS = dto.fields.map((field) => field.column);
const LIST_SQL = `
  SELECT t.*, c.full_name AS customer_name, c.customer_type AS customer_type
  FROM customer_trucks t
  JOIN customers c ON c.id = t.customer_id
  ORDER BY t.id DESC
`;
const BY_ID_SQL = `
  SELECT t.*, c.full_name AS customer_name, c.customer_type AS customer_type
  FROM customer_trucks t
  JOIN customers c ON c.id = t.customer_id
  WHERE t.id = $1
`;

// R — Read (all)
export async function listVehicleSales(_req: Request, res: Response) {
  try {
    const { rows } = await pool.query(LIST_SQL);
    res.json(rows.map((row) => toResponse(dto, row)));
  } catch (err) { handleDbError(err, res); }
}

// R — Read (one)
export async function getVehicleSale(req: Request, res: Response) {
  try {
    const { rows } = await pool.query(BY_ID_SQL, [req.params.id]);
    if (!rows.length) return res.status(404).json({ errors: ['Not found'] });
    res.json(toResponse(dto, rows[0]));
  } catch (err) { handleDbError(err, res); }
}

// C — Create
export async function createVehicleSale(req: Request, res: Response) {
  try {
    await fillVehiclePay(req.body);
  } catch (err) { return handleDbError(err, res); }
  const { value, errors } = parseInput(dto, req.body);
  if (errors.length) return res.status(400).json({ errors });
  try {
    const placeholders = COLS.map((_, i) => `$${i + 1}`).join(', ');
    const ins = await pool.query(
      `INSERT INTO customer_trucks (${COLS.join(', ')}) VALUES (${placeholders}) RETURNING id`,
      COLS.map((column) => value[column])
    );
    const id = ins.rows[0].id as number;
    await log('customer_truck', id, 'CREATE', value);
    const { rows } = await pool.query(BY_ID_SQL, [id]);
    res.status(201).json(toResponse(dto, rows[0]));
  } catch (err) { handleDbError(err, res); }
}

// U — Update
export async function updateVehicleSale(req: Request, res: Response) {
  try {
    await fillVehiclePay(req.body);
  } catch (err) { return handleDbError(err, res); }
  const { value, errors } = parseInput(dto, req.body);
  if (errors.length) return res.status(400).json({ errors });
  try {
    const before = await pool.query(`SELECT * FROM customer_trucks WHERE id = $1`, [req.params.id]);
    if (!before.rows.length) return res.status(404).json({ errors: ['Not found'] });
    const sets = COLS.map((column, i) => `${column} = $${i + 1}`).join(', ');
    await pool.query(
      `UPDATE customer_trucks SET ${sets} WHERE id = $${COLS.length + 1}`,
      [...COLS.map((column) => value[column]), req.params.id]
    );
    await log('customer_truck', Number(req.params.id), 'UPDATE', { before: before.rows[0], after: value });
    const { rows } = await pool.query(BY_ID_SQL, [req.params.id]);
    res.json(toResponse(dto, rows[0]));
  } catch (err) { handleDbError(err, res); }
}

// D — Delete
export async function deleteVehicleSale(req: Request, res: Response) {
  try {
    const before = await pool.query(`SELECT * FROM customer_trucks WHERE id = $1`, [req.params.id]);
    if (!before.rows.length) return res.status(404).json({ errors: ['Not found'] });
    await pool.query(`DELETE FROM customer_trucks WHERE id = $1`, [req.params.id]);
    await log('customer_truck', Number(req.params.id), 'DELETE', before.rows[0]);
    res.json({ deleted: true });
  } catch (err) { handleDbError(err, res); }
}
