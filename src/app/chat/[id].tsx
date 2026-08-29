import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useConnection } from '@/core/hermes/connection';
import { resolveSessionForEvent } from '@/core/hermes/events';
import { gateway } from '@/core/hermes/gateway';
import { getSessionMessages } from '@/core/hermes/sessions';
import type { SessionMessage } from '@/core/hermes/types';
import { getMessagesForSession, putMessages } from '@/storage/cache';
import { asSessionId } from '@/core/hermes/types';
import { MarkdownText } from '@/ui/InlineText';
import { Button } from '@/ui/Button';
import { Input } from '@/ui/Input';
import { Spinner } from '@/ui/Spinner';
import { usePuckColors } from '@/styles/tokens';

type ToolState = {
  id: string;
  name: string;
  status: 'running' | 'done' | 'error';
  summary?: string;
  resultText?: string;
  inlineDiff?: string;
  durationS?: number;
};

type PendingApproval = {
  command: string;
  description: string;
  requestId?: string;
};

type PendingQuestion = {
  question: string;
  choices: string[] | null;
  requestId: string;
};

type PendingSecret = {
  prompt: string;
  envVar: string;
  requestId: string;
};

type PendingSudo = {
  requestId: string;
};

function MessageBubble({ message }: { message: SessionMessage }) {
  const p = usePuckColors();
  const isUser = message.role === 'user';
  const isTool = message.role === 'tool';
  return (
    <View
      className={[
        'gap-xs rounded-xl border p-md',
        isUser ? 'border-accent/20 bg-accentMuted' : isTool ? 'border-info/20 bg-surfaceMuted' : 'border-border bg-surface',
      ].join(' ')}>
      <Text className="text-caption font-bold" style={{ color: p.foregroundMuted }}>
        {message.role}
      </Text>
      {isTool ? (
        <Text className="font-mono text-caption" style={{ color: p.foreground }}>
          {message.content ?? ''}
        </Text>
      ) : (
        <MarkdownText source={message.content ?? ''} />
      )}
    </View>
  );
}

function ToolRow({ tool, onPress }: { tool: ToolState; onPress: () => void }) {
  const p = usePuckColors();
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center justify-between rounded-lg border border-border bg-surface px-md py-sm active:bg-surfaceMuted">
      <View className="flex-row items-center gap-sm">
        <Text style={{ color: tool.status === 'running' ? p.warning : tool.status === 'error' ? p.danger : p.success }}>
          {tool.status === 'running' ? '●' : tool.status === 'error' ? '✕' : '✓'}
        </Text>
        <Text className="font-semibold text-body">{tool.name}</Text>
        {tool.durationS !== undefined ? (
          <Text className="text-caption" style={{ color: p.foregroundMuted }}>
            {tool.durationS.toFixed(1)}s
          </Text>
        ) : null}
      </View>
      <Text className="text-caption" style={{ color: p.accent }}>
        {tool.summary ? 'details' : '…'}
      </Text>
    </Pressable>
  );
}

function ToolDetail({ tool, onClose }: { tool: ToolState; onClose: () => void }) {
  const p = usePuckColors();
  return (
    <View className="gap-sm rounded-xl border border-border bg-surfaceRaised p-md">
      <View className="flex-row items-center justify-between">
        <ThemedText type="smallBold">{tool.name}</ThemedText>
        <Pressable onPress={onClose} className="px-sm">
          <Text className="text-caption" style={{ color: p.foregroundMuted }}>close</Text>
        </Pressable>
      </View>
      {tool.resultText ? (
        <View className="rounded-md border border-border bg-surfaceMuted p-sm">
          <Text className="font-mono text-caption" style={{ color: p.foreground }}>
            {tool.resultText.slice(0, 4000)}
            {tool.resultText.length > 4000 ? '\n…truncated' : ''}
          </Text>
        </View>
      ) : tool.summary ? (
        <ThemedText type="small">{tool.summary}</ThemedText>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">no output</ThemedText>
      )}
    </View>
  );
}

