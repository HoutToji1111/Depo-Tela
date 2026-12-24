import { View } from 'react-native';
import { StatCard } from '../../shared/StatCard';
import { formatDate } from '../../shared/dates';
import { riel } from '../../shared/format';
import type { WholesaleToday } from '../../shared/types';

export function WholesaleSummary({ report, compact }: { report: WholesaleToday; compact: boolean }) {
  return (
    <View className={`mb-3 ${compact ? 'gap-2' : 'flex-row flex-wrap gap-3'}`}>
      <StatCard label="Today" value={formatDate(report.date)} />
      <StatCard label="Wholesale customers" value={String(report.customerCount)} />
      <StatCard label="Fuel cans" value={report.totalCans.toLocaleString('en-US')} note="30L = 1 fuel can" />
      <StatCard label="Total pay" value={riel(report.totalPay)} />
    </View>
  );
}
