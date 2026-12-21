# xword+

An unofficial Chrome extension that adds quality-of-life improvements to the New York Times Crossword web interface.

> *Not affiliated with or endorsed by The New York Times Company.*

## Features

- **Theater Fullscreen Mode**: Adds a fullscreen toggle button to the puzzle toolbar that hides page chrome, expands the grid and clue lists to fill the window without scrolling, displays the puzzle title inline, and remembers your preference across refreshes and puzzles.
- **Double-Tap `Shift` Pencil Toggle**: Quickly toggle pencil mode by double-tapping `Shift` without stealing focus from the crossword grid, complete with subtle pen-click and pencil-scratch sound effects.

## Local Development

1. Clone this repository.
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the repository directory.
4. Open any puzzle on `https://www.nytimes.com/crosswords`.

## Building a Chrome Web Store Package

Run the packaging script to generate a clean upload archive in `dist/`:

```bash
./scripts/package.sh
```

This creates `dist/xword-plus-v<version>.zip` containing only the runtime extension files (`manifest.json`, scripts, styles, `icons/`, and `sounds/`).

## Privacy

xword+ collects no user data and makes no external network requests. See [PRIVACY.md](PRIVACY.md) for details.

## Credits

- Pencil and pen toggle sound effects are trimmed from CC0 audio clips by [BigSoundBank](https://bigsoundbank.com/) (`clicks-pen-s0810` and `pencil-4-s3235`).
