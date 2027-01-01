import { useWindowDimensions } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { settings } from '@/db/repositories';
import {
  parseSetting,
  resolveLibraryProgress,
  settingsSnapshot,
  SettingKeys,
  type SettingKey,
  type SettingValues,
} from '@/lib/settingsKeys';
import { createDateFormatter } from './dateFormatter';
import { logger } from '@/lib/logger';

interface SettingsContextValue {
  /** False until the initial load from SQLite completes. */
  ready: boolean;
  /** True when the user has actually stored a value for this key (drives ask-once prompts). */
  has(key: string): boolean;
  /** Resolved value: stored choice, or the in-memory default when unset. */
  get<K extends SettingKey>(key: K): SettingValues[K];
  /** Persist a typed setting value. */
  set<K extends SettingKey>(key: K, value: SettingValues[K]): Promise<void>;
  reload(): Promise<void>;
  setMany(values: Partial<SettingValues>): Promise<void>;
  /** Read + parse a JSON value for an arbitrary key (e.g. `reader.book.<id>`). */
  getJson<T>(key: string): T | undefined;
  /** Persist a JSON-serializable value for an arbitrary key. */
  setJson(key: string, value: unknown): Promise<void>;
  /** Delete a stored key entirely (e.g. resetting a per-book override). */
  remove(key: string): Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

// Controls and visible book rows are numerous. Keep their subscriptions stable as the
// reader saves per-book overrides or the Library changes filters, order or active tab.
function useDisplayValues(values: SettingValues) {
  const language = values[SettingKeys.language];
  const buttonSize = values[SettingKeys.buttonSize];
  const coverFit = values[SettingKeys.deviceCoverFit];
  const showFormat = values[SettingKeys.deviceShowFormatBadge];
  const listLength = values[SettingKeys.listLength];
  const date = values[SettingKeys.dateFormat];
  const time = values[SettingKeys.timeFormat];
  const formatDate = useMemo(() => createDateFormatter(language, date, time), [language, date, time]);
  return useMemo(() => ({ language, buttonSize, coverFit, showFormat, listLength, formatDate }),
    [language, buttonSize, coverFit, showFormat, listLength, formatDate]);
}
const DisplayContext = createContext<ReturnType<typeof useDisplayValues> | null>(null);

export function useDisplaySettings() {
  const settings = useContext(DisplayContext);
  if (!settings) throw new Error('useDisplaySettings must be used inside <SettingsProvider>');
  return settings;
}

export function useScrollIndicator(area: 'main' | 'reader') {
  const mode = useSettings().get(SettingKeys.deviceScrollbars);
  return mode === 'both' || mode === area;
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const wide = useWindowDimensions().width >= 700;
  const [{ raw, values }, setSnapshot] = useState(() => settingsSnapshot({}));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    settings
      .listAll()
      .then(async (rows) => {
        if (cancelled) return;
        const map: Record<string, string> = {};
        for (const row of rows) map[row.key] = row.value;
        if (map[SettingKeys.libraryOrderMode] === JSON.stringify('manual')) {
          const legacy = parseSetting(SettingKeys.libraryManualIds, map[SettingKeys.libraryManualIds]) ?? [];
          const migrated = {
            [SettingKeys.libraryOrderMode]: JSON.stringify('recent'),
            [SettingKeys.libraryPlacements]: JSON.stringify(legacy.map((id, slot) => ({ id, slot }))),
          };
          Object.assign(map, migrated);
          try { await settings.setRawValues(migrated); }
          catch (err) { logger.error('Could not persist library order migration', err); }
          if (cancelled) return;
        }
        setSnapshot(prev => settingsSnapshot(map, prev));
        setReady(true);
      })
      .catch((err) => {
        logger.error('Failed to load settings', err);
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(async (key: string, serialized: string) => {
    await settings.setRaw(key, serialized);
    setSnapshot(prev => prev.raw[key] === serialized ? prev :
      settingsSnapshot({ ...prev.raw, [key]: serialized }, prev));
  }, []);

  const resolved = useMemo(() => {
    const out = { ...values };
    // Existing installations can have one explicit choice for both cover badges.
    for (const key of [SettingKeys.deviceShowFormatBadge, SettingKeys.deviceShowProgressBadge] as const) {
      if (raw[key] === undefined) out[key] = out[SettingKeys.deviceShowBadges];
    }
    out[SettingKeys.deviceLibraryProgress] = resolveLibraryProgress(
      parseSetting(SettingKeys.deviceLibraryProgress, raw[SettingKeys.deviceLibraryProgress]),
      out[SettingKeys.deviceShowProgressBadge]
    );
    if (out[SettingKeys.deviceNavMode] === 'auto') out[SettingKeys.deviceNavMode] = wide ? 'side' : 'bottom';
    return out;
  }, [raw, values, wide]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      ready,
      reload: async () => {
        const rows = await settings.listAll();
        const next = Object.fromEntries(rows.map(row => [row.key, row.value]));
        setSnapshot(prev => settingsSnapshot(next, prev));
      },
      has: (key) => raw[key] !== undefined,
      get: <K extends SettingKey>(key: K): SettingValues[K] => resolved[key] as SettingValues[K],
      set: async <K extends SettingKey>(key: K, v: SettingValues[K]) => {
        await persist(key, JSON.stringify(v));
      },
      setMany: async (values) => {
        const serialized = Object.fromEntries(Object.entries(values).map(([key, val]) => [key, JSON.stringify(val)]));
        await settings.setRawValues(serialized);
        setSnapshot(prev => settingsSnapshot({ ...prev.raw, ...serialized }, prev));
      },
      getJson: <T,>(key: string): T | undefined => {
        const s = raw[key];
        if (s === undefined) return undefined;
        try {
          return JSON.parse(s) as T;
        } catch {
          return undefined;
        }
      },
      setJson: async (key, v) => {
        await persist(key, JSON.stringify(v));
      },
      remove: async (key) => {
        await settings.remove(key);
        setSnapshot(prev => {
          if (prev.raw[key] === undefined) return prev;
          const next = { ...prev.raw };
          delete next[key];
          return settingsSnapshot(next, prev);
        });
      },
    }),
    [raw, ready, persist, resolved]
  );

  const display = useDisplayValues(resolved);
  return <SettingsContext.Provider value={value}>
    <DisplayContext.Provider value={display}>{children}</DisplayContext.Provider>
  </SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}

/** Convenience: resolve a setting with its default, re-rendering on change. */
export function useSetting<K extends SettingKey>(key: K): SettingValues[K] {
  return useSettings().get(key);
}
