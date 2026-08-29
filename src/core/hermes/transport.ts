import type { HermesStatus, HermesUrl, SessionToken } from './types';

function normalizeBase(url: HermesUrl): string {
  return url.replace(/\/+$/, '');
}

function sessionHeaders(token?: SessionToken): Record<string, string> {
  if (!token) return {};
  return { 'X-Hermes-Session-Token': token, Authorization: `Bearer ${token}` };
}

export async function fetchJson<T>(
  baseUrl: HermesUrl,
  path: string,
  token: SessionToken | undefined,
  init?: RequestInit,
): Promise<T> {
  const url = `${normalizeBase(baseUrl)}${path}`;
  const headers = new Headers(init?.headers);
  const auth = sessionHeaders(token);
  for (const [k, v] of Object.entries(auth)) {
    if (!headers.has(k)) headers.set(k, v);
  }
  headers.set('Accept', 'application/json');
  const res = await fetch(url, { ...init, headers, credentials: 'include' });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

export async function probeHermes(baseUrl: HermesUrl, token?: SessionToken): Promise<HermesStatus> {
  try {
    const data = await fetchJson<{ ok?: boolean; version?: string; auth_required?: boolean }>(
      baseUrl,
      '/api/health',
      token,
    );
    return { ok: true, version: data.version, auth_required: data.auth_required };
  } catch {
    try {
      const data = await fetchJson<HermesStatus>(baseUrl, '/api/status', token);
      return { ...data, ok: true };
    } catch (e) {
      return { ok: false };
    }
  }
}

export function buildWsUrl(baseUrl: HermesUrl, token?: SessionToken, ticket?: string): string {
  const base = normalizeBase(baseUrl);
  const url = new URL(`${base}/api/ws`);
  // Hermes expects wss/ws scheme; URL will handle http->ws conversion
  url.protocol = url.protocol === 'https:' ? 'wss:' : url.protocol === 'http:' ? 'ws:' : url.protocol;
  if (ticket) url.searchParams.set('ticket', ticket);
  else if (token) url.searchParams.set('token', token);
  return url.toString();
}

export async function fetchWsTicket(baseUrl: HermesUrl, token?: SessionToken): Promise<string | null> {
  try {
    const data = await fetchJson<{ ticket: string }>(baseUrl, '/api/auth/ws-ticket', token, {
      method: 'POST',
    });
    return data.ticket;
  } catch {
    return null;
  }
}
