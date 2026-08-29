import Fuse from 'fuse.js';

import type { SessionListItem, SessionMessage } from '@/core/hermes/types';

export type SearchDoc = {
  docId: string;
  sessionId: string;
  kind: 'title' | 'message';
  role?: SessionMessage['role'];
  title: string;
  snippet: string;
  content: string;
  startedAt: number;
};

export type SearchResult = {
  sessionId: string;
  title: string;
  snippet: string;
  role?: string;
  score?: number;
  startedAt: number;
};

function toSnippet(content: string, max = 120): string {
  const normalized = content.replace(/\s+/g, ' ').trim();
  return normalized.length > max ? `${normalized.slice(0, max)}…` : normalized;
}

export class SearchEngine {
  private fuse: Fuse<SearchDoc> | null = null;
  private docs: SearchDoc[] = [];

  build(sessions: SessionListItem[], messagesBySession: Map<string, SessionMessage[]>) {
    const docs: SearchDoc[] = [];
    for (const s of sessions) {
      docs.push({
        docId: `title:${s.id}`,
        sessionId: s.id,
        kind: 'title',
        title: s.title || s.preview || 'Untitled',
        snippet: toSnippet(s.preview || s.title || ''),
        content: `${s.title ?? ''} ${s.preview ?? ''}`.trim(),
        startedAt: s.started_at,
      });
      const msgs = messagesBySession.get(s.id) ?? [];
      for (const m of msgs) {
        if (m.role === 'tool') continue; // Do NOT index tool output
        if (!m.content || !m.content.trim()) continue;
        docs.push({
          docId: `msg:${m.id}`,
          sessionId: s.id,
          kind: 'message',
          role: m.role,
          title: s.title || s.preview || 'Untitled',
          snippet: toSnippet(m.content),
          content: m.content,
          startedAt: s.started_at,
        });
      }
    }
    this.docs = docs;
    this.fuse = new Fuse(docs, {
      keys: [
        { name: 'title', weight: 0.3 },
        { name: 'content', weight: 0.7 },
      ],
      includeScore: true,
      includeMatches: true,
      threshold: 0.4,
      ignoreLocation: true,
      minMatchCharLength: 2,
      useExtendedSearch: false,
    });
  }

  search(query: string, limit = 20): SearchResult[] {
    const q = query.trim();
    if (!q || !this.fuse) return [];
    // Fuse handles fuzzy; for full-text prefix we rely on threshold + ignoreLocation
    const hits = this.fuse.search(q, { limit: limit * 3 });
    const seen = new Map<string, SearchResult>();
    for (const h of hits) {
      const d = h.item;
      if (seen.has(d.sessionId)) continue;
      seen.set(d.sessionId, {
        sessionId: d.sessionId,
        title: d.title,
        snippet: d.snippet,
        role: d.role,
        score: h.score,
        startedAt: d.startedAt,
      });
      if (seen.size >= limit) break;
    }
    return [...seen.values()].sort((a, b) => (a.score ?? 1) - (b.score ?? 1));
  }

  // For testing: expose doc count and whether tool docs are excluded
  docCount(): number {
    return this.docs.length;
  }

  hasToolDocs(): boolean {
    return this.docs.some(d => d.role === 'tool');
  }
}
