import type { EntityDto } from '../types';

type Body = Record<string, unknown> | undefined;

export function parseInput(dto: EntityDto, body: Body) {
  const value: Record<string, unknown> = {};
  const errors: string[] = [];
  const input = body || {};

  for (const field of dto.fields) {
    let raw = input[field.key];
    const empty = raw === undefined || raw === null || String(raw).trim() === '';

    if (empty) {
      if (field.required) errors.push(`${field.label || field.key} is required`);
      value[field.column] = null;
      continue;
    }

    raw = typeof raw === 'string' ? raw.trim() : raw;

    switch (field.type) {
      case 'string':
        if (field.max && String(raw).length > field.max) {
          errors.push(`${field.label || field.key} must be at most ${field.max} characters`);
        }
        break;
      case 'email':
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(raw))) {
          errors.push(`${field.label || field.key} is not a valid email`);
        }
        break;
      case 'int':
        if (!Number.isInteger(Number(raw))) errors.push(`${field.label || field.key} must be a number`);
        else raw = Number(raw);
        break;
      case 'date':
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(raw)) || Number.isNaN(Date.parse(String(raw)))) {
          errors.push(`${field.label || field.key} must be a date (YYYY-MM-DD)`);
        }
        break;
      case 'enum':
        if (!field.values?.includes(String(raw))) {
          errors.push(`${field.label || field.key} must be one of: ${(field.values || []).join(', ')}`);
        }
        break;
    }
    value[field.column] = raw;
  }
  return { value, errors };
}

export function toResponse(dto: EntityDto, row: Record<string, unknown>) {
  const out: Record<string, unknown> = { id: row.id };
  for (const field of dto.fields) out[field.key] = row[field.column] ?? null;
  for (const field of dto.extra || []) out[field.key] = row[field.column] ?? null;
  return out;
}
