# Multiple design systems: architecture report, plan and status

[English](#) · [فارسی: راهنمای مستندات](README.fa.md) · [Project documentation index](README.md)


This document records the design-system refactor and its verification at the time it was performed. It is an engineering record, not a complete description of every later application change. The current repository also includes Supabase authentication, PostgreSQL-backed school records, Edge Functions, an Android project, and a separate native SwiftUI iOS app; those additions are documented in the root README.

## 1. Audit of the architecture as it was

- **Original UI baseline:** Vite + React 18 + TypeScript (strict), `motion` (LazyMotion) and `lucide-react`. At the time of this initial design-system audit, the inspected UI state was primarily local (`lib/store.ts` / `localStorage`) with a history router in `lib/router.tsx`. The current product has since added Supabase-backed services; the original observation must not be read as a statement that the current application has no backend.
- **Styles:** global CSS layered as `tokens.css → base.css → components.css → shell.css → screens.css`. Everything reads `--md-sys-*` colour tokens and `--shape-*` radii. Theme and accent are attributes on `<html>`, set before first paint by `index.html`.
- **Shell:** `components/shell.tsx` held the Material TopAppBar, NavigationBar (<600px) and NavigationRail/Drawer (≥600 / ≥1200), chosen with media queries.
- **Overlays:** `components/overlays.tsx` held BottomSheet (drag), Dialog, Menu and Snackbar, with M3 springs written directly in the file.

### High-risk points found

1. Screens use `--md-sys-*` and shape tokens directly, so a new language has to remap the **same tokens** rather than introduce new names.
2. Layout offsets (`--nav-bar-h`, `--rail-w`) are tied to the Material navigation.
3. Overlay motion and shape were hard-coded M3.
4. The touch ripple was global (`lib/ripple.ts`).
5. Expressive "cookie" shapes and wavy progress are Material-only signatures.
6. A few hard-coded px radii remain in `screens.css`.

## 2. Architecture that was implemented

```
src/ds/
  registry.ts        DesignSystem ids, family (windows/material/apple), device, labels
  detect.ts          capability-based detection (UA-CH platformVersion, maxTouchPoints, pointer/hover…)
  index.ts           useDesignSystem(), applyDsAttributes(), chooseDesignSystem() (in place, no reload), deviceChooser
  motion.ts          useMotionProfile(): per-language screen/sheet/dialog/menu/snack motion
  DeviceChooser.tsx  first-run + settings chooser (2 steps, previews, radios, keyboard, focus)
  MiniPreview.tsx    small self-contained mock UIs for each language
  DesignSystemPicker.tsx  settings control
  reveal.ts          Windows 10 Reveal highlight (one delegated rAF listener, mouse only)
  shells/windows.tsx WinNavigation (title bar + NavigationView pane), WinPageHeader (+ W11 breadcrumb)
  shells/apple.tsx   IosNavigation (floating glass tab bar / sidebar), IosNavBar (large title)
src/styles/ds/       windows.css (shared), windows-11.css, windows-10.css, iphone.css
src/styles/chooser.css
```

- **Single source of truth:** `prefs.designSystem` in the store becomes `<html data-ds="…" data-ds-family="…">`. The pre-paint script in `index.html` sets it before React loads, so there is no flash.
- **Tokens per language:** each layer overrides the same tokens (neutrals and surfaces, shape scale, type scale and font stack, state layers, `--nav-bar-h`/`--rail-w`) and adds its own `--win-*` / `--ios-*` / `--glass-*` tokens.
- **Dedicated components only where structure really differs:** navigation (Windows NavigationView, iOS tab bar and sidebar, Material bar and rail) and the page header. `TopAppBar` and `AppNavigation` dispatch on the family in one place.
- **Shared components with language-specific behaviour, handled centrally** rather than in screens:
  - `Shape` draws a circle outside Material;
  - `WavyProgress` falls back to the linear bar;
  - `ButtonGroup` keeps its icons as a segmented control;
  - `IconButton` remaps platform glyphs (overflow ⋮ becomes …, and iOS back becomes a chevron);
  - the ripple runs only on Android;
  - overlays read the motion profile;
  - the Windows sheet becomes a centred dialog with an X, and the iOS sheet is an inset card with a grabber and a close button.
- **Layout responsiveness is independent of the language.** Breakpoints are the same for all four (600 / 1200); each language decides what its navigation looks like at each size.

## 3. Status per language

**Windows 11**
- Mica-like static tint, used on the title bar and pane.
- Content sits on a raised layer with an 8px top-start corner.
- NavigationView with minimal (<600, overlay) / compact (48px) / expanded modes and a sliding accent pill.
- Breadcrumb on sub-pages and semibold 28px titles.
- Controls: 4px radius with elevation borders, 40×20 toggle switch, TextBox with an accent bottom line.
- Overlays: ContentDialog with a footer band; acrylic menus and toasts; accent FAB with a label.

**Windows 10**
- Black/white flat surfaces, gray solid pane, and acrylic only for the overlay pane and flyouts.
- Square geometry, with avatars, badges and switches kept round.
- Full-height accent bar on the selected item.
- SemiLight titles and Pivot-style tabs.
- 2px control borders and a light accent fill.
- Reveal hover highlight and a subtle press "tilt".

**Android:** unchanged M3 Expressive. It keeps the ripple, expressive shapes, wavy progress, the drag sheet and haptics.

**iPhone**
- Grouped backgrounds and Apple system tint colours, with higher-contrast variants in light mode.
- Large titles; the inline title fades in when the page scrolls.
- Glass back and action buttons.
- Floating glass capsule tab bar that minimises while scrolling; floating glass sidebar on wide screens.
- Inset grouped lists with hairline separators.
- Controls: capsule buttons, segmented controls, green 51×31 switch.
- Overlays: inset sheet; alert with capsule buttons; glass context menu with trailing icons; glass snackbar above the tab bar.
- The system font stack.

**Chooser and settings**
- First-run chooser: device first, then OS. Each option has a preview, and the suggestion comes from detection.
- The choice persists and comes back if storage is cleared.
- Settings › «سبک ظاهری» switches in place: no reload, same route, same scroll, same data. This was verified with Playwright.
- The settings page also has a button to reopen the chooser.

## 4. Verification done

- `tsc -b` and `vite build` pass after each stage.
- Playwright (headless Chromium) checks:
  - screenshots of all four languages at 393/412, 820, 1024 and 1280 widths, in light and dark;
  - no horizontal overflow;
  - no page errors;
  - the first-run flow;
  - switching from iPhone to Android to Windows 11 on /profile with a reload marker: no reload, path kept, scroll kept;
  - Esc closes the Windows overlay pane;
  - the choice persists after reload;
  - the chooser returns after clearing storage.
- Screenshots are in `docs/screenshots/ds/`.

## 5. Known limitations (honest)

- These are **web interpretations**, not native WinUI or iOS apps. There are no window caption buttons, because the browser owns the window. Mica and Acrylic are approximated: Mica is a static tint, and Acrylic is `backdrop-filter` where the browser supports it, with a solid fallback.
- Segoe UI Variable and SF fonts appear only where the OS has them. Elsewhere the stack falls back to Vazirmatn. No fonts were bundled or downloaded.
- Windows 11 icon-only controls use Fluent `Tooltip` (via `IconButton` and `WinTip`); other designs keep the native `title`.
- Windows 11 has right-click context menus (`useWinContextMenu` / `CtxLi`) with Fluent glyph icons and nested submenus; other designs have none.
- Windows version detection needs `navigator.userAgentData.getHighEntropyValues` (Chromium-based browsers). On Firefox the user picks the version.
- Some screen-level decorative details (hero cards, subject colours) are shared product identity across all four languages. They are restyled through tokens rather than redrawn per platform.
- Tested in Chromium only. Safari, Firefox and real devices were not tested here.
