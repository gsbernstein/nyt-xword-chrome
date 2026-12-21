# Roadmap

## Later

- **Pencil button focus**: Clicking the pencil button directly shouldn't steal focus from the grid (less important with a keyboard shortcut).
- **Dark mode**: Dark theme for the NYT Crossword page.
- **Improved stats**: Streak graph and average solve time by day of week over time, building on existing spreadsheet work and using the extension's authenticated session to avoid unreliable auth.
- **Configurable keyboard shortcuts**: Allow customizing the pencil mode shortcut (and future shortcuts).
- **Per-path zoom**: Remember a separate zoom level for NYT Crossword pages (via Chrome's `per-tab` zoom API) without affecting the rest of `nytimes.com`.

## Done

- **Keyboard shortcut to toggle pencil mode**: Double-tap `Shift` toggles pencil mode without stealing focus from the grid.
- **Sound effects for pencil mode toggle**: Subtle pen-click and pencil-scratch audio feedback when toggling pencil mode via the `Shift` shortcut.
- **Resize / Fullscreen**: Theater / tab-fill fullscreen toggle button in the puzzle toolbar to hide page chrome, expand the board and clues to fill the window without scrolling, and remember the last setting across refreshes and puzzles.
