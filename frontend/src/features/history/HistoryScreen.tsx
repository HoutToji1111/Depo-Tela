import { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { api, ApiError } from '../../app/client';
import { useAuth } from '../auth/AuthContext';
import { Badge, Empty, Notice, SmallButton } from '../../shared/ui';
import { ResponsiveTable } from '../../shared/ResponsiveTable';
import { toIsoDate } from '../../shared/dates';
import { cellText } from '../../shared/format';
import { keepWholesaleOrders, orderId, wholesaleFuelRows } from '../wholesale/rows';
import { vehicleSalesPage } from '../vehicle/pages';
import { wholesaleOrderPage } from '../wholesale/pages';
import { historyTitle, type HistoryTab } from './pages';
import type { RecordRow } from '../../shared/types';

type Props = {
  tab: HistoryTab;
  compact: boolean;
};

export function HistoryScreen({ tab, compact }: Props) {
  const { refresh } = useAuth();
  const [query, setQuery] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [error, setError] = useState('');

  const wholesale = tab === 'historyWholesale';
  const columns = wholesale ? wholesaleOrderPage.columns : vehicleSalesPage.columns;

  const load = useCallback(async () => {
    try {
      const me = await refresh();
      if (!me) return;
      setRows(await api<RecordRow[]>(`/api/history?type=${wholesale ? 'wholesale' : 'vehicle'}`));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load');
      setTimeout(() => setError(''), 3500);
    }
  }, [refresh, wholesale]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredRows = useMemo(() => {
    const q = query.toLowerCase();
    const date = historyDate.trim();
    if (!q && !date) return [];
    const source = wholesale ? wholesaleFuelRows(rows) : rows;
    const match = (row: RecordRow) => {
      if (date) {
        const rowDate = toIsoDate(row.orderDate ?? row.saleDate ?? '');
        if (rowDate !== toIsoDate(date)) return false;
      }
      if (!q) return true;
      return columns.some(([key]) => cellText(row, key).toLowerCase().includes(q));
    };
    if (wholesale) return keepWholesaleOrders(source, match);
    return source.filter(match);
  }, [rows, query, historyDate, wholesale, columns]);

  const waiting = !query.trim() && !historyDate.trim();
  const body = filteredRows.length ? (
    <ResponsiveTable
      compact={compact}
      rows={filteredRows}
      columns={columns.map(([key, label, kind]) => ({
        label,
        cell: (row: RecordRow) => kind === 'badge' ? <Badge value={cellText(row, key)} /> : cellText(row, key),
      }))}
      groupBy={wholesale ? (row) => orderId(row) : undefined}
      sharedLabels={wholesale ? ['Customer name', 'Grand total (៛)', 'Order date'] : undefined}
    />
  ) : (
    <Empty text={waiting ? 'Search or pick a date to view history.' : 'No records found.'} />
  );

  return (
    <View>
      <View className={compact ? 'mb-3 gap-2' : 'mb-3 flex-row flex-wrap items-center justify-between gap-3'}>
        <Text className="min-w-0 flex-1 text-xl font-bold text-navy">{historyTitle(tab)}</Text>
        <View className={compact ? 'gap-2' : 'flex-row items-center gap-2'}>
          <TextInput
            className={`${compact ? 'w-full' : 'w-[220px]'} rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm`}
            placeholder="Search name or date..."
            value={query}
            onChangeText={setQuery}
          />
          <TextInput
            className={`${compact ? 'w-full' : 'w-[160px]'} rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm`}
            placeholder="Date DD/MM/YYYY"
            value={historyDate}
            onChangeText={setHistoryDate}
          />
          <SmallButton
            label="Clear"
            onPress={() => {
              setQuery('');
              setHistoryDate('');
            }}
          />
        </View>
      </View>

      <Notice text={error} error />

      <View className="w-full min-w-0 overflow-hidden rounded-lg bg-white shadow-sm">
        {body}
      </View>
    </View>
  );
}
