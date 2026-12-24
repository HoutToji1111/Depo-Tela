import { Text, View } from 'react-native';
import type { Dashboard } from '../../shared/types';

const CHART_HEIGHT = 150;

function shortAmount(amount: number) {
  if (amount >= 1_000_000) return `${Math.round(amount / 100_000) / 10}M`;
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}K`;
  return String(amount);
}

// Stacked bars: vehicle sales (blue) on top of wholesale orders (navy), one bar per day.
export function SalesChart({ week }: { week: Dashboard['week'] }) {
  const max = Math.max(1, ...week.map((day) => day.vehicle + day.wholesale));

  return (
    <View>
      <View className="flex-row items-end gap-2" style={{ height: CHART_HEIGHT + 20 }}>
        {week.map((day) => {
          const total = day.vehicle + day.wholesale;
          return (
            <View key={day.day} className="flex-1 items-center justify-end">
              <Text className="mb-1 text-[10px] text-slate-500">{total ? shortAmount(total) : ''}</Text>
              <View className="w-full max-w-[44px] overflow-hidden rounded-t-md">
                <View className="bg-brand" style={{ height: (day.vehicle / max) * CHART_HEIGHT }} />
                <View className="bg-navy" style={{ height: (day.wholesale / max) * CHART_HEIGHT }} />
              </View>
              {!total ? <View className="h-[2px] w-full max-w-[44px] bg-slate-200" /> : null}
            </View>
          );
        })}
      </View>
      <View className="mt-1 flex-row gap-2 border-t border-slate-200 pt-1">
        {week.map((day) => (
          <Text key={day.day} className="flex-1 text-center text-xs text-slate-500">{day.day}</Text>
        ))}
      </View>
      <View className="mt-3 flex-row gap-4">
        <View className="flex-row items-center gap-1.5">
          <View className="h-3 w-3 rounded-sm bg-brand" />
          <Text className="text-xs text-slate-600">Vehicle</Text>
        </View>
        <View className="flex-row items-center gap-1.5">
          <View className="h-3 w-3 rounded-sm bg-navy" />
          <Text className="text-xs text-slate-600">Wholesale order</Text>
        </View>
      </View>
    </View>
  );
}
