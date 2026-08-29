import { useQuery } from '@tanstack/react-query';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useConnection } from '@/core/hermes/connection';
import { listSessions } from '@/core/hermes/sessions';
import { getAllSessions, putSessions } from '@/storage/cache';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { Separator } from '@/ui/Separator';
import { Spinner } from '@/ui/Spinner';

export default function ChatsScreen() {
  const baseUrl = useConnection(s => s.baseUrl);
  const token = useConnection(s => s.token);
  const status = useConnection(s => s.status);
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isNarrow = width < 360;

  const { data, isPending, error, refetch, isFetching } = useQuery({
    queryKey: ['sessions', baseUrl, token],
    queryFn: async () => {
      try {
        const res = await listSessions(baseUrl!, token, { limit: 20 });
        await putSessions(res.sessions);
        return res;
      } catch (e) {
        const cached = await getAllSessions();
        if (cached.length > 0) return { sessions: cached };
        throw e;
      }
    },
    enabled: !!baseUrl && status === 'connected',
    placeholderData: previous => previous,
  });

  return (
    <ThemedView className="flex-1">
      <SafeAreaView className="flex-1" edges={['top']}>
        <View className="flex-1 gap-md px-md py-lg" style={{ maxWidth: 640, width: '100%', alignSelf: 'center', paddingBottom: Math.max(insets.bottom, 12) + 8 }}>
          <View className="flex-row items-center justify-between">
            <ThemedText type="title">Chats</ThemedText>
            <Badge tone={status === 'connected' ? 'success' : 'warning'}>
              {status === 'connected' ? 'Connected' : 'Not connected'}
            </Badge>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            Hermes sessions — streaming, tools, approvals.
          </ThemedText>
          <Separator />
          {!baseUrl || status !== 'connected' ? (
            <View className="gap-sm rounded-xl border border-border bg-surface p-lg">
              <ThemedText type="smallBold">Connect Hermes in Settings</ThemedText>
              <ThemedText type="small">Set the Tailscale URL and token, then return here.</ThemedText>
              <Link href="/settings" asChild>
                <Button variant="secondary">Open Settings</Button>
              </Link>
            </View>
          ) : isPending ? (
            <View className="items-center py-xl">
              <Spinner />
            </View>
          ) : error ? (
            <View className="gap-sm rounded-xl border border-danger/20 bg-surface p-lg">
              <ThemedText type="smallBold">Cannot load sessions</ThemedText>
              <ThemedText type="small">{String((error as Error).message)}</ThemedText>
              <Button variant="secondary" onPress={() => refetch()}>
                Retry
              </Button>
            </View>
          ) : (
            <View className="gap-sm">
              <View className="flex-row flex-wrap items-center justify-between gap-sm">
                <ThemedText type="smallBold">{data?.sessions.length ?? 0} sessions</ThemedText>
                <View className="flex-row flex-wrap gap-sm">
                  <Button variant="ghost" onPress={() => refetch()}>
                    {isFetching ? 'Refreshing…' : 'Refresh'}
                  </Button>
                  <Button
                    variant="primary"
                    disabled={creating}
                    onPress={async () => {
                      if (!baseUrl) return;
                      setCreating(true);
                      try {
                        const { gateway } = await import('@/core/hermes/gateway');
                        if (gateway.connectionState !== 'open') await gateway.connect(baseUrl, token);
                        const res = (await gateway.request('session.create', {})) as { session_id: string };
                        router.push({ pathname: '/chat/[id]', params: { id: res.session_id } });
                      } catch (e) {
                        // ignore, stays on list
                      } finally {
                        setCreating(false);
                      }
                    }}>
                    {creating ? 'Creating…' : 'New Chat'}
                  </Button>
                </View>
              </View>
              <FlatList
                data={data?.sessions ?? []}
                keyExtractor={item => item.id}
                contentContainerClassName="gap-sm pb-6"
                contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 72 }}
                renderItem={({ item }) => (
                  <Link href={{ pathname: '/chat/[id]', params: { id: item.id } }} asChild>
                    <Pressable className="min-h-[44px] rounded-xl border border-border bg-surface p-md active:bg-surfaceMuted">
                      <ThemedText type="smallBold" numberOfLines={1}>
                        {item.title || item.preview || 'Untitled session'}
                      </ThemedText>
                      <ThemedText type="small" numberOfLines={2} themeColor="textSecondary">
                        {item.preview || 'No preview'}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {new Date((item.last_active ?? item.started_at) * 1000).toLocaleString()}
                        {item.model ? ` · ${item.model}` : ''}
                      </ThemedText>
                    </Pressable>
                  </Link>
                )}
                ListEmptyComponent={
                  <View className="rounded-xl border border-border bg-surface p-lg">
                    <ThemedText type="small">No sessions yet. Create one from the composer.</ThemedText>
                  </View>
                }
              />
            </View>
          )}
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}
