# Using Sirum

## Updating on Android

When Sirum offers v1.3.1, tap the download button, then choose **Update** in Android’s installer. Open Sirum and continue reading. Your library, reading positions and bookmarks stay in your existing installation.

If you installed the separate v1.3.0 reader, v1.3.1 updates the original Sirum installation, including one labeled **Sirum Library Transfer**. Books or notes added only in the separate reader stay there. Keep that copy if it contains anything you still need.

## Welcome tour

On first launch, the tour shows the actual Library, Import, History and Settings pages. Tap **Visit** to move to the next page, use **Back** to revisit a stop, or **Skip** to return to Library. You can also use the main navigation while the tour is open. Replay it from **Settings → Help**.

## Importing and organizing books

Hold a book in Library or History to enter selection. In Library you can also rearrange books. Lift your finger to keep selecting, or keep holding the same book until the selection toolbar closes and the book lifts. Drag across entries to preview their new positions, then release to place the book. In category management and import review, use the grip. Hold near the list edge to scroll farther. Screen readers offer **Move earlier** and **Move later** actions.

A library drag temporarily rearranges the current sort. Opening a book in **Recent** returns it to the top. Under **Sort by field**, changing the sort field, direction or a book’s value for that field restores the field order. Changes to library membership also refresh the order. Grid, list and category views share the arrangement. Use **Clear manual placements** to restore the selected sort immediately. History sorts by **Newest first** or **Oldest first**. Tap a category tab or swipe across the Library title bar to move between categories. Library reopens in the last category you used. If you delete that category, Library opens in **All**. In **Settings → Categories**, drag a category to rearrange the tabs. **All** stays first. In import review, drag to set the processing order for the current batch.

Open **Settings → Library → Reading progress** to show the percentage badge, the progress bar, both, or neither in the library grid and list. Reading positions are saved in every mode.

Hold a library book to select it. Tap more books, or use the icons to select all visible books, invert the selection, or clear it. Hold a toolbar icon to see its action. Release to dismiss the hint. Clearing every check keeps selection open until you tap the upper-left X or use device Back. **Add to** keeps current category memberships. **Move to** replaces them. Removing books from the library offers Undo. Permanent removal lets you erase Sirum’s copies and, optionally, matching originals from a folder you choose.

Manual import and folder scans both let you review the selected files before tapping **Add to library**.

Import review and category management offer **Book View** for covers, titles and authors, and **File View** for filenames, locations, formats and sizes. The location is the one available to Sirum, which can be a provider URI or an app-managed copy. In a custom category, bulk removal defaults to removing the membership. In History, **Hide from history** keeps the reading position and annotations, and reading the book again brings it back. **Erase reading data** clears progress, bookmarks, highlights and notes while keeping the book.

In the library filter sheet, field and direction appear when you choose **Sort by field**. Tap a sheet handle to switch between compact and expanded heights, or drag it up or down. Drag down again from compact height or tap outside the sheet to dismiss it. Sort and filter changes apply immediately.

Settings and the reading style editor group two or three choices in a single pill. Longer lists open as dropdowns with a checked, highlighted choice. **Settings → Appearance** lets you adjust transition timing. **Settings → Help** includes the welcome tour, import troubleshooting and answers about reading, storage and updates. On every platform, **Settings → About → App updates** can check GitHub and reopen the last release notes offline. APK installation is available in the production Android app.

### Change a book cover

Select one book in Library, a category, or History. Tap **Edit book cover** (the image icon), then choose an image. **Save in Sirum** changes the artwork for that library entry. **Save in Sirum and export EPUB** also writes a new book with the cover embedded to a folder you choose. TXT books export as EPUB because plain text has no embedded cover. Continue reading the existing library entry to keep its bookmarks, notes, and position. An exported copy has a different file fingerprint if you import it later.

## Import history, storage and backups

These controls are available in development builds after v1.3.1.

While Import is idle, **Import history** shows the eight most recent files, with timestamps and outcomes from both import methods. Tap **Show more imports** for up to 20 older entries at a time. You can scan a folder or choose files while history loads. A failed or skipped file includes the recorded reason. In file review, the three icons beside **Import** select all files, invert the selection or clear it.

**Settings → Import and storage** lists library books by original file size and shows free device space. On supported native installations it also shows the installed app, its data and the cache portion of that data. File sizes use decimal units. For example, 1 MB is 1,000,000 bytes. Book files are part of user data. Extracted chapters and covers take additional space.

