# Building and packaging Sirum for Android

*Android v1.11.0 · version code 18 · Node 24 · Expo SDK 58*

[Release record](./android-releases.md#v1110-signed-android-build) · [Release notes](./changelog-v1.11.0.md) · [Upgrade steps](#check-installation-and-distribute)

## During development

**v1.11.0** · [Pre-build review](./development-progress.md#pre-build-review-after-v1100) and [release checks](./development-progress.md#v1110-release-checks). Generate a fresh native client for the [SDK 58 image picker](https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/). Keep camera, microphone and storage-write access disabled. Inspect the merged manifest in the signed APK. Test the photo library with an actual selection and a cancellation.

- Compare folder restore and a two-device sync with the same EPUB imported before and after the chapter index change. Check both endpoints, a later reading position, legacy labels and repeated sync. Confirm saved passages still point to the same text.
- Use a large library with a manually placed title outside the first three. Check widget order, filtered categories, bulk history resets and recovery of removed books. Check Profile pagination after deleting the last note on a page.
- Try both **Apply** and **Full image** on a transparent cover. Check cancellation, replacing a previous cover, saving an EPUB copy, reopening it and keeping the original unchanged. Existing JPEG cover references retain their format. Repeat with a linked book and limited space.
- Always optimize each integration ahead of the next release. Recheck official web references against the installed SDK. Compare production exports with the same options, then measure the signed universal APK and real-device startup, frame pacing and peak memory separately when a release is authorized.

Always optimize integrations for the next release build. Check primary web references against the installed SDK and verify compact screens at 360 dp with 140% text. For v1.11.0, compare cold and warm book opens, rapid chapter turns after changing styles, and category indicator timing on a physical device. Upgrade a partially read library and verify old labels, then test new 0% and 100% commands, re-opening at either endpoint and syncing the changed position. Test avatar fallback offline, account changes during sync, wallpaper replacement and both background switches. Check contrast in sunlight and dark mode, peak memory with a large photo, and app data after replacing or removing it. Measure the universal APK, installed code, user data and cache separately.

**Category and feedback checks** · Start with an empty category list, then try six or more categories. Create a destination from a selection and check duplicate names, cancellation and a search with no results. Verify that All, My Books and History disable Move to. From a custom category, check that Add keeps earlier memberships and Move replaces them. Check quick horizontal scrolling, a held tab drag, grip drag, tap to choose a position, TalkBack actions and the saved order after restart. All stays first. Check a long title, the active-only count, both navigation layouts and 140% text with the keyboard open. Inspect tap and hold feedback on inset buttons, cards, checkboxes and both avatar shapes. Always optimize the integration before building the next release.

**Photo and profile checks** · Regenerate native projects with Expo prebuild. Verify that the merged Android manifest omits camera, microphone and storage-write permissions and keeps legacy read at API 28. Check gallery selection, cancellation, a rotated photo, the 32 MB limit and image cache cleanup. Try all three crop outlines, zoom, rotation and one-handed controls at 140% text. Check stats across at least six books, both passage tabs, note edits, delete and undo, and an exact jump into a linked book. Compare distant tab taps with short canceled drags. Check all six themes, motion disabled, system reduced motion, background battery use and the APK size delta from the picker. Always optimize the integration in preparation for the next release build.

Sirum requires a native build for device scanning and branded notifications. Keep the repository layout intact. The Android module copies the transparent mask from `assets/images/brand/logo-monochrome.png` during preBuild. Verify the merged manifest, notification icon, denial path, and reconnecting linked books on Android. Check the [Android shared storage rules](https://developer.android.com/training/data-storage/manage-all-files) and [Google Play access restrictions](https://support.google.com/googleplay/android-developer/answer/10467955) before considering a Play submission. The GitHub APK workflow remains unchanged. Play restricts all-files access and may require removing it and keeping only picker-based imports for distribution there.

Rebuild after changing the foreground service or the embedded Reader Guide. Test a small local folder several times with **Scan now**. Close review each time, confirm the completion notification replaces progress, then check the app is still running and no work service remains. Test with a large import in the background too. Verify the Guide opens directly to the topic links and **Find text** jumps to the search instructions.

Check these upgrade cases with disposable files before distribution.

1. Import a folder containing an EPUB, PDF, TXT and Markdown file. Read part of one book. Scan shared storage, filter by folder name and add the same four files. Expect **4 already in library**.
2. Revoke all-files access, leave the folder permission in place and reopen the app. Check all four originals still open and the saved position is unchanged. Books first linked through a device path still need broad access until linked through the picker.
3. Change Android text size while the app is in the background. Check both the current screen and a newly opened tab at the larger size. [Android may recreate the activity](https://developer.android.com/guide/topics/resources/runtime-changes). Verify saved reading progress after returning.

Use the npm lockfile. Run these checks from a fresh checkout before packaging.

~~~powershell
npm ci
npx expo install --check
npx expo-doctor
npm audit --omit=dev
npx expo lint
npx tsc --noEmit
node --test scripts/*.test.mjs
node scripts/verify-migrations.js
~~~

Review each audit finding against the lockfile and SDK compatibility before packaging. Keep the two postinstall patches working. Compare production JavaScript exports on the same platform and with the same environment using `npx expo export --platform android --output-dir .expo/readiness`. Measure the actual signed APK separately.

The [release preparation checks](./development-progress.md#release-preparation-after-v191) use Expo 58.1.5 and React Native 0.88.2. Regenerate the native project in a clean build workspace. Check that Expo writes the WorkManager constructor and four exact Expo enum rules to `android/app/proguard-rules.pro`. Keep the rules in the [Expo build properties plugin](https://docs.expo.dev/versions/v58.0.0/sdk/build-properties/) in `app.json`. Check cold startup, haptic feedback and SQLite writes with R8 enabled on the next signed build. Reassess the rules if the installed SDK changes its enum handling.

**Android integration checks** · Use a fresh Android debug build. The native scan accepts an extension list, and the local module contributes the Open with activity and widget preview resources. On Windows, pass `-I ../scripts/windows-android-link.gradle` from the generated Android directory. The [Gradle helper](../scripts/windows-android-link.gradle) provides the tested CMake flags `-DCMAKE_SHARED_LINKER_FLAGS=-Wl,--no-as-needed,-lc++_shared,--as-needed` and `-DCMAKE_OBJECT_PATH_MAX=245`. Keep generated Android sources untouched.

- Test Android Files → Open with for supported MIME types, an unsupported image, a canceled open, a duplicate, and a fresh book with temporary read permission. Try both cold and warm launches.
- Tap More beside File types. Filter by one and several formats, swipe between Shared storage and Scan folder and tap their headings. Verify the same summary and matching files on both pages. Close review and check the last page is still visible. Test a folder-only Android configuration separately.
- Check Close, file count and both view icons in one header at 140% text. Verify Add to library sits opposite the selected count and is disabled with an empty selection. Hold a row to drag, switch views, search from More and check the hidden count before adding.
- Exercise all three button sizes in Appearance → Layout. Hold toolbar icons and check that showing the label keeps entries in place. In side navigation, drag from the menu, resize with the right grip and reopen. Try a short canceled drag, a fast swipe and vertical scrolling.
- Before the next release, verify that the embedded guide matches the source and that the shared controls work in the packaged app. Check the off and on tracks in History and Settings on Pure Black. Test clearing a query separately from closing search.
- At 360 dp and 140% text, check both Import More menus, tap labels in the vertical checkbox lists, switch book and file views repeatedly, then repeat with motion off. Confirm checked files stay selected. Verify that long translations wrap and a short landscape window can scroll to Done.
- Hold a corner button, the Import filter reset and a view icon. Check that the label appears next to the control, stays inside the safe area and disappears on release without invoking the command. Compare the view switch height with Add to library at each button size.
- Verify that compact reset and trash icons announce the full action, unavailable controls stay inactive, and clearing history, storage, book styling or manual order still requires confirmation.
- Check checkbox combinations and Clear filters in Library and Import. Cancel a backup prompt with Back and the backdrop. Check account and preference priority before confirming sync with a test account. Match Android notifications to the visible sync stages.
- In dark mode, expand Categories, select one category and reopen the drawer. Check inactive names and counts, collapse and reopen with reduced motion. In the guide check that the floating arrow appears past the illustration, disappears in search and returns to the very top when tapped.
- Check the three placeholder rows in the widget picker with launcher titles disabled, then verify that enabling real titles affects the placed widget only. Check legacy launchers separately.
- Verify selection on Library, Categories, History and Import at 140% text. Check both swipe directions, cancellation, empty categories and ordering. In side navigation verify that My Books clears filters and Categories expands and collapses.

Start interactive development with **npx expo start**. Use a native build for the Android widget, shortcuts, device colors, storage reporting, image recovery, PDFs, foreground transfers and scheduled backups.

### Check the integrated features

| Area | Quick check |
| --- | --- |
| **Paged reading** | Check numbered text, mixed headings, inline images and the last short page. Turn both ways, drag the slider, change font size, rotate, reopen and check for missing, repeated or clipped lines. |
| **PDF** | Rebuild the native module. On Android 15+ check an embedded web link, text search, a note, a highlight on a later page and a jump from Annotations. Reopen the book, change Aa back to Original and try zoom. Check a scan and an older device for the fixed-page fallback. |
| **Reader** | Search a large EPUB. Try Match case, Whole words and backspacing. Tap an early result, verify the passage and drag a selection handle across several paragraphs and the other handle. Reopen a saved highlight and confirm its note is visible even if v1.9.0 hid notes. Check that a note marker leaves the next paragraph in place, More and Back preserve the selection and Undo and swipe dismissal work separately. Check a BOM-tagged UTF-16 TXT and a Markdown file with headings, lists, links and repeated matches. |
| **Library** | Move a book, reopen the library and refresh the order. Toggle **Show book shortcuts and widget titles**. Check covers, progress and fallback initials on the widget, cover art on long-press shortcuts and opt-out on both. Switch views while selecting. Swipe across empty and populated categories and check that the Library total stays independent of filters. |
| **Settings** | Check Slide left and Slide up, Fade, Zoom and None. Try all four reader turns and all four loading scopes separately, including reduced motion. Search for “count”, open Book counts, change both controls and press Back. Page through Help with gestures and dots, expand two different answers, then open Reader Guide, use the Notes shortcut and search for “magnifier”. Check the result jump, Clear and Back. Open the installed release notes in About. |
| **Storage** | Compare the Simple and Comprehensive totals. Measure app, cache and data separately. Run **Reduce book storage**, test a mismatched original, link an exact match, then restart and check illustrations, bookmarks and highlights. Test both manual and folder imports. Include a batch with a TXT and two EPUBs and check the report for SQLite lock errors. |
| **Appearance** | Switch among eight palettes and nine languages, switch tabs and reopen History with Simplified enabled. Verify chapter and percentage, list cover bounds and translated controls. Check all three timings, reduced motion, search, system Back and the reader arrow. Leave a dark book and confirm the clock and status icons are legible in light Settings, then repeat with the colors reversed. |
| **Reading style** | Toggle Pure black with a dark theme and inspect the toolbar, popup, cards and sheets. Verify five complete swatches at full popup width. Swipe through all three groups, select Forest, reopen the editor, then check the active group, custom colors and reset. Compare the book with the defaults in Settings. Check a narrow screen and large text. |
| **Press feedback** | Test a short tap, an off-center hold and dragging away. Check circular icons, filled and ghost buttons, radio segments and disabled arrows. Inspect corners at rest and during the hold. Repeat with Android reduced motion. |
| **Paged lists** | With six or more items, test arrow buttons and horizontal swipes in Import history, Storage by book and the backup picker. Check the first and last pages, vertical scrolling and large text. |
| **Confirmations** | Cancel each operation before confirming. Check that no write, picker or upload starts on cancellation. Use disposable books and a test account. |
| **Backups** | Export to a dedicated folder. Verify a single filename across manual and scheduled writes, folder changes, interrupted writes and deletion. Try two devices in one folder and check that v1.6.0 backups remain readable. Relaunch, restore against matching books and check a position, bookmark and note. On Android check registration for Daily and Weekly. |
| **Sync** | Verify the progress-only download and a full read after a remote edit. Follow the [provider, migration and two-device checklist](./cloud-sync.md). Keep provider secrets outside the app. |
| **Updates** | Open **About → Last release notes** offline. Check the download and installer handoff on a signed build after publication. Test notification denial, progress, verification failure and completion on Android 13 or later. |

Runtime images live in **assets/images/**. Find [original artwork](../assets/design) and [store graphics](../assets/store) separately. Check light and dark splash screens in a native build.

## Prepare the release checkout

1. Use the reviewed release source. For a local Windows build, use a short, space-free checkout such as `C:\sirum`. Review `git status --short`.
2. Set `JAVA_HOME` to the Android Studio JDK and `ANDROID_HOME` to the Android SDK. Install Android SDK Platform 37, Build Tools 37.0.0 and NDK 27.1.12297006 used by the project. Supply the deployment’s `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` before bundling.
3. For the authorized version, update `expo.version` and increment `expo.android.versionCode` in `app.json`. Match the version in `package.json` and the root entries of `package-lock.json`. Write the versioned release notes in `docs/changelog-v<version>.md` and update `guide/reader-guide.md` before running Expo. Include both files in a short-path checkout. The app configuration embeds both documents for offline use. Rebuild after changes to either file, since Metro alone cannot refresh the installed configuration.
4. Use the project’s existing release signing identity. [Release signing](./android-releases.md#preserve-the-release-identity)

**Upgrade baseline** · In signed v1.10.0, import a PDF with embedded text, a TXT, a Markdown file and an illustrated EPUB. Add at least two more books for list paging. Open a later EPUB chapter, save a note and bookmark, and record the reading percentage. Exit with the toolbar arrow to preserve that position. Android Back can retrace a chapter jump. Under **Settings → Backups** export and verify a folder backup. Confirm the chapter in the export matches the one you left. In v1.10.0, mark a partially read book as finished and verify that it keeps its position on upgrade. Record the installation, cache and book sizes separately.

**Check a cold launch of the optimized release.** Scheduled backups use WorkManager. Room creates `androidx.work.impl.WorkDatabase_Impl` through reflection during Android startup. Keep its public no-argument constructor through `expo-build-properties` in `app.json`. After prebuild, verify the generated rule in `android/app/proguard-rules.pro`. If the app fails before the splash screen, check AndroidRuntime in Logcat and the R8 reports under `android/app/build/outputs/mapping/release/`. Debug builds can miss this failure.

## Universal APK and installed size

Build exactly **one universal APK** per version, named `sirum-<version>.apk`. Include ARM and x86 in 32-bit and 64-bit form. The updater uses that exact filename. Keep the same package and signing identity so installations from earlier tests can update in place.

- Target **50 MB or less for App installation** on Android. Measure the installed app separately from user data and cache. The updater’s 100 MB download ceiling is a different check.
- Keep R8, resource shrinking, native library compression and JavaScript bundle compression enabled. The standard React Native image component does not need optional Fresco GIF and WebP decoders. Sirum uses Expo Image and its Glide decoders. Check GIF and WebP covers, EPUB illustrations and the auto-brightness control after packaging.
- For smaller downloads, use the Android SDK’s [zipalign compression and alignment options](https://developer.android.com/tools/zipalign) **before signing**. Zopfli (`-z`) is CPU-intensive. For v1.11.0, try large deflated libraries, fonts, DEX and the JavaScript bundle. For an unchanged entry, reuse its compressed stream from the previous verified APK only after comparing the complete decompressed bytes and compression method. For cached ZIP entries, require the matching source hash and compare decompressed bytes again. Preserve the new package's entry order and metadata. Always generate fresh signatures. Keep the original stream if it is smaller. Never change the signed file. For a fresh run without a compression cache, the SDK can process an entire unsigned APK with `zipalign -z -P 16 4 input.apk aligned.apk`. Compare every ZIP entry’s name, compression method and decompressed bytes against Gradle’s output, then pass the aligned input to the signing script. Keep one signed output.
- Run `npm run check:package-size -- <path-to-apk>`. The check requires the core libraries and the same set of native modules in all four ABIs and reports APK bytes plus each CPU’s extracted libraries. Android adds compilation and filesystem overhead. Confirm the result under **Settings → Import and storage → Storage usage** on a cold launch. A smaller download alone cannot establish the installation size.
- Verify a multipage PDF, zoom, a page bookmark and resume. Open Annotations with highlights on several PDF pages and close it during loading. Check that the previews continue on reopening. Send a batch import to the background, check service completion and confirm the result notification. Test live sync separately with test accounts.

## Build a signed APK with EAS

The `production` profile in `eas.json` builds a signed APK using the version in `app.json`. Use the project’s production environment and public configuration. [Expo APK build guide](https://docs.expo.dev/build-reference/apk/) · [Expo version management](https://docs.expo.dev/build-reference/app-versions/)

~~~powershell
npx eas-cli@latest build --platform android --profile production
~~~

Save the signed artifact as `releases/android/sirum-1.11.0.apk`. Inspect it with Android Build Tools before the upgrade test.

~~~powershell
$apk = 'releases/android/sirum-1.11.0.apk'
$tools = Join-Path $env:ANDROID_HOME 'build-tools/37.0.0'
& (Join-Path $tools 'aapt2.exe') dump badging $apk | Select-Object -First 1
& (Join-Path $tools 'apksigner.bat') verify --verbose --print-certs $apk
& (Join-Path $tools 'zipalign.exe') -c -P 16 4 $apk
npm run check:package-size -- $apk
Get-FileHash $apk -Algorithm SHA256
node scripts/check-android-update.mjs 1.10.0
~~~

The offline update check reads both local APKs, verifies each package ID and version, checks for a single nonempty Android bundle and confirms that the version code increased. It validates the new universal libraries, Reader Guide and release notes, then simulates a GitHub release using the signed artifact's size and digest. It should offer the update once to the prior version and leave the current installation alone. Verify the live endpoint after publication.

Compare the package ID and signing certificate with the last original-package release. Confirm the version code increased. Record the exact size and SHA-256 in the [Android release record](./android-releases.md).

## Build and sign locally on Windows

Run these commands from the release checkout after the development checks pass.

~~~powershell
npx expo prebuild --platform android --no-install
$env:NODE_ENV = 'production'
.\android\gradlew.bat -p android -I (Resolve-Path scripts/windows-android-link.gradle).Path :app:assembleRelease --max-workers=1 --build-cache "-Dorg.gradle.jvmargs=-Xmx3072m -XX:MaxMetaspaceSize=1024m -XX:ActiveProcessorCount=3"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\sign-android-release.ps1 -Apk android/app/build/outputs/apk/release/app-release.apk
~~~

Prebuild generates the native Android project. Add `--offline` only when all release artifacts are cached. A successful debug build can still leave the release AAR missing after a React Native update. Review any tracked changes it proposes. The signing script checks the package ID, version name and code, bundled changelog and Reader Guide, JavaScript bundle, required native libraries for each CPU, certificate, ZIP alignment and 100,000,000-byte limit. It rejects single-CPU and incomplete APKs. It writes the signed file under `releases/android/` and prints its SHA-256. Record the exact size and checksum in the Android release guide.

## Check installation and distribute

1. **Test the signed upgrade.** Install `sirum-1.11.0.apk` over v1.10.0 with `adb -s <serial> install --no-streaming -r releases/android/sirum-1.11.0.apk`. Compare the app ID, first installation time and installed APK checksum. Confirm the linked books, the saved position, bookmark, note, backup folder and offline release notes. Repeat the export and compare the two JSON files before resuming a book. Only after that comparison, try the new completion actions and check the 0% and 100% positions.
   - In **Import and storage**, verify the count of older imports. Compare book storage before and after **Reduce book storage**. Reopen the illustrated chapter and check its bookmark.
   - Test **Link existing books** against the originals. Restart and verify the books again. Use the [reader upgrade instructions](../guide/reader-guide.md#updating-on-android) when answering questions about uninstalling, backups and sync.
2. **After review**, commit the source, version metadata and documentation. Keep the APK as a local release artifact. The repository tracks the initial 1.0.0 APK and ignores subsequent APKs.
3. **When publication is authorized**, tag the reviewed source, attach the signed universal `sirum-1.11.0.apk` to the v1.11.0 GitHub Release, and use the versioned changelog as the description. Mark the release **Latest**. [Publication command](./android-releases.md#publish-through-github)
4. After publication, check that **Settings → About → App updates** in v1.10.0 offers the published APK.
