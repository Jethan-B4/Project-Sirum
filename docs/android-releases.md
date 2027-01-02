# Android releases

Sirum distributes Android releases as signed APKs. Each release record includes a checksum for verifying the download.

[Build and sign](./building-and-packaging.md) · [Release identity](#preserve-the-release-identity) · [Publish](#publish-through-github)

Distribute **one universal APK per version**. [Packaging and installation size](./building-and-packaging.md#universal-apk-and-installed-size)

## v1.11.0 signed Android build

**Version code 18** · Original package `com.jethan44.sirum` · [Release notes](./changelog-v1.11.0.md) · [Upgrade instructions](../guide/reader-guide.md#updating-on-android)

The signed universal APK is **`releases/android/sirum-1.11.0.apk`**. It weighs **45,788,686 bytes**, up 148,055 bytes from v1.10.0. SHA-256 is `baf030cbad301c23f401cdd487e711b6b100a5ed627893f0cf6ac4141c270410`.

Keep Sirum installed and choose **Update**. Export and verify a folder backup first. Keep original books separately. Migration 007 remains current. Earlier completion labels keep their positions. Choosing a new completion action explicitly moves the position to the end or the start.

- Built locally on January 2, 2027 from `testing` at `0c0ae40` plus the release changes. Expo 58.1.5, React Native 0.88.2, compile SDK 37, minimum API 24 and target API 36. Publication requires separate authorization.
- Compared with v1.10.0, storage write access was removed and the legacy read permission is limited to API 28. The photo picker adds no camera, microphone or broad media read permission. Device scanning retains the existing all-files option. The manifest still declares Open with, the Library widget, notification support and the background service.
- R8 preserved the WorkManager database class and Expo haptics, SQLite and picker enums. Resource shrinking, native library compression and JavaScript compression are enabled. All four ABIs contain the same 27 native libraries.
- Reusing verified compressed streams and using Zopfli before [alignment](https://developer.android.com/tools/zipalign) saved 1,717,442 compressed bytes across 94 entries. All 1,107 application entries matched the decompressed bytes and compression methods from Gradle before and after signing. ZIP integrity, 16 KB ZIP and 64-bit ELF alignment, the original certificate and v2/v3 signatures passed verification.
- The signed package contains the public sync configuration, Reader Guide and release notes. The [offline update check](../scripts/check-android-update.mjs) offered this APK to v1.10.0 and skipped it on v1.11.0.

### Upgrade test from v1.10.0

The signed update preserved the app ID, first installation time, notification permission and backup folder on a disposable API 37 x86-64 emulator. The installed APK matched the signed SHA-256. These readings include only the four linked test titles and vary by device.

| Same emulator and linked books | APK download | App installation | Data excluding cache | Cache | Installed total |
| --- | ---: | ---: | ---: | ---: | ---: |
| v1.10.0 | 45.64 MB | 80.4 MB | 1.1 MB | 4.0 MB | 85.5 MB |
| v1.11.0 | 45.79 MB | 80.7 MB | 1.1 MB | 4.5 MB | 86.3 MB |

**The 50 MB installation goal remains open.** Before Android compilation, the APK and extracted native libraries alone total 71.79 MB on ARM64 and 73.44 MB on x86-64.

The EPUB was marked finished at 20% in v1.10.0. After the update it retained the label, percentage and Part 2 position. The existing backup stayed byte-for-byte intact until the next export. Comparing the two exports showed identical reading records, including all four book formats, the bookmark, highlight, attached note and preferences. Only the backup creation time changed.

In v1.11.0, choosing **Mark as finished** moved the EPUB to 100%. Both that position and a newly cropped Guest photo survived a cold restart. **Mark as unfinished** returned the book to 0%. After switching from **Fade** to **Slide with turn**, swiping forward and back displayed Parts 2, 1, 2 and 3 in order. The saved highlight and note marker remained visible in Part 2.

## v1.10.0 signed Android build

**Version code 17** · Original package `com.jethan44.sirum` · [Release notes](./changelog-v1.10.0.md) · [Upgrade instructions](../guide/reader-guide.md#updating-on-android)

Keep Sirum installed and choose **Update**. Export and verify a folder backup first and keep the original books separately. The permission list matches v1.9.1. Migration 007 adds optional completion labels and edit timestamps, separate from reading progress.

The universal APK is **`releases/android/sirum-1.10.0.apk`**. It weighs **45,640,631 bytes**, up 94,376 bytes from v1.9.1. SHA-256 is `8d9168a5346c28e917d25b17e5a16c5001303ec9908fa3ef4639427dde4b18b9`.

- Built locally on December 30, 2026 from `testing` at `36c8199` plus release changes. Expo 58.1.5, React Native 0.88.2, compile SDK 37, minimum API 24 and target API 36. Publication requires separate authorization.
- R8 retained the WorkManager database class and four Expo haptics and SQLite enums. Resource shrinking and bundle compression are enabled. All four Android architectures contain the same 27 native libraries.
- Reusing verified compressed entries and [Zopfli compression](https://developer.android.com/tools/zipalign) saved 1,719,612 compressed bytes across 94 entries before signing. All 1,097 application entries matched Gradle’s original content and compression methods after signing.
- Verified the original certificate, v2 and v3 signatures, ZIP integrity, 16 KB ZIP and 64-bit ELF alignment, public sync configuration, guide, release notes, Open with, widget and background service declarations. The offline updater check offered the signed file to v1.9.1 and skipped it on v1.10.0.

### Upgrade test from v1.9.1

The signed update on a disposable Android API 37 x86-64 emulator preserved the application ID, first installation time and notification permission. The installed APK matched the signed SHA-256.

| Same emulator and four linked books | APK download | App installation | Data excluding cache | Cache | Installed total |
| --- | ---: | ---: | ---: | ---: | ---: |
| v1.9.1 | 45.55 MB | 80.3 MB | 1.1 MB | 4.5 MB | 85.9 MB |
| v1.10.0 | 45.64 MB | 80.4 MB | 1.1 MB | 4.5 MB | 86.0 MB |

**The 50 MB installation goal remains open.** Before Android compilation, the APK and extracted libraries alone total 71.64 MB on ARM64 and 73.29 MB on x86-64.

The verified folder backup still had one file after the upgrade. Canceling export left it byte-for-byte unchanged. The next export kept the four linked EPUB, PDF, Markdown and TXT book records, 20% position in Part 2, bookmark, highlight, attached note, categories, memberships and preferences. Only the export time and two new null completion fields differed.

Android **Open with** reopened the matching EPUB in Part 2 at the saved position. Tapping the highlighted passage displayed the saved note. Library still showed four books. Marking the EPUB finished kept its 20% progress and the tag survived a cold launch. **About** displayed the bundled v1.10.0 release notes. At 360 dp with 140% text, the format menu, scan results header, view switch and Add to library controls fit the screen.

## v1.9.1 signed Android build

**Version code 16** · Original package `com.jethan44.sirum` · [Release notes](./changelog-v1.9.1.md) · [Upgrade instructions](../guide/reader-guide.md#updating-on-android)

Keep the existing installation and select **Update**. A verified folder export is recommended. Keep original book files separately. The update requires no new permissions or database migration.

The single universal APK is **`releases/android/sirum-1.9.1.apk`**. It weighs **45,546,255 bytes**, down 286,720 bytes from v1.9.0. SHA-256 is `6bc11c7194cdf1f3597b2f85bff6bc283e7f4cf9b793e60fd9f478577da25abe`.

- Built locally on December 28, 2026 from `testing` at `c5ca660` plus the release changes. Expo SDK 58, Android SDK 37, minimum API 24 and target API 36. Publication requires separate approval.
- R8 preserved the WorkManager database class. Resource shrinking and bundle compression are enabled. The package contains 27 compressed libraries each for ARM64, ARMv7, x86 and x86-64.
- [Zopfli compression](https://developer.android.com/tools/zipalign) saved 1,713,337 compressed bytes across 86 native libraries, six fonts, DEX and the JavaScript bundle before signing. All 1,094 application entries matched Gradle’s original bytes and compression methods after signing.
- Verified the original certificate, v2 and v3 signatures, ZIP integrity, 16 KB ZIP and 64-bit ELF alignment, bundled guide and release notes, public sync configuration, notification and storage permissions and foreground service. A simulated GitHub release with the signed size and checksum was offered to v1.9.0 and ignored by v1.9.1.
- TypeScript, Expo lint, 157 tests and six SQLite migrations passed.

### Upgrade test from v1.9.0

The signed upgrade on a disposable Android API 37 x86-64 emulator retained the app ID, first installation time and notification permission. The installed APK matched the signed checksum.

| Same emulator and four linked books | APK download | App installation | Data excluding cache | Cache | Installed total |
| --- | ---: | ---: | ---: | ---: | ---: |
| v1.9.0 | 45.83 MB | 80.6 MB | 1.1 MB | 4.3 MB | 86.0 MB |
| v1.9.1 | 45.55 MB | 80.3 MB | 1.1 MB | 4.7 MB | 86.1 MB |

Installation fell by 0.3 MB. The cache grew by 0.4 MB during the test. **The 50 MB installation target remains open.** Before Android compilation, the APK and extracted libraries alone account for 71.52 MB on ARM64 and 73.17 MB on x86-64.

Exporting again updated the same single backup file. Both exports contained identical EPUB, PDF, TXT and Markdown book records, 20% reading position in Part 2, bookmark, highlight, attached note and existing preferences. The only differences were the export time and the **Recent first** sorting preference saved during the post-upgrade test.

**Signed reader checks** · About showed the bundled v1.9.1 notes. The EPUB reopened in Part 2. Tapping the saved highlight displayed its note without a hide button. Searching for “lights” returned 85 matches, then 17 with **Current chapter only**. A result returned to Part 2. With **Page turn** selected, a forward swipe opened Part 3, a short drag stayed there and a reverse swipe returned to the end of Part 2.

Rescanning the saved folder found four files. The repeat import and completion notification both reported four existing books. The foreground service stopped. Reopening the EPUB and exporting again confirmed the new end-of-chapter position at 40%, the same four book IDs, bookmark, highlight and note. Sampled logs showed no Sirum crash, application hang or JavaScript error.

**Test limits** · Physical ARM devices, older Android versions, authenticated sync and the live GitHub download and installation were not tested. Gradle reported deprecations for a future Gradle 10 upgrade. Android signing tools also emitted a Java native-access warning. Both build and signature verification succeeded with the current toolchain.

## v1.9.0 signed Android build

**Version code 15** · Original package `com.jethan44.sirum` · [Release notes](./changelog-v1.9.0.md) · [Upgrade instructions](../guide/reader-guide.md#updating-on-android)

The single universal APK is **`releases/android/sirum-1.9.0.apk`**. It weighs **45,832,975 bytes**, down 1,089,424 bytes from v1.8.3. SHA-256 is `0b33d5f2508d957046a3bb114967b56a659822e7df845fa27cd3f2046e044a65`.

- Built locally on December 27, 2026 from `testing` at `e2d333a` plus the preparation fixes and release changes. Expo SDK 58, Android SDK 37, minimum API 24 and target API 36. The artifact is signed locally and publication is separate.
- R8 kept the WorkManager database constructor. Resource shrinking and bundle compression are enabled. Each of ARM64, ARMv7, x86 and x86-64 has 27 compressed libraries.
- Applied [Android SDK Zopfli compression](https://developer.android.com/tools/zipalign) to 86 large native libraries before signing, saving 1,422,461 compressed bytes. All 1,094 application entries matched Gradle’s original content and compression methods after signing.
- Verified the original certificate, v2 and v3 signatures, ZIP integrity, 16 KB alignment, 64-bit ELF alignment, public sync configuration, embedded guide and release notes, storage and notification permissions and foreground service. The updater accepted a simulated release with this size and digest on v1.8.3 and ignored it on v1.9.0.
- TypeScript, Expo lint, 154 Node tests and six migrations passed.

### Upgrade test from v1.8.3

An in-place signed upgrade on a disposable Android API 37 x86-64 emulator preserved the app ID, first-install time and notification grant. The installed APK matched the signed checksum. The library showed all four linked books and the EPUB position at 20%.

| Same emulator and four linked books | APK download | App installation | Data excluding cache | Cache | Installed total |
| --- | ---: | ---: | ---: | ---: | ---: |
| v1.8.3 | 46.92 MB | 81.7 MB | 1.1 MB | 4.4 MB | 87.1 MB |
| v1.9.0 | 45.83 MB | 80.6 MB | 1.1 MB | 4.7 MB | 86.3 MB |

The storage view rounds each value separately. Installation fell by 1.1 MB. **The 50 MB installation target remains open.** Before Android compilation, the APK and extracted libraries alone account for 71.80 MB on ARM64 and 73.45 MB on x86-64.

The folder export updated the same file after installation. Comparing the parsed backups showed only the creation time changed. All four entries, the chapter-two position, bookmark, highlight, attached note and three preferences matched. **About → Last release notes** displayed the bundled v1.9.0 notes.

Rescanning the saved folder reported four existing books in the app and the completion notification. The foreground service stopped. The EPUB reopened at Part 2 with its highlighted note. Searching for “lights” returned 85 results, then 17 with **Current chapter only**. The first scoped result opened in Part 2. No crashes or JavaScript errors appeared in the sampled logs.

**Test limits** · The signed upgrade ran on one emulator. Physical ARM devices, older Android versions, authenticated sync and the live GitHub installer flow were not tested. During debug preparation, changing Android text size returned to Library and logged a router warning. The [development notes](./development-progress.md#pre-build-verification) describe that check.

## v1.8.3 signed Android build

**Version code 14** · Original package `com.jethan44.sirum` · [Release notes](https://github.com/Jethan-B4/Project-Sirum/blob/02db2b842fda6a4d0c4fdd2d3da54642f0f5b45b/docs/changelog-v1.8.3.md) · [Upgrade instructions](../guide/reader-guide.md#updating-on-android)

The single universal APK is **`releases/android/sirum-1.8.3.apk`**. It weighs **46,922,399 bytes**, up 8,192 bytes from v1.8.2. SHA-256 is `44e75a8c75b75cf06d809e9eaf4dcb34b5293eb3ec14b451614ec267687bebe4`.

- Built locally from `testing` at `a411455` plus the v1.8.3 changes. Expo SDK 58, Android SDK 37, minimum API 24 and target API 36. Publication remains separate.
- Verified the release certificate, v2 and v3 signatures, ZIP integrity, 16 KB ZIP alignment and 64-bit ELF alignment. The APK has 27 compressed libraries per architecture for ARM64, ARMv7, x86 and x86-64. R8 kept the WorkManager database constructor.
- Verified the embedded Reader Guide and release notes against the checkout, compressed JavaScript, public sync configuration, foreground service and notification permissions. TypeScript, lint, 144 Node tests and six migrations passed.
- A simulated GitHub release using the signed size and digest was offered to v1.8.2 and ignored by v1.8.3.

### Upgrade test from v1.8.2

Installed the signed APK in place on an isolated Android API 37 x86-64 emulator. The app ID, first-install time and notification grant stayed the same. The installed APK matched the signed SHA-256. The Library displayed all eight books and the saved EPUB position at 20%.

| Same emulator and eight linked books | APK download | App installation | Data excluding cache | Cache | Installed total |
| --- | ---: | ---: | ---: | ---: | ---: |
| v1.8.2 | 46.91 MB | 81.6 MB | 1.3 MB | 4.6 MB | 87.5 MB |
| v1.8.3 | 46.92 MB | 81.7 MB | 1.4 MB | 4.7 MB | 87.7 MB |

Android reports rounded values. There were no private original copies. The **50 MB installation goal remains open**. Before Android compilation, the universal APK and extracted native libraries alone are about 72.89 MB on ARM64 and 74.54 MB on x86-64.

**Backup and input checks** · Canceling the export dialog with Android Back and dragging away from the button left the backup file byte for byte unchanged. Confirming updated the same file. The two parsed exports differed only in creation time. They preserved eight EPUB, Markdown, PDF and TXT entries, the chapter-two position, a bookmark, a blue highlight with its note and five preferences.

**Signed interface checks** · The guide Search icon and Export backup pill stayed inside their edges at 420 dpi. Three captures each of off-center holds on Back and Export showed the tint filling and settling inside its mask. After dismissing the dialog, the Export region matched its idle pixels exactly. Import history and Storage by book showed five rows then three. Arrows and horizontal swipes worked. Canceling temporary cleanup returned to the storage view. Searching the offline guide for `magnifier` jumped to the numbered step under Select a passage. Reopening search preserved the query, Clear removed it, and About displayed the bundled v1.8.3 release notes.

**Scheduled backups and restore** · Canceled the first schedule prompt. Android registered a WorkManager job after confirmation. Switching from Daily to Weekly persisted through a cold launch. Turned scheduling off and added five separate sample files to the test folder. Canceling the restore preview on page two kept that page open. A reverse swipe returned to page one, and restoring the original file matched all eight books.

**Reading and transitions** · Set Slide with turn in Reader, Slide left with Relaxed timing in Appearance and Reader for loading animation. After a cold launch the illustrated EPUB resumed at the annotated chapter. A forward turn reached chapter three and a reverse turn returned to chapter two. Contents ? Annotations displayed the saved highlight and expanded note using the dark page and serif type. Searching for `harbor` found all 85 matching lines across five chapters in the same reading style. The first result opened chapter one. Canceling a search-history clear kept the query and confirming removed it. With Android animation scales disabled, holding Back still provided a bounded tint.

**Test limits** · The sampled Android logs contained no Sirum crashes, ANRs or JavaScript errors. Live Google account actions, a scheduled interval elapsing, physical ARM devices, iOS, screen readers and published update delivery were outside these checks. The emulator measurements do not predict the exact size on another device.

## v1.8.2 signed Android build

**Version code 13** · Original package `com.jethan44.sirum` · [Reader Guide changes](../guide/reader-guide.md#changes-in-v182) · [Upgrade instructions](../guide/reader-guide.md#updating-on-android)

The single universal APK is **`releases/android/sirum-1.8.2.apk`**. It weighs **46,914,207 bytes**, up 28,729 bytes from v1.8.1. SHA-256 is `9f52f8b315b676d3852be2a2c1cddede25e66014d9f0f21115bf9339dd2e194c`.

- Built locally on Windows from `testing` at `56ed880` plus the release changes. Expo SDK 58, Android SDK 37, minimum API 24 and target API 36. This build has not been published.
- The v2 and v3 signatures match the original release identity. ZIP integrity, 16 KB ZIP alignment and 64-bit ELF alignment passed. The APK contains 27 compressed libraries per architecture across ARM64, ARMv7, x86 and x86-64. R8 retained the WorkManager database constructor.
- Verified the compressed JavaScript bundle, public sync configuration, background service and notification permissions. The embedded Reader Guide and release notes match the repository. TypeScript, Expo lint, 138 tests and six migrations passed.
- With the actual filename, size and digest in a simulated GitHub release, the updater offered v1.8.2 to v1.8.1 and ignored it on v1.8.2.

### Upgrade test from v1.8.1

Installed over the signed v1.8.1 APK on an isolated Android API 37 x86-64 emulator. The installed file matched the release SHA-256. The Android app ID, first-install time and notification grant stayed the same. Exporting again reused the selected folder and the same single backup file. The parsed JSON was identical except for the export time, including four linked books (EPUB, PDF, TXT and Markdown), the 20% EPUB position in chapter two, bookmark, blue highlight, note and preferences.

| Same emulator and four linked books | APK download | App installation | Data excluding cache | Cache | Installed total |
| --- | ---: | ---: | ---: | ---: | ---: |
| v1.8.1 | 46.89 MB | 81.6 MB | 1.1 MB | 4.6 MB | 87.3 MB |
| v1.8.2 | 46.91 MB | 81.6 MB | 1.1 MB | 4.7 MB | 87.4 MB |

Both storage views reported the same total. Comprehensive showed four of four linked originals, zero private original copies and 141.0 kB of chapter files, covers and fonts. The **50 MB installation goal remains open**. The APK plus extracted native libraries alone account for about 72.88 MB on ARM64 and 74.53 MB on x86-64 before Android compilation.

**Signed reader checks** · After launch, the existing 3 × 3 widget showed the EPUB and PDF covers, a Markdown initial, file formats and the EPUB author and progress. Tapping the EPUB resumed chapter two with its note visible. The guide opened from Help, its Notes shortcut reached Highlights and notes, and About displayed the packaged v1.8.2 notes.

The note marker opened the saved note. Closing and reopening it, opening More and returning by both Back controls worked. Screenshots of the compact toolbar before and after More matched exactly. Undo restored the original marked page pixel for pixel. Swiping the removal message dismissed it and left the same passage visible. Importing the folder backup restored the deleted note. The next export differed from the upgrade export only by its time and the newly selected Comprehensive preference.

Switching to Simple and importing that export restored Comprehensive. Disabling the launcher preference cleared the widget's book rows.

**Chapter turns** · In Scrolled and Paged, the first sampled image after entering chapter three matched the later settled image. Both reverse swipes returned to chapter two. In Paged the final page of chapter two matched its earlier screenshot byte for byte, and the previous page still showed the marked line. These samples cannot rule out a brief flash between captures.

**Test limits** · No Sirum crashes, unresponsive-app reports or JavaScript errors appeared in the sampled logs. Sync tests used a simulated service. Live authenticated sync timing, physical ARM devices and the published download remain unverified.

## v1.8.1 signed Android build

**Version code 12** · Original package `com.jethan44.sirum` · [Release summary](../guide/reader-guide.md#changes-in-v181) · [Upgrade instructions](../guide/reader-guide.md#updating-on-android)

The single universal APK is **`releases/android/sirum-1.8.1.apk`**. It weighs **46,885,478 bytes**, a reduction of 7,523,740 bytes (13.8%) from v1.8.0. SHA-256 is `bd6e9d644717c1c3e66ee78ea042439802a1ff9f084d62541bc54fd2fc6977ca`.

- Built on Windows from `testing` at `83a7033` plus the v1.8.1 changes. The short build workspace matched the source, native modules, assets and patches. Expo SDK 58, Android SDK 37, minimum API 24 and target API 36.
- Production v2 and v3 signatures matched the v1.8.0 signing certificate. ZIP integrity, 16 KB ZIP alignment and 64-bit ELF segment alignment passed. Each of the four supported CPUs has 27 compressed libraries. R8 retained the WorkManager database constructor.
- Verified the embedded version and offline release notes, public sync settings, compressed JavaScript bundle, JavaScript and native PDF functionality identifiers, notification and data transfer permissions, and all three additional font hashes. TypeScript, lint, 128 tests and the six database migrations passed.
- A local simulation used the signed package’s size and digest. The original v1.8.0 updater selected the universal file on all four CPU types. The new updater selected the same file and ignored its installed version.

### Upgrade test from v1.8.0

The signed APK updated v1.8.0 in place on an isolated Android API 37 x86-64 emulator. The app ID, first-install timestamp and notification permission stayed the same. The installed APK matched the signed SHA-256. Four linked originals (EPUB, PDF, TXT and Markdown), PDF page 2 of 4 and its bookmark survived. Exporting again reused the same folder and the single device backup file.

| Same emulator and four linked books | APK download | App installation | Data excluding cache | Cache | Installed total |
| --- | ---: | ---: | ---: | ---: | ---: |
| v1.8.0 | 54.41 MB | 93.9 MB | 1.0 MB | 3.9 MB | 98.8 MB |
| v1.8.1 | 46.89 MB | 81.6 MB | 1.0 MB | 4.6 MB | 87.2 MB |

Sirum’s storage screen reported **12.3 MB less for the installation**. The 50 MB installation goal remains unmet. The APK and extracted libraries alone account for 74.50 MB on x86-64 and an estimated 72.86 MB on ARM64 before Android compilation. Actual device usage varies.

**Signed reader checks** · About displayed the embedded v1.8.1 release notes. The PDF reopened to page 2 of 4. Search with Match case and Whole words returned four matching lines. In sampled screenshots the first text displayed after selecting page 3 was from page 3. Saving a highlight populated its preview in Annotations. The existing bookmark opened page 2 and the new annotation reopened page 3.

**Paged text** · The signed build displayed consecutive TXT lines 001–037, 038–077 and 078–117 with Lora selected. The screenshot after returning to page two matched the earlier screenshot byte for byte. The next backup held the line 038 position, Lora and Paged preferences, the PDF Text setting, the bookmark and the page 3 highlight. A magnified screenshot showed a faint six-pixel-wide, one-pixel-high trace at the top page boundary with Lora. No line was skipped or repeated. Check different font sizes and densities before adjusting the clipping area.

**Test limits** · Android system apps stalled during the v1.8.0 setup under heavy compilation load. The file picker recovered and all four imports completed. The upgrade checks found no Sirum crash entries. Physical ARM devices, older Android PDF fallback, live Google sync and a published download remain unverified.

## v1.8.0 signed Android build

**Version code 11** · Original package `com.jethan44.sirum` · [Release notes](https://github.com/Jethan-B4/Project-Sirum/blob/97ebab23a0cb9afba95775f592071f76a254c126/docs/changelog-v1.8.0.md) · [Reader upgrade steps](../guide/reader-guide.md#updating-on-android)

Use **`releases/android/sirum-1.8.0.apk`** for all supported Android devices. The additional CPU packages built during the original verification are archived locally. Exclude them from distribution. The original signed APK still contains the earlier offline note about additional downloads. The public notes now point to the universal file only.

| Android CPU | Signed file | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| Universal | `sirum-1.8.0.apk` | 54,409,218 | `c8fc1e7734ef3c596ca4ff3e3b828d517418aacba588431c90d643566e2bd602` |

<details>
<summary>Archived test files and original verification</summary>

| Android CPU | Archived file | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| ARM 64-bit | `sirum-1.8.0-arm64-v8a.apk` | 44,244,076 | `941b8daec47efb6c46a9002b7c63d3dee28e75c015c2c229ee5dd553378417a0` |
| ARM 32-bit | `sirum-1.8.0-armeabi-v7a.apk` | 36,015,272 | `55bffb1a9a513348ec20dc4fa59ad5074a069145e450e93dd9bf03c788dce702` |
| x86 64-bit | `sirum-1.8.0-x86_64.apk` | 45,915,154 | `1bbbc11692d2e0b0bbbb1bfcdbe4ba4ffbca58c6528b99404c35232a268079a3` |
| x86 32-bit | `sirum-1.8.0-x86.apk` | 45,923,256 | `4b52cb2b97524a8a1390dc00fc2770778cec17316e399189487adf364fc51b1d` |

**Package checks** · Built locally with Expo SDK 58, R8 and resource shrinking. All five APKs passed the production certificate, v2 and v3 signatures, 16 KB ZIP alignment, CRC, version, release notes and package size checks. The 64-bit ELF load segments support 16 KB alignment. Each CPU has 30 native libraries. The universal file compresses them and the CPU-specific files store them aligned for direct loading. The builds contain the same JavaScript bundle, public sync configuration, foreground service and notification permissions. The R8 retention report includes the no-argument WorkManager database constructor.

</details>

**Upgrading** · Keep Sirum installed. Export a folder backup first, verify its date and keep the original books separately. Sync is optional. Choose **Update** and check a recent book. The existing device backup file is reused. [Storage cleanup](../guide/reader-guide.md#check-storage) remains optional for older imports.

### Upgrade test from v1.7.0

On an isolated Android API 37 x86-64 emulator, the first signed v1.8.0 universal candidate updated v1.7.0 in place. Installing the x86-64 variant over the universal APK also succeeded. Both retained app ID 10236, the first install time, notification permission, linked books and the TXT reading position. The emulator’s installed APK matched the corresponding signed file after each update. The measurements below are from this upgrade test before the status bar fix.

| Same emulator, two linked books | Installation | Data excluding cache | Cache | Total |
| --- | ---: | ---: | ---: | ---: |
| v1.7.0 universal | 95.2 MB | 811.0 kB | 3.8 MB | 99.8 MB |
| v1.8.0 universal | 93.9 MB | 815.1 kB | 4.3 MB | 99.0 MB |
| v1.8.0 x86-64 | 56.6 MB | 917.5 kB | 4.4 MB | 61.9 MB |

Sirum reported these rounded decimal sizes under **Import and storage**. The x86-64 installation used 37.3 MB less than the v1.8.0 universal installation. Android compilation, CPU, caches and library contents affect actual device usage.

- Restore matched both books in the v1.7.0 backup. A new export reused the device file, preserved the single bookmark and reading position, and changed only the export timestamp. Android showed **Backup saved and verified** on the Home screen.
- On the universal build, Settings search opened Book counts and returned to results. The selected category and Library total badges followed their independent settings when swiping between All and an empty category. Help supported swipes, question expansion and direct paging. About showed adjacent update actions and opened the bundled v1.8.0 notes.
- A local simulation used all five real filenames, sizes and digests with the v1.7.0 update selector and the original v1.8.0 selector. The v1.7.0 code chose the universal file. The v1.8.0 code selected each matching CPU, used the universal fallback and skipped the installed version.
- The x86-64 build linked a PDF, a UTF-16 TXT, a Markdown file and a 650-section EPUB. It recognized both existing books with no failures. The PDF advanced one page per swipe, opened the zoom view and returned to page 2 of 4 after reopening. Formatted Markdown showed the expected headings and list and returned 21 search matches. The TXT displayed “Café” correctly. EPUB search showed a first result and loading rows down to the keyboard, then found sections 1 and 650. Narrowing the query to an absent word returned zero matches.
- A second import continued under Android’s foreground service after pressing Home. The final notification reported 56 added, six duplicates and zero failures. The service stopped. The single backup file then contained 62 books and two bookmarks, including PDF page 2 at 50%. The x86-64 installation, data and cache totaled 66.3 MB for these small linked fixtures.
- Holding Back showed a circular outline. This check also exposed low-contrast status icons after closing the reader. The final build restores status bar contrast using the app theme when the reader exits.

**Final rebuild** · Only the JavaScript bundle changed in the APK contents outside the signing metadata. The native libraries and DEX files matched the initial candidates byte for byte. After the first emulator’s installer timed out, a fresh API 37 emulator upgraded directly from signed v1.7.0 to the final universal APK. The app ID and first installation time stayed the same and the installed checksum matched the release table. The final APK imported six linked books across all four formats with zero failures. The progress notification changed to the completion result and the service stopped. Light Settings showed dark status icons both before and after opening and closing a Markdown book. The Android crash log was empty.

**Scope** · The emulator tests used local synthetic books. ARM and 32-bit APKs passed package validation only. Physical hardware, iOS, timed scheduled backups, live Supabase transfers and the published GitHub download and installer flow remain unverified.

## v1.7.0 signed Android build

**Version code 10** · Original package `com.jethan44.sirum` · [Release notes](https://github.com/Jethan-B4/Project-Sirum/blob/5349356e9177e27b6f367b4c8fe8b069a5c07dba/docs/changelog-v1.7.0.md) · [Reader upgrade steps](../guide/reader-guide.md#updating-on-android)

| Signed APK | Verified value |
| --- | --- |
| File | `releases/android/sirum-1.7.0.apk` |
| Size | **55,252,168 bytes** · 167,936 bytes larger than v1.6.0 |
| SHA-256 | `12cd83d22002be8ed8efddf1e3a52c4f24851a06f0df94fc45df655c032036c4` |
| CPU architectures | ARM and x86, each in 32-bit and 64-bit variants |

**Package verification** · The offline Windows build used Expo SDK 58. The package and production certificate match v1.6.0. The APK passed v2 and v3 signature checks, 16 KB alignment, the package size limit and CRC checks across all 1,365 entries. It includes the offline release notes, notification permission and both public sync settings. R8 retained the WorkManager database implementation.

**Upgrade guidance** · Keep Sirum installed. In v1.6.0, use **Settings → Backups → Export backup**, verify the saved date and keep the original books separately. Choose **Update**. Sync is optional. The first export after updating creates a device-specific file and leaves older exports intact. Subsequent exports reuse the device file.

### Upgrade test from v1.6.0

On a read-only Android API 37 x86-64 emulator, the signed update kept app ID 10236, the original install time, notification permission, both books, the TXT position at 1%, one bookmark and the selected folders. The installed APK checksum matched the file above.

- The initial v1.6.0 batch reported a SQLite lock on an illustrated EPUB. The final build serializes book and import history writes and retries transient locks. Rescanning the same three files imported the missing EPUB and recognized the other two as duplicates, with zero failures.
- Two manual exports updated the same device filename and file ID. The older v1.6.0 file remained intact. Restore previews showed two books and one bookmark in the old backup and three books and one bookmark in the new one.
- All three new languages and palettes were selected in Appearance. Indonesian navigation persisted across restart. The illustrated chapter and reading style popup opened. Simplified History hid file details while retaining the current chapter and percentage.

**Test limits** · The emulator used local test files. Live Supabase transfers, sync notifications, a timed automatic backup, physical device performance and iOS were outside this run. Automated tests covered sync decisions, conflicts and backup recovery. The APK size excludes user data and Android installation overhead.

**Distribution** · Local signed build only. No publication or tag.

## v1.6.0 signed Android build

**Version code 9** · Original package `com.jethan44.sirum` · [Release notes](https://github.com/Jethan-B4/Project-Sirum/blob/cd01eda9a0a6ca0e703512c4b30f95493c9b9543/docs/changelog-v1.6.0.md) · [Reader upgrade steps](../guide/reader-guide.md#updating-on-android)

| Signed APK | Verified value |
| --- | --- |
| File | `releases/android/sirum-1.6.0.apk` |
| Size | **55,084,232 bytes** · 53,304 bytes larger than v1.5.0 |
| SHA-256 | `0cc4f0586a36b4e9819bfc31a8dc839d01e64738da67b9b93e8ac99d5dc0c13e` |
| CPU architectures | ARM and x86, each in 32-bit and 64-bit variants |

**Package verification** · The application ID and production certificate match the original installation. The signed APK passed 16 KB alignment, size and CRC checks across all 1,365 entries. It contains the v1.6.0 offline notes, both public deployment settings and the notification permission. R8 retained the Room constructor for scheduled backups.

**Upgrade guidance** · Recommend a verified folder export and keep the original books separately. Install in place. Online sync is optional. Startup trims old temporary files. **Reduce book storage** checks old chapter files on request. **Link existing books** separately replaces private originals with access to matching local files.

### Signed upgrade and storage measurements

On a read-only Android API 37 x86-64 emulator, installing v1.6.0 over signed v1.5.0 kept Android app ID 10236 and the first install time. The installed APK matched the checksum above. The test TXT reopened at **5%** with its chapter bookmark at **5%**. Sirum recognized the previous backup folder. A restore preview counted the two books and one bookmark. No restore or sync was needed. **About → Last release notes** displayed v1.6.0.

| Two-book library | Private book folders | Installed app and data |
| --- | ---: | ---: |
| v1.5.0 after opening the illustrated EPUB | 517.5 kB | 100.4 MB |
| v1.6.0 before manual cleanup | 517.5 kB | 100.7 MB |
| After **Reduce book storage** | 284.7 kB | 100.4 MB |
| After **Link existing books** | 0 B | 100.1 MB |
| After **Clear temporary files** | 0 B | 99.4 MB |

The storage check reported **232.9 kB** reclaimed. Linking accepted both originals, skipped an unrelated EPUB and removed the private book copies. Android delivered completion notifications for both actions. After a cold restart the TXT still showed the same passage and bookmark, and the illustration rendered from the linked EPUB.

Values are rounded independently. These two synthetic books had no stored covers. The originals still occupy space outside Sirum. The final total included a 95.0 MB installation, 852.0 kB of user data and 3.5 MB of cache. Library size, Android overhead and cache growth can push the total over 100 MB.

### Startup and import checks

The first launch after upgrading stayed on the splash screen until a relaunch. No app crash appeared in the Android crash log. Repeated cold starts and a second install of the same v1.6.0 APK opened normally. The cause remains unconfirmed. Check the first launch over v1.5.0 on a physical device before publication.

Rescanning the original folder reported two duplicates, one new linked EPUB and zero failures. Android displayed **Import finished**. The new 12-section EPUB opened after another cold start.

**Distribution** · Built and signed locally. Publication, the live updater and Google sign-in against the hosted service are separate checks.

## v1.5.0 signed Android build

**Version code 8** · Original package `com.jethan44.sirum` · [Release summary](./development-progress.md#v150-android-release) · [Reader Guide](../guide/reader-guide.md#updating-on-android)

| Signed APK | Verified value |
| --- | --- |
| File | `sirum-1.5.0.apk` |
| Size | **55,030,928 bytes** · 77,992 bytes larger than v1.4.0 |
| SHA-256 | `dee8e07e195197b1f3efad985b9b67b5cdffa9321068d4d35b52109c3a0802e9` |
| CPU architectures | ARM and x86, each in 32-bit and 64-bit variants |

**Package checks** · The production certificate, original package ID, 16 KB alignment and all 1,364 archive entries passed verification. The packaged changelog matches the Markdown source. The optimized app retains the Room constructor required for WorkManager.

**Upgrade test** · Updating a signed v1.4.0 emulator installation kept the same Android app ID and first installation time. The installed APK matched the checksum above. The TXT reopened at **5%** and its bookmark remained at **5% of the chapter**. **About → Last release notes** showed v1.5.0.

### Storage and launcher checks

| Two-book test library | Before compression | After compression |
| --- | ---: | ---: |
| Original copies | 284.7 kB | 284.7 kB |
| Extracted illustrations | 228.7 kB | 0 B |
| Chapters, covers and fonts | 114.4 kB | 4.2 kB |
| **Total book folders** | **627.7 kB** | **288.8 kB** |

These rounded values come from a synthetic TXT and a one-chapter illustrated EPUB imported on v1.4.0. **Clear temporary files** separately reduced the reported cache by 327.7 kB. Reopening the EPUB restored and displayed the illustration, so the immediate reduction can shrink as you read. Savings depend on each library.

### Reader and library checks

- Searching the compressed TXT for **Paragraph 87** opened the correct passage with a visible temporary highlight.
- Saving a highlight and toggling **Hide highlight** and **Show highlight** in Contents hid and restored its excerpt.
- A book dragged into the first slot stayed there after a cold restart. The emulator crash log was empty.
- Android registered **Sirum Library** and created two dynamic shortcuts when **Show book titles** was enabled. Switching it off removed both shortcuts. The emulator also opened Sync and the appearance previews.

**Deployment** · This is a locally prepared build. Check [Google sign-in and sync](./cloud-sync.md) against the intended service before announcing cloud availability.

## v1.4.0 signed Android build

Android version code **7** keeps the original package `com.jethan44.sirum`. Install over v1.3.1 using **Update**. The separate v1.3.0 installation retains its own data. [Release notes](https://github.com/Jethan-B4/Project-Sirum/blob/e27c5e5f6335a5dd2165b9a3530dc464a2617d2e/docs/changelog-v1.4.0.md) · [Reader Guide](../guide/reader-guide.md#updating-on-android)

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

The [1.0.0 APK](../releases/android/sirum-1.0.0.apk) weighs **51,257,109 bytes**. Its file SHA-256 is `3e5c89045068e42c198d52a4603b9909d67cf6ac8704b7d35399d962d8f0ae2d`. Compare this value with `Get-FileHash releases/android/sirum-1.0.0.apk` to verify a copy.

The first APK is tracked for historical reasons. **Later APKs** stay in the ignored releases/android folder and are attached to GitHub Releases separately. The EAS upload excludes this folder.

## Build and package the APK

Follow the [build and packaging guide](./building-and-packaging.md) for the Windows toolchain, validation commands, signing and upgrade check.

## Publish through GitHub

1. Push the reviewed release commit and its version tag (for example `v1.11.0`).
2. Create a GitHub Release for that tag. Attach only the universal signed APK, use the versioned Markdown changelog as the description, and mark the stable release **Latest**. The update prompt and **About → App updates** display the same formatted notes. To publish v1.11.0 with an authenticated GitHub CLI, run

   ```sh
   gh release create v1.11.0 releases/android/sirum-1.11.0.apk --repo Jethan-B4/Project-Sirum --verify-tag --latest --notes-file docs/changelog-v1.11.0.md
   ```

   The updater matches the APK by filename and tagged download URL, and verifies its digest. Verify the sole APK’s name, size and SHA-256 against this record. [GitHub Releases API](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)
3. From v1.10.0, install the offered update. Check that Android updated the existing installation and reopen a book to verify its saved position and bookmark.

Checks run when the standalone Android app starts and when the user taps the settings button. Users can dismiss the prompt, continue reading offline, or retry an interrupted download. The updater only opens files matching the expected GitHub asset URL, size and SHA-256. Android verifies the package signature before replacing the installed app. To roll back a faulty release for devices that already installed it, publish a corrected build with higher version numbers.
