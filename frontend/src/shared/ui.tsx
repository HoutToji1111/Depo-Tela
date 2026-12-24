import { Text, TouchableOpacity, View } from 'react-native';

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
