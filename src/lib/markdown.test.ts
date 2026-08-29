import { describe, expect, it } from 'vitest';

import { parseMarkdown } from './markdown';

describe('parseMarkdown', () => {
  it('parses headings, paragraphs, and lists', () => {
    const blocks = parseMarkdown('# Title\n\nA paragraph with **bold** and *italic*.\n\n- one\n- two');
    const withoutBlanks = blocks.filter(b => b.kind !== 'blank');
    expect(withoutBlanks[0]).toEqual({ kind: 'heading', level: 1, inlines: expect.any(Array) });
    expect(withoutBlanks[1]).toEqual({ kind: 'paragraph', inlines: expect.any(Array) });
    expect(withoutBlanks[2]).toEqual({ kind: 'list', ordered: false, items: expect.any(Array) });
  });

  it('parses fenced code blocks with language', () => {
    const blocks = parseMarkdown('```ts\nconst x: number = 1;\n```');
    expect(blocks[0]).toEqual({ kind: 'code', lang: 'ts', value: 'const x: number = 1;' });
  });

  it('parses ordered lists', () => {
    const blocks = parseMarkdown('1. first\n2. second\n3. third');
    expect(blocks[0]).toMatchObject({ kind: 'list', ordered: true, items: expect.any(Array) });
  });

  it('parses blockquotes', () => {
    const blocks = parseMarkdown('> quoted line');
    expect(blocks[0]).toMatchObject({ kind: 'quote' });
  });

  it('parses horizontal rule', () => {
    const blocks = parseMarkdown('---');
    expect(blocks[0]).toEqual({ kind: 'rule' });
  });

  it('renders inline code and links', () => {
    const blocks = parseMarkdown('See [docs](https://example.com) and `code()`.');
    expect(blocks[0]?.kind).toBe('paragraph');
    if (blocks[0]?.kind === 'paragraph') {
      const kinds = blocks[0].inlines.map(i => i.kind);
      expect(kinds).toContain('link');
      expect(kinds).toContain('code');
    }
  });
});
