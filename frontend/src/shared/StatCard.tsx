import { Text, View } from 'react-native';

type Props = {
  label: string;
  value: string;
  note?: string;
  accent?: boolean;
};

export function StatCard({ label, value, note, accent = false }: Props) {
  return (
    <View className={`min-w-[160px] flex-1 rounded-lg px-4 py-3 shadow-sm ${accent ? 'bg-navy' : 'bg-white'}`}>
      <Text className={`text-xs font-semibold uppercase ${accent ? 'text-slate-300' : 'text-slate-500'}`}>{label}</Text>
      <Text className={`mt-1 text-lg font-bold ${accent ? 'text-white' : 'text-navy'}`}>{value}</Text>
      {note ? <Text className={`mt-0.5 text-xs ${accent ? 'text-slate-300' : 'text-slate-500'}`}>{note}</Text> : null}
    </View>
  );
}
