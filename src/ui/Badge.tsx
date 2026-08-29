import { Text, View } from 'react-native';

type Tone = 'neutral' | 'accent' | 'success' | 'warning';

const toneClasses: Record<Tone, string> = {
  neutral: 'bg-surfaceMuted text-foregroundMuted',
  accent: 'bg-accentMuted text-accent',
  success: 'bg-surfaceMuted text-success',
  warning: 'bg-surfaceMuted text-warning',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: string }) {
  return (
    <View className={['rounded-full px-sm py-xs', toneClasses[tone]].join(' ')}>
      <Text className="text-caption font-bold">{children}</Text>
    </View>
  );
}
