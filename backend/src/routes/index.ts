/*
  URL map — this file plus the route files in this folder

  GET    /api/dashboard                               getDashboard
  GET    /api/wholesale-today                         getWholesaleToday
  GET    /api/options                                 getOptions
  GET    /api/history?type=vehicle|wholesale          listSales
  GET    /history                                     auditLogPage  (admin HTML)
  POST   /logout                                      logoutPage

  /api/auth/*                 auth.routes.ts
  /auth/google*               auth.routes.ts
  /api/users                  users.routes.ts
  /api/fuel-types             fuelTypes.routes.ts
  /api/vehicle-customers      vehicleCustomers.routes.ts
  /api/wholesale-customers    wholesaleCustomers.routes.ts
  /api/vehicle-prices         vehiclePrices.routes.ts
  /api/wholesale-prices       wholesalePrices.routes.ts
  /api/customer-trucks        customerTrucks.routes.ts
  /api/wholesale-orders       wholesaleOrders.routes.ts
*/
import { Router } from 'express';
import { logoutPage } from '../controllers/auth.controller';
import { getDashboard } from '../controllers/dashboard.controller';
import { auditLogPage, listSales } from '../controllers/history.controller';
import { getOptions } from '../controllers/options.controller';
import { getWholesaleToday } from '../controllers/wholesaleOrders.controller';
import { requireAdminPage, requireAuth, requirePage } from '../middleware/auth';
import { authRoutes, googleRoutes } from './auth.routes';
import customerTrucksRoutes from './customerTrucks.routes';
import fuelTypesRoutes from './fuelTypes.routes';
import usersRoutes from './users.routes';
import vehicleCustomersRoutes from './vehicleCustomers.routes';
import vehiclePricesRoutes from './vehiclePrices.routes';
import wholesaleCustomersRoutes from './wholesaleCustomers.routes';
import wholesaleOrdersRoutes from './wholesaleOrders.routes';
import wholesalePricesRoutes from './wholesalePrices.routes';

const routes = Router();

// Public
routes.use('/api/auth', authRoutes);
routes.use('/auth', googleRoutes);

// Everything below /api needs a signed-in user
routes.use('/api', requireAuth);

routes.use('/api/users', usersRoutes);
routes.use('/api/vehicle-customers', vehicleCustomersRoutes);
routes.use('/api/wholesale-customers', wholesaleCustomersRoutes);
routes.use('/api/fuel-types', fuelTypesRoutes);
routes.use('/api/vehicle-prices', vehiclePricesRoutes);
routes.use('/api/wholesale-prices', wholesalePricesRoutes);
routes.use('/api/customer-trucks', customerTrucksRoutes);
routes.use('/api/wholesale-orders', wholesaleOrdersRoutes);

routes.get('/api/dashboard', getDashboard);
routes.get('/api/wholesale-today', getWholesaleToday);
routes.get('/api/options', getOptions);
routes.get('/api/history', listSales);

// Server-rendered HTML pages
routes.post('/logout', logoutPage);
routes.get('/history', requirePage, requireAdminPage, auditLogPage);

export default routes;