Open **Settings → Import and storage → Reading data backup** and tap **Export backup**. On the first Android export, the picker suggests your book scan folder when available. Tap **Use this folder** to keep backups with your books, or choose another destination. Sirum remembers the directory and shows its path under **Backup folder**. Use **Change backup folder** to choose another destination. Each folder keeps its own rotating pair of verified exports. You can select a folder that contains backups from an earlier version, including your old book scan folder.

On Android, choose **Daily** or **Weekly** for automatic backups, or **Off** for manual exports. Android controls background timing. Returning to Sirum checks a registered schedule for overdue backups even offline. On iOS, use manual export. If folder access expires, select the directory again.

The file contains reading positions, bookmarks, highlights and notes, categories, and reading and appearance preferences. Keep your original EPUB and TXT files separately. Anyone who can read the backup can read its notes. Each backup supports up to 33,554,432 bytes (about 33.6 MB) of reading data. On a new device, import the originals, then use **Choose backup folder** to select the folder containing the backup. Tap **Import backup**, select a detected file, review its details and tap **Restore backup**. **Browse other files** lets you open a renamed backup or a file in another directory. Identical book files match even when renamed. The restore merges annotations and categories and applies the saved positions and preferences. If some books are missing, import those files and restore again.

## Highlights and notes

Hold a word and slide the same finger to the other end of the passage. Lift to open the highlight toolbar. Drag either handle to select individual characters inside a word. The magnifier underlines the character under the moving handle and moves below your finger near the top of the screen. Drag a handle past the other to reverse direction. **Adjust range** also lets you tap the first and last words separately. Choose **Start** or **End**, then **One earlier** or **One later** to move that handle by exactly one character. Choose a color, toggle **Underline**, and tap **Save**. Scrolling hides the toolbar until the passage is visible and scrolling settles.

In the selection toolbar, tap **Highlight** or **Note** to fold or reveal each preview independently. **Edit note** opens the full note.

**Search** sends the selected passage to the Google app. If it is unavailable, your browser opens the same Google query. **More** scrolls within a compact menu. On Android, compatible installed apps can offer actions such as dictionary lookup, Reddit search, or sharing a passage to Gemini. **Read aloud** appears when the device reports an available voice. On iOS, **Dictionary** appears when the system has a definition for the selection. **More apps** opens the system share sheet.

Tap **Tap to add a note** to open the editor and start typing. The editor centers above the keyboard. On Android, it hides the selected excerpt when space is tight so you can still reach **Save** and **Cancel**. **Save** stores the note with the highlight. **Cancel** discards the note edit and returns to the selection. Swipe the color row for more swatches. The **U** takes the chosen color when underline is active. To delete a saved highlight, tap it and then tap the circled **×** at the start of the color row. Tap a saved highlight to reopen it, or find it under **Contents → Annotations**.

## Reading display

The status bar follows the reading controls. Highlighting and opening Contents from fullscreen keep the status bar hidden. Tap to hide the controls for uninterrupted reading. On Android, swipe down from the top edge to reveal the system bar temporarily.

Scroll indicators follow the app theme. On the reading page, the indicator follows the page background, including custom reading colors.

The **Aa** panel scrolls within a compact window. **Text size** changes in 5% steps from 60% to 200%, both here and in Reader settings. Loading placeholders appear in book lists, chapters, search results and import history. The device’s reduced-motion setting keeps the placeholders still.

In **Aa → Layout → Chapter headings**, choose **Book default**, **Customize** or **None**. The custom length runs from 1 to 100 vw. One vw is 1% of the current window width. Start at either edge, grow outward from the center, or draw from the center toward one edge. A line stops at the available edge, so a one-sided line starting at the center can fill at most half the width. Choose a solid, double, wavy, diamond, circle-ended or dashed rule and set the space above and below it.

Under **Aa → Layout → Paragraphs**, **Paragraph spacing adjustment** changes the gap between paragraphs in the current book. Zero uses the book’s spacing. Negative values tighten it, and positive values add space in units of the reading font. Explicit line breaks and blank lines keep their formatting. Set a default for all books in **Settings → Reader → Reading display**.

In **Aa**, tap the sun marked **A** to follow device brightness. Touch the slider to choose a manual level from 1% to 100%. Below 10%, Sirum also dims the page itself. Switching apps or leaving a book restores device control. **Settings → Reader → Brightness** changes the same device-local preference.

