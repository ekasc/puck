import { create } from 'zustand';

import type { HermesUrl, SessionToken } from './types';
import { asHermesUrl } from './types';
import { probeHermes } from './transport';
import { gateway } from './gateway';

type ConnStatus = 'idle' | 'checking' | 'connected' | 'error';

interface ConnectionState {
  baseUrl: HermesUrl | null;
  token: SessionToken | undefined;
  status: ConnStatus;
  error: string | null;
  version: string | null;
  setBaseUrl: (url: string) => void;
  setToken: (token: string) => void;
  check: () => Promise<void>;
  connectGateway: () => Promise<void>;
  disconnect: () => void;
}

export const useConnection = create<ConnectionState>((set, get) => ({
  baseUrl: null,
  token: undefined,
  status: 'idle',
  error: null,
  version: null,
  setBaseUrl: url => {
    const normalized = url.trim() ? asHermesUrl(url.trim()) : null;
    set({ baseUrl: normalized });
  },
  setToken: token => set({ token: token.trim() ? (token.trim() as SessionToken) : undefined }),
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
    await gateway.connect(baseUrl, token);
  },
  disconnect: () => {
    gateway.close();
    set({ status: 'idle' });
  },
}));
