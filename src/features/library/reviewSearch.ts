type FileRow = { name: string; ext: string; path: string };

// Review rows are immutable. A replaced or discarded row releases its search text.
export function reviewFilter(query: string, cache?: WeakMap<FileRow, string>) {
  const terms = query.trim().toLowerCase().replace(/_/g, ' ').split(/\s+/).filter(Boolean);
  if (!terms.length) return;
  return (file: FileRow) => {
    let text = cache?.get(file);
    if (text === undefined) {
      const { name, ext, path } = file;
      let location = path;
      try { location = decodeURIComponent(path); } catch { /* Keep literal provider paths. */ }
      text = (name + ' ' + ext + ' ' + location).replace(/_/g, ' ').toLowerCase();
      cache?.set(file, text);
    }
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
