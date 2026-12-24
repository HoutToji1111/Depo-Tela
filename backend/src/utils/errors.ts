import type { Response } from 'express';
import { asDbError } from '../types';

export function serverError(err: unknown, res: Response) {
  console.error(err);
  return res.status(500).json({ errors: ['Server error'] });
}

export function handleDbError(err: unknown, res: Response) {
  const error = asDbError(err);
  if (error.status === 409) return res.status(409).json({ errors: [error.message] });
  if (error.code === '23505') return res.status(409).json({ errors: ['This value already exists (duplicate).'] });
  if (error.code === '23503') return res.status(409).json({ errors: ['Related record not found, or this record is still in use.'] });
  if (error.code === '23514') return res.status(400).json({ errors: ['Value not allowed.'] });
  return serverError(err, res);
}
