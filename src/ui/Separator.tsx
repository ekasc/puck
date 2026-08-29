import { View } from 'react-native';

export function Separator({ className }: { className?: string }) {
  return <View className={['h-px w-full bg-border', className ?? ''].join(' ')} />;
}
