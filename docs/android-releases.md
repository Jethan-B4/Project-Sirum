# Android releases

Sirum distributes Android releases as signed APKs. Each release record includes a checksum for verifying the download.

The [1.0.0 APK](../releases/android/sirum-1.0.0.apk) weighs **51,257,109 bytes**. Its file SHA-256 is `3e5c89045068e42c198d52a4603b9909d67cf6ac8704b7d35399d962d8f0ae2d`. Compare this value with `Get-FileHash releases/android/sirum-1.0.0.apk` to verify a copy.

## v1.4.0 signed Android build

Android version code **7** keeps the original package `com.jethan44.sirum`. Install over v1.3.1 using **Update**. The separate v1.3.0 installation retains its own data. [Release notes](./changelog-v1.4.0.md) · [Reader Guide](../guide/reader-guide.md#updating-on-android)

| Signed APK | Verification |
| --- | --- |
| Filename | `sirum-1.4.0.apk` |
| Size | **54,952,936 bytes** |
| SHA-256 | `495db56e164ebc20fe460e14329d3b88f1d64a45c2d5f017bbfba5466e837050` |

The signing script verified the production certificate, package, version and 16 KB ZIP alignment. All archive entries passed CRC checks. The APK includes 32-bit and 64-bit ARM and x86 libraries. Its offline release notes match the Markdown changelog.

The signed v1.3.1 to v1.4.0 upgrade on the Android emulator retained the UID and original installation time. The installed APK matched the checksum above. The test book reopened at **8%**, and the saved bookmark remained at **8%** of the chapter. **About → Last release notes** displayed the v1.4.0 changelog.

A second cold launch succeeded. **Import and storage** showed the manual backup actions and daily and weekly schedules. This check covered the controls only. Scheduled execution was not timed.

## v1.3.1 signed Android build

The corrected release uses the original Android identity and version code 6. Android can install it directly over v1.2.0 or earlier releases. It can also update the original installation if the v1.3.0 transfer component was installed. [Release notes](https://github.com/Jethan-B4/Project-Sirum/blob/v1.3.1/docs/changelog-v1.3.1.md)

The signed APK, `sirum-1.3.1.apk`, weighs **54,665,426 bytes**. Its SHA-256 is `9d2dd1e247fe09043034bef9c529ee951ed744fdbeb081abc746b2da7ec6b676`. It passed the 16 KB ZIP alignment check and uses the same release certificate as v1.2.0.

On the Android emulator seeded with v1.2.0, the installed APK matched this checksum. Android reported one Sirum package, `com.jethan44.sirum`, with its first installation predating the update. The imported TXT reopened at the recorded **11%** of the book, and the Bookmarks panel still showed the saved entry at **11%** of the chapter.

## v1.3.0 signed Android build

`sirum-1.3.0.apk` is **55,312,671 bytes**. Its SHA-256 is `4cbb0fe4f52d51b92845e2fc376dde88fe2eb15551451b935599b44b221413e0`.

This version installed a separate reader and offered a one-time library transfer. Version 1.3.1 restores the original in-place update path. [Historical release notes](https://github.com/Jethan-B4/Project-Sirum/blob/v1.3.0/docs/changelog-v1.3.0.md)

## v1.2.0 signed Android build

The [signed v1.2.0 APK](../releases/android/sirum-1.2.0.apk) uses Android version code **4** and weighs **54,535,085 bytes**. Its SHA-256 is `63b5d5b973c7bf57c6f12b1d6bc86c6697c4b609d71a16f3bad7bbe8d0ffa441`. Verify a copy with `Get-FileHash releases/android/sirum-1.2.0.apk -Algorithm SHA256`.

The build used the `testing` working tree based on tag `v1.1.0` (`c31af51`). Signing verified the production certificate, package ID, version and 16 KB ZIP alignment. Inspection of the signed APK confirmed 32-bit and 64-bit ARM and x86 libraries and an embedded copy of the [v1.2.0 release notes](https://github.com/Jethan-B4/Project-Sirum/blob/v1.2.0/docs/changelog-v1.2.0.md).

Installing the APK over the signed v1.1.0 release on an Android emulator preserved the installation timestamp and History entry. The test TXT reopened with its saved 7% reading position and bookmark. **About → App updates → Last release notes** displayed the v1.2.0 changelog.

## v1.1.0 signed Android build

This build used a snapshot of the `testing` working tree, including its pending development changes. When publishing, tag the source that matches the APK.

The APK for Android version code **3** is `releases/android/sirum-1.1.0.apk`. The release signing script verified the package ID, version, production certificate and 16 KB ZIP alignment. Its size is **52,228,029 bytes**.

SHA-256: `20aa032890135877140719bce0841be7bea861c373a12792343c3d8d07b6ab65`. Verify the local file with `Get-FileHash releases/android/sirum-1.1.0.apk -Algorithm SHA256`. The [v1.1.0 changelog](https://github.com/Jethan-B4/Project-Sirum/blob/v1.1.0/docs/changelog-v1.1.0.md) contains the release notes.

An in-place emulator upgrade from the signed 1.0.1 APK preserved the original installation timestamp, an imported TXT, its 4% reading position and a bookmark.

## First update, 1.0.1

Version **1.0.1** uses Android version code **2** and the same package and signing identity as 1.0.0. Commit the source and documentation changes. Upload the locally generated `releases/android/sirum-1.0.1.apk` as an asset on the stable **v1.0.1** release when ready. Git ignores this APK so future clones only carry the original baseline binary. Devices running 1.0.0 can discover the update once that release is marked **Latest**.

The signed 1.0.1 APK weighs **51,269,397 bytes**. Its SHA-256 is `d95d41631a1a6c6b6b8de4bdb556e577519e26e1eec7f7505e5e143ebdb9eaad`. Verify the release asset with `Get-FileHash releases/android/sirum-1.0.1.apk`.

## Preserve the release identity

Use the established release signing identity for Android updates. Maintain an encrypted backup outside the repository.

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

## Build and package the APK

Follow the [build and packaging guide](./building-and-packaging.md) for the Windows toolchain, validation commands, signing and upgrade check.

## Publish through GitHub

1. Push the reviewed release commit and its version tag (for example `v1.4.0`).
2. Create a GitHub Release for that tag. Attach the matching signed APK, use the versioned Markdown changelog as the description, and mark the stable release **Latest**. The update prompt and **About → App updates** display the same formatted notes. To publish v1.4.0 with an authenticated GitHub CLI, run

   ```sh
   gh release create v1.4.0 releases/android/sirum-1.4.0.apk --repo Jethan-B4/Project-Sirum --verify-tag --latest --notes-file docs/changelog-v1.4.0.md
   ```

   The updater matches the APK by filename and tagged download URL, and verifies its digest. Attach the signed file under the exact name `sirum-1.4.0.apk`. [GitHub Releases API](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)
3. From v1.3.1, install the offered update. Check that Android updated the existing installation and reopen a book to verify its saved position and bookmark.

Checks run when the standalone Android app starts and when the user taps the settings button. Users can dismiss the prompt, continue reading offline, or retry an interrupted download. The updater only opens files matching the expected GitHub asset URL, size and SHA-256. Android verifies the package signature before replacing the installed app. To roll back a faulty release for devices that already installed it, publish a corrected build with higher version numbers.
