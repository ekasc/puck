import { fetchJson } from './transport';
import type { HermesUrl, SessionDetail, SessionHistory, SessionId, SessionListItem, SessionToken } from './types';

export async function listSessions(
  baseUrl: HermesUrl,
  token: SessionToken | undefined,
  opts: { limit?: number; offset?: number; profile?: string } = {},
): Promise<{ sessions: SessionListItem[]; total?: number }> {
  const params = new URLSearchParams();
  if (opts.limit !== undefined) params.set('limit', String(opts.limit));
  if (opts.offset !== undefined) params.set('offset', String(opts.offset));
  if (opts.profile) params.set('profile', opts.profile);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return fetchJson(baseUrl, `/api/sessions${qs}`, token);
}

export async function getSession(
  baseUrl: HermesUrl,
  token: SessionToken | undefined,
  sessionId: SessionId,
  profile?: string,
): Promise<SessionDetail> {
  const qs = profile ? `?profile=${encodeURIComponent(profile)}` : '';
  return fetchJson(baseUrl, `/api/sessions/${encodeURIComponent(sessionId)}${qs}`, token);
}

export async function getSessionMessages(
  baseUrl: HermesUrl,
  token: SessionToken | undefined,
  sessionId: SessionId,
  opts: { limit?: number; offset?: number; profile?: string } = {},
): Promise<SessionHistory> {
  const params = new URLSearchParams();
  if (opts.limit !== undefined) params.set('limit', String(opts.limit));
  if (opts.offset !== undefined) params.set('offset', String(opts.offset));
  if (opts.profile) params.set('profile', opts.profile);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return fetchJson(baseUrl, `/api/sessions/${encodeURIComponent(sessionId)}/messages${qs}`, token);
}

export async function searchSessions(
  baseUrl: HermesUrl,
  token: SessionToken | undefined,
  q: string,
  opts: { limit?: number; profile?: string } = {},
): Promise<{ results: Array<SessionListItem & { snippet: string }> }> {
  const params = new URLSearchParams({ q });
  if (opts.limit) params.set('limit', String(opts.limit));
  if (opts.profile) params.set('profile', opts.profile);
  return fetchJson(baseUrl, `/api/sessions/search?${params.toString()}`, token);
}
