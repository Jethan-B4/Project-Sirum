# Sirum

Sirum is an offline EPUB and TXT reader built with Expo 58.1.0 (SDK 58) and React Native.

## Highlights and notes

Long-press a word, then drag either selection handle to extend or shorten the passage. The highlight toolbar opens above or below the selection. Choose a color or underline and tap **Save**. For a precise endpoint, tap **Adjust range**, wait for the word picker, and tap the first or last word.

Tap **Tap to add a note** to open a separate editor with the selected excerpt. **Save** stores the note with the highlight. **Cancel** discards the note edit and returns to the selection. Tap a saved highlight to reopen it, or find it under **Contents → Annotations**.

## Library categories

**All** is the only built-in category. It always includes every book in the library. Open **Settings → Categories** to create a category, change its position with the arrows, or check its book count. Open a category and tap **Edit books** to add or remove titles. A book can belong to several categories. Deleting a category keeps its books in **All**.

Categories are stored on this device. To browse by file type, open **View, sort and filter** in the library.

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
