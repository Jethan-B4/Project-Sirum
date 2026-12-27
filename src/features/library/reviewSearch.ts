type FileRow = { name: string; ext: string; path: string };

export function reviewFilter(query: string) {
  const terms = query.trim().toLowerCase().replace(/_/g, ' ').split(/\s+/).filter(Boolean);
  if (!terms.length) return;
  return ({ name, ext, path }: FileRow) => {
    let location = path;
    try { location = decodeURIComponent(path); } catch { /* Keep literal provider paths. */ }
    const text = (name + ' ' + ext + ' ' + location).replace(/_/g, ' ').toLowerCase();
    return terms.every(term => text.includes(term));
  };
}

export function selectMatches<T extends FileRow & { selected: boolean }>(
  files: T[], accepts: ReturnType<typeof reviewFilter>, action: 'all' | 'invert' | 'none',
) {
  return files.map(file => {
    if (accepts && !accepts(file)) return file;
    const selected = action === 'all' || (action === 'invert' && !file.selected);
    return selected === file.selected ? file : { ...file, selected };
  });
}
