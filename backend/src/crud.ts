import express, { type Response } from 'express';
import pool from './db';
import { log } from './history';
import { parseInput, toResponse } from './dto/validate';
import { asDbError, type EntityDto } from './types';

async function fillVehiclePay(body: Record<string, unknown> | undefined) {
  const customerId = Number(body?.customerId);
  let customerType = 'vehicle';
  if (Number.isInteger(customerId)) {
    const customer = await pool.query<{ customer_type: string }>(
      'SELECT customer_type FROM customers WHERE id = $1',
      [customerId]
    );
    if (!customer.rows.length) {
      const err = asDbError(new Error('Choose a customer from the drop list'));
      err.status = 409;
      throw err;
    }
    customerType = customer.rows[0].customer_type;
  }
  const fuelType = String(body?.fuelType || '').trim();
  const liters = Number(body?.liters);
  if (body && !String(body.saleDate || '').trim()) {
    const today = await pool.query<{ today: string }>(`SELECT CURRENT_DATE::text AS today`);
    body.saleDate = today.rows[0].today;
  }
  if (!fuelType) return;
  const { rows } = await pool.query<{ price_per_liter: number }>(
    'SELECT price_per_liter FROM prices WHERE fuel_type = $1 AND customer_type = $2',
    [fuelType, customerType]
  );
  if (!rows.length) {
    const err = asDbError(new Error('No price found for this fuel type'));
    err.status = 409;
    throw err;
  }
  const price = Number(rows[0].price_per_liter);
  if (body) {
    body.pricePerLiter = price;
    if (Number.isFinite(liters) && liters >= 0) {
      const unit = customerType === 'wholesale' ? price / 30 : price;
      body.totalPay = Math.round(liters * unit * 100) / 100;
    }
  }
}

async function fillWholesaleOrder(body: Record<string, unknown> | undefined) {
  if (!body) return;
  const customerId = Number(body.customerId);
  if (Number.isInteger(customerId)) {
    const customer = await pool.query<{ customer_type: string }>(
      'SELECT customer_type FROM customers WHERE id = $1',
      [customerId]
    );
    if (!customer.rows.length || customer.rows[0].customer_type !== 'wholesale') {
      const err = asDbError(new Error('Choose a wholesale customer from the drop list'));
      err.status = 409;
      throw err;
    }
  }
  const fuelType = String(body.fuelType || '').trim();
  const fuelType2 = String(body.fuelType2 || '').trim();
  const cans = Number(body.fuelCans);
  const cans2 = Number(body.fuelCans2);
  if (!String(body.orderDate || '').trim()) {
    const today = await pool.query<{ today: string }>(`SELECT CURRENT_DATE::text AS today`);
    body.orderDate = today.rows[0].today;
  }
  if (!fuelType) return;
  if (fuelType2 && fuelType2 === fuelType) {
    const err = asDbError(new Error('Choose two different fuel types'));
    err.status = 409;
    throw err;
  }
  const first = await wholesalePrice(fuelType);
  body.pricePerLiter = first;
  let total1 = 0;
  if (Number.isFinite(cans) && cans >= 0) {
    body.liters = Math.round(cans * 30 * 100) / 100;
    total1 = Math.round(cans * first * 100) / 100;
    body.totalPay1 = total1;
  }
  if (!fuelType2) {
    body.fuelType2 = '';
    body.fuelCans2 = '';
    body.liters2 = '';
    body.pricePerLiter2 = '';
    body.totalPay2 = '';
    body.totalPay = total1;
    return;
  }
  if (!Number.isFinite(cans2) || cans2 < 0 || String(body.fuelCans2 || '').trim() === '') {
    const err = asDbError(new Error('Fuel cans 2 is required'));
    err.status = 409;
    throw err;
  }
  const second = await wholesalePrice(fuelType2);
  const total2 = Math.round(cans2 * second * 100) / 100;
  body.fuelType2 = fuelType2;
  body.pricePerLiter2 = second;
  body.liters2 = Math.round(cans2 * 30 * 100) / 100;
  body.totalPay2 = total2;
  body.totalPay = Math.round((total1 + total2) * 100) / 100;
}

async function wholesalePrice(fuelType: string) {
  const { rows } = await pool.query<{ price_per_liter: number }>(
    `SELECT price_per_liter FROM prices WHERE fuel_type = $1 AND customer_type = 'wholesale'`,
    [fuelType]
  );
  if (!rows.length) {
    const err = asDbError(new Error('No price found for this fuel type'));
    err.status = 409;
    throw err;
  }
  return Number(rows[0].price_per_liter);
}

function fillCustomerType(dto: EntityDto, body: Record<string, unknown> | undefined) {
  if (!body) return;
  if (dto.entity === 'vehicle_customer' || dto.entity === 'vehicle_price') body.customerType = 'vehicle';
  if (dto.entity === 'wholesale_customer' || dto.entity === 'wholesale_price') body.customerType = 'wholesale';
}

