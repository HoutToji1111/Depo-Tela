import { Text, TouchableOpacity, View } from 'react-native';
import { navKeys, navLabel } from './pages';
import { CUSTOMER_NAV, isCustomerPage } from '../features/customer/pages';
import { HISTORY_NAV, isHistoryPage } from '../features/history/pages';
import { PRICE_NAV, isPricePage } from '../features/prices/pages';
import type { PageKey, Role } from '../shared/types';

export type NavMenu = 'customer' | 'price' | 'history';

type Props = {
  tab: PageKey;
  role: Role;
  openMenu: NavMenu | null;
  onToggleMenu: (menu: NavMenu) => void;
  onSelect: (key: PageKey) => void;
};

export function NavBar({ tab, role, openMenu, onToggleMenu, onSelect }: Props) {
  const keys = navKeys(role);

  const navButton = (key: PageKey) => {
    const active = tab === key;
    return (
      <TouchableOpacity
        key={key}
        className={`rounded-md px-3 py-2 ${active ? 'bg-white' : 'bg-transparent'}`}
        onPress={() => onSelect(key)}
      >
        <Text className={`text-sm ${active ? 'font-semibold text-navy' : 'text-slate-300'}`}>
          {navLabel(key)}
        </Text>
      </TouchableOpacity>
    );
  };

  const dropdown = (menu: NavMenu, label: string, items: PageKey[], active: boolean) => {
    const open = openMenu === menu;
    return (
      <View className="relative z-50">
        <TouchableOpacity
          className={`flex-row items-center gap-1 rounded-md px-3 py-2 ${active || open ? 'bg-white' : 'bg-transparent'}`}
          onPress={() => onToggleMenu(menu)}
        >
          <Text className={`text-sm ${active || open ? 'font-semibold text-navy' : 'text-slate-300'}`}>
            {label}
          </Text>
          <Text className={`text-xs ${active || open ? 'text-navy' : 'text-slate-300'}`}>
            {open ? '▴' : '▾'}
          </Text>
        </TouchableOpacity>
        {open ? (
          <View className="absolute left-0 top-full z-50 mt-1 min-w-[220px] overflow-hidden rounded-md bg-[#16325c] shadow-lg">
            {items.map((key, index) => (
              <TouchableOpacity
                key={key}
                className={`px-4 py-3 ${index > 0 ? 'border-t border-white/15' : ''} ${tab === key ? 'bg-white/10' : ''}`}
                onPress={() => onSelect(key)}
              >
                <Text className="text-sm text-white">{navLabel(key)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View className="mt-2 flex-row flex-wrap gap-1 pb-1">
      {navButton('dashboard')}
      {dropdown('customer', 'Customer', CUSTOMER_NAV, isCustomerPage(tab))}
      {navButton('fuelTypes')}
      {dropdown('price', 'Prices', PRICE_NAV, isPricePage(tab))}
      {keys.filter((key) => key !== 'fuelTypes' && key !== 'accounts').map((key) => navButton(key))}
      {dropdown('history', 'History', HISTORY_NAV, isHistoryPage(tab))}
      {keys.includes('accounts') ? navButton('accounts') : null}
    </View>
  );
}
