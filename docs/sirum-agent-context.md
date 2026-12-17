# Sirum: Agent Context (compact)

Condensed from a 2.7 MB Codex session log (17 user prompts, 2026-12-06 to 2026-12-09). It tells a new agent what the project is, how the owner works, what is built, what is in flight, and what to avoid. **The repo and `docs/` are the source of truth.** Verify anything here against `git status`, `git log`, and the code before relying on it. The log only captured some patches and ended mid-task (see section 7).

## 1. Snapshot

- **App:** Sirum, an offline EPUB and TXT reader for Android. Developer: JB Barcenas. Repo: `github.com/Jethan-B4/Project-Sirum`.
- **Stack:** Expo SDK 58 (pinned 58.1.0; 58.1.1 is available), React Native, Expo Router (`src/app/`), NativeWind v4, SQLite (`expo-sqlite`), TypeScript, Node 24. Pure-JS EPUB parsing (`fflate`, `fast-xml-parser`, `htmlparser2`). Optional Google sign-in and snapshot sync now have a [setup guide](./cloud-sync.md).
- **Environment:** Windows and PowerShell. Reference images and the test book are in `/local`.
- **Prepared locally** — v1.4.0, Android code 7, package `com.jethan44.sirum`. Signed and verified over v1.3.1. The tagged v1.3.0 reader remains separate. [Android release record](./android-releases.md#v140-signed-android-build)
- **Branches:** development happens on `testing`. Publish the reviewed release source on `master`. Local Windows packaging uses a short path such as `C:\sirum`.
- **Update availability:** The existing update prompt uses the latest stable release on GitHub. [Publication instructions](./android-releases.md#publish-through-github)

The 2026-12-11 development patches add a live welcome tour, custom chapter dividers, a compact reader editor and animated loading placeholders. The December 12 patch lets a continuous hold on a Library or History book transition from selection to dragging. Neighbors shift during hover. The post-v1.4.0 patch keeps manual placements until an explicit refresh. The shared sheets resize from their handles, and reader chrome controls status-bar visibility. See [development progress](./development-progress.md) and the [reader guide](../guide/reader-guide.md) for the current behavior.

The latest December 12 work also covers the dropdown opening flash, theme-aware scroll indicators, Google Search and installed highlight actions. Native app discovery lives in `modules/sirum-text-actions`. The reported Scan Now crash stopped occurring on the owner’s device and did not reproduce in the Android emulator. See the latest entry in [development progress](./development-progress.md).

The December 14 reader patch adds viewport pagination, continuous chapter scrolling and a top-toolbar Contents gesture. History offers chronological ordering and Library remembers the active category. Android's toolbar exclusion uses the local native module and requires a new development build for device testing. [Development notes](./development-progress.md)

## 2. Owner's working rules (follow these)

1. **Read the `.md` files first** (`AGENTS.md`, `README.md`, `docs/*.md`) before touching code.
2. **Never build, tag, or publish a release unless the owner says so.** Features are "development-only" until a release is requested ("Prep for release vX").
3. **Update docs after every change.** `README.md` stays public and general (what the app is, download, contact). Details and progress go in `docs/`, with public instructions in `guide/reader-guide.md` and implementation notes in `docs/development-progress.md` and `docs/building-and-packaging.md`.
4. Run `npx expo lint`, `npx tsc --noEmit`, and `node --test scripts/*.test.mjs` before calling a task done. Check on an Android emulator when a UI behavior can be checked.
5. Follow `AGENTS.md`: Expo APIs change per SDK, so read the versioned docs (`docs.expo.dev/versions/v58.0.0/`) before using an Expo or RN API. Use `npx expo install` for packages. Never hand-edit generated `android/` or `ios/`. Use `bunx` only if `bun.lock` exists.
6. The owner sends numbered change lists. Address every item, state how each was verified, and say plainly what could not be verified (no device, iOS, final visuals). Ask a short question only when a fact is truly missing (for example, the credited development location). The owner answered "just use the GitHub repository".
7. UI details the owner cares about: compact and consistent controls, theme-aware colors, press and hold feedback, responsive layouts (small screens and 140% text), reduced-motion support, and smooth transitions.

The development branch adds persistent import history, storage measurements and local reading-data backups. A dedicated backup directory is selected on the first export or in Settings. Its path and detected backup files are available under Import and storage. The versioned format matches reimported books by content hash. See the [reader guide](../guide/reader-guide.md#import-history-storage-and-backups).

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
| `docs/changelog-v1.4.0.md` | Current Android release notes and instructions for existing installations |

## 4. Code map (key files)

- **Routes/chrome:** `src/app/_layout.tsx` (transitions), `src/components/chrome/app-bar.tsx`, `src/components/ui/` (`book.tsx`, `controls.tsx`, `sheet.tsx`, `ChoiceDropdown.tsx` overlay dropdown for 4+ options, `ContentTransition.tsx` skeleton-to-content crossfade, `ReadingDimmer.tsx`).
- **Library:** `features/library/` (`LibraryScreen`, `HistoryScreen`, `ImportScreen`, `importer.ts`, `EntryView.tsx` Book/File view, `BookSelection.tsx`, `SelectionTools.tsx`, `removeFiles.ts`).
- **Import/EPUB:** `formats/epub/` (`importEpub.ts`, `chapterHtml.ts`, `publisherStyle.ts`, `navigationCache.ts` with a presentation cache version, `archiveSafety.ts`), `formats/types.ts`, TXT importer.
- **Reader:** `features/reader/` (`ReaderScreen`, `ChunkedChapter`, `BookPassage`, `DisplayPopup`, `ReadingStyleEditor`, `ReadingThemePicker`, `ColorChannels`, `themeColor.ts`, `HeaderDivider`, `ContentsPanel`, `textSelection.ts`, `useReadingFont.ts`, `useReaderBrightness.ts`, `brightnessSession.ts`, `useSwipeTurn.ts`). Position math in `src/text/` (`chunk.ts`, `position.ts`).
- **Settings:** `features/settings/` (`SettingsProvider`, `SettingsHubScreen`, `SettingsPage`, `Appearance`, `Library`, `Reader`, `Category`, `Help`, `About` settings). Keys, types, and defaults in `src/lib/settingsKeys.ts`.
- **Updates:** `features/updates/` (`githubRelease.ts`, `ReleasePanel.tsx`, `ReleaseNotes.tsx` shared Markdown renderer, `AppUpdates.android.tsx` and `AppUpdates.tsx`).
- **Data:** `src/db/` (`client.ts`, `repositories/` including `documents`, `progress`, `categories`; `migrations/` 001 init, 002 formats and chapters, 003 covers and import log, 004 library categories, 005 import filename kept on device, 006 history visibility).
- **Scripts:** `scripts/` has regression tests (`reader-regressions`, `github-release`, `library-removal`, `history-management`), `sign-android-release.ps1`, `windows-android-link.gradle`, and `check-package-size.mjs` (100 MB limit).

## 5. What is built (behavior worth knowing)

- **Library:** grid and list, 2 to 4 columns, search, filters, sort, recent vs fixed order, categories (**All** is built in; **Add to** keeps memberships, **Move to** replaces them). Covers fill the frame by default (cover fit setting). Settings hide format badges, titles, and progress.
- **Bulk selection (Library, Import review, Categories, History):** long-press to select. Toolbar icons: checked box = Select all, empty box = Invert, box with X = Unselect all. The upper-left X or device Back closes the toolbar. Clearing the last selection does not close it. Holding an icon shows a label and a themed press animation; releasing the hold must not trigger the action.
- **Removal semantics:**
  - **Library:** remove with Undo, or permanently delete (optionally the matching original in a user-chosen folder, hash-checked).
  - **Order of operations:** the SQLite removal commits first, then files are deleted, so a DB failure leaves everything retryable. Known gap: if the app dies after the commit but before the original is deleted, the external file stays.
  - **Category:** removing from the category only is the default and priority.
  - **History:** "Hide from history" keeps progress and annotations. "Erase reading data" clears progress, bookmarks, highlights, and notes but keeps the book.
- **Import:** manual picker and Android folder scan share a review list (Book View or File View) with selection before **Add to library**. The Android picker passes the content URI straight to the importer. The earlier failure on `9kafe_com-overgeared-c1-c2059.epub` was fixed: EPUB 2 NCX with the DAISY DOCTYPE is recognized locally, and chapters are written one at a time with progress.
- **Reader:**
  - **Style model:** publisher formatting first (spacing, margins, font); `reader.style` plus per-book overrides. EPUBs with no stylesheet use a half-em paragraph gap (Lithium reference). A per-book paragraph-spacing adjustment defaults to 0 (Aa, Layout, Paragraphs).
  - **Chapter header divider:** Book, Inset (80% of the reading column), Edge to edge, None. A toggle enables customization, with space above and below.
  - **Progress:** gradual through the last screenful. The Next Chapter footer adds no distance. Next Chapter is a compact underlined link in the reading style. Saved positions are anchored to text offsets.
  - **Themes:** checked swatches plus a color picker (hex paste via `expo-clipboard`, color square, RGB sliders, opacity). Fonts preview in their own typeface (Lato, Literata, Atkinson Hyperlegible, and others).
  - **Brightness:** manual 1 to 100%, with an extra dimming layer below 10%. **Auto** releases the override to the device. It samples device brightness on open and ramps to the saved level, and releases on blur, backgrounding, and exit.
  - **Also present:** highlights and notes with handles, search, contents panel (Contents, Annotations, Bookmarks), image zoom and save, swipe chapter turns, and a Back history stack.
- **Settings:** categorized hub with logo and version. Detail pages hide the bottom bar. Dropdowns are used for 4+ choices. Help (FAQ and onboarding replay) and About (developer credit, GitHub profile, repo, issues, downloads, App updates). Screen transition timing is Quick, Balanced, or Relaxed, and respects reduced motion.
- **Updates:** the standalone Android app checks the latest GitHub release at launch and from About. It verifies the asset's size and SHA-256, then hands the APK to Android. The update prompt and About share one Markdown renderer. Release notes fall back to the bundled versioned changelog offline, and cached notes from an older version must not override it. In Expo Go, About still shows the check and notes, but APK install is production-Android only.
- **Settings keys (see `settingsKeys.ts`):** `device.*` keys are device-local and never sync (`navMode`, `libraryLayout`, `viewMode`, `gridSize`, `showBadges`, `showDetails`, `showFormatBadge`, `showProgressBadge`, `libraryProgress`, `coverFit`, `theme`, `accent`, `appFont`, `scrollbars`, `motionTiming`, `readerBrightness`, `searchHistory`, `importMethod`, `onboardingSeen`). Others include `library.orderMode`, `library.sort`, `library.sortDirection`, `library.filters`, `reader.style`, `reader.percentageMode`, `reader.highlightStyle`, `reader.edgeTaps`, `reader.nextChapterButton`, and `reader.book.<id>`.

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

The owner requested preparation of v1.4.0. Publish only on request, using the [versioned release notes](./changelog-v1.4.0.md). The formatting request applies to the [Reader Guide](../guide/reader-guide.md). Leave README unchanged.

## 9. Testing notes

- December 17 storage follow-up, still unreleased. The owner reported 876 MB of user data including 203 MB of cache, leaving roughly 673 MB outside cache. Installed version and the breakdown of that remainder are unknown. The updater has reused one APK path since v1.0.1. Upgrades can retain uncompressed book folders, old presentation fallbacks and temporary images. Preserve recoverable books and reading data.
- Android production startup runs offline cleanup. StorageFiles removes installers predating package installation and temporary picker, image processing and restore files older than a day. A successful image disk cache reset runs once automatically. The manual action repeats it. Storage usage shows cache separately, real book folder sizes and retained copies. Compression includes retained titles.
- TypeScript, Expo lint, 87 tests and 77 local links passed. Reused the existing `C:/srbqa1` module workspace for the successful debug AAR build, see `storage-check.log`. A host JVM fixture under `%TEMP%/sirum-post140-storage-*` checked measured bytes, expired files, recent files, unknown paths, book copies and a pending APK. This fixture is disposable. Leave deletion to the owner. No new app APK or install. Run `node --test scripts/storage-maintenance.test.mjs scripts/chapter-storage.test.mjs` for quick checks. For device QA, compare Storage usage before and after upgrading offline, clearing temporary files and compressing. Reopen an illustrated chapter, check notes and progress, and restore a removed book by importing the same original.

- Post-v1.4.0 development patch on `testing` at `e27c5e5`. No version bump or release build. Library drops reserve their slots until explicit refresh. Contents has a compact note button and a highlight toggle under More. Search results use reader typography and a temporary destination mark. Appearance has palette previews, dynamic Android colors, pure black, date and time formats, and adaptive navigation.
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
- **Open:** iOS unverified; physical-display brightness perception; on-device gesture and visual checks; GitHub publication of 1.1.0; `npm audit` still reports moderate findings in Expo's fingerprint chain; the Expo 58.1.1 upgrade is available.
