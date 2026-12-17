# Building and packaging Sirum for Android

## During development

For the post-v1.4.0 patch, rebuild the native Android app to include the widget receiver, launcher shortcuts, system color lookup and EPUB image recovery. Verify **Settings → Library → Show book titles** both on and off. Test the same illustrated chapter before and after **Compress chapter files**. Follow [cloud sync setup](./cloud-sync.md) for Google sign-in and the database migration. Keep OAuth client secrets outside all builds.

The current GitHub release artifact is a signed Android APK. Use Node 24 and the project’s npm lockfile. In a fresh checkout, install dependencies and run the checks from the repository root.

~~~powershell
npm ci
npx expo lint
npx tsc --noEmit
node --test scripts/*.test.mjs
~~~

Use `npx expo start` for interactive development. Development changes can accumulate at the current app version. Start the following steps when a release is requested.

Sirum’s native builds include the local `sirum-text-actions` module. Use a development build to exercise installed Android text processors or iOS system dictionary lookup. Expo Go can exercise Google Search, the browser fallback and device speech voices.

Use a native Android development build to check installed storage usage and scheduled backups. Choose a dedicated directory on the first export, confirm its displayed path after relaunch, enable Daily and verify the registered task. Switch between backup directories and check that each keeps its own two copies. Open Import backup and restore a detected file after importing the matching original books. Check a saved position, a bookmark and an annotation. On a native iOS build, relaunch before testing manual export and restore from a bookmarked Files directory.

In Expo Go, verify **Settings → About → App updates** can read the latest stable release from GitHub. **Last release notes** also works offline. Verify the APK download and installer handoff in the signed Android app.

Runtime images live in `assets/images/`. The launcher, favicon and splash configuration is in `app.json`. Original artwork lives in [assets/design](../assets/design), and store graphics and splash previews live in [assets/store](../assets/store). Check the launcher and the light and dark splash screens in a native release build.

## Prepare the release checkout

1. Use the reviewed release source. For a local Windows build, use a short, space-free checkout such as `C:\sirum`. Review `git status --short`.
2. Set `JAVA_HOME` to the Android Studio JDK and `ANDROID_HOME` to the Android SDK. Install Android SDK Platform 37, Build Tools 37.0.0 and NDK 27.1.12297006 used by the project. Supply the deployment’s `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` before bundling.
3. For the authorized version, update `expo.version` and increment `expo.android.versionCode` in `app.json`. Match the version in `package.json` and the root entries of `package-lock.json`. Write the versioned release notes in `docs/changelog-v<version>.md` before running Expo. The app configuration bundles this Markdown into the release for offline use.
4. Use the project’s existing release signing identity. [Release signing](./android-releases.md#preserve-the-release-identity)

The reader includes the [v1.4.0 release notes](./changelog-v1.4.0.md) for offline use. Use the signed v1.3.1 release for the upgrade check.

**Check a cold launch of the optimized release.** Scheduled backups use WorkManager. Room creates `androidx.work.impl.WorkDatabase_Impl` through reflection during Android startup. Keep its public no-argument constructor through `expo-build-properties` in `app.json`. After prebuild, verify the generated rule in `android/app/proguard-rules.pro`. If the app fails before the splash screen, check AndroidRuntime in Logcat and the R8 reports under `android/app/build/outputs/mapping/release/`. Debug builds can miss this failure.

## Build a signed APK with EAS

The `production` profile in `eas.json` builds a signed APK using the version in `app.json`. Use the project’s production environment and public configuration. [Expo APK build guide](https://docs.expo.dev/build-reference/apk/) · [Expo version management](https://docs.expo.dev/build-reference/app-versions/)

~~~powershell
npx eas-cli@latest build --platform android --profile production
~~~

Save the signed artifact as `releases/android/sirum-1.4.0.apk`. Inspect it with Android Build Tools before the upgrade test.

~~~powershell
$apk = 'releases/android/sirum-1.4.0.apk'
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

Prebuild generates the native Android project. Review any tracked changes it proposes. The signing script checks the package ID, version name and code, certificate, ZIP alignment and 100,000,000-byte limit. It writes `releases/android/sirum-<version>.apk` and prints its SHA-256. Record the exact size and checksum in the Android release guide.

## Check installation and distribute

1. In signed v1.3.1, import a book and save a position and bookmark. Install `sirum-1.4.0.apk` over it. Check that Android kept the original app and that the book reopens with its saved progress and bookmark.
2. Commit the reviewed source, version metadata and documentation. Keep the APK as a local release artifact. The repository tracks the initial 1.0.0 APK and ignores subsequent APKs.
3. Tag the reviewed source, attach the single signed `sirum-1.4.0.apk` to the v1.4.0 GitHub Release, and use the versioned changelog as the description. Mark the release **Latest**. [Publication command](./android-releases.md#publish-through-github)
4. After publication, check that **Settings → About → App updates** in v1.3.1 offers the published APK.
