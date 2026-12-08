# Sirum v1.1.0

Changes since **v1.0.1** for Android. This release adds bulk book management, fixes imports of large EPUBs such as *Overgeared*, and gives readers finer control over publisher spacing, chapter dividers and brightness.

## Importing books

- **Review before importing.** Manual file picks and Android folder scans now open the same checklist. Tap individual files, select all, invert the selection or clear it, then tap **Add to library**. Clearing the list’s checkmarks keeps the review open.
- **Book View and File View.** Book View loads titles, authors and covers for visible EPUBs when available. File View shows the filename, format, size and location supplied by the picker. Category management offers the same two views for stored books, where the location points to Sirum’s local copy.
- **Large EPUBs and older tables of contents.** The importer recognizes the standard EPUB 2 navigation declaration that caused *Overgeared* to fail. It writes each extracted chapter to disk as it goes, releases that chapter’s text from memory, and reports section progress during the import.
- **File recognition and re-imports.** Sirum uses the file type reported by the picker when a recognized extension is missing and records the original filename when available. Re-importing a book removed from the library restores its existing entry when its local file and chapter index are intact. An unreadable cover thumbnail during a duplicate check no longer causes an otherwise valid book to fail.

## Library, categories and History

Hold a book in Library, category management or History to start selection. Selected rows or covers are highlighted. The toolbar’s checked box selects all visible entries, the empty box inverts the selection, and the box with an X clears it. Hold an icon to read its label and see themed press feedback. Lifting your finger dismisses the hint. Selection stays open at zero books until you use the upper-left X or device Back.

- **Add to / Move to.** **Add to** keeps existing memberships. **Move to** replaces them with the chosen category.
- **Remove from this category.** The default removal action in a custom category. The books stay in the library and in their other categories.
- **Remove from library.** Removes the entries and offers **Undo**. Sirum keeps its local files and reading data.
- **Delete device copies.** Permanently removes Sirum’s copies. To erase originals as well, choose their folder. Sirum checks for a unique matching file and rechecks its SHA-256 before deletion. Interrupted cleanup of Sirum’s own copy is retried at startup.
- **Hide from history.** Keeps the reading position, bookmarks, highlights and notes. The book returns to History when you read it again.
- **Erase reading data.** Resets progress and removes bookmarks, highlights and their notes. The book and its category memberships stay in the library.

## Reading layout and progress

- **Publisher spacing comes first.** EPUB paragraphs honor supported line heights, adjoining margins, explicit zero spacing and vertical padding. Unstyled paragraphs use a half-em gap. **Aa → Layout → Paragraphs → Paragraph spacing adjustment** lets you tighten or widen the book’s spacing. Zero restores the default. Explicit line breaks and blank lines are preserved.
- **Line spacing and fonts.** Choose **Book default** or a custom line height under **Typography**. Lato, Literata and Atkinson Hyperlegible join the offline reading fonts. Set defaults under **Settings → Reader → Reading display**, or use **Aa** to change one book. About includes the font licenses.
- **Chapter header dividers.** The former heading underline control now styles the divider below the heading. **Book default** follows the publisher. Turn on **Customize header divider** to choose a centered inset line, an edge-to-edge line, or no line. The space above and below the line can be adjusted independently. Existing heading preferences carry forward.
- **Existing EPUBs.** Sirum rebuilds older chapter layout data from the stored EPUB when available. Spacing changes preserve the text offsets used by saved positions and annotations.
- **Chapter endings.** **Next chapter** is a smaller, borderless link with reader typography and a spaced underline. The progress percentage advances gradually through the final screen of text and excludes the space occupied by the link. Resume positions stay anchored to the passage.
- **Brightness.** Opening or resuming a book gradually adjusts from the current device brightness to the saved reader level. Switching apps or leaving the reader cancels the adjustment and restores device brightness. Returning samples the device again, including changes made while Sirum was in the background.

## Navigation, updates and help

- **Loading and transitions.** Library lists and grids, History, Import, Categories, Settings and reader passages have loading previews that fill the available screen and crossfade into content. Returning to the library from a book also animates. Choose **Quick**, **Balanced** or **Relaxed** under **Settings → Appearance → Screen transitions**. The device’s reduced-motion preference skips these animations.
- **Simpler settings.** The Settings home displays the app logo and version. Detail pages such as Appearance and Library hide the bottom navigation. Settings and the reading style editor group related controls under section dividers and use dropdowns for choices with four or more options.
- **Release notes before downloading.** The production Android update prompt displays the GitHub release description in a scrollable sheet with download and dismissal controls. **Settings → About → App updates** now exposes manual release checks in Expo Go and on other platforms as well. **Last release notes** works offline using saved or bundled notes, and an older cached release cannot replace the installed version’s notes.
- **Help and project links.** **Settings → Help** can replay the welcome tour and answers questions about imports, storage, organizing books, reading settings and updates. About and Help credit **JB Barcenas** and link to the developer’s GitHub profile, the Project Sirum repository, issue tracker and Android downloads.

## Android build and verification

- **Upgrade check.** Installing the signed v1.1.0 APK over v1.0.1 on an Android emulator preserved the installation, an imported TXT book, its 4% reading position and a bookmark. Leaving and resuming the reader also restored the expected brightness.
- **Import check.** The supplied *Overgeared* EPUB imported through the Android document picker with one success and zero failures. A separate importer check verified all 2,062 indexed entries. Expo lint, TypeScript and all 51 automated tests passed for the release.
- **Signed artifact.** `sirum-1.1.0.apk` · Android version code **3** · **52,228,029 bytes**. The package ID, production signing certificate and 16 KB ZIP alignment were verified. [Android release guide](./android-releases.md) · [Build and packaging guide](./building-and-packaging.md)

**APK SHA-256**

`20aa032890135877140719bce0841be7bea861c373a12792343c3d8d07b6ab65`