function listSql(dto: EntityDto) {
  return `${dto.select}${dto.filter ? ` WHERE ${dto.filter}` : ''} ORDER BY ${dto.order}`;
}

function byIdSql(dto: EntityDto) {
  return `${dto.select} WHERE ${dto.filter ? `${dto.filter} AND ` : ''}t.id = $1`;
}

function handleDbError(err: unknown, res: Response) {
  const error = asDbError(err);
  if (error.status === 409) return res.status(409).json({ errors: [error.message] });
  if (error.code === '23505') return res.status(409).json({ errors: ['This value already exists (duplicate).'] });
  if (error.code === '23503') return res.status(409).json({ errors: ['Related record not found, or this record is still in use.'] });
  if (error.code === '23514') return res.status(400).json({ errors: ['Value not allowed.'] });
  console.error(err);
  return res.status(500).json({ errors: ['Server error'] });
}

export default function crudRouter(dto: EntityDto) {
  const router = express.Router();
  const cols = dto.fields.map((field) => field.column);

  router.get('/', async (_req, res) => {
    try {
      const sql = dto.entity === 'wholesale_order'
        ? `${dto.select} WHERE t.order_date = CURRENT_DATE ORDER BY ${dto.order}`
        : listSql(dto);
      const { rows } = await pool.query(sql);
      res.json(rows.map((row) => toResponse(dto, row)));
    } catch (err) { handleDbError(err, res); }
  });

  router.get('/:id', async (req, res) => {
    try {
      const { rows } = await pool.query(byIdSql(dto), [req.params.id]);
      if (!rows.length) return res.status(404).json({ errors: ['Not found'] });
      res.json(toResponse(dto, rows[0]));
    } catch (err) { handleDbError(err, res); }
  });

  router.post('/', async (req, res) => {
    try {
      if (dto.entity === 'customer_truck') await fillVehiclePay(req.body);
      if (dto.entity === 'wholesale_order') await fillWholesaleOrder(req.body);
      fillCustomerType(dto, req.body);
    } catch (err) { return handleDbError(err, res); }
    const { value, errors } = parseInput(dto, req.body);
    if (errors.length) return res.status(400).json({ errors });
    try {
      const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
      const ins = await pool.query(
        `INSERT INTO ${dto.table} (${cols.join(', ')}) VALUES (${placeholders}) RETURNING id`,
        cols.map((column) => value[column])
      );
      const id = ins.rows[0].id as number;
      await log(dto.entity, id, 'CREATE', value);
      const { rows } = await pool.query(byIdSql(dto), [id]);
      res.status(201).json(toResponse(dto, rows[0]));
    } catch (err) { handleDbError(err, res); }
  });

  router.put('/:id', async (req, res) => {
    try {
      if (dto.entity === 'customer_truck') await fillVehiclePay(req.body);
      if (dto.entity === 'wholesale_order') await fillWholesaleOrder(req.body);
      fillCustomerType(dto, req.body);
    } catch (err) { return handleDbError(err, res); }
    const { value, errors } = parseInput(dto, req.body);
    if (errors.length) return res.status(400).json({ errors });
    try {
      const before = await pool.query(
        `SELECT * FROM ${dto.table} WHERE id = $1${dto.filter ? ` AND ${dto.filter.replace(/t\./g, '')}` : ''}`,
        [req.params.id]
      );
      if (!before.rows.length) return res.status(404).json({ errors: ['Not found'] });

      const sets = cols.map((column, i) => `${column} = $${i + 1}`).join(', ');
      await pool.query(
        `UPDATE ${dto.table} SET ${sets} WHERE id = $${cols.length + 1}`,
        [...cols.map((column) => value[column]), req.params.id]
      );
      await log(dto.entity, Number(req.params.id), 'UPDATE', { before: before.rows[0], after: value });
      const { rows } = await pool.query(byIdSql(dto), [req.params.id]);
      res.json(toResponse(dto, rows[0]));
    } catch (err) { handleDbError(err, res); }
  });

  router.delete('/:id', async (req, res) => {
    try {
      const before = await pool.query(
        `SELECT * FROM ${dto.table} WHERE id = $1${dto.filter ? ` AND ${dto.filter.replace(/t\./g, '')}` : ''}`,
        [req.params.id]
      );
      if (!before.rows.length) return res.status(404).json({ errors: ['Not found'] });
      await pool.query(
        `DELETE FROM ${dto.table} WHERE id = $1${dto.filter ? ` AND ${dto.filter.replace(/t\./g, '')}` : ''}`,
        [req.params.id]
      );
      await log(dto.entity, Number(req.params.id), 'DELETE', before.rows[0]);
      res.json({ deleted: true });
    } catch (err) { handleDbError(err, res); }
  });

  return router;
}
