import { XMLBuilder, XMLParser } from 'fast-xml-parser';
import { assertNoXmlDoctype } from './archiveSafety.ts';

// Preserve metadata order, namespace prefixes, whitespace and IDs used by the spine and navigation.
type Node = { [key: string]: Node[] | Record<string, string> };
function tag(node: Node) { return Object.keys(node).find(key => !key.startsWith(':')) ?? ''; }
function children(node: Node) { return node[tag(node)] as Node[]; }
function named(node: Node, name: string) { return tag(node).split(':').pop() === name; }
function attrs(node: Node) { return (node[':@'] ??= {}) as Record<string, string>; }

export function coverPackage(xml: string, unique: string, png = false) {
  assertNoXmlDoctype(xml);
  const options = { preserveOrder: true, ignoreAttributes: false, trimValues: false, parseTagValue: false,
    processEntities: true, commentPropName: '#comment', cdataPropName: '#cdata' };
  const tree: Node[] = new XMLParser(options).parse(xml);
  const pkg = tree.find(node => named(node, 'package'));
  const manifest = pkg && children(pkg).find(node => named(node, 'manifest'));
  const metadata = pkg && children(pkg).find(node => named(node, 'metadata'));
  if (!pkg || !manifest || !metadata) throw new Error('The EPUB has no editable package metadata.');
  const items = children(manifest).filter(node => named(node, 'item'));
  const metas = children(metadata).filter(node => named(node, 'meta') && attrs(node)['@_name'] === 'cover');
  const marker = items.find(node => attrs(node)['@_properties']?.split(/\s+/).includes('cover-image'));
  const previous = marker ?? items.find(node => metas.some(meta => attrs(meta)['@_content'] === attrs(node)['@_id']))
    ?? items.find(node => ['cover', 'cover-image'].includes(attrs(node)['@_id']) && attrs(node)['@_media-type']?.startsWith('image/'));
  const mime = previous && attrs(previous)['@_media-type'];
  // Reuse the actual asset so existing XHTML, SVG and guide links show the edited cover.
  const standard = marker || metas.some(meta => attrs(meta)['@_content'] === (previous && attrs(previous)['@_id']));
  if (previous && (mime === 'image/jpeg' || mime === 'image/png')) {
    if (!standard) {
      const prefix = tag(metadata).replace(/metadata$/, '');
      children(metadata).push({ [prefix + 'meta']: [], ':@': { '@_name': 'cover', '@_content': attrs(previous)['@_id'] } });
      if (parseFloat(attrs(pkg)['@_version']) >= 3) attrs(previous)['@_properties'] = ((attrs(previous)['@_properties'] ?? '') + ' cover-image').trim();
      xml = new XMLBuilder(options).build(tree);
    }
    return { xml, href: attrs(previous)['@_href'], png: mime === 'image/png' };
  }
  const prefix = tag(manifest).replace(/manifest$/, '');
  const id = 'sirum-cover-' + unique;
  const href = id + (png ? '.png' : '.jpg');
  for (const item of items) {
    const a = attrs(item);
    if (a['@_properties']) a['@_properties'] = a['@_properties'].split(/\s+/).filter(p => p !== 'cover-image').join(' ');
  }
  const modern = parseFloat(attrs(pkg)['@_version']) >= 3;
  children(manifest).push({ [prefix + 'item']: [], ':@': { '@_id': id, '@_href': href, '@_media-type': png ? 'image/png' : 'image/jpeg',
    ...(modern && { '@_properties': 'cover-image' }) } });
  if (metas.length) for (const meta of metas) attrs(meta)['@_content'] = id;
  else children(metadata).push({ [prefix + 'meta']: [], ':@': { '@_name': 'cover', '@_content': id } });
  return { xml: new XMLBuilder(options).build(tree) as string, href, png };
}

function escapeXml(value: string) {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function textBookEntries(title: string, body: string, id: string, png = false) {
  const name = escapeXml(title);
  const xhtml = (content: string) => '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>' +
    name + '</title></head><body>' + content + '</body></html>';
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  return {
    'META-INF/container.xml': `<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
      <rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles>
    </container>`,
    'book.opf': `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
      <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
        <dc:identifier id="id">urn:uuid:${id}</dc:identifier>
        <dc:title>${name}</dc:title><dc:language>und</dc:language>
        <meta property="dcterms:modified">${modified}</meta>
      </metadata>
      <manifest>
        <item id="cover" href="cover.${png ? 'png' : 'jpg'}" properties="cover-image" media-type="${png ? 'image/png' : 'image/jpeg'}"/>
        <item id="text" href="text.xhtml" media-type="application/xhtml+xml"/>
        <item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>
      </manifest>
      <spine><itemref idref="text"/></spine>
    </package>`,
    'nav.xhtml': xhtml('<nav epub:type="toc"><ol><li><a href="text.xhtml">' + name + '</a></li></ol></nav>'),
    'text.xhtml': xhtml('<div style="white-space:pre-wrap">' + escapeXml(body).replace(/\r\n?|\n/g, '<br/>') + '</div>'),
  };
}
