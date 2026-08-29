// Branded primitives — session ids and tokens must not be mixed.
export type SessionId = string & { readonly __brand: 'SessionId' };
export type HermesUrl = string & { readonly __brand: 'HermesUrl' };
export type SessionToken = string & { readonly __brand: 'SessionToken' };

export function asSessionId(id: string): SessionId {
  return id as SessionId;
}
export function asHermesUrl(url: string): HermesUrl {
  return url.replace(/\/+$/, '') as HermesUrl;
}

// --- REST session shapes (from /api/sessions) ---
export type SessionListItem = {
  id: SessionId;
  title: string;
  preview: string;
  message_count: number;
  started_at: number;
  last_active?: number;
  source?: string;
  model?: string;
  archived?: boolean;
  pinned?: boolean;
  parent_session_id?: SessionId | null;
};

export type SessionDetail = SessionListItem & {
  cwd?: string;
  system_prompt?: string;
  profile?: string;
};

export type SessionMessage = {
  id: number;
  role: 'user' | 'assistant' | 'tool' | 'system';
  content: string | null;
  timestamp?: number;
  tool_name?: string;
  tool_id?: string;
};

export type SessionHistory = {
  session_id: SessionId;
  messages: SessionMessage[];
  pagination?: { limit: number; offset: number; returned: number };
};

// --- Gateway JSON-RPC ---
export type GatewayEventName =
  | 'gateway.ready'
  | 'session.info'
  | 'message.start'
  | 'message.delta'
  | 'message.interim'
  | 'message.complete'
  | 'thinking.delta'
  | 'reasoning.delta'
  | 'reasoning.available'
  | 'status.update'
  | 'tool.start'
  | 'tool.progress'
  | 'tool.complete'
  | 'tool.generating'
  | 'clarify.request'
  | 'approval.request'
  | 'sudo.request'
  | 'secret.request'
  | 'error'
  | (string & {});

export type GatewayEvent<T = unknown> = {
  type: GatewayEventName;
  session_id?: SessionId;
  payload?: T;
  profile?: string;
};

export type ConnectionState = 'idle' | 'connecting' | 'open' | 'closed' | 'error';

// Discriminated union for approval lifecycle
export type ApprovalRequest = {
  kind: 'approval';
  sessionId: SessionId;
  requestId?: string;
  command: string;
  description: string;
  choices?: string[];
  allowPermanent?: boolean;
};

export type ConnectionConfig = {
  baseUrl: HermesUrl;
  token?: SessionToken;
};

// Hermes status probe
export type HermesStatus = {
  ok: boolean;
  auth_required?: boolean;
  version?: string;
  host?: string;
};
