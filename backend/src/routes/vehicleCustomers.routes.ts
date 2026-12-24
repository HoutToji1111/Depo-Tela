/*
  Vehicle Customer
  Table: customers (customer_type = vehicle)

  R  GET    /api/vehicle-customers           listVehicleCustomers
  R  GET    /api/vehicle-customers/:id       getVehicleCustomer
  C  POST   /api/vehicle-customers           createVehicleCustomer
  U  PUT    /api/vehicle-customers/:id       updateVehicleCustomer
  D  DELETE /api/vehicle-customers/:id       deleteVehicleCustomer
*/
import { Router } from 'express';
import {
  listVehicleCustomers,
  getVehicleCustomer,
  createVehicleCustomer,
  updateVehicleCustomer,
  deleteVehicleCustomer,
} from '../controllers/vehicleCustomers.controller';

const router = Router();
// R
router.get('/', listVehicleCustomers);
router.get('/:id', getVehicleCustomer);
// C
router.post('/', createVehicleCustomer);
// U
router.put('/:id', updateVehicleCustomer);
// D
router.delete('/:id', deleteVehicleCustomer);

export default router;
