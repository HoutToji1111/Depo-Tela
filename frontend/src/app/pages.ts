import type { PageKey } from '../shared/types';

const PAGE_KEYS: PageKey[] = [
  'dashboard',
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
export const DEFAULT_PAGE: PageKey = 'dashboard';

const NAV_LABEL: Record<PageKey, string> = {
  dashboard: 'Dashboard',
  vehicleCustomers: 'Vehicle Customer',
  wholesaleCustomers: 'Wholesale',
  wholesaleOrders: 'Wholesale order',
  fuelTypes: 'Fuel types',
  vehiclePrices: 'Vehicle Customer',
  wholesalePrices: 'Wholesale',
  customerTrucks: 'Vehicle',
  historyVehicle: 'Vehicle',
  historyWholesale: 'Wholesale order',
  accounts: 'Accounts',
};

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

export function resetToDashboard() {
  writeCurrentPage(DEFAULT_PAGE);
}

export function navKeys(role: string): PageKey[] {
  const keys: PageKey[] = ['fuelTypes', 'wholesaleOrders', 'customerTrucks'];
  if (role === 'admin') keys.push('accounts');
  return keys;
}

export function navLabel(key: PageKey) {
  return NAV_LABEL[key];
}
