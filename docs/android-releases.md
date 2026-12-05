# Android releases

Sirum’s Android application ID is `com.jethan44.sirum`. Version 1.0.0 uses version code 1. The GitHub channel distributes a full APK and supports native and JavaScript changes in the same update.

The [1.0.0 APK](../releases/android/sirum-1.0.0.apk) weighs **51,257,109 bytes**. Its file SHA-256 is `3e5c89045068e42c198d52a4603b9909d67cf6ac8704b7d35399d962d8f0ae2d`. Compare this value with `Get-FileHash releases/android/sirum-1.0.0.apk` to verify a copy.

## First update, 1.0.1

Version **1.0.1** uses Android version code **2** and the same package and signing identity as 1.0.0. Commit the source and documentation changes. Upload the locally generated `releases/android/sirum-1.0.1.apk` as an asset on the stable **v1.0.1** release when ready. Git ignores this APK so future clones only carry the original baseline binary. Devices running 1.0.0 can discover the update once that release is marked **Latest**.

The signed 1.0.1 APK weighs **51,269,397 bytes**. Its SHA-256 is `d95d41631a1a6c6b6b8de4bdb556e577519e26e1eec7f7505e5e143ebdb9eaad`. Verify the release asset with `Get-FileHash releases/android/sirum-1.0.1.apk`.

## Preserve the release identity

Before distributing the first APK, back up **both** `.release-signing/sirum.jks` and `credentials.json` in encrypted storage outside Git. The credentials file contains the keystore password. Git and EAS uploads exclude both. Restore these same files on your next build machine. Android requires the same signing identity for an in-place update that preserves the library. An old debug build may have a different signer.

Release certificate SHA-256:

```text
89:3C:81:5A:2C:48:CB:CE:16:38:41:A9:98:D5:36:D6:91:63:78:49:DC:56:74:F6:8F:6A:2C:A8:E8:E9:FE:77
```

## Commit the first APK

1. Keep the signed file at `releases/android/sirum-1.0.0.apk`. Runtime assets belong under `assets/`. The app has no import or native asset-copy rule for `releases/`, and `.easignore` excludes the entire directory from EAS uploads.
2. Stage your source and documentation changes. Add the APK and review the staged files before committing.

   ```sh
   git add -- .gitignore .easignore README.md app.json package.json package-lock.json
   git add -- src/app/_layout.tsx src/features/settings/AboutSettings.tsx src/features/updates
   git add -- scripts/github-release.test.mjs scripts/sign-android-release.ps1 scripts/windows-android-link.gradle
   git add -- docs/android-releases.md docs/development-progress.md docs/offline-reader-dev-plan.md
   git add -- releases/android/sirum-1.0.0.apk
   git diff --cached --stat
   git commit -m "Prepare Sirum 1.0.0 for Android release"
   ```

3. Push the reviewed commit when ready. Tracking the first APK increases Git history and clone size once. The next Android build contains only its own code and assets. Later versioned APKs under `releases/android/` are ignored by Git and can be uploaded directly to GitHub Releases.

## Build the next version on Windows

1. Use a short, space-free checkout such as `C:\sirum`. Set `JAVA_HOME` to the Android Studio JDK and `ANDROID_HOME` to the Android SDK. This build uses SDK 37.0, Build Tools 37.0.0 and NDK 27.1.12297006. Provide `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` for the intended environment before bundling.
2. Increase both `expo.version` (three numeric components, e.g. `1.0.1`) and `expo.android.versionCode` (e.g. `2`) in `app.json`. Keep the package version in `package.json` and the lockfile in sync. Keep the application ID and signing key.
3. From the repository root run the following in PowerShell. Expo Prebuild generates the Android project. Review any package script changes it proposes.

   ```powershell
   npm ci
   npx expo lint
   npx tsc --noEmit
   node --test scripts/github-release.test.mjs scripts/reader-regressions.test.mjs
   npx expo prebuild --platform android --no-install
   $env:NODE_ENV = 'production'
   .\android\gradlew.bat -p android -I (Resolve-Path scripts/windows-android-link.gradle).Path :app:assembleRelease --max-workers=1 --build-cache "-Dorg.gradle.jvmargs=-Xmx3072m -XX:MaxMetaspaceSize=1024m -XX:ActiveProcessorCount=3"
   powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\sign-android-release.ps1 -Apk android/app/build/outputs/apk/release/app-release.apk
   ```

   The signing script checks the application ID, versions, release status, signing certificate, alignment and 100,000,000-byte size limit, then prints the APK’s SHA-256. Distribute its output under `releases/android/`.

## Publish through GitHub

1. Push the release commit. Tag that exact commit with its version (for example `v1.0.1`) and push the tag.
2. Create a release in **Jethan-B4/Project-Sirum** for that tag. Attach the signed file named exactly **sirum-1.0.1.apk**. Add release notes, publish as a stable release and mark it **Latest**. With an authenticated GitHub CLI and a pushed tag, the equivalent command is:

   ```sh
   gh release create v1.0.1 releases/android/sirum-1.0.1.apk --repo Jethan-B4/Project-Sirum --verify-tag --latest --generate-notes
   ```

   For the initial release substitute `v1.0.0` and `sirum-1.0.0.apk`. Installed copies read the latest **published release** and its attached APK. A commit or tag alone does not advertise a download. GitHub supplies the asset’s SHA-256 after upload. [GitHub Releases API](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)
3. On a device with the preceding release installed, open **Settings → About → Check for updates**, download, and confirm installation. Android may ask you to allow **Install unknown apps** for Sirum. Return to Sirum and tap **Open installer** if needed. Reopen Sirum, confirm the displayed version, and check that an existing book and its reading position survived.

Checks run when the standalone Android app starts and when the user taps the settings button. Users can dismiss the prompt, continue reading offline, or retry an interrupted download. The updater only opens files matching the expected GitHub asset URL, size and SHA-256. Android verifies the package signature before replacing the installed app. To roll back a faulty release for devices that already installed it, publish a corrected build with higher version numbers.
