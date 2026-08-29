// Tiny pragmatic syntax highlighter for chat. We only cover the
// languages Puck actually renders (bash, sh, python, js, ts, tsx,
// json, yaml, diff, plain). Puck avoids pulling in a heavy highlighter
// for the web bundle; shading is enough for reading code.

export type Token = { kind: 'text' | 'keyword' | 'string' | 'comment' | 'number' | 'type' | 'function' | 'diffAdd' | 'diffDel' | 'punct' | 'punc' | 'op' };
export type TokenLine = { tokens: { kind: Token['kind']; value: string }[] };

const KEYWORDS: Record<string, string[]> = {
  python: ['def', 'class', 'import', 'from', 'as', 'if', 'elif', 'else', 'for', 'while', 'try', 'except', 'finally', 'with', 'return', 'yield', 'raise', 'pass', 'break', 'continue', 'lambda', 'None', 'True', 'False', 'and', 'or', 'not', 'in', 'is'],
  js: ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'new', 'delete', 'this', 'class', 'extends', 'super', 'import', 'export', 'from', 'as', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'typeof', 'instanceof', 'in', 'of', 'yield', 'void', 'null', 'true', 'false', 'undefined'],
  ts: ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'new', 'delete', 'this', 'class', 'extends', 'super', 'import', 'export', 'from', 'as', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'typeof', 'instanceof', 'in', 'of', 'yield', 'void', 'null', 'true', 'false', 'undefined', 'interface', 'type', 'enum', 'public', 'private', 'protected', 'readonly', 'implements', 'abstract', 'static'],
  bash: ['if', 'then', 'else', 'elif', 'fi', 'for', 'while', 'do', 'done', 'case', 'esac', 'function', 'return', 'export', 'local', 'in'],
  json: [],
  yaml: [],
  diff: [],
};

const TYPES: Record<string, string[]> = {
  ts: ['string', 'number', 'boolean', 'void', 'never', 'any', 'unknown', 'object'],
  js: [],
  python: ['int', 'str', 'float', 'bool', 'list', 'dict', 'tuple', 'set', 'bytes'],
  bash: [],
  json: [],
  yaml: [],
  diff: [],
};

function langFor(hint: string | null | undefined): keyof typeof KEYWORDS {
  if (!hint) return 'text' as never;
  const h = hint.toLowerCase();
  if (h === 'py' || h === 'python') return 'python';
  if (h === 'js' || h === 'javascript') return 'js';
  if (h === 'ts' || h === 'typescript' || h === 'tsx') return 'ts';
  if (h === 'sh' || h === 'shell' || h === 'zsh') return 'bash';
  if (h === 'json') return 'json';
  if (h === 'yaml' || h === 'yml') return 'yaml';
  if (h === 'diff' || h === 'patch') return 'diff';
  return 'text' as never;
}

// Diff format: lines starting with +/-, or unified @@ ...@@
function isDiffLanguage(lang: string | null | undefined) {
  return lang === 'diff' || lang === 'patch';
}

export function highlight(code: string, hint: string | null | undefined): TokenLine[] {
  const lines = code.split('\n');
  if (isDiffLanguage(hint)) {
    return lines.map(line => {
      if (line.startsWith('+') && !line.startsWith('+++')) {
        return { tokens: [{ kind: 'diffAdd', value: line }] };
      }
      if (line.startsWith('-') && !line.startsWith('---')) {
        return { tokens: [{ kind: 'diffDel', value: line }] };
      }
      if (line.startsWith('@@')) {
        return { tokens: [{ kind: 'comment', value: line }] };
      }
      return { tokens: [{ kind: 'text', value: line }] };
    });
  }
  const lang = langFor(hint);
  if (lang === ('text' as never)) {
    return lines.map(line => ({ tokens: [{ kind: 'text', value: line }] }));
  }
  const keywords = KEYWORDS[lang] ?? [];
  const types = TYPES[lang] ?? [];
  return lines.map(line => tokenizeLine(line, keywords, types, lang));
}

function tokenizeLine(line: string, keywords: string[], types: string[], lang: string): TokenLine {
  const out: { kind: Token['kind']; value: string }[] = [];
  let i = 0;
  let buf = '';
  const flush = () => {
    if (buf) {
      out.push({ kind: 'text', value: buf });
      buf = '';
    }
  };

  while (i < line.length) {
    const ch = line[i];
    // Comments
    if ((lang === 'python' && ch === '#') || ((lang === 'js' || lang === 'ts' || lang === 'bash') && ch === '/' && line[i + 1] === '/')) {
      flush();
      out.push({ kind: 'comment', value: line.slice(i) });
      i = line.length;
      continue;
    }
    // String
    if (ch === '"' || ch === "'" || (lang !== 'bash' && ch === '`')) {
      const quote = ch;
      flush();
      let j = i + 1;
      while (j < line.length && line[j] !== quote) {
        if (line[j] === '\\') j++;
        j++;
      }
      out.push({ kind: 'string', value: line.slice(i, Math.min(j + 1, line.length)) });
      i = j + 1;
      continue;
    }
    // Number
    if (/\d/.test(ch) && (i === 0 || /[^a-zA-Z_]/.test(line[i - 1]))) {
      let j = i;
      while (j < line.length && /[\d._]/.test(line[j])) j++;
      flush();
      out.push({ kind: 'number', value: line.slice(i, j) });
      i = j;
      continue;
    }
    // Word (keyword/type/identifier/function call)
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < line.length && /[a-zA-Z0-9_]/.test(line[j])) j++;
      const word = line.slice(i, j);
      flush();
      if (keywords.includes(word)) out.push({ kind: 'keyword', value: word });
      else if (types.includes(word)) out.push({ kind: 'type', value: word });
      else if (line[j] === '(') out.push({ kind: 'function', value: word });
      else out.push({ kind: 'text', value: word });
      i = j;
      continue;
    }
    // Punctuation
    if (/[{}\[\]().,;:]/.test(ch)) {
      flush();
      out.push({ kind: 'punc', value: ch });
      i++;
      continue;
    }
    // Operators
    if (/[+\-*/%=<>!&|^~]/.test(ch)) {
      flush();
      out.push({ kind: 'op', value: ch });
      i++;
      continue;
    }
    buf += ch;
    i++;
  }
  flush();
  return { tokens: out };
}
