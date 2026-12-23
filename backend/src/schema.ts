import pool from './db';

export async function ensureStationTables() {
  await pool.query('DROP TABLE IF EXISTS attendance, students, classes, teachers, pending_changes CASCADE');
  await pool.query('DROP TABLE IF EXISTS deliveries CASCADE');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS customers (
      id         SERIAL PRIMARY KEY,
      full_name  VARCHAR(100) NOT NULL,
      phone      VARCHAR(30),
      address    VARCHAR(200)
    )
  `);
  await pool.query('ALTER TABLE customers DROP COLUMN IF EXISTS email');
  await pool.query(`ALTER TABLE customers ADD COLUMN IF NOT EXISTS customer_type VARCHAR(20) NOT NULL DEFAULT 'vehicle'`);
  await pool.query(`
    UPDATE customers SET customer_type = 'vehicle'
    WHERE customer_type IS NULL OR customer_type NOT IN ('vehicle', 'wholesale')
  `);
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE customers
        ADD CONSTRAINT customers_customer_type_check
        CHECK (customer_type IN ('vehicle', 'wholesale'));
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS fuel_types (
      id    SERIAL PRIMARY KEY,
      name  VARCHAR(40) NOT NULL UNIQUE
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS prices (
      id              SERIAL PRIMARY KEY,
      fuel_type       VARCHAR(40) NOT NULL,
      customer_type   VARCHAR(20) NOT NULL DEFAULT 'vehicle',
      price_per_liter REAL NOT NULL CHECK (price_per_liter >= 0),
      effective_date  DATE NOT NULL DEFAULT CURRENT_DATE,
      UNIQUE (fuel_type, customer_type)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS customer_trucks (
      id              SERIAL PRIMARY KEY,
      plate_number    VARCHAR(30) NOT NULL UNIQUE,
      customer_id     INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      driver_name     VARCHAR(100),
      fuel_type       VARCHAR(40),
      liters          REAL,
      price_per_liter REAL,
      total_pay       REAL
    )
  `);
  await pool.query('ALTER TABLE customer_trucks DROP COLUMN IF EXISTS model');
  await pool.query('ALTER TABLE customer_trucks ADD COLUMN IF NOT EXISTS liters REAL');
  await pool.query('ALTER TABLE customer_trucks ADD COLUMN IF NOT EXISTS price_per_liter REAL');
  await pool.query('ALTER TABLE customer_trucks ADD COLUMN IF NOT EXISTS total_pay REAL');
  await pool.query('ALTER TABLE customer_trucks ADD COLUMN IF NOT EXISTS sale_date DATE');
  await pool.query(`
    UPDATE customer_trucks
    SET sale_date = CURRENT_DATE
    WHERE sale_date IS NULL
  `);
  await pool.query('ALTER TABLE customer_trucks ALTER COLUMN sale_date SET DEFAULT CURRENT_DATE');
  await pool.query('ALTER TABLE customer_trucks ALTER COLUMN sale_date SET NOT NULL');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wholesale_orders (
      id                SERIAL PRIMARY KEY,
      customer_id       INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      fuel_type         VARCHAR(40) NOT NULL,
      fuel_cans         REAL NOT NULL CHECK (fuel_cans >= 0),
      liters            REAL NOT NULL CHECK (liters >= 0),
      price_per_liter   REAL NOT NULL CHECK (price_per_liter >= 0),
      total_pay_1       REAL,
      fuel_type_2       VARCHAR(40),
      fuel_cans_2       REAL CHECK (fuel_cans_2 IS NULL OR fuel_cans_2 >= 0),
      liters_2          REAL CHECK (liters_2 IS NULL OR liters_2 >= 0),
      price_per_liter_2 REAL CHECK (price_per_liter_2 IS NULL OR price_per_liter_2 >= 0),
      total_pay_2       REAL CHECK (total_pay_2 IS NULL OR total_pay_2 >= 0),
      total_pay         REAL NOT NULL CHECK (total_pay >= 0),
      order_date        DATE NOT NULL DEFAULT CURRENT_DATE
    )
  `);
  await pool.query('ALTER TABLE wholesale_orders ADD COLUMN IF NOT EXISTS total_pay_1 REAL');
  await pool.query('ALTER TABLE wholesale_orders ADD COLUMN IF NOT EXISTS fuel_type_2 VARCHAR(40)');
  await pool.query('ALTER TABLE wholesale_orders ADD COLUMN IF NOT EXISTS fuel_cans_2 REAL');
  await pool.query('ALTER TABLE wholesale_orders ADD COLUMN IF NOT EXISTS liters_2 REAL');
  await pool.query('ALTER TABLE wholesale_orders ADD COLUMN IF NOT EXISTS price_per_liter_2 REAL');
  await pool.query('ALTER TABLE wholesale_orders ADD COLUMN IF NOT EXISTS total_pay_2 REAL');
  await pool.query(`
    UPDATE wholesale_orders
    SET total_pay_1 = total_pay
    WHERE total_pay_1 IS NULL
  `);
  await pool.query(`
    WITH paired AS (
      SELECT customer_id, order_date, MIN(id) AS keep_id, MAX(id) AS extra_id
      FROM wholesale_orders
      WHERE fuel_type_2 IS NULL
      GROUP BY customer_id, order_date
      HAVING COUNT(*) = 2 AND COUNT(DISTINCT fuel_type) = 2
    )
    UPDATE wholesale_orders keep
    SET fuel_type_2 = extra.fuel_type,
        fuel_cans_2 = extra.fuel_cans,
        liters_2 = extra.liters,
        price_per_liter_2 = extra.price_per_liter,
        total_pay_2 = extra.total_pay,
        total_pay = keep.total_pay_1 + extra.total_pay
    FROM paired
    JOIN wholesale_orders extra ON extra.id = paired.extra_id
    WHERE keep.id = paired.keep_id
  `);
  await pool.query(`
    DELETE FROM wholesale_orders extra
    USING (
      SELECT customer_id, order_date, MIN(id) AS keep_id, MAX(id) AS extra_id
      FROM wholesale_orders
      GROUP BY customer_id, order_date
      HAVING COUNT(*) = 2
         AND COUNT(*) FILTER (WHERE fuel_type_2 IS NOT NULL) = 1
    ) paired
    WHERE extra.id = paired.extra_id
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS history (
      id          SERIAL PRIMARY KEY,
      entity      VARCHAR(30) NOT NULL,
      entity_id   INT,
      action      VARCHAR(10) NOT NULL CHECK (action IN ('CREATE','UPDATE','DELETE')),
      details     JSONB,
      created_at  TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    INSERT INTO fuel_types (name)
    SELECT DISTINCT fuel_type FROM prices WHERE fuel_type IS NOT NULL
    ON CONFLICT (name) DO NOTHING
  `);
  await pool.query(`
    INSERT INTO fuel_types (name)
    SELECT DISTINCT fuel_type FROM customer_trucks WHERE fuel_type IS NOT NULL
    ON CONFLICT (name) DO NOTHING
  `);

  const fuelCount = await pool.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM fuel_types');
  if (fuelCount.rows[0].n === 0) {
    await pool.query(`
      INSERT INTO fuel_types (name) VALUES
        ('Diesel'),
        ('Gasoline 92')
    `);
  }

  await pool.query(`
    ALTER TABLE prices
      ALTER COLUMN price_per_liter TYPE REAL
      USING price_per_liter::real
  `);
  const rielReady = await pool.query<{ n: number }>(
    'SELECT COUNT(*)::int AS n FROM prices WHERE price_per_liter >= 100'
  );
  if (rielReady.rows[0].n === 0) {
    await pool.query(`
      UPDATE prices
      SET price_per_liter = ROUND(price_per_liter * 4100)
      WHERE price_per_liter > 0 AND price_per_liter < 100
    `);
  }
  await pool.query(`ALTER TABLE prices ADD COLUMN IF NOT EXISTS customer_type VARCHAR(20) NOT NULL DEFAULT 'vehicle'`);
  await pool.query(`
    UPDATE prices SET customer_type = 'vehicle'
    WHERE customer_type IS NULL OR customer_type NOT IN ('vehicle', 'wholesale')
  `);
  await pool.query('ALTER TABLE prices DROP CONSTRAINT IF EXISTS prices_fuel_type_key');
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE prices
        ADD CONSTRAINT prices_customer_type_check
        CHECK (customer_type IN ('vehicle', 'wholesale'));
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `);
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE prices
        ADD CONSTRAINT prices_fuel_type_customer_type_key
        UNIQUE (fuel_type, customer_type);
    EXCEPTION WHEN duplicate_object THEN NULL;
    WHEN duplicate_table THEN NULL;
    END $$
  `);
  await pool.query(`
    INSERT INTO prices (fuel_type, customer_type, price_per_liter, effective_date)
    SELECT fuel_type, 'wholesale', price_per_liter, effective_date
    FROM prices
    WHERE customer_type = 'vehicle'
    ON CONFLICT (fuel_type, customer_type) DO NOTHING
  `);
  const wholesalePerLiter = await pool.query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM prices WHERE customer_type = 'wholesale' AND price_per_liter >= 20000`
  );
  if (wholesalePerLiter.rows[0].n === 0) {
    await pool.query(`
      UPDATE prices
      SET price_per_liter = ROUND(price_per_liter * 30)
      WHERE customer_type = 'wholesale' AND price_per_liter > 0 AND price_per_liter < 20000
    `);
  }
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE prices
        ADD CONSTRAINT prices_fuel_type_fkey
        FOREIGN KEY (fuel_type) REFERENCES fuel_types(name) ON UPDATE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `);
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE customer_trucks
        ADD CONSTRAINT customer_trucks_fuel_type_fkey
        FOREIGN KEY (fuel_type) REFERENCES fuel_types(name) ON UPDATE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `);
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE wholesale_orders
        ADD CONSTRAINT wholesale_orders_fuel_type_fkey
        FOREIGN KEY (fuel_type) REFERENCES fuel_types(name) ON UPDATE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `);
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE wholesale_orders
        ADD CONSTRAINT wholesale_orders_fuel_type_2_fkey
        FOREIGN KEY (fuel_type_2) REFERENCES fuel_types(name) ON UPDATE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$
  `);

  await pool.query(`
    UPDATE customer_trucks t
    SET price_per_liter = p.price_per_liter,
        total_pay = CASE
          WHEN t.liters IS NULL THEN t.total_pay
          ELSE ROUND((
            CASE
              WHEN c.customer_type = 'wholesale' THEN t.liters * p.price_per_liter / 30
              ELSE t.liters * p.price_per_liter
            END
          )::numeric, 2)
        END
    FROM prices p, customers c
    WHERE t.customer_id = c.id
      AND t.fuel_type = p.fuel_type
      AND p.customer_type = c.customer_type
      AND (t.price_per_liter IS NULL OR t.price_per_liter IS DISTINCT FROM p.price_per_liter)
  `);

  await pool.query(`
    DELETE FROM prices
    WHERE fuel_type IN ('Gasoline 95', 'សាំងស៊ុបពែរ')
  `);
  await pool.query(`
    DELETE FROM fuel_types
    WHERE name IN ('Gasoline 95', 'សាំងស៊ុបពែរ')
      AND NOT EXISTS (
        SELECT 1 FROM customer_trucks WHERE fuel_type = fuel_types.name
      )
      AND NOT EXISTS (
        SELECT 1 FROM wholesale_orders
        WHERE fuel_type = fuel_types.name OR fuel_type_2 = fuel_types.name
      )
  `);

  const { rows } = await pool.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM customers');
  if (rows[0].n > 0) return;

  await pool.query(`
    INSERT INTO customers (full_name, phone, address, customer_type) VALUES
      ('Sok Dara Transport', '012345678', 'Phnom Penh', 'vehicle'),
      ('Chan Sreyleak Logistics', '098765432', 'Kandal', 'vehicle')
  `);
  await pool.query(`
    INSERT INTO prices (fuel_type, customer_type, price_per_liter, effective_date) VALUES
      ('Diesel', 'vehicle', 4100, CURRENT_DATE),
      ('Gasoline 92', 'vehicle', 4600, CURRENT_DATE),
      ('Diesel', 'wholesale', 120000, CURRENT_DATE),
      ('Gasoline 92', 'wholesale', 135000, CURRENT_DATE)
  `);
  await pool.query(`
    INSERT INTO customer_trucks (plate_number, customer_id, driver_name, fuel_type, liters, price_per_liter, total_pay) VALUES
      ('PP-1234', 1, 'Vannak Chhorhoout', 'Diesel', 40, 4100, 164000),
      ('PP-5678', 2, 'Srey Pich', 'Diesel', 35, 4100, 143500)
  `);
}
