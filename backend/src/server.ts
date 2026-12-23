import path from 'path';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import session from 'express-session';
import signature from 'cookie-signature';
import connectPgSimple from 'connect-pg-simple';
import { createProxyMiddleware } from 'http-proxy-middleware';
import pool from './db';
import crudRouter from './crud';
import { vehicleCustomerDto, wholesaleCustomerDto, vehiclePriceDto, wholesalePriceDto, customerTruckDto, wholesaleOrderDto, fuelTypeDto } from './dto';
import {
  authRouter,
  googleRouter,
  usersRouter,
  requireAuth,
  requirePage,
  requireAdminPage,
  ensureReady,
} from './auth';
import { renderHistoryPage, listSalesHistory } from './history';
import { ensureStationTables } from './schema';

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

const sessionSecret = process.env.SESSION_SECRET || 'dev-only-change-me';
const PgSession = connectPgSimple(session);

app.use((req, _res, next) => {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    let sid = auth.slice(7);
    if (!sid.startsWith('s:')) sid = 's:' + signature.sign(sid, sessionSecret);
    const cookie = 'sid=' + encodeURIComponent(sid);
    req.headers.cookie = req.headers.cookie ? `${req.headers.cookie}; ${cookie}` : cookie;
  }
  next();
});

if (!process.env.SESSION_SECRET) {
  console.warn('SESSION_SECRET is not set. Set one in .env before sharing this app.');
}

app.use(session({
  store: new PgSession({ pool, tableName: 'session', createTableIfMissing: false }),
  name: 'sid',
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: (process.env.APP_URL || '').startsWith('https'),
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  },
}));

app.use('/api/auth', authRouter);
app.use('/auth', googleRouter);
app.use('/api', requireAuth);

app.use('/api/users', usersRouter);
app.use('/api/vehicle-customers', crudRouter(vehicleCustomerDto));
app.use('/api/wholesale-customers', crudRouter(wholesaleCustomerDto));
app.use('/api/fuel-types', crudRouter(fuelTypeDto));
app.use('/api/vehicle-prices', crudRouter(vehiclePriceDto));
app.use('/api/wholesale-prices', crudRouter(wholesalePriceDto));
app.use('/api/customer-trucks', crudRouter(customerTruckDto));
app.use('/api/wholesale-orders', crudRouter(wholesaleOrderDto));

app.get('/api/wholesale-today', async (_req, res) => {
  try {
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
    res.json({
      date: today.rows[0].today,
      customerCount: customerIds.size,
      totalLiters: Math.round(totalLiters * 100) / 100,
      totalCans: Math.round(totalCans * 100) / 100,
      totalPay: Math.round(totalPay * 100) / 100,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
});

app.get('/api/options', async (_req, res) => {
  try {
    const [customers, wholesaleCustomers, fuelTypes, prices] = await Promise.all([
      pool.query(`SELECT id, full_name AS label FROM customers WHERE customer_type = 'vehicle' ORDER BY full_name`),
      pool.query(`SELECT id, full_name AS label FROM customers WHERE customer_type = 'wholesale' ORDER BY full_name`),
      pool.query('SELECT name FROM fuel_types ORDER BY name'),
      pool.query('SELECT fuel_type AS "fuelType", customer_type AS "customerType", price_per_liter AS "pricePerLiter" FROM prices'),
    ]);
    res.json({
      fuelTypes: fuelTypes.rows.map((row: { name: string }) => row.name),
      customers: customers.rows,
      wholesaleCustomers: wholesaleCustomers.rows,
      customerTypes: [
        { id: 'vehicle', label: 'Vehicle Customer' },
        { id: 'wholesale', label: 'Wholesale' },
      ],
      prices: prices.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Server error'] });
  }
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('sid', { path: '/' });
    res.redirect('/');
  });
});

app.get('/api/history', listSalesHistory);

app.get('/history', requirePage, requireAdminPage, renderHistoryPage);

const appProxy = process.env.APP_PROXY || 'http://127.0.0.1:8081';
app.use(createProxyMiddleware({
  target: appProxy,
  changeOrigin: true,
  ws: true,
  on: {
    error(_err, _req, res) {
      if (!res || !('writeHead' in res)) return;
      const response = res as { headersSent?: boolean; writeHead: (code: number, headers: Record<string, string>) => void; end: (body: string) => void };
      if (response.headersSent) return;
      response.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end('<p>Depo Tela Gas Station API is up. The app is still starting — wait a few seconds and refresh.</p>');
    },
  },
}));

ensureStationTables()
  .then(() => ensureReady())
  .then(() => {
    const PORT = Number(process.env.PORT || 3005);
    app.listen(PORT, () => {
      console.log(`API http://localhost:${PORT}`);
      console.log(`App http://localhost:${PORT} (proxied from ${appProxy})`);
    });
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
