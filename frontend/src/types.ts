export type Role = 'admin' | 'operation';

export type User = {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  hasPassword: boolean;
  google: boolean;
};

export type Option = { value: string; label: string };

export type Options = {
  genders: string[];
  statuses: string[];
  teachers: { id: number; label: string }[];
  classes: { id: number; label: string }[];
  students: { id: number; label: string }[];
};

export type FieldType = 'text' | 'email' | 'date' | 'password' | 'select';

export type Field = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  optionalOnEdit?: boolean;
  source?: string;
  today?: boolean;
};

export type PageKey = 'students' | 'teachers' | 'classes' | 'attendance' | 'approvals' | 'history' | 'accounts';

export type PageConfig = {
  title: string;
  api: string;
  adminOnly?: boolean;
  accounts?: boolean;
  columns: [string, string, string?][];
  fields: Field[];
};

export type RecordRow = Record<string, unknown> & { id: number };

export type ApprovalRow = {
  id: number;
  entity: string;
  entityLabel: string;
  entityId: number | null;
  action: string;
  details: string[];
  status: 'pending' | 'approved' | 'rejected';
  requestedByName: string;
  when: string;
};

export type HistoryRow = {
  id: number;
  entity: string;
  entityLabel: string;
  entityId: number | null;
  action: string;
  details: string[];
  when: string;
};
