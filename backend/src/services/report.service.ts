import pool from '../db/pool';

const round2 = (value: number) => Math.round(value * 100) / 100;

export async function wholesaleToday() {
  const today = await pool.query<{ today: string }>(`SELECT TO_CHAR(CURRENT_DATE, 'DD/MM/YYYY') AS today`);
  const { rows } = await pool.query<{
    customer_id: number;
    fuel_cans: number | null;
    fuel_cans_2: number | null;
    liters: number | null;
    liters_2: number | null;
    total_pay: number | null;
  }>(`
    SELECT customer_id, fuel_cans, fuel_cans_2, liters, liters_2, total_pay
    FROM wholesale_orders
    WHERE order_date = CURRENT_DATE
  `);
  const customerIds = new Set(rows.map((row) => row.customer_id));
  const totalCans = rows.reduce((sum, row) => sum + Number(row.fuel_cans || 0) + Number(row.fuel_cans_2 || 0), 0);
  const totalLiters = rows.reduce((sum, row) => sum + Number(row.liters || 0) + Number(row.liters_2 || 0), 0);
  const totalPay = rows.reduce((sum, row) => sum + Number(row.total_pay || 0), 0);
  return {
    date: today.rows[0].today,
    orderCount: rows.length,
    customerCount: customerIds.size,
    totalLiters: round2(totalLiters),
    totalCans: round2(totalCans),
    totalPay: round2(totalPay),
  };
}

async function vehicleToday() {
  const { rows } = await pool.query<{ sales: number; liters: number; total: number }>(`
    SELECT COUNT(*)::int AS sales,
           COALESCE(SUM(liters), 0)::float AS liters,
           COALESCE(SUM(total_pay), 0)::float AS total
    FROM customer_trucks
    WHERE sale_date = CURRENT_DATE
  `);
  return {
    saleCount: rows[0].sales,
    totalLiters: round2(rows[0].liters),
    totalPay: round2(rows[0].total),
  };
}

async function recordCounts() {
  const { rows } = await pool.query<Record<string, number>>(`
    SELECT
      (SELECT COUNT(*) FROM customers WHERE customer_type = 'vehicle')::int   AS "vehicleCustomers",
      (SELECT COUNT(*) FROM customers WHERE customer_type = 'wholesale')::int AS "wholesaleCustomers",
      (SELECT COUNT(*) FROM fuel_types)::int                                  AS "fuelTypes",
      (SELECT COUNT(*) FROM prices WHERE customer_type = 'vehicle')::int      AS "vehiclePrices",
      (SELECT COUNT(*) FROM prices WHERE customer_type = 'wholesale')::int    AS "wholesalePrices",
      (SELECT COUNT(*) FROM customer_trucks)::int                             AS "vehicleSales",
      (SELECT COUNT(*) FROM wholesale_orders)::int                            AS "wholesaleOrders",
      (SELECT COUNT(*) FROM users)::int                                       AS "accounts"
  `);
  return rows[0];
}

async function lastSevenDays() {
  const { rows } = await pool.query<{ day: string; vehicle: number; wholesale: number }>(`
    SELECT TO_CHAR(d.day, 'DD/MM') AS day,
           COALESCE((SELECT SUM(total_pay) FROM customer_trucks WHERE sale_date = d.day), 0)::float   AS vehicle,
           COALESCE((SELECT SUM(total_pay) FROM wholesale_orders WHERE order_date = d.day), 0)::float AS wholesale
    FROM generate_series(CURRENT_DATE - 6, CURRENT_DATE, INTERVAL '1 day') AS d(day)
    ORDER BY d.day
  `);
  return rows.map((row) => ({ day: row.day, vehicle: round2(row.vehicle), wholesale: round2(row.wholesale) }));
}

async function currentPrices() {
  const { rows } = await pool.query<{ fuelType: string; customerType: string; price: number }>(`
    SELECT fuel_type AS "fuelType", customer_type AS "customerType", price_per_liter::float AS price
    FROM prices
    ORDER BY customer_type DESC, fuel_type
  `);
  return rows;
}

async function recentSales() {
  const { rows } = await pool.query(`
    SELECT * FROM (
      SELECT 'vehicle' AS kind, t.id, c.full_name AS "customerName", t.fuel_type AS detail,
             t.total_pay::float AS total, t.sale_date AS sort_date, TO_CHAR(t.sale_date, 'DD/MM/YYYY') AS date
      FROM customer_trucks t JOIN customers c ON c.id = t.customer_id
      UNION ALL
      SELECT 'wholesale', w.id, c.full_name, CONCAT_WS(' + ', w.fuel_type, w.fuel_type_2),
             w.total_pay::float, w.order_date, TO_CHAR(w.order_date, 'DD/MM/YYYY')
      FROM wholesale_orders w JOIN customers c ON c.id = w.customer_id
    ) sales
    ORDER BY sort_date DESC, id DESC
    LIMIT 6
  `);
  return rows.map(({ sort_date: _sortDate, ...row }) => row);
}

export async function dashboard() {
  const [wholesale, vehicle, counts, week, prices, recent] = await Promise.all([
    wholesaleToday(),
    vehicleToday(),
    recordCounts(),
    lastSevenDays(),
    currentPrices(),
    recentSales(),
  ]);
  return {
    date: wholesale.date,
    today: {
      totalPay: round2(vehicle.totalPay + wholesale.totalPay),
      vehicle,
      wholesale,
    },
    counts,
    week,
    prices,
    recent,
  };
}
