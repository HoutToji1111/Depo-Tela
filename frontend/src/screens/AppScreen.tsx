import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, ApiError, fetchOptions } from '../api';
import { useAuth } from '../auth';
import { navKeys, navLabel, PAGES } from '../catalog';
import { Badge, Empty, Notice, PrimaryButton, ResponsiveTable, SmallButton } from '../components/ui';
import type { ApprovalRow, HistoryRow, Options, PageKey, RecordRow } from '../types';
import { FormModal } from './FormModal';

function cellText(row: RecordRow, key: string) {
  if (key === 'role') return row.role === 'admin' ? 'Admin' : 'Operation';
  if (key === 'signIn') {
    if (row.google && row.hasPassword) return 'Google and password';
    if (row.google) return 'Google';
    return 'Password';
  }
  const value = row[key];
  return value == null ? '' : String(value);
}

export function AppScreen() {
  const { user, signOut, refresh } = useAuth();
  const compact = useWindowDimensions().width < 900;
  const [tab, setTab] = useState<PageKey>('students');
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRow[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [options, setOptions] = useState<Options | null>(null);
  const [approvalFilter, setApprovalFilter] = useState('pending');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<RecordRow | null | undefined>(undefined);
  const [formError, setFormError] = useState('');

  const keys = navKeys(user!.role);
  const page = tab === 'approvals' || tab === 'history' ? null : PAGES[tab];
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
      if (tab === 'approvals') {
        const status = me.role === 'admin' ? `?status=${approvalFilter}` : '';
        setApprovals(await api<ApprovalRow[]>(`/api/approvals${status}`));
        return;
      }
      if (tab === 'history') {
        setHistory(await api<HistoryRow[]>('/api/history'));
        return;
      }
      if (tab !== 'accounts') setOptions(await fetchOptions());
      setRows(await api<RecordRow[]>(PAGES[tab].api));
    } catch (err) {
      flash(err instanceof ApiError ? err.message : 'Could not load', true);
    }
  }, [tab, approvalFilter, refresh, flash]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredRows = useMemo(() => {
    const q = query.toLowerCase();
    return rows.filter((row) => JSON.stringify(row).toLowerCase().includes(q));
  }, [rows, query]);

  async function save(body: Record<string, string>) {
    if (!page) return;
    try {
      setFormError('');
      const result = editing
        ? await api<{ pending?: boolean }>(`${page.api}/${editing.id}`, 'PUT', body)
        : await api<{ pending?: boolean }>(page.api, 'POST', body);
      setEditing(undefined);
      flash(result.pending ? 'Submitted for admin approval' : editing ? 'Updated successfully' : 'Created successfully');
      load();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not save');
    }
  }

  async function remove(row: RecordRow) {
    if (!page) return;
    const run = async () => {
      try {
        const result = await api<{ pending?: boolean }>(`${page.api}/${row.id}`, 'DELETE');
        flash(result.pending ? 'Delete submitted for admin approval' : 'Deleted');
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

  async function decide(id: number, action: 'approve' | 'reject') {
    try {
      await api(`/api/approvals/${id}/${action}`, 'POST');
      flash(action === 'approve' ? 'Change approved' : 'Change rejected');
      load();
    } catch (err) {
      flash(err instanceof ApiError ? err.message : 'Could not update request', true);
    }
  }

  async function clearApproval(id: number) {
    const run = async () => {
      try {
        await api(`/api/approvals/${id}/clear`, 'POST');
        flash('Request cleared');
        load();
      } catch (err) {
        flash(err instanceof ApiError ? err.message : 'Could not clear request', true);
      }
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm('Remove this reviewed request from Approvals?')) await run();
      return;
    }
    Alert.alert('Clear', 'Remove this reviewed request from Approvals?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', onPress: () => { void run(); } },
    ]);
  }

  async function clearReviewed() {
    const label = approvalFilter === 'pending' ? 'approved and rejected' : approvalFilter;
    const run = async () => {
      try {
        const status = approvalFilter === 'pending' ? '' : `?status=${approvalFilter}`;
        await api(`/api/approvals/clear${status}`, 'POST');
        flash('Reviewed requests cleared');
        load();
      } catch (err) {
        flash(err instanceof ApiError ? err.message : 'Could not clear requests', true);
      }
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`Clear ${label} requests from Approvals?`)) await run();
      return;
    }
    Alert.alert('Clear', `Clear ${label} requests from Approvals?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', onPress: () => { void run(); } },
    ]);
  }

  const title = tab === 'approvals' ? navLabel('approvals', user!.role) : tab === 'history' ? 'History' : page?.title;
  const showSearch = tab !== 'approvals' && tab !== 'history';
  const showAdd = Boolean(page && canWrite);
  const showClear = tab === 'approvals' && user!.role === 'admin' && approvalFilter !== 'pending' && approvals.length;
  const nav = keys.map((key) => {
    const active = tab === key;
    return (
      <TouchableOpacity
        key={key}
        className={`rounded-md px-3 py-2 ${active ? 'bg-white' : 'bg-transparent'}`}
        onPress={() => { setTab(key); setQuery(''); }}
      >
        <Text className={`text-sm ${active ? 'font-semibold text-navy' : 'text-slate-300'}`}>
          {navLabel(key, user!.role)}
        </Text>
      </TouchableOpacity>
    );
  });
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
  if (tab === 'approvals') {
    body = approvals.length ? (
      <ResponsiveTable
        compact={compact}
        rows={approvals}
        columns={[
          { label: 'When', cell: (row) => row.when },
          ...(user!.role === 'admin' ? [{ label: 'From', cell: (row: ApprovalRow) => row.requestedByName }] : []),
          { label: 'What', cell: (row: ApprovalRow) => row.entityLabel },
          { label: 'Change', cell: (row: ApprovalRow) => <Badge value={row.action} /> },
          { label: 'Details', cell: (row: ApprovalRow) => row.details.join('\n') || '—', lines: 4 },
          { label: 'Status', cell: (row: ApprovalRow) => <Badge value={row.status} /> },
        ]}
        actions={user!.role === 'admin' ? (row) => (
          row.status === 'pending' ? (
            <>
              <SmallButton label="Approve" onPress={() => decide(row.id, 'approve')} />
              <SmallButton label="Reject" danger onPress={() => decide(row.id, 'reject')} />
            </>
          ) : (
            <SmallButton label="Clear" onPress={() => clearApproval(row.id)} />
          )
        ) : undefined}
      />
    ) : (
      <Empty text={user!.role === 'admin'
        ? (approvalFilter === 'pending' ? 'No requests waiting for approval.' : `No ${approvalFilter} requests.`)
        : 'You have not submitted any changes yet.'}
      />
    );
  } else if (tab === 'history') {
    body = history.length ? (
      <ResponsiveTable
        compact={compact}
        rows={history}
        columns={[
          { label: 'When', cell: (row) => row.when },
          { label: 'What', cell: (row) => row.entityLabel },
          { label: 'Change', cell: (row) => <Badge value={row.action} /> },
          { label: 'Details', cell: (row) => row.details.join('\n') || '—', lines: 4 },
        ]}
      />
    ) : <Empty text="No changes recorded yet." />;
  } else if (filteredRows.length && page) {
    body = (
      <ResponsiveTable
        compact={compact}
        rows={filteredRows}
        columns={page.columns.map(([key, label, kind]) => ({
          label,
          cell: (row: RecordRow) => kind === 'badge' ? <Badge value={cellText(row, key)} /> : cellText(row, key),
        }))}
        actions={canWrite ? (row) => (
          <>
            <SmallButton label="Edit" onPress={() => { setFormError(''); setEditing(row); }} />
            {!(page.accounts && row.id === user!.id) ? (
              <SmallButton label="Delete" danger onPress={() => remove(row)} />
            ) : null}
          </>
        ) : undefined}
      />
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top', 'left', 'right']}>
      <View className={`bg-navy ${compact ? 'px-4 pt-3 pb-2' : 'px-6 pt-3 pb-2'}`}>
        <View className="flex-row items-center justify-between gap-2">
          <Text className="min-w-0 flex-shrink text-xl font-bold text-white" numberOfLines={1}>Student System</Text>
          {account}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2">
          <View className="flex-row gap-1 pb-1">{nav}</View>
        </ScrollView>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32, flexGrow: 1 }} nestedScrollEnabled>
        <View className={`mx-auto w-full min-w-0 max-w-[1100px] ${compact ? 'px-3 pt-4' : 'px-4 pt-6'}`}>
          <View className={compact ? 'mb-3 gap-2' : 'mb-3 flex-row flex-wrap items-center justify-between gap-3'}>
            <View className="flex-row items-center gap-2">
              <Text className="min-w-0 flex-1 text-xl font-bold text-navy">{title}</Text>
              {compact && showAdd ? (
                <PrimaryButton compact label="+ Add new" onPress={() => { setFormError(''); setEditing(null); }} />
              ) : null}
              {compact && showClear ? (
                <PrimaryButton compact label="Clear" onPress={clearReviewed} />
              ) : null}
            </View>
            {showSearch || (!compact && (showAdd || showClear)) ? (
              <View className="flex-row items-center gap-2">
                {showSearch ? (
                  <TextInput
                    className={`${compact ? 'min-w-0 flex-1' : 'w-[220px]'} rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm`}
                    placeholder="Search..."
                    value={query}
                    onChangeText={setQuery}
                  />
                ) : null}
                {!compact && showAdd ? (
                  <PrimaryButton compact label="+ Add new" onPress={() => { setFormError(''); setEditing(null); }} />
                ) : null}
                {!compact && showClear ? (
                  <PrimaryButton compact label="Clear" onPress={clearReviewed} />
                ) : null}
              </View>
            ) : null}
          </View>

          {user!.role === 'operation' && tab !== 'accounts' && tab !== 'history' ? (
            <Text className="mb-3 text-sm text-slate-500">Your changes wait for admin approval before they are saved to the system.</Text>
          ) : null}
          <Notice text={error || message} error={Boolean(error)} />

          {tab === 'approvals' && user!.role === 'admin' ? (
            <View className="mb-3 flex-row flex-wrap gap-1.5">
              {['pending', 'approved', 'rejected'].map((status) => (
                <TouchableOpacity
                  key={status}
                  className={`rounded-full border px-3 py-1.5 ${approvalFilter === status ? 'border-navy bg-navy' : 'border-slate-300 bg-white'}`}
                  onPress={() => setApprovalFilter(status)}
                >
                  <Text className={`text-[13px] capitalize ${approvalFilter === status ? 'text-white' : 'text-navy'}`}>{status}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          <View className="w-full min-w-0 overflow-hidden rounded-lg bg-white shadow-sm">
            {body}
          </View>
        </View>
      </ScrollView>

      {page && editing !== undefined ? (
        <FormModal
          title={`${editing ? 'Edit' : 'Add'} ${page.title.replace(/s$/, '')}`}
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
