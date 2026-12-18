# QA scripts (iPhone follow-up)

These are reference copies of the Playwright scripts used to verify the iPhone design system. Playwright is **not** a project dependency, so install it separately in a scratch folder.

To run them:
1. Serve the build with `npm run build && npm run preview`.
2. Run `node ios-qa.mjs`.

| Script | What it does |
|---|---|
| `ios-qa.mjs` | Runs 70 functional, accessibility and layout checks for `data-ds='iphone'` (follow-up 8 added minimise, icon-source, toggle, glass-slider and iOS-idiom checks). |
| `ios-all.mjs <scheme> <tag>` | Takes screenshots of all 13 routes at 393×852 and reports page errors and horizontal overflow. |
| `dock.mjs` | Follow-up 12 dock: expanded at top, compact after scrolling (all 5 tabs usable, labels kept), centred above the home indicator, route changes, nested scrollers, sheets, reduced motion. Expects `:4173`. |
| `lgl*.mjs` | liquidGL: init, failure fallbacks, Strict Mode (`lgl2.mjs` needs a dev server on `:5173` with `StrictMode` temporarily added to `main.tsx`), side-by-side screenshots. |
| `icon-verify.mjs` | Scans 72 views for any visible glyph and any control without visible text (text-only policy). |
| `icon-audit-md.mjs` | Regenerates `docs/iphone-icon-audit.md`. |
| `regress.mjs` | Pixel-compares Android, Windows 11 and Windows 10 between a baseline build (port 4180) and the current build (port 4173). |


`icon-audit.mjs` builds the icon inventory (`icon-audit.json`). `sfso-glyphs-live.json` is the names list of the live `glyphs/` tree of andrewtavis/sf-symbols-online, used as a reference index only. Nothing from that repo is bundled.
