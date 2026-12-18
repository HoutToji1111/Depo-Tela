// Generic DTO helpers.
// A DTO describes: the input fields (with validation rules) and the output shape.

/**
 * Validate a request body against a DTO and return column-named values.
 * Returns { value, errors }.
 */
function parseInput(dto, body) {
  const value = {};
  const errors = [];
  body = body || {};

  for (const f of dto.fields) {
    let v = body[f.key];
    const empty = v === undefined || v === null || String(v).trim() === '';

    if (empty) {
      if (f.required) errors.push(`${f.label || f.key} is required`);
      value[f.column] = null;
      continue;
    }

    v = typeof v === 'string' ? v.trim() : v;

    switch (f.type) {
      case 'string':
        if (f.max && String(v).length > f.max) errors.push(`${f.label || f.key} must be at most ${f.max} characters`);
        break;
      case 'email':
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors.push(`${f.label || f.key} is not a valid email`);
        break;
      case 'int':
        if (!Number.isInteger(Number(v))) errors.push(`${f.label || f.key} must be a number`);
        else v = Number(v);
        break;
      case 'date':
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v))) errors.push(`${f.label || f.key} must be a date (YYYY-MM-DD)`);
        break;
      case 'enum':
        if (!f.values.includes(v)) errors.push(`${f.label || f.key} must be one of: ${f.values.join(', ')}`);
        break;
    }
    value[f.column] = v;
  }
  return { value, errors };
}

/** Convert a database row to the response DTO (camelCase). */
function toResponse(dto, row) {
  const out = { id: row.id };
  for (const f of dto.fields) out[f.key] = row[f.column] ?? null;
  for (const f of dto.extra || []) out[f.key] = row[f.column] ?? null;
  return out;
}

module.exports = { parseInput, toResponse };
