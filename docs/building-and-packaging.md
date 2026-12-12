# Building and packaging Sirum for Android

## During development

The current GitHub release artifact is a signed Android APK. Use Node 24 and the project’s npm lockfile. In a fresh checkout, install dependencies and run the checks from the repository root.

~~~powershell
npm ci
npx expo lint
npx tsc --noEmit
node --test scripts/*.test.mjs
~~~

Use `npx expo start` for interactive development. Development changes can accumulate at the current app version. Start the following steps when a release is requested.

Sirum’s native builds include the local `sirum-text-actions` module. Use a development build to exercise installed Android text processors or iOS system dictionary lookup. Expo Go can exercise Google Search, the browser fallback and device speech voices.

In Expo Go, verify **Settings → About → App updates** can read the latest stable release from GitHub. **Last release notes** also works offline. Verify the APK download and installer handoff in the signed Android app.

Runtime images live in `assets/images/`. The launcher, favicon and splash configuration is in `app.json`. Original artwork lives in [assets/design](../assets/design), and store graphics and splash previews live in [assets/store](../assets/store). Check the launcher and the light and dark splash screens in a native release build.

## Prepare the release checkout

1. Use the intended release commit on `master` in a short, space-free Windows path such as `C:\sirum`. Review `git status --short`.
2. Set `JAVA_HOME` to the Android Studio JDK and `ANDROID_HOME` to the Android SDK. Install Android SDK Platform 37, Build Tools 37.0.0 and NDK 27.1.12297006 used by the project. Supply the deployment’s `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` before bundling.
3. For the authorized version, update `expo.version` and increment `expo.android.versionCode` in `app.json`. Match the version in `package.json` and the root entries of `package-lock.json`. Write the versioned release notes in `docs/changelog-v<version>.md` before running Expo. The app configuration bundles this Markdown into the release for offline use.
4. Restore the original encrypted signing backup to the paths expected by `credentials.json`. Keep the application ID `com.jethan44.sirum`. The [release identity and certificate](./android-releases.md#preserve-the-release-identity) are needed for Android to accept an in-place upgrade.

Record the final signed APK checksum and size in the Android release guide after packaging. The [v1.2.0 changelog](./changelog-v1.2.0.md) describes Android version code 4.

## Build, sign and verify

Run these commands from the release checkout after the development checks pass.

~~~powershell
npx expo prebuild --platform android --no-install
$env:NODE_ENV = 'production'
.\android\gradlew.bat -p android -I (Resolve-Path scripts/windows-android-link.gradle).Path :app:assembleRelease --max-workers=1 --build-cache "-Dorg.gradle.jvmargs=-Xmx3072m -XX:MaxMetaspaceSize=1024m -XX:ActiveProcessorCount=3"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\sign-android-release.ps1 -Apk android/app/build/outputs/apk/release/app-release.apk
~~~

Prebuild generates the native Android project. Review any tracked changes it proposes. The signing script verifies the package ID, version name and code, production certificate, ZIP alignment and 100,000,000-byte limit. It writes `releases/android/sirum-<version>.apk` and prints its SHA-256. Record its exact size and checksum in the Android release guide.

## Check the upgrade and distribute

1. On a test device with the preceding signed version installed, import a test book and record a reading position. Install the candidate over it with `adb install -r <path-to-signed-apk>`. Reopen the book and verify the position, annotations and app version.
2. Commit the reviewed source, version metadata and documentation. Keep the APK as a local release artifact. The repository tracks the initial 1.0.0 APK and ignores subsequent APKs.
3. Tag the release commit on `master`, attach the signed APK to that tag’s GitHub Release, and use the versioned changelog as the release description. Mark the stable release **Latest**. Follow the [GitHub publication steps](./android-releases.md#publish-through-github).
4. On a second test installation of the preceding release, use **Settings → About → App updates → Check for updates** and complete the download and Android installer flow.
