# Sirum Reader Guide

*Read EPUB, TXT, Markdown and unlocked PDF files offline.*

*Android development version after v1.8.3.* New here? Start with [your first book](#open-your-first-book). Upgrading? Check [storage](#check-storage), [home screen titles](#android-home-screen) and [optional sync](#sync-with-google).

[First book](#open-your-first-book) · [Reading](#reading-flow) · [Notes](#highlights-and-notes) · [Library](#importing-and-organizing-books) · [Backups](#import-history-storage-and-backups) · [Sync](#sync-with-google) · [Themes](#appearance) · [Display](#reading-display) · [Updates](#updating-on-android)

## New in development

- Tap a tab or swipe across the header in **Settings → Appearance**, **Library** or **Reader**. The underline marks the active tab. Settings search opens the matching tab. Use the header when swiping above a slider or theme picker.
- **Appearance** groups colors and fonts under **Theme**, navigation, language and date formats under **Layout**, and animations under **Motion**.
- **Library** groups covers and book details under **Layout**, counts and reading progress under **Indicators**, and sorting and home screen options under **Order**.
- **Reader** groups turns and progress under **Navigation**, text and brightness under **Reading style**, and highlight preferences under **Notes**.

## Changes in v1.8.3

- In **Settings → Help → Reader Guide**, tap the magnifying glass. Type a word or phrase to search offline. Tap a highlighted result to jump to the passage. Reopen search to see the previous query, or tap **×** to clear it.
- Check the explanation before confirming a sync, backup, restore, storage cleanup or reset. **Cancel** leaves the action undone. Scheduled backups run automatically once you confirm the schedule.
- In **Contents → Annotations**, highlights and expanded notes use the open book’s font, size, weight, spacing, alignment and colors. The controls keep the app font.
- **Import history**, **Storage by book** and the list of detected backups show five entries per page. Swipe left for the next page or right for the previous one. You can also tap the arrows around the page count. They appear when there is more than one page.
- Choose screen motion, page turns and loading animations separately in [Appearance](#appearance) and **Settings → Reader**.
- A ripple follows your touch on buttons and stays inside the control while you hold it. With system reduced motion, the button changes color without the spreading animation.

## Changes in v1.8.2

- **Settings → Help → Reader Guide** opens this guide offline. Tap a topic above to jump there. The links to the font designers’ websites need an internet connection.
- **Notes** appear as translucent markers at the right of the line where the highlight starts. Tap a marker to read the note immediately. Tap the highlight itself for the compact toolbar, then **Note** beside **…** to expand or collapse the note.
- **…** opens more actions in the same popup. Tap **Back** to return to your selection. The circled **×** follows your highlight color. After removing a highlight, tap **Undo** to restore it with its note, or swipe the message left or right to dismiss it.
- **Import and storage** opens with a **Simple** chart. Choose **Comprehensive** for a breakdown by book, linked originals, recoverable copies and pending updates. Sirum remembers your choice on this device. Both views keep the cleanup tools available. The chart needs system storage measurements.
- **Sync now** can download just book and progress records when the other records match the previous sync. If another device has updated the cloud copy, Sirum retrieves the complete snapshot. Uploads still include all synced reading data.
- **Chapter turns** prepare adjacent text in your reading style. In Scrolled and Paged modes a ready chapter keeps its layout as it becomes the active chapter. A quick turn before preparation finishes may still need a moment.
- The optional **Sirum Library** Android widget adds covers, progress when available, file type and author. Tap a book to resume it. The widget uses a letter for a missing cover. Turn off **Show book shortcuts and widget titles** to hide the book details and remove dynamic shortcuts.

## Changes in v1.8.1

- **Paged reading** · Pages fit complete lines. Tap the center to show or hide the controls without moving the next line to another page. Ready pages skip the loading indicator.
- **Appearance** · Try Alegreya Sans, Lora or Neuton under **Aa → Typography**. Choose the screen animation in **Settings → Appearance** and the page animation under **Settings → Reader**. See [Appearance](#appearance).

- **PDF** · Tap the center and open **Aa → PDF view**. **Original** preserves the printed layout and zoom. Tap an embedded link to preview its target. **Text** uses your reading font, colors, spacing and margins. Hold a word to highlight, underline, copy or add a note. Open **More → Contents → Annotations** to revisit it. A search result or annotation switches to Text automatically. Passage previews appear as their pages load. Switch back to Original for diagrams and complex layouts. Bookmarks and resume use the original page number.
- PDF text and embedded links require the native reader on Android 15 or newer. Text order and spacing depend on the PDF. Scans without embedded text keep their printed view. Sirum does not run OCR. Highlights are visible in Text view and leave the original file untouched.
- **TXT and Markdown** · Tap web addresses, including those starting with `www.`, or email and phone links with `mailto:` and `tel:`. A Markdown link like `[Summary](#summary)` opens a preview of the matching heading. Use **Aa** to change the layout and hold text to annotate it.
- **Search in book** · Use **Match case** to distinguish “May” from “may” or **Whole words** to skip “maybe”. Switch them off for partial matches. Previous searches can be reused while the panel stays open.

## Changes in v1.8.0

- **TXT and Markdown** · Use the same file picker or folder scan for `.txt` and `.md` files. Save text as UTF-8 or UTF-16 with a byte order mark. TXT keeps the original punctuation. Markdown displays headings, lists, emphasis and web links. Images show their descriptions. A file opens as one chapter with search, bookmarks, highlights and notes. Very large Markdown files (over 1,048,576 UTF-16 units) and files that cannot be formatted open as plain text. Keep the original extension when transferring books between devices. Identical file contents count as a duplicate even if the extension changes. A cover export turns TXT or Markdown into a text-based EPUB. PDF cover changes stay in the library.
- **Book counts** · Open **Settings → Library → Indicators → Book counts**. **Library total** counts all books once, even with filters or another category selected. Choose **Always**, **All tab only** or **Never**. **Category counts** can appear on every tab, only on the active tab or nowhere.
- **Search in book** · Loading rows fill the available space below your matches. Try a more specific phrase to reuse the previous search while the panel stays open.
- **Find a setting** · Tap the magnifying glass at the top right of **Settings**. Try “font size”, “category count” or “backup”. Tap a result to open its section. Back returns to your results. Some options depend on your device, selected layout or account.
- **Help and updates** · In **Settings → Help**, swipe the questions or tap a page dot to change topics. Tap a question to expand its answer. **Settings → About** groups **Last release notes** with **Check for updates**.
- **PDF reading** · Choose an unlocked PDF in Import. Each file keeps its original page layout. Swipe sideways to turn a page or tap the center to bring up the page slider. Use **Zoom in** for pinch zoom and panning, **Contents** for individual pages and bookmarks, or **More → Add bookmark** to mark a page. The reader remembers your page. The page image keeps its printed colors even in dark mode. Version 1.8.0 has no text view or password entry.
- **Categories** · Swipe left or right across the Library grid, list or empty category to move one tab. Vertical scrolling, category strip scrolling and holding a book to organize it stay separate. End selection before swiping.
- **Background work** · Start a backup, restore, sync, folder scan, import, storage check or update download while Sirum is visible. On Android, you can switch apps and follow the notification. Return to review a scan or open a verified update. Keep Sirum running until the operation finishes. Force-stopping the app or removing it from Recents may interrupt work. Daily and weekly backups still use Android scheduling.
- **Installation size** · Download the single universal Android APK for your version. Android uses the libraries for your device when it installs Sirum. Keep the existing installation and original book files.

## Open your first book

1. Open **Import → Manual import → Choose files**.
2. Choose a DRM-free reflowable EPUB, an unlocked PDF, a TXT file or a Markdown file (.md). Review the selection and tap **Add to library**.
3. Open **Library** and tap the cover. Sirum saves your place as you read.

**Read local books in place** is on by default on Android. Keep those files in their original folder. If Android cannot grant lasting access, Sirum saves a private copy. Turn this option off in the review screen or **Settings → Import and storage** to always keep a private copy. The import report shows which was used.

**Find books across the device** · In **Import → Scan device**, tap **Allow device scan**. On Android 11 and later, enable **All files access** for Sirum, then return to Import and tap **Scan device now**. Android grants broad read and write access. Scanning only lists supported files in accessible shared storage, including mounted cards. It skips private app directories. File names and paths stay on your device. Choose what to add, then tap **Add to library**. Device-wide results start unchecked. Switch to **File View** to distinguish similar names.

**Prefer narrower access?** Choose **Manual import** or scan one folder. Android 10 uses these two methods. Android 7–9 can also scan shared storage with read permission. If you disable device access under **Settings → Import and storage → Device scan**, linked files may stop opening. Restore access or import the same files through the picker to reconnect them.

**Importing a whole folder on Android?** Choose **Import → Scan device → Allow access and scan**. Grant access to the folder, review the books and tap **Add to library**. Use **Scan now** to check the folder again.

> **Tip** · Tap the page to show or hide the reading controls. Open **Aa** for fonts, colors and reading flow in text books. In a PDF, use **Zoom in** for details or **Aa → PDF view → Text** on supported pages.

## Reading flow

Choose a flow in **Aa**. You can switch while reading.

| Flow | How to move |
| --- | --- |
| **Scrolled** | Scroll within a chapter. Swipe sideways or tap **Next chapter** to continue. |
| **Paged** | Swipe one screen at a time, or enable **Turn with edge taps**. Page breaks follow measured text lines. Turning past the last page opens the next chapter. |
| **Continuous** | Scroll up or down across chapters. The optional down arrow names the next chapter. |
| **Auto** | Read in Scrolled on narrow screens and Paged in windows at least 700 logical pixels wide. Screen readers keep vertical scrolling. |

### Find a passage and return

- **Preview a position** — Drag the progress slider. Choose **Current chapter** for finer control or **Whole book** to cross chapters. Pages turn or scroll as you drag. Release to keep that position.
- **Search in book** — Enter a word or phrase. Each result previews up to three lines in your reading font, size and colors. Tap a match while other rows are still loading. The phrase lights up briefly after the passage appears. The counter updates as Sirum searches. It counts one result per matching line and shows up to 200 lines in reading order. Try a longer phrase to narrow the search.
- **Go back** — Device **Back** closes the top panel or pop-up first. It then retraces chapter turns and jumps through search, links, Contents, bookmarks, annotations and the slider. After the last step, Back leaves the reader.
- **Return to Library** — Tap the toolbar arrow to leave the book directly, even if you opened it from History.

*Example* · Follow a footnote, then jump to another chapter. Back takes you to the footnote, then to the passage where you started.

### Contents and bookmarks

1. Drag inward from the **upper-right edge** at toolbar height, even in fullscreen. You can also tap **More → Contents**.
2. Choose a chapter, bookmark or annotation to jump to it.
3. To resize the panel, hold the grip on its **left edge** for about half a second, then drag sideways. Sirum remembers the width for this book on this device.

To mark your place, choose **More → Add bookmark**. Find it again under **Contents → Bookmarks**.

### Page numbers

Open **Settings → Reader → Navigation → Progress display** to choose chapter or whole-book numbering and a format such as **1/10** or **Page 1 of 10**. A **~** means some chapters still have estimated page counts at this layout. Progress reaches the end when the last text comes into view. The space below **Next chapter** adds no reading distance.

## Highlights and notes

### Select a passage

1. **Hold a word**, slide to the other end of the passage and lift your finger.
2. **Drag either handle** to select individual characters. The magnifier shows the selected range in your accent color and underlines the moving character in gold. It shows a space as ␣ and moves below your finger near the top edge. Cross the handles to reverse direction.
3. Choose a color, optionally tap **Underline**, then tap **Save**. Swipe the color row for more swatches. The **U** shows the active underline color.

**For precise edits**, open **Adjust range** and tap the first and last words. Choose **Start** or **End**, then **One earlier** or **One later** to move that end by one character.

*Lost the toolbar while scrolling?* Stop with the selection in view to bring it back.

### Add or change a note

- Choose **Tap to add note** and start typing. The editor centers above the keyboard. On small Android screens the excerpt may hide to keep the buttons reachable.
- **Save** stores the note with its highlight. **Cancel** discards the edit and returns to the selection.
- Tap the translucent marker at the right edge of a line to read its note. Tap the colored text to open the toolbar. The note appears in the bottom row using your reading style. **Note** beside **…** shows or hides it. To start folded, turn off **Settings → Reader → Notes → Highlight pop-up → Show notes by default**. Tapping the marker always opens the note.
- Tap the visible note or **Tap to edit note** to reopen it. To delete the highlight, tap the circled **×** at the start of the color row. Tap **Undo** to restore both the highlight and its note. Swipe the message sideways to dismiss it.

### Review annotations

In **Contents → Annotations**, highlighted text starts open and notes start folded.

| To do this | Tap |
| --- | --- |
| Show or hide the passage | **… → Hide highlight** or **Show highlight** |
| Show or hide an attached note | **Note** beside **…** |
| Jump with both parts folded | The chapter title |
| Edit a note or delete a highlight | **…** beside the chapter |
| Set what opens by default | **Settings → Reader → Notes → Contents panel** |

### Look up or share text

**Search** sends the selected text to Google through the app or browser. To search only the current book, use **Search in book** on the reader toolbar.

Open **More** for a compact, scrollable list of compatible installed actions, such as dictionary lookup or sharing. **Read aloud** requires an available voice. On iOS, **Dictionary** appears when a definition is available. **More apps** opens the system share sheet.

## Importing and organizing books

### Review files

Use the icons beside **Import** to select all, invert your selection or clear it. Drag a grip to change the order for this batch. Import review and category management offer two views.

- **Book View** shows covers, titles and authors.
- **File View** shows filenames, formats, sizes and locations. The location may be a provider address or Sirum’s own copy.

Import checks each file for duplicates, then indexes the EPUB reading order and chapter names. It opens sections as you need them. A missing or damaged chapter may first be reported when you open it. File size in List view refers to the original file.

**Moved a linked book?** Import the same file again to reconnect your position and notes. A changed file counts as a different edition.

### Select and rearrange

- **Select** — Hold a book in Library or History and lift your finger. Tap other books to include them. Hold a toolbar icon to see its action.
- **Select in bulk** — Select all visible books, invert or clear the selection. Tap the upper-left **×** or use **Back** to exit selection mode. Leaving the view closes selection. Leaving import review clears the pending choices. A batch you already started can continue while you use the app.
- **Rearrange** — Keep holding until the toolbar closes and the book lifts. Drag it into place and release. Hold near the list edge to scroll. Screen readers offer **Move earlier** and **Move later**.

A dragged book keeps its **Library position** when you open books, change the sort or add books. Other titles fill the remaining slots in sort order. Categories and filtered lists show only their matching books.

To return every book to the current sort, open **View, sort and filter → Refresh order and clear placements**. You can also reset placements in **Settings → Library**.

### Android home screen

1. Turn on **Settings → Library → Order → Show book shortcuts and widget titles** if you want titles and cover art visible outside Sirum.
2. Hold the Sirum app icon on a supported launcher to open one of the first three books in Library order. Each shortcut shows the cover or a letter when artwork is unavailable.
3. To see them on the home screen, add **Sirum Library** from the Android widget picker. Tap the heading to open Library or tap a book to resume it. The widget shows up to three covers, titles, formats, authors and reading percentages when available. Turn the setting off to remove the shortcuts and hide book details.

### Library categories

**All** always contains every book. Tap category tabs or swipe across the Library title bar, books or empty area to switch. Sirum reopens your last category, or **All** if that category was deleted.

1. Go to **Settings → Categories** to create a category or check its book count.
2. Use the grip or arrows to reorder tabs. **All** stays first.
3. Open a category and choose **Edit books**. A book can belong to several categories.

**Add to** keeps current memberships. **Move to** replaces them. Deleting a category leaves its books in **All**.

### Sort, filter and remove books

Choose **View, sort and filter → List View**. Set **Book length** to **Chapters** or **Estimated pages**. This also changes History. Chapters follow the reading order, which can include covers and front matter. The ≈ estimate uses file content size and section count. Font, margins, images and screen size affect the actual page count.

Open **View, sort and filter** to filter by format. Choose **Sort by field** for the field and direction. Changes apply immediately. In History, choose **Newest first** or **Oldest first**.

Open the filter menu in History and turn on **Simplified**. The current chapter, last read date and percentage remain visible. The bar, length, file size and Linked label disappear. This choice is saved on the device and leaves Library unchanged.

| Action | What happens |
| --- | --- |
| **Hide from history** | Keeps progress and annotations. Reading the book adds it back. |
| **Erase reading data** | Clears progress, bookmarks, highlights and notes. The book stays. |
| Remove from a category | Removes membership by default. The book stays in **All**. |
| Remove from Library | Offers **Undo**. Permanent removal can delete Sirum’s copies and optionally matching originals in a folder you choose. |

### Change a book cover

Select **one book** in Library, a category or History. Tap **Edit book cover** (the image icon), choose an image and select a save option.

- **Save in Sirum** changes the cover for that library entry.
- **Save in Sirum and export EPUB** also creates a new EPUB in your chosen folder. TXT and Markdown files become EPUBs. PDF cover changes stay in Sirum.

*Keep reading the existing entry* to retain your position, bookmarks and notes. Importing the edited EPUB creates a separate book because its file contents have changed.

## Import history, storage and backups

### Check a recent import

Open **Import** between batches. **Import history** lists up to 200 recent files, newest first, with timestamps, outcomes and reasons for skips or failures. Swipe or tap the page arrows for older entries. You can choose files or scan while history loads.

### Check storage

Open **Settings → Import and storage → Storage usage**. On Android, the total includes the installation, user data and cache. Sirum shows user data **excluding cache** so you can add those three numbers. If an older version says *including cache*, the cache is already counted.

- **Simple** shows a chart and totals. Choose **Comprehensive** to see the linked file count and book details. Sirum saves your choice on this device.
- **Storage by book** in Comprehensive view ranks books by the size of their private copy, chapters, illustrations, fonts and covers. Compare each total with the original file size below the title.
- **Book storage within user data** includes recoverable copies of removed books. Their size is shown separately when present. Removing a title without permanent deletion keeps it recoverable.
- Other builds may show only original file sizes and free device space. Sizes use decimal units, so 1 MB is 1,000,000 bytes.

**To free space without losing your reading data**

1. On Android, tap **Clear temporary files** to remove cached images, obsolete installers and old temporary copies. Sirum protects pending downloads and recent work. Some Android cache may remain or grow back.
2. Look for a count of **older imports**. If shown, tap **Reduce book storage** to check the original and compare all chapter text, including recoverable books. Sirum removes reproducible files and keeps the book, index and annotations. When a match cannot be verified, the chapter files stay and may be compressed. The check can take time for large libraries. The button disappears when no older imports remain.
3. To reclaim space from existing private book copies on Android, open **Link existing books → Choose originals and link matches**. Choose the originals you intend to keep. Sirum removes a private copy only after matching the file contents and securing lasting access. Keep backups of your originals.

Sirum aims for an **app installation around 50 MB or less**. The current universal build exceeds this goal. Measure **App installation** separately from user data and cache. Android's installed files, downloaded updates, large illustrations, private copies and growing reading data can take the total above this target. Linking an existing file saves space inside Sirum. The original still occupies device storage.

On older versions, close Sirum and use **Clear cache** in Android’s app settings. **Avoid Clear storage or Clear data.** These can erase your books and annotations. Keep original files outside Sirum and back up your reading data before permanently removing anything.

### Back up your reading data

> **Before changing devices** · **Keep your original book files separately.** The backup contains positions, bookmarks, highlights, notes, categories and preferences. It excludes books and custom cover images. Anyone with access to the backup can read your notes.

1. Open **Settings → Backups → Reading data backup**.
2. Tap **Export backup** and confirm. On Android, the first export suggests your scan folder when available. Tap **Use this folder** to keep the backup with your books, or choose a different destination.
3. Check **Backup folder** and **Last backup**. Use **Change backup folder** to switch destinations.
4. On Android, choose **Daily**, **Weekly** or **Off** for manual exports. Android controls the exact timing. Opening Sirum also checks for overdue backups, even offline. On iOS, export manually.

**Since v1.7.0**, the first export creates a file named **Sirum reading backup** followed by a device code and **.json**. Each manual or scheduled export updates that file. Deleting or moving it causes the next export to create it again. Older files remain available for restore. Keep a separate copy elsewhere if you need an archive. A device reset, a different Android profile or a new iOS installation can change the code.

To restore a backup with new display settings, use the same version of Sirum or a newer one. Older versions may reject unfamiliar choices.

Each backup supports up to **33.6 MB** of reading data (33,554,432 bytes). If access expires, select the folder again.

### Restore a backup

1. **Import your original books first.** A renamed file still matches if its contents are identical.
2. Under **Reading data backup**, tap **Choose backup folder** and select the folder containing your backup.
3. Tap **Import backup** and choose a detected file. Use **Browse other files** for a renamed backup or another location.
4. Check the date and counts in the prompt, then tap **Restore backup**. Sirum merges annotations and categories and replaces matching positions and preferences.

**Missing a book?** Import the original file and restore the same backup again.

## Sync with Google

*Optional in configured mobile builds.* Make a folder backup before your first sync.

1. Import the same original book files on each device. Open **Settings → Sync → Sign in with Google** with the same account.
2. Choose which reading preferences win if they differ, **Cloud** or **This device**.
3. Tap **Sync now** on each device. Check the account and which preferences take priority, then confirm. Repeat on the first device to collect the other device’s edits.

The progress bar shows the current step. The percentage tracks steps, so it can pause during a large transfer. Android can show the same progress and a final result in notifications. You can decline notifications and still follow the bar. If the data and your preference choice are unchanged, Sirum checks the cloud revision and skips the transfer when it matches.

Positions and edits use the newest timestamp. Bookmarks, highlights, notes and category memberships merge. Deletions do not carry over, so an older item can return. If a book is missing, import it and sync again.

> **Privacy** · Sync sends titles, reading history, snippets, notes and reader preferences to Supabase. Book files, cover images, searches and device settings stay out of the cloud copy. Anyone using this device can still access its local library after sign-out. Check the Google account before syncing.

Use **Remove cloud data** to delete the online copy. Your devices retain their own data.

## Appearance

Open **Settings → Appearance → Theme** and choose **System**, **Light**, **Dark** or the **Sepia theme** switch. Swipe across the previews to choose Green, Blue, Dynamic, Cappuccin, Purple, Teal, Rose or Amber. **Dynamic** uses Android 12 or later system colors in a native build and falls back to teal elsewhere. **Pure black dark mode** switches between black and a softer dark background. Pure black also covers the navigation bars, cards, menus, dialogs and reader controls when Dark is active. It preserves your chosen page colors. To make the page black too, select **Black** in the reading themes.

- **App language** starts in English. Choose Filipino, Español, Français, 简体中文, Português, Deutsch, 日本語 or Bahasa Indonesia to change navigation, settings and common reading controls. Some help, error messages and other text remain in English. Book contents and personal notes stay as written.
- **Screen transitions** controls opening screens and books. **Slide right** is the default. The new screen enters from the left and slides back to the left on Back. **Slide left** reverses both directions. Tabs move according to their order. You can also select **Fade**, **Zoom** or **None**. Choose **Quick**, **Balanced** or **Relaxed** for the speed.
- **Settings → Reader → Navigation → Chapter navigation → Page and chapter turns** offers **Fade**, **Slide with turn**, **Page turn**, **Zoom in** and **None**. Page turn pivots the incoming page from the left or right edge. Slide follows the direction of the turn. Continuous reading keeps its normal vertical scrolling.
- **Loading animation** in Appearance controls animated placeholders in **Main menu**, **Reader**, **Both** or **Neither**. Choose this separately from transitions. Ready content opens immediately. Older **Lazy loading** choices use Fade. System reduced motion takes priority.
- **Navigation layout → Auto** uses a side drawer in windows at least 700 logical pixels wide and a bottom bar on smaller screens.
- **Date format** and **Time format** show samples for Library, History, import and backup timestamps. **System** follows your device.

## Reading display

Tap **Aa** to adjust the open book. Set defaults in **Settings → Reader → Reading style → Reading display**.

| Control | What it changes |
| --- | --- |
| **Text size** | Adjust from 60% to 200% in 5% steps. |
| **Typography → Book font** | Use the EPUB body font when available, a system font or an offline font. |
| **Typography → Line spacing** | Follow supported EPUB line heights or choose **Custom**. Unstyled paragraphs use compact spacing. |
| **Layout → Paragraphs** | Set spacing adjustment to zero for the book’s spacing. Negative values tighten gaps and positive values add space. Explicit line breaks and blank lines stay intact. |
| **Layout → Chapter headings** | Choose **Book default**, **Customize** or **None**. |

### Fine-tune chapter dividers and fonts

Choose a solid, double, wavy, diamond, circle-ended or dashed rule. Adjust the gaps above and below it. A length of **1 vw** equals 1% of the window width. Choose 1–100 vw and start at an edge or the center. A line extending from the center toward one edge stops at half the width.

**Alegreya Sans**, **Lora**, **Neuton**, **Lato**, [Literata](https://www.type-together.com/literata-font) and [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/) work offline. Try Literata for long reading sessions or Atkinson Hyperlegible for more distinct letter shapes. See **Settings → About → Reader font licenses**.

### Brightness and colors

- **Follow device brightness** — Tap the sun marked **A**. A manual level ranges from 1% to 100%. Below 10%, Sirum also dims the page. Leaving the book or switching apps restores device control. **Settings → Reader → Reading style → Brightness** changes the same preference on this device.
- **Choose a theme** — Tap a swatch to change page and text colors together. Swipe the row sideways to browse 15 themes, including Blush, Lavender, Forest and Plum. The dots beside **Theme** show which group is visible. Opening the editor brings your selected theme into view. Each **Aa** sample shows the ink and paper together. A checkmark and the theme name show your selection. The **…** button stays at the end of the row while you swipe. The previous default Sepia in Settings is now called **Parchment** and keeps its colors.
- **Mix your own colors** — Tap **…** beside the swatches. Choose **Page** or **Text** and paste a hex value or use the color field, hue and RGB sliders. The final two optional digits set opacity. For example, `#33669980` is blue at about 50% opacity. Tap **Apply colors** to save both colors or **Cancel** to discard changes.

### Reading controls and motion

The status bar follows the reading controls. Highlighting or opening Contents in fullscreen keeps it hidden. Swipe down from the top edge on Android to reveal it briefly.

- **Settings → Appearance → Layout → Show scrollbars** controls indicators in the main menu, reader, both or neither. Their colors follow the current theme or reading background.
- **Settings → Appearance → Motion** controls transition timing. Book lists, chapters, search and import history show placeholders while loading. Reduced motion keeps them still and skips the transition.
- **Settings → Library → Indicators → Reading progress** shows a badge, a bar, both or neither. Your place is saved in every mode.

## Chapter turns and images

In **Scrolled**, swipe sideways to preview the destination chapter. Release to turn. A backward swipe opens the end of the previous chapter.

Tap a cover or illustration to open it over the passage. Pinch or use the zoom buttons, then drag to inspect a detail. **Reset zoom** fits the image again. **Save image** copies the original to a folder you choose. Linked illustrations also offer **Open link**. Close the image to resume reading.

## Android notifications

On Android 13 and later, tap **Allow progress and update notifications** during the welcome tour or allow notifications when prompted during a task to see available updates, download progress, import counts, storage checks, sync and backup results. Android groups these alerts by task. In **Settings → About → Notifications**, open Android settings to manage them. Declining permission leaves in-app progress and results available. Keep Sirum running until a batch or download finishes.

## Updating on Android

**Keep the current app installed.** Choose **Update** over v1.8.2 or an earlier original installation, including one labeled **Sirum Library Transfer**. Uninstalling or using Android’s **Clear storage** can erase your books and reading data. Keep the separate v1.3.0 reader if you need data saved only there.

1. **Before updating**, we recommend a folder backup. In v1.6.0 and later, use **Settings → Backups → Export backup**. In v1.5.0, go to **Settings → Import and storage → Reading data backup → Export backup**. Choose a folder outside the app and check **Last backup**. Keep your original books and any custom artwork separately. [Google sync](#sync-with-google) is optional. Neither method includes book files or covers.
2. **Install over your current version.** Use **Settings → About → App updates** once the release is published. For a manual update to v1.8.3, choose **sirum-1.8.3.apk**. The same universal file works on all supported Android CPUs. If you previously installed an architecture-specific APK, use the universal file for the next update. If Android asks you to uninstall, cancel and check the package source. Open Sirum and check a recent book and bookmark. A normal update requires no reimport, restore or sign-in.
3. **Reclaim space when convenient.** Startup clears stale temporary files and obsolete update downloads. New imports read chapters on demand. Existing extracted chapters stay until you run **Settings → Import and storage → Storage usage → Reduce book storage**. See [Check storage](#check-storage) for the optional step to link your originals.
4. **After updating**, find exports under **Settings → Backups**. If you sync, update both devices before sharing the new PDF view, fonts or page transitions. Older versions may reject unfamiliar preferences. You can revisit **Settings → About → Last release notes** offline.

## Welcome tour

On first launch, you can opt into progress notifications on the Library step and device scanning on the Import step. Both are optional. Tap **Visit** to explore Library, Import, History and Settings. Use **Back** to revisit a stop or **Skip** to return to Library. You can use the main navigation during the tour.

- Open **Settings → Help** to read this guide offline, replay the tour or find answers to common questions.
- Tap a sheet’s handle to switch heights or drag it up and down. Drag down from compact height or tap outside to dismiss.
- Short option lists appear as grouped buttons. Longer lists open with the current choice checked.

[Back to the top](#sirum-reader-guide)
