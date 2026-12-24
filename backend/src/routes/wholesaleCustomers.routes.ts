/*
  Wholesale customers
  Table: customers (customer_type = wholesale)

  R  GET    /api/wholesale-customers         listWholesaleCustomers
  R  GET    /api/wholesale-customers/:id     getWholesaleCustomer
  C  POST   /api/wholesale-customers         createWholesaleCustomer
  U  PUT    /api/wholesale-customers/:id     updateWholesaleCustomer
  D  DELETE /api/wholesale-customers/:id     deleteWholesaleCustomer
*/
import { Router } from 'express';
import {
  listWholesaleCustomers,
  getWholesaleCustomer,
  createWholesaleCustomer,
  updateWholesaleCustomer,
  deleteWholesaleCustomer,
} from '../controllers/wholesaleCustomers.controller';

const router = Router();
// R
router.get('/', listWholesaleCustomers);
router.get('/:id', getWholesaleCustomer);
// C
router.post('/', createWholesaleCustomer);
// U
router.put('/:id', updateWholesaleCustomer);
// D
router.delete('/:id', deleteWholesaleCustomer);

export default router;
