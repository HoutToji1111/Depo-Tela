import type { Request, Response } from 'express';
import { formOptions } from '../services/options.service';
import { serverError } from '../utils/errors';

export async function getOptions(_req: Request, res: Response) {
  try {
    res.json(await formOptions());
  } catch (err) {
    serverError(err, res);
  }
}
