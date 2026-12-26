import { lexer, type MarkedToken, type Token } from 'marked';
import { headingId } from '../../components/ui/headingId.ts';

function visibleText(tokens: Token[]): string {
  return tokens.map(entry => {
    const token = entry as MarkedToken;
    switch (token.type) {
      case 'html': case 'space': case 'def': return '';
      case 'br': return ' ';
      case 'table': return [token.header, ...token.rows].flatMap(row =>
        row.map(cell => visibleText(cell.tokens))).join(' ');
      case 'list': return token.items.map(item => visibleText(item.tokens)).join(' ');
      default: return 'tokens' in token && token.tokens ? visibleText(token.tokens) : 'text' in token ? token.text : '';
    }
  }).join('');
}

/** Use the same tokens for rendering and search. Keep long lists addressable by item. */
export function guideIndex(body: string) {
  const anchors = new Map<string, number>();
  const tokens: Token[] = [];
  for (const entry of lexer(body, { gfm: true })) {
    const token = entry as MarkedToken;
    if (token.type === 'list') {
      token.items.forEach((item, i) => tokens.push({ ...token, items: [item],
        start: token.ordered ? Number(token.start) + i : false }));
    } else if (token.type !== 'space') tokens.push(token);
  }
  let title = '';
  const entries = tokens.map((token, index) => {
    const text = visibleText([token]).replace(/\s+/g, ' ').trim();
    if (token.type === 'heading') {
      title = text;
      anchors.set(headingId(token.text), index);
    }
    // The guide is static while open. Normalize it once instead of once per keystroke.
    return { index, title, text, folded: text.toLowerCase() };
  });
  return { tokens, anchors, entries };
}

export function searchGuide(entries: ReturnType<typeof guideIndex>['entries'], query: string) {
  const phrase = query.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!phrase) return [];
  return entries.flatMap(({ index, title, text, folded }) => {
    const start = folded.indexOf(phrase);
    if (start < 0) return [];
    const end = start + phrase.length;
    const left = text.slice(0, start);
    const right = text.slice(end);
    const before = left.length > 36 ? '…' + left.slice(-36).replace(/^\S*\s+/, '') : left;
    const after = right.length > 80 ? right.slice(0, 80).replace(/\s+\S*$/, '') + '…' : right;
    return [{ index, title, before, match: text.slice(start, end), after }];
  });
}
