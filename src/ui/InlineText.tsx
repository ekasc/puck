import { useState } from 'react';
import { Pressable, ScrollView, Text, View, useColorScheme } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { highlight, type TokenLine } from '@/lib/highlight';
import { parseMarkdown, type Block, type Inline } from '@/lib/markdown';
import { puckColors, puckColorsDark } from '@/styles/tokens';

function useTokenColors() {
  const scheme = useColorScheme();
  const p = scheme === 'dark' ? puckColorsDark : puckColors;
  return {
    keyword: p.accent,
    string: p.success,
    comment: p.foregroundMuted,
    number: p.warning,
    type: p.info,
    function: p.accent,
    diffAdd: p.success,
    diffDel: p.danger,
    text: p.foreground,
    punc: p.foreground,
    op: p.foreground,
  } as Record<string, string>;
}

function usePuck() {
  const scheme = useColorScheme();
  return scheme === 'dark' ? puckColorsDark : puckColors;
}

function renderInline(nodes: Inline[], keyPrefix = ''): React.ReactNode {
  return nodes.map((node, idx) => {
    const k = `${keyPrefix}-${idx}`;
    if (node.kind === 'text') return <Text key={k}>{node.value}</Text>;
    if (node.kind === 'bold') return <Text key={k} className="font-bold">{renderInline(node.value, k)}</Text>;
    if (node.kind === 'italic') return <Text key={k} className="italic">{renderInline(node.value, k)}</Text>;
    if (node.kind === 'code') return <Text key={k} className="rounded bg-surfaceMuted px-xs font-mono text-caption">{node.value}</Text>;
    if (node.kind === 'link') {
      return (
        <Text key={k} className="text-accent underline">
          {renderInline(node.text, k)}
        </Text>
      );
    }
    return null;
  });
}

function CodeBlock({ lang, value }: { lang: string | null; value: string }) {
  const [expanded, setExpanded] = useState(value.split('\n').length <= 18);
  const [copied, setCopied] = useState(false);
  const p = usePuck();
  const tokenColors = useTokenColors();
  const lines = highlight(value, lang);
  const bg = {
    diffAdd: p.success + '1A',
    diffDel: p.danger + '1A',
  } as Record<string, string>;
  return (
    <View className="my-sm overflow-hidden rounded-lg border border-border bg-surfaceMuted">
      <View className="flex-row items-center justify-between border-b border-border bg-surface px-sm py-xs">
        <Text className="font-mono text-caption" style={{ color: p.foregroundMuted }}>{lang ?? 'text'}</Text>
        <View className="flex-row gap-sm">
          {value.length > 240 ? (
            <Pressable onPress={() => setExpanded(e => !e)} className="px-sm py-xs">
              <Text className="text-caption font-semibold" style={{ color: p.accent }}>
                {expanded ? 'Collapse' : 'Expand'}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => {
              if (typeof navigator !== 'undefined' && navigator.clipboard) {
                navigator.clipboard.writeText(value).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                });
              }
            }}
            className="px-sm py-xs">
            <Text className="text-caption font-semibold" style={{ color: p.accent }}>
              {copied ? 'Copied' : 'Copy'}
            </Text>
          </Pressable>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="p-sm" style={!expanded ? { maxHeight: 16 * 18 } : undefined}>
          {lines.map((line, idx) => (
            <View key={idx} className="flex-row" style={{ backgroundColor: bg[line.tokens[0]?.kind] ?? 'transparent' }}>
              <Text
                className="mr-sm select-none font-mono text-caption"
                style={{ color: p.foregroundMuted, minWidth: 28, textAlign: 'right' }}>
                {idx + 1}
              </Text>
              <Text className="font-mono text-caption">
                {line.tokens.map((tok, tIdx) => (
                  <Text key={tIdx} style={{ color: tokenColors[tok.kind] ?? p.foreground }}>{tok.value}</Text>
                ))}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function renderBlock(block: Block, idx: number) {
  if (block.kind === 'blank') return <View key={idx} style={{ height: 8 }} />;
  if (block.kind === 'rule') return <View key={idx} className="my-sm h-px w-full bg-border" />;
  if (block.kind === 'paragraph') {
    return <ThemedText key={idx} type="small" style={{ lineHeight: 20 }}>{renderInline(block.inlines, `p${idx}`)}</ThemedText>;
  }
  if (block.kind === 'heading') {
    const size =
      block.level === 1 ? 'text-title' : block.level === 2 ? 'text-heading' : 'text-body';
    const cls = `${size} font-bold tracking-tight text-foreground mt-md`;
    return <ThemedText key={idx} className={cls}>{renderInline(block.inlines, `h${idx}`)}</ThemedText>;
  }
  if (block.kind === 'list') {
    return (
      <View key={idx} className="my-xs gap-xs">
        {block.items.map((item, i) => (
          <View key={i} className="flex-row gap-sm">
            <ThemedText type="small" themeColor="textSecondary">
              {block.ordered ? `${i + 1}.` : '•'}
            </ThemedText>
            <ThemedText type="small" style={{ lineHeight: 20, flex: 1 }}>{renderInline(item, `li${idx}-${i}`)}</ThemedText>
          </View>
        ))}
      </View>
    );
  }
  if (block.kind === 'quote') {
    return (
      <View key={idx} className="my-xs border-l-2 border-accent pl-md">
        {block.blocks.map((b, i) => renderBlock(b, i))}
      </View>
    );
  }
  if (block.kind === 'code') {
    return <CodeBlock key={idx} lang={block.lang} value={block.value} />;
  }
  return null;
}

export function MarkdownText({ source }: { source: string }) {
  const blocks = parseMarkdown(source);
  return (
    <View className="gap-xs">
      {blocks.map((block, idx) => renderBlock(block, idx))}
    </View>
  );
}
