import { requireOptionalNativeModule } from 'expo';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking, Platform } from 'react-native';

type Handler = { kind: 'process' | 'reddit' | 'gemini'; label: string; actionLabel?: string; providerLabel?: string; packageName: string; className: string };
export type SelectionApp = Handler | { kind: 'lookup' | 'redditLink' | 'dictcc' | 'dictccplus'; label: string };
export type SelectionAction = 'copy' | 'share' | 'search' | SelectionApp;

const integrations = requireOptionalNativeModule<{
  listHandlers(): Promise<Handler[]>;
  searchGoogle(query: string): Promise<void>;
  hasDefinition(term: string): Promise<boolean>;
  define(term: string): Promise<void>;
}>('SirumTextActions');

export async function selectionApps(text: string): Promise<SelectionApp[]> {
  if (Platform.OS === 'android' && integrations) return integrations.listHandlers();
  const items: SelectionApp[] = [];
  if (Platform.OS === 'ios' && await integrations?.hasDefinition(text).catch(() => false)) {
    items.push({ kind: 'lookup', label: 'Dictionary' });
  }
  if (Platform.OS === 'ios') {
    const dictionaries = ['dictcc', 'dictccplus'] as const;
    const available = await Promise.all(dictionaries.map(scheme => Linking.canOpenURL(scheme + '://').catch(() => false)));
    dictionaries.forEach((kind, index) => {
      if (available[index]) items.push({ kind, label: kind === 'dictcc' ? 'dict.cc' : 'dict.cc Plus' });
    });
  }
  if (Platform.OS !== 'web' && await Linking.canOpenURL('reddit://').catch(() => false)) {
    items.push({ kind: 'redditLink', label: 'Reddit search' });
  }
  return items;
}

export async function searchSelection(text: string) {
  const query = encodeURIComponent(text);
  try {
    if (Platform.OS === 'android') {
      if (integrations) await integrations.searchGoogle(text);
      else await IntentLauncher.startActivityAsync('android.intent.action.WEB_SEARCH', {
        packageName: 'com.google.android.googlequicksearchbox', className: 'com.google.android.search.core.google.GoogleSearch',
        extra: { query: text },
      });
      return;
    }
    if (Platform.OS === 'ios') {
      await Linking.openURL('googleapp://search?q=' + query);
      return;
    }
  } catch { /* Google Search is unavailable. Open the same query in the browser. */ }
  await Linking.openURL('https://www.google.com/search?q=' + query);
}

export async function openSelectionApp(app: SelectionApp, text: string) {
  const query = encodeURIComponent(text);
  if (app.kind === 'lookup') return integrations?.define(text);
  if (app.kind === 'dictcc' || app.kind === 'dictccplus') return Linking.openURL(app.kind + '://?word=' + query + '&newsearch=1');
  if (app.kind === 'redditLink') return Linking.openURL('reddit://www.reddit.com/search/?q=' + query);
  if ('className' in app) {
    const target = { className: app.className, packageName: app.packageName };
    if (app.kind === 'reddit') {
      return IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        ...target, data: 'https://www.reddit.com/search/?q=' + query,
      });
    }
    if (app.kind === 'gemini') {
      return IntentLauncher.startActivityAsync('android.intent.action.SEND', {
        ...target, type: 'text/plain', extra: { 'android.intent.extra.TEXT': text },
      });
    }
    return IntentLauncher.startActivityAsync('android.intent.action.PROCESS_TEXT', {
      ...target, type: 'text/plain', extra: { 'android.intent.extra.PROCESS_TEXT': text, 'android.intent.extra.PROCESS_TEXT_READONLY': true },
    });
  }
}
