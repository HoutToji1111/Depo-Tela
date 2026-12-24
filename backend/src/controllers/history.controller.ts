import type { Request, Response } from 'express';
import { auditLog, salesHistory } from '../services/history.service';
import { AUDIT_ENTITIES, renderAuditLog } from '../views/auditLog.view';
import { serverError } from '../utils/errors';

export async function listSales(req: Request, res: Response) {
  const type = String(req.query.type || '');
  if (type !== 'vehicle' && type !== 'wholesale') {
    return res.status(400).json({ errors: ['Choose vehicle or wholesale'] });
  }
  try {
    res.json(await salesHistory(type));
  } catch (err) {
    serverError(err, res);
  }
}

export async function auditLogPage(req: Request, res: Response) {
  const entity = AUDIT_ENTITIES.some((item) => item.value === req.query.entity) ? String(req.query.entity) : '';
  const q = String(req.query.q || '').trim().slice(0, 80);
  try {
    const rows = await auditLog(entity, q);
    res.set('Cache-Control', 'no-store');
    res.send(renderAuditLog({ user: req.session.user!, entity, q, rows }));
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
}
