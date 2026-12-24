/*
  Fuel types
  Table: fuel_types

  R  GET    /api/fuel-types                  listFuelTypes
  R  GET    /api/fuel-types/:id              getFuelType
  C  POST   /api/fuel-types                  createFuelType
  U  PUT    /api/fuel-types/:id              updateFuelType
  D  DELETE /api/fuel-types/:id              deleteFuelType
*/
import { Router } from 'express';
import {
  listFuelTypes,
  getFuelType,
  createFuelType,
  updateFuelType,
  deleteFuelType,
} from '../controllers/fuelTypes.controller';

const router = Router();
// R
router.get('/', listFuelTypes);
router.get('/:id', getFuelType);
// C
router.post('/', createFuelType);
// U
router.put('/:id', updateFuelType);
// D
router.delete('/:id', deleteFuelType);

export default router;
