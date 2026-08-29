import { create } from 'zustand';

import type { ConnectionState as GatewayState, HermesUrl, SessionToken } from './types';
import { asHermesUrl } from './types';
import { probeHermes } from './transport';
import { gateway } from './gateway';
import { loadConnectionConfig, saveConnectionConfig } from '@/storage/connection';

type ConnStatus = 'idle' | 'checking' | 'connected' | 'error' | 'reconnecting';

interface ConnectionState {
  baseUrl: HermesUrl | null;
  token: SessionToken | undefined;
  status: ConnStatus;
  error: string | null;
  version: string | null;
  autoConnect: boolean;
  wsState: GatewayState;
  reconnecting: boolean;
  setBaseUrl: (url: string) => void;
  setToken: (token: string) => void;
  check: () => Promise<void>;
  connectGateway: () => Promise<void>;
  disconnect: () => void;
  init: () => Promise<void>;
}

// --- Global, single-source reconnect (bounded exponential backoff) ---
// Hoisted out of the chat screen so the socket self-heals regardless of the
// active route, like a persistent Hermes gateway.
let shouldReconnect = false;
let reconnectAttempt = 0;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

function persist() {
  const { baseUrl, token, autoConnect } = useConnection.getState();
  void saveConnectionConfig({ baseUrl: baseUrl ?? null, token: token ?? null, autoConnect });
}

function scheduleReconnect() {
  if (reconnectTimer || !shouldReconnect) return;
  const { baseUrl } = useConnection.getState();
  if (!baseUrl) return;
  const delay = Math.min(30_000, 500 * 2 ** Math.min(reconnectAttempt, 6));
  reconnectAttempt += 1;
  useConnection.setState({ status: 'reconnecting' });
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    const { baseUrl: u, token: t } = useConnection.getState();
    if (!u) return;
    try {
      await gateway.connect(u, t);
      reconnectAttempt = 0;
      useConnection.setState({ status: 'connected' });
    } catch {
      scheduleReconnect();
    }
  }, delay);
}

export const useConnection = create<ConnectionState>((set, get) => ({
  baseUrl: null,
  token: undefined,
  status: 'idle',
  error: null,
  version: null,
  autoConnect: false,
  wsState: 'idle',
  reconnecting: false,
  setBaseUrl: url => {
    const normalized = url.trim() ? asHermesUrl(url.trim()) : null;
    set({ baseUrl: normalized });
    persist();
  },
  setToken: token => {
    set({ token: token.trim() ? (token.trim() as SessionToken) : undefined });
    persist();
  },
  check: async () => {
    const { baseUrl, token } = get();
    if (!baseUrl) {
      set({ status: 'error', error: 'Set Hermes URL first' });
      return;
    }
    set({ status: 'checking', error: null });
    const result = await probeHermes(baseUrl, token);
    if (result.ok) set({ status: 'connected', version: result.version ?? null });
    else set({ status: 'error', error: 'Cannot reach Hermes at that URL' });
  },
  connectGateway: async () => {
    const { baseUrl, token } = get();
    if (!baseUrl) throw new Error('no baseUrl');
    set({ autoConnect: true });
    persist();
    shouldReconnect = true;
    await gateway.connect(baseUrl, token);
  },
  disconnect: () => {
    shouldReconnect = false;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    gateway.close();
    set({ autoConnect: false, status: 'idle', error: null });
    persist();
  },
  init: async () => {
    const cfg = await loadConnectionConfig();
    if (cfg.baseUrl) {
      set({ baseUrl: asHermesUrl(cfg.baseUrl), token: cfg.token ? (cfg.token as SessionToken) : undefined });
    }
    if (cfg.autoConnect && cfg.baseUrl) {
      set({ autoConnect: true });
      shouldReconnect = true;
      void useConnection.getState().connectGateway().catch(() => {});
    }
  },
}));

// Registered after the store exists: gateway.onState fires its handler
// immediately, so it must not run before `useConnection` is initialized.
gateway.onState(s => {
  useConnection.setState({ wsState: s });
  if (s === 'open') {
    reconnectAttempt = 0;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    useConnection.setState({ status: 'connected', reconnecting: false });
  } else if (s === 'error') {
    useConnection.setState({ reconnecting: false });
  } else if (s === 'closed') {
    if (shouldReconnect) scheduleReconnect();
  }
});
