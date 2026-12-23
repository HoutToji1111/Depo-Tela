import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, ApiError, fetchOptions } from '../api';
import { useAuth } from '../auth';
import { CUSTOMER_NAV, HISTORY_NAV, PRICE_NAV, isCustomerPage, isHistoryPage, isPricePage, navKeys, navLabel, PAGES, readCurrentPage, writeCurrentPage } from '../catalog';
import { Badge, Empty, Notice, PrimaryButton, ResponsiveTable, SmallButton } from '../components/ui';
import { formatDate, toIsoDate } from '../dates';
import type { Options, PageKey, RecordRow, WholesaleToday } from '../types';
import { FormModal } from './FormModal';

function cellText(row: RecordRow, key: string) {
  if (key === 'pricePerLiter' || key === 'pricePerLiter2' || key === 'totalPay' || key === 'totalPay1' || key === 'totalPay2' || key === 'grandTotal') {
    if (row[key] == null || row[key] === '') return '';
    const amount = Number(row[key]);
    if (!Number.isFinite(amount)) return '';
    if ((key === 'pricePerLiter' || key === 'pricePerLiter2') && (row.customerType === 'wholesale' || row.fuelCans != null)) {
      return `${amount.toLocaleString('en-US')} ៛ / 30L`;
    }
    return `${amount.toLocaleString('en-US')} ៛`;
  }
  if (key === 'liters' || key === 'liters2') {
    if (row[key] == null || row[key] === '') return '';
    const amount = Number(row[key]);
    return Number.isFinite(amount) ? `${amount.toLocaleString('en-US')} L` : '';
  }
  if (key === 'fuelCans' || key === 'fuelCans2') {
    if (row[key] == null || row[key] === '') return '';
    const amount = Number(row[key]);
    if (!Number.isFinite(amount)) return '';
    return `${amount.toLocaleString('en-US')} can${amount === 1 ? '' : 's'}`;
  }
  if (key === 'saleDate' || key === 'effectiveDate' || key === 'orderDate') {
    return formatDate(row[key]);
  }
  if (key === 'role') return row.role === 'admin' ? 'Admin' : 'Operation';
  if (key === 'signIn') {
    if (row.google && row.hasPassword) return 'Google and password';
    if (row.google) return 'Google';
    return 'Password';
  }
  const value = row[key];
  return value == null ? '' : String(value);
}

function orderId(row: RecordRow) {
  return Number(row.orderId ?? row.id);
}

function orderRecord(orders: RecordRow[], row: RecordRow) {
  return orders.find((item) => item.id === orderId(row)) || row;
}

function wholesaleFuelRows(orders: RecordRow[]) {
  const list: RecordRow[] = [];
  for (const order of orders) {
    list.push({
      ...order,
      id: order.id * 10 + 1,
      orderId: order.id,
      fuelType: order.fuelType,
      fuelCans: order.fuelCans,
      totalPay: order.totalPay1 ?? order.totalPay,
      grandTotal: order.totalPay,
    });
    if (order.fuelType2) {
      list.push({
        ...order,
        id: order.id * 10 + 2,
        orderId: order.id,
        fuelType: order.fuelType2,
        fuelCans: order.fuelCans2,
        totalPay: order.totalPay2,
        grandTotal: order.totalPay,
      });
    }
  }
  return list;
}

function keepWholesaleOrders(rows: RecordRow[], match: (row: RecordRow) => boolean) {
  const orderIds = new Set(rows.filter(match).map((row) => orderId(row)));
  return rows.filter((row) => orderIds.has(orderId(row)));
}

