# Sirum

Sirum is an offline EPUB and TXT reader built with Expo 58.1.0 (SDK 58) and React Native.

## Android installation and updates

Install the signed `sirum-1.0.0.apk` from [releases/android](./releases/android), or download the APK attached to a [published GitHub Release](https://github.com/Jethan-B4/Project-Sirum/releases). The installed Android app checks for newer stable versions on launch. You can also open **Settings → About → App updates**. Choose **Download** and approve the update in Android’s installer. Reading works offline.

The [Android release guide](./docs/android-releases.md) covers signing, committing the first APK, keeping binaries out of future app builds, and publishing updates.

## Changes in v1.1.0

Read the [v1.1.0 changelog](./docs/changelog-v1.1.0.md) for the changes since v1.0.1.

Hold a library book to select it. Tap more books, or use the icons to select all visible books, invert the selection, or clear it. Hold a toolbar icon to see its action. Release to dismiss the hint. Clearing every check keeps selection open until you tap the upper-left X or use device Back. **Add to** keeps current category memberships. **Move to** replaces them. Removing books from the library offers Undo. Permanent removal lets you erase Sirum’s copies and, optionally, matching originals from a folder you choose.

Manual import and folder scans both let you review the selected files before tapping **Add to library**. In the reader’s display options, **Layout → Customize header divider** unlocks Inset, Edge to edge, None, and separate spacing above and below the line. Book default follows the original heading. The Settings home screen shows the app logo and version. Its detail screens use the back arrow. Android update prompts show the release description from GitHub.

Import review and category management offer **Book View** for covers, titles and authors, and **File View** for filenames, locations, formats and sizes. The location is the one available to Sirum, which can be a provider URI or an app-managed copy. In a custom category, bulk removal defaults to removing the membership. In History, **Hide from history** keeps the reading position and annotations, and reading the book again brings it back. **Erase reading data** clears progress, bookmarks, highlights and notes while keeping the book.

Settings and the reading style editor use dropdowns for lists of four or more choices. **Settings → Appearance** lets you adjust transition timing. **Settings → Help** includes the welcome tour, import troubleshooting and answers about reading, storage and updates. On every platform, **Settings → About → App updates** can check GitHub and reopen the last release notes offline. APK installation is available in the production Android app.

JB Barcenas develops Sirum in the Project Sirum repository. Use GitHub Issues for questions, bug reports and suggestions. [Developer profile](https://github.com/Jethan-B4) · [Repository](https://github.com/Jethan-B4/Project-Sirum) · [Issues](https://github.com/Jethan-B4/Project-Sirum/issues)

For release preparation, follow the [build and packaging guide](./docs/building-and-packaging.md).

## Highlights and notes

Hold a word and slide the same finger to the other end of the passage. Lift to open the highlight toolbar. You can fine-tune either handle, choose a color, toggle **Underline**, and tap **Save**. Scrolling the passage dismisses the toolbar. **Adjust range** lets you tap the first and last words separately.

Tap **Tap to add a note** to open a separate editor with the selected excerpt. **Save** stores the note with the highlight. **Cancel** discards the note edit and returns to the selection. Tap a saved highlight to reopen it, or find it under **Contents → Annotations**.

## Chapter turns and images

Under **Aa → Layout → Paragraphs**, **Paragraph spacing adjustment** changes the gap between paragraphs in the current book. Zero uses the book’s spacing. Negative values tighten it, and positive values add space in units of the reading font. Explicit line breaks and blank lines keep their formatting. Set a default for all books in **Settings → Reader → Reading display**.

Reader brightness applies while the reader is in the foreground. Switching apps or leaving the reader restores device brightness. Opening or returning to a book measures the current device level and gradually adjusts to the saved reader level.

**Aa → Typography → Book font** follows the EPUB’s body font when available. You can also choose Lato, Literata or Atkinson Hyperlegible alongside the system typefaces. All three fonts work offline. Literata was designed for sustained digital reading, and Atkinson Hyperlegible emphasizes letter differentiation for readers with low vision. Their licenses are in **Settings → About → Reader font licenses**. [Literata by TypeTogether](https://www.type-together.com/literata-font) · [Atkinson Hyperlegible by Braille Institute](https://www.brailleinstitute.org/freefont/)

**Typography → Line spacing** follows supported EPUB line heights by default. Unstyled paragraphs use compact spacing. Choose Custom to set your own line height. Reading progress reaches the end when the last chapter content comes into view. The space below it for **Next chapter** adds no reading distance.

Open **Settings → Appearance → Show scrollbars** to choose Main menu, Reader, Both or Neither. Settings opens at the main options each time.

Swipe between chapters to see the destination chapter name. Release to turn. The title and a loading indicator stay visible while the reader lays out the passage. A backward swipe opens at the end of the previous chapter.

Tap the reader toolbar’s **Return to Library** arrow to go straight to Library, including when you opened the book from History.

Your device’s **Back** button or gesture closes the open popup or panel first. From the passage, it retraces chapter turns and jumps made through Contents, search, links, bookmarks, annotations, or the progress slider. For example, if you follow a footnote and jump from there to another chapter, Back returns to the footnote, then to the passage where you left off. Once this session’s history is empty, Back leaves the reader.

Tap a cover or illustration to open it over the passage. Pinch or use the zoom buttons to enlarge it, then drag to inspect a detail. **Reset zoom** fits the whole image again. **Save image** copies the original file to a folder you choose. Linked illustrations also offer **Open link**. Close the popup to return to the same reading position.

## Library categories

**All** is the only built-in category. It always includes every book in the library. Open **Settings → Categories** to create a category, change its position with the arrows, or check its book count. Open a category and tap **Edit books** to add or remove titles. A book can belong to several categories. Deleting a category keeps its books in **All**.

Categories are stored on this device. To browse by file type, open **View, sort and filter** in the library.

Loading previews fill the available content area and crossfade into the loaded view. Appearance controls the timing, and the device’s reduced-motion preference skips the animation. Once the list is visible, changes such as editing category membership update it in place.

## App artwork

Runtime images live in `assets/images/`. The launcher, web favicon, and light and dark splash screens are configured in `app.json`. Original artwork lives in [assets/design](./assets/design). Store graphics, the OAuth logo, and splash previews live in [assets/store](./assets/store).

To verify a release, install a new native build and check the launcher and splash in light and dark mode. Measure its size with `npm run check:package-size -- path/to/release.aab` (or an APK or IPA). The production limit is 100 MB.

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
