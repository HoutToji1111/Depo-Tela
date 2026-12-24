/*
  Wholesale order
  Table: wholesale_orders
  list is today only. create/update fill cans → liters, price, grand total.

  R  GET    /api/wholesale-orders            listWholesaleOrders
  R  GET    /api/wholesale-orders/:id        getWholesaleOrder
  C  POST   /api/wholesale-orders            createWholesaleOrder
  U  PUT    /api/wholesale-orders/:id        updateWholesaleOrder
  D  DELETE /api/wholesale-orders/:id        deleteWholesaleOrder
*/
import { Router } from 'express';
import {
  listWholesaleOrders,
  getWholesaleOrder,
  createWholesaleOrder,
  updateWholesaleOrder,
  deleteWholesaleOrder,
} from '../controllers/wholesaleOrders.controller';

const router = Router();
// R
router.get('/', listWholesaleOrders);
router.get('/:id', getWholesaleOrder);
// C
router.post('/', createWholesaleOrder);
// U
router.put('/:id', updateWholesaleOrder);
// D
router.delete('/:id', deleteWholesaleOrder);

export default router;
