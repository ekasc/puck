import { describe, expect, it } from 'vitest';

import { highlight } from './highlight';

describe('highlight', () => {
  it('produces diffAdd/diffDel tokens for diff blocks', () => {
    const code = '+added line\n-removed line\n context\n@@ -1 +1 @@\n';
    const lines = highlight(code, 'diff');
    expect(lines[0].tokens[0].kind).toBe('diffAdd');
    expect(lines[1].tokens[0].kind).toBe('diffDel');
    expect(lines[2].tokens[0].kind).toBe('text');
    expect(lines[3].tokens[0].kind).toBe('comment');
  });

  it('tokenizes python keywords', () => {
    const code = 'def foo(x):\n    return x + 1';
    const lines = highlight(code, 'python');
    const first = lines[0].tokens.map(t => t.value).join('');
    expect(first).toContain('def');
    expect(lines[0].tokens.some(t => t.kind === 'keyword' && t.value === 'def')).toBe(true);
  });

  it('treats unknown language as plain text', () => {
    const code = 'hello world\nsecond line';
    const lines = highlight(code, null);
    expect(lines).toHaveLength(2);
    expect(lines[0].tokens[0].kind).toBe('text');
  });

  it('highlights strings and numbers', () => {
    const code = 'const x = "hello" + 42';
    const lines = highlight(code, 'js');
    expect(lines[0].tokens.some(t => t.kind === 'string')).toBe(true);
    expect(lines[0].tokens.some(t => t.kind === 'number')).toBe(true);
  });
});
