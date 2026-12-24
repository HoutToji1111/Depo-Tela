import type { PageKey } from '../../shared/types';

export const HISTORY_NAV: PageKey[] = ['historyVehicle', 'historyWholesale'];
export type HistoryTab = 'historyVehicle' | 'historyWholesale';

export function isHistoryPage(key: PageKey): key is HistoryTab {
  return HISTORY_NAV.includes(key);
}

export function historyTitle(tab: HistoryTab) {
  return tab === 'historyWholesale' ? 'Wholesale order history' : 'Vehicle history';
}
