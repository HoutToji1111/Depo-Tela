import type { PageConfig, PageKey } from '../../shared/types';

const customerFields = [
  { key: 'fullName', label: 'Full name', type: 'text' as const, required: true },
  { key: 'phone', label: 'Phone', type: 'text' as const },
  { key: 'address', label: 'Address', type: 'text' as const },
];

export const vehicleCustomerPage: PageConfig = {
  title: 'Vehicle Customer',
  api: '/api/vehicle-customers',
  columns: [
    ['fullName', 'Name'],
    ['phone', 'Phone'],
    ['address', 'Address'],
  ],
  fields: customerFields,
};

export const wholesaleCustomerPage: PageConfig = {
  title: 'Wholesale',
  api: '/api/wholesale-customers',
  columns: [
    ['fullName', 'Name'],
    ['phone', 'Phone'],
    ['address', 'Address'],
  ],
  fields: customerFields,
};

export const CUSTOMER_NAV: PageKey[] = ['vehicleCustomers', 'wholesaleCustomers'];

export function isCustomerPage(key: PageKey): key is 'vehicleCustomers' | 'wholesaleCustomers' {
  return CUSTOMER_NAV.includes(key);
}
