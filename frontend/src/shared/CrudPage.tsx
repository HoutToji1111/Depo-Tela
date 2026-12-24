import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, Platform, Text, TextInput, View } from 'react-native';
import { api, ApiError, fetchOptions } from '../app/client';
import { useAuth } from '../features/auth/AuthContext';
import { toIsoDate } from './dates';
import { cellText } from './format';
import { FormModal } from './FormModal';
import { ResponsiveTable } from './ResponsiveTable';
import type { Options, PageConfig, RecordRow } from './types';
import { Badge, Empty, Notice, PrimaryButton, SmallButton } from './ui';

type Props = {
  page: PageConfig;
  compact: boolean;
  canWrite?: boolean;
  itemLabel?: string;
  skipOptions?: boolean;
  currentUserId?: number;
  extra?: ReactNode;
  searchColumns?: boolean;
  fetchRows?: () => Promise<RecordRow[]>;
  displayRows?: (rows: RecordRow[]) => RecordRow[];
  keepMatches?: (rows: RecordRow[], match: (row: RecordRow) => boolean) => RecordRow[];
  groupBy?: (row: RecordRow) => number;
  sharedLabels?: string[];
  recordForEdit?: (rows: RecordRow[], row: RecordRow) => RecordRow;
};

export function CrudPage({
  page,
  compact,
  canWrite = true,
  itemLabel,
  skipOptions,
  currentUserId,
  extra,
  searchColumns,
  fetchRows,
  displayRows,
  keepMatches,
  groupBy,
  sharedLabels,
  recordForEdit,
}: Props) {
  const { refresh } = useAuth();
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [options, setOptions] = useState<Options | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<RecordRow | null | undefined>(undefined);
  const [formError, setFormError] = useState('');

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
      if (!skipOptions) setOptions(await fetchOptions());
      setRows(await (fetchRows ? fetchRows() : api<RecordRow[]>(page.api)));
    } catch (err) {
      flash(err instanceof ApiError ? err.message : 'Could not load', true);
    }
  }, [refresh, skipOptions, fetchRows, page.api, flash]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredRows = useMemo(() => {
    const q = query.toLowerCase();
    const source = displayRows ? displayRows(rows) : rows;
    const match = (row: RecordRow) => {
      if (!q) return true;
      if (searchColumns) {
        return page.columns.some(([key]) => cellText(row, key).toLowerCase().includes(q));
      }
      return JSON.stringify(row).toLowerCase().includes(q);
    };
    if (keepMatches) return keepMatches(source, match);
    return source.filter(match);
  }, [rows, query, displayRows, keepMatches, searchColumns, page.columns]);

  async function save(body: Record<string, string>) {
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
    const id = Number(row.orderId ?? row.id);
    const run = async () => {
      try {
        await api(`${page.api}/${id}`, 'DELETE');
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

  const showAdd = canWrite;
  let body = <Empty text="No records found." />;
  if (filteredRows.length) {
    body = (
      <ResponsiveTable
        compact={compact}
        rows={filteredRows}
        columns={page.columns.map(([key, label, kind]) => ({
          label,
          cell: (row: RecordRow) => kind === 'badge' ? <Badge value={cellText(row, key)} /> : cellText(row, key),
        }))}
        groupBy={groupBy}
        sharedLabels={sharedLabels}
        actions={canWrite ? (row) => (
          <>
            <SmallButton
              label="Edit"
              onPress={() => {
                setFormError('');
                setEditing(recordForEdit ? recordForEdit(rows, row) : row);
              }}
            />
            {!(page.accounts && row.id === currentUserId) ? (
              <SmallButton label="Delete" danger onPress={() => remove(row)} />
            ) : null}
          </>
        ) : undefined}
      />
    );
  }

  return (
    <View>
      <View className={compact ? 'mb-3 gap-2' : 'mb-3 flex-row flex-wrap items-center justify-between gap-3'}>
        <View className="flex-row items-center gap-2">
          <Text className="min-w-0 flex-1 text-xl font-bold text-navy">{page.title}</Text>
          {compact && showAdd ? (
            <PrimaryButton compact label="+ Add new" onPress={() => { setFormError(''); setEditing(null); }} />
          ) : null}
        </View>
        <View className={compact ? 'gap-2' : 'flex-row items-center gap-2'}>
          <TextInput
            className={`${compact ? 'w-full' : 'w-[220px]'} rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm`}
            placeholder="Search..."
            value={query}
            onChangeText={setQuery}
          />
          {!compact && showAdd ? (
            <PrimaryButton compact label="+ Add new" onPress={() => { setFormError(''); setEditing(null); }} />
          ) : null}
        </View>
      </View>

      <Notice text={error || message} error={Boolean(error)} />
      {extra}

      <View className="w-full min-w-0 overflow-hidden rounded-lg bg-white shadow-sm">
        {body}
      </View>

      {editing !== undefined ? (
        <FormModal
          title={`${editing ? 'Edit' : 'Add'} ${itemLabel || page.title}`}
          fields={page.fields}
          record={editing}
          options={options}
          error={formError}
          onClose={() => setEditing(undefined)}
          onSave={save}
        />
      ) : null}
    </View>
  );
}
