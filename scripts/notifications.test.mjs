import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const notices = [];
let requested = 0;
const values = new Map();
export const Platform = { OS: 'android', Version: 35 };
export const PermissionsAndroid = {
  PERMISSIONS: { POST_NOTIFICATIONS: 'post' },
  async check() { return false; },
  async request() { requested++; return 'denied'; },
};
export default {
  async getItem(k) { return values.get(k); },
  async setItem(k,v) { values.set(k,v); },
};
export function requireOptionalNativeModule() {
  return { async activityNotice(...args) { notices.push(args); } };
}
const mocks = ['@react-native-async-storage/async-storage', 'react-native', 'expo'];

test('notification denial is remembered and progress updates are coalesced independently of completion', async () => {
  const hook = registerHooks({resolve(name, context, next) {
    return mocks.includes(name) ? {url:import.meta.url, shortCircuit:true} : next(name,context);
  }});
  try {
    const { requestNotices, notify } = await import('../src/lib/notifications.ts');
    await Promise.all([requestNotices(), requestNotices()]);
    await requestNotices();
    assert.equal(requested, 1);
    notify('import','Importing', '0 of 10', 0);
    notify('import','Importing', '1 of 10', 10);
    notify('update','Downloading', '1%', 1);
    notify('import','Finished','10 added');
    assert.deepEqual(notices.map(([kind,,,progress]) => [kind,progress]), [['import',0],['update',1],['import',null]]);
  } finally { hook.deregister(); }
});
