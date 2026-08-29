import { describe, expect, it } from 'vitest';

import { resolveSessionForEvent } from './events';

describe('resolveSessionForEvent', () => {
  it('uses explicit session when present and clears pin on end event', () => {
    const { sessionId, nextPinned } = resolveSessionForEvent({
      activeSessionId: 'a',
      explicitSessionId: 'b',
      eventType: 'message.complete',
      pinnedSessionId: 'b',
    });
    expect(sessionId).toBe('b');
    expect(nextPinned).toBeNull();
  });

  it('pins message.start to active session', () => {
    const { sessionId, nextPinned } = resolveSessionForEvent({
      activeSessionId: 'active',
      explicitSessionId: '',
      eventType: 'message.start',
      pinnedSessionId: null,
    });
    expect(sessionId).toBe('active');
    expect(nextPinned).toBe('active');
  });

  it('keeps pinned session for stream deltas after start', () => {
    const { sessionId } = resolveSessionForEvent({
      activeSessionId: 'new-active',
      explicitSessionId: '',
      eventType: 'message.delta',
      pinnedSessionId: 'pinned',
    });
    expect(sessionId).toBe('pinned');
  });

  it('falls back to active for non-stream events', () => {
    const { sessionId } = resolveSessionForEvent({
      activeSessionId: 'active',
      explicitSessionId: '',
      eventType: 'gateway.ready',
      pinnedSessionId: 'pinned',
    });
    expect(sessionId).toBe('active');
  });

  it('clears pinned on error end event', () => {
    const { nextPinned } = resolveSessionForEvent({
      activeSessionId: 'a',
      explicitSessionId: '',
      eventType: 'error',
      pinnedSessionId: 'pinned',
    });
    expect(nextPinned).toBeNull();
  });
});
