import type { PageConfig, PageKey } from './types';

const customerFields = [
  { key: 'fullName', label: 'Full name', type: 'text' as const, required: true },
  { key: 'phone', label: 'Phone', type: 'text' as const },
  { key: 'address', label: 'Address', type: 'text' as const },
];

export const PAGES: Record<Exclude<PageKey, 'historyVehicle' | 'historyWholesale'>, PageConfig> = {
  vehicleCustomers: {
    title: 'Vehicle Customer',
    api: '/api/vehicle-customers',
    columns: [
      ['fullName', 'Name'],
      ['phone', 'Phone'],
      ['address', 'Address'],
    ],
    fields: customerFields,
  },
  wholesaleCustomers: {
    title: 'Wholesale',
    api: '/api/wholesale-customers',
    columns: [
      ['fullName', 'Name'],
      ['phone', 'Phone'],
      ['address', 'Address'],
    ],
    fields: customerFields,
  },
  wholesaleOrders: {
    title: 'Wholesale order',
    api: '/api/wholesale-orders',
    columns: [
      ['customerName', 'Customer name'],
      ['fuelType', 'Fuel type'],
      ['fuelCans', 'Fuel cans'],
      ['totalPay', 'Total (៛)'],
      ['grandTotal', 'Grand total (៛)'],
      ['orderDate', 'Order date'],
    ],
    fields: [
      { key: 'customerId', label: 'Customer name', type: 'select', source: 'wholesaleCustomers', required: true },
      { key: 'orderDate', label: 'Order date', type: 'date', required: true, today: true },
      { key: 'fuelType', label: 'Fuel type 1', type: 'select', source: 'fuelTypes', required: true },
      { key: 'fuelCans', label: 'Fuel cans 1', type: 'number', required: true },
      { key: 'liters', label: 'Liters 1', type: 'number', required: true, readOnly: true },
      { key: 'pricePerLiter', label: 'Price 1 per 30L (៛)', type: 'number', required: true, readOnly: true },
      { key: 'totalPay1', label: 'Total 1 (៛)', type: 'number', required: true, readOnly: true },
      { key: 'fuelType2', label: 'Fuel type 2', type: 'select', source: 'fuelTypes' },
      { key: 'fuelCans2', label: 'Fuel cans 2', type: 'number' },
      { key: 'liters2', label: 'Liters 2', type: 'number', readOnly: true },
      { key: 'pricePerLiter2', label: 'Price 2 per 30L (៛)', type: 'number', readOnly: true },
      { key: 'totalPay2', label: 'Total 2 (៛)', type: 'number', readOnly: true },
      { key: 'totalPay', label: 'Grand total (៛)', type: 'number', required: true, readOnly: true },
    ],
  },
  fuelTypes: {
    title: 'Fuel types',
    api: '/api/fuel-types',
    columns: [
      ['name', 'Fuel type'],
    ],
    fields: [
      { key: 'name', label: 'Fuel type', type: 'text', required: true },
    ],
  },
  vehiclePrices: {
    title: 'Vehicle Customer Prices',
    api: '/api/vehicle-prices',
    columns: [
      ['fuelType', 'Fuel type'],
      ['pricePerLiter', 'Price per liter (៛)'],
      ['effectiveDate', 'Effective date'],
    ],
    fields: [
      { key: 'fuelType', label: 'Fuel type', type: 'select', source: 'fuelTypes', required: true },
      { key: 'pricePerLiter', label: 'Price per liter (៛)', type: 'number', required: true },
      { key: 'effectiveDate', label: 'Effective date', type: 'date', required: true, today: true },
    ],
  },
  wholesalePrices: {
    title: 'Wholesale Prices',
    api: '/api/wholesale-prices',
    columns: [
      ['fuelType', 'Fuel type'],
      ['pricePerLiter', 'Price per 30L (៛)'],
      ['effectiveDate', 'Effective date'],
    ],
    fields: [
      { key: 'fuelType', label: 'Fuel type', type: 'select', source: 'fuelTypes', required: true },
      { key: 'pricePerLiter', label: 'Price per 30L (៛)', type: 'number', required: true },
      { key: 'effectiveDate', label: 'Effective date', type: 'date', required: true, today: true },
    ],
  },
  customerTrucks: {
    title: 'Vehicle',
    api: '/api/customer-trucks',
    columns: [
      ['plateNumber', 'Plate number'],
      ['customerName', 'Customer name'],
      ['driverName', 'Driver name'],
      ['fuelType', 'Fuel type'],
      ['liters', 'How many liters'],
      ['pricePerLiter', 'Price (៛)'],
      ['totalPay', 'Total pay (៛)'],
      ['saleDate', 'Sale date'],
    ],
    fields: [
      { key: 'plateNumber', label: 'Plate number', type: 'text', required: true },
      { key: 'customerId', label: 'Customer name', type: 'select', source: 'customers', required: true },
      { key: 'driverName', label: 'Driver name', type: 'text', required: true },
      { key: 'fuelType', label: 'Fuel type', type: 'select', source: 'fuelTypes', required: true },
      { key: 'liters', label: 'How many liters', type: 'number', required: true },
      { key: 'pricePerLiter', label: 'Price per liter (៛)', type: 'number', required: true, readOnly: true },
      { key: 'totalPay', label: 'Total pay (៛)', type: 'number', required: true, readOnly: true },
      { key: 'saleDate', label: 'Sale date', type: 'date', required: true, today: true },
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

export const CUSTOMER_NAV: PageKey[] = ['vehicleCustomers', 'wholesaleCustomers'];
export const PRICE_NAV: PageKey[] = ['vehiclePrices', 'wholesalePrices'];
export const HISTORY_NAV: PageKey[] = ['historyVehicle', 'historyWholesale'];

const PAGE_KEYS: PageKey[] = [
  'vehicleCustomers',
  'wholesaleCustomers',
  'wholesaleOrders',
  'fuelTypes',
  'vehiclePrices',
  'wholesalePrices',
  'customerTrucks',
  'historyVehicle',
  'historyWholesale',
  'accounts',
];
const PAGE_STORAGE_KEY = 'depo-tela-gas-station.page';
const DEFAULT_PAGE: PageKey = 'vehicleCustomers';

export function isPageKey(value: string): value is PageKey {
  return (PAGE_KEYS as string[]).includes(value);
}

function allowedPage(key: PageKey, role?: string): PageKey {
  if (key === 'accounts' && role && role !== 'admin') return DEFAULT_PAGE;
  return key;
}

export function readCurrentPage(role?: string): PageKey {
  if (typeof window === 'undefined') return DEFAULT_PAGE;
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (isPageKey(hash)) return allowedPage(hash, role);
  try {
    const stored = window.localStorage.getItem(PAGE_STORAGE_KEY);
    if (stored && isPageKey(stored)) return allowedPage(stored, role);
  } catch {
    /* ignore blocked storage */
  }
  return DEFAULT_PAGE;
}

export function writeCurrentPage(key: PageKey) {
  if (typeof window === 'undefined') return;
  const nextHash = `#${key}`;
  if (window.location.hash !== nextHash) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${nextHash}`);
  }
  try {
    window.localStorage.setItem(PAGE_STORAGE_KEY, key);
  } catch {
    /* ignore blocked storage */
  }
}

export function navKeys(role: string): PageKey[] {
  const keys: PageKey[] = ['fuelTypes', 'wholesaleOrders', 'customerTrucks'];
  if (role === 'admin') keys.push('accounts');
  return keys;
}

export function isCustomerPage(key: PageKey) {
  return CUSTOMER_NAV.includes(key);
}

export function isPricePage(key: PageKey) {
  return PRICE_NAV.includes(key);
}

export function isHistoryPage(key: PageKey): key is 'historyVehicle' | 'historyWholesale' {
  return HISTORY_NAV.includes(key);
}

export function navLabel(key: PageKey, _role: string) {
  if (key === 'historyVehicle') return 'Vehicle';
  if (key === 'historyWholesale') return 'Wholesale order';
  if (key === 'vehiclePrices') return 'Vehicle Customer';
  if (key === 'wholesalePrices') return 'Wholesale';
  return PAGES[key as keyof typeof PAGES].title;
}
