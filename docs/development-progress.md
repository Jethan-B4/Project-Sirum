# Sirum development progress

*Last updated January 2, 2027* · [Development plan](./offline-reader-dev-plan.md) · [Reader Guide](../guide/reader-guide.md)

## v1.11.0 release checks

January 2, 2027 · `testing` at `0c0ae40` plus release changes · [Reader release notes](./changelog-v1.11.0.md) · [Android package and upgrade test](./android-releases.md#v1110-signed-android-build)

- Set [Android version code](https://docs.expo.dev/build-reference/app-versions/) 18 and version 1.11.0. Updated both npm manifests, the in-app guide, public instructions and offline changelog. A release test now checks for the versioned guide entry and rejects a development preview banner.
- Installed the locked dependencies and applied both existing patches in `C:/sr1110`. Compared 303 build inputs to the working tree. The generated project's package manifest differed only in its npm scripts. The four-ABI release build finished in 15 minutes 41 seconds. R8 retained the WorkManager constructor, haptics and SQLite enums and all five image-picker enums.
- The signing check now compares the embedded application ID with the native package and reads the signing configuration only after package validation. The [offline updater check](../scripts/check-android-update.mjs) verifies both bundles, the universal library set, version codes, release notes and Reader Guide before offering the asset to the previous version. The test with both real APKs offered the update only to v1.10.0.
- Compared all application files to Gradle after compression and alignment, and again after signing. Verified the original certificate, v2/v3 signatures and ZIP and ELF alignment. Follow [Android's signing order](https://developer.android.com/tools/apksigner) and [16 KB page-size checks](https://developer.android.com/guide/practices/page-sizes) when repeating this work.
- Imported four linked files into the signed v1.10.0 app, restored their saved reading data, marked the EPUB finished at 20% and exported a fresh backup. The signed upgrade preserved every reading record. Only the new export time changed. On v1.11.0, opened the installed release notes, expanded Finished in the Guest profile, opened the saved note and selected, cropped and saved a local profile photo.
- Verified 100% and 0% completion actions, persistence of the 100% position and Guest photo across a cold restart, and chapter turns in both directions after changing the animation. The emulator logs showed no Sirum crashes, app hangs or JavaScript errors during these checks.
- Expo Doctor passed 20/20 checks. Dependency alignment, TypeScript, Expo lint, 189 Node tests and seven migrations passed. The 45.79 MB download measured 80.7 MB installed on the x86-64 emulator. The 50 MB installation target remains open. Keep real-device ARM performance, live multi-device sync, TalkBack and the post-publication download check on the [release checklist](./building-and-packaging.md#check-installation-and-distribute).

## Pre-build review after v1.10.0

January 2, 2027 on `testing` · Compared release `5ab1d01`, the two subsequent commits and the pending category and press-feedback changes. The project stays at v1.10.0, code 17. This review adds no dependencies, migrations or new backup format.

### Integration and performance

- Explicit **Finished** and **Unfinished** actions write a matching label, progress and timestamp. On a different chapter index, restore now resolves these endpoints against the receiving book. Older labels retain their original passage. Newer reading on another device clears a superseded manual mark. The sync tests merge in both directions without sending data to a live account. See [cloud sync](./cloud-sync.md).
- History, category removal and Library removal use [bound JSON arrays in SQLite](https://www.sqlite.org/json1.html#jeach) instead of issuing writes per title. The 1,001-book fixture takes one data write each for history hiding, category removal or Library removal. Resetting reading data uses four writes in one transaction. A restore of 161 labeled books uses three batched document updates. Tests cover the purge guard, legacy labels and repeat restore.
- Profile queries the selected metric with a stable title and ID order. SQLite [limits the result](https://www.sqlite.org/lang_select.html#limitoffset) to five books and calculates passage counts for visible titles. Removing the last match on the last page falls back to the previous page. The shared pager keeps gestures, accessibility labels and reduced motion.
- Search reuses the membership index until the Library refreshes. When manual slots exist, the Android widget resolves the order from IDs and loads book metadata for at most three titles. Shared controls and book rows read a [stable display context](https://react.dev/reference/react/useContext#optimizing-re-renders-when-passing-objects-and-functions). Date and time formatters are created on demand and reused across rows.
- Covers, avatars and backgrounds share the [SDK 58 photo picker](https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/) and bounded [native image operations](https://docs.expo.dev/versions/v58.0.0/sdk/imagemanipulator/). Load the picker when requested. Preview the cover as a 2:3 crop or keep the full frame. Encode directly from the preview bitmap. PNG covers retain transparency in the Library and newly generated packages. Existing EPUB image links keep their original JPEG or PNG type.

### Verification

- Expo Doctor passed 20 of 20 checks. Expo dependency compatibility, TypeScript, Expo lint, 189 Node tests and all seven migrations passed. SQL and archive tests cover restore, sync conflict resolution, paging, bulk changes and the cover manifest. Reader regression tests cover swipe boundaries and reuse of adjacent chapters.
- Repeated `npx expo export --platform android --max-workers 2` with separate output directories under `.expo/`. Both [production exports](https://docs.expo.dev/more/expo-cli/#export) succeeded with 44 assets each. Hermes bytecode increased from 7,505,866 to 7,509,664 bytes during this review (+3,798 bytes, about 0.05%). The baseline includes the pending work after v1.10.0. These measurements exclude the native APK and signing overhead.
- On an isolated Android API 37 debug emulator at 360 dp and 140% text, opened a local TXT with a saved annotation, chose a photo, checked the crop and full-image paths, saved and replaced the cover. The first save exposed black areas in transparent artwork. After the fix, the transparent preview and saved cover matched, the old file was gone and the original TXT remained. Confirmed Profile pages of 5, 5 and 2 with arrows and a swipe. Verified both completion commands, the disabled finished action at 100%, and the return to 0% with a bookmark and note preserved. Database integrity and foreign-key checks passed.
- See the [category checks](#category-organization-and-press-feedback) and [earlier photo and appearance checks](#photo-cropping-profile-books-and-animated-themes) for previous emulator coverage. The current run sampled those features. Repeat physical-device animation, background battery, TalkBack, live cross-device sync and native release size checks using the [build checklist](./building-and-packaging.md#during-development). No iOS run, signed build or publication took place.

## Category organization and press feedback

Development on `testing` from `1008430` · January 1, 2027 · No new package, schema or version change.

- The selection sheet offers **New category** in place. It copies the current search as a draft. A single [Expo SQLite transaction](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/#withexclusivetransactionasynctask) creates the destination, checks the live books and assigns them. Exclusive transactions use their own connection, so the code checks the destination and source memberships explicitly. A failed move rolls back the new category too.
- **Move to** requires a custom source containing the selection. All, My Books and History allow additive assignment. A move replaces all other memberships. The current category cannot be its own destination. The database returns grouped selection counts and uses a single bound array for bulk assignment.
- Library tabs and Settings use the existing sortable list. All sits outside the reorderable data. A tab press and a sustained hold have separate actions. A tap on the Settings grip offers numbered positions following [W3C guidance for drag alternatives](https://www.w3.org/WAI/WCAG22/Techniques/general/G219). Retain [accessibility actions](https://reactnative.dev/docs/accessibility#accessibility-actions) for earlier and later positions. Only changed positions need database writes.
- [Pressable](https://reactnative.dev/docs/pressable) keeps the hit area separate from the visible bounds. Following [Android ripple guidance](https://developer.android.com/reference/kotlin/androidx/compose/material/ripple/package-summary), clip feedback to the control. Long rows and tall cards use a rounded wave sized to the short side to reduce overdraw. Inset controls can supply their visible frame. Checkbox feedback stays in its own slot.
- On a read-only Android API 37 emulator at 360 dp and 140% text, the initial name field was covered by the keyboard. Enabled [keyboard avoidance](https://reactnative.dev/docs/keyboardavoidingview) for Android form sheets and allowed short viewports to use the available height. Verified the field, duplicate warning and save button above the keyboard. Creating Daylight from All retained the selected book in Day. Dragging a tab changed its saved position without switching away from All. Selecting the reordered Day tab opened the expected two books and enabled Move to.
- Confirmed in SQLite that moving the same book to Sea removed its other memberships. Dragged Coast from third to first in Settings, then tapped its grip and chose third. Grips stay visible and disabled during the save, keeping the adjacent delete buttons in place. The Library, Settings and drawer share the saved order.
- Expo lint, TypeScript, 183 Node tests, all seven migrations and the whitespace check passed. The debug emulator was slow under load. Verify frame pacing, TalkBack, iOS, both navigation layouts and the full set of button sizes on devices before release.
- Always check primary web references and optimize the integration in preparation for the next release build. See the [development checklist](./building-and-packaging.md#during-development).

## Photo cropping, profile books and animated themes

Development on `testing` from `52a07ea` · January 1, 2027 · No release version change.

- The new [Expo SDK 58 ImagePicker](https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/) opens the image library for a single photo. The [Android system picker](https://developer.android.com/training/data-storage/shared/photopicker) may fall back to a document provider. Book import stays separate. Rebuild the development client. The picker needs no camera or microphone. The merged debug manifest keeps the scanner's legacy read permission capped at API 28 and excludes storage write.
- PNG imports keep transparency so a logo keeps its background. JPEG photos keep the existing compressed format. The default silhouette only appears when the account has no usable picture. The shared viewer uses the [Reanimated methods for React Compiler](https://docs.swmansion.com/react-native-reanimated/docs/core/useSharedValue/).
- The editor uses one bounded [ImageManipulator](https://docs.expo.dev/versions/v58.0.0/sdk/imagemanipulator/) bitmap for preview and crop. The avatar overlay matches its frame, including Robotic corners. Background framing follows the current window aspect. Zoom and pan stay inside the source. The color sample comes from the finished crop. Canceling or failing to save keeps the old image.
- The profile picture and reader share pinch, drag, [double tap](https://docs.swmansion.com/react-native-gesture-handler/docs/gestures/use-tap-gesture/) and zoom buttons. Profile actions belong in the viewer. Appearance → Layout can hide the header shortcut without hiding the Settings row.
- Profile statistics expand one at a time. Only the active section requests book summaries. Group bookmarks and highlights independently before joining so counts stay accurate. The existing five-row pager keeps the screen compact. Opening a book row reuses the Contents panel with Annotations and Bookmarks, including search, sort, note edits, undo and resizing. A passage ID is resolved against the selected book's current rows. Previewing a list does not move the reading position.
- A library tab tap highlights the destination directly. A finger drag changes the selection at the page threshold and returns it on cancellation. The selected pill, title and count agree even when a distant jump animates through just one viewport.
- Nature, Halloween, Ocean, Robotic, Space and Snowy have original symbols on controls. [React Native native-driver animations](https://reactnative.dev/docs/animated) share a timeline per visible menu. Backgrounding, leaving the screen, disabling theme motion and reduced motion stop the effects. The reading surface stays still. See [W3C guidance on stopping motion](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html).
- The x86_64 Android debug build succeeded. On a read-only API 37 emulator at 360 dp and 140% text, tested gallery selection, crop positioning and zoom, avatar replacement and transparent PNG display, background framing and saving, Nature animation and the hidden profile shortcut. A tap from All to Coast crossed two other categories. A short canceled swipe stayed on Coast, then a full swipe selected Sea.
- A seven-book fixture showed five titles on page one and two on page two. Expanded and edited a note, removed a bookmark and exercised the highlight removal and undo controls. Opening a bookmark reached Part 3 at 40%. The annotation reached Part 2 at character 10. The EPUB cover and avatar both responded to double-tap zoom. Rechecked the viewer after updating Reanimated calls.
- Expo lint, TypeScript, 180 Node tests, all seven migrations and the whitespace check passed. Physical-device frame pacing, iOS, the other five illustrated looks and release package size remain separate checks.
- Always check primary web references and optimize each integration in preparation for the next release build. See the [release checklist](./building-and-packaging.md#during-development).

## Profiles, appearance and reading progress after v1.10.0

Development on `testing` from `5ab1d01` · December 31, 2026 · No release version change.

- Library and History confirm each completion edit, save a real endpoint and its label together, and leave annotations and previous visit times intact. A synthetic position for an unopened book stays out of History. Reading from a new position returns tracking to automatic. Zero progress is unread. Existing v1.10.0 labels stay intact on upgrade.
- The category sheet follows [Android’s single-choice guidance](https://developer.android.com/develop/ui/compose/components/radio-button). Full rows show total and included books. Search appears above five destinations. The action stays in the footer. The library pill uses the page translation directly and the strip follows the destination as soon as a turn settles.
- Reproduced a black screen in an Android development build. SQLite held the new chapter at 20%, while React Native’s transform validator threw an error on a null transform. The reader now keeps [transform arrays](https://reactnative.dev/docs/transforms) defined for active, incoming, hidden and promoted pages, including Fade. A swipe releases its input guard during the chapter commit, including an already measured neighbor. A motion change resets partial gestures and page transforms. Book opening prioritizes the requested chapter and defers speculative neighbor work during the route transition. See [React Native performance](https://reactnative.dev/docs/0.88/performance).
- The [Steam Points Shop](https://store.steampowered.com/points/shop/items/860510/avatarframe) inspired coordinated profile decoration, frames and backgrounds. Six static, original line drawings and accent palettes reuse the existing vector renderer. Color editing reuses the reader controls. The chosen look, one custom color and a background are local to this device.
- [Android themes](https://developer.android.com/design/ui/mobile/guides/styles/themes) and [image palettes](https://developer.android.com/develop/ui/views/graphics/palette-colors) informed the use of a content color and separate surface tones. Sirum uses [Expo ImageManipulator](https://docs.expo.dev/versions/v58.0.0/sdk/imagemanipulator/) for smaller local JPEGs. A 64 px sample from the [Expo Image](https://docs.expo.dev/versions/v58.0.0/sdk/image/) encoder provides the [BlurHash average color](https://github.com/woltapp/blurhash/blob/master/Algorithm.md). The tint and opacity vary with luminance. Tests check text against worst-case light and dark photo patches using [W3C contrast guidance](https://www.w3.org/WAI/WCAG22/Techniques/general/G18). PDF images and per-book preferences remain unchanged.
- The header and Settings share profile controls. [Supabase user metadata](https://supabase.com/docs/guides/auth/users) supplies a name and optional HTTPS photo. A local override belongs to Guest or a single account. Profile statistics use SQLite aggregates only when the page receives focus. They summarize the device library, including hidden History entries and excluding removed books.
- Bulk completion uses two SQL statements per batch of up to 300 IDs. A test selects 302 books, removes one before confirmation and verifies that the remaining 301 receive a position without new History entries. Other tests cover PDF page indexes, photo isolation, profile totals, portable backup exclusions and the transform list across all five motion choices.
- Android API 37 development checks at 360 dp with 140% text verified the Guest popup, local picture, Settings row, profile totals, Nature preset, image import and persistence across restart. The same local image appeared behind the menu and reading text. Reduced picture strength on reading pages after comparing the two. The EPUB opened at Part 2 and advanced through Parts 3 and 4 with Fade. Changing to Slide with turn from the open book reached Part 5. Page turn returned to the end of Part 4 and advanced to Part 5 again.
- A manual finish from 80% saved chapter index 4, local offset 1,725 and percent 1. Mark as finished became unavailable. Mark as unfinished saved index 0, local offset 0 and percent 0. The grid now shows the 0% badge for this action. Verified the category destination list, selection and Add books action.
- Moving the EPUB emptied its previous category, updated both tab counts and exited selection mode. Swiping to the new destination showed the active indicator and the 0% book. Opening it displayed the cover. One swipe to Part 2 cleared the manual label and saved 20% in SQLite. Check live Google sign-in, account photos, cloud sync and physical-device frame pacing separately before release.
- Expo lint, TypeScript, all 178 Node tests, all seven migrations and the Git whitespace check passed. No new dependencies or native changes.
- Always check relevant web references and optimize integrations for the next release build. See the [release checklist](./building-and-packaging.md#during-development).

## v1.10.0 release checks

December 30, 2026 · `testing` at `36c8199` plus release changes · [Release notes](./changelog-v1.10.0.md) · [Android build and upgrade record](./android-releases.md#v1100-signed-android-build)

- Set the Android version to 1.10.0 and version code to 17. Updated both npm manifests, the Reader Guide, offline notes and the updater regression for the 1.9.1 → 1.10.0 transition.
- Checked 298 inputs in the isolated Windows workspace against the main checkout. Expo prebuild modified only the npm scripts in its copy of `package.json`. The generated release project retained all four ABIs, WorkManager and Expo enum keep rules, R8, resource shrinking and bundle compression.
- The packaging check now catches an omitted native module on any supported CPU, even when all four core libraries are present. The new [offline update check](../scripts/check-android-update.mjs) reads both APKs and tests the actual release size, digest and notes with the app's update logic.
- On the signed v1.9.1 installation, scanned and linked four disposable books. Saved a bookmark, a highlighted word and a note in Part 2 of the EPUB. Verified a folder export with all four books and the reading position at 20%. The previous installation used 80.3 MB, plus 1.1 MB of data and 4.5 MB of cache.
- The signed upgrade preserved the original installation, all four books and the saved reading data. See the [backup comparison and installation sizes](./android-releases.md#upgrade-test-from-v191). The installation measured 80.4 MB, above the 50 MB goal. Android Open with resumed the existing EPUB, the note opened and marking the book finished preserved the percentage across a restart. Verified the release notes in About and checked Import at 360 dp with 140% text.
- Expo Doctor passed 20/20 checks. Expo dependency alignment, lint, TypeScript, all 171 tests, seven migrations, whitespace checks, APK validation and the offline update simulation passed.
- Physical ARM devices, live account sync, actual launcher previews and the published update endpoint remain unverified. The [dependency audit](#verification-and-remaining-checks) still needs follow-up before distribution. No release was published.

**References** · [Expo version management](https://docs.expo.dev/build-reference/app-versions/), [Android ZIP alignment](https://developer.android.com/tools/zipalign), [APK signatures](https://developer.android.com/tools/apksigner) and [16 KB page sizes](https://developer.android.com/guide/practices/page-sizes).

## Release preparation after v1.9.1

Development on `testing` · December 30, 2026 · Compared with `177e52b` (Android code 16). This review preceded the v1.10.0 release changes.

### Changes and measurements

- Library keeps category counts, memberships and order for the current focus and sort. Edits, refocusing and sort changes refresh the data. An initial load followed by two searches now calls the repositories five times instead of eleven. A filtered first load fetches only IDs for the full order.
- Settings reuse unchanged parsed preferences across writes and reloads. Changing category keeps filter and placement references stable. The widget reads six fields and normally requests only three rows. Manual placements still consider books outside the first three.
- Import reuses normalized search paths while each file entry is alive. A local Node 24 comparison of eight incremental searches over 10,000 generated rows returned the same counts. Median time over seven runs fell from 214.7 ms to 46.9 ms. This measures the filter alone. Folder scans also avoid copying nested results, check cancellation and yield during large directory loops.
- Aligned SDK 58 dependencies with Expo 58.1.5, React Native 0.88.2 and Router 58.1.2. Registered the status bar plugin and included Expo types for a clean checkout. Both postinstall patches applied. Android logged warnings about Expo enums under R8, so the build configuration keeps the four named haptics and SQLite enums. Verified the generated rules and the existing WorkManager rule.
- The Android Hermes export grew from 7,347,345 bytes at the start of this review to 7,391,196 bytes with the updated SDK and changes (+0.60%). Both exports include 44 assets. Measure download and installed sizes again on the signed APK.

### Verification and remaining checks

- Expo dependency check, Expo Doctor (20/20), lint, TypeScript, 171 Node tests, seven migrations and whitespace checks passed. The seeded schema 6 → 7 test preserves the linked URI, reading offsets, note, bookmark, hidden history, category membership and navigation choice.
- An isolated API 37 x86-64 debug build registered the widget provider and the four supported Open with MIME types. PNG was excluded. The embedded guide matched the source. Verified PDF-only scanning, linked import, Library search and tagging at 0% progress, TXT opening through Android and returning to Library. Both books and the tag survived a debug reinstall.
- At 360 dp and 140% text, checked both Import menus, Book and File views, selection, search, clearing and duplicate detection. Changing density and font scale together caused an Expo Router activity remount warning. Navigation and saved data worked afterward. Recheck unsaved screen state during configuration changes on a physical device.
- Patched the [ua-parser-js advisory](https://github.com/advisories/GHSA-xmcr-vgrj-vxj8) with 1.0.42. The final `npm audit --omit=dev` flagged seven package entries (three high, four moderate) through react-native-svg and Expo fingerprinting. npm proposed major downgrades to react-native-svg 9 or Expo 52. Track compatible fixes and review exposure before distribution. See the advisories for [domutils](https://github.com/advisories/GHSA-42h4-gpjh-8xhf), [css-what](https://github.com/advisories/GHSA-4x64-245j-54h4) and [minimatch](https://github.com/advisories/GHSA-c859-jr93-m5j4).
- The review left signed upgrade testing for the [v1.10.0 release checks](#v1100-release-checks). Check launcher previews, physical devices and live account sync separately.

**References** · [React Native performance](https://reactnative.dev/docs/0.88/performance), [Expo bundle analysis](https://docs.expo.dev/guides/analyzing-bundles/), [SDK 58 SQLite](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/), [StatusBar](https://docs.expo.dev/versions/v58.0.0/sdk/status-bar/) and [Android keep rules](https://developer.android.com/topic/performance/app-optimization/add-keep-rules).

## Compact actions and hold labels after v1.9.1

Development on `testing` · December 30, 2026

- Hold labels use the measured button and label bounds. A 3 dp gap separates the label from the control. Short labels stay near corner buttons, longer translations wrap within the safe area and the Import More menu hosts its own overlay. Releasing the button cancels pending measurements.
- The Book / File switch in Import and category editing matches the visible height of Add to library at each button size. Compact uses 36 dp and retains a 48 dp touch target per option. The moving highlight and selected files survive view changes.
- A circular arrow resets filters, book styling or manual order. A trash icon clears recent searches or temporary files. Hold for the full action name. Confirmations retain explicit labels. Constrained menus use icons at all widths. Adaptive headings switch to icons below 600 dp of effective width, accounting for enlarged text.
- Reused the current icon font, motion settings and shared buttons. Continue optimizing each integration for the next release and run the [packaging checks](./building-and-packaging.md) before shipping.

**Checks** · Expo lint, TypeScript, 165 Node tests, seven migrations, the Expo guide configuration and whitespace checks passed. On the Android API 37 emulator, holding More and Clear filters displayed nearby labels. Holding kept EPUB checked, tapping reset unchecked it and disabled the button. Switching to File View preserved the selected PDF. At 360 dp and 140% text the switch and Add to library matched in height. Holding File View left Book View selected. In the reading style menu, holding the circular arrow showed Reset Book Styling and tapping it opened the confirmation. Physical devices, iOS and long translations remain unverified.

**References** · [Android tooltips](https://developer.android.com/develop/ui/compose/components/tooltip), [Android window sizes](https://developer.android.com/develop/ui/views/layout/use-window-size-classes), [Carbon icon buttons](https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines) and [React Native layout measurements](https://reactnative.dev/docs/0.88/the-new-architecture/layout-measurements).

## Search, filters and import controls after v1.9.1

Development on `testing` · December 30, 2026

- The seven search fields share the My Books appearance, with a magnifier and a clear action inside the field. Back or Close exits search. Clear filters sits beside the relevant heading in Library, Import and reader search. Clear history appears beside recent searches. Manual placement and book styling resets follow the controls they affect.
- App bar actions sit together without extra space between tap targets. Import and category editing share a Book / File switch based on `local/reference_toggle.png`. The highlight stretches as it travels between icons and snaps into place with motion off. More menus size to their contents, respect safe areas and scroll when necessary.
- Filter checkboxes use one column. Pressing a label triggers feedback over its box. The whole row remains tappable. History, Settings and the removal sheet share explicit switch colors, including an off track on Pure Black.
- Reused existing controls and native-driven animation. No new packages, schema changes, native changes or release version changes. Refresh the embedded guide in the next requested build.

**Android checks** · The API 37 debug emulator showed a confined checkbox ripple during a held label press. Selecting EPUB and PDF enabled Clear filters, which unchecked all four formats. Switching views kept the checked PDF selected. At 360 dp with 140% text, both Import menus fit, the keyboard left the count and Add to library visible and clearing the Library sheet removed both EPUB and Unread. History showed the full switch in both states on Pure Black. Reader search retained the phrase and results when clearing Match case and Whole words. The circled × then cleared the phrase and returned focus to the field.

**Verification** · Expo lint, TypeScript, 164 Node tests, all seven migrations and the whitespace check passed. The guide matched the Expo config. Physical devices, iOS, landscape, reduced motion and long translations still need visual checks. Changing emulator density and text scale together relaunched the Android activity and returned to Library. Repeat configuration changes on a physical device before release.

**Design references** · [Apple search fields](https://developer.apple.com/design/human-interface-guidelines/search-fields), [Visa filter actions](https://design.visa.com/patterns/filters/), [GOV.UK checkbox labels](https://design-system.service.gov.uk/components/checkboxes/), [Android segmented buttons](https://developer.android.com/develop/ui/compose/components/segmented-button), [Android touch targets](https://developer.android.com/guide/topics/ui/accessibility/apps) and [React Native switch colors](https://reactnative.dev/docs/0.88/switch).

## Filters, confirmations and import review after v1.9.1

Development on `testing` · December 29–30, 2026

- Library formats and reading status, scan formats, book details and annotation visibility use checkboxes. A filter group with no checks imposes no restriction. Clear filters resets the relevant groups. Single-choice controls still allow just one sort, layout or preference source.
- Confirmation prompts use the current theme and motion settings. Backup shows the destination or the next folder step. Sync identifies the account and which preferences win. Destructive actions have a warning icon and distinct action color. [Cloud progress and notifications](./cloud-sync.md) now distinguish uploads, final checks and applying remote changes.
- Drag right from Menu to open the drawer. Swipe left to close. Hold the right grip to resize. Width persists locally and stays within the available space. The Library menu uses vertical dots in side navigation.
- Appearance → Layout → Button size controls action buttons and toolbar icons. Compact is the default. The two larger options are Standard and Large. Hold labels float over the current screen. Import review places the view icons in the header and Add to library in the footer. A long hold on the row starts reordering outside search. Screen readers retain move actions.

**Android checks** · On a disposable API 37 emulator, the Library sheet accepted EPUB, PDF and Unread together. The Import menu selected EPUB and PDF and the scan returned three matching files. Holding Select all displayed its label with the rows in place. Dragging the checked PDF from second to first preserved its checkmark. Add to library imported just that PDF. The menu drag opened the drawer, the resize grip changed its width from 320 to 366 points and reopening preserved the width. At 360 dp the drawer clamped to 332 points. Back and the backdrop canceled backup export. Confirming opened the Android folder picker.

At 140% text and Large button size, Import kept the close action, file count and view icons together. The selected count and action fit the footer during a file search. Disabled buttons now use muted theme colors for readability. Both backup actions fit the confirmation card. The isolated x86-64 debug build succeeded and the embedded guide matched the source text exactly.

**Automated checks** · Expo lint, TypeScript, 163 Node tests, seven migrations and the whitespace check passed. Simulated sync covered uploads, cloud edits, unchanged revisions and conflicts. A signed-in live sync, Android sync notification delivery, physical devices and iOS remain unverified. No release was built or published.

**References** · Always search the web for relevant examples and supporting ideas before refining features. Verify behavior against primary sources and test on a narrow screen. See [Android checkboxes](https://developer.android.com/develop/ui/compose/components/checkbox), [touch targets](https://developer.android.com/develop/ui/compose/accessibility/api-defaults), [confirmation dialogs](https://developer.android.com/develop/ui/compose/components/dialog), [drawer gestures](https://developer.android.com/develop/ui/compose/components/drawer) and [React Native Modal](https://reactnative.dev/docs/modal).

## Import controls, guide navigation and drawer after v1.9.1

Development on `testing` · December 29, 2026

- **Import** combines Shared storage and Scan folder in one card with horizontal paging and tappable headings. More opens the file type chips. The active formats stay visible above both pages and apply immediately. Closing review keeps the scan page and formats for the current session. Manual import remains independent.
- **Review** puts Add to library on the left and book and folder icons on the right. The same icons appear beside Edit books in category management. Search keeps the file details, hidden selection count and import action visible. More still offers search and inversion.
- **Reader Guide** shows a floating up arrow once the opening illustration scrolls away. Search hides it. The last paragraph has extra space below it. Returning to the top respects reduced motion.
- **Categories** uses the same SlideReveal as annotation notes. Only the selected row overrides theme colors. Inactive names and counts keep the drawer palette.

**Checks** · On an isolated Android API 37 emulator, a swipe and a heading tap switched scan pages with EPUB and PDF selected. Shared storage listed only those formats. The system folder picker granted access to a four-format test folder. The scan returned its two matching files and Add to library imported both. Closing review restored the folder page. With All, the same folder returned four files. Switching to File View kept the checked PDF and file search reported it as hidden when the query matched another book.

The dark drawer showed two inactive names and counts. Selecting a category and collapsing the group worked. At 360 dp and 140% text the import action and both icons fit one row. Small generated covers split short words across lines, so review thumbnails now use a single initial beside the full title. The rebuilt debug APK contained the revised guide. A Notes jump exposed the arrow, tapping it restored the opening illustration and a search for “formats” hid the arrow and found the new scan instructions. Expo lint, TypeScript, 162 Node tests, seven migrations and the whitespace check passed. Physical devices, Android 10 and the system reduced-motion setting remain untested for this patch.

**References** · Search the web for supporting ideas when refining layouts. Check platform behavior and accessibility against primary sources, then test on a narrow screen with large text. The icons follow [Android's single-select pattern](https://developer.android.com/develop/ui/compose/components/segmented-button) and [touch target guidance](https://developer.android.com/develop/ui/compose/accessibility/api-defaults). The floating arrow follows the [New York State Back to Top pattern](https://designsystem.ny.gov/components/backtotop/), using the illustration height as the scroll threshold. See [React Native ScrollView](https://reactnative.dev/docs/scrollview) for paging and scrolling.

## Library and Android integration after v1.9.1

Development on `testing` · The release version and signing configuration are unchanged.

- Library, category management, History and Import review share **Select all**, **Unselect all** and **More**. The menu labels actions, dims unavailable ones and closes on Back or an outside tap. Inverting a filtered selection leaves hidden choices intact.
- Migration 007 adds optional completion tags with their own edit timestamps. Library and History use the same 99% threshold. A manual override leaves the actual reading percentage, offsets and visit history untouched. A mixed selection changes only the entries that need it. [Backup and sync details](./cloud-sync.md#completion-tags).
- Library loads filtered documents, category memberships and ordering together. Each category references the same ordered records. Only the active page and up to two neighbors mount during normal browsing. The header and list follow horizontal drags, with reduced motion and cancellation support. Side navigation places categories inside an expandable drawer group. My Books clears filters and search.
- Android shared storage and folder scans filter by extension before review. The native module registers a content-only VIEW activity for EPUB, PDF, TXT and Markdown. The activity forwards temporary read access and a one-use request ID to the router. The user confirms before the usual hash-based importer adds a private copy or opens the matching book.
- The widget picker uses three illustrated placeholder rows, a preview layout on Android 12+, a drawable fallback and a generated preview on Android 15+ when available. The picker never needs the user's library or launcher opt-in.

**Checks on December 29** · A fresh x86-64 debug build in `C:/sr192qa` ran on a disposable API 37 emulator. A combined EPUB/PDF scan excluded TXT and Markdown. More imported three entries. Selecting a finished entry reversed the two completion controls. Adding the book to a category preserved its tag. A mid-drag capture showed both pages. The first committed turn left a stale transform, so adjacent pages now share one continuous position. Short canceled, forward and reverse turns passed after the fix. The drawer expanded to a one-book category and My Books restored four entries with no tab strip.

Android resolved the four supported types and excluded PNG. A content URI opened a new TXT book in a running app and reopened the same book from a cold launch without adding a duplicate. Markdown displayed its test headings, and a PDF opened on page 1. A repeat open initially reused an Android task without delivering the file. Giving the short-lived activity its own empty task affinity corrected this. The fresh debug build handled cold and repeat EPUB intents and switched between incoming TXT and PDF confirmations. At 360 dp and 140% text the Library and History selection menus displayed all six commands, and the drawer category header showed its actual one-book count. The Android widget picker displayed a 3 × 3 sample with three colored covers and text placeholders. Expo lint, TypeScript, 161 Node tests, migration checks through version 7 and the whitespace check passed. Remaining checks include physical devices, legacy widget hosts, the folder picker, additional file providers and live multi-device sync.

**References** · Search the web for platform guidance and supporting ideas when refining interactions, then check the result on a small device with enlarged text. See [Android widget preview guidance](https://developer.android.com/develop/ui/views/appwidgets/previews), [Android intent filters](https://developer.android.com/training/basics/intents/filters), [file metadata](https://developer.android.com/training/secure-file-sharing/retrieve-info), [Expo Router for SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/router/) and [React Native Animated](https://reactnative.dev/docs/animated).

## v1.9.1 release checks

[Android release record](./android-releases.md#v191-signed-android-build) · [Release notes](./changelog-v1.9.1.md) · [Reader Guide](../guide/reader-guide.md)

Android code 16 includes the reader, search and loading changes below. No dependency, permission or database change was needed.

- A page drag now requests an adjacent chapter only when the cache has no pending or completed read. This avoids attaching a new error handler on each drag frame. A regression test exercises 30 requests, a failed read, a retry and a committed turn.
- The update tests cover v1.9.0 as the previous installation and check the version printed in the offline Reader Guide against the app version.
- TypeScript, Expo lint, 157 Node tests and six SQLite migrations passed.
- The local Gradle build completed with R8 and resource shrinking. The release APK contains the new guide and notes, the existing public sync configuration and the same 108 native libraries as v1.9.0. All four architectures use the same JavaScript bundle.
- A signed upgrade on API 37 retained four linked books and the data in the original backup. The next export updated that file and included the newly selected Library sort order. The EPUB reopened in Part 2 at 20% with the saved note visible when tapping its highlight. Full-book search found 85 matches and chapter search found 17. The first chapter result returned to Part 2.
- Tested forward, canceled and reverse page turns in the signed build. A second scan and import identified all four duplicates and posted a completion notification. Reopening preserved the position at the end of Part 2, the bookmark and the annotated highlight. See the release record for storage measurements and test limits.

## Development after v1.9.0

### Reader gestures and loading

- **Page turn** uses a moving fold, a directional shadow and a highlight on the reverse side of the page. The adjacent chapter stays at its measured position behind a moving clip. A canceled swipe returns to the current chapter. In Paged flow, a prepared neighbor appears only at a chapter boundary. The final cut can move back to keep a short closing paragraph with its footer.
- **Selection** keeps the dragged handle mounted during remeasurement. The nearest visible line supplies the moving character, including when the caret reaches a paragraph separator. The fixed endpoint stays put when the handles cross.
- **Notes** always appear in the highlight pop-up. Tap a saved note to edit it. The separate Annotations panel still expands and collapses notes. Older backups and sync snapshots can include the retired `reader.popupNotes` boolean.
- **Search** expands from the reader toolbar and reveals the results downward. Dismissal reverses the sequence. Library, Settings, Reader Guide and import review share the expanding header. History uses a reveal below its toolbar. Android Back also closes Library and History search.
- **Bottom sheets** slide from and to the lower edge. The backdrop fades separately. The first height measurement skips the resize animation. The color editor and update prompt retain their contents during dismissal.
- **Loading** skips full-screen placeholders for waits under 100 ms. While filtering, the previous rows remain visible with interaction disabled until the results or placeholder arrive. The Library preview follows the column count, cover proportions and optional details. The moving band starts over the entries on its first frame. Loading animation and reduced-motion choices still apply.

The short wait follows [response time guidance](https://www.nngroup.com/articles/response-times-3-important-limits/). The lower-edge motion follows [Material bottom sheets](https://m1.material.io/components/bottom-sheets.html).

**References for future changes** · Search the web for supporting ideas before refining interactions. Check the actual app against those references on small screens and with enlarged text. Compare the [StPageFlip demo](https://nodlik.github.io/StPageFlip/demo.html) and [shadow parameters](https://nodlik.github.io/StPageFlip/docs/), [Material search transitions](https://github.com/material-components/material-components-android/blob/master/docs/components/Search.md), [Expo animation guidance](https://docs.expo.dev/develop/user-interface/animation/) and [React Native Animated](https://reactnative.dev/docs/animated). Sirum uses its existing native transforms and gradients without adding a page-rendering dependency.

**Checks on December 28** · TypeScript, Expo lint, 156 tests, six SQLite migrations, whitespace checks and 134 local documentation links passed. Three older links now point to the v1.8.3 changelog in Git history. The app version and release package are unchanged.

**Android checks** · A disposable API 37 emulator ran the development build with a test EPUB.

- Filtered the device scan and imported the book. Settings search opened Page turn. Reader → Notes offered only the Contents panel preferences.
- Dragged a selection from paragraph 3 to 11, crossed the fixed end into paragraph 14, saved a note and reopened the highlight. Checked both turn directions and a canceled swipe.
- Search returned 85 lines across the book and 17 in the chapter. Opening a result landed on the expected text.
- At 360 dp with 140% text, checked Library filtering and Back, opened reader search, changed to Paged, dismissed the library and custom-color sheets and turned both a chapter and a page.
- A fresh run at the same size confirmed that the closing paragraph stayed together. The three pages contained paragraphs 1–8, 9–16 and 17. Swiping back restored the same boundaries. No text was lost or repeated.

Physical phones, iOS and the production update prompt remain unverified. The fast Library load did not allow a visual check of a prolonged grid shimmer.

## v1.9.0 release checks

[Android release record](./android-releases.md#v190-signed-android-build) · [Release notes](./changelog-v1.9.0.md) · [Reader Guide](../guide/reader-guide.md)

Android version code 15 keeps the original package. The reader, scanning and settings changes below ship together in one universal APK. No dependency or database migration was added.

The signed v1.8.3 upgrade preserved the installation, folder permission, linked library and reading data. The two backup exports matched apart from creation time. The 45.83 MB download installed at 80.6 MB on API 37 x86-64, down from 81.7 MB. The [release record](./android-releases.md#v190-signed-android-build) has the size breakdown, checks and limitations.

## Development after v1.8.3

### Pre-build verification

- A device scan could replace a working folder link with a path that requires all-files access. Sirum now checks the original before changing that link. Reimporting an identical file can still repair a missing or changed source. The importer checks the chapter count and index range. A rebuild keeps the book ID and format and updates the location and index together.
- Import results, completion alerts and shared reports use the same counts. Duplicate-only runs now say how many books are already in the library. Retry includes only failed files.
- Settings search matches tab names together with their controls. Try **motion shimmer** or **indicators category count**.

On an isolated Android API 37 emulator, a folder import ran in the background with EPUB, Markdown, PDF and TXT files. A debug upgrade preserved the installation. A filtered device scan then found the four test books among five files. Reimport kept four IDs, four folder links, matching index counts and the PDF position. With all-files access revoked and the app restarted, the PDF reopened on page two of four and Markdown opened with formatting. PDF search narrowed four matches to one on the current page and opened the matching passage.

A second isolated installation verified TXT and EPUB access with only the folder grant. The TXT passage was visible again after a debug upgrade. Swiping the EPUB opened Part 2. A folder rescan reported four existing books and preserved both reading positions. The foreground service stopped after completion.

**Known Android behavior** · Changing system font size to 140% while Sirum was in the background returned to Library and logged an Expo Router warning about a second mount. Both saved positions survived. Deep links and tab swipes worked afterward. Searching **motion shimmer** returned one result and opened the highlighted Loading animation card. Kept Android's default activity recreation because handling the change in place left visible text at the old size until the next tab change.

**Checks** · Expo lint, TypeScript, 154 Node tests, six migrations, local Markdown paths, whitespace checks and Android debug assembly passed. The signed v1.8.3 APK still matches its recorded SHA-256. Physical devices, iOS, live sync and a signed release upgrade remain untested in this pass.

### Search, motion and layout refinements

- **Slide left** is the screen default. **Slide up** enters from below. Back reverses the slide. Tabs use the same axis in tab order. Stored `fromLeft` and older backups resolve to Slide left. Page turns remain independent.
- **Search files** filters scanned or manually chosen files by filename, extension and decoded location without opening books. Selection tools affect matches and the hidden count tracks checked files outside the filter. Adding includes all checked files. Leave search to reorder. Scan, backup, sync, help and update actions share a wrapping row.
- Reader search **⋮** holds Match case, Whole words and Current chapter only (Current page only for PDFs). Narrow scans keep the original navigation index. Both exact and prefix cache reuse respect the search scope.
- Selection cards wait for overlay bounds and use the touch position for horizontal placement, independent of glyph estimates. Undo can follow a finger in any direction. Short drags return, longer drags and throws dismiss. The timeout pauses during a gesture.
- Controls compare their available width with the device [font scale](https://reactnative.dev/docs/usewindowdimensions). Crowded choices switch to a menu. The Aa editor can wrap flow options and stack navigation buttons.
- The offline Guide starts with tappable topics, then numbered instructions and callouts. Release summaries moved to the end. See [GOV.UK guidance on structuring content](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/tone-of-voice/clear-structure/). Search the web for supporting ideas and check platform documentation before extending these patterns.
- Android could stop the app after a fast scan completed before the service started. Keep the first notification through [foreground service promotion](https://developer.android.com/develop/background-work/services/fgs/troubleshooting), coalesce concurrent launches and remove progress after promotion when no tasks remain. The result uses its own notification ID.

**Verification on December 27, 2026** · TypeScript, Expo lint, all 150 Node tests, six migrations and local Markdown links passed. On a disposable API 37 emulator, a five-file device scan imported a single filtered EPUB. Searching “light” in that book returned 85 lines across chapters and 17 in the current chapter. Whole words excluded “lights”. The scoped result jumped to the correct chapter. Checked popup placement in captured frames, diagonal Undo dragging, Slide left as the initial choice, selecting Slide up, and the Customize dropdown at 140% font scale. Guide topic links and search worked at the larger size.

The initial debug session exposed a foreground-service timeout after a fast folder scan. Rebuilt the native debug app, checked the embedded guide against the repository and installed it over the test app. Repeated four-file scans completed with a result notification and stopped the service. Clearing one Markdown match preserved three hidden checks. The process stayed alive without fresh JS errors. The first session logged Reanimated shared-value warnings and a router remount warning when changing Android font size. These did not recur in the final scan and guide check. No physical phone, iOS, live sync or release build was tested in this pass.

### Earlier development changes

- Highlight actions grow from the selection and use the edges of the card for touch feedback. The selection stays visible in the book. Saved notes use passage styling in the edit row. The new **Reader → Notes** preference starts on and works independently of Contents. A direct marker tap always reveals its note.
- The Aa editor morphs between its main, typography and layout pages. Dropdowns, link previews and reader menus use the same entrance timing. Search grows from the toolbar and reverses on exit. **Reader → Navigation → Page turn** pivots around the edge in the direction of travel. Scrolled chapter previews follow the finger. Continuous flow stays vertical.
- Shared animation builders use [Reanimated layout transitions](https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/layout-transitions/) and [transform origins](https://reactnative.dev/docs/transforms). Folds and Android scrollbar fades run on the UI thread. Repeated line measurements and native action lookups no longer force the same work on each menu switch. Reduced motion skips the new movement.
- Appearance, Library and Reader each have three tabs. Swipe across the title or tab row even when a slider or theme carousel needs horizontal gestures in the body. Search results include the tab and open the matching section. Reader Guide and Sync use the offline reading and optional sync illustrations. Android notifications use Sirum’s monochrome mark.
- The Android welcome tour offers optional [notification permission](https://developer.android.com/develop/ui/compose/notifications/notification-permission) and points to device scan setup in Import. Following the [runtime permission guidance](https://developer.android.com/training/permissions/requesting), users can skip either. Android 11+ opens [All files access](https://developer.android.com/training/data-storage/manage-all-files) for the GitHub app. This grants broad read and write capabilities. The scan only enumerates readable shared files. Android 7–9 use read permission. Android 10 retains [folder and file picking](https://developer.android.com/training/data-storage/shared/documents). See [packaging considerations](./building-and-packaging.md#during-development) before considering Google Play.
- Native enumeration yields at most 200 matches per batch, skips symlinks, Android/data and Android/obb, and stops on leaving Import. Device results start unchecked. The folder picker and manual importer stay available. Linked shared originals are checked against their stored digest on open. Regrant access or reimport matching files after a permission change.
- The new note preference and turn style are portable. Update clients together when using backups or sync because older builds can reject unfamiliar settings.

### Development checks

TypeScript, Expo lint, 147 Node tests, six SQLite migrations and local documentation links. A local debug build on a disposable API 37 x86_64 emulator exercised permission setup, returning without granting storage, scanning Documents and Downloads, selecting and linking EPUB, PDF, TXT and Markdown, and the branded Android notification. Checked tab swipes on all three pages, search routing to the note toggle, creating and reopening a highlight, folding and revealing the note, the marker override, More and Back, Aa subpages, reader search (85 results), a chapter turn mid-drag and after release, reduced motion and guide artwork. The updated guide body is checked against Expo config separately. The debug install was built before the final documentation edits.

Physical devices, removable media, older Android versions, iOS, live sync, TalkBack and frame-time profiling remain unverified. No release build was requested.

## v1.8.3 Android release

**Android code 14** · [Release notes](https://github.com/Jethan-B4/Project-Sirum/blob/02db2b842fda6a4d0c4fdd2d3da54642f0f5b45b/docs/changelog-v1.8.3.md) · [APK, checksum and verification](./android-releases.md#v183-signed-android-build) · [Upgrade guide](../guide/reader-guide.md#updating-on-android)

- Reviewed `a411455` against v1.8.2. The guide now prepares case-insensitive search text once when it opens. The patch below covers confirmations, guide navigation, paged lists, reading styles and separate transition and loading choices.
- Circular controls and rectangular actions use the same touch feedback. A disk spreads from the press toward the center, stays visible during a hold and fades on release or cancellation. Icon feedback is limited to a 36 dp circle inside the existing touch area. Filled buttons use a contrasting tint. Reduced motion shows a static tint.
- [Android ripple masks](https://developer.android.com/reference/android/graphics/drawable/RippleDrawable) and [React Native Pressable](https://reactnative.dev/docs/0.88/pressable) informed the design. Sirum clips an animated child inside the rounded control so the corners follow the actual shape across platforms. Idle buttons keep no ripple views mounted.
- Expo lint, TypeScript, all 144 Node tests and six SQLite migrations passed. Added coverage for off-center touches, hit slop and wide or tall buttons. In an Android API 37 preview at 420 dpi, sampled holds on Back, Export backup and the first schedule choice stayed within their respective boundaries with a two-pixel tolerance for antialiasing.
- The signed 46.92 MB universal APK upgraded v1.8.2 in place. Verified the eight-book backup before and after, confirmation cancellation, schedule registration, all three pagers, guide and book search, annotation previews and chapter turns. Installation measured 81.7 MB on Android API 37 x86-64. See the [signed upgrade checks](./android-releases.md#upgrade-test-from-v182) for measurements and remaining device and account checks.

## Interaction patch after v1.8.2

**Included in v1.8.3** · [Reader instructions](../guide/reader-guide.md#changes-in-v183) · No database migration.

- Native confirmation dialogs explain manual sync and its preference priority, sign-out, cloud deletion, backup export, schedule changes, restore, storage maintenance, forgetting the scan folder, category deletion, clearing manual placements, book style resets and clearing searches. Restore reviews the validated file before any merge. Scheduled backups continue without a prompt. Existing book removal reviews and highlight Undo remain available.
- [Reader Guide](../guide/reader-guide.md) search uses visible Markdown text, including tables and list entries. It retains the last query while the guide stays open. Results link to measured blocks, with individual list items as destinations. Book search and annotation passages and notes share the active reading style.
- Import history, Storage by book and detected backups share a five-row pager. The history uses the latest 200 events with a consistent tie-break on insert and read. The pager mounts only one page. Horizontal gestures supplement labeled arrows and a live page count, following [W3C carousel guidance](https://www.w3.org/WAI/tutorials/carousels/).
- The [Android nested navigation example](https://developer.android.com/reference/kotlin/androidx/compose/animation/AnimatedContentTransitionScope) moves left on entry and right on Back. The requested default moves right on entry and left on Back. Both directions are available. Tabs use their relative order. Stored screen choices are preserved. Reader turns have a separate direction-aware slide, fade, zoom and off switch.
- Appearance controls loading animation separately for main screens and the reader. Ready content no longer waits on a timer. Legacy lazy transitions resolve to Fade without changing stored settings. The new device preference travels in folder backups only. Restore new preferences with a compatible build. See [sync notes](./cloud-sync.md).
- For future UI changes, search the web for relevant standards and examples, then check the proposed interaction against the installed SDK and Sirum’s mobile behavior.

**Checks** · Expo lint, TypeScript, 142 Node tests and six SQLite migrations passed. On an isolated Android API 37 emulator in Expo Go, searching for “magnifier” opened its instruction. Android Back canceled the export and storage reduction prompts. Seven synthetic imports plus an existing book gave two pages. The forward arrow and reverse swipe worked in Import history. A forward swipe opened the last three entries in Storage by book. The Reader dropdown saved Slide with turn and Appearance showed Slide right with loading set to Reader.

**Reader and navigation** · A synthetic TXT highlight and its expanded note showed the same serif text and dark paper as the book. The word “Example” measured 45 pixels high in all three places. The first navigation check caught a Library placeholder appearing as focus changed. The Library now keeps rows mounted while refreshing the same query and hides them for a different search, sort, filter or category. With Relaxed timing the reader entered from the left and exited to the left on Android Back. The covers stayed visible in the return samples and the settled Library screenshot matched the starting screenshot byte for byte.

**Limits** · Expo Go used the shared JavaScript paths. A swipe starting at the system edge triggered Android Back, so the annotation check used More → Contents. Still check native edge exclusion, account prompts with live Google sync, scheduled writes, restore and multi-file backup selection, physical device timing, screen readers and iOS. No cloud changes or published APK.

## v1.8.2 Android release

**Android code 13** · [Reader Guide changes](../guide/reader-guide.md#changes-in-v182) · [APK, checksum and verification](./android-releases.md#v182-signed-android-build) · [Upgrade guide](../guide/reader-guide.md#updating-on-android)

- The two patches below cover highlights, the offline guide, cloud sync, storage reports, chapter turns and the Android widget. The package ID, backup format and database schema stay the same.
- Restore now compares preferences after translating book IDs. A regression test with 160 per-book settings and one layout preference took three SQL writes. Restoring again made no setting writes and preserved timestamps and pending changes.
- Replaced HTML the in-app Markdown renderer skipped. The guide test checks actual topic links, ignores sample links inside code and rejects raw HTML.
- TypeScript, Expo lint, all 138 Node tests and six SQLite migrations passed. In an isolated database, two restores of a v1.8.1 export matched four reimported books with new IDs. The EPUB note and bookmark followed the chapter to its new index and offsets without duplication.
- The signed APK upgraded v1.8.1 in place. The two device exports matched except for the export time. Verified both storage modes, folder restore, the upgraded widget and opt-out, offline Help and About, the note toolbar, Undo, swipe dismissal and chapter turns in both Scrolled and Paged. The 46.91 MB download measured 81.6 MB installed on API 37 x86-64. Physical ARM testing and live sync timing remain open.

## Highlights and offline help after v1.8.1

**Included in v1.8.2** · [Reader instructions](../guide/reader-guide.md#changes-in-v182)

- A translucent note marker sits at the right edge of the first marked line. Notes starting on the same line share space. The markers use native text measurements and add no rows to the passage. Tap one to open its note.
- The selection toolbar and Annotations share the **Note** control beside **…** and a sliding disclosure. The same motion applies to FAQ answers. The toolbar changes size in place for More and Back. Reduced motion and the **None** setting skip these animations.
- The delete **×** uses the selected color against a contrasting background. Swipe a message horizontally to dismiss it. Tapping **Undo** still restores the highlight and its note.
- **Settings → Help → Reader Guide** reads the bundled English Markdown with the same renderer as release notes. Guide topic links jump within the document. The guide also appears in Settings search. No new dependency or database migration.

**Verification** · TypeScript, Expo lint and all 137 Node tests passed. Tests cover notes sharing a line, guide anchors, the embedded Markdown and Settings search in English and Filipino. The local signing script passed a syntax check during patch testing.

On an Android API 37 emulator, the debug APK contained the current guide. Help opened it and the **Notes** link jumped to **Highlights and notes**. FAQ answers switched and collapsed. In a test EPUB, pixels below the annotated line matched before and after saving a note. Checked the marker, blue delete control, both note accordions, More and Back, Undo restoration and swipe dismissal. A blank frame seen on the return from More prompted a fade adjustment. Motion and narrow landscape layouts still need physical device testing.

## Sync, storage, chapter turns and widget after v1.8.1

**Included in v1.8.2** · [Reader instructions](../guide/reader-guide.md#changes-in-v182) · [Sync implementation](./cloud-sync.md#smaller-downloads-and-batched-merges-in-v182)

- **Sync and restore** use batched SQLite operations and stop legacy EPUB reconstruction at the last referenced chapter. A revision-bound partial download can reuse unchanged annotations and settings. Uploads retain the full snapshot and revision check. No database migration or service changes.
- **Import and storage** starts with a labeled chart and a device preference for Simple or Comprehensive. Comprehensive includes linked counts and a size breakdown. Searching for Storage by book opens the detailed view without changing the saved choice.
- **Text chapters** preload publisher fonts and keep adjacent Scrolled and Paged passages mounted offscreen. The visible passage can take over the same measured view. Screen readers, Continuous and fixed PDF pages retain their own paths. Searches, slider jumps and Back still resolve their exact offsets.
- **Android widget** shows up to three books with cover art or initials, progress, format and author. Only shortcut-specific changes require rebuilding the app icon menu. The existing opt-in controls both surfaces.

**Verification** · TypeScript, Expo lint, six SQLite migrations and all 134 Node tests passed. An in-memory merge of 2,000 highlights used 25 batched lookups and 25 writes. Reapplying the same highlights made no changes. Tests cover rollback on an ID conflict, legacy skipped chapters, matching cloud revisions and a concurrent cloud edit. Live authenticated transfer time remains unmeasured.

On a read-only Android API 37 emulator the development build linked six books. Simple and Comprehensive agreed on the total, the choice persisted, and the detailed report counted six linked files. The 3 × 3 widget showed a cover and two letter tiles. A tap resumed the correct EPUB. Disabling the option cleared the widget rows and saved launcher list. A five-chapter EPUB with an embedded font opened in the refreshed development bundle and passed forward turns, Back and Paged boundary checks in both directions. An earlier development session showed a linked-file error on the first open. It did not recur with the same linked original after restarting Metro and the app. Physical device checks with rapid turns and large illustrated chapters remain open.

## v1.8.1 Android release

**Android code 12** · [Release summary](../guide/reader-guide.md#changes-in-v181) · [Signed universal APK, checksum and verification](./android-releases.md#v181-signed-android-build) · [Upgrade guide](../guide/reader-guide.md#updating-on-android)

- Packaged the reader patch and universal size improvements. The APK decreased from 54.41 to 46.89 MB. On an Android API 37 x86-64 emulator, installation size fell from 93.9 to 81.6 MB with the same four linked books. The 50 MB installation goal remains open.
- The signed upgrade preserved PDF page 2, its bookmark and the existing backup folder. Comparing the two exports showed identical book, position, bookmark, highlight, category and membership records. The timestamp changed and the second export included the library order selected during testing.
- The release opened its embedded notes in About. PDF search returned four results with both filters enabled. Six sampled frames from a jump from Original page 2 to the page 3 result showed the destination as the first Text view. No intervening Text page 2 appeared in those frames.
- Paged TXT with Lora preserved line order across forward and reverse turns. A repeat export kept the saved text position, PDF bookmark, PDF highlight and both book settings. A faint one-pixel edge remains visible at high magnification with Lora. See the [signed reader checks](./android-releases.md#upgrade-test-from-v180).
- TypeScript, Expo lint, 128 automated tests and all six migrations passed. The new tests cover interrupted preview loading, cached results and retry after read failures. The [packaging checklist](./building-and-packaging.md) covers the remaining device tests.

## Reader patch after v1.8.0

The [reader guide](../guide/reader-guide.md#changes-in-v181) covers the new controls in [v1.8.1](./android-releases.md#v181-signed-android-build). The signed v1.8.0 APK and release notes are unchanged.

- Paged turns, slider previews and text jumps share boundaries calculated from native line, image and footer measurements. Virtualized chunks keep estimates until mounted. Short pages use a trailing spacer to align the last page.
- PDF Original keeps the image view mounted between turns. The reader retains the current page for a pending turn and waits 220 ms before showing progress. Text view uses the shared passage component. The native module reads PDF text and link rectangles on Android API 35+ and uses PDFKit on iOS. Search and annotation snippets skip bitmap rendering. Pages without text fall back to Original. There is no OCR. Extracted text and the ordering of complex layouts depend on the platform.
- PDF bookmarks and resume retain the original one-unit page index. Highlights store the page index and a UTF-16 range relative to that page’s base. Always use the annotation’s page index when navigating. Text offsets from different pages can overlap. No schema change or book reimport is needed.
- Markdown headings accept fragment links, including duplicate names with numeric suffixes. Common web and contact addresses use the existing link preview. TXT and Markdown retain their existing selection, note and style controls.
- Search supports case and Unicode whole-word filters. It shares in-flight reads, remembers up to four completed result sets and visits matching chapters directly when narrowing a complete search. The text budget remains 512 chapters and 1,048,576 UTF-16 units. The 200-line cap still applies. Annotation previews read each highlighted chapter once and show the first result immediately. Subsequent updates are batched. Reopening reuses completed previews and retries failed reads.
- The More button handles the Contents swipe without blocking press feedback. Common rectangular controls use bounded Android ripples. The highlight actions menu has a fixed Back row and scrollable actions. Appearance and Reader each offer five animation choices. Screen style stays on the device. Page style and per-book settings participate in reading-data backups.
- Added Alegreya Sans, Neuton and Lora from Google Fonts with OFL notices. The three font files total 540,628 bytes before compression. See the release measurements above.

### Reader patch verification

- TypeScript, Expo lint, 126 Node tests, all six migrations and the whitespace check passed. The Android universal debug build ran on an isolated API 37 emulator. The test library contained one linked EPUB, PDF, TXT and Markdown file each.
- A Markdown link preview opened the matching final heading and **Go to passage** revealed its text. A separate regression test checks that a full-screen cover cannot push its bottom margin onto a blank page.
- A 500-line TXT fixture exposed a missing line when hiding the status bar changed the available height. Paged mode now keeps the top inset stable while the controls toggle. After the fix, consecutive screenshots showed lines 001–037, 038–077, 078–117, 118–157 and 158–197. Turning back from page three showed 038–077 again. Holding More showed a circle clear of the adjacent Aa button.
- In PDF Original, an embedded link opened the confirmation dialog. Swiping turned the page, search found four matching lines, and choosing a result opened Text on page three. A long press opened selection, More and Back worked, and the saved highlight appeared. The search jump briefly showed the previous page in Text. A subsequent change commits the view switch with the destination. See the signed upgrade test above for the follow-up.
- Remaining checks include iOS compilation and PDFKit behavior, fallback on Android below API 35, physical-device animation timing and ARM installation size.

## Universal Android packaging after v1.8.0

The release policy is [one universal APK per version](./building-and-packaging.md#universal-apk-and-installed-size). The v1.8.0 universal release is unchanged. Its four CPU-specific test files were moved out of the release directory. Future updaters select only the exact universal filename. Signing rejects a partial CPU set and EAS production checks require a single APK.

### Size measurements

| Android API 37 x86-64 | Universal v1.8.0 | Optimized development build |
| --- | ---: | ---: |
| APK download | 54.41 MB | 46.53 MB |
| APK plus extracted x86-64 libraries | 82.90 MB | 74.15 MB |
| App installation reported by Android | 93.9 MB | 81.3 MB |

The local test used release optimizations with a test signature, the same emulator profile and an empty library at measurement time. App installation excludes cache and user data. The **50 MB installation goal remains unmet**. The 46,528,037-byte test APK includes 35.92 MB of compressed native code across four CPUs. Android also extracts the selected libraries, about 27.6 MB on x86-64, and stores compiled code and other files. ARM64 APK plus libraries is approximately 72.50 MB before compilation. Physical device measurements are pending.

- Enabled JavaScript bundle compression. The packaged bundle dropped from 6.21 MB to 2.48 MB. Check cold-start performance on older devices.
- Removed unused Expo UI and device detection dependencies. Sirum uses its own toolbars and no longer needs a CPU query. Replaced the one auto-brightness glyph that brought in a second icon font with a small SVG.
- Removed redundant GIF and WebP decoders from React Native Image. The reader still uses Expo Image. An imported test EPUB displayed both formats and opened the WebP zoom viewer.
- The optimized APK passed ZIP integrity and 16 KB ZIP alignment checks, retained the WorkManager constructor and launched with an empty crash log. Expo introspection verified the generated settings. TypeScript, lint, 118 automated tests and all migrations passed.

## v1.8.0 Android release

**Android code 11** · [Release notes](https://github.com/Jethan-B4/Project-Sirum/blob/97ebab23a0cb9afba95775f592071f76a254c126/docs/changelog-v1.8.0.md) · [Signed APKs and checksums](./android-releases.md#v180-signed-android-build) · [Upgrade guide](../guide/reader-guide.md#updating-on-android)

### Release preparation and verification

- The universal configuration explicitly sets all four Android ABIs so a previous single-CPU prebuild cannot leave the release targeting one CPU. Signing checks the embedded release notes, version, JavaScript bundle, required libraries and compression mode before writing the final artifact.
- When Android declines to start a foreground service, a subsequent user action can now request promotion even if an earlier task is still active. Clearing a progress notification also releases its service slot.
- Root navigation now applies the app theme to status icons. The focused reader retains its own fullscreen and color controls. This prevents white icons persisting on light screens after leaving a dark book.
- TypeScript, Expo lint, all 116 Node tests, all six migrations and whitespace checks passed. Added coverage for universal packaging, invalid CPU selection, PDF bookmarks and Markdown highlights in backup and sync merges, and the device-only scope of count settings.
- A signed in-place upgrade from v1.7.0 to v1.8.0 and a subsequent switch to the x86-64 package retained the test library and Android installation identity. Installation alone fell from 93.9 MB to 56.6 MB when switching from universal to x86-64 on the API 37 emulator. See the [upgrade test](./android-releases.md#upgrade-test-from-v170) for the procedure, results and remaining device checks.

### Text files, counts, search and Help

- Manual import, folder scanning, formats, linked files and the shared reader support Markdown. TXT and Markdown both read UTF-8 and BOM-tagged UTF-16. One index entry points to the original. The existing marked dependency and EPUB presentation code format Markdown on demand without fetching images. Raw HTML is escaped and web links keep their text ranges. Notes over 1,048,576 normalized UTF-16 units or unparseable documents open as plain text. A cover export for either format uses the decoded reading text. Fixed-page PDFs only support local cover changes.
- Settings → Library → Book counts controls the header and tab badges separately. Both default to Always. The header uses the unfiltered All total and its conditional mode follows All. The two settings use the existing preference store and backup validation. No migration is required.
- Reader search uses a flexible footer that fills the remaining results area and adapts as matches arrive. The input delay is 120 ms. During one search session, up to 512 chapters and 1,048,576 UTF-16 units stay in memory. Narrowing a complete query skips chapters without matches. Interrupted, capped or incomplete scans never establish exclusions. In the 600-chapter regression fixture, extending the query required one additional source read.
- The Settings header opens local search across translated and English labels and common keywords. Results show the path, open the matching section and expand nested option groups when present. Help groups 16 questions into four swipeable pages with direct page controls. About places both update actions together with wrapping on narrow screens.

**Checks** · Expo lint, TypeScript, 115 Node tests, all six migrations and whitespace checks passed. An isolated API 37 emulator running the existing native debug build with the new JavaScript verified linked folder import, a UTF-16 TXT with an accented character, Markdown heading and list rendering and 21 matching lines. A repeated scan detected both duplicates. A 650-section EPUB showed a selectable first result with loading rows down to the keyboard and finished with the expected first and last sections. Settings search opened Book counts and returned to results. Hiding the header left the active All count visible. FAQ swipes, answer expansion, page controls and neighboring About actions worked. The final Settings word-prefix refinement was checked in Node. No release build, physical-device or iOS test was performed for this patch.

### PDF, background work and installation size

- Android now promotes user-initiated progress notifications to a data sync foreground service. The first active operation owns the service notification. Another active operation can take over when it finishes. Manual export and restore report progress, while scheduled Android backup stays on WorkManager. A verified download waits for the user to return before opening the installer. iOS requests temporary background execution time.
- The original v1.8.0 updater could select a CPU-specific file and fell back to the universal file. The [current release policy](./building-and-packaging.md#universal-apk-and-installed-size) supersedes this experiment. Tag, URL, size and SHA-256 checks still apply.
- Compact icon buttons and selection actions share a translucent circular outline, hold animation and spring return. Reduced motion preserves immediate feedback. Library swipes use the reader’s angle, direction, distance, speed and cancellation checks. The selected category stays visible in the horizontal strip.
- The PDF adapter uses Android PdfRenderer and iOS Core Graphics. Import records page count and title, stores a small first-page thumbnail and reserves one position per page. The shared reader uses its normal library, bookmarks, progress, contents, slider, page gestures and image zoom. It renders the current page and neighbors on demand with a 2,048-pixel maximum edge and a five-file temporary cache. Unlocked PDFs up to 20,000 pages are supported. Text extraction, full-text search, highlights and reflow are unavailable for fixed pages.
- The native release preserves the original package ID and signing key. The signed v1.7.0 APK and changelog are unchanged.

### Development checks

TypeScript, Expo lint and 108 Node tests passed. The suite covers PDF index offsets, on-demand rendering, cache eviction, damaged files, notification handling, backup recovery, sync conflicts, CPU targeting and updater digest validation.

On an isolated Android API 37 emulator, a four-page test PDF imported in place. Initial testing exposed an extra viewport caused by text pagination. The corrected image path showed page 2 and 2/4 together after one swipe. Zoom opened, a page 2 bookmark appeared in Contents, and reopening from Library restored page 2 at 50%. A horizontal gesture across the populated 29-book grid switched to an empty Travel category.

A first background import left the last progress count visible after the service stopped. The Android implementation now removes the service notification and posts the result under a different ID. In the repeat test, Android showed **Import finished** with 28 added, 29 duplicates and zero failures while the emulator was on its Home screen. After another export followed by Home, the folder contained one device file. The completion notification read **Backup saved and verified** and the restore preview showed 57 books and one bookmark.

The offline x86-64 debug build passed 16 KB alignment. Its 30 native libraries were uncompressed and all belonged to that CPU. See the [signed builds and measured sizes](./android-releases.md#v180-signed-android-build) for the release figures.

Metro logged a Reanimated warning about reading a shared value during render. Its source remains unconfirmed. Live Supabase, a timed scheduled task, installer handoff, iOS and physical hardware remain unverified.

## v1.7.0 Android release

**Android code 10** · [Release notes](https://github.com/Jethan-B4/Project-Sirum/blob/5349356e9177e27b6f367b4c8fe8b069a5c07dba/docs/changelog-v1.7.0.md) · [APK verification](./android-releases.md#v170-signed-android-build) · [Upgrade guide](../guide/reader-guide.md#updating-on-android)

- Appearance offers eight palettes. Teal, Rose and Amber tint light and dark surfaces while preserving Sepia and Pure black. Backup validation and the palette picker share one list.

- Import history, cover repairs and book writes now share a SQLite write queue. A book transaction that encounters a temporary writer lock retries up to three times over 250 ms. File preparation stays concurrent. Regression tests cover ordering, persistent contention and immediate failure on unrelated errors.
- Folder exports now use one stable filename per device. Android resolves provider display names even when document IDs are opaque, verifies writes and keeps a temporary private recovery copy during replacement. iOS uses the installation ID and atomic writes. Previous exports remain available. See the [Reader Guide](../guide/reader-guide.md#import-history-storage-and-backups).
- Manual sync keeps the existing JSONB format. A local fingerprint and cloud revision let repeat syncs skip unchanged transfers. The app avoids redundant writes and shows stage progress in Settings and Android notifications. See [the schema comparison and test plan](./cloud-sync.md#why-one-snapshot-per-account).
- The reading style popup now fits a maximum width of 288 dp. A swipeable row shared with Reader settings shows 15 page and ink pairs, including Blush, Lavender, Forest and Plum. At full popup width, three groups of five fit beside a fixed custom color button. The row adapts to the available space and reopens on the selected theme. Existing color values still work. The lighter Sepia from Settings is labeled Parchment.
- Pure black dark mode sets all three app background and surface colors to black across every accent. Cards, navigation, dialogs, the style editor and toolbars follow the palette. Borders and progress indicators remain visible. Page colors remain independent.
- History has a persistent **Simplified** switch. List covers use more of the existing row space. Compact icon presses show a 34 dp translucent accent circle inside the touch target.
- **Appearance → App language** adds Filipino, Spanish, French, Simplified Chinese, Portuguese, German, Japanese and Indonesian alongside English. Navigation, main settings, common reader controls and sync stages use the selected language. Some detailed help, messages and accessibility descriptions remain in English.
- Expo Router stacks and tabs, app dialogs, reading panels and loading transitions use the selected timing. Quick, Balanced and Relaxed book transitions run for 340, 510 and 740 ms respectively. Books slide up and down. A single placeholder carries the initial wave into the content reveal. Page turns keep their reader setting.

### Verification for v1.7.0

All 106 Node tests, TypeScript and Expo lint passed. The migration verifier now runs all six migrations with Node 24 SQLite and checks foreign keys. Missing dependencies used to skip the check silently. Earlier Android emulator checks confirmed black pixels on Appearance cards and the reader popup, and the return of softer backgrounds with Pure black off. The compact popup showed three complete groups of five swatches. Closing and reopening it with Forest selected returned to the third group. The custom editor opened and cancelled correctly in the previous pass. Tests cover all eight accent palettes, the contrast of all 15 reading themes and the number of swatches that fit at different widths.

The Node suite includes file replacement and recovery, cloud request counts, conflict handling, language validation and a SQLite merge that changes only one preference across different book IDs. Android Expo Go checks covered Filipino navigation, Simplified History, opening a book, reader search, system Back to History and the toolbar arrow to Library. See [signed Android checks](./android-releases.md#v170-signed-android-build) for native testing. Live Supabase sync, iOS and physical-device animation measurements remain unverified.

## v1.6.0 Android release

**Android code 9** · [Release notes](https://github.com/Jethan-B4/Project-Sirum/blob/cd01eda9a0a6ca0e703512c4b30f95493c9b9543/docs/changelog-v1.6.0.md) · [APK verification](./android-releases.md#v160-signed-android-build) · [Build steps](./building-and-packaging.md)

This release adds local Android notifications for available releases, APK download and verification, import totals, storage work and failed scheduled backups. Permission is requested in context. Android controls delivery. The existing installer still checks length and SHA-256. There is no new background download service.

### Imports and reading

- The picker and folder scan share two import workers. SQLite writes are serialized and chapter inserts use batches of 128. The file identity check still streams all bytes. A bounded ZIP directory reader requests the EPUB container, package, encryption information, cover and navigation. It checks entry paths, declared limits, actual inflated lengths and CRCs. Chapters are decoded on demand. Unsupported ZIP64, encrypted and multi-volume archives are rejected.
- New books use the local **/spine** text directory marker. Section ranges reserve UTF-8 byte lengths for exact UTF-16 offsets inside each section. Overall progress and page totals are estimates. The reader holds adjacent pages in memory and materializes only referenced media for display. Search and annotation excerpts avoid media writes. TXT is normalized when opened.
- **Reduce book storage** checks the private original and compares normalized text against every old chapter before changing its directory marker to **/source**. The legacy index stays unchanged. **Link existing books** is a separate opt-in action for matching originals. Linked books rely on persistent local Android document access. A changed hash is rejected on open. Reimporting identical bytes can repair a moved link.
- New reading snapshots include the chapter reference and base to map positions between index types. Restoring a pre-patch snapshot against a new EPUB can require one full text pass to rebuild the previous chapter boundaries. Use the updated reader on both devices.
- The installed app plus data budget is 100 MB. Readers can track it in **Settings → Import and storage**. Android installation overhead, pending APKs, copies and large media can exceed it. Linking saves a second copy and leaves the original on device.

### Interface

List entries show original size, linked status and a chapter or estimated page total. The reader search counter reports matching lines up to 200. Selection closes on navigation. Android shortcuts use sampled cover bitmaps with a letter fallback. Touch feedback, holds, drag timing and direction checks for swipes were adjusted. Reading settings expand by topic, navigation layout lives in Appearance and Backups has its own settings page.

### Design and test references

The local Lithium 0.24.6.1 APK was inspected statically for folder, scanning, ZIP and gesture resources. Its exact timings were not measured. Sirum uses scoped file access. Related guidance includes [Android settings](https://developer.android.com/design/ui/mobile/guides/patterns/settings), [Android touch targets](https://developer.android.com/docs/quality-guidelines/core-app-quality), [Pressable](https://reactnative.dev/docs/pressable), [document access](https://developer.android.com/training/data-storage/shared/documents-files) and [Expo SDK 58 random access](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/).

A Node fixture run measured directory and metadata I/O separately from hashing. Overgeared read 286,398 bytes of 11,776,804 and indexed 2,062 sections. Lord of the Mysteries read 463,900 of 69,433,242 bytes and indexed 1,469 sections. Catching Fire read 111,866 of 512,965 bytes for 29 sections. These figures exclude copying, hashing, image resizing and database writes.

### Release checks on December 18, 2026

- The storage page counts older imports including recoverable titles and hides the reduction action when none remain. Help explains how to update in place. Before replacing a private EPUB, the reader now opens the selected archive through its seekable file handle as well as matching the hashes.
- Expo lint, TypeScript and 99 automated tests passed. Regression cases include upgrade availability from v1.5.0, counting legacy files and retaining private originals when a provider supports streaming but fails random access.
- The offline Windows Gradle release build succeeded. The signed universal APK passed the package checks recorded in the [Android release log](./android-releases.md#v160-signed-android-build).
- On a signed v1.5.0 to v1.6.0 upgrade, position and bookmark both stayed at 5% through storage reduction, linking and restart. An illustration rendered from the linked EPUB. The backup preview opened from the existing folder. The two-book sample measured 100.7 MB after updating and 99.4 MB after all three optional cleanup actions.
- On the first launch after the upgrade, the emulator stayed on the splash screen until the app was relaunched. This did not recur on subsequent cold starts or on a second installation of the signed v1.6.0 APK. Verify a physical-device upgrade before publishing. A folder scan recognized two duplicates and linked a third book, which reopened after restarting. Android delivered storage and import notifications.

### Development checks before packaging

- Expo lint, TypeScript, 97 Node tests, the Android module’s debug Kotlin compile and whitespace checks passed. A separate full archive test read all 3,560 indexed sections in the three local EPUBs and checked their ZIP integrity.
- Expo Go on a read-only Android emulator imported a 12-section fixture alongside an existing duplicate. It opened a legacy book and the new fixture, counted 12 matching lines, jumped to section 2, cleared a held selection after a trip to History, and displayed estimated pages and original size in List view.
- Use a native build for system notifications, persisted file grants after reboot, native shortcut artwork and installed storage measurements. The test used private-copy mode in Expo Go. Physical-device feel, prolonged storage, live update installation and iOS remain unverified. These early checks used the development build.

## v1.5.0 Android release

**Android code 8** · Release notes archived in commit `fc1a7d0` under `docs/changelog-v1.5.0.md` · [APK verification](./android-releases.md#v150-signed-android-build) · [Build steps](./building-and-packaging.md)

### Changes since v1.4.0

| Area | What changed |
| --- | --- |
| **Reader** | Note controls sit beside More. The excerpt folds independently. The magnifier marks the held character. Search uses reader typography, up to three preview lines and a temporary mark at the destination. |
| **Library** | A drop reserves the book’s position until the reader explicitly resets placements. Android can display up to three titles in a widget and long-press shortcuts. |
| **Appearance** | Preview palettes, use Android system colors, choose pure black in dark mode and set date and time formats. [Appearance instructions](../guide/reader-guide.md#appearance) |
| **Sync** | Google sign-in and manual two-way snapshot merge are optional. Sign-in alone never uploads the library. [Cloud setup](./cloud-sync.md) |

### Storage and upgrade behavior

1. New imports use bounded gzip compression when it saves space. **Compress chapter files** also handles older imports and recoverable copies.
2. Android verifies large duplicate illustrations against the original EPUB before freeing them. Opening an illustrated chapter can restore those files.
3. Local book images use memory caching. Android clears the old image cache once and trims expired temporary files and obsolete installers offline.
4. **Storage usage** separates cache from persistent data. Compare original sizes, full book folders and retained copies before clearing anything.

### Release review

- **Performance** · With home screen titles off, navigation no longer schedules a launcher refresh. Unchanged lists avoid repeated widget updates. Launcher labels have a length limit.
- **Account recovery** · A failed session read leaves offline reading available. A late response cannot replace a newer sign-in event. Failed status checks now display an unavailable state.
- **Automated checks** · Expo lint, TypeScript and 88 tests passed, including a new check that both npm manifests and the offline changelog match the app version. Earlier JVM checks verified exact duplicate-image recovery, per-book measurements and safe cleanup with a pending installer.
- **Signed upgrade** · The v1.4.0 test library retained 5% progress and its bookmark. Verified compression, image recovery, temporary file cleanup, search highlighting, annotation visibility, persistent drag order, theme controls and shortcut opt-in. See the [measured results](./android-releases.md#storage-and-launcher-checks).
- **Still to validate** · Live Google sign-in, cross-account database isolation and two-device sync require a configured service. Measure storage on the owner’s phone separately. Its reported 876 MB of user data included 203 MB of cache.

## v1.4.0 Android release

The [release notes](https://github.com/Jethan-B4/Project-Sirum/blob/e27c5e5f6335a5dd2165b9a3530dc464a2617d2e/docs/changelog-v1.4.0.md) cover the changes since v1.3.1. Android code 7 keeps the original package ID. The [Reader Guide](../guide/reader-guide.md) now opens with a quick start and links to common tasks, including a separate restore checklist.

The release review added a message when search reaches 200 matching lines. If access to a backup folder fails, the restore picker clears stale entries and still offers **Browse other files**. A temporary file cleanup failure no longer changes the reported result of a cover edit.

The first optimized APK failed at startup because R8 removed the Room constructor used by WorkManager. The Expo build configuration now preserves that constructor. A regression test checks the rule. Expo lint, TypeScript and all 79 automated tests passed. See the [signed APK record](./android-releases.md#v140-signed-android-build) for packaging checks.

## Loading on list and settings screens (v1.4.0)

Settings and the Import controls render as soon as their tabs open. Library, History, category lists and reader passages keep their loading placeholders. Import review and results retain virtualized rows. Import history reads its first eight entries on focus, checks one additional row to decide whether to show **Show more imports**, and keeps the visible rows in place while loading more.

## Selection precision, annotations and book covers (v1.4.0)

Selection handles move by grapheme, including within words. A magnifier follows the initial hold and either handle. Highlight and note previews fold independently in the toolbar and Contents. Reader settings control the initial state of each annotation disclosure. The annotation actions open beside their trigger. A long press on the left grip resizes Contents, with the width stored per book on the device.

Selecting one Library or History book exposes the cover picker. The reader can save a local cover or also export a separate EPUB with embedded artwork. TXT exports wrap the text in EPUB. The existing document ID, content hash and reading data stay with the Library entry. [Reader guide](../guide/reader-guide.md#change-a-book-cover)

Android Expo Go showed the magnifier above the held word. The annotation disclosures operated independently, opening More left the row in place, and reopening Contents restored the saved width and disclosure defaults. An exported EPUB passed an independent archive integrity check, including its embedded replacement image. [Verification notes](./sirum-agent-context.md#9-testing-notes)

## Reader interaction follow-up (v1.4.0)

The upper-right Contents gesture works with the reader toolbar hidden or visible. A fullscreen drag and a passage highlight preserve the hidden status bar. The Android note editor opens inside the reader and focuses the field immediately. On iOS the modal focuses the field when it appears. The editor centers above the keyboard and keeps its actions accessible. Shared bottom sheets track their grips on the UI thread and resume from their current height when a new drag interrupts a snap.

Dragging the progress slider updates the passage before release. Paged previews snap to a viewport page. Scrolled and Continuous previews use measured text positions where available. Auto follows the flow selected for the current window. Current-chapter previews reuse the mounted passage. Whole-book previews coalesce chapter reads as the thumb moves. The final release adds a single navigation destination.

Book search displays a skeleton during the scan and publishes the first selectable result immediately. Later matches arrive in batches, up to 200 matching lines. File details, storage totals and update sizes use decimal byte units. [Reader guide](../guide/reader-guide.md#reading-flow)

December 16 verification passed Expo lint, TypeScript and all 74 automated tests. In Android Expo Go, chapter drags changed the visible passage before release in Paged, Scrolled and Continuous. A whole-book drag in Auto changed both the chapter and the passage before release. A highlight kept the status bar hidden. Add a note opened the keyboard with the field focused and Save above the keyboard in portrait and landscape. The upper-right drag opened Contents three times with the toolbar hidden, visible, then hidden again. Android reported the system bar hidden on both fullscreen checks. The Library sheet expanded and collapsed to its original height, and tapping a search result opened Chapter 2. [Agent testing notes](./sirum-agent-context.md#9-testing-notes)

## Reader navigation and Library preferences (v1.4.0)

Paged turns and the progress slider use the viewport and the chapter layout. Whole-book pagination refines its estimated total as chapters are measured. Continuous scroll previews the neighboring passage above and below the current chapter. Auto selects Paged at 700 logical pixels. The visible reader toolbar supports dragging Contents in from its right edge, with a limited Android system gesture exclusion. [Reader guide](../guide/reader-guide.md#reading-flow)

Scrolling temporarily hides the highlight toolbar. Either handle can cross its fixed endpoint. Reader backdrops and shared sheets fade. Library restores its last category, and History offers newest or oldest first. Reader and Library binary preferences use labeled native switches. [Android switch guidance](https://developer.android.com/develop/ui/compose/components/switch)

Missing EPUB presentations are repaired individually. Links reuse a per-spine path index. On the Windows test host, the 2,062-entry Overgeared EPUB took 11.52 ms to read chapter index 2 and 1.58 ms to read index 1900 from imported files. The first link lookup took 4.02 ms and rebuilding the distant chapter's missing presentation took 35.45 ms. These timings cover local reads, parsing and lookup. Screen rendering is measured separately.

## Import history, storage and backups (v1.4.0)

The idle Import screen shows recent file outcomes, timestamps and failure details. Bulk selection sits beside the Import title. About pairs the update check with a borderless release-notes link. The highlight More menu gives wrapped actions room and shows provider names below their action labels.

Import and storage shows installation, data and cache measurements where available, free space, library totals and per-book sizes. Older imports without recorded sizes use the locally stored file when available.

The first manual export asks for a dedicated backup directory. Settings displays the selected path and can change it. Import backup lists detected files there and also offers the system file picker. That release tracked rotating copies by directory. The unreleased patch uses one device-specific file. Android checks worker registration before displaying a schedule as active. Native iOS builds use a security-scoped directory bookmark for manual exports and restore discovery after relaunch. Restore validates reader-style values, supports legacy text-size units, and matches reimported originals by content hash. [Reader guide](../guide/reader-guide.md#import-history-storage-and-backups)

Android Expo Go verification covered selecting a backup directory separate from the scan folder, displaying its full path and exporting twice. After a cold restart, both files were listed and the latest opened for restore review. Selecting Daily in that environment displayed the unavailable-scheduler message and kept Off selected.

A native Android debug build reported installation, user-data and cache sizes. Emulator checks covered scan selection, idle history, release-action placement, provider labels in the highlight menu and restoring a backup containing a position, a bookmark and a highlight. Android’s job scheduler invoked the registered background task and scheduled its next check. Automated tests cover directory switching, worker availability, weekly timing, interrupted writes, restore validation and repeated restores. iOS device behavior remains unverified.

## v1.3.1 Android update

The reader uses the original application ID and deep links again. Android updates the existing installation, and the reader opens its existing library directly. The release check now verifies that future builds keep the original ID. [Release notes](https://github.com/Jethan-B4/Project-Sirum/blob/v1.3.1/docs/changelog-v1.3.1.md)

The signed v1.2.0 to v1.3.1 emulator upgrade preserved the test book’s 11% reading position and bookmark. Expo lint, TypeScript and all 66 automated tests passed. [APK checksum and upgrade verification](./android-releases.md#v131-signed-android-build)

## v1.3.0 signed Android build (2026-12-13)

- Built the Android release and bundled the [changes since v1.2.0](https://github.com/Jethan-B4/Project-Sirum/blob/v1.3.0/docs/changelog-v1.3.0.md) for offline reading. The build uses fewer bundled assets, and the release checks verify that the notes match the app version.
- Verified that a signed v1.2.0 installation restored a book, its reading position and its bookmark after the one-time Android approval. Relaunch opened the library directly. Lint, type checking and all 66 automated tests passed. [Release record](./android-releases.md#v130-signed-android-build)

## Unreleased dropdowns, highlight actions and scroll indicators (2026-12-12)

- The dropdown trigger keeps its dimensions and drops the colored outline while open. The menu waits for the modal, trigger and menu layout before appearing above or below the control.
- Highlight Search passes the selection to Google Search with a browser fallback. The compact More menu checks for compatible installed text handlers and speech voices when opened. The Android module queries text-processing activities and specific Reddit and Gemini intents. On iOS, system dictionary lookup checks the selected term.
- Android scroll indicators use a contrasting thumb and edge. The reader uses the resolved page background, and iOS uses the corresponding native indicator color.
- Expo Go completed an Android folder scan with an EPUB and a nested TXT, including a repeat with the saved folder grant. The crash buffer was empty. The original device failure remains undiagnosed.

On the Android emulator, all six divider choices appeared below a mid-screen trigger and above a lower trigger. Selecting an option applied it. The bright scrollbar was visible against the dark reader editor, and Search opened the Google app with the selected word. Expo lint, TypeScript, all 64 automated tests and compilation of the Android text-action module passed. iOS device behavior and launching third-party text handlers on a native build remain unverified.

## Unreleased reader chrome, sheets and ordering (2026-12-12)

- The reader shows the system status bar with its controls and overlays. Returning to the page hides it with the system transition. Android retains its top-edge reveal gesture.
- Library and History use the entry itself for selection and dragging. A continued hold lifts the entry and closes selection. Surrounding entries shift to preview the drop position. Category management and import review retain their dedicated grips.
- A manual library arrangement now belongs to a snapshot of the active sort. A new read in Recent, a changed field value in field order, or an import or removal restores the natural order. Search and category filters share the full-library snapshot.
- Shared bottom sheets support tapping or dragging the handle between compact and expanded heights. Field and direction appear only for field order, library filters apply immediately, and the theme editor keeps Cancel and Apply together in a spaced footer. Closed dropdowns inherit the parent background and the open menu has a gap from the trigger.

Android emulator checks covered short-hold selection, dragging the first grid book to the last slot, and reopening it to restore Recent order. A continuous drag also exchanged two History rows. The sheet expanded on tap and collapsed on drag. Switching between Recent and field order hid and showed the field controls. The native status bar followed the reader controls and appeared on a top-edge swipe. Expo lint, TypeScript and all 61 automated tests passed.

## Unreleased editor, loading and library ordering refinements (2026-12-11)

- Compared the reader editor and option controls with both local references. Short choices share a pill. The editor panel uses subtle rules and plain step buttons, while opened dropdowns keep their checked accent row. The scrollable style panel is capped at 78% of the space below the toolbar. Both text-size controls use 5% steps.
- Book, settings and chapter placeholders share a native-driven shimmer that stops when the screen loses focus. Reduced motion shows the static shapes.
- A library drag reserves the moved book’s slot. Recent and field sorts continue to order the other books. Category and filtered views map drops back to full-library positions. The previous development version’s active manual order carries forward, and **Clear manual placements** restores the base sort.
- Grid previews reuse the book cover and title, including generated covers. Lists show the entry title. The Drax compatibility patch positions the preview with React Native 0.88’s absolute-fill style. This keeps the preview out of the list layout so lifting a card cannot shrink the viewport. A grip uses the finger’s position within the whole card for the preview and the finger’s location to choose the drop target. Entries stay in their native cells while the preview moves. Dropping on another entry commits the order to the virtualized list.

Android Expo Go checks covered dragging a book across grid rows, reopening the Library to verify its position, clearing its placement, and increasing and decreasing the reader text from 100% to 105% and back. The Layout footer ended at pixel 1,735 on a 2,400-pixel portrait screen. Expo lint, TypeScript and all 60 automated tests passed.

## Unreleased reader controls, tour and manual ordering (2026-12-11)

- Dropdown selections use an accent fill, contrasting text and a check. The reading style editor has stronger section lines and control outlines.
- Custom chapter dividers support 1–100 vw, five origins and six line styles. Publisher rules and hidden dividers are still available. Existing inset and full-width settings map to 80 and 100 vw.
- The update prompt uses the release Markdown’s title and section hierarchy. Major headings have rules, code blocks scroll horizontally, and wide tables have alternating row backgrounds.
- The welcome tour visits the four main screens and can be replayed from Help. Long-hold drag grips reorder library grids and lists, category tabs and books, reading history, and import review. Library and History each retain their manual sort preference.
- The highlight palette scrolls horizontally, includes four additional colors, and starts with a remove button for saved highlights. The active underline label follows the highlight color.
- Expo lint, TypeScript and all 58 automated tests passed. New regressions cover viewport-based divider lengths, edge clipping and reordering a filtered list. On the Android emulator, the tour visited all four tabs, a dragged category kept its position after reopening Settings, the divider origin and style could be changed and reopened, and About displayed the bundled Markdown headings. The production update prompt, highlight gestures and drag gestures on the other lists were outside this device check.

## v1.2.0 signed Android build (2026-12-10)

Reused the previous changelog for the [v1.2.0 release notes](https://github.com/Jethan-B4/Project-Sirum/blob/v1.2.0/docs/changelog-v1.2.0.md) and built Android version code 4. Expo lint, TypeScript and all 56 automated tests passed. The signed APK contains the full versioned notes for offline use. The [Android release guide](./android-releases.md#v120-signed-android-build) records its size, checksum and signing checks.

## Android verification of the color picker and library progress (2026-12-10)

- In Expo Go on the Android emulator, the color square spanned 996 of 1,080 screen pixels in portrait. At a fixed height, dragging past the left edge produced `#E5E5E5` and past the right edge produced `#E50000`. A single drag crossed both edges and returned to the center at `#E57373`, confirming that tracking resumed before lift.
- The Library settings dropdown selected and displayed all four progress choices. Code review confirmed that grid and list use the same resolved preference. An explicit new choice takes precedence over the old progress-badge setting, which in turn takes precedence over the original combined badge setting. With only a legacy setting, the bar stays visible.
- Expo lint, TypeScript and all 56 automated tests passed, including the color-boundary and legacy progress-preference regressions.

## Unreleased color, brightness and release-note changes (2026-12-09)

- Library grid and list entries support four progress displays: badge and bar, badge only, bar only, or neither. Existing badge preferences carry forward with the bar visible.
- The color square scales with the available width and screen height. On wide landscape screens its sliders sit beside it. Dragging outside the field pins the selection to the nearest edge and moving back inside resumes tracking.
- The theme picker accepts RGB and RGBA hex values, including shorthand and pasted text. The color field, hue, RGB and opacity sliders share a live preview. Channel labels sit above full-width sliders to accommodate narrow screens and larger text.
- Manual brightness spans 1–100%. Below 10%, a translucent black layer adds dimming on devices that limit hardware brightness. The Auto button follows the device brightness and releases the native override. Existing manual settings carry forward.
- The Android update prompt and **About → App updates** render the same GitHub Markdown with native headings, lists, emphasis, code and links. Saved notes remain available offline. A fresh install reads its bundled versioned changelog.
- Android Expo Go checks verified the complete offline changelog, applying a pasted eight-digit hex color, and reopening the picker with the saved opacity. Inside a book, the 1% setting applied a native window override and Auto handed control back to Android. Expo lint, TypeScript and all 54 automated tests passed.
- On a 346 dp-wide Android screen with text scaled to 140%, dragging the color square updated the hex field and the full Green label fit above its slider.
- The repository overview now covers the public app, downloads and support. Detailed usage lives in the [reader guide](../guide/reader-guide.md).

## Unreleased reader style patch (2026-12-09)

- Restored checked theme swatches in the reader popup and reader defaults. The adjacent color picker previews page and text colors together and applies both in one save.
- Font choices preview each typeface, including the current publication’s resolved book font in the reader. Settings and reader dropdowns open above or below their trigger with a scrollable list.
- Lowered the reader brightness minimum from 20% to 5% and added 1% increments. The same bounds apply to saved levels when reopening a book.
- Android Expo Go checks covered opening and dismissing an overlay without moving its trigger, applying and canceling custom colors, selecting a font, and setting brightness to 5% in Settings and inside a book. The reader brightness override remained active in the color picker.

## v1.1.0 signed Android build (2026-12-08)

- List, grid, settings and reader placeholders scale to the viewport. Content and placeholders overlap during the reveal. Reduced motion presents the loaded view directly.
- The reader samples brightness on each foreground session and interpolates to the saved value. Backgrounding or leaving cancels outstanding steps before restoring device control.
- About and Help credit JB Barcenas and link to the GitHub profile, repository, issues and releases. Cached notes from an older release no longer supersede the installed version’s notes.
- Android version code 3 compiled and passed the production signing, alignment and size checks. Expo lint, TypeScript and all 51 automated tests passed.
- An Android emulator upgraded the signed v1.0.1 installation in place. Its imported TXT reopened with the saved 4% position and bookmark. Home released the reader brightness override, and resuming the book restored it. About and Help showed the GitHub links, and About opened the bundled v1.1.0 notes.
- The [v1.1.0 changelog](https://github.com/Jethan-B4/Project-Sirum/blob/v1.1.0/docs/changelog-v1.1.0.md) covers the user-facing changes. The [Android release guide](./android-releases.md) records artifact verification.

## Library and settings changes in v1.1.0 (2026-12-08)

- Import review reads EPUB title, author and cover for visible Book View rows. File View shows picker metadata and location before import. Category management provides the same switch for stored books.
- Custom categories default to removing only the selected memberships. Library removal and permanent device deletion are explicit alternatives. History selection defaults to hiding the entry. Migration 006 records the last hidden reading session locally. Reading the book again restores the entry. Erasing reading data also clears bookmarks, highlights and their notes.
- Settings and reader style choices with four or more entries use dropdowns. The offline font collection adds Lato, Literata and Atkinson Hyperlegible. The font notices are available in About.
- Reader exit and screen loading transitions follow the Appearance timing setting. Loading screens show placeholders for the corresponding content and honor reduced motion.
- About exposes manual release checks in Expo Go and on other platforms. It can reopen cached release notes or the bundled notes offline. Automatic APK update prompts and installation remain specific to production Android. Help includes onboarding replay and expandable FAQs.

Verification on Android Expo Go covered release notes, Help and onboarding, dropdown selection, both import list modes, and a successful manual import of the supplied Overgeared EPUB. Category QA checked file details, the three removal options and clearing all checks. The History confirmation showed both hide and erase choices. A SQLite regression test exercises category membership removal, history hiding, resuming reading and permanent erasure of reading data. Expo lint, TypeScript and all 50 automated tests passed.

## Reader changes in v1.1.0 (2026-12-07)

- EPUB presentation v8 applies adjoining publisher margins, including explicit zero, and vertical padding. Unstyled prose uses a half-em gap. A per-book or global spacing adjustment changes paragraph boundaries while preserving hard breaks, blank lines, and text offsets.
- Reader brightness follows screen focus and app visibility. Android releases its window brightness override. iOS captures the device level for each foreground session and restores it on exit.
- On an Android emulator, Chapter 429 from the supplied Overgeared EPUB showed a 23-pixel gap at the default text size. Increasing paragraph spacing widened it to 111 pixels, which persisted after reopening the book. Home and Recents switched between device and reader brightness, and leaving the reader restored device control.

## Unreleased development changes (2026-12-06)

- Library selection stays open with zero checked books. Library and import selection controls show themed press feedback and a description on hold.
- Reader presentation cache v7 preserves paragraph line heights and uses tighter fallback spacing. The reader rebuilds older presentation files from the stored EPUB. Chapter divider overrides include independent margins. The chapter-end link uses reader typography, and the progress display counts the final viewport gradually while resume positions stay anchored to the text.
- Android update checks show the GitHub release description in a scrollable sheet with download and dismissal controls. Settings detail pages hide bottom navigation. The Settings hub shows the logo and version.
- Manual picks and folder scans share a review list with select all, invert and clear. EPUB 2 NCX processing recognizes the standard DAISY declaration locally. Chapter extraction writes each passage before accumulating the next and reports section progress.
- Holding a book starts bulk selection. Selected books can be added or moved to a custom category, removed with Undo, or permanently deleted. Deleting the original requires selecting its folder and matching the imported file’s SHA-256. SQLite migration 005 keeps the imported filename on the device.
- The reader draws chapter dividers independently of annotation underlines. Book follows the publisher’s rule. Inset and Edge to edge force a divider, and None hides it. Existing per-book and global heading preferences map to the new choices.
- A host integration check imported the supplied Overgeared EPUB using the application importer and SQLite with filesystem adapters. It verified all 2,062 indexed entries and 24,596,948 UTF-16 code units, duplicate detection, add/move between categories, re-import after library removal and hash-checked deletion of a disposable original.
- Android Expo Go imported the supplied EPUB through the system document picker with one success and zero failures. The emulator also verified Settings navigation, import selection and the library’s bulk removal and category sheets. A simulated GitHub response exercised the update sheet, including missing notes, progress and installer handoff. Lint, TypeScript and all 42 automated tests passed.
- The [build and packaging guide](./building-and-packaging.md) describes the next requested Android release.

## 1.0.1 reader and navigation update (2026-12-05)

- New reading styles default to **Book font**. EPUB presentation data records the chapter’s body font and can load a local TTF or OTF declared by the publisher. Explicit per-book and global font choices still take precedence. The reader also offers Condensed, Casual and Light sans.
- Completion and paged turns use the bottom of the final passage block. Users can hold a word, drag across lines in either direction, and lift to show the highlight actions. Scrolling dismisses the actions. The precise word picker remains available.
- Image previews fit their source dimensions and available screen space, with a subtle shadow around the image. Appearance settings control vertical scroll indicators independently for the main screens and the reader. Entering Settings opens the options list.
- Lint, TypeScript and all 39 regression tests passed. The signed APK upgraded a 1.0.0 installation in place on Android. The original installation timestamp and imported EPUB survived, and the book reopened. A native hold-and-drag selected multiple words, scrolling dismissed the highlight actions, and tapping the chapter image opened its zoom and save controls. Switching from Appearance to History and back to Settings returned to the options list. The [Android release guide](./android-releases.md) records the APK checksum and GitHub publishing steps.

## Android release and GitHub updates (2026-12-04)

Sirum's standalone Android build checks the public GitHub Releases feed at startup and from Settings → About. Users choose when to download. Sirum verifies the file size and SHA-256 digest before handing the APK to Android for installation. The [release guide](../docs/android-releases.md) records how to preserve signing continuity, commit the first APK and distribute later versions.

The signed 1.0.0 APK weighs 51,257,109 bytes and includes ARM and x86 in both 32-bit and 64-bit variants. On a clean Android emulator it installed, completed onboarding, opened Library and reached GitHub from About. The live feed had no published stable release. Simulated updates covered successful and cached downloads, interrupted transfers and rejection of a corrupt APK. A public version-to-version upgrade remains to be exercised with the next release.

Lint, TypeScript and all 36 regression tests passed. The lockfile updates address the critical Windows build-tool advisory and the Terser sourcemap advisory. The npm production dependency audit still reports three moderate entries in Expo’s fingerprinting dependency chain.

## Highlight-colored underlines (2026-12-03)

- Underlined annotations draw a solid stroke in the chosen swatch below each selected line. Wrapped and partially selected lines keep the surrounding text readable. Drafts and saved annotations share the same rendering.
- A browser rendering showed a mint stroke across three wrapped lines. Component checks covered swatch changes, linked text, notes, and switching back to fill. The Android emulator did not display the test passage, so its final on-screen appearance remains unverified.

## Chapter presentation and reader Back (2026-12-03)

- A chapter drag shows the destination title. After release, the title and spinner cover the incoming passage until the viewport and target chunk have been measured. A backward turn also waits for the scroll position to reach the previous chapter’s end.
- The toolbar arrow returns directly to Library. Device Back closes the active reader surface, then restores earlier passages in reverse order, including same-chapter search hits and linked supplementary sections. Each entry stores its local character offset. History lasts for the current book session.
- Popups and panels use a shorter entrance and dismissal. Contents reuses its chapter rows and prepares annotation and bookmark lists for the selected tab. The image viewer has an inset around the zoom area.
- All 33 reader regressions passed. Component checks exercised a Contents jump, a same-chapter search hit, nested footnote links, Back during a pending read, and forward and backward layout handoff. Android emulator automation returned no view hierarchy, so touch latency and visual timing still need device verification.

## Reader images, selection and loading transitions (2026-12-03)

- Library category tabs, History and Categories settings animate on entry. Once a list is visible, refreshing its data keeps it in place. Reduce Motion skips the fade and placeholder pulse.
- Chapter swipes show the destination title and a short cached excerpt. Nearby chapters preload during idle time. The reader keeps the swipe preview on screen while opening the destination and ignores late scroll events from the departing passage.
- Selection handles follow the finger on the UI thread. The chosen swatch colors the handles, underline control, preview and saved underline, including underlined links.
- Tapping a cover or illustration opens a zoomable popup over the current passage. It supports pinch, pan, zoom buttons and saving the original file to a chosen folder. Linked artwork also offers **Open link**.
- NativeWind's CSS interop dependency registered the deprecated React Native `ImageBackground` during startup. The npm postinstall patch removes that unused registration from version 0.2.7. Recheck the patch when upgrading the dependency.
- Lint, typecheck, 32 reader regressions and both mobile production bundle exports passed. Component checks covered refresh without replay, swatch and handle behavior, zoom bounds, and save and cancel with a simulated folder picker. Android UI automation did not return a view hierarchy, so native gesture timing and saving through the system picker remain unverified on a device.
- Expo remains pinned to the requested 58.1.0. The latest dependency check recommends Expo 58.1.1 and newer versions of `@expo/ui`, `expo-file-system` and `expo-router`.

## Expo 58.1.0, selection handles and library categories (2026-12-03)

- Upgraded Expo to 58.1.0 and aligned six SDK 58 packages. Expo Doctor passed all 20 checks and the dependency check reported compatible versions. At upgrade time, npm audit reported five findings, down from six, including one pre-existing critical finding.
- A long press selects a word. Draggable handles adjust the passage, and the toolbar follows its visible lines. **Adjust range** shows a loading indicator while preparing tappable words. **Tap to add a note** opens a separate editor with the excerpt, **Cancel**, and **Save**.
- **Settings → Categories** supports creating and reordering categories, inspecting counts and contents, editing book membership, and deleting a category. **All** is permanent. Migration 004 adds device-local categories and membership records. Existing books appear in **All** automatically.
- Lint, typecheck, 32 reader regression tests, and Android and iOS production bundle exports passed. Component checks exercised dragging, note save and cancel, and the range picker. Category checks covered migration from version 3, ordering, membership, counts, and keeping books after category deletion.
- On-device handle accuracy and keyboard placement still need verification. Android emulator UI automation timed out during this check.

## Sirum image assets (2026-11-30)

- The approved emblem supplies the app icon, Android adaptive and themed icon, iOS light and dark icons, web favicon and native splash. The native splash stays visible until the themed navigation is laid out.
- The drawer uses a theme-aware wordmark. Onboarding, empty library and history, unsuccessful searches and books missing their local file use the supplied illustrations alongside live text. Loading uses code-rendered placeholders. Books without cover art keep their title-based gradient.
- On December 1, an Android x86_64 emulator showed the launcher icon, light and dark cold-start splash screens, onboarding and empty-library artwork in both themes, and the dark empty-history screen. The release-mode QA APK measured 24,800,467 bytes. The production package size and iOS device appearance still need verification.

## Main navigation and library covers (2026-11-29)

- Library, History, Import and Settings share one stationary bottom bar. Pages mount on their first visit and retain their state. Tab changes cross-fade, and Back follows the visited tabs after closing any open settings detail.
- Cover art fills each thumbnail by default. Settings → Library → Cover fit also offers Show full cover. The library view sheet and Library settings both offer a Book type label control. Progress badges have a separate preference. Existing badge choices apply until the reader changes them.
- Android's file picker passes the selected content URI directly to the importer, which stages it in the book directory. This avoids a second full-file copy and a picker-cache read failure observed in Expo Go.
- Verified on Android with two EPUBs. The bottom bar kept the same bounds on all four tabs, Back restored a History search, and leaving settings opened from a book returned to the reader. A wide test cover filled the frame at its top and bottom edges. Its progress remained visible with the book type hidden in both grid and list views.

## Reading style and passage selection (2026-11-29)

- Aa groups flow, brightness, theme, size, alignment and margins on a compact panel. Typography adds per-book typeface and weight. Layout and Page colors retain the detailed controls. Reset Book Styling stays at the bottom left.
- Tap the ends of a passage to select across paragraphs. The passage previews edits before Save. Notes stay in the popup while adjusting the selection. Saved notes have a tappable marker in the reader.
- The Annotations tab groups the chapter, excerpt and note in virtualized rows. It caches excerpts by annotation and range. Saving an edit returns the changed SQLite row directly. Read aloud in More uses the device speech engine and has a stop action.
- Verified on an Android emulator with an imported TXT book. A two-paragraph underline and note reopened from the page and appeared in Annotations. Changing the saved mark to a different color and fill preserved the original defaults for the next selection. Changes to text size, theme and typography applied in the reader, and Reset Book Styling restored its original appearance.

## Reader annotations and panel gestures (2026-11-29)

- Save commits the selection's color, fill or underline style, and optional note together. The first selection uses yellow fill. Saving a new annotation sets the style for the next selection across books. Editing, dismissing or deleting an existing annotation preserves that preference.
- Underline draws a line in the selected color and keeps the passage's foreground and background. The compact popup shows a checked swatch and the selected text. Adjust range allows exact endpoint selection on the page. More contains Select all, additional actions and removal for saved highlights.
- Opening and closing the popup keeps the chapter scroll view mounted. The reader menus close on an outside tap. Swipe the contents panel right, the navigation drawer left, or the library and history sheet handles down to dismiss them.
- SQLite checks covered saving an underline without choosing a color, a double tap on Save, changing the default on creation, and keeping it after an edit. A mobile-sized browser fixture exercised the popup, backdrop hit targets and contents gestures.

## Contents panel search, filter & sort (2026-11-28)

- The Contents panel (Contents / Annotations / Bookmarks) gained a collapsible tools row that stays hidden until the user taps the **already-active tab icon**; tapping it again hides the row. Tapping a different tab switches lists and clears the query/sort.
- **Contents:** live title search plus sort chips — Ascending / Descending chapter order (position-based, not alphabetical). The list stays virtualized (`FlatList`) and the current-chapter highlight and initial scroll position follow the filtered order.
- **Annotations:** searches highlight snippets, notes and chapter titles; sort chips — Oldest / Newest (`created_at`), oldest first by default.
- **Bookmarks:** searches labels, snippets and chapter titles; sort chips — Oldest / Newest, oldest first by default.
- The panel no longer has a close button: a dimmed backdrop (`rgba(0,0,0,0.45)`) covers the book area and tapping it dismisses the panel; any jump also closes it. Hardware back still works via `ReaderOverlay`.
- Each tab has its own placeholder and sort labels; "no matches" states distinguish an empty collection from an empty filter result. Closing the panel (backdrop tap or any jump) resets the tools.
- Sort chips use the adaptive `contrastText` foreground on the accent fill, matching the rest of the UI.
- Validation: `npx tsc --noEmit` and `npx expo lint` clean. On-device check of the toggle gesture pending.

---

## Reader navigation and display refinements (2026-11-27)

- Chapter navigation now commits the active chapter and prepared page as one state update, avoiding an interim loading render after a swipe. Backward swipes and edge turns open the previous chapter at its end; forward turns still open at the beginning.
- A short native tap recognizer now toggles reader controls from the center as well as respecting edge-turn gestures, while vertical scrolling and interactive links retain their handlers.
- Reader settings can hide or show the chapter count beside chapter progress. The reader display popup now changes the current book only; all-book defaults stay in Settings. EPUB semantic headings are detected and can override publisher alignment and underline per book, with publisher formatting as the default.
- Regression tests cover simple/detailed progress labels and backward chapter destinations. Physical-device gesture feel and heading rendering still need verification.

## EPUB archive import limits (2026-11-27)

- EPUB imports reject absolute, traversal, NUL-containing and duplicate normalized ZIP paths. Compressed archives are capped at 256 MiB, individual expanded entries at 64 MiB, total declared expanded content at 512 MiB, and selected extracted content at 256 MiB.
- XML parsing disables entity processing and rejects `DOCTYPE` declarations in package, container and navigation documents.
- Regression tests cover path normalization, traversal and duplicate rejection, and expanded-size budgets.

## Haptics, library cover fit & update hardening (2026-11-27)

- **Haptics (`src/lib/haptics.ts`):** new `expo-haptics` helper exposing `select` / `impact` / `success` / `warning`. Every call is best-effort — it no-ops on web and never surfaces a failure. Wired into the reader (chapter and page turns `impact`; bookmark/highlight add and undo `success`; bookmark, highlight and selection deletion `warning`) and the library (long-press to open the delete dialog `select`; confirmed removal `warning`; undo `success`).
- **Toast screen-reader announcements:** `useChrome().toast` now calls `AccessibilityInfo.announceForAccessibility`, including the Undo action label, so confirmations and failures reach screen reader users rather than staying purely visual. `BookCard`/`BookRow` already carried full labels.
- **Library cover fit (`BookCover`):** now honors the stored intrinsic `documents.cover_width`/`cover_height` and the `device.coverFit` setting. Art within ±8% of the 2:3 frame fills the frame; other art is shown whole (`contentFit="contain"`) over a blurred, dimmed copy of itself; `device.coverFit = 'crop'` forces crop-fill. `BookCard` and `BookRow` pass the stored dimensions, making Settings → Library → Cover fit functional.
- **Document update safety:** `documents.update` now writes only an allowlisted set of metadata columns (`UPDATABLE_COLUMNS`). Unknown patch keys — e.g. from a future synced payload — are ignored instead of being interpolated directly as SQL identifiers, mirroring the highlights `color`/`note` allowlist.
- **Validation:** `npx tsc --noEmit` clean, `npx expo lint` clean, 29/29 reader regression tests pass.

## Status Overview

| Phase | Status | Notes |
|---|---|---|
| Phase 0: Scope & decisions | ✅ Done | All decisions locked in the plan doc |
| Phase 1: Project setup | 🟡 Partial | Expo/TS/Router app exists; NativeWind added; folder structure in place |
| Phase 2: Local-first data layer | 🟡 Partial | Schema, migrations, repositories exist; sync columns in place; reactive reads minimal |
| Phase 3: Core reading (offline) | 🟢 Advanced | **TXT and EPUB parsing & reading fully implemented**; library UI refined; PDF text extraction pending |
| Phase 4: Supabase backend | 🟡 Partial | Migrations written (`supabase/migrations/`); not verified against a live project |
| Phase 5: Google auth | Partial | Browser PKCE and SecureStore implemented. Live provider test pending. |
| Phase 6: Sync engine | Partial | User-initiated snapshot merge. Hosted validation pending. |
| Phase 7: Testing & hardening | Partial | Reader, link extraction, import recovery and large-book search regressions covered. Production crash logger with sensitive-data sanitization active. Physical-device profiling, archive limits, and secure session storage remain open. |
| Phase 8: Polish & release | 🟢 Advanced | Adaptive Library, reader controls, confirmed library delete with undo, first-run offline onboarding, and screen reader accessibility implemented. Production package size check in place. Backup disclosure and store privacy requirements are still open. |

Legend: ✅ done · 🟢 advanced / nearly done · 🟡 partial · ⬜ not started

## Library deletion with undo, onboarding, accessibility & crash logging (2026-11-26)

- **Library delete action with undo (plan 5.9):** Long-pressing any book card or list row opens a confirmation modal ("Remove from library?"). Confirming invokes `documents.softDelete(id)` and raises a 5-second toast with an **Undo** action. Tapping **Undo** invokes `documents.restore(id)` to immediately restore the book without re-import. Book files remain on device during the undo window and are retained until sync can commit the tombstone.
- **Undo for bookmarks and highlights:** Deleting a bookmark or highlight in the reader's `ContentsPanel` and selection popup now triggers an undoable toast. Tapping **Undo** executes `bookmarks.restore(id)` or `highlights.restore(id)` to restore the record and refreshes the annotations list.
- **First-run offline onboarding:** On initial launch (`device.onboardingSeen = false`), a modal welcomes users and highlights Sirum's three pillars: 100% offline-by-default reading, optional sign-in (exclusively for multi-device sync), and zero tracking or reading surveillance. Tapping **Get Started** sets `device.onboardingSeen = true` and transitions cleanly to the library, gracefully sequencing before the ask-once library order prompt.
- **Screen reader accessibility:** `BookCard` and `BookRow` now announce comprehensive accessibility labels (`"${title}, by ${author}, ${format} format, ${progress}% read${remoteText}"`) and provide `accessibilityHint` for tap-to-read and double-tap-and-hold options, resolving the gap where screen readers announced titles only.
- **Production crash logging & data sanitization:** `src/lib/logger.ts` implements a ring buffer of 50 breadcrumbs for production crash reporting (`getCrashBreadcrumbs()`). A recursive `sanitize()` utility redacts sensitive data (local file URIs, book text, snippets, passages, notes, and authentication tokens) to guarantee that future crash reporting cannot leak user books or credentials. Replaced unhandled `console.error` and `console.warn` calls with `logger.error` and `logger.warn`.
- **Validation:** All 24 regression tests pass in Node. TypeScript (`npx tsc --noEmit`) and ESLint (`npx eslint`) pass with zero errors.

## Reader text selection, highlights and notes (2026-11-25)

- Long-pressing passage text opens the reader toolbar. Tapping a saved highlight reopens its actions. The toolbar offers current-chapter Select All, Copy, OS Share, online Search and More/device-app actions.
- Filled highlights and colored underlines persist in the existing highlight color field. More contains the removal action. Filled highlights with notes retain their dotted note indicator.
- The selection toolbar stays near the touched passage and displays the full excerpt in a scrollable preview. The Annotations tab labels the excerpt and note separately, includes the chapter and color, and provides note editing/deletion without overlapping the passage text.
- Added `expo-clipboard` at the SDK 58-compatible version for Copy. Regression tests cover Unicode word selection and highlight-style encoding.

## Reader links, responsiveness and touch feedback (2026-11-25)

- Hyperlinks open a themed preview showing the link label and the complete destination paragraph, with **Continue reading** and **Go to passage** actions. External links show their address and require an explicit **Open link** action; unavailable destinations remain dismissible in the same popup.
- The reader caches the current and adjacent chapter loads so horizontal swipes and chapter navigation can reuse prepared text and EPUB navigation data. Cache failures remain retryable and are reported if the user requests that chapter.
- Primary app navigation was set to be immediate (no stacked-screen animation) to avoid a transition flash. *(Superseded 2026-11-27: slide transitions were re-enabled with a light cross-fade — see Page Transition Optimization.)* Shared buttons and navigation controls now have consistent pressed-state scale and opacity feedback; the reader's **Next chapter** control clips its Android ripple to its rounded shape.
- Validation passed: 19 reader regression tests, Expo lint, `npx tsc --noEmit`, and an Android Expo bundle export. Physical-device touch feel and frame-pacing verification remains open.

---

## Reader gestures, settings navigation and paragraph indents (2026-11-24)

- Horizontal swipes now open the previous or next chapter at its beginning in all three flows. Paged edge taps still advance within the current chapter. Vertical flings have a continuous scroll extent through the chapter footer.
- Aa → Layout and Settings → Reader share the progress-bar preference. The thumb, percentage and seek destination follow the selected book or chapter. The chapter-end button sits at the trailing text margin with a contrasting label, arrow and outline.
- The Android screenshot in `local/Screenshot_2026-11-24-17-41-03-234_host.exp.exponent.jpg` and the local *Catching Fire* EPUB show a two-line part title authored as centered paragraphs with enlarged spans. Presentation cache v5 preserves that alignment on existing imports and the renderer reserves line height for the larger type.

- Horizontal swipes preview the destination at the finger position. Slide reveals the adjacent passage side by side, and Fade blends the two. Reversing a short drag cancels the turn. Reading progress changes on commit. Edge taps can be turned off independently under Settings → Reader.
- Aa, More and Contents leave the exposed book interactive. Opening Settings from the book hides the app's bottom navigation on the settings hub and its category screens. Back returns to the open book.
- Aa → Text and Settings → Reader offer first-line indents from 1 to 4 em, with a 2 em initial length and indentation off by default. The display preference supports book-specific overrides. EPUB headings, list markers, hard-cut paragraph continuations and stored text offsets retain their existing behavior.
- On the Android API 37 emulator, the chapter slider reached 51% within Part I of *Catching Fire*. After switching to Whole book in Aa → Layout, the same slider position reached 51% of the book in Chapter 14. In Paged flow, a left swipe opened Chapter 15 at its opening illustration and a right swipe returned to the opening of Chapter 14. Both lines of the Part I title were centered within one pixel of the 1080-pixel screen midpoint.
- Earlier emulator checks covered the held chapter preview, cancellation, swiping outside an open Aa panel, reader settings navigation, disabling edge taps and applying a four-em first-line indent.

## Reader layout and transitions (2026-11-24)

- Covers occupy the reader viewport in portrait and landscape. The same layout handles a separate library cover and an image-only first spine item. The reader displays EPUB headings in the passage and the chapter's contents label in the compact progress bar.
- EPUB presentation version 4 records heading alignment, small caps, constrained width, bottom rules and hidden heading labels. Presentation can be rebuilt from the saved EPUB while retaining canonical text offsets.
- Reader settings control the Next chapter button and the style and speed of chapter and page turns. The toolbar, footer and reader panels animate on the native driver. System Reduce Motion takes precedence. Paged flow advances by roughly a screen with overlap, and Auto enables page turns on wide screens.
- **Local references.** The ignored `local/` directory holds three Expo Go screenshots of Sirum and one comparison-reader screenshot dated November 24. Use them to compare the cover landing, the “Chapter 1: Crimson” heading, toolbar height and progress footer. It also contains the Library and Reader HTML prototypes, five EPUB fixtures (Lord of the Mysteries and four Overgeared editions), and a PDF sample. These are developer test materials and stay outside the app package.
- On the Android API 37 emulator, an EPUB with an image-only opening chapter filled the 1080 × 2400 portrait and 2400 × 1080 landscape viewport. A page turn advanced from passage 0 to passage 11 and returned to passage 0. A vertical drag hid the controls. The Hide, Slide and Slow choices persisted after leaving settings, and enabling the button again opened the expected chapter. The local Lord of the Mysteries stylesheet produced a centered, small-cap heading with an 80% width limit and a two-pixel bottom rule.
- Expo Go's manual picker returned a cached file URI it could not read during this check. Android folder scan imported the same test EPUB successfully. Physical-device frame timing and iOS interaction are still pending.

## Publisher spacing and nested lists (2026-11-24)

- EPUB stylesheets can use direct-child selectors such as `ol.steps > li` to format one list level. These selectors also work alongside descendant selectors in the same rule.
- A quotation or list can set the space above its first paragraph and below its last. Nested margins use the largest adjoining gap. Stored books rebuild this presentation from their local EPUB when the extracted chapter text matches the saved text.
- Regression fixtures cover nested lists, quotations and mixed selectors. A check of 25 chapters across five local EPUBs verified that rendered rows reconstruct the extracted text and that link and style ranges stay inside it. A simulated storage check covered simultaneous cache upgrades and fallback to the previous formatting when saved text differs.

## Paragraphs and lists in the reader (2026-11-23)

- Reflowable EPUB chapters and linked sections preserve paragraph gaps, common CSS block margins, explicit blank lines, nested list indentation and block quotations. List markers include bullets, decimal, alphabetic and Roman numbering. Wrapped text aligns beneath the item text.
- Presentation data uses the existing chapter offsets. Older local EPUBs rebuild the new data from their saved original. TXT keeps the author's internal blank lines, indentation and literal list symbols.
- Rendering groups up to 40 paragraph starts per text chunk. Regression fixtures cover paragraph margins, consecutive line breaks, nested and restarted lists, links, TXT whitespace and a reversed list of 601 items.

## Reader overlays and illustrated EPUBs (2026-11-23)

- The toolbar and progress bar overlay the reading surface. Their visibility preserves the scroll viewport, line breaks and passage position. Fixed space at the beginning and end of the chapter keeps the first and last lines reachable.
- **Aa** and **More** share a toolbar-aligned popup. The display panel groups settings under **Text**, **Colors** and **Layout** and keeps its title and close action visible while controls scroll.
- The EPUB reader applies supported publisher typography and shows local illustrations in reading order. Headings, emphasis, relative type sizes, underlines and strikethroughs coexist with the reader's base font, colors and line spacing. Embedded images retain alternative text and confirmed links. New imports retain image-only sections.
- Presentation data is stored separately from normalized text. Earlier imports can rebuild it from the local EPUB while preserving saved chapter indexes and character offsets. Image-only sections skipped by the earlier importer can still open through an in-book link.
- On an Android API 37 emulator, a local illustrated EPUB showed its embedded PNG at the correct aspect ratio. The image and the following link kept identical screen coordinates through a hide/show cycle. Confirming the link opened the image-only chapter. An EPUB imported under the earlier reader recovered its illustration after upgrading and opened a previously skipped page as a linked section. In landscape, the display panel scrolled while its close button stayed in place. Expo lint, TypeScript, ten reader regressions and both mobile bundle exports passed. iOS device interaction remains unverified.

## Reader controls and chapter gestures (2026-11-23)

- **Aa** now exposes line height in 0.1× steps from 1.2× to 2.2×. It shares the Reader settings control and supports both the default style and per-book overrides.
- A tap on the reading surface toggles the toolbar and progress bar. A vertical drag hides both and a tap brings them back. The chapter stays mounted, and the controls remain available when a screen reader is active.
- A deliberate left swipe opens the next chapter and a right swipe opens the previous one. Both use the existing chapter navigation and position-saving path. A swipe past either end leaves the reader in place.
- Verified on an Android API 37 emulator with a 600-chapter EPUB and the updated JavaScript bundle in a test-signed copy of the app. Checks covered tap-to-toggle, auto-hide during vertical scrolling, link confirmation, both swipe directions, and the first and last chapter boundaries. A per-book line height of 2.2× persisted after reopening while the default stayed at 1.6×. Expo lint, TypeScript, all eight reader regressions, and the iOS bundle export passed. iOS touch behavior still needs a device check.

## Adaptive layouts, History search and reader links (2026-11-23)

- Library category labels and counts, including zero, use native theme colors. Selected controls choose a foreground based on the fill color. Rotating the device updates the grid and reader layout. Display settings and the Library order prompt scroll in short viewports.
- History searches titles, authors and saved chapter names. Results retain the History screen's selected reading-status filter and last-read order. Closing search restores the list.
- EPUB import saves each hyperlink's visible label range and each named anchor alongside the normalized chapter. Previously imported books rebuild this data from their local original when needed. Tapping a blue, underlined link displays the destination and offers a choice to proceed or cancel. Internal jumps resolve the chapter and anchor. An off-spine footnote opens separately so closing it returns to the original reading position. TXT web addresses use the same confirmation.
- The reader looks up links only within the visible text chunks during rendering. EPUB chapter extraction periodically yields to the UI during long imports. Library format totals use one grouped SQLite query, and the icon import bundles only the Ionicons font from the vector icon set.
- The release plan caps each distributed package at 100,000,000 bytes. The package checker accepted the exact limit and rejected an empty file and a file one byte above the limit. Production EAS builds invoke it automatically.
- The local Android release build produced a **48,917,421-byte universal APK** and a **64,498,036-byte AAB**, both within the limit. Enabling native-library compression reduced the APK from 110.54 MB and retained all four Android architectures. The iOS Metro export passed. Signed IPA size remains unmeasured on this Windows host.
- TypeScript, Expo lint, both mobile exports and eight reader regression tests passed. A SQLite integration exercise with simulated native storage verified simultaneous reads during an older book's link-cache rebuild. A 600-chapter EPUB fixture verified the import, a link from the first chapter to the last and extraction of a linked off-spine footnote. Search regression coverage also reaches chapter 600.
- On an Android API 37 emulator, all four category labels and counts passed a screenshot contrast check in light portrait and dark landscape. The release app imported the 600-chapter EPUB from the system picker, showed the external address before cancellation, opened and returned from the footnote, and jumped to chapter 600 after confirmation. Searching History by author returned the book and its saved chapter. An unmatched query showed the empty state and closing search restored the row.
- Device testing exposed a grid row with one book stretching to full width. Cards now retain the selected column width on incomplete rows. During reading, the footer updates when its displayed percentages change. Bookmarks, navigation and saved progress retain the exact text offset.
- On the final APK the single-card row occupied 329 of 720 screen pixels. Six scrolling gestures in chapter 600 produced 245 frames, with a 10 ms median and a 20 ms 95th percentile. Android classified 31 frames (12.65%) as janky. The emulator restored the saved chapter and accepted a bookmark after scrolling. Frame pacing on a lower-end physical phone remains open.

## Library, reading history and scan results (2026-11-22)

- Library and History share a list row with the cover on the right. Library shows title, author and date added on the left. History shows title, author, saved chapter and the local date and time of the last read.
- History opens with the most recently read book first. Its sort and reading-status filters are independent of Library settings. The SQLite query joins saved progress to the chapter index and keeps entries whose chapter title is unavailable.
- Android scan results scroll independently above a fixed selection count and **Add to library** button. A spinner indicates an active scan or import. During import, the status identifies the current file and its position in the batch.
- Verification passed for lint, TypeScript and Android and iOS bundle exports. The SQLite check covered last-read ordering, saved progress at 0%, missing chapters and deleted records. A simulated 512-file scan exercised deselection, a 511-file import, duplicate taps, activity indicators and the final report. Physical-device layout verification remains open.

## Large-book reading and import recovery (2026-11-22)

- Opening a book loads its chapter index and saved position, then reads the selected chapter. The scrolled reader mounts up to seven text chunks and uses native line measurements for resume, bookmarks and search jumps. Reaching a chapter's end offers a next-chapter action.
- Progress writes follow user navigation and scrolling. Pending movement is flushed on background and exit. Search scans on demand, publishes partial results, skips missing chapter files and cancels superseded queries.
- A single SQLite transaction publishes the document and chapter index after the chapter files have been written. Startup recovery removes abandoned import directories. Re-import can restore the index of a document interrupted under the older importer.
- A matching EPUB can restore missing cover dimensions or artwork on the existing library entry. Repair extracts the package metadata and cover without inflating chapter text.
- Verification includes the reader regression suite (`node --test scripts/reader-regressions.test.mjs` with Node 24), a SQLite failure-and-retry exercise with simulated native adapters, TypeScript, lint and Android/iOS bundle exports. Native gesture behavior, launch latency and memory on low-end phones remain to be measured. A single-chapter TXT still loads that chapter's entire source text.

## Recent Updates (2026-11-21)

### 1. Library Order Modal Visibility & Repetition Fix
- **Issue:** The initial modal asking "How should your library be ordered?" rendered with an unreadable, barely visible transparent background and repetitively popped up.
- **Root Cause:** React Native's `StyleSheet.create` cannot parse CSS variable strings such as `rgb(var(--surface))`, causing the background to evaluate to transparent on native Android/iOS. Additionally, dismissing or re-navigating to the library re-triggered the prompt.
- **Fix:**
  - Styled `modalOverlay` with a darkened backdrop (`rgba(0,0,0,0.72)`) and `modalBox` with a solid theme-aware card container (`#1d1d22` in dark mode, `#ffffff` in light mode), crisp borders, and elevation shadow.
  - Added an **"Always use this choice"** checkbox toggle to permanently persist `libraryOrderMode` to settings.
  - Added an explanatory note stating: *"Note: You can change this choice anytime in Settings → Library."*
  - Added `orderPromptDismissed` session state so that dismissing or answering the prompt once prevents it from re-appearing during normal tab navigation.

### 2. Library Grid Layout & Book Cover Fitting (`landing_screen.jpg` Parity)
- **Issue:** Book covers stretched vertically into screen-height columns instead of properly fitting into card containers.
- **Root Cause:** `BookCover` was defining `height = '100%'` as a default prop, which in Yoga flex containers without a bounded height expanded downward to fill the entire screen, breaking the 2:3 aspect ratio.
- **Fix:**
  - Switched default layout to 2 columns (`cols2`, `deviceGridSize = 2`) matching `landing_screen.jpg`.
  - Wrapped each book card in `cardWrapper` with rounded corners (`borderRadius: 10`), dark container background (`#212125`), and hidden overflow.
  - Positioned the cover within `cardCoverFrame` constrained by `aspectRatio: 2 / 3` and `width: '100%'`, using `expo-image` with `contentFit="cover"`.
  - Added `cardDetails` container below the cover displaying the book's title (bold, 1 line with truncation) and author (muted, 1 line with truncation).
  - Cleaned up grid gap (`gap: 12`) and padding for balanced spacing.

### 3. Book Cover Reading Landing Page (Image 3 Parity)
- **Feature:** When opening a book that has cover artwork, the first chapter (chapter 0) now renders the book cover as a prominent hero landing page.
- **Implementation (`ReaderScreen.tsx`):**
  - Integrated `Image` from `expo-image` at the top of the reading scroll when `chIdx === 0 && doc?.cover_uri`.
  - Container sized with `height: Math.min(winHeight * 0.70, 560)` and `contentFit="contain"`, allowing the cover artwork to display with its natural aspect ratio on a dark reader background, matching the reference `Lord of the Mysteries` layout.
  - Scrolling down seamlessly continues into the book's chapter text.

### 4. Database Insert Fix: Column & Value Count Mismatch (`22 values for 23 columns`)
- **Issue:** 20 books failed import with `Error code 1: 22 values for 23 columns`.
- **Root Cause:** In `src/db/repositories/documents.ts` (`create` method), the SQL statement listed 23 columns (`id, format, title, author, local_uri, text_dir, cover_uri, cover_width, cover_height, content_hash, size_bytes, encoding, normalization_version, chapter_count, char_count, storage_path, last_opened_at, created_at, updated_at, deleted_at, dirty, server_updated_at, sync_error`), but the `VALUES` clause only provided 18 `?` placeholders followed by 4 literals (`NULL, 1, NULL, NULL`), giving 22 values total. The 19th parameter (`now` for `updated_at`) had no corresponding `?` placeholder.
- **Fix:** Corrected the `VALUES` clause to have 19 `?` placeholders plus the 4 sync/deletion literals (`19 + 4 = 23 values`), matching all 23 columns.

### 5. Large EPUB OutOfMemoryError Resolution (`Lord of the Mysteries`)
- **Issue:** Importing large EPUB files (such as webnovels ~138 MB) crashed on Android with:
  `Call to function 'ExponentFileSystem.readAsStringAsync' has been rejected. → Caused by: java.lang.OutOfMemoryError: Failed to allocate a 185155328 byte allocation with 81184832 free bytes and 77MB until OOM, target footprint 268435456, growth limit 268435456`.
- **Root Cause:** `importEpub.ts` used `FileSystem.readAsStringAsync` with `EncodingType.Base64` to load the archive. Converting a 138 MB binary file to Base64 in Java heap required a single contiguous 185 MB Java string allocation, which exceeded the Android JVM's 256 MB per-app heap limit (`growth limit 268435456`).
- **Fix:**
  - Implemented `readArchiveBytes(uri)` in `src/formats/epub/importEpub.ts` using chunked streaming through `FileHandle.readBytes(CHUNK)` (2 MB chunks) via `expo-file-system`. This streams data through bounded buffers directly into a Hermes native `Uint8Array` (in C++ memory outside Java VM heap constraints).
  - Configured `fflate.unzipSync` with a selective entry filter that skips heavy embedded fonts (`.ttf`, `.otf`, `.woff`, `.woff2`) and multimedia files (`.mp3`, `.mp4`) that are not rendered in Sirum's text reading engine, drastically reducing memory usage during decompression.
  - Added native `FileSystem.copyAsync` as Strategy 3 in `importer.ts` `stageFile` before any Base64 fallback, avoiding memory-ballooning when copying large picked files into the app sandbox.

---

## Previous Updates (2026-11-19)

### 1. EPUB File Scanning & Staging Bug Fix
- **Issue:** Scanning on Android resulted in `ExponentFileSystem.copyAsync has been rejected -> caused by java.io.IOException`.
- **Root Cause:** 
  1. SAF directory scanning in `ImportScreen.tsx` returned full content URIs. Appending `${uri}/${name}` caused double-concatenated malformed URIs.
  2. Native Android `FileSystem.copyAsync` throws `java.io.IOException` on certain SAF document / content provider URIs.
- **Fix:**
  - Fixed `scanTree()` in `src/features/library/ImportScreen.tsx` to directly traverse and probe child URIs returned by `readDirectoryAsync()`.
  - Implemented multi-strategy `stageFile(sourceUri, targetUri)` in `src/features/library/importer.ts`: attempts `copyAsync` first, then falls back to Base64 chunked stream copying (`readAsStringAsync` / `StorageAccessFramework.readAsStringAsync` -> `writeAsStringAsync`).
  - Added permissive MIME types to document picker (`application/octet-stream`, `*/*`, etc.) so Android file pickers never hide `.epub` files.

### 2. Full Pure-JS EPUB Import & Parsing Pipeline
- Implemented `src/formats/epub/importEpub.ts` using `fflate`, `fast-xml-parser`, and `htmlparser2`:
  - **ZIP Archive Handling:** Unzips entries synchronously and normalizes internal path structures.
  - **DRM & Fixed-Layout Detection:** Detects `META-INF/encryption.xml` and blocks non-obfuscated DRM; detects `rendition:layout="pre-paginated"` and surfaces a clear unsupported message.
  - **OPF & Metadata:** Reads `container.xml` to locate OPF, parses title, author, manifest, and spine reading order.
  - **Cover Art Extraction:** Locates cover images via EPUB 3 `cover-image` properties, EPUB 2 `<meta name="cover">`, or image manifest fallbacks, saving raw cover bytes locally to `${bookDir}/cover.jpg`.
  - **TOC & Normalization:** Resolves EPUB 3 nav and EPUB 2 NCX hierarchies for accurate chapter titles; strips HTML boilerplate while preserving block boundaries, decoded entities, and normalized UTF-16 chapter text.

### 3. Library Page Redesign & Book Styling
- **Refined Book Presentation (`src/components/ui/book.tsx`):**
  - Upgraded covers to a standard 2:3 aspect ratio with realistic 3D book spine groove highlights and elevation shadows.
  - Support for real extracted cover art (`cover_uri`) with graceful fallback.
  - Added curated luxury fallback palettes (Deep Slate, Oxford Blue, Emerald, Burgundy Wine, Royal Plum, Amber Leather, Espresso, Indigo, Charcoal) with embossed book icons and serif typography.
  - Removed clashing pastel pink/green badges and out-of-place play button badges; introduced sleek frosted glass format badges (`EPUB`, `TXT`) and thin reading progress indicators.
  - Polished both 2/3/4-column grid cards and list rows.
- **Refined Library Screen (`src/features/library/LibraryScreen.tsx`):**
  - Replaced rough tab styling with native pill tabs with counts.
  - Added an inviting empty state card with a book icon, guidance copy, and an "Import Books" action button.
  - Polished search input with instant clear action.

### 4. Page Transition Optimization
- Navigation transitions live in `src/app/_layout.tsx`:
  - **All stacked screens** (`/`, `/history`, `/import`, `/settings`, `settings-*`): `animation: 'slide_from_right'`. A destination entered from the library, history or the menu slides in from the right, and going back plays the reverse (the previous page is revealed from the left). The bottom-nav and side-drawer use `router.navigate`, so menu jumps that move forward slide in from the right while returning pops back in reverse.
  - **Reader view** (`reader/[id]`): `animation: 'slide_from_bottom'` (260ms) for an immersive book-opening transition.
- The shared `Screen` wrapper (`chrome/app-bar.tsx`) plays a slight fade-in (`FadeIn`, 220ms) on mount, so every screen's native slide is softened by a light cross-fade. Reanimated skips it automatically when the system Reduce Motion setting is on.

### 5. Reader Screen Parity (plan 5.6.1, prototype `sirum-reader-prototype.html`)
- **Per-chapter reading model:** the reader now shows one chapter at a time (prototype `S.ch`) instead of all chapters in one ScrollView. Progress is still stored as global UTF-16 offsets; chapter jumps map through `positionFromOffset`/`positionFromChapterOffset`.
- **Top bar:** back, book title, in-book search, "Aa" display popup, and an overflow menu with **Add bookmark**, **Contents**, and **Settings**.
- **Bottom bar:** current chapter title, percent, and a scrubber (slider seeks within the chapter). The percent label follows `reader.percentageMode` (book % or "Ch. N of M · x%").
- **Contents panel** (`ContentsPanel.tsx`): right-side panel with three tabs — **Contents** (chapter list, current highlighted, tap to jump), **Annotations** (existing highlights/notes with delete), **Bookmarks** (chapter + % of chapter, tap to jump, delete).
- **Display popup** (`DisplayPopup.tsx`): Flow (Auto/Paged/Scrolled — stored in `reader.style.flow`; only scrolled rendering is implemented so far), brightness slider (`expo-brightness` app brightness, restored on exit, `device.readerBrightness`), theme swatches + custom bg/text colors, text size %, align (left/justify), margin % — plus the required All-books/This-book scope switch.
- **In-book search** (`SearchOverlay.tsx`): full-screen search; empty query shows recent searches (`device.searchHistory`, last 10, clearable); live results show chapter title + snippet with the match highlighted (cap 200); tapping jumps to chapter + offset.
- **Bookmarks:** added from the overflow menu at the current position (`char_offset`, `chapter_index`, `chapter_char_offset`, snippet); listed and jumpable in the Contents panel.
- New files: `src/features/reader/{ContentsPanel,DisplayPopup,SearchOverlay,types}.tsx/ts`; new repo `src/db/repositories/highlights.ts`.

### 6. Cover Normalization & Fit (plan 5.2.1)
- Covers are normalized once at import: type detected by **magic bytes** (JPEG/PNG/GIF/WebP; SVG and unknowns fall back to the generated cover), decoded via `expo-image-manipulator` with `maxWidth/maxHeight` 1200, re-encoded as JPEG (PNG kept when the source has alpha), and intrinsic dimensions stored in new local-only columns `documents.cover_width`/`cover_height` (migration `003_covers_and_import_log`).
- `BookCover` now uses `expo-image` with `contentFit`: covers within ~8% of the 2:3 frame ratio fill the frame; wider/taller art is shown whole (`contain`) over a blurred, dimmed copy of itself. `device.coverFit` (`'full'` default, `'crop'`) forces crop-fill. Added to Settings → Library → Cover fit.

### 7. Import Reliability & Diagnostics (plan 5.1.1, 4.8)
- New local-only `import_log` table (migration 003) — every import outcome (imported/duplicate/skipped/failed + reason) is recorded, pruned to the latest ~200 rows (`src/db/repositories/importLog.ts`).
- `ImportScreen` now shows an **ImportReport** per run: counts (found/imported/duplicates/skipped/failed) plus a per-file reason list, **Retry failed**, **Copy report** (share sheet), and an **Open** action on duplicates ("Already in your library").
- Folder scan hardened: visited-set recursion (depth ≤ 12), case-insensitive extension match on the decoded file name, unreadable folders surfaced as scan errors instead of silently skipped.
- `importDocument` returns the existing `documentId` on duplicates.

### 8. Settings schema additions (plan 5.8)
- New device-local keys: `device.coverFit`, `device.searchHistory`, `device.readerBrightness`.
- `reader.style` gained `flow` (`auto`/`paged`/`scrolled`) and `align` (`left`/`justify`); `size` and `mar` are now **percentages** (size 60–200%, mar 0–10% of width). `normalizeStylePatch()` converts legacy pt/px values on read.
- Settings → Reader gained a Brightness slider; Settings → Library gained Cover fit.

### 9. Dependencies added
- `expo-image-manipulator`, `expo-brightness` (SDK 58-compatible, via `npx expo install`).

### 10. Fixes (2026-11-19, second pass)
- **EPUB/picker import "isn't readable" failure:** `stageFile` now leads with the new `expo-file-system` `File` API (`File.copy`, `File.digest('SHA-256')`, `FileHandle` chunked streaming in 1 MB pieces) which handles Android `content://`/DocumentPicker cache URIs natively; legacy `copyAsync`/`readAsStringAsync` remain only as last-resort fallbacks. `sha256Hex` prefers native `file.digest`.
- **Cover fit:** covers with unknown dimensions (pre-003 imports) now default to `contain` (show whole art over blurred backdrop) instead of crop-fill; only near-2:3 art or `device.coverFit='crop'` crops. Re-importing a book normalizes its cover and stores dimensions.
- `ImageBackground` deprecation warning is **not from app code** — no `src/` file uses it; it comes from a transitive dependency rendering RN's deprecated component.

### 11. Adaptive text contrast (2026-11-21)
- New `src/lib/color.ts`: WCAG relative luminance + `contrastText(bg)` → near-black `#0b0b0d` on light backgrounds, white on dark (threshold 0.45).
- Applied to every accent-filled element: `PrimaryButton`, selected `Chip`s, bottom-nav active pill (icon + label), side-drawer active row, cover `PlayBadge`, empty-state "Import Books", order-modal "Recent first", import-report "Open" badge, reader percentage prompt "Whole book".
- Reader: changing the background swatch in the Aa popup or Settings → Reader now auto-pairs `tx` to a readable contrast; the Text color picker still overrides it afterwards. Theme preset swatches already ship bg+tx pairs.

---

## What Was Built (UI Prototype Implementation)

The screens, layout, and interactions from `sirum-ui-prototype.html` are implemented as real app screens with **NativeWind v4** styling and live SQLite-backed settings.

### Screens & routes (`src/app/`)

| Route | Screen | Prototype equivalent |
|---|---|---|
| `/` (`index.tsx`) | Library | Library screen |
| `/history` | History | History screen |
| `/import` | Import | Import screen (scan + manual) |
| `/settings` | Settings hub | Settings category list |
| `/settings-appearance` | Appearance | Theme / accent / app font |
| `/settings-library` | Library settings | Nav layout, default layout, order, badges, details |
| `/settings-categories` | Categories | Category order, counts and book membership |
| `/settings-reader` | Reader settings | Progress display + reading style editor + preview |
| `/settings-import` | Import & storage | Import method + storage access |
| `/settings-sync` | Sync | Account section (sign-in disabled until Phase 5) |
| `/settings-about` | About | Version / privacy / licenses |
| `/reader/[id]` | Reader | Reader + top bar, bottom scrubber, contents panel, Aa popup, in-book search |

### Shared chrome (`src/components/`)

- `chrome/app-bar.tsx` — `Screen` wrapper, `AppBar`, `BottomNav`, `SideDrawer`, `ChromeProvider` (drawer + toast).
- `ui/icon.tsx` — theme-aware Ionicons wrapper + `IconButton`.
- `ui/book.tsx` — `BookCover` (cover image + luxury fallback gradient + 3D spine), `BookBadges`, `BookCard` (2-col detailed / 3–4-col compact styles), `BookRow`.
- `ui/controls.tsx` — `Chip`, `SegmentedControl`, `Section`, `SectionLabel`, `SliderRow`, `ColorSwatches`, `PrimaryButton`.
- `ui/sheet.tsx` — `BottomSheet` (Modal bottom sheet).

### Feature code (`src/features/`)

- `library/LibraryScreen.tsx` — grid/list views, search, category tabs, filter sheet, ordering modes, ask-once order prompt, polished empty state.
- `library/HistoryScreen.tsx` — books with progress, sorted by last read.
- `library/ImportScreen.tsx` — scan/manual panels, SAF folder scan (Android), document picker.
- `library/importer.ts` — resilient import pipeline: sandbox copy/stream staging → SHA-256 → dedupe → extract (TXT + EPUB) → cover extraction → DB.
- `settings/SettingsProvider.tsx` — loads all settings into memory; typed getters/setters; stable object identity.
- `settings/*Settings.tsx` + `SettingsPage.tsx` + `SettingsHubScreen.tsx`.
- `reader/ReaderScreen.tsx` — per-chapter reader: progress footer + scrubber, overflow menu (bookmark/contents/settings), position restore, debounced progress writes, keep-awake, ask-once percentage prompt.
- `reader/ContentsPanel.tsx` — right-side panel: Contents / Annotations / Bookmarks tabs.
- `reader/DisplayPopup.tsx` — Aa popup: flow, brightness, theme, size %, align, margin %, scope switch.
- `reader/SearchOverlay.tsx` — in-book search with history and snippet results; uses `searchBook` for cancellable, incremental whole-book scans.
- `reader/ChunkedChapter.tsx` — windowed rendering: mounts ≤7 text chunks around the visible passage, maps scroll position to character offsets via native line layouts, restores position without a jump.
- `reader/resume.ts` — `resumePosition()`: resolves saved `chapter_index`/`char_offset` (incl. shared chapter boundaries) to a chapter + intra-chapter offset.
- `reader/ReadingStyleEditor.tsx` — shared style editor (settings page) + live preview; percentage size/margin, flow, align.
- `lib/color.ts` — WCAG luminance + `contrastText()` for adaptive black/white foregrounds on accent fills and reader backgrounds.
- `scripts/reader-regressions.test.mjs` — Node test suite (`node --test`) covering resume-position edge cases, chunk offset mapping and incremental search.

### Theming (`src/theme/`)

- `palette.ts` — dark/light/sepia palettes + green/purple/blue accents as RGB triples.
- `ThemeProvider.tsx` — resolves `device.theme`/`accent`/`appFont`, injects CSS vars via NativeWind `vars()`.

### Data layer changes

- `lib/settingsKeys.ts` — all prototype keys added (`device.*`, `reader.style`, `reader.book.<id>` helpers, types, defaults).
- `db/repositories/settings.ts` — `listAll`, `getRaw`, `setRaw` (device-local keys write `dirty = 0`), `remove`.
- `db/repositories/documents.ts` — `list()` now JOINs `reading_progress` (percent, last_read_at), supports search, format/status filters, `recent` (recency = max of last_opened_at/last_read_at/created_at) and `fixed` sort modes.
- `db/repositories/chapters.ts` — fixed table name (`document_chapters`).
- `db/repositories/highlights.ts` — list/soft-delete for the Annotations tab.
- `db/repositories/importLog.ts` — local-only import diagnostics (migration 003).
- `db/repositories/categories.ts` manages category order, counts and membership using the local tables introduced in migration 004.
- `db/migrations/003_covers_and_import_log.ts` — `cover_width`/`cover_height` + `import_log` table. Supabase counterpart created at `supabase/migrations/20261119000001_covers_and_import_log.sql` (columns/table exist server-side but stay unused — sync pushes explicit column lists; convention documented in the dev plan §4.8).
- `formats/txt/importTxt.ts` — TXT → single normalized chapter.
- `formats/epub/importEpub.ts` — EPUB 2/3 archive parsing, metadata, cover image, TOC, DRM detection, and normalized text extraction.

### Config & Dependencies

- Added `fflate`, `fast-xml-parser`, `htmlparser2`, `expo-image-manipulator`, `expo-brightness`.
- NativeWind: `global.css`, `tailwind.config.js`, `babel.config.js`, `metro.config.js`, `nativewind-env.d.ts`.
- ESLint flat config installed (`eslint.config.js`); `npx tsc --noEmit` and `npx eslint` pass cleanly with 0 errors.

---

## Prototype Feature Checklist

| Feature | Status | Notes |
|---|---|---|
| Bottom tab bar nav | ✅ | Library / History / Import / Settings |
| Side drawer nav | ✅ | Main destinations and a Categories shortcut |
| Library grid 2/3/4 cols | ✅ | View + grid size in filter sheet; refined 2:3 card styling |
| List view | ✅ | Title, author and date added on the left, cover on the right, with format and reading progress |
| Caption vs overlay card styles | ✅ | 2 cols = detailed caption, 3–4 = compact overlay title |
| Show/hide badges & details | ✅ | `device.showBadges`, `device.showDetails` |
| Search title/author | ✅ | Toggle in app bar with instant clear |
| Category tabs and counts | ✅ | All followed by user categories in both navigation layouts |
| Filter sheet (view/sort/grid/format/status) | ✅ | Sort disabled in `recent` order mode |
| Library order recent vs fixed | ✅ | Recency SQL per plan; ask-once prompt |
| History screen | ✅ | Saved chapter and last-read timestamp, newest first by default, with History-only sorting and filtering |
| Import: manual picker | ✅ | `.txt` and `.epub` import fully; `.pdf` reported unsupported |
| Import: device scan (Android) | ✅ | SAF folder pick, recursive scan, resilient staging |
| EPUB import & reading | ✅ | Pure-JS extraction (`fflate`, `fast-xml-parser`, `htmlparser2`) |
| Settings hub and seven sub-pages | ✅ | Includes category management |
| Appearance theme/accent/app font | ✅ | Runtime CSS vars, live switch |
| Reader screen | ✅ | Per-chapter reading, windowed chunk rendering, top bar, bottom scrubber, overflow menu |
| Reader contents panel | ✅ | Contents / Annotations / Bookmarks tabs, tap-to-jump |
| Reader display popup (Aa) | ✅ | Flow, brightness, theme, size %, align, margin %, scope switch |
| In-book search | ✅ | History (last 10), live snippet results, jump-to-match |
| Bookmarks | ✅ | Add from menu, list/jump/delete in panel |
| Cover normalization & fit | ✅ | Magic-byte type detection, resize ≤1200px, dims stored, contain-over-blur |
| Import report & diagnostics | ✅ | Per-file reasons, counts, retry failed, copy report, open duplicate |
| Reader "Aa" display sheet | ✅ | Scope all/book, presets, sliders, swatches, reset (settings page editor) |
| Per-book style overrides | ✅ | `reader.book.<id>` synced keys |
| Progress display book/chapter | ✅ | Footer label + ask-once prompt |
| Progress save/restore | ✅ | Debounced writes, chapter-aware resume, flush on background/exit, no write-on-open |
| Toasts | ✅ | Global via ChromeProvider |
| Ask-once prompts (order, percentage) | ✅ | Added per plan (not in prototype) |

---

## Plan Milestones vs. Reality

| Milestone | Plan exit criteria | Status |
|---|---|---|
| M0 Decisions | Documented | ✅ `offline-reader-dev-plan.md` |
| M1 Scaffold | Runs in Expo Go, CI green, Supabase linked | 🟡 Runs & bundles; Supabase linked (`supabase/.temp/linked-project.json`) |
| M2 Data layer | Migrations + repos + tests | 🟡 Migrations & repos done; no tests yet |
| M3 TXT slice | Import/read/save/restore TXT offline | ✅ Implemented and verified |
| M4 EPUB reader | Full EPUB pipeline + UI features | ✅ Full EPUB extraction (OPF, TOC, covers, DRM detection) & redesigned UI |
| M4b Reader screen parity | Contents panel, display popup, in-book search, scrubber (5.6.1) | 🟢 Mostly done | Scrolled flow and viewport page turns implemented. Line-aligned pagination and physical-device profiling remain open. |
| M5 PDF + annotations | pdf.js extraction; bookmarks/highlights/notes | 🟡 Partial | Highlight creation, styling, note editing and annotation list implemented; PDF not started |
| M6 Backend | Schema + RLS + triggers verified | 🟡 SQL written, unverified |
| M7 Google sign-in | Native sign-in, sign-out | Live test pending |
| M8 Sync v1 | Manual snapshot sync | Two-device verification pending |
| M9 Hardening | Offline/failure/security/perf tests | ⬜ Not started |
| M10–M11 Beta/Release | — | ⬜ Not started |

---

## Known Gaps & Next Steps

### Immediate (Phase 3 remaining)

1. **Page boundaries.** Profile viewport turns in heavily illustrated chapters. Exact line-aligned pagination and physical-device frame measurements remain open.
2. **PDF importer** — `react-native-webview` + pdf.js spike per plan 5.4. Keep the WebView offline, local-asset only, and unable to reach the book directory.
3. **Physical-device selection checks.** Verify word hit-testing, scrolling during range selection, and copy/share targets on Android and iOS hardware.
4. **Reactive reads** — repository change notifications so library updates without focus reloads (plan 4.6).
5. **Large-book device profiling** check restore, chapter transitions, search jumps, peak memory and long flings on Android and iOS, including a 500+ page EPUB and a single-chapter TXT.
6. **Remove from library.** ✅ Confirmed removal with undo is implemented; local files remain available through the undo window (plan 5.9).
7. **Import limits.** ✅ EPUB paths, duplicate entries, compressed/expanded sizes and XML DTD/entity handling are bounded; physical-device testing with large books remains open.

### Practice and security review (2026-11-26)

Reviewed against common reader-app behavior (library management, reading controls, store privacy) and against local-data risks for an app that stores other people's books. The reader already does several of the important things: book HTML is parsed to text instead of loaded in a WebView, external links require an explicit open after the address is shown, `javascript:` and other non-web schemes are rejected in `resolveBookLink`, queries use bound parameters, progress writes do not mark a book dirty on open, and the Supabase SQL enables RLS, omits delete policies, and revokes the anon role.

**Do before sync or a store build**

| Item | Why |
|---|---|
| Session storage | Native sessions now use SecureStore chunks. Verify sign-in, token refresh and sign-out on target devices. |
| Device backup | Book files, chapter text, notes, and `reader.db` live in the app documents directory. Android Auto Backup and iOS backup copy that directory by default, so "books stay on this device" is not yet true of a Google or iCloud backup. Exclude `books/` and the database, or say so in About and the privacy policy. |
| Archive safety | `archivePath` strips a leading slash but still accepts `..` segments. `unzipSync` inflates a whole EPUB with no uncompressed-size cap, so a small zip can exhaust memory. Reject absolute paths, `..`, NUL bytes, and duplicate names. Stop inflating past a fixed per-entry and total budget. |
| EPUB XML | `XMLParser` is created with attribute parsing only. fast-xml-parser still expands entities by default. Disable entity processing and reject documents that contain a `DOCTYPE`. |
| Column updates | `documents.update` copies object keys into SQL identifiers. Highlights already allowlist `color` and `note`. ✅ Done — `documents.update` now writes only an allowlisted set of metadata columns; unknown keys are ignored. |
| SVG illustrations | `isPublicationAsset` caches `.svg` and the reader displays those files with `expo-image`. Keep illustrations to PNG, JPEG, GIF, and WebP. Do not render publisher SVG or HTML in a WebView. |
| External links | The scheme allowlist is in place. Also drop URLs that contain credentials (`user:pass@host`) and show the host in the preview, not only the full address. |
| PDF WebView | When PDF extraction starts, load pdf.js from the app bundle only. Disable navigation, remote URLs, and file access outside the chosen PDF. |
| Auth, when it starts | Use the system browser and PKCE. Allow only the app's redirect URI. Do not log tokens, snippets, or file paths. Account deletion has to exist before store submission (plan 10.2). Ship no service-role key. |
| Missing config | The Supabase client is constructed even when `EXPO_PUBLIC_SUPABASE_URL` or the anon key is empty. Fail closed until both are set, and keep using a separate project for production. |

**Reader and library behavior worth refining**

| Item | Why | Status |
|---|---|---|
| Delete a book | Planned in 5.9 and implemented in the repository, missing in the library UI. One-tap bookmark and highlight deletion also has no undo. | ✅ Resolved (long-press delete dialog + 5s undo toast; bookmark/highlight restore) |
| Onboarding | First launch does not explain that reading is offline and that sign-in is optional. About already states the privacy split; the first-run screen should say the same thing before anyone imports a library. | ✅ Resolved (first-run onboarding modal with offline & privacy pillars) |
| Accessibility | Many controls have roles and labels. Book cards announce the title only, so author and progress are invisible to a screen reader. Confirm text at the largest system size still scrolls inside the Aa sheet, settings, and the order prompt. | 🟢 Resolved for book cards & rows (comprehensive title/author/format/progress/local labels + accessibility hints); toasts (including Undo) are now announced via `announceForAccessibility`. |
| Touch and motion | Chapter turns and deletes have no haptic confirmation. System Reduce Motion is already honored. Keep new motion on the native driver and skip it when Reduce Motion is on. | ✅ Resolved — `src/lib/haptics.ts` wired into reader turns/bookmarks/highlights and library delete/undo. |
| Link and share copy | Copy and share are user-initiated, which is the right default. Do not put passage text on the clipboard any other way. | Open |
| Production failures | `logger` prints only in development, so a release crash or a failed import leaves no record. Add a crash reporter later that drops book text, paths, notes, and tokens. | ✅ Resolved (`src/lib/logger.ts` 50-breadcrumb ring buffer + recursive `sanitize()` redacting paths/text/tokens/notes) |
| CI | Lint, `tsc`, and the reader regression script are local. Run them on every change before sync code lands (plan 9.5 and 9.8). | Open |
