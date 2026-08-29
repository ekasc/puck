import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

// Persistent Hermes connection config so Puck behaves like a persistent
// gateway: survives app reloads and auto-reconnects when the user has
// connected at least once. Isolated from the `puck-cache` session/message
// store so a cache clear never wipes the connection.

export type ConnectionConfig = {
  baseUrl: string | null;
  token: string | null;
  autoConnect: boolean;
};

interface ConnDB extends DBSchema {
  config: {
    key: string;
    value: ConnectionConfig & { id: string };
  };
}

const KEY = 'current';
let dbPromise: Promise<IDBPDatabase<ConnDB>> | null = null;

function getDB(): Promise<IDBPDatabase<ConnDB> | null> {
  if (typeof indexedDB === 'undefined' || typeof window === 'undefined') return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = openDB<ConnDB>('puck-connection', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('config')) db.createObjectStore('config', { keyPath: 'id' });
      },
    }).catch(() => null as unknown as Promise<IDBPDatabase<ConnDB>>);
  }
  return dbPromise;
}

const DEFAULT: ConnectionConfig = { baseUrl: null, token: null, autoConnect: false };

export async function loadConnectionConfig(): Promise<ConnectionConfig> {
  const db = await getDB();
  if (!db) return { ...DEFAULT };
  try {
    const v = await db.get('config', KEY);
    if (!v) return { ...DEFAULT };
    const { id: _id, ...rest } = v;
    return { ...DEFAULT, ...rest };
  } catch {
    return { ...DEFAULT };
  }
}

export async function saveConnectionConfig(cfg: ConnectionConfig): Promise<void> {
  const db = await getDB();
  if (!db) return;
  try {
    await db.put('config', { id: KEY, ...cfg });
  } catch {
    // Persistence is best-effort; an unavailable store must not break connect.
  }
}
