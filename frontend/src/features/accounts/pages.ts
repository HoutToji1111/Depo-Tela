import type { PageConfig } from '../../shared/types';

export const accountsPage: PageConfig = {
  title: 'Accounts',
  api: '/api/users',
  adminOnly: true,
  accounts: true,
  columns: [
    ['fullName', 'Name'],
    ['email', 'Email'],
    ['signIn', 'Sign-in'],
    ['role', 'Role'],
  ],
  fields: [
    { key: 'fullName', label: 'Full name', type: 'text', required: true },
    { key: 'email', label: 'Email', type: 'email', required: true },
    { key: 'role', label: 'Role', type: 'select', source: 'roles', required: true },
    { key: 'password', label: 'Password', type: 'password', required: true, optionalOnEdit: true },
  ],
};
