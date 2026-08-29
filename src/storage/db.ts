import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

import type { SessionListItem, SessionMessage } from '@/core/hermes/types';

interface PuckDB extends DBSchema {
  sessions: {
    key: string;
    value: SessionListItem & { _cachedAt: number };
    indexes: { 'by-started': number };
  };
  messages: {
    key: number;
    value: SessionMessage & { _sessionId: string; _cachedAt: number };
    indexes: { 'by-session': string };
  };
}

let dbPromise: Promise<IDBPDatabase<PuckDB>> | null = null;

function isIndexedDBAvailable(): boolean {
  return typeof indexedDB !== 'undefined' && typeof window !== 'undefined';
}

export function getDB(): Promise<IDBPDatabase<PuckDB> | null> {
  if (!isIndexedDBAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = openDB<PuckDB>('puck-cache', 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('sessions')) {
        const s = db.createObjectStore('sessions', { keyPath: 'id' });
        s.createIndex('by-started', 'started_at');
      }
      if (!db.objectStoreNames.contains('messages')) {
        const m = db.createObjectStore('messages', { keyPath: 'id' });
        m.createIndex('by-session', '_sessionId');
      }
    },
  }).catch(() => null as unknown as Promise<IDBPDatabase<PuckDB>>);
  return dbPromise;
}

export async function clearCache(): Promise<void> {
  const db = await getDB();
  if (!db) return;
  try {
    await db.clear('sessions');
    await db.clear('messages');
  } catch {
    // If cache is corrupted, delete DB and recreate on next getDB
    try {
      db.close();
    } catch {}
    dbPromise = null;
    if (typeof indexedDB !== 'undefined') {
      try {
        indexedDB.deleteDatabase('puck-cache');
      } catch {}
    }
  }
}
