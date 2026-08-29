import { View, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Separator } from '@/ui/Separator';

export default function BotsScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ThemedView className="flex-1">
      <SafeAreaView className="flex-1" edges={['top']}>
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-md px-md py-lg"
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 72, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
          <ThemedText type="title">Bots</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Hermes profiles — select a Bot for a new session.
          </ThemedText>
          <Separator />
          <View className="rounded-xl border border-border bg-surface p-md">
            <ThemedText type="smallBold">Coming next</ThemedText>
            <ThemedText type="small">List Bots, inspect model, start Bot session. Requires Hermes connection.</ThemedText>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}
