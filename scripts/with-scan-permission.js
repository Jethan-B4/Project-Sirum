const { withAndroidManifest } = require('expo/config-plugins');

// The gallery grants access to the selected image. Only the legacy device
// scanner needs READ_EXTERNAL_STORAGE, even when the picker declares API 32.
module.exports = config => withAndroidManifest(config, mod => {
  const { manifest } = mod.modResults;
  manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
  const permissions = manifest['uses-permission'] ??= [];
  const name = 'android.permission.READ_EXTERNAL_STORAGE';
  const entry = permissions.find(item => item.$['android:name'] === name);
  const attrs = { 'android:name': name, 'android:maxSdkVersion': '28', 'tools:replace': 'android:maxSdkVersion' };
  if (entry) Object.assign(entry.$, attrs);
  else permissions.push({ $: attrs });
  return mod;
});
