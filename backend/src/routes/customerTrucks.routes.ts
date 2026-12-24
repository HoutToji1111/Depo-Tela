/*
  Vehicle sales
  Table: customer_trucks
  create/update fill price and total from the price table.

  R  GET    /api/customer-trucks             listVehicleSales
  R  GET    /api/customer-trucks/:id         getVehicleSale
  C  POST   /api/customer-trucks             createVehicleSale
  U  PUT    /api/customer-trucks/:id         updateVehicleSale
  D  DELETE /api/customer-trucks/:id         deleteVehicleSale
*/
import { Router } from 'express';
import {
  listVehicleSales,
  getVehicleSale,
  createVehicleSale,
  updateVehicleSale,
  deleteVehicleSale,
} from '../controllers/customerTrucks.controller';

const router = Router();
// R
router.get('/', listVehicleSales);
router.get('/:id', getVehicleSale);
// C
router.post('/', createVehicleSale);
// U
router.put('/:id', updateVehicleSale);
// D
router.delete('/:id', deleteVehicleSale);

export default router;