export function AppScreen() {
  const { user, signOut, refresh } = useAuth();
  const width = useWindowDimensions().width;
  const compact = width < 900;
  const [tab, setTab] = useState<PageKey>(() => readCurrentPage(user?.role));
  const [query, setQuery] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [wholesaleToday, setWholesaleToday] = useState<WholesaleToday | null>(null);
  const [options, setOptions] = useState<Options | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<RecordRow | null | undefined>(undefined);
  const [formError, setFormError] = useState('');
  const [customerMenuOpen, setCustomerMenuOpen] = useState(false);
  const [priceMenuOpen, setPriceMenuOpen] = useState(false);
  const [historyMenuOpen, setHistoryMenuOpen] = useState(false);

  const keys = navKeys(user!.role);
  const historyPage = isHistoryPage(tab);
  const page = historyPage ? null : PAGES[tab];
  const orderPage = tab === 'wholesaleOrders';
  const historyWholesale = tab === 'historyWholesale';
  const historyColumns = useMemo<[string, string, string?][]>(() => {
    if (!historyPage) return [];
    return historyWholesale ? PAGES.wholesaleOrders.columns : PAGES.customerTrucks.columns;
  }, [historyPage, historyWholesale]);
  const canWrite = tab === 'accounts' ? user!.role === 'admin' : Boolean(user);

  const flash = useCallback((text: string, isError = false) => {
    setError(isError ? text : '');
    setMessage(isError ? '' : text);
    setTimeout(() => {
      setError('');
      setMessage('');
    }, 3500);
  }, []);

  const load = useCallback(async () => {
    try {
      const me = await refresh();
      if (!me) return;
      if (isHistoryPage(tab)) {
        setRows(await api<RecordRow[]>(`/api/history?type=${tab === 'historyVehicle' ? 'vehicle' : 'wholesale'}`));
        return;
      }
      if (tab === 'wholesaleOrders') {
        setOptions(await fetchOptions());
        const [orders, report] = await Promise.all([
          api<RecordRow[]>('/api/wholesale-orders'),
          api<WholesaleToday>('/api/wholesale-today'),
        ]);
        setRows(orders);
        setWholesaleToday(report);
        return;
      }
      if (tab !== 'accounts') setOptions(await fetchOptions());
      if (!isHistoryPage(tab)) setRows(await api<RecordRow[]>(PAGES[tab].api));
    } catch (err) {
      flash(err instanceof ApiError ? err.message : 'Could not load', true);
    }
  }, [tab, refresh, flash]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    writeCurrentPage(tab);
  }, [tab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHashChange = () => setTab(readCurrentPage(user?.role));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [user?.role]);

  const filteredRows = useMemo(() => {
    const q = query.toLowerCase();
    const date = historyDate.trim();
    const source = orderPage || historyWholesale ? wholesaleFuelRows(rows) : rows;
    const columns: [string, string, string?][] | undefined = historyPage ? historyColumns : page?.columns;
    const match = (row: RecordRow) => {
      if (historyPage && date) {
        const rowDate = toIsoDate(row.orderDate ?? row.saleDate ?? '');
        if (rowDate !== toIsoDate(date)) return false;
      }
      if (!q) return true;
      if ((orderPage || historyPage) && columns) {
        return columns.some(([key]) => cellText(row, key).toLowerCase().includes(q));
      }
      return JSON.stringify(row).toLowerCase().includes(q);
    };
    if (orderPage || historyWholesale) return keepWholesaleOrders(source, match);
    return source.filter(match);
  }, [rows, query, historyDate, orderPage, historyPage, historyWholesale, historyColumns, page]);

  async function save(body: Record<string, string>) {
    if (!page) return;
    try {
      setFormError('');
      const payload = { ...body };
      for (const field of page.fields) {
        if (field.type === 'date' && payload[field.key]) payload[field.key] = toIsoDate(payload[field.key]);
      }
      if (editing) await api(`${page.api}/${editing.id}`, 'PUT', payload);
      else await api(page.api, 'POST', payload);
      setEditing(undefined);
      flash(editing ? 'Updated successfully' : 'Created successfully');
      load();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not save');
    }
  }

  async function remove(row: RecordRow) {
    if (!page) return;
    const run = async () => {
      try {
        await api(`${page.api}/${orderId(row)}`, 'DELETE');
        flash('Deleted');
        load();
      } catch (err) {
        flash(err instanceof ApiError ? err.message : 'Could not delete', true);
      }
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm('Delete this record?')) await run();
      return;
    }
    Alert.alert('Delete', 'Delete this record?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { void run(); } },
    ]);
  }

  const title = historyPage
    ? (historyWholesale ? 'Wholesale order history' : 'Vehicle history')
    : page?.title;
  const showSearch = true;
  const showAdd = Boolean(page && canWrite);
  const customerActive = isCustomerPage(tab);
  const priceActive = isPricePage(tab);
  const historyActive = historyPage;
  const menuOpen = customerMenuOpen || priceMenuOpen || historyMenuOpen;
  const closeMenus = () => {
    setCustomerMenuOpen(false);
    setPriceMenuOpen(false);
    setHistoryMenuOpen(false);
  };
  const navButton = (key: PageKey) => {
    const active = tab === key;
    return (
      <TouchableOpacity
        key={key}
        className={`rounded-md px-3 py-2 ${active ? 'bg-white' : 'bg-transparent'}`}
        onPress={() => {
          closeMenus();
          setTab(key);
          setQuery('');
          setHistoryDate('');
        }}
      >
        <Text className={`text-sm ${active ? 'font-semibold text-navy' : 'text-slate-300'}`}>
          {navLabel(key, user!.role)}
        </Text>
      </TouchableOpacity>
    );
  };
  const dropdown = (
    label: string,
    items: PageKey[],
    open: boolean,
    active: boolean,
    onToggle: () => void
  ) => (
    <View className="relative z-50">
      <TouchableOpacity
        className={`flex-row items-center gap-1 rounded-md px-3 py-2 ${active || open ? 'bg-white' : 'bg-transparent'}`}
        onPress={onToggle}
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
          {items.map((key, index) => {
            const itemActive = tab === key;
            return (
              <TouchableOpacity
                key={key}
                className={`px-4 py-3 ${index > 0 ? 'border-t border-white/15' : ''} ${itemActive ? 'bg-white/10' : ''}`}
                onPress={() => {
                  setTab(key);
                  setQuery('');
                  setHistoryDate('');
                  closeMenus();
                }}
              >
                <Text className="text-sm text-white">{navLabel(key, user!.role)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}
    </View>
  );
  const nav = (
    <>
      {dropdown('Customer', CUSTOMER_NAV, customerMenuOpen, customerActive, () => {
        setPriceMenuOpen(false);
        setHistoryMenuOpen(false);
        setCustomerMenuOpen((open) => !open);
      })}
      {navButton('fuelTypes')}
      {dropdown('Prices', PRICE_NAV, priceMenuOpen, priceActive, () => {
        setCustomerMenuOpen(false);
        setHistoryMenuOpen(false);
        setPriceMenuOpen((open) => !open);
      })}
      {keys.filter((key) => key !== 'fuelTypes' && key !== 'accounts').map((key) => navButton(key))}
      {dropdown('History', HISTORY_NAV, historyMenuOpen, historyActive, () => {
        setCustomerMenuOpen(false);
        setPriceMenuOpen(false);
        setHistoryMenuOpen((open) => !open);
      })}
      {keys.includes('accounts') ? navButton('accounts') : null}
    </>
  );
  const account = (
    <View className="flex-row items-center justify-end gap-2">
      {compact ? null : (
        <Text className="max-w-[160px] text-sm text-white" numberOfLines={1}>
          {user!.fullName}
        </Text>
      )}
      <View className={`rounded-full px-2 py-0.5 ${user!.role === 'admin' ? 'bg-amber-300' : 'bg-white/20'}`}>
        <Text className={`text-xs font-bold ${user!.role === 'admin' ? 'text-navy' : 'text-white'}`}>
          {user!.role === 'admin' ? 'Admin' : 'Operation'}
        </Text>
      </View>
      <TouchableOpacity className="rounded-md border border-white/40 px-3 py-1.5" onPress={signOut}>
        <Text className="text-sm text-white">Sign out</Text>
      </TouchableOpacity>
    </View>
  );

  let body = <Empty text="No records found." />;
  if (filteredRows.length && (page || historyPage)) {
    const columns: [string, string, string?][] = historyPage ? historyColumns : page!.columns;
    body = (
      <ResponsiveTable
        compact={compact}
        rows={filteredRows}
        columns={columns.map(([key, label, kind]) => ({
          label,
          cell: (row: RecordRow) => kind === 'badge' ? <Badge value={cellText(row, key)} /> : cellText(row, key),
        }))}
        groupBy={orderPage || historyWholesale ? (row) => orderId(row) : undefined}
        sharedLabels={orderPage || historyWholesale ? ['Customer name', 'Grand total (៛)', 'Order date'] : undefined}
        actions={!historyPage && canWrite && page ? (row) => (
          <>
            <SmallButton label="Edit" onPress={() => { setFormError(''); setEditing(orderRecord(rows, row)); }} />
            {!(page.accounts && row.id === user!.id) ? (
              <SmallButton label="Delete" danger onPress={() => remove(row)} />
            ) : null}
          </>
        ) : undefined}
      />
    );
  }

  return (
    <SafeAreaView className="relative flex-1 bg-paper" edges={['top', 'left', 'right']}>
      <View className={`relative z-50 bg-navy ${compact ? 'px-4 pt-3 pb-2' : 'px-6 pt-3 pb-2'}`} style={{ overflow: 'visible' }}>
        <View className="flex-row items-center justify-between gap-2">
          <Text className="min-w-0 flex-shrink text-xl font-bold text-white" numberOfLines={1}>Depo Tela Gas Station</Text>
          {account}
        </View>
        <View className="mt-2 flex-row flex-wrap gap-1 pb-1">{nav}</View>
      </View>
      {menuOpen ? (
        <Pressable
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 40 }}
          onPress={closeMenus}
        />
      ) : null}

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32, flexGrow: 1 }} nestedScrollEnabled>
        <View className={`mx-auto w-full min-w-0 max-w-[1100px] ${compact ? 'px-3 pt-4' : 'px-4 pt-6'}`}>
          <View className={compact ? 'mb-3 gap-2' : 'mb-3 flex-row flex-wrap items-center justify-between gap-3'}>
            <View className="flex-row items-center gap-2">
              <Text className="min-w-0 flex-1 text-xl font-bold text-navy">{title}</Text>
              {compact && showAdd ? (
                <PrimaryButton compact label="+ Add new" onPress={() => { setFormError(''); setEditing(null); }} />
              ) : null}
            </View>
            {showSearch || (!compact && showAdd) ? (
              <View className={`${compact ? 'gap-2' : 'flex-row items-center gap-2'}`}>
                {showSearch ? (
                  <TextInput
                    className={`${compact ? 'w-full' : 'w-[220px]'} rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm`}
                    placeholder={historyPage ? 'Search name or date...' : 'Search...'}
                    value={query}
                    onChangeText={setQuery}
                  />
                ) : null}
                {historyPage ? (
                  <TextInput
                    className={`${compact ? 'w-full' : 'w-[160px]'} rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm`}
                    placeholder="Date DD/MM/YYYY"
                    value={historyDate}
                    onChangeText={setHistoryDate}
                  />
                ) : null}
                {!compact && showAdd ? (
                  <PrimaryButton compact label="+ Add new" onPress={() => { setFormError(''); setEditing(null); }} />
                ) : null}
              </View>
            ) : null}
          </View>

          <Notice text={error || message} error={Boolean(error)} />

          {orderPage && wholesaleToday ? (
            <View className={`mb-3 ${compact ? 'gap-2' : 'flex-row flex-wrap gap-3'}`}>
              <View className="min-w-[160px] flex-1 rounded-lg bg-white px-4 py-3 shadow-sm">
                <Text className="text-xs font-semibold uppercase text-slate-500">Today</Text>
                <Text className="mt-1 text-lg font-bold text-navy">{formatDate(wholesaleToday.date)}</Text>
              </View>
              <View className="min-w-[160px] flex-1 rounded-lg bg-white px-4 py-3 shadow-sm">
                <Text className="text-xs font-semibold uppercase text-slate-500">Wholesale customers</Text>
                <Text className="mt-1 text-lg font-bold text-navy">{wholesaleToday.customerCount}</Text>
              </View>
              <View className="min-w-[160px] flex-1 rounded-lg bg-white px-4 py-3 shadow-sm">
                <Text className="text-xs font-semibold uppercase text-slate-500">Fuel cans</Text>
                <Text className="mt-1 text-lg font-bold text-navy">{wholesaleToday.totalCans.toLocaleString('en-US')}</Text>
                <Text className="mt-0.5 text-xs text-slate-500">30L = 1 fuel can</Text>
              </View>
              <View className="min-w-[160px] flex-1 rounded-lg bg-white px-4 py-3 shadow-sm">
                <Text className="text-xs font-semibold uppercase text-slate-500">Total pay</Text>
                <Text className="mt-1 text-lg font-bold text-navy">{wholesaleToday.totalPay.toLocaleString('en-US')} ៛</Text>
              </View>
            </View>
          ) : null}

          <View className="w-full min-w-0 overflow-hidden rounded-lg bg-white shadow-sm">
            {body}
          </View>
        </View>
      </ScrollView>

      {page && editing !== undefined ? (
        <FormModal
          title={`${editing ? 'Edit' : 'Add'} ${page.title === 'Fuel types' ? 'Fuel type' : page.title}`}
          fields={page.fields}
          record={editing}
          options={options}
          error={formError}
          onClose={() => setEditing(undefined)}
          onSave={save}
        />
      ) : null}
    </SafeAreaView>
  );
}
