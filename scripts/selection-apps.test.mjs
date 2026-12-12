import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const native = {};
export const requireOptionalNativeModule = () => native;
export const Platform = { OS: 'android' };
export const Linking = { openURL: async () => {}, canOpenURL: async () => false };
export const startActivityAsync = (...args) => { launches.push(args); };
const launches = [];
const hooks = registerHooks({
  resolve(name, context, next) {
    if (['expo', 'expo-intent-launcher', 'react-native'].includes(name)) return { url: import.meta.url, shortCircuit: true };
    return next(name, context);
  },
});
let openSelectionApp, searchSelection, selectionApps;
test.before(async () => {
  try { ({ openSelectionApp, searchSelection, selectionApps } = await import('../src/features/reader/selectionApps.ts')); }
  finally { hooks.deregister(); }
});

test('Search prefers Google and keeps the exact query in the browser fallback', async t => {
  const term = 'ice & fire #2?';
  const browser = t.mock.method(Linking, 'openURL');
  native.searchGoogle = async query => assert.equal(query, term);
  await searchSelection(term);
  assert.equal(browser.mock.callCount(), 0);
  native.searchGoogle = async () => { throw new Error('No activity'); };
  await searchSelection(term);
  assert.equal(new URL(browser.mock.calls[0].arguments[0]).searchParams.get('q'), term);
});

test('More lists resolved handlers and sends text to the selected component', async () => {
  native.listHandlers = async () => [];
  assert.deepEqual(await selectionApps('word'), []);
  const handler = { kind: 'process', label: 'Dictionary', packageName: 'test.dictionary', className: 'test.dictionary.Define' };
  native.listHandlers = async () => [handler];
  assert.deepEqual(await selectionApps('word'), [handler]);
  await openSelectionApp(handler, 'two words');
  assert.deepEqual(launches.pop(), ['android.intent.action.PROCESS_TEXT', {
    packageName: handler.packageName, className: handler.className, type: 'text/plain',
    extra: { 'android.intent.extra.PROCESS_TEXT': 'two words', 'android.intent.extra.PROCESS_TEXT_READONLY': true },
  }]);
});

test('iOS lists only dictionaries that can handle the selection', async t => {
  Platform.OS = 'ios';
  t.after(() => { Platform.OS = 'android'; });
  native.hasDefinition = async () => false;
  t.mock.method(Linking, 'canOpenURL', async url => url === 'dictccplus://');
  const open = t.mock.method(Linking, 'openURL');
  const apps = await selectionApps('café & tea');
  assert.deepEqual(apps, [{ kind: 'dictccplus', label: 'dict.cc Plus' }]);
  await openSelectionApp(apps[0], 'café & tea');
  assert.equal(new URL(open.mock.calls[0].arguments[0]).searchParams.get('word'), 'café & tea');
});
