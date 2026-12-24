import pool from '../db/pool';

export async function formOptions() {
  const [customers, wholesaleCustomers, fuelTypes, prices] = await Promise.all([
    pool.query(`SELECT id, full_name AS label FROM customers WHERE customer_type = 'vehicle' ORDER BY full_name`),
    pool.query(`SELECT id, full_name AS label FROM customers WHERE customer_type = 'wholesale' ORDER BY full_name`),
    pool.query('SELECT name FROM fuel_types ORDER BY name'),
    pool.query('SELECT fuel_type AS "fuelType", customer_type AS "customerType", price_per_liter AS "pricePerLiter" FROM prices'),
  ]);
  return {
    fuelTypes: fuelTypes.rows.map((row: { name: string }) => row.name),
    customers: customers.rows,
    wholesaleCustomers: wholesaleCustomers.rows,
    customerTypes: [
      { id: 'vehicle', label: 'Vehicle Customer' },
      { id: 'wholesale', label: 'Wholesale' },
    ],
    prices: prices.rows,
  };
}
