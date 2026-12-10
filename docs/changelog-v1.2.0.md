# Sirum v1.2.0

Changes since **v1.1.0** for Android. This release adds a custom reading palette, a 1% brightness setting for night reading, and independent controls for the library’s progress badge and bar.

## Reading colors and fonts

- **Choose a preset or mix your own colors.** Open **Aa** in a book or **Settings → Reader → Reading display** for your defaults. A checkmark identifies the active preset. Tap **…** to edit the page and text colors together, preview a passage, then choose **Apply colors** or **Cancel**.
- **Enter an exact color.** Type or paste a three-, four-, six- or eight-digit hex value. The optional alpha digits set opacity. For example, `#33669980` gives a blue at about 50% opacity. The preview shows how translucent text looks against the selected page color.
- **Adjust colors by touch.** Drag across the color square to change saturation and lightness, or switch to individual red, green and blue sliders. Hue and opacity have their own controls. Dragging past the square holds the nearest edge, and sliding back inside resumes selection with the same finger. The square adapts to the screen, with controls beside it in wide landscape and labels above the sliders for larger text.
- **Preview typefaces while choosing.** Reading and app font menus display each option in its own typeface. In a book, **Book font** previews the publication’s resolved font when available.

## Brightness for night reading

- **Manual brightness now runs from 1% to 100% in one-point steps.** Below 10%, Sirum also darkens the page and reader controls so you can keep reading on displays that have reached their hardware minimum. The custom palette and dropdowns follow the reader’s dimming level.
- **Follow device brightness with Auto.** Tap the sun marked **A** in **Aa**, or choose Auto under **Settings → Reader → Brightness**. Android takes back control immediately. Touch the slider to return to manual mode. Both controls share the same device preference, and existing manual levels carry forward.

## Library and settings

- **Choose how reading progress appears.** Under **Settings → Library → Reading progress**, choose **Badge and bar**, **Badge only**, **Bar only** or **Hide both**. The choice applies to the library grid and list. Reading positions are saved in every mode. On upgrade, the progress bar stays visible and the percentage follows your previous badge preference.
- **Dropdowns open over the current screen.** Longer menus open above or below the control according to the space available. The surrounding settings stay in place, the current choice is checked, and long lists scroll. Tap outside or use Android Back to dismiss.

## Release notes and reader guide

- **Read the full release notes in the app.** The Android update prompt and **Settings → About → App updates → Last release notes** now share the same Markdown layout, including headings, lists, emphasis, code, tables and tappable web links. The installed release includes its complete changelog for offline reading, even before the first successful update check.
- **Find detailed instructions in the reader guide.** The project overview covers downloads and support. The guide covers importing and organizing books, highlights, notes, display settings and chapter navigation. [Reader guide](./reader-guide.md)
