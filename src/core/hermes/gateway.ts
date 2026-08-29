import type { ConnectionState, GatewayEvent } from './types';
import { buildWsUrl, fetchWsTicket } from './transport';
import type { HermesUrl, SessionToken } from './types';

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void; timer?: ReturnType<typeof setTimeout> };

export class HermesGateway {
  private socket: WebSocket | null = null;
  private nextId = 0;
  private pending = new Map<string | number, Pending>();
  private eventHandlers = new Map<string, Set<(e: GatewayEvent) => void>>();
  private stateHandlers = new Set<(s: ConnectionState) => void>();
  private state: ConnectionState = 'idle';
  private url: HermesUrl | null = null;
  private token: SessionToken | undefined;
  private lastActivity = 0;
  private watchdog: ReturnType<typeof setInterval> | null = null;
  // A half-open socket can stall without ever firing `onclose`. If no frame
  // arrives for STALE_MS we assume the link is dead and drop it, which lets
  // the connection manager reconnect. This is intentionally long: a chat can
  // sit idle for minutes between messages, and closing on short inactivity
  // just causes a reconnect loop. It only needs to catch a truly dead link.
  private static readonly STALE_MS = 600_000;
  private static readonly WATCHDOG_MS = 30_000;

  get connectionState(): ConnectionState {
    return this.state;
  }

  on<T = unknown>(type: string, handler: (e: GatewayEvent<T>) => void): () => void {
    let set = this.eventHandlers.get(type);
    if (!set) {
      set = new Set();
      this.eventHandlers.set(type, set);
    }
    set.add(handler as (e: GatewayEvent) => void);
    return () => set?.delete(handler as (e: GatewayEvent) => void);
  }

  onAny(handler: (e: GatewayEvent) => void): () => void {
    return this.on('*', handler);
  }

  onState(handler: (s: ConnectionState) => void): () => void {
    this.stateHandlers.add(handler);
    handler(this.state);
    return () => this.stateHandlers.delete(handler);
  }

  private setState(s: ConnectionState) {
    if (this.state === s) return;
    this.state = s;
    for (const h of this.stateHandlers) h(s);
  }

  async connect(baseUrl: HermesUrl, token?: SessionToken): Promise<void> {
    if (this.state === 'open' || this.state === 'connecting') return;
    this.url = baseUrl;
    this.token = token;
    this.setState('connecting');

    // Try ticket first if we have a baseUrl that might be gated mode
    let wsUrl = buildWsUrl(baseUrl, token);
    if (token) {
      const ticket = await fetchWsTicket(baseUrl, token);
      if (ticket) wsUrl = buildWsUrl(baseUrl, undefined, ticket);
    }

    const ws = new WebSocket(wsUrl);
    this.socket = ws;

    ws.onmessage = ev => {
      if (this.socket !== ws) return;
      this.handleMessage(String(ev.data));
    };
    ws.onclose = () => {
      if (this.socket !== ws) return;
      this.socket = null;
      this.setState('closed');
      this.rejectAll(new Error('WebSocket closed'));
    };
    ws.onerror = () => {
      // onerror will be followed by onclose; let onclose handle state
    };

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.setState('error');
        reject(new Error('WebSocket connect timeout'));
      }, 15_000);
      ws.onopen = () => {
        clearTimeout(timer);
        if (this.socket !== ws) return;
        this.setState('open');
        this.lastActivity = Date.now();
        this.startWatchdog();
        resolve();
      };
      ws.onerror = () => {
        clearTimeout(timer);
        this.setState('error');
        reject(new Error('WebSocket connection failed'));
      };
    });
  }

  close() {
    const ws = this.socket;
    this.stopWatchdog();
    if (!ws) return;
    try {
      ws.close();
    } finally {
      this.socket = null;
      this.setState('closed');
      this.rejectAll(new Error('closed'));
    }
  }

  // A half-open socket can stall without ever firing `onclose`. If no frame
  // arrives for STALE_MS we assume the link is dead and drop it, which lets
  // the connection manager reconnect. Matches how a persistent gateway keeps
  // its link honest.
  private startWatchdog() {
    this.stopWatchdog();
    this.watchdog = setInterval(() => {
      if (this.state !== 'open') return;
      if (Date.now() - this.lastActivity > HermesGateway.STALE_MS) this.close();
    }, HermesGateway.WATCHDOG_MS);
  }

  private stopWatchdog() {
    if (this.watchdog) {
      clearInterval(this.watchdog);
      this.watchdog = null;
    }
  }

  request<T>(method: string, params: Record<string, unknown> = {}, timeoutMs = 120_000): Promise<T> {
    const ws = this.socket;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('gateway not connected'));
    }
    const id = `p${++this.nextId}`;
    return new Promise<T>((resolve, reject) => {
      const pending: Pending = {
        resolve: v => resolve(v as T),
        reject,
      };
      if (timeoutMs > 0) {
        pending.timer = setTimeout(() => {
          if (this.pending.delete(id)) reject(new Error(`request timed out: ${method}`));
        }, timeoutMs);
      }
      this.pending.set(id, pending);
      try {
        ws.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
      } catch (e) {
        if (pending.timer) clearTimeout(pending.timer);
        this.pending.delete(id);
        reject(e instanceof Error ? e : new Error(String(e)));
      }
    });
  }

  private handleMessage(raw: string) {
    this.lastActivity = Date.now();
    let frame: { id?: string | number | null; method?: string; params?: GatewayEvent; result?: unknown; error?: { message?: string; code?: number; data?: unknown } };
    try {
      frame = JSON.parse(raw);
    } catch {
      return;
    }
    if (frame.id !== undefined && frame.id !== null) {
      const p = this.pending.get(frame.id);
      if (!p) return;
      if (p.timer) clearTimeout(p.timer);
      this.pending.delete(frame.id);
      if (frame.error) {
        const err = new Error(frame.error.message || 'Hermes RPC failed') as Error & { code?: number; data?: unknown };
        err.code = frame.error.code;
        (err as unknown as { data?: unknown }).data = frame.error.data;
        p.reject(err);
      } else {
        p.resolve(frame.result);
      }
      return;
    }
    if (frame.method === 'event' && frame.params?.type) {
      const ev = frame.params;
      for (const h of this.eventHandlers.get(ev.type) ?? []) h(ev);
      for (const h of this.eventHandlers.get('*') ?? []) h(ev);
    }
  }

  private rejectAll(err: Error) {
    for (const [id, p] of this.pending) {
      if (p.timer) clearTimeout(p.timer);
      p.reject(err);
      this.pending.delete(id);
    }
  }
}

export const gateway = new HermesGateway();
