import { createElement, type ReactNode } from 'react';
import { Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';

export function Badge({ value }: { value: string }) {
  const tone =
    value === 'approved' || value === 'Present' || value === 'CREATE'
      ? 'bg-emerald-100 text-emerald-800'
      : value === 'rejected' || value === 'Absent' || value === 'DELETE'
        ? 'bg-red-100 text-red-800'
        : value === 'pending' || value === 'Late' || value === 'UPDATE'
          ? 'bg-amber-100 text-amber-800'
          : 'bg-sky-100 text-sky-800';
  return (
    <Text className={`self-start rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>
      {value}
    </Text>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  compact,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <TouchableOpacity
      className={`items-center rounded-md bg-brand ${compact ? 'px-3.5 py-2' : 'px-3.5 py-2.5'} ${disabled ? 'opacity-50' : ''}`}
      onPress={onPress}
      disabled={disabled}
    >
      <Text className="text-sm font-semibold text-white">{label}</Text>
    </TouchableOpacity>
  );
}

export function SmallButton({
  label,
  onPress,
  danger,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <TouchableOpacity
      className={`rounded px-2.5 py-1.5 ${danger ? 'border border-red-200' : 'border border-slate-300 bg-white'}`}
      onPress={onPress}
    >
      <Text className={`text-[13px] ${danger ? 'text-red-700' : 'text-navy'}`}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <View className="rounded-lg bg-white px-3 py-6">
      <Text className="text-center text-slate-500">{text}</Text>
    </View>
  );
}

export function Notice({ text, error }: { text: string; error?: boolean }) {
  if (!text) return null;
  return (
    <View className={`mb-3 rounded-md px-3.5 py-2.5 ${error ? 'bg-red-100' : 'bg-emerald-100'}`}>
      <Text className={error ? 'text-red-800' : 'text-emerald-800'}>{text}</Text>
    </View>
  );
}

function CellText({ children, lines = 1 }: { children: ReactNode; lines?: number }) {
  if (typeof children === 'string' || typeof children === 'number') {
    return (
      <Text className="text-sm text-[#1f2933]" numberOfLines={lines} ellipsizeMode="tail">
        {children}
      </Text>
    );
  }
  return <>{children}</>;
}

export function TableHeader({ labels, narrowLast }: { labels: string[]; narrowLast?: boolean }) {
  return (
    <View className="flex-row border-b border-slate-200 bg-slate-100 px-3 py-2.5">
      {labels.map((label, index) => {
        const last = Boolean(narrowLast && index === labels.length - 1);
        return (
          <Text
            key={`${label}-${index}`}
            className={`${last ? 'w-[148px]' : 'min-w-[130px] flex-1'} pr-2 text-sm font-semibold text-navy`}
            numberOfLines={1}
          >
            {label}
          </Text>
        );
      })}
    </View>
  );
}

export function TableCell({
  children,
  flex,
  lines = 1,
}: {
  children: ReactNode;
  flex?: boolean;
  lines?: number;
}) {
  return (
    <View className={`${flex === false ? 'w-[148px]' : 'min-w-[130px] flex-1'} justify-center pr-2`}>
      <CellText lines={lines}>{children}</CellText>
    </View>
  );
}

export type TableColumn<T> = {
  label: string;
  cell: (row: T) => ReactNode;
  lines?: number;
};

function groupedRows<T>(rows: T[], groupBy?: (row: T) => string | number) {
  if (!groupBy) return rows.map((row) => [row]);
  const groups: T[][] = [];
  for (const row of rows) {
    const key = groupBy(row);
    const last = groups[groups.length - 1];
    if (last && groupBy(last[0]) === key) last.push(row);
    else groups.push([row]);
  }
  return groups;
}

export function ResponsiveTable<T extends { id: number }>({
  compact,
  rows,
  columns,
  actions,
  groupBy,
  sharedLabels,
}: {
  compact: boolean;
  rows: T[];
  columns: TableColumn<T>[];
  actions?: (row: T) => ReactNode;
  groupBy?: (row: T) => string | number;
  sharedLabels?: string[];
}) {
  const groups = groupedRows(rows, groupBy);
  const shared = new Set(sharedLabels || []);

  if (compact) {
    return (
      <View>
        {groups.map((group, groupIndex) => {
          const lead = group[0];
          return (
            <View
              key={lead.id}
              className={`px-3 py-3 ${groupIndex < groups.length - 1 ? 'border-b border-slate-200' : ''}`}
            >
              {columns.filter((column) => shared.has(column.label)).map((column) => (
                <View key={column.label} className="mb-1.5 flex-row items-start gap-3">
                  <Text className="w-[120px] pt-0.5 text-[13px] font-semibold text-slate-500">{column.label}</Text>
                  <View className="min-w-0 flex-1">
                    <CellText lines={column.lines ?? 3}>{column.cell(lead)}</CellText>
                  </View>
                </View>
              ))}
              {group.map((row, rowIndex) => (
                <View key={row.id} className={rowIndex > 0 ? 'mt-2 border-t border-slate-100 pt-2' : ''}>
                  {columns.filter((column) => !shared.has(column.label)).map((column) => (
                    <View key={column.label} className="mb-1.5 flex-row items-start gap-3">
                      <Text className="w-[120px] pt-0.5 text-[13px] font-semibold text-slate-500">{column.label}</Text>
                      <View className="min-w-0 flex-1">
                        <CellText lines={column.lines ?? 3}>{column.cell(row)}</CellText>
                      </View>
                    </View>
                  ))}
                </View>
              ))}
              {actions ? <View className="mt-2 flex-row flex-wrap gap-1.5">{actions(lead)}</View> : null}
            </View>
          );
        })}
      </View>
    );
  }

  const labels = [...columns.map((column) => column.label), ...(actions ? ['Actions'] : [])];
  const table = (
    <View className="w-full" style={{ minWidth: labels.length * 150 }}>
      <TableHeader labels={labels} narrowLast={Boolean(actions)} />
      {groups.map((group) =>
        group.map((row, rowIndex) => {
          const lead = rowIndex === 0;
          const last = rowIndex === group.length - 1;
          return (
            <View
              key={row.id}
              className={`flex-row items-start px-3 py-2.5 ${last ? 'border-b border-slate-200' : ''}`}
            >
              {columns.map((column) => (
                <TableCell key={column.label} lines={column.lines ?? 1}>
                  {!lead && shared.has(column.label) ? '' : column.cell(row)}
                </TableCell>
              ))}
              {actions ? (
                <TableCell flex={false}>
                  {lead ? <View className="flex-row flex-wrap gap-1.5">{actions(row)}</View> : null}
                </TableCell>
              ) : null}
            </View>
          );
        })
      )}
    </View>
  );

  if (Platform.OS === 'web') {
    return createElement(
      'div',
      { className: 'table-scroll' },
      table
    );
  }
  return (
    <ScrollView
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator
      style={{ width: '100%' }}
      contentContainerStyle={{ flexGrow: 1, minWidth: '100%' }}
    >
      {table}
    </ScrollView>
  );
}
