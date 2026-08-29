import { Pressable, Text, View } from 'react-native';

import { usePWA } from '@/stores/pwa';

export function UpdateBanner() {
  const updateAvailable = usePWA(s => s.updateAvailable);
  const waitingWorker = usePWA(s => s.waitingWorker);
  const setUpdateAvailable = usePWA(s => s.setUpdateAvailable);

  if (!updateAvailable) return null;

  const reload = () => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
    setUpdateAvailable(false);
  };

  return (
    <View className="absolute bottom-20 left-4 right-4 z-50 rounded-xl border border-accent/30 bg-surfaceRaised p-md shadow-lg">
      <View className="gap-sm">
        <Text className="font-semibold text-foreground">Update available</Text>
        <Text className="text-caption text-foregroundMuted">A new Puck shell is ready. Reload to get the latest.</Text>
        <View className="flex-row gap-sm">
          <Pressable onPress={() => setUpdateAvailable(false)} className="rounded-full border border-border bg-surface px-md py-sm">
            <Text className="text-caption font-semibold">Later</Text>
          </Pressable>
          <Pressable onPress={reload} className="rounded-full bg-foreground px-md py-sm">
            <Text className="text-background text-caption font-semibold">Reload</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
