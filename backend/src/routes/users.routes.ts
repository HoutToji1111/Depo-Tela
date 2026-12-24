/*
  Accounts (admin only)
  Table: users

  R  GET    /api/users                 listUsers
  C  POST   /api/users                 createUser
  U  PUT    /api/users/:id/password    setUserPassword
  U  PUT    /api/users/:id/role        setUserRole
  U  PUT    /api/users/:id             updateUser
  D  DELETE /api/users/:id             deleteUser
*/
import { Router } from 'express';
import {
  createUser,
  deleteUser,
  listUsers,
  setUserPassword,
  setUserRole,
  updateUser,
} from '../controllers/users.controller';
import { adminOnly } from '../middleware/auth';

const router = Router();
router.use(adminOnly('Only an admin can manage accounts'));
// R
router.get('/', listUsers);
// C
router.post('/', createUser);
// U
router.put('/:id/password', setUserPassword);
router.put('/:id/role', setUserRole);
router.put('/:id', updateUser);
// D
router.delete('/:id', deleteUser);

export default router;
