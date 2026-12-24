/*
  Vehicle Customer Prices
  Table: prices (customer_type = vehicle)

  R  GET    /api/vehicle-prices              listVehiclePrices
  R  GET    /api/vehicle-prices/:id          getVehiclePrice
  C  POST   /api/vehicle-prices              createVehiclePrice
  U  PUT    /api/vehicle-prices/:id          updateVehiclePrice
  D  DELETE /api/vehicle-prices/:id          deleteVehiclePrice
*/
import { Router } from 'express';
import {
  listVehiclePrices,
  getVehiclePrice,
  createVehiclePrice,
  updateVehiclePrice,
  deleteVehiclePrice,
} from '../controllers/vehiclePrices.controller';

const router = Router();
// R
router.get('/', listVehiclePrices);
router.get('/:id', getVehiclePrice);
// C
router.post('/', createVehiclePrice);
// U
router.put('/:id', updateVehiclePrice);
// D
router.delete('/:id', deleteVehiclePrice);

export default router;
