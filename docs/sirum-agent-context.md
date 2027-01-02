# Sirum agent context

[Build and release](#8-build-and-release-only-when-asked) · [Latest checks and workspaces](#9-testing-notes) · [Open items](#10-gotchas-and-open-items)

## 1. Snapshot

**Sirum** is JB Barcenas’s offline reader for Android. It opens EPUB, TXT, Markdown and unlocked PDF files. Check the working tree and recent commits before resuming. The dated entries below preserve past decisions and test evidence.

| Area | Current reference |
| --- | --- |
| **Signed build** | [v1.11.0](./android-releases.md#v1110-signed-android-build) · code 18 · original package `com.jethan44.sirum`. The v1.3.0 reader remains separate. |
| **Repository** | [Project Sirum](https://github.com/Jethan-B4/Project-Sirum) · develop on `testing`, publish reviewed releases on `master` when requested. |
| **Runtime** | Expo 58.1.5, React Native 0.88.2, Expo Router 58.1.2, NativeWind v4, SQLite, TypeScript and Node 24. EPUB parsing uses fflate, fast-xml-parser and htmlparser2. |
| **Environment** | Windows and PowerShell. Find test books and references in `local/`. Use a short path for native builds. |
| **User features** | [Reader Guide](../guide/reader-guide.md) · [Current changes](./development-progress.md#v1110-release-checks) · [Optional Google sync](./cloud-sync.md) |
| **Distribution** | The updater reads the latest stable GitHub release. [Publication instructions](./android-releases.md#publish-through-github) |

**Pre-build review** · Check [verification and remaining device work](./development-progress.md#pre-build-review-after-v1100). Profile loads one five-book page at a time. Preserve the distinction between legacy completion labels and explicit 0% or 100% marks in both restore and sync. Book covers share the photo picker and allow a portrait crop or the full image. Keep the deployed backup format and migrations unchanged for these changes.

**v1.11.0** · Rebuild the development client for Expo ImagePicker. Check [photo cropping, profile books and animated themes](./development-progress.md#photo-cropping-profile-books-and-animated-themes). The completion commands now move progress to 100% or 0% after confirmation. Keep existing labels and positions intact on upgrade. Local profile and theme preferences are intentionally absent from the backup and sync allowlists. Check [development notes](./development-progress.md#profiles-appearance-and-reading-progress-after-v1100) and always optimize each integration before the next release build.

**v1.10.0** · The signed Android build includes the [Library, file opening and widget changes](./development-progress.md#library-and-android-integration-after-v191). Migration 007 stores completion labels independently of reading positions. Search the web for supporting ideas and verify them against primary sources and a small device before refining features.

## 2. Owner's working rules (follow these)

1. **Read the `.md` files first** (`AGENTS.md`, `README.md`, `docs/*.md`) before touching code.
2. **Never build, tag, or publish a release unless the owner says so.** Features are "development-only" until a release is requested ("Prep for release vX").
3. **Update docs after every change.** `README.md` stays public and general (what the app is, download, contact). Details and progress go in `docs/`, with public instructions in `guide/reader-guide.md` and implementation notes in `docs/development-progress.md` and `docs/building-and-packaging.md`.
4. Run `npx expo lint`, `npx tsc --noEmit`, and `node --test scripts/*.test.mjs` before calling a task done. Check on an Android emulator when a UI behavior can be checked.
5. Follow `AGENTS.md`: Expo APIs change per SDK, so read the versioned docs (`docs.expo.dev/versions/v58.0.0/`) before using an Expo or RN API. Use `npx expo install` for packages. Never hand-edit generated `android/` or `ios/`. Use `bunx` only if `bun.lock` exists.
6. The owner sends numbered change lists. Address every item, state how each was verified, and say plainly what could not be verified (no device, iOS, final visuals). Ask a short question only when a fact is truly missing (for example, the credited development location). The owner answered "just use the GitHub repository".
7. **Ship a single universal Android APK per release.** The owner wants about 50 MB or less for the installation itself. Keep all four supported CPUs. Measure the APK, installed app, data and cache separately. Do not produce or publish CPU-specific builds unless the owner changes this decision.
8. Always search the web for relevant references and supporting ideas when refining features, UI and user documentation. Compare those ideas with the actual app on a small screen and at 140% text size. Verify API versions and platform limits against current primary sources. Prefer official platform and accessibility guidance, link the relevant sources in the development notes and record intentional differences.
9. Always optimize each integration for the next release. Reuse shared controls and existing icons, avoid unnecessary dependencies and repeated work, test affected flows at 360 dp and 140% text, and record remaining checks in the build notes. Optimize visual sizes independently of touch targets and check long-press labels near screen edges and inside modals. Keep release builds and publication separate until requested.
10. UI details the owner cares about: compact and consistent controls, theme-aware colors, press and hold feedback, responsive layouts (small screens and 140% text), reduced-motion support, and smooth transitions.

**Upgrading to v1.9.1** · Recommend a folder export in Settings → Backups. Keep the original installation. **Reduce book storage** is optional for older extracted imports. [Upgrade instructions](../guide/reader-guide.md#updating-on-android). The local **/spine** and **/source** directory suffixes are source-reading markers. Do not assume each document has extracted text files. Preserve local chapter offsets when changing backup or sync code. The native Android module now also owns persisted file access, shortcut artwork and system notifications. Test these features with a native build.

Sirum includes persistent import history, storage measurements and local reading-data backups. A dedicated backup directory is selected on the first export or in Settings. Its path and detected backup files are available under Settings → Backups. The versioned format matches reimported books by content hash. See the [reader guide](../guide/reader-guide.md#import-history-storage-and-backups).

## 3. Docs map

| File | Purpose |
|---|---|
| `AGENTS.md` | Expo rules for agents |
| `README.md` | Public overview, download, contact only |
| `docs/offline-reader-dev-plan.md` | Original plan, decisions, milestones |
| `docs/development-progress.md` | Dated change log of what is built or unreleased |
| `guide/reader-guide.md` | User-facing reader instructions |
| `docs/building-and-packaging.md` | Android build, sign, verify, and upgrade-test steps |
| `docs/android-releases.md` | Release identity, signing continuity, GitHub publishing |
| `docs/changelog-v1.9.1.md` | Current Android release notes and instructions for existing installations |

## 4. Code map (key files)

- **Routes/chrome:** `src/app/_layout.tsx` (transitions), `src/components/chrome/app-bar.tsx`, `src/components/ui/` (`book.tsx`, `controls.tsx`, `sheet.tsx`, `ChoiceDropdown.tsx` overlay dropdown for 4+ options, `ContentTransition.tsx` skeleton-to-content crossfade, `ReadingDimmer.tsx`).
- **Library:** `features/library/` (`LibraryScreen`, `HistoryScreen`, `ImportScreen`, `importer.ts`, `EntryView.tsx` Book/File view, `BookSelection.tsx`, `SelectionTools.tsx`, `removeFiles.ts`).
- **Import/EPUB:** `formats/epub/` (`importEpub.ts`, `chapterHtml.ts`, `publisherStyle.ts`, `navigationCache.ts` with a presentation cache version, `archiveSafety.ts`), `formats/types.ts`, TXT/Markdown adapter in `formats/txt/` (`importTxt.ts` and `readText.ts`).
- **Reader:** `features/reader/` (`ReaderScreen`, `ChunkedChapter`, `BookPassage`, `DisplayPopup`, `ReadingStyleEditor`, `ReadingThemePicker`, `ColorChannels`, `themeColor.ts`, `HeaderDivider`, `ContentsPanel`, `textSelection.ts`, `useReadingFont.ts`, `useReaderBrightness.ts`, `brightnessSession.ts`, `useSwipeTurn.ts`). Position math in `src/text/` (`chunk.ts`, `position.ts`).
- **Settings:** `features/settings/` (`SettingsProvider`, `SettingsHubScreen`, `settingsSearch.ts`, `SettingsPage`, `Appearance`, `Library`, `Reader`, `Category`, `Help`, `About` settings). Keys, types, and defaults in `src/lib/settingsKeys.ts`.
- **Updates:** `features/updates/` (`githubRelease.ts`, `ReleasePanel.tsx`, `ReleaseNotes.tsx` shared Markdown renderer for release notes and the offline Reader Guide, `AppUpdates.android.tsx` and `AppUpdates.tsx`).
- **Data:** `src/db/` (`client.ts`, `repositories/` including `documents`, `progress`, `categories`; `migrations/` 001 init, 002 formats and chapters, 003 covers and import log, 004 library categories, 005 import filename kept on device, 006 history visibility).
- **Scripts:** `scripts/` has regression tests (`reader-regressions`, `github-release`, `library-removal`, `history-management`), `sign-android-release.ps1`, `windows-android-link.gradle`, and `check-package-size.mjs` (100 MB limit).

## 5. What is built (behavior worth knowing)

- **Library** · Grid and list, 2 to 4 columns, search, filters, sort, recent vs fixed order. **All** stays first. **Add to** keeps memberships. **Move to** replaces them and requires a custom source. The selection sheet can create and assign a category together. Hold a tab to reorder it or use the handles in Settings → Categories. Keep the tap-to-position alternative. Covers fill the frame by default. Settings can hide format badges, titles and progress.
- **Bulk selection (Library, Import review, Categories, History)** · Use Select all, Unselect all and More. Invert selection lives under More and respects the current search. Clearing the last choice keeps selection open. Holding a toolbar icon shows a label and releasing the hold must not trigger the action.
- **Removal semantics:**
  - **Library:** remove with Undo, or permanently delete (optionally the matching original in a user-chosen folder, hash-checked).
  - **Order of operations:** the SQLite removal commits first, then files are deleted, so a DB failure leaves everything retryable. Known gap: if the app dies after the commit but before the original is deleted, the external file stays.
  - **Category:** removing from the category only is the default and priority.
  - **History:** "Hide from history" keeps progress and annotations. "Erase reading data" clears progress, bookmarks, highlights, and notes but keeps the book.
- **Import** · ScanOptions has two swipeable pages with one file type filter under More. ImportScreen owns the preset and active page across reviews. The manual picker stays independent. **Add to library** sits beside the selected count in the footer. The view icons share the header with Close and the file count. More opens file search. Hold a row to reorder outside search. The Android picker passes the content URI straight to the importer. EPUB 2 NCX with the DAISY DOCTYPE is recognized locally, and new imports read the package index without generating chapter files.
- **Reader:**
  - **Style model:** publisher formatting first (spacing, margins, font); `reader.style` plus per-book overrides. EPUBs with no stylesheet use a half-em paragraph gap (Lithium reference). A per-book paragraph-spacing adjustment defaults to 0 (Aa, Layout, Paragraphs).
  - **Chapter header divider:** Book, Inset (80% of the reading column), Edge to edge, None. A toggle enables customization, with space above and below.
  - **Progress:** gradual through the last screenful. The Next Chapter footer adds no distance. Next Chapter is a compact underlined link in the reading style. Saved positions are anchored to text offsets.
  - **Themes:** checked swatches plus a color picker (hex paste via `expo-clipboard`, color square, RGB sliders, opacity). Fonts preview in their own typeface (Lato, Literata, Atkinson Hyperlegible, and others).
  - **Brightness:** manual 1 to 100%, with an extra dimming layer below 10%. **Auto** releases the override to the device. It samples device brightness on open and ramps to the saved level, and releases on blur, backgrounding, and exit.
  - **Also present:** highlights and notes with handles, search, contents panel (Contents, Annotations, Bookmarks), image zoom and save, swipe chapter turns, and a Back history stack.
- **Settings:** searchable hub with logo and version. When changing section and option titles, update `settingsSearch.ts` to keep search destinations and nested groups aligned. Detail pages hide the bottom bar. Dropdowns are used for 4+ choices. Help (four swipeable FAQ pages and onboarding replay) and About (developer credit, GitHub profile, repo, issues, downloads, App updates). Screen and reader transitions have separate choices. Loading animation is a separate Appearance setting. All respect reduced motion.
- **Updates:** the standalone Android app checks the latest GitHub release at launch and from About. It verifies the asset's size and SHA-256, then hands the APK to Android. The update prompt and About share one Markdown renderer. Release notes fall back to the bundled versioned changelog offline, and cached notes from an older version must not override it. In Expo Go, About still shows the check and notes, but APK install is production-Android only.
- **Settings keys (see `settingsKeys.ts`):** `device.*` keys are device-local and never sync (`navMode`, `libraryLayout`, `viewMode`, `gridSize`, `showBadges`, `showDetails`, `showFormatBadge`, `showProgressBadge`, `libraryProgress`, `coverFit`, `theme`, `accent`, `appFont`, `scrollbars`, `motionTiming`, `motionStyle`, `readerBrightness`, `searchHistory`, `importMethod`, `onboardingSeen`). Others include `library.orderMode`, `library.sort`, `library.sortDirection`, `library.filters`, `reader.style`, `reader.percentageMode`, `reader.highlightStyle`, `reader.edgeTaps`, `reader.nextChapterButton`, and `reader.book.<id>`.

## 6. Request history (outcomes)

| # | Request | Outcome |
|---|---|---|
| 1 | Update popup with release notes; hide bottom nav in settings sub-pages; logo and version in Settings; fix EPUB manual import; bulk selection; chapter divider; packaging guide | Done and verified (lint, tsc, 42 tests, host integration run of the Overgeared EPUB: 2,062 entries, 24,596,948 UTF-16 units, Android picker import). Deletion-order bug found and fixed (44 tests). |
| 2 | Selection icon changes and long-press labels; publisher spacing; divider margins; Next Chapter button; progress jump | Done (46 tests). On-device gesture check was pending. |
| 3 | Paragraph spacing per the Lithium reference plus a user adjustment; brightness lifecycle | Done. Emulator: 23 px vs 111 px gap; override released on Home and Recents. iOS needs a device. |
| 4 | Dropdowns for 4+ options; more fonts; Book/File view; selection in Category and History; exit animation and skeletons; update check visible in Settings; Help | Done (50 tests). The update check had been hidden in development; fixed. |
| 5 | **v1.1.0 prep and build:** full-screen skeletons with crossfade; developer credit and links; brightness baseline; changelog; build | Built, signed, and upgrade-tested over 1.0.1 (position and bookmark kept). 51 tests. GitHub publish pending. |
| 6 | Make the changelog comprehensive | Done (docs only). |
| 7 | Patch: color swatches and a custom-color picker; font previews; darker brightness; overlay dropdowns | Done, unreleased (52 tests). |
| 8 | Patch: hex paste, color square, opacity; 1% brightness and Auto; shared Markdown release notes; slim README | Done, unreleased (54 tests). |
| 9 | Patch: library progress options (badge, bar, both, none); fix color-square drag past the edge | Progress options wired into both layouts (56 tests). See below. |

## 7. Request 9 verification completed (2026-12-10)

- Android Expo Go verified that the portrait color square filled 996 of 1,080 screen pixels and tracked a continuous drag past both horizontal edges and back to the center.
- The emulator displayed each of the four library progress choices after selection. Code review and regression tests confirmed the legacy badge fallback and the priority of an explicit new choice. Expo lint, TypeScript and all 56 tests passed. [Development progress](./development-progress.md)

## 8. Build and release (only when asked)

Follow the [build and packaging guide](./building-and-packaging.md) for EAS or local Windows packaging, signing and verification. Release APKs use `sirum-<version>.apk` regardless of the Android application ID.

The owner requested a local signed **v1.11.0** build. Publish only on request, using the [versioned release notes](./changelog-v1.11.0.md). Keep public instructions in the [Reader Guide](../guide/reader-guide.md).

## 9. Testing notes

### v1.11.0 Android release

The signed universal APK is `releases/android/sirum-1.11.0.apk` (code 18). [Release record and SHA-256](./android-releases.md#v1110-signed-android-build) · [Verification notes](./development-progress.md#v1110-release-checks). The Windows build log is `C:/sr1110/build-1.11.0.log`. The 45.79 MB download measured 80.7 MB installed on API 37 x86-64. A 20% EPUB position with a legacy finished label survived the update. Rerun `node scripts/check-android-update.mjs 1.10.0` with both APKs present before publication.

### v1.10.0 Android release

The signed universal APK is `releases/android/sirum-1.10.0.apk` (code 17). The API 37 x86-64 upgrade preserved four linked books, reading data, notes and preferences. The download is 45.64 MB and the installation measured 80.4 MB. Check the [release record and digest](./android-releases.md#v1100-signed-android-build) and [verification notes](./development-progress.md#v1100-release-checks). The Windows build log is `C:/sr1100/build-1.10.0.log`. Keep the local release and signing credentials separate from development.

### Release preparation after v1.9.1

Use the [December 30 checks](./development-progress.md#release-preparation-after-v191) and [packaging checklist](./building-and-packaging.md#during-development). The disposable x86-64 debug workspace was `C:/sr191review`. Refresh from the current source before reuse. The latest JavaScript ran from the main checkout via Metro. If Metro returns 403 for the emulator host alias, use `adb reverse tcp:8081 tcp:8081` on the target emulator and set the debug server to `127.0.0.1:8081`. Keep the live release workspace separate.

### v1.9.1 Android release

Signed universal `releases/android/sirum-1.9.1.apk` uses code 16. The 45.55 MB download measured 80.3 MB installed on API 37 x86-64. The v1.9.0 upgrade retained the linked library, progress, bookmark, annotated highlight and backup destination. Exit via the reader toolbar arrow when recording a baseline position. Android Back can retrace a chapter jump. See the [release record](./android-releases.md#v191-signed-android-build), [verification notes](./development-progress.md#v191-release-checks) and `C:/sr140/build-1.9.1.log`. Publication is pending.

### v1.9.0 Android release

Signed universal `releases/android/sirum-1.9.0.apk` uses code 15. On API 37 x86-64, the download was 45.83 MB and installation measured 80.6 MB. The signed v1.8.3 upgrade and backup comparison passed. See the [release record](./android-releases.md#v190-signed-android-build) and [build guide](./building-and-packaging.md#universal-apk-and-installed-size). The build log is `C:/sr140/build-1.9.0.log`. Keep signing local and publication separate.

### v1.8.3 Android release

Signed local build `releases/android/sirum-1.8.3.apk` uses the original package and code 14. The 46.92 MB download measured 81.7 MB installed on Android API 37 x86-64. The log is `C:/sr140/build-1.8.3.log`. See the [release record](./android-releases.md#v183-signed-android-build) and [versioned changelog](https://github.com/Jethan-B4/Project-Sirum/blob/02db2b842fda6a4d0c4fdd2d3da54642f0f5b45b/docs/changelog-v1.8.3.md). For local press feedback changes, check the shared `RippleButton` and `IconPressable` alongside `scripts/ripple.test.mjs`. Compare a held icon and pill with their idle states, check an off-center tap and swipe cancellation, and preserve hit areas and long-press callbacks.

### Interaction changes in v1.8.3

See [the development log](./development-progress.md#interaction-patch-after-v182). The guide, manual confirmations, paged lists, annotation previews and motion controls changed. Keep the screen and reader choices separate. Legacy lazy values resolve to Fade without rewriting the database. The loading animation preference is device-local and included in folder backups.

### v1.8.2 signed release

**Local release** · `releases/android/sirum-1.8.2.apk` · code 13 · `testing` at `56ed880` plus release changes. See the [release record](./android-releases.md#v182-signed-android-build) for the checksum and signed upgrade checks. The universal download is 46.91 MB. The installation measured 81.6 MB on API 37 x86-64. The 50 MB installation target remains open. Build log at `C:/sr140/build-1.8.2.log`.

Before changing restore, check that book IDs are translated before comparing settings. Repeated restores should preserve timestamps and dirty flags on identical preferences. The storage view is device-local and included in folder backups. The [sync notes](./cloud-sync.md#smaller-downloads-and-batched-merges-in-v182) explain when progress can be downloaded separately. Authenticated cloud performance still needs measurement.

### Patches included in v1.8.2

See [highlights and offline help](./development-progress.md#highlights-and-offline-help-after-v181). Keep the Markdown guide in the build workspace along with the current changelog. Both are embedded by `app.config.js` and checked before local signing. The highlight pop-up always displays saved notes. Only the Annotations panel has a disclosure preference. Keep the old boolean valid for existing backups. Drag both handles across paragraph boundaries, including past the opposite handle. When testing notes, compare line positions before and after saving a note, and test both the marker and highlighted text. Check Undo, short drags that return to rest, and diagonal throws separately. Confirm that changing search scope preserves chapter indices, that filtered file selection leaves hidden files alone and that a fast folder scan can finish before the foreground service starts.

See the [patch and verification](./development-progress.md#sync-storage-chapter-turns-and-widget-after-v181). Serve the working tree with Metro for current JS. Use an isolated emulator for widget placement, tap and opt-out checks. For a reverse chapter swipe, start inside the page to avoid the Android system Back gesture. Check `scripts/cloud-sync.test.mjs` and `scripts/reading-backup.test.mjs` before changing the snapshot fast path.

### v1.8.1 signed release

**Local release** · `releases/android/sirum-1.8.1.apk` · code 12 · built from `testing` at `83a7033` plus the release changes. See the [release record](./android-releases.md#v181-signed-android-build) for the checksum, signed upgrade and storage tests. The single universal APK is 46.89 MB. Android reported 81.6 MB for the installation on API 37 x86-64. Keep the 50 MB installed goal open. Build log at `C:/sr140/build-1.8.1.log`.

### v1.8.0 signed release

**Local release** · `releases/android/sirum-1.8.0.apk` · code 11 · built from `testing` at `b499d84` plus release changes. The [release record](./android-releases.md#v180-signed-android-build) includes checksums, in-place upgrade checks and measured installation sizes. Build logs are in `C:/sr140/build-1.8.0-final-<target>.log`. Only distribute the signed files from `releases/android/` after review and authorization.

Use a native build for PDFs, Android background work and installation measurements. A PDF uses one chapter row per page with a zero-based page number in `source_href` and a one-unit range. Keep Original out of text pagination. Native PDF text extraction is on demand. Use the stored chapter index for PDF highlights, since their page-local UTF-16 ranges can exceed the one-unit page slot. Search must never render page images. See the [reader patch](./development-progress.md#reader-patch-after-v180). Use the [development notes](./development-progress.md#v180-android-release) and [packaging guide](./building-and-packaging.md#universal-apk-and-installed-size). The v1.8.0 updater falls back to the universal APK when no CPU-specific files are uploaded. Subsequent versions request only the universal file.

### v1.7.0 signed release

**Local artifact** · `releases/android/sirum-1.7.0.apk` · code 10 · based on `testing` at `55f34b9` plus release changes. See [verification](./android-releases.md#v170-signed-android-build). Appearance offers eight palettes and nine languages. Keep `accentChoices` shared with backup validation. Use Node 24 for `node scripts/verify-migrations.js`.

The final incremental build log is `C:/sr140/build-1.7.0-final.log`. Include `src/features/library/importWriter.ts` when staging the source. Manual and scheduled exports share a device-specific filename. The Android document-provider writer and sync notifications require the native build. Old exports remain accessible. Manual sync still uses **reading_snapshots**. Check [the sync design](./cloud-sync.md#why-one-snapshot-per-account) before changing the schema. Language and Simplified History are device preferences. Keep user text out of the translation dictionary. Route timing uses Expo Router JS stacks, tabs and shared motion settings. Test both reader exit paths and system reduced motion.

### v1.6.0 signed release

**Local artifact** · `releases/android/sirum-1.6.0.apk` · code 9 · based on `testing` at `05615bf` plus the release changes. Follow the [release record](./android-releases.md#v160-signed-android-build) for the checksum, storage measurements and upgrade results. No tag or publication.

- The existing short-path workspace `C:/sr140` held the same dependency lock before the version bump. The source, module and runtime assets were checked against the repository. See `C:/sr140/build-1.6.0.log` for the offline Gradle build. Sign using the repository script. Keep signing materials out of the short-path workspace.
- The upgrade test uses an isolated, read-only Android API 37 emulator. The temporary helper is `%TEMP%/sirum-160-upgrade.py`. Repeat with the [packaging checklist](./building-and-packaging.md#check-installation-and-distribute). Use the APK installed over the previous release to check the saved position, old folder backup and in-place storage conversion. The first test emulator stalled in Android system services before the upgrade. A fresh read-only instance completed the test. Its first post-upgrade launch required a relaunch. Subsequent cold starts passed. Check on a physical device before publishing. The test emulator was closed. Leave existing workspaces and test files for the owner.
- Run lint, TypeScript and all 99 Node tests. For focused checks, run `node --test scripts/github-release.test.mjs scripts/source-book.test.mjs scripts/storage-maintenance.test.mjs scripts/reading-backup.test.mjs`.

### v1.5.0 signed release

**Local artifact** · `releases/android/sirum-1.5.0.apk` · code 8 · based on `testing` at `5e23ade`. See the [release record](./android-releases.md#v150-signed-android-build) for the checksum. No commit, tag, upload or cloud changes. TypeScript, lint and 88 tests passed.

| Location | Status |
| --- | --- |
| `C:/sr140` | Reused for **v1.5.0** with the same dependencies. The release workspace has since been reused for v1.6.0, v1.7.0, v1.8.0, v1.8.1, v1.8.2, v1.8.3, v1.9.0 and v1.9.1. The 1.4.0 logs and rejected startup build are historical. Never distribute the rejected APK. |
| `C:/sr140/build-1.5.0.log` | Successful offline Gradle build. The Room constructor survived R8. The signed APK in the repository is the distribution copy. |
| `%TEMP%/sirum150-*`, `SirumQA150.txt`, `Illustrated150.epub` | Disposable emulator logs, screenshots and two synthetic test books. Leave file cleanup to the owner. |
| Earlier workspaces | No changes to `C:/srbqa1`, `C:/sr120`, `C:/sr130` or `C:/sr130-native-before-131`. Their historical notes follow. |

**Efficient verification**

1. Run the three project checks. For a quick follow-up use `node --test scripts/github-release.test.mjs scripts/chapter-storage.test.mjs scripts/storage-maintenance.test.mjs`.
2. Use a dedicated read-only emulator. On v1.4.0 import the test files, save a TXT bookmark and record progress. Install v1.5.0 using `adb -s <serial> install --no-streaming -r releases/android/sirum-1.5.0.apk`. Compare package ID, installed SHA-256, first install time and reading data.
3. On `emulator-5594` the test book and bookmark both retained **5%**. The release notes opened correctly. Compressing the two test books saved 338.9 kB. Clearing temporary files saved another 327.7 kB of cache. The EPUB image returned on demand. Searching the compressed TXT for **Paragraph 87** landed at the marked match.
4. The signed app passed repeated cold starts, showed the Sync entry and theme previews, registered its widget and added then removed two launcher shortcuts. The highlight menu hid and restored the excerpt. A library drag persisted across relaunch. For emulator drags, keep the pointer down for 1.25 seconds before moving. The system drag command can move too early for the 850 ms hold. The dedicated read-only test emulator was closed after verification. Check actual widget placement on a physical device. Live Google OAuth, database isolation and two-device sync still need verification.

### Development checks before v1.5.0

- December 17 storage follow-up before packaging. The owner reported 876 MB of user data including 203 MB of cache, leaving roughly 673 MB outside cache. Installed version and the breakdown of that remainder are unknown. The updater has reused one APK path since v1.0.1. Upgrades can retain uncompressed book folders, old presentation fallbacks and temporary images. Preserve recoverable books and reading data.
- Android production startup runs offline cleanup. StorageFiles removes installers predating package installation and temporary picker, image processing and restore files older than a day. A successful image disk cache reset runs once automatically. The manual action repeats it. Storage usage shows cache separately, real book folder sizes and retained copies. Compression includes retained titles.
- TypeScript, Expo lint, 87 tests and 77 local links passed. Reused the existing `C:/srbqa1` module workspace for the successful debug AAR build, see `storage-check.log`. A host JVM fixture under `%TEMP%/sirum-post140-storage-*` checked measured bytes, expired files, recent files, unknown paths, book copies and a pending APK. This fixture is disposable. Leave deletion to the owner. No new app APK or install. Run `node --test scripts/storage-maintenance.test.mjs scripts/chapter-storage.test.mjs` for quick checks. For device QA, compare Storage usage before and after upgrading offline, clearing temporary files and compressing. Reopen an illustrated chapter, check notes and progress, and restore a removed book by importing the same original.

- Pre-release patch after `e27c5e5` on `testing`. Library drops reserve their slots until explicit refresh. Contents has a compact note button and a highlight toggle under More. Search results use reader typography and a temporary destination mark. Appearance has palette previews, dynamic Android colors, pure black, date and time formats, and adaptive navigation.
- The owner supplied `docs/sirum-supabase-schema.md`. Leave that file intact. Optional Google PKCE sign-in and manual two-way snapshot sync use the new migration `20261217000000_reading_snapshots.sql`. No live DB changes or Google account tests. Use [the setup guide](./cloud-sync.md) before testing. Cloud sync excludes device settings. Local folder backups remain available.
- Reused `C:\srbqa1` to compile the local Android module, with previous sources in `module-before-launcher`. `launcher-check.log` records the successful debug AAR build and app resource linking. Its old app APK still needs rebuilding to exercise widgets, shortcuts, dynamic color and duplicate image handling. The other isolated builds listed below were left alone. Owner handles cleanup.
- Lint, TypeScript, the Android JS export and 84 Node tests passed. Cases cover the Google S256 URL and callback with a simulated browser, interrupted SecureStore rotation, two-library SQLite merge, compression interruption, Unicode text, search offsets and persistent placements. On three local EPUB samples, a stripped-HTML text benchmark compressed 42.14 MB to 19.11 MB, with exact round trips. This is a text sample, not installed storage. The newer phone report is recorded above.
- A host JVM test ran the compiled Kotlin BookImages class with stub Android paths and JSON index. It freed a byte-identical 128 KiB entry, preserved a different same-sized entry and restored the first exactly. The test fixtures under `%TEMP%\sirum-post140-media-*` and the JS export `%TEMP%\sirum-post140-android-bundle` are disposable. No standalone app APK was produced. The older emulator checks below predate this patch.

- December 17 v1.4.0 completed on `testing` based on `ba17259`. The signed file is `releases/android/sirum-1.4.0.apk`. Verify it against the [release record](./android-releases.md#v140-signed-android-build). No tag or publication was requested. Lint, TypeScript and all 79 tests passed.
- Reuse `C:\sr140` for native checks after refreshing source changes. The successful build log is `build-1.4.0-room.log`. The first APK, `failed-startup-1.4.0.apk.rejected`, is a cleanup candidate. Never publish it. It crashed at WorkManager startup because R8 removed the Room constructor. The corrected rule in app.json preserves it. Check for `WorkDatabase_Impl: WorkDatabase_Impl()` in the release mapping folder’s `seeds.txt`, then cold-launch the signed APK.
- On read-only `emulator-5592`, direct upgrade from signed v1.3.1 (6) to v1.4.0 (7) kept `SirumReleaseQA140.txt` at 8% and its bookmark at 8%. To repeat on a fresh test instance, use `adb -s <serial> install --no-streaming -r releases/android/sirum-1.4.0.apk` over a seeded v1.3.1. Compare UID, first-install time, installed SHA-256 and both percentages. Open **About → Last release notes**. Avoid older helper scripts that uninstall the app before seeding.
- Rechecked `C:\sr120`, `C:\sr130`, `C:\sr130-native-before-131` and `C:\srbqa1`. All four remain alongside `C:\sr140`. See the uses and cleanup candidates below. Leave deletion to the owner.

- December 17 loading follow-up. Settings and the Import shell have their former placeholder wrappers commented out. The Import and Settings tabs mount eagerly. Import history queries on focus and shows its own placeholder, while review and results use virtualized lists. The category settings list still loads live category and book counts. For a quick UI check, switch between Settings and Import, then tap **Show more imports** in a history with at least nine entries. This patch uses the existing build inventory below.
- Host verification passed Expo lint, TypeScript, all 78 tests and the whitespace check. A targeted check compiled the three static screens and confirmed their loading wrappers were inactive. An in-memory SQLite check exercised empty history, an exact first page, more than one page, timestamp ties and the 200-record cap. Device interaction for this loading change remains unverified.

- December 17 verification on `testing`. Expo lint, TypeScript, all 78 Node tests and `git diff --check` passed. An Android screenshot confirmed the magnifier underlines the active character above the held word. Automated range tests cover a single character inside a word, proportional widths, combining marks and joined emoji. The emulator displayed both handles and the fine-adjustment controls. Repeated UI dumps timed out or returned the same excerpt after taps, so an end-to-end character-drag and nudge check is still open. For a quick physical-device check, hold a word, drag one handle inward, tap **Copy**, and compare the paste with the intended substring. Repeat with **Adjust range → One earlier / One later** and with a joined emoji. iOS and physical-device touch feel are unverified.

- December 16 follow-up on `testing` from `6e3d2d7`. The working tree implements character-level handles, a magnifier, independent annotation disclosures and defaults, anchored actions, per-book panel width and local or exported covers. TypeScript, lint and 78 automated tests passed during development. Export tests cover existing EPUB 2 covers, adding cover metadata to EPUB 3, and TXT conversion. Android interaction checks use Expo Go on `emulator-5586`, Metro on port 8093, and the existing QA book. Open the app at its root, then use More → Contents. The Library tab lives at the root.
- Android verified a saved note starts folded, expanding it survives folding its highlight, the More overlay preserves the row position, and a resized panel reopens at the chosen width with the default disclosures restored. The Android accessibility label for the grip includes its current width.
- Cover export passed through the Android image and folder pickers. On the QA emulator, the Catching Fire entry now uses the test icon. Its edited EPUB remains under `Documents/SirumReaderTest`. A separate ZIP reader validated all 66 entry CRCs and found the replacement 1024 × 1024 image at the OPF cover path. To repeat, select the image tile in the picker, choose the test folder, then use `adb pull` on the resulting EPUB. The tile’s preview icon opens the system photo viewer.
- Build inventory rechecked December 16. `C:\srbqa1`, `C:\sr120`, `C:\sr130` and `C:\sr130-native-before-131` are still present for the uses listed below. This follow-up created no isolated build. The owner handles cleanup.

- December 16 checkpoint. The reader interaction patch is in the working tree on `testing`, based on `e3b7db1`. Expo lint, TypeScript, all 74 automated tests and the whitespace check pass. Android Expo Go reported the status bar hidden during a passage highlight. Tapping Add a note focused the field, showed the system keyboard and accepted typed text. In Current chapter, a held Paged slider moved from page 4 to page 11 of 17 with different passage text before release. Three consecutive upper-right drags opened Contents with the toolbar hidden, visible and hidden again. Both fullscreen checks preserved the hidden status bar. The Library sheet grip expanded and returned to its original height. A selected search result opened Chapter 2.
- Current-chapter slider QA also confirmed visible passage movement in Scrolled and Continuous. Use a text-heavy chapter for this check. The book cover can occupy a single screen. For Expo Go touch tests, disable the element inspector first. Its blue selection rectangle and component breadcrumb can intercept taps even when Android's accessibility tree lists ordinary result rows.
- Android Auto flow on the portrait emulator also passed a whole-book scrub. While the thumb was held, the label and passage changed from Chapter 6 at 23% to Chapter 17 at 61%. To disable an active inspector, open the Expo Go developer menu and choose **Toggle element inspector**. The automated tests cover page boundaries, early search delivery, cancellation and decimal size units.
- For the Android note check, reuse the December 16 Metro session setup on port 8093, the imported Catching Fire EPUB and the local `%TEMP%\sirum-fresh-note-check.py` helper. From a cold start, the field had focus and the keyboard was visible in both orientations. In portrait Save ended at y=961 and the keyboard began at y=1517. In landscape Save ended at y=354 and the keyboard began at y=394. This run used Expo Go and produced no isolated build. Remaining device checks include iOS interaction, physical-device animation smoothness, Back after a whole-book scrub and reversing a sheet drag during its snap.
- Isolated Windows builds checked on December 14. `C:\srbqa1` has a native debug APK for storage and backup QA. Its local Kotlin module predates `readerEdge`, so refresh its source and rebuild debug before checking Android's system Back exclusion. `C:\sr120` and `C:\sr130` still contain release APKs for the original v1.2.0 and v1.3.1 upgrade test. `C:\sr130-native-before-131` is the older generated Android tree with a v1.3.0 transfer APK. Keep the release pair for upgrade comparisons. The old transfer tree is a cleanup candidate once migration testing is finished. The owner handles deletion.
- For reader-only checks, reuse the imported Flow Sample or Overgeared on the QA emulator and serve this checkout with Metro. Check the serial with `adb devices` first. The local `%TEMP%\sirum-reader-flow-qa.py` helper targets `emulator-5586` explicitly. Verify the dev client or Expo Go is loading the current bundle before interpreting results. An embedded APK alone exercises its older JS. Native system gesture exclusion requires a build containing `readerEdge`.
- **Commands:** `npx expo lint`, `npx tsc --noEmit`, `node --test scripts/*.test.mjs`.
- **Regression anchor:** the Overgeared EPUB (`/local/9kafe_com-overgeared-c1-c2059.epub`) must import with 2,062 entries and 24,596,948 UTF-16 units. A host integration run uses the real importer with SQLite and filesystem adapters.
- **Android QA:** emulator AVD `Medium_Phone_API_37.0` (port 5562) running Expo Go. Helper scripts lived in `%TEMP%`, not the repo. UI automation sometimes returns no view hierarchy or times out.
- **Reference images in `/local`:** `reference_chapterHeaderDivider`, `reference_spacing_lithium`, `reference_spacing_sirum`, `reference_readingStyleEditor`.

## 10. Gotchas and open items

- Windows long or space-containing paths break native builds. Use a short path for releases.
- NativeWind's CSS interop registers a deprecated `ImageBackground`. An npm postinstall patch removes it, so recheck it when upgrading.
- EPUB presentation data is cached with a version number. Changing extraction or presentation rules requires bumping it. Offsets must stay stable, so rerun the Overgeared check.
- Expo Go is not the production app. Update installation and some native behavior only work in the signed APK.
- **Open** · Check a physical Android device, iOS behavior, live Google authentication, cross-account database isolation and two-device sync. Review dependency updates separately from release packaging.