function ApprovalCard({
  approval,
  onDecide,
  busy,
}: {
  approval: PendingApproval;
  onDecide: (choice: 'once' | 'always' | 'deny') => void;
  busy: boolean;
}) {
  const p = usePuckColors();
  return (
    <View className="gap-sm rounded-xl border border-warning/30 bg-surface p-md">
      <ThemedText type="smallBold">Hermes wants to run</ThemedText>
      <View className="rounded-md border border-border bg-surfaceMuted p-sm">
        <Text className="font-mono text-caption" style={{ color: p.foreground }}>
          {approval.command}
        </Text>
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {approval.description}
      </ThemedText>
      <View className="flex-row gap-sm">
        <Button variant="secondary" disabled={busy} onPress={() => onDecide('deny')}>
          Deny
        </Button>
        <Button variant="primary" disabled={busy} onPress={() => onDecide('once')}>
          {busy ? '…' : 'Approve'}
        </Button>
      </View>
    </View>
  );
}

function ReconnectBanner({ onRetry }: { onRetry: () => void }) {
  const p = usePuckColors();
  return (
    <View className="flex-row items-center justify-between rounded-md border border-warning/30 bg-surface p-sm">
      <ThemedText type="small">Reconnecting…</ThemedText>
      <Pressable onPress={onRetry}>
        <Text className="text-caption font-semibold" style={{ color: p.accent }}>retry now</Text>
      </Pressable>
    </View>
  );
}

