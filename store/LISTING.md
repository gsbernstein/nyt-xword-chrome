# Chrome Web Store Listing Copy

Copy-paste values for the Chrome Web Store Developer Dashboard.

## Store Listing Tab

- **Title:** `xword+` *(comes from `manifest.json`)*
- **Summary (132 chars max):** `Theater fullscreen mode and double-tap Shift pencil toggle (with sound effects) for the NYT Crossword.` *(comes from `manifest.json`)*
- **Category:** `Fun` (or `Lifestyle`)
- **Language:** `English`
- **Homepage URL:** `https://github.com/gsbernstein/nyt-xword-chrome`
- **Support URL:** `https://github.com/gsbernstein/nyt-xword-chrome/issues`

### Detailed Description

```text
xword+ adds focused quality-of-life upgrades to the New York Times Crossword web interface—without cluttering the page or getting in your way.

FEATURES
• Theater Fullscreen Mode — Click the new fullscreen button in the puzzle toolbar to hide page headers and sidebars, expand the grid and clue lists to fill your window with zero scrolling, and display the puzzle title neatly inline in the toolbar. Your fullscreen preference is remembered automatically across refreshes and puzzles.
• Double-Tap Shift Pencil Toggle — Quickly switch between pen and pencil mode by double-tapping Shift without stealing focus from the grid.
• Subtle Tactile Sound Effects — Hear a crisp pen click or graphite pencil scratch when toggling via the Shift shortcut.

PRIVATE & LIGHTWEIGHT
• Runs only on nytimes.com/crosswords pages.
• Zero tracking, zero analytics, and zero external network requests.
• Open source on GitHub.

Note: xword+ is an independent, unofficial extension and is not affiliated with or endorsed by The New York Times Company.
```

## Graphic Assets

- **Store icon (128×128 PNG):** `icons/icon128.png`
- **Small promo tile (440×280 PNG, no alpha):** `store/promo-small-440x280.png`
- **Screenshots (`1280×800` RGB PNG, no alpha):**
  1. `store/screenshot-2-before-after-1280x800.png` — Before vs. After comparison at `1920×1200` (great lead screenshot)
  2. `store/screenshot-1-fullscreen-1280x800.png` — Clean full-window view of Fullscreen mode active
  3. `store/screenshot-3-pencil-toggle-1280x800.png` — Quick Pencil Toggle (`Shift` × 2) showing pen vs. pencil entries and toolbar state

## Privacy Practices Tab

- **Single purpose description:**
  > Enhances the New York Times Crossword web interface with a theater fullscreen layout mode and a double-tap Shift keyboard shortcut (with sound feedback) to toggle pencil mode.

- **Host permission justification (`https://*.nytimes.com/crosswords*`):**
  > Required to inject the content scripts and stylesheet on New York Times Crossword pages only, enabling the toolbar fullscreen toggle/layout and the Shift double-tap pencil mode shortcut.

- **Are you using remote code?**
  > **No** — All JavaScript, CSS, icons, and audio files are bundled directly inside the extension package.

- **Data usage certification:**
  > Select **none** of the user data categories (no data is collected, transmitted, or sold). Check the three compliance certification boxes.

- **Privacy policy URL:**
  > `https://github.com/gsbernstein/nyt-xword-chrome/blob/master/PRIVACY.md` *(available once pushed to `master`)*