Tap a theme swatch to change the page and text colors together. The adjacent **…** opens the custom palette. Choose **Page** or **Text**, then type a hex color, tap the clipboard button to paste one, or tune it with the color field, hue slider or RGB sliders. The optional last two hex digits set opacity. For example, `#33669980` is a blue at about 50% opacity. **Apply colors** saves both colors. **Cancel** discards the edits. Set defaults for all books in **Settings → Reader → Reading display**.

**Aa → Typography → Book font** follows the EPUB’s body font when available. You can also choose Lato, Literata or Atkinson Hyperlegible alongside the system typefaces. All three fonts work offline. Literata was designed for sustained digital reading, and Atkinson Hyperlegible emphasizes letter differentiation for readers with low vision. Their licenses are in **Settings → About → Reader font licenses**. [Literata by TypeTogether](https://www.type-together.com/literata-font) · [Atkinson Hyperlegible by Braille Institute](https://www.brailleinstitute.org/freefont/)

**Typography → Line spacing** follows supported EPUB line heights by default. Unstyled paragraphs use compact spacing. Choose Custom to set your own line height. Reading progress reaches the end when the last chapter content comes into view. The space below it for **Next chapter** adds no reading distance.

Open **Settings → Appearance → Show scrollbars** to choose Main menu, Reader, Both or Neither. Settings opens at the main options each time.

## Reading flow

Tap the passage to show the toolbar, then open **Aa** and choose a flow.

- **Scrolled** lets you scroll vertically inside a chapter. Swipe sideways or tap **Next chapter** to continue.
- **Paged** fits a page to the reading area. Swipe sideways to turn one page, or enable **Turn with edge taps**. Turning past the final page opens the next chapter. In **Settings → Reader → Progress display**, choose chapter or whole-book page numbers and either **1/10** or **Page 1 of 10**. A tilde marks a whole-book total that includes estimates for chapters you have yet to open at this layout.
- **Continuous** lets you scroll up or down across chapter boundaries. The optional down-arrow button names the next chapter.
- **Auto** uses Paged at window widths of 700 logical pixels or more and Scrolled on smaller windows. Screen readers retain vertical scrolling.

Drag the progress slider to preview a passage. **Current chapter** moves within the open chapter. **Whole book** can preview another chapter. Paged previews turn by page, Scrolled and Continuous previews move vertically, and Auto follows the active flow. Release to save that position. Back returns to where the drag started.

To open **Contents**, drag inward from the upper-right edge at toolbar height, even when the controls are hidden. You can also open it from **More**. To resize it, hold the grip on the panel’s left edge for about half a second, then drag sideways. Sirum remembers the width for this book on this device.

In **Contents → Annotations**, tap **Highlight** or **Note** to expand or collapse that part of an entry. Tap the chapter title to jump even when both are folded. The three-dot menu beside the chapter offers note editing and highlight deletion. Under **Settings → Reader → Contents panel**, choose which parts start expanded each time you open the panel. Initially, highlighted text is visible and notes are folded.

Tap **Search in book** on the toolbar and enter a word or phrase. Matches appear in reading order. You can open a match while the placeholders below it indicate that the search is continuing.

## Chapter turns and images

In **Scrolled**, swipe horizontally between chapters to see the destination chapter name. Release to turn. The title and a loading indicator stay visible while the reader lays out the passage. A backward swipe opens at the end of the previous chapter.

Tap the reader toolbar’s **Return to Library** arrow to go straight to Library, including when you opened the book from History.

Your device’s **Back** button or gesture closes the open popup or panel first. From the passage, it retraces chapter turns and jumps made through Contents, search, links, bookmarks, annotations, or the progress slider. For example, if you follow a footnote and jump from there to another chapter, Back returns to the footnote, then to the passage where you left off. Once this session’s history is empty, Back leaves the reader.

Tap a cover or illustration to open it over the passage. Pinch or use the zoom buttons to enlarge it, then drag to inspect a detail. **Reset zoom** fits the whole image again. **Save image** copies the original file to a folder you choose. Linked illustrations also offer **Open link**. Close the popup to return to the same reading position.

## Library categories

**All** is the only built-in category. It always includes every book in the library. Open **Settings → Categories** to create a category, change its position with the arrows, or check its book count. Open a category and tap **Edit books** to add or remove titles. A book can belong to several categories. Deleting a category keeps its books in **All**.

Categories are stored on this device. To browse by file type, open **View, sort and filter** in the library.

Loading previews fill the available content area and crossfade into the loaded view. Appearance controls the timing, and the device’s reduced-motion preference skips the animation. Once the list is visible, changes such as editing category membership update it in place.
