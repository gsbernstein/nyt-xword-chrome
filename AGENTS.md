# AGENTS.md

Guidance for coding agents working on **xword+** (`nyt-xword-chrome`), a Manifest V3 Chrome extension for the New York Times Crossword web interface.

## Project Structure

- `manifest.json` — MV3 extension manifest (zero extra `permissions`; content scripts scoped to `https://*.nytimes.com/crosswords*`; `sounds/*` exposed via `web_accessible_resources`).
- `contentScript.js` — Double-tap `Shift` shortcut to toggle pencil mode without stealing grid focus, plus Web Audio API pen-click / pencil-scratch sound playback.
- `fullscreen.js` & `fullscreen.css` — Theater / tab-fill fullscreen toggle button, DOM marking/hiding, dynamic board & clue sizing, inline puzzle title extraction, and `localStorage` persistence (`xword-plus-fullscreen`).
- `sounds/` — Bundled CC0 audio clips (`pen-click.mp3`, `pencil-scratch.mp3`) from BigSoundBank.
- `icons/` — Runtime extension PNG icons (`16`, `32`, `48`, `128`).
- `store/` — Chrome Web Store promotional graphics, `1280×800` screenshots, and copy (`LISTING.md`). Excluded from the packaged `.zip`.
- `scripts/package.sh` — Validates `manifest.json` and builds a clean Chrome Web Store upload archive in `dist/`.
- `PRIVACY.md` & `ROADMAP.md` — Store privacy policy and feature roadmap.

## Testing Against Live NYT Crosswords

Use these free NYT archive puzzles that **do not require login** when testing or capturing screenshots in Playwright / Chromium:

- `https://www.nytimes.com/crosswords/game/daily/2014/08/23`
- `https://www.nytimes.com/crosswords/game/daily/2014/12/18`

### Playwright Testing Tips

- **Modals on first load**: Unauthenticated sessions typically show two sequential modals before the board is interactive — an initial `Play` modal followed by Will Shortz's `"Let's play"` welcome modal. Dismiss both before taking screenshots or clicking toolbar buttons.
- **Injecting the extension in headless Chromium**: You can either launch Chromium with `--load-extension` or inject `fullscreen.css`, `contentScript.js`, and `fullscreen.js` directly via `page.add_style_tag` / `page.add_script_tag`. Note that `chrome.runtime.getURL` is only defined when loaded as a real extension (sound playback falls back silently when absent).
- **Viewport sizing**: Use a large desktop viewport (e.g., `1920×1200`, which is an exact `1.5×` multiple of Chrome Web Store's `1280×800` screenshot size) to clearly demonstrate the difference between the default NYT layout and fullscreen mode. Also test short/narrow viewports (e.g., `1000×300`, `1000×200`) to verify the scroll fallback.
- **What to verify after DOM/layout changes**:
  - Syntax checks: `node --check contentScript.js && node --check fullscreen.js`.
  - No `MutationObserver` feedback loops with fullscreen both off and on.
  - Real NYT dialogs (Pause modal, Rebus input, Reveal/Check menus) remain visible and interactive in fullscreen.
  - Focus stays on the crossword grid after clicking injected controls or double-tapping `Shift`.
  - Fullscreen preference persists across reload and exits cleanly on `/crosswords` hub pages without clearing the saved preference.

## Conventions & Constraints

- **No build step / zero dependencies**: Keep extension code plain, self-contained vanilla JS wrapped in `'use strict'` IIFEs.
- **Minimal permissions & privacy**: Avoid adding Chrome `permissions` or external network requests unless strictly required. If any new storage or permission is introduced, update `PRIVACY.md` and `store/LISTING.md`.
- **Keyboard & focus hygiene**: Never steal focus from the crossword grid, and never bind `Escape` (NYT uses `Escape` for Rebus mode and modals).
- **DOM resilience**: NYT's CSS class hashes change over time — prefer attribute/substring selectors (`[class*="..."]`, `aria-label`, `role`) with structural fallbacks rather than exact hashed class names.
- **Chrome Web Store packaging & assets**:
  - Keep `manifest.json` `description` at or under **132 characters** and bump semver `version` before releasing.
  - Run `./scripts/package.sh` to validate the manifest and build `dist/xword-plus-v<version>.zip` (never commit `dist/`).
  - Store graphic specs: `icons/icon128.png` (`128×128` RGBA PNG with ~16px transparent margin), `store/promo-small-440x280.png` (`440×280` 24-bit RGB PNG, no alpha; `40×40` px grid divides `440×280` evenly into `11×7`), screenshots (`1280×800` 24-bit RGB PNG, no alpha).
- **Docs**: Keep `ROADMAP.md` and `README.md` updated when features land.
