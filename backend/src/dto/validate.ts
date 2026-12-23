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
      case 'number':
        if (!Number.isFinite(Number(raw)) || Number(raw) < 0) {
          errors.push(`${field.label || field.key} must be a number 0 or greater`);
        } else {
          raw = Number(raw);
        }
        break;
      case 'date': {
        const iso = toIsoDate(String(raw));
        if (!iso || Number.isNaN(Date.parse(iso))) {
          errors.push(`${field.label || field.key} must be a date (DD/MM/YYYY)`);
        } else {
          raw = iso;
        }
        break;
      }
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

function toIsoDate(value: string) {
  const text = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return '';
  const day = match[1].padStart(2, '0');
  const month = match[2].padStart(2, '0');
  const iso = `${match[3]}-${month}-${day}`;
  const parsed = new Date(`${iso}T00:00:00`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== Number(match[3]) ||
    parsed.getMonth() + 1 !== Number(month) ||
    parsed.getDate() !== Number(day)
  ) {
    return '';
  }
  return iso;
}

function asDateText(value: unknown) {
  if (value == null || value === '') return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${day}/${month}/${year}`;
  }
  const text = String(value);
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return text;
}

export function toResponse(dto: EntityDto, row: Record<string, unknown>) {
  const out: Record<string, unknown> = { id: row.id };
  for (const field of dto.fields) {
    const value = row[field.column] ?? null;
    out[field.key] = field.type === 'date' ? asDateText(value) : value;
  }
  for (const field of dto.extra || []) out[field.key] = row[field.column] ?? null;
  return out;
}
