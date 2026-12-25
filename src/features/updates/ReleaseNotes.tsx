import { Markdown } from '@/components/ui/Markdown';

export function ReleaseNotes({ body, version }: { body: string; version: string }) {
  const base = 'https://github.com/Jethan-B4/Project-Sirum/blob/v' + version + '/docs/';
  return <Markdown body={body} base={base} />;
}
