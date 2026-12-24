import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { api, ApiError } from '../../app/client';
import { useAuth } from '../auth/AuthContext';
import { navLabel } from '../../app/pages';
import { Badge, Empty, Notice } from '../../shared/ui';
import { StatCard } from '../../shared/StatCard';
import { SalesChart } from './SalesChart';
import { formatDate } from '../../shared/dates';
import { riel } from '../../shared/format';
import type { Dashboard, PageKey } from '../../shared/types';

type Props = {
  compact: boolean;
  onOpen: (key: PageKey) => void;
};

function Panel({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <View className={`min-w-0 rounded-lg bg-white p-4 shadow-sm ${className}`}>
      <Text className="mb-3 text-base font-bold text-navy">{title}</Text>
      {children}
    </View>
  );
}

function ShortcutCard({ group, label, count, note, onPress }: {
  group: string;
  label: string;
  count: number;
  note: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      className="min-w-[150px] flex-1 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm"
      onPress={onPress}
    >
      <Text className="text-[11px] font-semibold uppercase text-slate-400">{group}</Text>
      <Text className="mt-0.5 text-sm font-semibold text-navy" numberOfLines={1}>{label}</Text>
      <View className="mt-2 flex-row items-end justify-between">
        <Text className="text-2xl font-bold text-navy">{count.toLocaleString('en-US')}</Text>
        <Text className="text-xs text-slate-500">{note} ›</Text>
      </View>
    </TouchableOpacity>
  );
}

export function DashboardScreen({ compact, onOpen }: Props) {
  const { user, refresh } = useAuth();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const me = await refresh();
      if (!me) return;
      setData(await api<Dashboard>('/api/dashboard'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load');
      setTimeout(() => setError(''), 3500);
    }
  }, [refresh]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View>
      <Text className="mb-3 text-xl font-bold text-navy">Dashboard</Text>
      <Notice text={error} error />
      {data ? (
        <DashboardBody data={data} role={user!.role} compact={compact} onOpen={onOpen} />
      ) : (
        <Empty text="Loading dashboard..." />
      )}
    </View>
  );
}

function DashboardBody({
  data,
  role,
  compact,
  onOpen,
}: {
  data: Dashboard;
  role: 'admin' | 'operation';
  compact: boolean;
  onOpen: (key: PageKey) => void;
}) {
  const { today, counts } = data;

  const shortcuts: { key: PageKey; group: string; count: number; note: string }[] = [
    { key: 'vehicleCustomers', group: 'Customer', count: counts.vehicleCustomers, note: 'customers' },
    { key: 'wholesaleCustomers', group: 'Customer', count: counts.wholesaleCustomers, note: 'customers' },
    { key: 'fuelTypes', group: 'Fuel', count: counts.fuelTypes, note: 'types' },
    { key: 'vehiclePrices', group: 'Prices', count: counts.vehiclePrices, note: 'prices' },
    { key: 'wholesalePrices', group: 'Prices', count: counts.wholesalePrices, note: 'prices' },
    { key: 'wholesaleOrders', group: 'Sales', count: today.wholesale.orderCount, note: 'today' },
    { key: 'customerTrucks', group: 'Sales', count: counts.vehicleSales, note: 'sales' },
    { key: 'historyVehicle', group: 'History', count: counts.vehicleSales, note: 'records' },
    { key: 'historyWholesale', group: 'History', count: counts.wholesaleOrders, note: 'records' },
  ];
  if (role === 'admin') shortcuts.push({ key: 'accounts', group: 'Admin', count: counts.accounts, note: 'users' });

  const priceGroups = [
    { label: 'Vehicle Customer (per liter)', list: data.prices.filter((price) => price.customerType === 'vehicle') },
    { label: 'Wholesale (per 30L)', list: data.prices.filter((price) => price.customerType === 'wholesale') },
  ];

  return (
    <View className="gap-4">
      <View className={compact ? 'gap-2' : 'flex-row flex-wrap gap-3'}>
        <StatCard accent label="Today's total" value={riel(today.totalPay)} note={formatDate(data.date)} />
        <StatCard
          label="Vehicle sales today"
          value={riel(today.vehicle.totalPay)}
          note={`${today.vehicle.saleCount} sales · ${today.vehicle.totalLiters.toLocaleString('en-US')} L`}
        />
        <StatCard
          label="Wholesale today"
          value={riel(today.wholesale.totalPay)}
          note={`${today.wholesale.orderCount} orders · ${today.wholesale.totalCans.toLocaleString('en-US')} cans`}
        />
        <StatCard
          label="Wholesale customers today"
          value={String(today.wholesale.customerCount)}
          note={`${today.wholesale.totalLiters.toLocaleString('en-US')} L`}
        />
      </View>

      <View className={compact ? 'gap-4' : 'flex-row gap-4'}>
        <Panel title="Sales, last 7 days (៛)" className={compact ? '' : 'flex-[3]'}>
          <SalesChart week={data.week} />
        </Panel>
        <Panel title="Current prices" className={compact ? '' : 'flex-[2]'}>
          {data.prices.length ? (
            <View className="gap-3">
              {priceGroups.map(({ label, list }) => (
                <View key={label}>
                  <Text className="mb-1 text-xs font-semibold uppercase text-slate-500">{label}</Text>
                  {list.map((price) => (
                    <View key={price.fuelType} className="flex-row justify-between border-b border-slate-100 py-1.5">
                      <Text className="text-sm text-slate-700">{price.fuelType}</Text>
                      <Text className="text-sm font-semibold text-navy">{riel(price.price)}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          ) : (
            <Empty text="No prices yet." />
          )}
        </Panel>
      </View>

      <View>
        <Text className="mb-2 text-base font-bold text-navy">Go to</Text>
        <View className="flex-row flex-wrap gap-3">
          {shortcuts.map((item) => (
            <ShortcutCard
              key={item.key}
              group={item.group}
              label={navLabel(item.key)}
              count={item.count}
              note={item.note}
              onPress={() => onOpen(item.key)}
            />
          ))}
        </View>
      </View>

      <Panel title="Recent sales">
        {data.recent.length ? (
          data.recent.map((sale) => (
            <TouchableOpacity
              key={`${sale.kind}-${sale.id}`}
              className="flex-row items-center gap-3 border-b border-slate-100 py-2"
              onPress={() => onOpen(sale.kind === 'vehicle' ? 'historyVehicle' : 'historyWholesale')}
            >
              <Badge value={sale.kind === 'vehicle' ? 'Vehicle' : 'Wholesale'} />
              <View className="min-w-0 flex-1">
                <Text className="text-sm font-semibold text-slate-800" numberOfLines={1}>{sale.customerName}</Text>
                <Text className="text-xs text-slate-500" numberOfLines={1}>{sale.detail} · {sale.date}</Text>
              </View>
              <Text className="text-sm font-semibold text-navy">{riel(sale.total)}</Text>
            </TouchableOpacity>
          ))
        ) : (
          <Empty text="No sales yet." />
        )}
      </Panel>
    </View>
  );
}
