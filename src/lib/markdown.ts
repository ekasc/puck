// Tiny CommonMark-flavored markdown tokenizer for chat messages.
// Returns an array of block tokens. Inline parsing keeps the
// surface area small: bold, italic, inline code, links, and
// simple text. We avoid pulling in a full markdown engine so
// the web bundle stays light and we don't fight the Hermes
// message stream shape (markdown + code blocks + tool output).
//
// Output: Block[] where Block = { kind: 'paragraph' | 'heading' | 'list' | 'code' | 'quote' | 'rule' | 'blank', ... }

export type Inline =
  | { kind: 'text'; value: string }
  | { kind: 'bold'; value: Inline[] }
  | { kind: 'italic'; value: Inline[] }
  | { kind: 'code'; value: string }
  | { kind: 'link'; text: Inline[]; href: string };

export type Block =
  | { kind: 'paragraph'; inlines: Inline[] }
  | { kind: 'heading'; level: 1 | 2 | 3 | 4; inlines: Inline[] }
  | { kind: 'list'; ordered: boolean; items: Inline[][] }
  | { kind: 'code'; lang: string | null; value: string }
  | { kind: 'quote'; blocks: Block[] }
  | { kind: 'rule' }
  | { kind: 'blank' };

const HEADING_RE = /^(#{1,4})\s+(.+)$/;
const UL_RE = /^[-*]\s+(.+)$/;
const OL_RE = /^\d+\.\s+(.+)$/;
const RULE_RE = /^---+\s*$/;
const FENCE_RE = /^```(\w*)\s*$/;

function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let i = 0;
  let buf = '';
  const flushText = () => {
    if (buf) {
      out.push({ kind: 'text', value: buf });
      buf = '';
    }
  };

  while (i < text.length) {
    const ch = text[i];
    // Bold ** or __
    if ((text[i] === '*' && text[i + 1] === '*') || (text[i] === '_' && text[i + 1] === '_')) {
      const marker = text[i] + text[i + 1];
      const end = text.indexOf(marker, i + 2);
      if (end > i + 2) {
        flushText();
        out.push({ kind: 'bold', value: parseInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    // Italic * or _
    if (text[i] === '*' || text[i] === '_') {
      const marker = text[i];
      const end = text.indexOf(marker, i + 1);
      if (end > i + 1) {
        flushText();
        out.push({ kind: 'italic', value: parseInline(text.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    // Inline code
    if (ch === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i + 1) {
        flushText();
        out.push({ kind: 'code', value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    // Link [text](href)
    if (ch === '[') {
      const close = text.indexOf(']', i + 1);
      if (close > i + 1 && text[close + 1] === '(') {
        const hrefEnd = text.indexOf(')', close + 2);
        if (hrefEnd > close + 2) {
          flushText();
          out.push({
            kind: 'link',
            text: parseInline(text.slice(i + 1, close)),
            href: text.slice(close + 2, hrefEnd),
          });
          i = hrefEnd + 1;
          continue;
        }
      }
    }
    buf += ch;
    i++;
  }
  flushText();
  return out;
}

export function parseMarkdown(input: string): Block[] {
  const lines = input.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === '') {
      blocks.push({ kind: 'blank' });
      i++;
      continue;
    }
    if (RULE_RE.test(line.trim())) {
      blocks.push({ kind: 'rule' });
      i++;
      continue;
    }
    const fence = line.match(FENCE_RE);
    if (fence) {
      const lang = fence[1] || null;
      const body: string[] = [];
      i++;
      while (i < lines.length && !FENCE_RE.test(lines[i])) {
        body.push(lines[i]);
        i++;
      }
      // skip closing fence if present
      if (i < lines.length) i++;
      blocks.push({ kind: 'code', lang, value: body.join('\n') });
      continue;
    }
    const heading = line.match(HEADING_RE);
    if (heading) {
      const level = heading[1].length as 1 | 2 | 3 | 4;
      blocks.push({ kind: 'heading', level, inlines: parseInline(heading[2]) });
      i++;
      continue;
    }
    if (UL_RE.test(line)) {
      const items: Inline[][] = [];
      while (i < lines.length && UL_RE.test(lines[i])) {
        items.push(parseInline(lines[i].replace(UL_RE, '$1')));
        i++;
      }
      blocks.push({ kind: 'list', ordered: false, items });
      continue;
    }
    if (OL_RE.test(line)) {
      const items: Inline[][] = [];
      while (i < lines.length && OL_RE.test(lines[i])) {
        items.push(parseInline(lines[i].replace(OL_RE, '$1')));
        i++;
      }
      blocks.push({ kind: 'list', ordered: true, items });
      continue;
    }
    if (line.startsWith('> ')) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].startsWith('> ')) {
        buf.push(lines[i].slice(2));
        i++;
      }
      blocks.push({ kind: 'quote', blocks: parseMarkdown(buf.join('\n')) });
      continue;
    }
    // Paragraph: accumulate non-blank, non-special lines
    const buf = [line];
    i++;
    while (i < lines.length && lines[i].trim() !== '' && !HEADING_RE.test(lines[i]) && !FENCE_RE.test(lines[i]) && !UL_RE.test(lines[i]) && !OL_RE.test(lines[i]) && !lines[i].startsWith('> ') && !RULE_RE.test(lines[i].trim())) {
      buf.push(lines[i]);
      i++;
    }
    blocks.push({ kind: 'paragraph', inlines: parseInline(buf.join(' ')) });
  }

  return blocks;
}
