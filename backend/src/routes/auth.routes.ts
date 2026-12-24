/*
  Sign in / sign out

  GET    /api/auth/config     getAuthConfig
  GET    /api/auth/me         getMe
  POST   /api/auth/register   register
  POST   /api/auth/login      login
  POST   /api/auth/logout     logout

  Google sign-in
  GET    /auth/google            startGoogleSignIn
  GET    /auth/google/callback   googleCallback
*/
import { Router } from 'express';
import { getAuthConfig, getMe, login, logout, register } from '../controllers/auth.controller';
import { googleCallback, startGoogleSignIn } from '../controllers/google.controller';
import { noStore } from '../middleware/auth';

export const authRoutes = Router();
authRoutes.use(noStore);
authRoutes.get('/config', getAuthConfig);
authRoutes.get('/me', getMe);
authRoutes.post('/register', register);
authRoutes.post('/login', login);
authRoutes.post('/logout', logout);

export const googleRoutes = Router();
googleRoutes.get('/google', startGoogleSignIn);
googleRoutes.get('/google/callback', googleCallback);