function ClarifyCard({
  clarify,
  onAnswer,
  busy,
}: {
  clarify: PendingQuestion;
  onAnswer: (text: string) => void;
  busy: boolean;
}) {
  const [text, setText] = useState('');
  return (
    <View className="gap-sm rounded-xl border border-info/30 bg-surface p-md">
      <ThemedText type="smallBold">Hermes needs clarification</ThemedText>
      <ThemedText type="small">{clarify.question}</ThemedText>
      {clarify.choices?.length ? (
        <View className="gap-xs">
          {clarify.choices.map(choice => (
            <Pressable
              key={choice}
              disabled={busy}
              onPress={() => onAnswer(choice)}
              className="rounded-lg border border-border bg-surfaceMuted px-md py-sm active:bg-surfaceRaised">
              <Text className="text-body">{choice}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View className="flex-row gap-sm">
        <Input value={text} onChangeText={setText} placeholder="Your answer…" className="flex-1" />
        <Button variant="primary" disabled={busy || !text.trim()} onPress={() => onAnswer(text.trim())}>
          Send
        </Button>
      </View>
    </View>
  );
}

function SecretCard({
  secret,
  onAnswer,
  busy,
}: {
  secret: PendingSecret;
  onAnswer: (value: string) => void;
  busy: boolean;
}) {
  const [val, setVal] = useState('');
  return (
    <View className="gap-sm rounded-xl border border-info/30 bg-surface p-md">
      <ThemedText type="smallBold">Secret required</ThemedText>
      <ThemedText type="small">{secret.prompt}</ThemedText>
      <Input value={val} onChangeText={setVal} placeholder={secret.envVar} secureTextEntry className="flex-1" />
      <Button variant="primary" disabled={busy || !val} onPress={() => onAnswer(val)}>
        Submit
      </Button>
    </View>
  );
}

function SudoCard({ sudo, onAnswer, busy }: { sudo: PendingSudo; onAnswer: (pwd: string) => void; busy: boolean }) {
  const [pwd, setPwd] = useState('');
  return (
    <View className="gap-sm rounded-xl border border-info/30 bg-surface p-md">
      <ThemedText type="smallBold">Password required</ThemedText>
      <Input value={pwd} onChangeText={setPwd} placeholder="sudo password" secureTextEntry className="flex-1" />
      <Button variant="primary" disabled={busy || !pwd} onPress={() => onAnswer(pwd)}>
        Submit
      </Button>
    </View>
  );
}

export default function ChatDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = asSessionId(String(id ?? ''));
  const baseUrl = useConnection(s => s.baseUrl);
  const token = useConnection(s => s.token);
  const status = useConnection(s => s.status);
  const qc = useQueryClient();
  const router = useRouter();

  const [draft, setDraft] = useState('');
  const [streaming, setStreaming] = useState('');
  const [tools, setTools] = useState<ToolState[]>([]);
  const [openTool, setOpenTool] = useState<string | null>(null);
  const [approval, setApproval] = useState<PendingApproval | null>(null);
  const [clarify, setClarify] = useState<PendingQuestion | null>(null);
  const [secret, setSecret] = useState<PendingSecret | null>(null);
  const [sudo, setSudo] = useState<PendingSudo | null>(null);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [clarifyBusy, setClarifyBusy] = useState(false);
  const [secretBusy, setSecretBusy] = useState(false);
  const [sudoBusy, setSudoBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [reconnecting, setReconnecting] = useState(false);
  const p = usePuckColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isNarrow = width < 380;
  const pinnedRef = useRef<string | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttempt = useRef(0);

  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['messages', sessionId, baseUrl],
    queryFn: async () => {
      try {
        const res = await getSessionMessages(baseUrl!, token, sessionId, { limit: 100 });
        if (res.messages?.length) await putMessages(sessionId, res.messages as SessionMessage[]);
        return res;
      } catch (e) {
        const cached = await getMessagesForSession(sessionId);
        if (cached.length > 0) return { session_id: sessionId, messages: cached } as ReturnType<typeof getSessionMessages> extends Promise<infer T> ? T : never;
        throw e;
      }
    },
    enabled: !!baseUrl && !!sessionId,
    retry: 1,
  });

  const messages: SessionMessage[] = (data?.messages as SessionMessage[]) ?? [];
  const openToolData = tools.find(t => t.id === openTool) ?? null;

  // Bounded exponential backoff for gateway connection.
  const scheduleReconnect = () => {
    if (reconnectTimer.current) return;
    if (!baseUrl) return;
    const delay = Math.min(30_000, 500 * 2 ** Math.min(reconnectAttempt.current, 6));
    reconnectAttempt.current++;
    setReconnecting(true);
    reconnectTimer.current = setTimeout(async () => {
      try {
        await gateway.connect(baseUrl, token);
        reconnectAttempt.current = 0;
        setReconnecting(false);
      } catch {
        scheduleReconnect();
      } finally {
        reconnectTimer.current = null;
      }
    }, delay);
  };

  useEffect(() => {
    if (status !== 'connected' || !baseUrl) return;
    if (gateway.connectionState === 'open') return;
    scheduleReconnect();
    return () => {
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
        reconnectTimer.current = null;
      }
    };
  }, [baseUrl, status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const off = gateway.onAny(ev => {
      const { sessionId: resolved, nextPinned } = resolveSessionForEvent({
        activeSessionId: sessionId,
        explicitSessionId: (ev.session_id as string) ?? '',
        eventType: ev.type,
        pinnedSessionId: pinnedRef.current,
      });
      pinnedRef.current = nextPinned;
      if (resolved !== sessionId) return;

      const payload = ev.payload as Record<string, unknown> | undefined;

      if (ev.type === 'message.start') {
        setStreaming('');
        setSendError(null);
      }
      if (ev.type === 'message.delta' && typeof payload?.text === 'string') {
        setStreaming(s => s + (payload.text as string));
      }
      if (ev.type === 'message.interim' && typeof payload?.text === 'string') {
        setStreaming(payload.text as string);
      }
      if (ev.type === 'message.complete') {
        setStreaming('');
        setTools([]);
        qc.invalidateQueries({ queryKey: ['messages', sessionId] });
      }
      if (ev.type === 'tool.generating' || ev.type === 'tool.start') {
        const p = payload as { tool_id: string; name?: string };
        if (p?.tool_id) {
          setTools(t => [...t, { id: p.tool_id, name: p.name ?? 'tool', status: 'running' }]);
        }
      }
      if (ev.type === 'tool.progress' && payload?.name) {
        // future: surface progress text
      }
      if (ev.type === 'tool.complete') {
        const p = payload as { tool_id: string; summary?: string; result_text?: string; inline_diff?: string; error?: string; duration_s?: number };
        if (p?.tool_id) {
          setTools(t => t.map(x => (x.id === p.tool_id ? { ...x, status: p.error ? 'error' : 'done', summary: p.summary, resultText: p.result_text, inlineDiff: p.inline_diff, durationS: p.duration_s } : x)));
        }
      }
      if (ev.type === 'approval.request') {
        const p = payload as { command: string; description: string; request_id?: string };
        if (p?.command) setApproval({ command: p.command, description: p.description, requestId: p.request_id });
      }
      if (ev.type === 'clarify.request') {
        const p = payload as { question: string; choices: string[] | null; request_id: string };
        if (p?.question && p?.request_id) setClarify({ question: p.question, choices: p.choices ?? null, requestId: p.request_id });
      }
      if (ev.type === 'secret.request') {
        const p = payload as { prompt: string; env_var: string; request_id: string };
        if (p?.request_id) setSecret({ prompt: p.prompt, envVar: p.env_var, requestId: p.request_id });
      }
      if (ev.type === 'sudo.request') {
        const p = payload as { request_id: string };
        if (p?.request_id) setSudo({ requestId: p.request_id });
      }
      if (ev.type === 'secret.expire' || ev.type === 'sudo.expire') {
        const p = payload as { request_id: string };
        if (secret?.requestId === p?.request_id) setSecret(null);
        if (sudo?.requestId === p?.request_id) setSudo(null);
      }
      if (ev.type === 'error') {
        const msg = (payload as { message?: string })?.message;
        if (msg) setSendError(msg);
      }
    });
    const offState = gateway.onState(s => {
      if (s === 'closed' || s === 'error') scheduleReconnect();
      else if (s === 'open') {
        reconnectAttempt.current = 0;
        setReconnecting(false);
      }
    });
    return () => {
      off();
      offState();
    };
  }, [sessionId, qc]); // eslint-disable-line react-hooks/exhaustive-deps

  const ensureGateway = async () => {
    if (!baseUrl) throw new Error('No Hermes URL configured');
    if (gateway.connectionState === 'open') return;
    await gateway.connect(baseUrl, token);
  };

  const send = async () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    setSendError(null);
    try {
      await ensureGateway();
      await gateway.request('prompt.submit', { session_id: sessionId, text });
    } catch (e) {
      const msg = (e as Error).message;
      setSendError(msg);
      // If write outcome is unknown, surface it; do NOT auto-resend.
    }
  };

  const respondApproval = async (choice: 'once' | 'always' | 'deny') => {
    if (!baseUrl) return;
    setApprovalBusy(true);
    try {
      await ensureGateway();
      await gateway.request('approval.respond', {
        session_id: sessionId,
        choice,
        request_id: approval?.requestId,
      });
      setApproval(null);
    } catch (e) {
      setSendError((e as Error).message);
    } finally {
      setApprovalBusy(false);
    }
  };

  const respondClarify = async (text: string) => {
    if (!baseUrl || !clarify) return;
    setClarifyBusy(true);
    try {
      await ensureGateway();
      await gateway.request('clarify.respond', { session_id: sessionId, request_id: clarify.requestId, text });
      setClarify(null);
    } catch (e) {
      setSendError((e as Error).message);
    } finally {
      setClarifyBusy(false);
    }
  };

  const respondSecret = async (value: string) => {
    if (!baseUrl || !secret) return;
    setSecretBusy(true);
    try {
      await ensureGateway();
      await gateway.request('secret.respond', { session_id: sessionId, request_id: secret.requestId, value });
      setSecret(null);
    } catch (e) {
      setSendError((e as Error).message);
    } finally {
      setSecretBusy(false);
    }
  };

  const respondSudo = async (password: string) => {
    if (!baseUrl || !sudo) return;
    setSudoBusy(true);
    try {
      await ensureGateway();
      await gateway.request('sudo.respond', { session_id: sessionId, request_id: sudo.requestId, password });
      setSudo(null);
    } catch (e) {
      setSendError((e as Error).message);
    } finally {
      setSudoBusy(false);
    }
  };

  const interrupt = async () => {
    try {
      await ensureGateway();
      await gateway.request('session.interrupt', { session_id: sessionId });
    } catch (e) {
      setSendError((e as Error).message);
    }
  };

  if (isPending) {
    return (
      <ThemedView className="flex-1 items-center justify-center">
        <Spinner />
      </ThemedView>
    );
  }

  if (error && !data) {
    return (
      <ThemedView className="flex-1 items-center justify-center px-lg">
        <View className="gap-sm rounded-xl border border-danger/20 bg-surface p-lg">
          <ThemedText type="smallBold">Cannot load session</ThemedText>
          <ThemedText type="small">{String((error as Error).message)}</ThemedText>
          <View className="flex-row gap-sm">
            <Button variant="secondary" onPress={() => refetch()}>Retry</Button>
            <Button variant="ghost" onPress={() => router.back()}>Back</Button>
          </View>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView className="flex-1">
      <SafeAreaView className="flex-1" edges={['top']}>
        <View className="flex-1 px-md" style={{ maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          {reconnecting ? <ReconnectBanner onRetry={() => {
            reconnectAttempt.current = 0;
            scheduleReconnect();
          }} /> : null}

          {sendError ? (
            <View className="rounded-md border border-danger/30 bg-surface p-sm">
              <ThemedText type="small" style={{ color: p.danger }}>Outcome unknown — {sendError}</ThemedText>
            </View>
          ) : null}

          <FlatList
            data={[...messages, ...(streaming ? [{ id: -1, role: 'assistant', content: streaming, timestamp: Date.now() } as SessionMessage] : [])]}
            keyExtractor={(item, idx) => String(item.id ?? idx)}
            contentContainerClassName="gap-sm py-md"
            contentContainerStyle={{ paddingBottom: 12 }}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => <MessageBubble message={item} />}
            ListHeaderComponent={
              tools.length ? (
                <View className="gap-xs rounded-xl border border-border bg-surfaceMuted p-md">
                  <ThemedText type="smallBold">Tool activity</ThemedText>
                  {tools.map(t => (
                    <ToolRow key={t.id} tool={t} onPress={() => setOpenTool(t.id)} />
                  ))}
                  {openToolData ? <ToolDetail tool={openToolData} onClose={() => setOpenTool(null)} /> : null}
                </View>
              ) : null
            }
            ListEmptyComponent={
              <View className="rounded-xl border border-border bg-surface p-lg">
                <ThemedText type="small" themeColor="textSecondary">No messages yet — start typing.</ThemedText>
              </View>
            }
          />

          {approval ? <ApprovalCard approval={approval} onDecide={respondApproval} busy={approvalBusy} /> : null}
          {clarify ? <ClarifyCard clarify={clarify} onAnswer={respondClarify} busy={clarifyBusy} /> : null}
          {secret ? <SecretCard secret={secret} onAnswer={respondSecret} busy={secretBusy} /> : null}
          {sudo ? <SudoCard sudo={sudo} onAnswer={respondSudo} busy={sudoBusy} /> : null}

          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80 + insets.bottom}>
            <View
              className="flex-row items-end gap-sm border-t border-border bg-surfaceRaised p-sm"
              style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
              <Pressable
                accessibilityLabel="Attach file"
                onPress={() => setSendError('Attachments coming soon — paste images or drag files on web.')}
                className="h-11 w-11 items-center justify-center rounded-full border border-border bg-surface">
                <Text className="text-body" style={{ color: p.foregroundMuted }}>
                  ＋
                </Text>
              </Pressable>
              <Input
                nativeID="composer-input"
                value={draft}
                onChangeText={setDraft}
                placeholder="Ask Puck…"
                className="min-w-0 flex-1"
                style={{ minWidth: 0 }}
                multiline
                onSubmitEditing={send}
                blurOnSubmit={false}
              />
              <Pressable
                accessibilityLabel="Dictate"
                onPress={() => setSendError('Dictation coming next — mic permission + on-device STT.')}
                className="h-11 w-11 items-center justify-center rounded-full border border-border bg-surface">
                <Text style={{ color: p.foreground }}>◉</Text>
              </Pressable>
              {streaming ? (
                <Pressable onPress={interrupt} className="h-11 w-11 items-center justify-center rounded-full border border-warning bg-surface">
                  <Text className="font-bold" style={{ color: p.warning }}>
                    ◼
                  </Text>
                </Pressable>
              ) : (
                <Pressable onPress={send} className="h-11 w-11 items-center justify-center rounded-full bg-foreground">
                  <Text className="text-background font-bold">↑</Text>
                </Pressable>
              )}
            </View>
          </KeyboardAvoidingView>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}
