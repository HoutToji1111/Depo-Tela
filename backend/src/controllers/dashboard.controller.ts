import type { Request, Response } from 'express';
import { dashboard } from '../services/report.service';
import { serverError } from '../utils/errors';

export async function getDashboard(_req: Request, res: Response) {
  try {
    res.json(await dashboard());
  } catch (err) {
    serverError(err, res);
  }
}
