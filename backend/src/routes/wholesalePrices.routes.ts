/*
  Wholesale Prices
  Table: prices (customer_type = wholesale)
  Price is per 30L can.

  R  GET    /api/wholesale-prices            listWholesalePrices
  R  GET    /api/wholesale-prices/:id        getWholesalePrice
  C  POST   /api/wholesale-prices            createWholesalePrice
  U  PUT    /api/wholesale-prices/:id        updateWholesalePrice
  D  DELETE /api/wholesale-prices/:id        deleteWholesalePrice
*/
import { Router } from 'express';
import {
  listWholesalePrices,
  getWholesalePrice,
  createWholesalePrice,
  updateWholesalePrice,
  deleteWholesalePrice,
} from '../controllers/wholesalePrices.controller';

const router = Router();
// R
router.get('/', listWholesalePrices);
router.get('/:id', getWholesalePrice);
// C
router.post('/', createWholesalePrice);
// U
router.put('/:id', updateWholesalePrice);
// D
router.delete('/:id', deleteWholesalePrice);

export default router;
