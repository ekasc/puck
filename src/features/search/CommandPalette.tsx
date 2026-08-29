import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useConnection } from '@/core/hermes/connection';
import { SearchEngine } from '@/core/search/engine';
import { getAllSessions, getMessagesForSession } from '@/storage/cache';
import { useCommandPalette } from '@/stores/commandPalette';
import { Input } from '@/ui/Input';
import { puckColors } from '@/styles/tokens';

export function CommandPalette() {
  const open = useCommandPalette(s => s.open);
  const query = useCommandPalette(s => s.query);
  const setOpen = useCommandPalette(s => s.setOpen);
  const setQuery = useCommandPalette(s => s.setQuery);
  const router = useRouter();
  const baseUrl = useConnection(s => s.baseUrl);
  const [results, setResults] = useState<ReturnType<SearchEngine['search']>>([]);
  const [active, setActive] = useState(0);
  const [engine, setEngine] = useState<SearchEngine | null>(null);

  // Build index from cache (lazy) — Hermes remains canonical, cache is disposable
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      let sessions = await getAllSessions();
      // Fallback: if cache empty but Hermes reachable, warm from Hermes (still disposable)
      if (sessions.length === 0 && baseUrl) {
        try {
          const { listSessions } = await import('@/core/hermes/sessions');
          const token = useConnection.getState().token;
          const res = await listSessions(baseUrl, token, { limit: 50 });
          sessions = res.sessions;
        } catch {}
      }
      const map = new Map();
      for (const s of sessions) {
        const msgs = await getMessagesForSession(s.id);
        map.set(s.id, msgs);
      }
      const e = new SearchEngine();
      e.build(sessions, map);
      if (!cancelled) setEngine(e);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, baseUrl]);

  useEffect(() => {
    if (!engine || !query.trim()) {
      setResults([]);
      setActive(0);
      return;
    }
    setResults(engine.search(query, 20));
    setActive(0);
  }, [query, engine]);

  const openResult = (sessionId: string) => {
    setOpen(false);
    setQuery('');
    router.push({ pathname: '/chat/[id]', params: { id: sessionId } });
  };

  const createNew = async () => {
    const url = useConnection.getState().baseUrl;
    const token = useConnection.getState().token;
    if (!url) return;
    const { gateway } = await import('@/core/hermes/gateway');
    if (gateway.connectionState !== 'open') await gateway.connect(url, token);
    const res = (await gateway.request('session.create', {})) as { session_id: string };
    setOpen(false);
    router.push({ pathname: '/chat/[id]', params: { id: res.session_id } });
  };

  const commands = useMemo(
    () => [
      { id: 'new', label: 'New conversation', action: createNew },
      { id: 'chats', label: 'Go to Chats', action: () => { setOpen(false); router.push('/'); } },
      { id: 'bots', label: 'Go to Bots', action: () => { setOpen(false); router.push('/bots'); } },
      { id: 'activity', label: 'Go to Activity', action: () => { setOpen(false); router.push('/activity'); } },
      { id: 'settings', label: 'Go to Settings', action: () => { setOpen(false); router.push('/settings'); } },
    ],
    [router, setOpen],
  );

  const flat: Array<{ key: string; label: string; snippet?: string; onPress: () => void }> = useMemo(() => {
    if (query.trim() && results.length > 0) {
      return results.map(r => ({
        key: r.sessionId,
        label: r.title,
        snippet: r.snippet,
        onPress: () => openResult(r.sessionId),
      }));
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      const filtered = commands.filter(c => c.label.toLowerCase().includes(q));
      if (filtered.length > 0) return filtered.map(c => ({ key: c.id, label: c.label, onPress: c.action }));
      return [];
    }
    return commands.map(c => ({ key: c.id, label: c.label, onPress: c.action }));
  }, [query, results, commands]);

  // Keyboard navigation when palette is open (web)
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive(a => Math.min(a + 1, Math.max(0, flat.length - 1)));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive(a => Math.max(0, a - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = flat[active];
        if (item) item.onPress();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, flat, active]);

  if (!open) return null;

  return (
    <Modal transparent animationType="fade" visible={open} onRequestClose={() => setOpen(false)}>
      <Pressable onPress={() => setOpen(false)} className="flex-1 items-center justify-start bg-overlay pt-[12vh] px-md">
        <Pressable onPress={() => {}} className="w-full max-w-[36rem] gap-sm rounded-xl border border-border bg-surfaceRaised p-sm">
          <Input value={query} onChangeText={setQuery} placeholder="Search chats or run a command…" autoFocus returnKeyType="search" />
          <View className="max-h-80">
            <ScrollView keyboardShouldPersistTaps="handled">
              <View className="gap-xs">
                {flat.length === 0 ? (
                  <View className="p-md">
                    <Text className="text-foregroundMuted">No results — try another term.</Text>
                  </View>
                ) : (
                  flat.map((item, idx) => (
                    <Pressable
                      key={item.key}
                      onPress={item.onPress}
                      className={['rounded-lg px-md py-sm', idx === active ? 'bg-surfaceMuted' : 'bg-transparent'].join(' ')}>
                      <Text className="font-semibold text-foreground">{item.label}</Text>
                      {item.snippet ? (
                        <Text className="text-caption" style={{ color: puckColors.foregroundMuted }} numberOfLines={1}>
                          {item.snippet}
                        </Text>
                      ) : null}
                    </Pressable>
                  ))
                )}
              </View>
            </ScrollView>
          </View>
          <View className="flex-row justify-between px-sm">
            <Text className="text-caption" style={{ color: puckColors.foregroundMuted }}>
              {query ? `${results.length} results` : '⌘K to close · ↑↓ to navigate · ↵ to open'}
            </Text>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
