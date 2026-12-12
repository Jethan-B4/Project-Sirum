# Sirum: Agent Context (compact)

Condensed from a 2.7 MB Codex session log (17 user prompts, 2026-12-06 to 2026-12-09). It tells a new agent what the project is, how the owner works, what is built, what is in flight, and what to avoid. **The repo and `docs/` are the source of truth.** Verify anything here against `git status`, `git log`, and the code before relying on it. The log only captured some patches and ended mid-task (see section 7).

## 1. Snapshot

- **App:** Sirum, an offline EPUB and TXT reader (Android first; iOS never verified on a device). Developer: JB Barcenas. Repo: `github.com/Jethan-B4/Project-Sirum`. Android ID `com.jethan44.sirum`.
- **Stack:** Expo SDK 58 (pinned 58.1.0; 58.1.1 is available), React Native, Expo Router (`src/app/`), NativeWind v4, SQLite (`expo-sqlite`), TypeScript, Node 24. Pure-JS EPUB parsing (`fflate`, `fast-xml-parser`, `htmlparser2`). Supabase and Google sign-in were planned; the log shows no auth or sync work, so check the plan and progress docs.
- **Environment:** Windows, PowerShell, project at `C:\Coding Files\fresh_grad\Project Sirum\sirum` (path has spaces). Reference images and the test book live in `/local`.
- **Latest local build:** v1.2.0 (Android code 4), signed from the `testing` working tree on 2026-12-10. Prior releases were 1.0.0 (code 1), 1.0.1 (code 2) and 1.1.0 (code 3). The [Android release guide](./android-releases.md#v120-signed-android-build) records the APK and its verification.
- **Branches:** development happens on `testing`. The packaging guide expects releases from a clean `master` checkout at a short path such as `C:\sirum`.

The 2026-12-11 development patches add a live welcome tour, custom chapter dividers, a compact reader editor and animated loading placeholders. The December 12 patch lets a continuous hold on a Library or History book transition from selection to dragging. Neighbors shift during hover. Library placements expire when the active sort data changes. The shared sheets resize from their handles, and reader chrome controls status-bar visibility. See [development progress](./development-progress.md) and the [reader guide](./reader-guide.md) for the current behavior.

The latest December 12 work also covers the dropdown opening flash, theme-aware scroll indicators, Google Search and installed highlight actions. Native app discovery lives in `modules/sirum-text-actions`. The reported Scan Now crash stopped occurring on the owner’s device and did not reproduce in the Android emulator. See the latest entry in [development progress](./development-progress.md).

## 2. Owner's working rules (follow these)

1. **Read the `.md` files first** (`AGENTS.md`, `README.md`, `docs/*.md`) before touching code.
2. **Never build, tag, or publish a release unless the owner says so.** Features are "development-only" until a release is requested ("Prep for release vX").
3. **Update docs after every change.** `README.md` stays public and general (what the app is, download, contact). Details and progress go in `docs/`, mainly `development-progress.md`, `reader-guide.md`, and `building-and-packaging.md`.
4. Run `npx expo lint`, `npx tsc --noEmit`, and `node --test scripts/*.test.mjs` before calling a task done. Check on an Android emulator when a UI behavior can be checked.
5. Follow `AGENTS.md`: Expo APIs change per SDK, so read the versioned docs (`docs.expo.dev/versions/v58.0.0/`) before using an Expo or RN API. Use `npx expo install` for packages. Never hand-edit generated `android/` or `ios/`. Use `bunx` only if `bun.lock` exists.
6. The owner sends numbered change lists. Address every item, state how each was verified, and say plainly what could not be verified (no device, iOS, final visuals). Ask a short question only when a fact is truly missing (for example, the credited development location). The owner answered "just use the GitHub repository".
7. UI details the owner cares about: compact and consistent controls, theme-aware colors, press and hold feedback, responsive layouts (small screens and 140% text), reduced-motion support, and smooth transitions.

## 3. Docs map

| File | Purpose |
|---|---|
| `AGENTS.md` | Expo rules for agents |
| `README.md` | Public overview, download, contact only |
| `docs/offline-reader-dev-plan.md` | Original plan, decisions, milestones |
| `docs/development-progress.md` | Dated change log of what is built or unreleased |
| `docs/reader-guide.md` | User-facing reader instructions |
| `docs/building-and-packaging.md` | Android build, sign, verify, and upgrade-test steps |
| `docs/android-releases.md` | Release identity, signing continuity, GitHub publishing |
| `docs/changelog-v1.2.0.md` | Current release notes (changes since the v1.1.0 tag) |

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

Follow `docs/building-and-packaging.md`. In short: clean checkout at a short space-free path; `JAVA_HOME` and `ANDROID_HOME` set (SDK Platform 37, Build Tools 37.0.0, NDK 27.1.12297006); `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` set; bump `expo.version`, `android.versionCode`, `package.json`, and the lockfile root; `npx expo prebuild --platform android --no-install`; Gradle `assembleRelease` with `scripts/windows-android-link.gradle`; then `scripts/sign-android-release.ps1`. It checks package ID, version, certificate, alignment, and the 100,000,000-byte cap, and writes `releases/android/sirum-<version>.apk`.

The signing key (`.release-signing/sirum.jks`) and `credentials.json` must be restored from the owner's encrypted backup. Never commit them, print their contents, or regenerate them: a different signer breaks in-place upgrades. Test the upgrade with `adb install -r` over the previous APK. Only the 1.0.0 APK is tracked in Git, and later APKs are ignored and uploaded to GitHub Releases as `sirum-<version>.apk`. Mark the release **Latest** so installed apps can see it.

## 9. Testing notes

- **Commands:** `npx expo lint`, `npx tsc --noEmit`, `node --test scripts/*.test.mjs` (56 passing at last count).
- **Regression anchor:** the Overgeared EPUB (`/local/9kafe_com-overgeared-c1-c2059.epub`) must import with 2,062 entries and 24,596,948 UTF-16 units. A host integration run uses the real importer with SQLite and filesystem adapters.
- **Android QA:** emulator AVD `Medium_Phone_API_37.0` (port 5562) running Expo Go. Helper scripts lived in `%TEMP%`, not the repo. UI automation sometimes returns no view hierarchy or times out.
- **Reference images in `/local`:** `reference_chapterHeaderDivider`, `reference_spacing_lithium`, `reference_spacing_sirum`, `reference_readingStyleEditor`.

## 10. Gotchas and open items

- Windows long or space-containing paths break native builds. Use a short path for releases.
- NativeWind's CSS interop registers a deprecated `ImageBackground`. An npm postinstall patch removes it, so recheck it when upgrading.
- EPUB presentation data is cached with a version number. Changing extraction or presentation rules requires bumping it. Offsets must stay stable, so rerun the Overgeared check.
- Expo Go is not the production app. Update installation and some native behavior only work in the signed APK.
- **Open:** iOS unverified; physical-display brightness perception; on-device gesture and visual checks; GitHub publication of 1.1.0; `npm audit` still reports moderate findings in Expo's fingerprint chain; the Expo 58.1.1 upgrade is available.
