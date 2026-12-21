# Building and packaging Sirum for Android

*Android v1.8.0 · version code 11 · Node 24 · Expo SDK 58*

[Release record](./android-releases.md#v180-signed-android-build) · [Release notes](./changelog-v1.8.0.md) · [Upgrade steps](#check-installation-and-distribute)

## During development

Use the npm lockfile. Run these checks from a fresh checkout before packaging.

~~~powershell
npm ci
npx expo lint
npx tsc --noEmit
node --test scripts/*.test.mjs
node scripts/verify-migrations.js
~~~

Start interactive development with **npx expo start**. Use a native build for the Android widget, shortcuts, device colors, storage reporting, image recovery, PDFs, foreground transfers and scheduled backups.

### Check the integrated features

| Area | Quick check |
| --- | --- |
| **Reader** | Search a large EPUB. Tap an early result, verify the passage and adjust a selection handle. Check a BOM-tagged UTF-16 TXT and a Markdown file with headings, lists, links and repeated matches. |
| **Library** | Move a book, reopen the library and refresh the order. Toggle **Show book shortcuts and widget titles**. Check titles on the widget and cover art on long-press shortcuts. Switch views while selecting. Swipe across empty and populated categories and check that the Library total stays independent of filters. |
| **Settings** | Search for “count”, open Book counts, change both controls and press Back. Page through Help with gestures and dots. Open the installed release notes in About. |
| **Storage** | Measure app, cache and data separately. Run **Reduce book storage**, test a mismatched original, link an exact match, then restart and check illustrations, bookmarks and highlights. Test both manual and folder imports. Include a batch with a TXT and two EPUBs and check the report for SQLite lock errors. |
| **Appearance** | Switch among eight palettes and nine languages, switch tabs and reopen History with Simplified enabled. Verify chapter and percentage, list cover bounds and translated controls. Check all three timings, reduced motion, search, system Back and the reader arrow. Leave a dark book and confirm the clock and status icons are legible in light Settings, then repeat with the colors reversed. |
| **Reading style** | Toggle Pure black with a dark theme and inspect the toolbar, popup, cards and sheets. Verify five complete swatches at full popup width. Swipe through all three groups, select Forest, reopen the editor, then check the active group, custom colors and reset. Compare the book with the defaults in Settings. Check a narrow screen and large text. |
| **Backups** | Export to a dedicated folder. Verify a single filename across manual and scheduled writes, folder changes, interrupted writes and deletion. Try two devices in one folder and check that v1.6.0 backups remain readable. Relaunch, restore against matching books and check a position, bookmark and note. On Android check registration for Daily and Weekly. |
| **Sync** | Follow the [provider, migration and two-device checklist](./cloud-sync.md). Keep provider secrets outside the app. |
| **Updates** | Open **About → Last release notes** offline. Check the download and installer handoff on a signed build after publication. Test notification denial, progress, verification failure and completion on Android 13 or later. |

Runtime images live in **assets/images/**. Find [original artwork](../assets/design) and [store graphics](../assets/store) separately. Check light and dark splash screens in a native build.

## Prepare the release checkout

1. Use the reviewed release source. For a local Windows build, use a short, space-free checkout such as `C:\sirum`. Review `git status --short`.
2. Set `JAVA_HOME` to the Android Studio JDK and `ANDROID_HOME` to the Android SDK. Install Android SDK Platform 37, Build Tools 37.0.0 and NDK 27.1.12297006 used by the project. Supply the deployment’s `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` before bundling.
3. For the authorized version, update `expo.version` and increment `expo.android.versionCode` in `app.json`. Match the version in `package.json` and the root entries of `package-lock.json`. Write the versioned release notes in `docs/changelog-v<version>.md` before running Expo. The app configuration bundles this Markdown into the release for offline use.
4. Use the project’s existing release signing identity. [Release signing](./android-releases.md#preserve-the-release-identity)

**Upgrade baseline** · In signed v1.7.0, import a TXT and an illustrated EPUB. Open both. Bookmark the TXT and record the reading percentage. Under **Settings → Backups** export and verify a folder backup. Record the installation, cache and book sizes separately.

**Check a cold launch of the optimized release.** Scheduled backups use WorkManager. Room creates `androidx.work.impl.WorkDatabase_Impl` through reflection during Android startup. Keep its public no-argument constructor through `expo-build-properties` in `app.json`. After prebuild, verify the generated rule in `android/app/proguard-rules.pro`. If the app fails before the splash screen, check AndroidRuntime in Logcat and the R8 reports under `android/app/build/outputs/mapping/release/`. Debug builds can miss this failure.

## Device-specific APKs

Keep the universal build for older updaters. For smaller installations, run a separate prebuild and build for each desired CPU with `SIRUM_ANDROID_ABI` set to `arm64-v8a`, `armeabi-v7a`, `x86_64` or `x86`. For example, set `$env:SIRUM_ANDROID_ABI = 'arm64-v8a'` before the Windows steps below. Keep it set throughout the build. Clear it with `Remove-Item Env:SIRUM_ANDROID_ABI` and rerun prebuild to restore the universal configuration. Confirm that a universal prebuild restores all four architectures and compressed libraries in the generated Gradle properties.

- Single-ABI builds set `reactNativeArchitectures` to one CPU and `expo.useLegacyPackaging=false`. Check the APK contains only that ABI and uncompressed, aligned native libraries. Keep resource shrinking, code minification and the Room rule enabled. The universal APK retains compressed libraries.
- The signing script reads the APK's native code list and uses `sirum-<version>-<abi>.apk` for a single ABI. Publish reviewed variants alongside `sirum-<version>.apk` when authorized. Each asset must have its own expected URL, byte size and SHA-256 digest. Older clients need the universal name.
- Verify an in-place update on each target CPU, including one from a universal build. Measure installed app, user data and cache separately in a signed optimized build. Debug APK sizes include development code.
- In a native build, import a multipage PDF, turn one page in each direction, zoom, bookmark, scrub and reopen. Check linked and private files. Start a batch import, press Home, inspect its foreground service and verify completion before returning. Check overlapping work, permission denial, failure and cleanup. Validate live sync separately with test accounts.

## Build a signed APK with EAS

The `production` profile in `eas.json` builds a signed APK using the version in `app.json`. Use the project’s production environment and public configuration. [Expo APK build guide](https://docs.expo.dev/build-reference/apk/) · [Expo version management](https://docs.expo.dev/build-reference/app-versions/)

~~~powershell
npx eas-cli@latest build --platform android --profile production
~~~

Save the signed artifact as `releases/android/sirum-1.8.0.apk`. Inspect it with Android Build Tools before the upgrade test.

~~~powershell
$apk = 'releases/android/sirum-1.8.0.apk'
$tools = Join-Path $env:ANDROID_HOME 'build-tools/37.0.0'
& (Join-Path $tools 'aapt2.exe') dump badging $apk | Select-Object -First 1
& (Join-Path $tools 'apksigner.bat') verify --verbose --print-certs $apk
& (Join-Path $tools 'zipalign.exe') -c -P 16 4 $apk
npm run check:package-size -- $apk
Get-FileHash $apk -Algorithm SHA256
~~~

Compare the package ID and signing certificate with the last original-package release. Confirm the version code increased. Record the exact size and SHA-256 in the [Android release record](./android-releases.md).

## Build and sign locally on Windows

Run these commands from the release checkout after the development checks pass.

~~~powershell
npx expo prebuild --platform android --no-install
$env:NODE_ENV = 'production'
.\android\gradlew.bat -p android -I (Resolve-Path scripts/windows-android-link.gradle).Path :app:assembleRelease --max-workers=1 --build-cache "-Dorg.gradle.jvmargs=-Xmx3072m -XX:MaxMetaspaceSize=1024m -XX:ActiveProcessorCount=3"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\sign-android-release.ps1 -Apk android/app/build/outputs/apk/release/app-release.apk
~~~

Prebuild generates the native Android project. On a machine with all dependencies cached, add `--offline` to the Gradle command. Review any tracked changes it proposes. The signing script checks the package ID, version name and code, bundled changelog, JavaScript bundle, required native libraries for each CPU, certificate, ZIP alignment and 100,000,000-byte limit. It rejects compressed libraries in single-CPU APKs. It writes the signed file under `releases/android/` and prints its SHA-256. Record the exact size and checksum in the Android release guide.

### Build more than one APK locally

For v1.8.0 we generated the universal project once and signed a separate copy of each output. When only the CPU and packaging change, you can reuse the universal prebuild and pass both generated settings to Gradle for each target. This saves time on native compilation. Use the same source, dependencies, version and public environment throughout. Run the following after saving the universal APK. Each build replaces Gradle’s previous output.

~~~powershell
foreach ($abi in @('arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86')) {
  $env:SIRUM_ANDROID_ABI = $abi
  .\android\gradlew.bat -p android -I (Resolve-Path scripts/windows-android-link.gradle).Path :app:assembleRelease --build-cache --max-workers=2 "-PreactNativeArchitectures=$abi" "-Pexpo.useLegacyPackaging=false" "-Dorg.gradle.jvmargs=-Xmx3072m -XX:MaxMetaspaceSize=1024m -XX:ActiveProcessorCount=3"
  if ($LASTEXITCODE) { throw "Build failed for $abi" }
  powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\sign-android-release.ps1 -Apk android/app/build/outputs/apk/release/app-release.apk
  if ($LASTEXITCODE) { throw "Signing failed for $abi" }
}
Remove-Item Env:SIRUM_ANDROID_ABI
~~~

Check the actual APK for a single matching ABI and `android:extractNativeLibs=false`. Compare the JavaScript bundle and native libraries with the corresponding entries in the signed universal APK.

## Check installation and distribute

1. **Test the signed upgrade.** Install `sirum-1.8.0.apk` over v1.7.0 with `adb -s <serial> install --no-streaming -r releases/android/sirum-1.8.0.apk`. Compare the app ID, first installation time and installed APK checksum. Confirm both books, the saved position, bookmark, backup folder and offline release notes.
   - In **Import and storage**, verify the count of older imports. Compare book storage before and after **Reduce book storage**. Reopen the illustrated chapter and check the TXT bookmark.
   - Test **Link existing books** against the originals. Restart and verify the books again. Use the [reader upgrade instructions](../guide/reader-guide.md#updating-on-android) when answering questions about uninstalling, backups and sync.
2. **After review**, commit the source, version metadata and documentation. Keep the APK as a local release artifact. The repository tracks the initial 1.0.0 APK and ignores subsequent APKs.
3. **When publication is authorized**, tag the reviewed source, attach the signed universal `sirum-1.8.0.apk` and reviewed device-specific APKs to the v1.8.0 GitHub Release, and use the versioned changelog as the description. Mark the release **Latest**. [Publication command](./android-releases.md#publish-through-github)
4. After publication, check that **Settings → About → App updates** in v1.7.0 offers the published APK.
