import { clearCache, getDB } from './db';
import type { SessionListItem, SessionMessage } from '@/core/hermes/types';

export async function putSessions(sessions: SessionListItem[]): Promise<void> {
  const db = await getDB();
  if (!db) return;
  try {
    const tx = db.transaction('sessions', 'readwrite');
    for (const s of sessions) {
      await tx.store.put({ ...s, _cachedAt: Date.now() });
    }
    await tx.done;
  } catch {
    await clearCache();
  }
}

export async function getAllSessions(): Promise<SessionListItem[]> {
  const db = await getDB();
  if (!db) return [];
  try {
    return (await db.getAll('sessions')) as SessionListItem[];
  } catch {
    await clearCache();
    return [];
  }
}

export async function putMessages(sessionId: string, messages: SessionMessage[]): Promise<void> {
  const db = await getDB();
  if (!db) return;
  try {
    const tx = db.transaction('messages', 'readwrite');
    for (const m of messages) {
      // Hermes message id is numeric but may collide across sessions, key is still id
      // Store with _sessionId for indexing; id remains unique globally per Hermes
      await tx.store.put({ ...m, _sessionId: sessionId, _cachedAt: Date.now() });
    }
    await tx.done;
  } catch {
    await clearCache();
  }
}

export async function getMessagesForSession(sessionId: string): Promise<SessionMessage[]> {
  const db = await getDB();
  if (!db) return [];
  try {
    return (await db.getAllFromIndex('messages', 'by-session', sessionId)) as SessionMessage[];
  } catch {
    await clearCache();
    return [];
  }
}

export async function deleteSession(sessionId: string): Promise<void> {
  const db = await getDB();
  if (!db) return;
  try {
    await db.delete('sessions', sessionId);
    const msgs = await db.getAllFromIndex('messages', 'by-session', sessionId);
    const tx = db.transaction('messages', 'readwrite');
    for (const m of msgs) await tx.store.delete(m.id);
    await tx.done;
  } catch {
    await clearCache();
  }
}

export { clearCache };
