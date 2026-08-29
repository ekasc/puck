import { describe, expect, it } from 'vitest';

import { SearchEngine } from './engine';
import type { SessionListItem, SessionMessage } from '@/core/hermes/types';
import { asSessionId } from '@/core/hermes/types';

function session(overrides: { id: string } & Partial<Omit<SessionListItem, 'id'>>): SessionListItem {
  return {
    title: 'Test',
    preview: '',
    message_count: 1,
    started_at: Date.now() / 1000,
    ...overrides,
    id: asSessionId(overrides.id),
  } as SessionListItem;
}

function msg(overrides: { id: number; sessionId: string } & Partial<Omit<SessionMessage, 'id'>>): SessionMessage {
  const { sessionId: _sid, ...rest } = overrides;
  return { role: 'user', content: 'hello', ...rest } as SessionMessage;
}

describe('SearchEngine', () => {
  it('indexes titles and user/assistant messages', () => {
    const s = session({ id: 's1', title: 'Postgres OOM', preview: 'db crash' });
    const m1 = msg({ id: 1, sessionId: 's1', role: 'user', content: 'postgres was OOM killed' });
    const m2 = msg({ id: 2, sessionId: 's1', role: 'assistant', content: 'restored postgres' });
    const engine = new SearchEngine();
    engine.build([s], new Map([['s1', [m1, m2]]]));
    expect(engine.docCount()).toBe(3); // title + 2 messages
    expect(engine.search('postgres').length).toBe(1);
    expect(engine.search('postgres')[0].sessionId).toBe('s1');
  });

  it('does not index tool output', () => {
    const s = session({ id: 's1', title: 'Tool test' });
    const toolMsg = msg({ id: 1, sessionId: 's1', role: 'tool', content: 'tool output with secret postgres logs that should not pollute search' });
    const userMsg = msg({ id: 2, sessionId: 's1', role: 'user', content: 'hello' });
    const engine = new SearchEngine();
    engine.build([s], new Map([['s1', [toolMsg, userMsg]]]));
    expect(engine.hasToolDocs()).toBe(false);
    expect(engine.search('postgres').length).toBe(0);
    expect(engine.docCount()).toBe(2); // title + userMsg only
  });

  it('fuzzy matches with typos', () => {
    const s = session({ id: 's1', title: 'Postgres' });
    const m = msg({ id: 1, sessionId: 's1', content: 'postgres' });
    const engine = new SearchEngine();
    engine.build([s], new Map([['s1', [m]]]));
    // typo: postgress
    expect(engine.search('postgress').length).toBe(1);
  });

  it('dedupes by session', () => {
    const s = session({ id: 's1', title: 'A' });
    const m1 = msg({ id: 1, sessionId: 's1', content: 'postgres error' });
    const m2 = msg({ id: 2, sessionId: 's1', content: 'postgres restart' });
    const engine = new SearchEngine();
    engine.build([s], new Map([['s1', [m1, m2]]]));
    const results = engine.search('postgres');
    expect(results.length).toBe(1);
    expect(results[0].sessionId).toBe('s1');
  });

  it('handles deleted sessions by rebuilding without them', () => {
    const s1 = session({ id: 's1', title: 'keep' });
    const s2 = session({ id: 's2', title: 'delete me postgres' });
    const m = msg({ id: 1, sessionId: 's2', content: 'postgres' });
    const engine = new SearchEngine();
    engine.build([s1, s2], new Map([['s1', []], ['s2', [m]]]));
    expect(engine.search('postgres').some(r => r.sessionId === 's2')).toBe(true);
    // Rebuild without s2 (deleted)
    engine.build([s1], new Map([['s1', []]]));
    expect(engine.search('postgres').length).toBe(0);
  });

  it('rebuilds after cache resync', () => {
    const s = session({ id: 's1', title: 'old' });
    const engine = new SearchEngine();
    engine.build([s], new Map([['s1', []]]));
    expect(engine.search('old').length).toBe(1);
    const sNew = session({ id: 's1', title: 'new postgres' });
    const m = msg({ id: 1, sessionId: 's1', content: 'new content' });
    engine.build([sNew], new Map([['s1', [m]]]));
    expect(engine.search('old').length).toBe(0);
    expect(engine.search('postgres').length).toBe(1);
  });
});
