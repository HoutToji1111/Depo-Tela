import type { PageConfig, PageKey } from './types';

export const PAGES: Record<Exclude<PageKey, 'approvals' | 'history'>, PageConfig> = {
  students: {
    title: 'Students',
    api: '/api/students',
    columns: [
      ['fullName', 'Name'],
      ['gender', 'Gender'],
      ['email', 'Email'],
      ['dob', 'Date of birth'],
      ['className', 'Class'],
    ],
    fields: [
      { key: 'fullName', label: 'Full name', type: 'text', required: true },
      { key: 'gender', label: 'Gender', type: 'select', source: 'genders', required: true },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'dob', label: 'Date of birth', type: 'date' },
      { key: 'classId', label: 'Class', type: 'select', source: 'classes' },
    ],
  },
  teachers: {
    title: 'Teachers',
    api: '/api/teachers',
    columns: [
      ['fullName', 'Name'],
      ['email', 'Email'],
      ['phone', 'Phone'],
    ],
    fields: [
      { key: 'fullName', label: 'Full name', type: 'text', required: true },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'phone', label: 'Phone', type: 'text' },
    ],
  },
  classes: {
    title: 'Classes',
    api: '/api/classes',
    columns: [
      ['name', 'Class'],
      ['room', 'Room'],
      ['teacherName', 'Teacher'],
    ],
    fields: [
      { key: 'name', label: 'Class name', type: 'text', required: true },
      { key: 'room', label: 'Room', type: 'text' },
      { key: 'teacherId', label: 'Teacher', type: 'select', source: 'teachers' },
    ],
  },
  attendance: {
    title: 'Attendance',
    api: '/api/attendance',
    columns: [
      ['date', 'Date'],
      ['studentName', 'Student'],
      ['className', 'Class'],
      ['status', 'Status', 'badge'],
    ],
    fields: [
      { key: 'date', label: 'Date', type: 'date', required: true, today: true },
      { key: 'studentId', label: 'Student', type: 'select', source: 'students', required: true },
      { key: 'classId', label: 'Class', type: 'select', source: 'classes', required: true },
      { key: 'status', label: 'Status', type: 'select', source: 'statuses', required: true },
    ],
  },
  accounts: {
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
  },
};

export function navKeys(role: string): PageKey[] {
  const keys: PageKey[] = ['students', 'teachers', 'classes', 'attendance', 'approvals'];
  if (role === 'admin') keys.push('history', 'accounts');
  return keys;
}

export function navLabel(key: PageKey, role: string) {
  if (key === 'approvals') return role === 'admin' ? 'Approvals' : 'Pending';
  if (key === 'history') return 'History';
  return PAGES[key as keyof typeof PAGES].title;
}
