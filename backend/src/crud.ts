import express, { type Request, type Response } from 'express';
import pool from './db';
import { log } from './history';
import { queueChange } from './approvals';
import { parseInput, toResponse } from './dto/validate';
import { asDbError, type EntityDto } from './types';

function handleDbError(err: unknown, res: Response) {
  const error = asDbError(err);
  if (error.status === 409) return res.status(409).json({ errors: [error.message] });
  if (error.code === '23505') return res.status(409).json({ errors: ['This value already exists (duplicate).'] });
  if (error.code === '23503') return res.status(409).json({ errors: ['Related record not found, or this record is still in use.'] });
  if (error.code === '23514') return res.status(400).json({ errors: ['Value not allowed.'] });
  console.error(err);
  return res.status(500).json({ errors: ['Server error'] });
}

function isOperation(req: Request) {
  return req.session.user?.role === 'operation';
}

export default function crudRouter(dto: EntityDto) {
  const router = express.Router();
  const cols = dto.fields.map((field) => field.column);

  router.get('/', async (_req, res) => {
    try {
      const { rows } = await pool.query(`${dto.select} ORDER BY ${dto.order}`);
      res.json(rows.map((row) => toResponse(dto, row)));
    } catch (err) { handleDbError(err, res); }
  });

  router.get('/:id', async (req, res) => {
    try {
      const { rows } = await pool.query(`${dto.select} WHERE t.id = $1`, [req.params.id]);
      if (!rows.length) return res.status(404).json({ errors: ['Not found'] });
      res.json(toResponse(dto, rows[0]));
    } catch (err) { handleDbError(err, res); }
  });

  router.post('/', async (req, res) => {
    const { value, errors } = parseInput(dto, req.body);
    if (errors.length) return res.status(400).json({ errors });
    try {
      if (isOperation(req)) {
        const pending = await queueChange({
          entity: dto.entity,
          entityId: null,
          action: 'CREATE',
          payload: { after: value },
          userId: req.session.user!.id,
        });
        return res.status(202).json({ pending: true, id: pending.id });
      }
      const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
      const ins = await pool.query(
        `INSERT INTO ${dto.table} (${cols.join(', ')}) VALUES (${placeholders}) RETURNING id`,
        cols.map((column) => value[column])
      );
      const id = ins.rows[0].id as number;
      await log(dto.entity, id, 'CREATE', value);
      const { rows } = await pool.query(`${dto.select} WHERE t.id = $1`, [id]);
      res.status(201).json(toResponse(dto, rows[0]));
    } catch (err) { handleDbError(err, res); }
  });

  router.put('/:id', async (req, res) => {
    const { value, errors } = parseInput(dto, req.body);
    if (errors.length) return res.status(400).json({ errors });
    try {
      const before = await pool.query(`SELECT * FROM ${dto.table} WHERE id = $1`, [req.params.id]);
      if (!before.rows.length) return res.status(404).json({ errors: ['Not found'] });
      if (isOperation(req)) {
        const pending = await queueChange({
          entity: dto.entity,
          entityId: Number(req.params.id),
          action: 'UPDATE',
          payload: { before: before.rows[0], after: value },
          userId: req.session.user!.id,
        });
        return res.status(202).json({ pending: true, id: pending.id });
      }

      const sets = cols.map((column, i) => `${column} = $${i + 1}`).join(', ');
      await pool.query(
        `UPDATE ${dto.table} SET ${sets} WHERE id = $${cols.length + 1}`,
        [...cols.map((column) => value[column]), req.params.id]
      );
      await log(dto.entity, Number(req.params.id), 'UPDATE', { before: before.rows[0], after: value });
      const { rows } = await pool.query(`${dto.select} WHERE t.id = $1`, [req.params.id]);
      res.json(toResponse(dto, rows[0]));
    } catch (err) { handleDbError(err, res); }
  });

  router.delete('/:id', async (req, res) => {
    try {
      const before = await pool.query(`SELECT * FROM ${dto.table} WHERE id = $1`, [req.params.id]);
      if (!before.rows.length) return res.status(404).json({ errors: ['Not found'] });
      if (isOperation(req)) {
        const pending = await queueChange({
          entity: dto.entity,
          entityId: Number(req.params.id),
          action: 'DELETE',
          payload: { before: before.rows[0] },
          userId: req.session.user!.id,
        });
        return res.status(202).json({ pending: true, id: pending.id });
      }
      await pool.query(`DELETE FROM ${dto.table} WHERE id = $1`, [req.params.id]);
      await log(dto.entity, Number(req.params.id), 'DELETE', before.rows[0]);
      res.json({ deleted: true });
    } catch (err) { handleDbError(err, res); }
  });

  return router;
}
