import { Text, TouchableOpacity, View } from 'react-native';
import type { User } from '../../shared/types';

export function AccountMenu({ user, compact, onSignOut }: { user: User; compact: boolean; onSignOut: () => void }) {
  const admin = user.role === 'admin';
  return (
    <View className="flex-row items-center justify-end gap-2">
      {compact ? null : (
        <Text className="max-w-[160px] text-sm text-white" numberOfLines={1}>
          {user.fullName}
        </Text>
      )}
      <View className={`rounded-full px-2 py-0.5 ${admin ? 'bg-amber-300' : 'bg-white/20'}`}>
        <Text className={`text-xs font-bold ${admin ? 'text-navy' : 'text-white'}`}>
          {admin ? 'Admin' : 'Operation'}
        </Text>
      </View>
      <TouchableOpacity className="rounded-md border border-white/40 px-3 py-1.5" onPress={onSignOut}>
        <Text className="text-sm text-white">Sign out</Text>
      </TouchableOpacity>
    </View>
  );
}
