import pool from '../db/pool';
import { asDbError } from '../types';

function conflict(message: string) {
  const err = asDbError(new Error(message));
  err.status = 409;
  return err;
}

export async function fillVehiclePay(body: Record<string, unknown> | undefined) {
  const customerId = Number(body?.customerId);
  let customerType = 'vehicle';
  if (Number.isInteger(customerId)) {
    const customer = await pool.query<{ customer_type: string }>(
      'SELECT customer_type FROM customers WHERE id = $1',
      [customerId]
    );
    if (!customer.rows.length) throw conflict('Choose a customer from the drop list');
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
  if (!rows.length) throw conflict('No price found for this fuel type');
  const price = Number(rows[0].price_per_liter);
  if (body) {
    body.pricePerLiter = price;
    if (Number.isFinite(liters) && liters >= 0) {
      const unit = customerType === 'wholesale' ? price / 30 : price;
      body.totalPay = Math.round(liters * unit * 100) / 100;
    }
  }
}

async function wholesalePrice(fuelType: string) {
  const { rows } = await pool.query<{ price_per_liter: number }>(
    `SELECT price_per_liter FROM prices WHERE fuel_type = $1 AND customer_type = 'wholesale'`,
    [fuelType]
  );
  if (!rows.length) throw conflict('No price found for this fuel type');
  return Number(rows[0].price_per_liter);
}

export async function fillWholesaleOrder(body: Record<string, unknown> | undefined) {
  if (!body) return;
  const customerId = Number(body.customerId);
  if (Number.isInteger(customerId)) {
    const customer = await pool.query<{ customer_type: string }>(
      'SELECT customer_type FROM customers WHERE id = $1',
      [customerId]
    );
    if (!customer.rows.length || customer.rows[0].customer_type !== 'wholesale') {
      throw conflict('Choose a wholesale customer from the drop list');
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
  if (fuelType2 && fuelType2 === fuelType) throw conflict('Choose two different fuel types');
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
    throw conflict('Fuel cans 2 is required');
  }
  const second = await wholesalePrice(fuelType2);
  const total2 = Math.round(cans2 * second * 100) / 100;
  body.fuelType2 = fuelType2;
  body.pricePerLiter2 = second;
  body.liters2 = Math.round(cans2 * 30 * 100) / 100;
  body.totalPay2 = total2;
  body.totalPay = Math.round((total1 + total2) * 100) / 100;
}
