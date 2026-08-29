import { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { usePuckColors } from '@/styles/tokens';
import { useConnection } from '@/core/hermes/connection';
import { gateway } from '@/core/hermes/gateway';
import { Button } from '@/ui/Button';
import { Input } from '@/ui/Input';
import { Separator } from '@/ui/Separator';
import { Spinner } from '@/ui/Spinner';

export default function SettingsScreen() {
  const baseUrl = useConnection(s => s.baseUrl);
  const token = useConnection(s => s.token);
  const status = useConnection(s => s.status);
  const error = useConnection(s => s.error);
  const version = useConnection(s => s.version);
  const setBaseUrl = useConnection(s => s.setBaseUrl);
  const setToken = useConnection(s => s.setToken);
  const check = useConnection(s => s.check);
  const connectGateway = useConnection(s => s.connectGateway);
  const insets = useSafeAreaInsets();

  const [localUrl, setLocalUrl] = useState(baseUrl ?? 'https://100.x.y.z:8000');
  const [localToken, setLocalToken] = useState(token ?? '');
  const [gwState, setGwState] = useState(gateway.connectionState);
  const p = usePuckColors();

  const save = async () => {
    setBaseUrl(localUrl);
    setToken(localToken);
    await check();
  };

  return (
    <ThemedView className="flex-1">
      <SafeAreaView className="flex-1" edges={['top']}>
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-md px-md py-lg"
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 72, maxWidth: 640, width: '100%', alignSelf: 'center' }}
          keyboardShouldPersistTaps="handled">
          <ThemedText type="title">Settings</ThemedText>
          <Separator />

          <View className="gap-sm rounded-xl border border-border bg-surface p-md">
            <ThemedText type="smallBold">Connection</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Hermes URL via Tailscale. Example: https://100.64.0.1:8000
            </ThemedText>
            <Input value={localUrl} onChangeText={setLocalUrl} placeholder="https://hermes.tailnet:8000" autoCapitalize="none" autoCorrect={false} />
            <Input value={localToken} onChangeText={setLocalToken} placeholder="Session token (X-Hermes-Session-Token)" autoCapitalize="none" autoCorrect={false} secureTextEntry />
            <View className="flex-row flex-wrap gap-sm">
              <Button variant="primary" onPress={save}>
                Save & Check
              </Button>
              <Button
                variant="secondary"
                onPress={async () => {
                  try {
                    await connectGateway();
                    setGwState(gateway.connectionState);
                  } catch (e) {
                    setGwState('error');
                  }
                }}>
                Connect WS
              </Button>
            </View>
            <View className="flex-row flex-wrap items-center gap-sm pt-sm">
              {status === 'checking' ? <Spinner /> : null}
              <ThemedText type="small">HTTP: {status}</ThemedText>
              {version ? <ThemedText type="small">· v{version}</ThemedText> : null}
              <ThemedText type="small">· WS: {gwState}</ThemedText>
            </View>
            {error ? <ThemedText type="small" style={{ color: p.danger }}>{error}</ThemedText> : null}
            <ThemedText type="small" themeColor="textSecondary">
              Puck talks directly to Hermes (Puck → Tailscale → Hermes). No Puck backend in between.
            </ThemedText>
          </View>

          <View className="gap-sm rounded-xl border border-border bg-surfaceMuted p-md">
            <ThemedText type="smallBold">Appearance</ThemedText>
            <ThemedText type="small">System / Light / Dark follows device settings. NativeWind tokens in src/styles/tokens.ts.</ThemedText>
          </View>

          <View className="gap-sm rounded-xl border border-border bg-surface p-md">
            <ThemedText type="smallBold">Notifications</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">Web Push via service worker — approval & completion deep-links (coming next).</ThemedText>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}
