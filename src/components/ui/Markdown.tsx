import { lexer, type Tokens, type Token, type MarkedToken } from 'marked';
import { useMemo, type ReactNode } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';

type Navigation = {
  base?: string;
  onAnchor?(id: string): void;
};

function inline(tokens: Token[], nav: Navigation): ReactNode {
  return tokens.map((entry, i) => {
    const token = entry as MarkedToken;
    switch (token.type) {
      case 'strong': return <Text key={i} style={{ fontWeight: 'bold' }}>{inline(token.tokens, nav)}</Text>;
      case 'em': return <Text key={i} style={{ fontStyle: 'italic' }}>{inline(token.tokens, nav)}</Text>;
      case 'del': return <Text key={i} style={{ textDecorationLine: 'line-through' }}>{inline(token.tokens, nav)}</Text>;
      case 'codespan': return <Text key={i} className="bg-surface-2" style={{ fontFamily: 'monospace' }}>{token.text}</Text>;
      case 'link': {
        if (nav.onAnchor && token.href.startsWith('#')) {
          return <Text key={i} accessibilityRole="link" className="text-accent underline"
            onPress={() => nav.onAnchor?.(token.href.slice(1))}>{inline(token.tokens, nav)}</Text>;
        }
        let url: URL | undefined;
        try { url = new URL(token.href, nav.base); } catch {}
        const href = url?.protocol === 'https:' || url?.protocol === 'http:' ? url.href : undefined;
        return <Text key={i} accessibilityRole={href ? 'link' : undefined} className={href ? 'text-accent underline' : undefined}
          onPress={href ? () => { void Linking.openURL(href).catch(() => {}); } : undefined}>{inline(token.tokens, nav)}</Text>;
      }
      case 'br': return '\n';
      case 'checkbox': return token.checked ? '☑ ' : '☐ ';
      case 'html': return /^<br\s*\/?\s*>$/i.test(token.raw) ? '\n' : null;
      default: return 'tokens' in token && token.tokens ? inline(token.tokens, nav) : 'text' in token ? token.text : token.raw;
    }
  });
}

function blocks(tokens: Token[], nav: Navigation): ReactNode {
  return tokens.map((entry, i) => {
    const token = entry as MarkedToken;
    switch (token.type) {
      case 'space': case 'def': case 'html': return null;
      case 'heading': return <View key={i}
        className={token.depth <= 2 ? 'mt-3 pb-2 border-b border-line' : 'mt-2'}>
        <Text selectable accessibilityRole="header" className="font-ui text-tx font-bold"
          style={{ fontSize: token.depth === 1 ? 26 : token.depth === 2 ? 21 : 17 }}>{inline(token.tokens, nav)}</Text>
      </View>;
      case 'hr': return <View key={i} className="border-t border-line my-2" />;
      case 'code': return <ScrollView key={i} horizontal className="rounded-lg bg-surface-2"><Text selectable className="bg-surface-2 text-tx rounded-lg p-2" style={{ fontFamily: 'monospace' }}>{token.text}</Text></ScrollView>;
      case 'blockquote': return <View key={i} className="border-l-4 border-line pl-3 py-1 gap-2">{blocks(token.tokens, nav)}</View>;
      case 'list': return <View key={i} className="gap-2">{token.items.map((item: Tokens.ListItem, n: number) =>
        <View key={n} className="flex-row items-start gap-2">
          <Text className="font-ui text-mu leading-6">{token.ordered ? (Number(token.start) + n) + '.' : '•'}</Text>
          <View className="flex-1 gap-1">{blocks(item.tokens, nav)}</View>
        </View>)}</View>;
      case 'table': return <ScrollView key={i} horizontal><View className="border border-line">{[token.header, ...token.rows].map((row, r) =>
        <View key={r} className={`flex-row border-b border-line ${r % 2 === 0 ? 'bg-surface-2' : 'bg-surface'}`}>{row.map((cell: { tokens: Token[] }, c: number) =>
          <Text key={c} selectable className="w-36 px-3 py-2 text-tx" style={{ fontWeight: r === 0 ? 'bold' : 'normal' }}>{inline(cell.tokens, nav)}</Text>
        )}</View>)}</View></ScrollView>;
      default: return <Text key={i} selectable className="font-ui text-tx leading-6">{inline(('tokens' in token && token.tokens) || [token], nav)}</Text>;
    }
  });
}

export function MarkdownBlocks({ tokens, onBlock, ...nav }: Navigation & {
  tokens: Token[]; onBlock(index: number, y: number): void;
}) {
  return <View className="gap-3 py-2">{tokens.map((token, index) =>
    <View key={index} onLayout={e => onBlock(index, e.nativeEvent.layout.y)}>{blocks([token], nav)}</View>
  )}</View>;
}

export function Markdown({ body, ...nav }: Navigation & { body: string }) {
  const tokens = useMemo(() => lexer(body, { gfm: true }), [body]);
  return <View className="gap-3 py-2">{blocks(tokens, nav)}</View>;
}
