import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AccountMenu } from '../features/auth/AccountMenu';
import { AuthProvider, useAuth } from '../features/auth/AuthContext';
import { AuthScreen } from '../features/auth/AuthScreen';
import { readCurrentPage, writeCurrentPage } from './pages';
import { NavBar, type NavMenu } from './NavBar';
import { AccountsScreen } from '../features/accounts/AccountsScreen';
import { CustomerScreen } from '../features/customer/CustomerScreen';
import { isCustomerPage } from '../features/customer/pages';
import { DashboardScreen } from '../features/dashboard/DashboardScreen';
import { FuelTypesScreen } from '../features/fuelTypes/FuelTypesScreen';
import { HistoryScreen } from '../features/history/HistoryScreen';
import { isHistoryPage } from '../features/history/pages';
import { PricesScreen } from '../features/prices/PricesScreen';
import { isPricePage } from '../features/prices/pages';
import { VehicleScreen } from '../features/vehicle/VehicleScreen';
import { WholesaleScreen } from '../features/wholesale/WholesaleScreen';
import type { PageKey } from '../shared/types';

function FeaturePage({
  tab,
  compact,
  onOpen,
}: {
  tab: PageKey;
  compact: boolean;
  onOpen: (key: PageKey) => void;
}) {
  if (tab === 'dashboard') return <DashboardScreen compact={compact} onOpen={onOpen} />;
  if (isHistoryPage(tab)) return <HistoryScreen tab={tab} compact={compact} />;
  if (isCustomerPage(tab)) return <CustomerScreen tab={tab} compact={compact} />;
  if (isPricePage(tab)) return <PricesScreen tab={tab} compact={compact} />;
  if (tab === 'wholesaleOrders') return <WholesaleScreen compact={compact} />;
  if (tab === 'customerTrucks') return <VehicleScreen compact={compact} />;
  if (tab === 'fuelTypes') return <FuelTypesScreen compact={compact} />;
  if (tab === 'accounts') return <AccountsScreen compact={compact} />;
  return null;
}

function SignedInApp() {
  const { user, signOut } = useAuth();
  const width = useWindowDimensions().width;
  const compact = width < 900;
  const [tab, setTab] = useState<PageKey>(() => readCurrentPage(user?.role));
  const [openMenu, setOpenMenu] = useState<NavMenu | null>(null);

  useEffect(() => {
    writeCurrentPage(tab);
  }, [tab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHashChange = () => setTab(readCurrentPage(user?.role));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [user?.role]);

  const selectPage = (key: PageKey) => {
    setOpenMenu(null);
    setTab(key);
  };

  return (
    <SafeAreaView className="relative flex-1 bg-paper" edges={['top', 'left', 'right']}>
      <View className={`relative z-50 bg-navy ${compact ? 'px-4 pt-3 pb-2' : 'px-6 pt-3 pb-2'}`} style={{ overflow: 'visible' }}>
        <View className="flex-row items-center justify-between gap-2">
          <Text className="min-w-0 flex-shrink text-xl font-bold text-white" numberOfLines={1}>Depo Tela Gas Station</Text>
          <AccountMenu user={user!} compact={compact} onSignOut={signOut} />
        </View>
        <NavBar
          tab={tab}
          role={user!.role}
          openMenu={openMenu}
          onToggleMenu={(menu) => setOpenMenu((open) => (open === menu ? null : menu))}
          onSelect={selectPage}
        />
      </View>
      {openMenu ? (
        <Pressable
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 40 }}
          onPress={() => setOpenMenu(null)}
        />
      ) : null}

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32, flexGrow: 1 }} nestedScrollEnabled>
        <View className={`mx-auto w-full min-w-0 max-w-[1100px] ${compact ? 'px-3 pt-4' : 'px-4 pt-6'}`}>
          <FeaturePage key={tab} tab={tab} compact={compact} onOpen={selectPage} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Root() {
  const { user, ready } = useAuth();
  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center bg-paper">
        <ActivityIndicator color="#1f3a5f" />
      </View>
    );
  }
  return user ? <SignedInApp /> : <AuthScreen />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Root />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
