// Ported from Hermes desktop pinning logic — unscoped stream events must stay
// pinned to the session that received message.start.

export const UNSCOPED_STREAM_EVENTS = new Set([
  'approval.request',
  'clarify.request',
  'error',
  'message.complete',
  'message.delta',
  'message.interim',
  'message.start',
  'reasoning.delta',
  'reasoning.available',
  'status.update',
  'sudo.request',
  'secret.request',
  'tool.complete',
  'tool.generating',
  'tool.progress',
  'tool.start',
]);

const END_EVENTS = new Set(['error', 'message.complete']);

export function resolveSessionForEvent(opts: {
  activeSessionId: string | null;
  explicitSessionId: string;
  eventType: string | undefined;
  pinnedSessionId: string | null;
}): { sessionId: string | null; nextPinned: string | null } {
  const { activeSessionId, explicitSessionId, eventType, pinnedSessionId } = opts;
  if (explicitSessionId) {
    const nextPinned =
      eventType && END_EVENTS.has(eventType) && explicitSessionId === pinnedSessionId ? null : pinnedSessionId;
    return { sessionId: explicitSessionId, nextPinned };
  }
  const isStream = eventType ? UNSCOPED_STREAM_EVENTS.has(eventType) : false;
  const sessionId =
    eventType === 'message.start' ? activeSessionId : isStream ? pinnedSessionId || activeSessionId : activeSessionId;
  let nextPinned = pinnedSessionId;
  if (eventType === 'message.start' && activeSessionId) nextPinned = activeSessionId;
  else if (eventType && END_EVENTS.has(eventType)) nextPinned = null;
  return { sessionId, nextPinned };
}
