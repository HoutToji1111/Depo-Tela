export type Role = 'admin' | 'operation';

export type SessionUser = {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  hasPassword: boolean;
  google: boolean;
};

export type UserRow = {
  id: number;
  full_name: string;
  email: string;
  password_hash: string | null;
  google_id: string | null;
  role: Role;
  created_at: Date | string;
};

export type FieldType = 'string' | 'email' | 'int' | 'number' | 'date' | 'enum';

export type DtoField = {
  key: string;
  column: string;
  type: FieldType;
  required?: boolean;
  max?: number;
  label?: string;
  values?: readonly string[];
};

export type ExtraField = { key: string; column: string };

export type EntityDto = {
  entity: string;
  table: string;
  select: string;
  order: string;
  fields: DtoField[];
  extra?: ExtraField[];
  filter?: string;
};

export type DbError = Error & { code?: string; status?: number };

export function asDbError(err: unknown): DbError {
  if (err instanceof Error) return err as DbError;
  const wrapped = new Error(String(err)) as DbError;
  return wrapped;
}
