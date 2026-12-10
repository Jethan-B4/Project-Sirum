import { lexer, type Tokens, type Token, type MarkedToken } from 'marked';
import { useMemo, type ReactNode } from 'react';
import { Linking, Text, View } from 'react-native';

function inline(tokens: Token[], base: string): ReactNode {
  return tokens.map((entry, i) => {
    const token = entry as MarkedToken;
    switch (token.type) {
      case 'strong': return <Text key={i} style={{ fontWeight: 'bold' }}>{inline(token.tokens, base)}</Text>;
      case 'em': return <Text key={i} style={{ fontStyle: 'italic' }}>{inline(token.tokens, base)}</Text>;
      case 'del': return <Text key={i} style={{ textDecorationLine: 'line-through' }}>{inline(token.tokens, base)}</Text>;
      case 'codespan': return <Text key={i} className="bg-surface-2" style={{ fontFamily: 'monospace' }}>{token.text}</Text>;
      case 'link': {
        let url: URL | undefined;
        try { url = new URL(token.href, base); } catch {}
        const href = url?.protocol === 'https:' || url?.protocol === 'http:' ? url.href : undefined;
        return <Text key={i} accessibilityRole={href ? 'link' : undefined} className={href ? 'text-accent underline' : undefined}
          onPress={href ? () => { void Linking.openURL(href).catch(() => {}); } : undefined}>{inline(token.tokens, base)}</Text>;
      }
      case 'br': return '\n';
      case 'checkbox': return token.checked ? '☑ ' : '☐ ';
      case 'html': return /^<br\s*\/?\s*>$/i.test(token.raw) ? '\n' : null;
      default: return 'tokens' in token && token.tokens ? inline(token.tokens, base) : 'text' in token ? token.text : token.raw;
    }
  });
}

function blocks(tokens: Token[], base: string): ReactNode {
  return tokens.map((entry, i) => {
    const token = entry as MarkedToken;
    switch (token.type) {
      case 'space': case 'def': case 'html': return null;
      case 'heading': return <Text key={i} selectable accessibilityRole="header" className="font-ui text-tx font-bold mt-3"
        style={{ fontSize: token.depth === 1 ? 22 : token.depth === 2 ? 19 : 16 }}>{inline(token.tokens, base)}</Text>;
      case 'hr': return <View key={i} className="border-t border-line my-2" />;
      case 'code': return <Text key={i} selectable className="bg-surface-2 text-tx rounded-lg p-2" style={{ fontFamily: 'monospace' }}>{token.text}</Text>;
      case 'blockquote': return <View key={i} className="border-l-2 border-line pl-3 gap-2">{blocks(token.tokens, base)}</View>;
      case 'list': return <View key={i} className="gap-2">{token.items.map((item: Tokens.ListItem, n: number) =>
        <View key={n} className="flex-row items-start gap-2">
          <Text className="font-ui text-mu leading-6">{token.ordered ? (Number(token.start) + n) + '.' : '•'}</Text>
          <View className="flex-1 gap-1">{blocks(item.tokens, base)}</View>
        </View>)}</View>;
      case 'table': return <View key={i} className="border border-line">{[token.header, ...token.rows].map((row, r) =>
        <View key={r} className="flex-row border-b border-line">{row.map((cell: { tokens: Token[] }, c: number) =>
          <Text key={c} selectable className="flex-1 p-1 text-tx" style={{ fontWeight: r === 0 ? 'bold' : 'normal' }}>{inline(cell.tokens, base)}</Text>
        )}</View>)}</View>;
      default: return <Text key={i} selectable className="font-ui text-tx leading-6">{inline(('tokens' in token && token.tokens) || [token], base)}</Text>;
    }
  });
}

export function ReleaseNotes({ body, version }: { body: string; version: string }) {
  const tokens = useMemo(() => lexer(body), [body]);
  const base = 'https://github.com/Jethan-B4/Project-Sirum/blob/v' + version + '/docs/';
  return <View className="gap-3 py-2">{blocks(tokens, base)}</View>;
}
