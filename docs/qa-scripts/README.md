# QA scripts — iPhone web theme

[English](README.md) · [فارسی](README.fa.md)

These are retained Playwright scripts used to check the iPhone-inspired web design system. Playwright is not a runtime dependency of the application; install it separately in a disposable test workspace.

## Run

1. Build and serve the production app:
   ```bash
   npm run build
   npm run preview
   ```
2. From this directory, run the required script, for example:
   ```bash
   node ios-qa.mjs
   ```

## Script index

| Script | Coverage |
|---|---|
| `ios-qa.mjs` | Functional, accessibility, and layout checks for `data-ds='iphone'`. |
| `ios-all.mjs <scheme> <tag>` | Captures all 13 routes at 393×852 and reports page errors and horizontal overflow. |
| `dock.mjs` | Checks expanded/compact dock behaviour, all five tabs, nested scrollers, route changes, sheets, and reduced motion. Expects the preview server on port `4173`. |
| `lgl*.mjs` | Checks liquidGL initialization, failure fallbacks, Strict Mode behaviour, and screenshots. Some variants require the dev server on port `5173`. |
| `icon-verify.mjs` | Checks views for unexpected visible glyphs and controls without visible text. |
| `icon-audit-md.mjs` | Regenerates `docs/iphone-icon-audit.md`. |
| `regress.mjs` | Pixel-compares Android, Windows 11, and Windows 10 against a baseline build. |

`icon-audit.mjs` creates the icon inventory. `sfso-glyphs-live.json` is retained as a reference-name index only; it does not mean that artwork from the referenced repository is bundled.

## Limits

These scripts are historical test utilities, not a guarantee of current test coverage. Review each script's selectors, expected routes, ports, and prerequisites before running it. Browser automation does not replace testing in Safari, on physical iPhones, or with VoiceOver.
