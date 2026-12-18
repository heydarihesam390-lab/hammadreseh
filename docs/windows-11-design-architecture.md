# HamMadreseh — Windows 11 design architecture (Phase 0)

[English](#) · [فارسی: راهنمای مستندات](README.fa.md) · [Project documentation index](README.md)


Status: **proposal for approval.** Research and documentation only. No application code, CSS, dependencies, routing or other platform designs were changed in this phase.

Scope: the Windows 11 skin of the existing React 18 + TypeScript + Vite PWA. Android, iOS and Windows 10 are out of scope. The Windows 10 Home redesign is handled separately and must not be started from this document.

## Tags used in this document

| Tag | Meaning |
| --- | --- |
| **[MS]** | Behaviour or guidance documented by Microsoft. The source link is cited beside it. |
| **[REC]** | Our design recommendation. It is not a Microsoft requirement. |
| **[OBS]** | An observation from this repository, with the file cited. |
| **[UNV]** | Not verified in this session. Treat as an assumption to check in Phase 1. |

Important limit: this product is a browser-based PWA. It does not use WinUI 3 controls, and it cannot use the operating system's real Mica or Acrylic materials. Every Windows-style control or material in the implementation must be labelled as a browser approximation.

---

## Section map (brief sections A–I)

| Brief section | Where it is in this document |
| --- | --- |
| A. FluentFlix analysis | §A (new in this revision) |
| B. App shell | §1 (problems), §4.2 (title bar), §10.1 (current shell code) |
| C. Navigation | §4 |
| D. Menu and flyout | §5.1–5.7 |
| E. Dialog and other overlays | §5.1, §5.4, §5.7 and the dirty-guard note in §5.7 |
| F. Design tokens | §7.1 (tokens), §7.2 (type and Persian) |
| G. Component inventory | §6 |
| H. Page redesign | §8 |
| I. Execution and test plan | §9 (requirements), §11 (test matrix and acceptance), §12 (phases) |
| Decisions needed | §13 |
| Source re-read findings (cross-platform couplings, FluentFlix and Learn checks) | §17 |
| Lettered brief sections B–I, complete (verified) | §18 |
| Recommendations for the open decisions (with files, risks, verification) | §19 |
| Evidence ledger (source, browser, Microsoft, unverified) | §20 |

## A. FluentFlix reference analysis

### A.1 What was obtained and how

- Source: Google Drive file `fluentflix-project.zip` (ID `1BR6i2vgtpapnUYkcM6PnLdSaO6wogXrM`, 682,297 bytes, modified 2026-10-14T09:39:19Z). Download succeeded through the Drive connector to `/home/user/google_drive/fluentflix-project.zip`.
- Extracted with Python `zipfile` to `/home/user/reference/fluentflix/`. 145 files, including `src/`, `public/`, and `tools/`.
- **Not run.** No `npm install`, build, or browser session was run for FluentFlix. The findings below come from reading the source. Runtime claims are marked [UNV].
- **Licence: unclear for the package as a whole.** The ZIP has no LICENSE file, and `package.json` has no `license` field. The bundled font `public/fonts/Selawik-LICENSE.txt` is SIL OFL 1.1, Copyright Microsoft, with Reserved Font Name "Selawik". The icon file `src/data/icons.js` says it was generated from `@fluentui/svg-icons` (MIT). The generator it names (`.cache/icons/build-icons.mjs`) is not in the ZIP, so the provenance is not checkable here. The README says MIT for the icons; this was not re-verified upstream. [UNV]
- **Stack:** React 18.3, Zustand 4.5, Vite 5.4, `@vitejs/plugin-react`. JavaScript, not TypeScript. No UI kit dependency. Fit with هم‌مدرسه (React 18, TypeScript, Vite, Zustand) is good for patterns and poor for direct copying, because the code is JSX.

### A.2 Most useful patterns (for ideas, rewritten in TypeScript)

| # | Pattern | Files (FluentFlix) | Mechanism | Reusable or FluentFlix-specific | Change for هم‌مدرسه |
| --- | --- | --- | --- | --- | --- |
| P1 | Anchored geometry: flip, shift, clamp, transform-origin from the anchor | `components/overlays/useAnchoredPosition.js` | Measures the surface and anchor, flips above or below when there is no room, clamps to a margin, sets `transform-origin` to the anchor, and skips `setState` when the layout is unchanged | Reusable concept. Rewrite as a typed hook. Add collision for RTL start and end. | Use for `Win11Flyout` and the side panel. Keep the Android path untouched. |
| P2 | Base flyout: outside press, Esc returns focus, exit timing from a token | `overlays/Flyout.jsx`, `lib/util.js` (`onOutsidePress`) | Pointer-down outside starts the dismissal. A press that starts inside and ends outside does not dismiss. Esc returns focus to the anchor. | Reusable. Good detail: a drag that starts inside does not dismiss. | Port the rule. Check it against `Win11Flyout` in `overlays.tsx`. |
| P3 | Menu keyboard model | `overlays/Menu.jsx` | ↑/↓ wrap, Home/End, Enter activates, separators and group titles are skipped by focus, `menuitemcheckbox` for checkable items | Reusable. Missing: type-ahead and submenus. | Compare with `Win11Flyout`, which already has Home/End and type-ahead. Keep the stronger version. |
| P4 | Tooltip rules | `overlays/Tooltip.jsx` | Shows at once only on `:focus-visible`. Pointer hover waits 420 ms. A 120 ms grace period stops flicker. Clears the native `title`. | Reusable. Matches the Microsoft rule that keyboard focus shows the tip. | Use for icon-only nav items in compact mode. |
| P5 | Focus trap with restore | `lib/util.js` (`trapFocus`) | Tab wraps inside the node. Release restores focus to the element that had it before. | Reusable. | Use inside `Win11ContentDialog` and `Win11SidePanel`. Check that restore uses the opener. |
| P6 | Single animated navigation indicator | `layout/NavigationView.jsx` | One indicator element measured over the active item and moved with `transform`. Roving tabindex across pane and footer. | Reusable concept. | Use in the Windows 11 nav. Measure with `ResizeObserver` as they do. |
| P7 | Per-route scroll restore | `layout/AppShell.jsx`, `store/navigation.js` | Scroll position is saved on the history entry and restored on back. | Reusable. Fits the existing router. | Check `lib/router.tsx` first. It is history-backed. |
| P8 | Motion tokens with a reduced-motion override | `styles/motion.css`, `lib/util.js` | Duration and distance are variables. `prefers-reduced-motion` and an in-app setting set distance to 0 and shorten durations. Fades stay. | Reusable. This is the right approach. | Adopt for Windows 11 motion. Keep the fade. |
| P9 | Command bar with measured overflow | `ui/CommandBar.jsx` | Measures items and moves the ones that do not fit into a "…" menu. Labels are reused as overflow text. | Reusable concept. | Use for page commands in Windows 11. Matches the Command bar guidance. |
| P10 | Connected animation from card to detail | `features/details/ConnectedPoster.jsx` | Reads both rectangles with `getBoundingClientRect` and animates the element between them. | Reusable, but only for a list-to-detail transition. Keep it short. | Optional for Homework and Messages detail. Not in Phase 1. |
| P11 | Token naming by WinUI family | `styles/tokens.css` | `ControlFill`, `CardBackground`, `TextFill`, `ControlStroke`, `AccentFill` families, dark and light blocks, 4px spacing grid, radii 4/8/12, control heights 24/32/40 | Reusable naming scheme. Values must be re-derived for هم‌مدرسه. | Map to the Windows 11 token set in §7.1. Do not copy the values. |
| P12 | Focus visual | `styles/base.css` | 2px inner stroke plus 1px outer separator on `:focus-visible` only | Reusable. Matches the WinUI focus visual. | Use the same rule for every Windows 11 control. |

### A.3 Defects and risks found in the reference (do not copy)

Each item below was checked in the source. Line references are to the extracted tree.

| # | Finding | Evidence | Risk for هم‌مدرسه |
| --- | --- | --- | --- |
| D1 | **Hardcoded third-party API key in client code.** The key is in the bundle and sent as a query string. | `src/config.js:33`, `src/services/tmdb.js:49` | Do not copy. A key must not ship in a PWA bundle. هم‌مدرسه must keep secrets on the server side. |
| D2 | **Noise layer is dead code.** `--noise-image` is never defined, so the `.ff-noise::after` texture renders nothing. | `styles/materials.css:79`, grep finds one use and no definition | Do not copy the noise layer as a visual. If a texture is wanted, define it. |
| D3 | **README overstates minimise and the taskbar.** `.ff-taskbar` and `data-state='minimized'` exist only in CSS. `WindowFrame` hard-codes `data-state="maximized"` and no JSX renders a taskbar. | `layout/WindowFrame.jsx:27`, `layout/shell.css:34` and `:413`, grep finds no taskbar component | Do not claim the feature. It is not implemented. |
| D4 | **"Mica" is a blur, not Mica.** `.ff-mica-surface` applies `backdrop-filter` blur over a static wallpaper. Mica is an opaque base layer, and blur is an acrylic technique that WinUI reserves for transient surfaces. | `styles/materials.css` (`.ff-mica-surface`), MS Mica and Acrylic pages | Label it correctly. For هم‌مدرسه, use a solid base token and keep blur for transient surfaces only. |
| D5 | **Esc runs the primary action when there is no secondary or close button.** A single-button dialog therefore performs its action on Esc. | `overlays/Dialog.jsx`, Escape branch (`else if (onPrimary) onPrimary()`) | Conflicts with the rule that Esc cancels (MS ContentDialog remarks). Esc must never commit an action. |
| D6 | **Enter outside a button runs the primary action.** The check only excludes `BUTTON`, so Enter in a text field inside a dialog would commit. | `overlays/Dialog.jsx`, Enter branch | Hazard for any form inside a dialog. Exclude inputs, text areas and selects. |
| D7 | **Dialog closes on scrim press.** A pointer-down on the scrim dismisses the dialog. | `overlays/Dialog.jsx`, `onPointerDown` on `.ff-smoke` | Microsoft describes dialogs as modal and reserved for blocking decisions. A stray click should not discard one. Do not copy. |
| D8 | **Menus do not scroll on short windows.** `MenuFlyout` does not pass `maxHeight`, and `.ff-menu` has no overflow rule. | `overlays/Menu.jsx`, `overlays/overlays.css` | Source-verified: a grep of `src` finds no `maxHeight=` JSX caller. Runtime not run [UNV]. For هم‌مدرسه, cap the height and scroll inside the menu. The Windows 11 flyout already does this (`windows-11.css:205–212`). |
| D9 | **Accelerators are hidden in tooltips, not shown in menu rows.** The `shortcut` field appears only in a tooltip on each item. | `overlays/Menu.jsx` | Defensible under the tooltips guidance, but it removes a discovery aid in menus. Decide in Phase 1. |
| D10 | **Tab in a menu closes it without returning focus to the trigger.** Esc returns focus; Tab does not. | `overlays/Menu.jsx`, `onKeyDown` case `Tab` | Focus return should be consistent. Fix in the port. |
| D11 | **Breakpoints differ from Microsoft's NavigationView thresholds.** Overlay below 700px, collapse below 1024px, wide from 1280px. | `layout/AppShell.jsx` | Microsoft Auto thresholds are 640px and 1008px. Decide which to use, see §4.3. |
| D12 | **Accent default conflict.** The README says the accent family is `#0a84ff`. `tokens.css` sets `--accent-base: #0078d4`. | `styles/tokens.css`, README | Not a risk for copying. Shows the README was not checked against code. |
| D13 | **Icon count and claims.** The README says 120 glyphs. `src/data/icons.js` exports 122. | `src/data/icons.js` | Minor. Shows the README was not checked. |
| D14 | **Elastic curve labelled as WinUI.** `--e-elastic` is labelled "WinUI-style", but Fluent's standard curves are the three in §7.1. | `styles/tokens.css` | Do not use an elastic curve for Windows 11 motion. |

### A.4 What was not transferable

- The media domain (TMDB catalogue, playback simulation, rails, hero) has no counterpart in هم‌مدرسه. Only UI patterns are relevant.
- The simulated desktop (wallpaper behind a maximised window) is an illustration, not a platform feature. Do not reproduce it. A browser app runs inside a browser window.
- The identity (wallpapers, Netflix-style layout, names, copy) must not be reused.

### A.5 Result of this analysis

- The reference is a reasonable source of interaction patterns (P1–P9 above), and its geometry engine is worth porting.
- It is not a safe code source. D1 (secret in client code) and D5–D7 (dialog rules that conflict with Microsoft guidance) must be avoided. Several README claims (D3, D4, D12, D13) are not supported by the code.
- Next step for this document: §B to §I already cover the Windows 11 plan. The FluentFlix findings above change three decisions, which are listed in §13.

---

## 1. Executive summary of the current problems

The Windows 11 skin looks like Android for four structural reasons, not because of its radii or colours.

1. **Shared Material base styles leak into the Windows skin.** `src/styles/components.css` has 156 unscoped selectors (for example `.btn`, `.ripple`, `.list-item`). The Windows 11 stylesheet overrides them with 41 top-level selector lines (406 lines in total), written under `html[data-ds='windows-11']`, so Windows 11 inherits Material layout, spacing and state rules and then patches them. [OBS: `components.css`, `windows-11.css`]
2. **Screens are built from Material-named components.** The following are shared across every design system and are not Fluent patterns: `Shape` (the morphing shape clip), `WavyProgress`, `Ring`, `FilterChip`, `ButtonGroup`, `Tabs`, `Switch`, `LinearProgress`, `SubjectTile`, `CompleteCheck` and `Avatar`. `Shape` is used in `Home`, `Grades`, `Profile`, `HomeworkDetail` and `AnnouncementDetail`. [OBS: `src/components/ui.tsx`, screens grep]
3. **The chrome is only a shell swap.** `WinNavigation` and `WinPageHeader` replace the mobile navigation and top bar, but every screen still calls the mobile `TopAppBar` props API (`title`, `subtitle`, `back`, `actions`, `primary`, `variant`). There is no command bar with overflow, no separation of primary and secondary commands, and no page-level command model. [OBS: `src/components/shell.tsx`, `src/ds/shells/windows.tsx`]
4. **Overlays are shared and branched.** `overlays.tsx` (712 lines) holds four design systems. Windows 11 now dispatches to its own flyout, dialog and side panel. The bottom sheet used by every other design, including Windows 10, is `GenericSheet`, a bottom sheet on a desktop. [OBS: `overlays.tsx` dispatchers]

Additional problems found in the audit:

- **Breakpoints differ from Windows.** The shell uses 1200px and 600px. The NavigationView defaults are 1008px and 640/641px. [OBS: `windows.tsx` header comment; MS: navigationview]
- **Typography is a mobile scale.** Titles and body sizes come from the shared type tokens. Windows 11 guidance sets minimum sizes and weights (14px Semibold, 12px Regular) that the Windows skin does not enforce. [MS: typography]
- **Content-first density is missing for desktop.** Messages and Homework are stacked lists with a full-screen push to the detail. On a desktop window they should be list–detail panes. [REC]
- **No tests in the repository.** `package.json` has only `dev`, `build`, `preview` and `icons`. Verification scripts live partly in `docs/qa-scripts/` and partly in a sandbox folder outside the repository. [OBS: `package.json`, `docs/qa-scripts/`]
- **Persian text uses the same numerals and dates everywhere.** `faTime`, `fa()` and the `.num` class are shared, so desktop tables must follow one numeral rule per context. [OBS: screens; REC]

---

## 2. Official documentation and references consulted

### 2.1 Reviewed in this session

| Reference | Pages read | Used for |
| --- | --- | --- |
| NavigationView — https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview | chunks 0–2 of 11 | Display modes, adaptive thresholds, pane anatomy, footer items, header height, content margins, navigation events |
| Menu flyout and menu bar — https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/menus | chunks 0–1 of 2 | Item types, icon size, light dismiss, menu bar |
| Menus and context menus — https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/menus-and-context-menus | page 0 | Menu versus context menu rules, CommandBarFlyout recommendation |
| Dialogs and flyouts — https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/dialogs-and-flyouts/ | page 0 | Modal versus transient, when to use each |
| Command bar — https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/command-bar | page 0 of 4 | Anatomy, overflow, placement, RTL reversal |
| Tooltips — https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/tooltips | page 0 of 2 | When tooltips are appropriate, placement, accelerators |
| Tab view — https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/tab-view | page 0 of 7 | Static versus document tabs, tab keyboard model |
| Navigation design basics — https://learn.microsoft.com/en-us/windows/apps/design/basics/navigation-basics | page 0 of 3 | Flat versus hierarchical structure, breadcrumb rule |
| Title bar design — https://learn.microsoft.com/en-us/windows/apps/design/basics/titlebar-design | page 0 of 2 | Height, icon and title placement, caption controls, RTL placement |
| Mica material — https://learn.microsoft.com/en-us/windows/apps/design/style/mica | page 0 of 2 | Base layer, content layer, fallback conditions |
| Acrylic material — https://learn.microsoft.com/en-us/windows/apps/design/style/acrylic | page 0 of 2 | Background versus in-app acrylic, transient rules, legibility |
| Typography in Windows — https://learn.microsoft.com/en-us/windows/apps/design/signature-experiences/typography | page 0 of 3 | Weights, minimum sizes, sentence case, truncation |
| Keyboard interactions — https://learn.microsoft.com/en-us/windows/apps/develop/input/keyboard-interactions | chunks 0–2 of 7 | Tab stops, focus visuals, Enter/Space, Esc, Home/End, F6, accelerators, access keys |
| Command bar flyout — https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/command-bar-flyout | chunk 0 of 5 | Collapsed and expanded modes, primary and secondary commands, recommended for context menus with common commands |
| ContentDialog API remarks — https://learn.microsoft.com/en-us/windows/windows-app-sdk/api/winrt/microsoft.ui.xaml.controls.contentdialog?view=windows-app-sdk-1.4 | Search snippet, page not opened | Esc invokes the close button, which is the Cancel action. Close button is the safe non-destructive action. |

### 2.2 Found by search, page content read in the search result only

| Reference | Used for | Caveat |
| --- | --- | --- |
| InfoBar — https://learn.microsoft.com/en-us/windows/apps/design/controls/infobar | Inline app-state notices, severity, when not to use | Read as search snippet. The page was not opened directly. |
| Teaching tip — https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/dialogs-and-flyouts/teaching-tip | Short, non-critical tips, light dismiss | Read as search snippet. |
| Windows controls overview — https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/ | Confirms the status, dialog and flyout control families | Read as search snippet. |

### 2.3 Linked from the pages above but not read (open for Phase 1)

- Layout: screen sizes and breakpoints. Read as a search snippet only: `/windows/apps/design/layout/screen-sizes-and-breakpoints-for-responsive-design` (the guessed `/design/basics/...` path returns 404).
- Keyboard accessibility (`/windows/apps/design/accessibility/keyboard-accessibility`): chunks 0–1 read. Chunks 2–3 are not read.
- Layering and elevation (linked from Mica).
- Focus visuals and high-visibility focus visuals.
- ComboBox: chunks 0–2 read. AutoSuggestBox: chunks 0–1 read. ListView, GridView, TreeView, SplitButton and CommandBarFlyout pages not read.
- Focus visuals page: not located in this session. The search returned the keyboard-accessibility page instead. [UNV]
- Segoe UI Variable language and font section (for Persian, see §7).

### 2.4 Not performed

- **Real Windows apps were not run or inspected.** I did not open Settings, File Explorer, Notepad, Windows Terminal or the WinUI 3 Gallery in this session. Any statement about their behaviour here comes from the Microsoft documentation only.
- WPF was not studied. The brief asks to use WinUI 3 and Fluent 2 as the primary direction, and nothing in this document depends on WPF conventions.
- No Windows OS or native WinUI test was run. All verification in later phases will be browser-based and labelled as such.

---

## 3. Relevant WinUI 3 / Fluent 2 patterns and their documented behaviour

Each row lists what Microsoft documents, and cites the source. "Our decision" is the recommendation that follows from it.

| Pattern | Documented behaviour [MS] | Source | Our decision [REC] |
| --- | --- | --- | --- |
| **NavigationView** | Adaptive control. Display modes are Top, Left, LeftCompact, LeftMinimal and Auto. Auto shows Left at ≥1008px, LeftCompact at 641–1007px and LeftMinimal at ≤640px. | navigationview | Use Auto with the documented thresholds. Replace the 1200/600 breakpoints. |
| **NavigationView header** | Fixed 52px. Holds the page title. It is aligned with the menu button in left mode and is the scroll clipping point for content. | navigationview | Page header row of 52px in the Windows 11 shell. |
| **Content margins** | 12px in Minimal, 24px otherwise. | navigationview | Same values in the Windows 11 shell. |
| **Footer items** | `FooterMenuItems` sit at the end of the pane. Only navigation items belong there. Free content goes in `PaneFooter`. Settings can be shown or hidden. | navigationview | Profile (account and settings) is the footer item. No free content in the footer. |
| **Pane title and header** | `PaneTitle` sits beside the menu button. `PaneHeader` holds non-text content. | navigationview | Brand mark and "هم‌مدرسه" in the pane header. |
| **Headers and separators** | `NavigationViewItemHeader` labels a group, and `NavigationViewItemSeparator` groups items. | navigationview | Use only if the IA decision in §4.5 is approved. |
| **Command bar flyout** | Collapsed mode shows primary commands. A "see more" ellipsis shows secondary commands in expanded mode. Recommended for context menus with common commands, shown as a horizontal row. | command-bar-flyout | Use for the right-click row menu on Messages and Homework rows where there are three or more frequent actions. |
| **Command bar** | Has a content area (left), primary commands (right) and a "see more" ellipsis. Secondary commands go into an overflow menu. Primary commands move to secondary when space is limited. Layout reverses under RTL. | command-bar | Right-to-left reversal is correct for Persian. Primary commands are the page's main actions. |
| **Command bar placement** | Top of window, bottom, or inline in the content layout. | command-bar | Inline command bar under the page header. No bottom bar on desktop. |
| **MenuFlyout** | Single top-level menu. Items: MenuFlyoutItem (immediate action), MenuFlyoutSubItem (cascade), ToggleMenuFlyoutItem, RadioMenuFlyoutItem, MenuFlyoutSeparator. Opened by left-click. Light dismiss traps focus. Icons are 16×16px. Don't add cryptic icons. | menus | Use for button-triggered menus. Icons 16px, only for standard commands. |
| **Context menu** | Attached to one element through `ContextFlyout` and invoked by right-click or press-and-hold. Use when the host element's main job is not to show commands (text, images, list rows). | menus-and-context-menus | Right-click on conversation rows, homework rows and message bubbles. |
| **CommandBarFlyout** | Recommended for context menus that include common commands (cut, copy, delete). Can show primary commands as a horizontal row. | menus-and-context-menus | Use CommandBarFlyout where a row has several frequent actions. |
| **Menu bar** | Horizontal top-level menus (File, Edit, View, Help). | menus | Not used (see §4.6). |
| **Flyout** | Lightweight contextual popup. Dismissed by outside click, Esc or Back, window resize or orientation change. Does not block the app. | dialogs-and-flyouts | Detail popups, such as lesson detail from Schedule. |
| **Dialog (ContentDialog)** | Modal. Blocks the app until dismissed. Use for must-read information, permanent actions and blocking questions. Not for tips. | dialogs-and-flyouts | Destructive confirmations and blocking questions only. |
| **Esc in dialogs** | Esc invokes the dialog's close (Cancel) button [MS: ContentDialog API remarks, search snippet]. Esc only affects transient UI and does not navigate back [MS: keyboard-interactions]. | keyboard-interactions; ContentDialog API | Esc cancels a dialog or flyout. It never runs the primary action. It does not change the page or the route. |
| **Esc in ComboBox** | [UNV] ComboBox chunks 0–2 were read. None of them documents Escape. Assume Esc closes the popup, and confirm in Phase 1. Commit rules that were read: `SelectionChanged` fires on click or Enter, not on arrow keys. `TextSubmitted` fires on Enter or focus loss in editable mode, and not during arrow navigation. [MS: combo-box] | combo-box | Confirm Escape against the page or a browser test before use. |
| **InfoBar** | Inline, not floating. Persistent until closed unless `IsClosable` is false. Severity sets colour, icon and assistive announcement. Not for confirming an action, not for time-sensitive alerts. Flashing must be avoided. | infobar (search result) | App-state notices only (offline, sync failure). Never for "saved". |
| **TeachingTip** | Transient. Not for errors or critical status. Keep it short, since users read 3–5 words. Light dismiss is best for scrollable areas. | teaching-tip (search result) | Not in Phase 1. Any future tip must be short, optional and light-dismiss. |
| **Tooltip** | Shows on focus, press-and-hold or hover. Use only for controls without a visible text label, and never repeat visible text. Keyboard accelerators appear in tooltips by default. Not interactive. | tooltips | Tooltips for icon-only nav items in Compact mode and icon-only command buttons. |
| **TabView** | Document tabs (add, close, reorder) or static tabs. For static tabs with several items, use NavigationView instead. Arrow keys move focus, not selection. Space or Enter selects. Ctrl+Tab cycles. Ctrl+F4 closes a document tab. | tab-view | Reports and Points use a static tab strip (2–3 items). |
| **Title bar** | 32px standard height, 48px when a search box or person picture is present. Default background is Mica. Empty space is draggable. Right-click shows the system menu. Double-click toggles maximise. Caption buttons use specific glyphs (E921, E922, E923, E8BB). | titlebar-design | 32px title bar unless a search or person control is added (see §4.2). |
| **Mica** | Opaque base layer that picks up the desktop wallpaper. Content sits on a low-opacity content layer (`LayerFillColorDefaultBrush`). Falls back to a solid colour when transparency is off or Battery Saver is on [MS: mica]. [UNV] The low-end-hardware and inactive-window cases were not re-read in this session. | mica | Browser approximation only. A solid base token with an optional subtle gradient. No wallpaper sampling. |
| **Acrylic** | Background acrylic for transient UI (flyouts, context menus, light-dismiss popups). In-app acrylic for supporting UI that overlaps content. Vertical panes should be opaque, except when they overlay content in Compact or Minimal modes, where in-app acrylic is suggested. Do not stack multiple acrylic surfaces edge to edge. Do not put accent text on acrylic. | acrylic | Acrylic on menus, flyouts and the Minimal/Compact nav overlay only. Opaque dialogs and panels. |
| **Typography** | Segoe UI Variable is the system font. Weights used: Regular, Semibold. Titles are Semibold. Minimum 14px Semibold or 12px Regular. Sentence case. Ellipsis truncation in most cases. | typography | Vazirmatn in place of Segoe (see §7). Same weights and minimum sizes. |
| **Keyboard: tab stops** | Interactive controls are tab stops. Labels are not. Tab order follows visual order (top to bottom, left to right, adjusted for locale). | keyboard-interactions | Tab order follows the RTL visual order. |
| **Keyboard: focus visual** | A single focus visual for all input types. Drawn as a highlighted border around the element. | keyboard-interactions | One focus ring for all Windows 11 controls. Never remove it. |
| **Keyboard: Enter and Space** | Button-like controls: Enter and Space invoke. Pickers: Enter opens and commits. List items: Space selects. | keyboard-interactions | Follow exactly. |
| **Keyboard: Home and End** | In lists and grids, move focus to the first or last item. In ScrollView, scroll to top or bottom without changing focus. | keyboard-interactions | Lists and menus use Home and End to move focus. |
| **Keyboard: PageUp and PageDown** | In lists and grids, scroll by a page and move focus to the top or bottom of the visible region. | keyboard-interactions | Same for long lists (Messages, Homework). |
| **Keyboard: F6** | Cycles between major panes or sections. Shift+F6 cycles backwards. The keyboard-accessibility page says F6 region cycling must be implemented explicitly. The platform does not do it for you. [MS: keyboard-accessibility] | keyboard-interactions; keyboard-accessibility | F6 cycles nav pane, command bar, content and detail pane. Implement it in `Win11Shell`. |
| **Keyboard: accelerators** | Ctrl plus a letter or function key. Only the most common commands. Documented in menus and tooltips. | keyboard-interactions | Ctrl+1 to Ctrl+5 for destinations (see §5.3). Ctrl+F for search only if search exists. |
| **Keyboard: access keys** | Alt plus an alphanumeric key. Shown as key tips next to the control. Scoped to the current window. | keyboard-interactions | Not in Phase 1. Revisit in accessibility QA. |

---

## 4. Navigation behaviour specification

### 4.1 Pattern comparison and fit for HamMadreseh

HamMadreseh has five top-level destinations (`DESTINATIONS` in `src/components/nav-model.tsx`): خانه, برنامه, تکالیف, پیام‌ها, and حساب کاربری (footer). The Home destination is a hub that leads to grades, attendance, reports, points and announcements, plus the detail pages. The hierarchy is two levels deep: hub, then sub-page or detail. [OBS]

| Pattern | Documented guidance | Fit for HamMadreseh |
| --- | --- | --- |
| **Expanded pane (labels always visible)** | Recommended for large windows and for 5–10 equally important categories. [MS: navigationview] | **Primary mode for ≥1008px.** Five destinations fit easily. |
| **Compact pane (icon rail)** | Icon-only, opens over the content. Recommended only when icons clearly describe the categories. [MS: navigationview] | **Middle width (641–1007px).** The icons must be clear, so the icon set is a Phase 1 check. Tooltips are required. |
| **Minimal (menu button only)** | Only the menu button is shown. The pane opens as an overlay. Recommended to give content more space. [MS: navigationview] | **Narrow width (≤640px).** Also the state for a narrow desktop window. |
| **Top navigation** | Recommended for 5 or fewer equally important items when they fit in a row. [MS: navigationview] | Not used. Top navigation was rejected because the Home hub and footer account entry do not fit a top strip cleanly, and it would conflict with the title bar. [REC] |
| **Collapsed or temporarily hidden** | Achieved with Minimal mode. [MS: navigationview] | Use Minimal as the collapsed state. No separate hidden mode. |
| **Nested navigation (expandable groups)** | Headers and separators group items. [MS: navigationview] | Not for Phase 1 (see §4.5). |
| **Tabs as primary navigation** | Document tabs are for open-ended content. Static tabs with several items should use NavigationView. [MS: tab-view] | Not used for top-level navigation. Static tabs only inside Reports and Points. |
| **Breadcrumb** | Required beyond two levels. Avoids stranding the user. [MS: navigation-basics] | Required on detail pages (homework detail, thread, announcement detail) to show the hub. |

**Decision: NavigationView-style pane with Auto display modes (Expanded, Compact, Minimal), five destinations, Profile in the footer, and a breadcrumb on detail pages.** [REC, based on the documented patterns above]

### 4.2 Title bar

- Height: **32px** [MS: titlebar-design] unless a search box or person picture is added (48px). We have no search and no person picture, so **32px** is the recommendation. The current implementation uses 48px (`--win-tb-h`). This change needs approval. [REC]
- In a browser tab, the operating system owns the real window chrome. The in-page title bar is a web approximation. Window Controls Overlay, which would let the page use the title bar area in an installed PWA, was not researched in this session. [UNV]
- Back button: 16px from the start edge, full-bleed backplate, shows on detail pages only. [MS: titlebar-design]. In RTL the start edge is the right edge.
- Caption controls are not drawn by the app. Do not render fake minimise, maximise or close buttons. [REC]
- Title text: caption style, Semibold, truncated with an ellipsis. [MS: titlebar-design, typography]

### 4.3 Expanded, Compact and Minimal state table

Thresholds are the NavigationView defaults. [MS: navigationview]

| Window width | Mode | Pane | Destination labels | Content margin | Header row | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| ≥ 1008px | Expanded | Inline, width 288px (current `--win-pane-w`) | Visible | 24px | 52px | Pane state (open or icon-only) persists in `prefs.railExpanded` as today. Toggle button shows or hides labels. |
| 641–1007px | Compact | Inline icon rail, 48px | Hidden, tooltip on hover and focus | 24px | 52px | Menu button opens an overlay pane. The overlay pane is acrylic (see §6). |
| ≤ 640px | Minimal | Hidden | Visible only in the overlay | 12px | 52px | Menu button in the title bar. The overlay closes on Esc, outside click and after navigation. |

- **Hysteresis:** [REC] not needed for Phase 1. Thresholds switch cleanly. Revisit if flicker is seen during resizing.
- **Sidebar resizing:** not recommended. NavigationView does not expose a drag-resize pane in the documented modes. [REC, with MS: navigationview listing only mode and threshold properties]

### 4.4 Navigation item states

| State | Visual (REC) | Accessibility | Keyboard |
| --- | --- | --- | --- |
| Rest | Transparent background, icon and label in on-surface | Button, not selected | Tab stop (roving) |
| Hover | Subtle fill (layer hover) | — | — |
| Pressed | Stronger fill | — | — |
| Selected (current page) | Accent indicator bar at start edge (3px wide, 16px tall, current `--win-pill-*`) and accent-tinted icon. Label in Semibold. | `aria-current="page"` | — |
| Focused | Single focus ring, 2px, around the item | Visible focus | Tab reaches it |
| Disabled | Not used. No destination is disabled. | — | — |
| Badge | Count or dot, from `useBadges()`. Count may be read by screen readers. | Included in `aria-label` (existing `a11yLabel`) | — |
| Icon-only (Compact) | Tooltip with the destination label and accelerator (Ctrl+n) | `aria-label` present | Tooltip on focus |

Current implementation facts [OBS: `windows.tsx`]: the selection indicator uses `layoutId="win-pill"` (sliding pill) for Windows 11 and a static pill for Windows 10. Items are `button` elements with `aria-current`. In Minimal mode the items have `tabIndex={-1}` until the overlay opens.

### 4.5 Information architecture decisions (need approval)

- **Option A (recommended for Phase 1):** keep the five destinations. Grades, attendance, reports, points and announcements remain reached from Home. Breadcrumb returns to Home. [REC]
- **Option B:** add a header group "آموزشی" in Expanded mode for the five hub pages, using `NavigationViewItemHeader`. This changes the IA, so it needs approval. [REC, documented pattern: headers and separators]

No screen or capability is removed in either option.

### 4.6 Keyboard and focus behaviour for navigation

- Tab enters the pane at the selected item (roving tabindex). [REC, from MS keyboard "tab stops" and "arrow keys for inner navigation"]
- Up and Down arrows move between destinations in the pane. Home and End move to the first and last item. [REC, from MS keyboard "Home and End" for lists]
- Enter and Space invoke a destination. [MS: keyboard-interactions]
- F6 cycles: nav pane → command bar → content → detail pane (if present). Shift+F6 cycles backwards. [MS: keyboard-interactions]
- Ctrl+1 to Ctrl+5 jump to destinations in order. Accelerators are shown in tooltips. [REC, from MS accelerator guidance]
- Esc closes the Minimal overlay and returns focus to the menu button. Esc does not navigate back. [MS: keyboard-interactions, dialogs-and-flyouts]
- Alt+Left (browser back) and the title-bar back button go back one route. [REC]
- Focus after navigation: the page heading (`h1`) receives focus after a route change, not the nav item. [REC]

### 4.7 Persistence

- `prefs.railExpanded` (already persisted) stores the Expanded pane state. Keep it.
- Pane width, accent and motion preferences are not persisted. [REC]
- Persistence is per browser profile through `localStorage` `hm:prefs`. [OBS: `store.ts`]

### 4.8 RTL

- The pane sits at the inline-end edge. In Persian (RTL) that is the **right** side of the window, which matches the current implementation. [OBS: screenshot evidence in the Phase 0 session]
- Command bar primary commands are on the **left** in RTL, because the layout reverses. [MS: command-bar]
- Breadcrumb separator uses a left-pointing chevron in RTL. [REC]
- Title bar back button points to the right in RTL. The current code uses `ArrowRight` as back. [OBS: `windows.tsx`]
- Tab order follows the visual order from right to left. [MS: keyboard-interactions "logical order by locale"]
- Mixed Persian and Latin content, such as "Windows 11" or "PWA", must use `bdi` or `dir="auto"` where content is user-provided. [REC]

---

## 5. Menu, overlay and command behaviour specification

### 5.1 Pattern selection

| Pattern | Use it when | Do not use it when | Source |
| --- | --- | --- | --- |
| **Command bar (page commands)** | The commands act on the page or its selection. | The commands act only on one row. | [MS: command-bar] |
| **Menu flyout (button menu)** | A button's main job is to show more commands (for example "⋯" or an "Add" split). | The host is content (a row, a bubble). | [MS: menus-and-context-menus] |
| **Context menu (right-click)** | The host is content whose main job is something else (a row, a bubble, a message). | The host is a button. | [MS: menus-and-context-menus] |
| **Command bar flyout** | A context menu needs several frequent commands, shown as a row. | Commands are rare. | [MS: menus-and-context-menus] |
| **Menu bar** | The app has many global commands. | The app has few global commands, and the navigation pane and command bar already cover them. | [REC; MS: menus] |
| **Flyout** | Detail or a small secondary task, dismissible. | The content must be read before continuing. | [MS: dialogs-and-flyouts] |
| **ContentDialog** | Must-read information, permanent actions (delete), or blocking questions. | Tips, status or non-essential messages. | [MS: dialogs-and-flyouts] |
| **Side panel (form)** | A long form that should stay beside the page and not block the page. | Confirmation questions. | [REC; panel is not a documented WinUI control] |
| **InfoBar** | App-state notices that persist until resolved. | Confirmation of a user action. | [MS, search result: infobar] |
| **TeachingTip** | Optional, short, non-critical guidance. | Errors or required information. | [MS, search result: teaching-tip] |
| **Tooltip** | An icon-only control needs a label, or a control needs an accelerator hint. | The text is already visible. | [MS: tooltips] |
| **ComboBox popup** | Choose one value from a list of more than about five. | Two or three values (use a segmented control). | [REC; MS: keyboard-interactions for Esc] |

### 5.2 Menu item model

| Item type | Use | Icon | Checked or selected | Shortcut hint | Destructive styling |
| --- | --- | --- | --- | --- | --- |
| Action | Immediate command | Optional, 16px | — | Optional | No |
| Toggle | On or off setting | Optional | Check mark at start edge | Optional | No |
| Radio | One of a mutually exclusive set | Optional | Filled dot at start edge | — | No |
| Sub-menu | Cascade of more commands | Chevron at inline-end (left in RTL) | — | — | No |
| Destructive action | Delete, discard | Optional | — | Optional | Yes, text in the error colour, separated from safe actions by a separator |
| Separator | Groups | — | — | — | — |
| Header | Group label, if needed | — | — | — | — |

Sources: item types and 16px icon size [MS: menus]. Destructive grouping and separators are [REC].

### 5.3 Menu states

| State | Rule | Source |
| --- | --- | --- |
| Rest | Layer background, text in on-surface | [REC] |
| Hover | Subtle fill | [REC] |
| Keyboard-highlighted | The item that has keyboard focus is shown with the focus visual | [MS: keyboard-interactions, single focus visual] |
| Pressed | Stronger fill | [REC] |
| Disabled | Dimmed. Still focusable in the menu so screen readers can read it. | [REC] |
| Checked or selected | Check or dot at start edge, `aria-checked` or `aria-selected` | [MS: menus] |
| Destructive | Error-coloured text, separated by a separator | [REC] |

### 5.4 Keyboard contract for menus, flyouts and listboxes

| Key | Menu flyout | Context menu | ComboBox popup | Flyout | Dialog |
| --- | --- | --- | --- | --- | --- |
| Enter or Space | Invokes the focused item and closes the menu | Same | Commits the value and closes | Activates the focused control | Activates the focused button |
| Up and Down | Moves focus, wraps at the ends | Same | Moves focus | Moves focus within the flyout | Moves focus between controls |
| Right (LTR) or Left (RTL) | Opens a sub-menu, or moves focus into it | Same | — | — | — |
| Left (LTR) or Right (RTL) | Closes a sub-menu, returns to the parent | Same | — | — | — |
| Home and End | Focus first or last item | Same | First or last | — | — |
| Type-ahead (letter) | Focus the next item beginning with that letter | Same | Same | — | — |
| Esc | Closes, returns focus to the opener | Same | Closes, restores the original value | Closes, returns focus | Closes as Cancel, returns focus |
| Tab | Closes the menu and moves focus onward | Same | Moves focus onward | Traps focus until closed | Traps focus inside the dialog |
| Outside click | Closes | Closes | Closes | Closes | Does not close (modal). The scrim does not dismiss. [REC] |

Sources: Esc and its rules [MS: keyboard-interactions]. Light dismiss traps keyboard focus inside transient UI [MS: menus]. Home and End for lists [MS: keyboard-interactions]. Arrow wrap, type-ahead and Right/Left sub-menu keys are [REC] and match the current `Win11Flyout` implementation.

### 5.5 Placement and collision

| Rule | Value | Source |
| --- | --- | --- |
| Default placement | Below the opener, aligned to the start edge (RTL: right) | [REC] |
| Flip | Above the opener when there is no room below | [REC; current implementation] |
| Viewport clamp | Stay inside the window with an 8px margin | [REC; current implementation] |
| Scroll | Items scroll inside the flyout when they exceed the available height. Keyboard focus scrolls the item into view. | [REC] |
| Sub-menu | Opens to the inline-end side. Flips to the start side if there is no room. | [REC] |
| Tooltip placement | Above the pointer or focused control. Not constrained by the window by default, so the implementation must clamp it. | [MS: tooltips for the default; clamp is REC] |

### 5.6 Target size and spacing

| Element | Minimum | Source |
| --- | --- | --- |
| Menu item | 32px high | [REC] |
| Menu icon | 16×16px | [MS: menus] |
| Pointer hit target | 32×32px for command buttons | [REC] |
| Minimum WCAG target | 24×24 CSS px | [UNV: WCAG 2.2, SC 2.5.8, to confirm] |
| Gap between items | 0 (adjacent rows), 2px inside groups | [REC] |

### 5.7 Outside click, Escape and focus return

- **Outside click** closes any light-dismiss transient UI (menus, flyouts, the nav overlay, a side panel that is not dirty). Dialogs are modal and ignore outside click. [MS: dialogs-and-flyouts for transient vs modal; REC for panel]
- **Escape** closes the topmost transient layer. [MS: keyboard-interactions]
- **Focus return:** the opener receives focus when the layer closes. If the opener no longer exists, focus goes to the page heading. [REC]
- **Dirty guard:** a side panel with unsaved input asks before closing, through a nested ContentDialog with "ادامهٔ ویرایش" and "دورریختن تغییرات". [REC; implemented in Phase 0 slice]

### 5.8 Command bar contract

| Element | Rule | Source |
| --- | --- | --- |
| Primary commands | Shown as icon buttons with labels (labels only when there is space). Most used first. | [MS: command-bar] |
| Secondary commands | Overflow "⋯" menu. Items that move from primary to secondary keep their labels. | [MS: command-bar] |
| Dynamic overflow | Primary commands move into the overflow when space is limited. | [MS: command-bar, IsDynamicOverflowEnabled] |
| Toggle commands | Use a toggle button state (pressed), not a menu item, for filters that are always visible. | [REC] |
| Separators | Between command groups | [MS: AppBarSeparator] |
| Placement | Inline, under the page header, aligned to the content margin | [MS: command-bar placement, inline] |
| RTL | Layout reverses. Primary commands sit on the left, overflow on the far left. | [MS: command-bar] |
| Icon-only buttons | Need a tooltip with the accelerator | [MS: tooltips] |

### 5.9 Tooltips

- Show on focus and hover. Dismiss when focus or pointer leaves. [MS: tooltips]
- Only for controls without a visible label, or for accelerator hints. Never repeat visible text. [MS: tooltips]
- Not interactive. No controls inside tooltips. [MS: tooltips]
- Text is short. Include accelerator text if the command has one. [MS: tooltips]

---

## 6. Desktop component inventory and mapping

### 6.1 Components to reuse (business logic and data, no visual change)

| Module | Responsibility | Decision |
| --- | --- | --- |
| `src/data/mock.ts`, `src/data/subjects.ts` | Mock data and subjects | Reuse as-is. |
| `src/lib/selectors.ts` | Derived data for screens | Reuse. |
| `src/lib/store.ts` | Shared state and preferences (`hm:prefs`) | Reuse. |
| `src/lib/format.ts`, `src/lib/clock.ts` | Persian formatting, time | Reuse. |
| `src/lib/router.tsx` | Routing and history | Reuse. |
| `src/lib/overlay.ts` | Overlay stack for Back | Reuse. |
| `src/components/nav-model.tsx` | Destinations, badges, accessible labels | Reuse. |
| `src/ds/registry.ts`, `src/ds/index.ts` | Design-system registry and hooks | Reuse. |

### 6.2 Components to replace for Windows 11 (presentation only)

| Module | Current state | Decision |
| --- | --- | --- |
| `src/components/ui.tsx` | Material visual components: `Shape`, `WavyProgress`, `Ring`, `FilterChip`, `ButtonGroup`, `Tabs`, `Switch`, `LinearProgress`, `SubjectTile`, `CompleteCheck`, `Avatar`, `SectionHead`, `EmptyState`, `IconButton` | Create Windows 11 counterparts. Keep the Material versions for other platforms. |
| `src/components/shell.tsx` | Material `TopAppBar`, `NavigationBar`, `NavigationRail`, Windows dispatch | Windows 11 uses its own `WinPageHeader` and `CommandBar`. The props API is extended, not replaced, so screens still compile. |
| `src/ds/shells/windows.tsx` | Shared Windows shell | Split into `windows-10` and `windows-11` shells (see §10). |
| `src/components/overlays.tsx` | Four design systems in one file | Move Windows 11 overlays into `src/ds/win11/overlays/`. Keep `GenericMenu`, `GenericDialog` and `GenericSheet` for other platforms. |
| `src/styles/components.css` | 156 unscoped Material selectors | Do not change in Phase 1. Windows 11 overrides are added in a dedicated layer or scoped block (see §10). |
| `src/styles/screens.css` | 945 lines, scoping not audited | Audit in Phase 1 before any Windows 11 screen work. [UNV] |
| `src/ds/motion.ts`, `src/lib/motion.ts` | Shared motion tokens | Reuse for timing. Windows 11 motion values come from `windows-11.css`. |
| `src/components/LessonSheet.tsx` | Lesson detail as a bottom sheet | Windows 11 uses a Flyout (documented for detail popups). |

### 6.3 Windows 11 component inventory (to build)

| Component | Purpose | Based on | Phase |
| --- | --- | --- | --- |
| `Win11Shell` (NavigationView model) | Pane, title bar, header row, content margins | NavigationView, titlebar-design | 2 |
| `Win11PageHeader` | Page title, subtitle, breadcrumb, command bar slot | NavigationView header, command-bar | 2 |
| `Win11CommandBar` | Primary and secondary commands with overflow | command-bar | 2 |
| `Win11Button` (standard, accent, subtle) | Commands | Fluent 2 button states (REC) | 3 |
| `Win11ToggleSwitch` | On or off settings | Fluent 2 toggle (REC, role=switch) | 3 |
| `Win11CheckBox` | Homework completion in lists | Fluent 2 checkbox (REC) | 3 |
| `Win11ComboBox` | Select one value from a list | ComboBox, keyboard contract from MS | 3 |
| `Win11TextBox` | Message composer, reminders, forms | Fluent 2 text box (REC) | 3 |
| `Win11SegmentedControl` | Two or three exclusive options (filters, views) | REC; not a documented WinUI control | 3 |
| `Win11TabStrip` | Static tabs (Reports, Points) | TabView (static), keyboard model from MS | 3 |
| `Win11ListView` | Homework, announcements, messages list | ListView keyboard model from MS (Home/End, PageUp/PageDown) | 3 |
| `Win11DataGrid` | Grades, attendance, schedule timetable | GridView keyboard model from MS (not read; REC) | 3 |
| `Win11TreeView` | Not planned for Phase 1; Reports may need it. | TreeView (not read) | Deferred |
| `Win11MenuFlyout` | Button menus | menus (already exists: `Win11Flyout`) | Done |
| `Win11ContextMenu` | Right-click menus on rows and bubbles | menus-and-context-menus. Not built for Windows 11 yet; the Messages right-click menu exists only on iPhone. [OBS] | 4 |
| `Win11CommandBarFlyout` | Context menus with a command row | menus-and-context-menus | 4 |
| `Win11ContentDialog` | Must-read and destructive prompts | dialogs-and-flyouts (already exists) | Done |
| `Win11SidePanel` | Long forms with a dirty guard | REC (already exists) | Done |
| `Win11Flyout` (detail) | Lesson detail, item detail | dialogs-and-flyouts flyout | 4 |
| `Win11Tooltip` | Icon-only labels and accelerator hints | tooltips | 4 |
| `Win11InfoBar` | App-state notices (offline, sync failure) | InfoBar (search result) | 4 |
| `Win11ProgressBar`, `Win11ProgressRing` | Progress and attendance | Progress control (REC, not read) | 3 |
| `Win11Avatar` | Contacts | REC | 3 |

Not planned: a search box. No search capability exists in the app, and §7 forbids placeholder controls. If a search is added later, it goes into the title bar (48px title bar then applies). [REC; MS: titlebar-design]

---

## 7. Proposed design tokens and component architecture

### 7.1 Tokens (Windows 11 only, scoped under `html[data-ds='windows-11']`)

| Group | Token | Light (REC) | Dark (REC) | Basis |
| --- | --- | --- | --- | --- |
| Base layer | `--w11-mica-base` | Solid `#f3f3f3` (browser approximation of Mica) | Solid `#202020` | MS: Mica is the base; solid fallback colours [MS: mica] |
| Content layer | `--w11-layer` | `#ffffff` at 70% over base | `#2b2b2b` at 70% over base | MS: LayerFillColorDefaultBrush, low-opacity [MS: mica] |
| Card | `--w11-card` | `#ffffff` | `#2b2b2b` | REC |
| Acrylic (transient only) | `--w11-acrylic` | `rgb(252 252 252 / 0.85)` with `backdrop-filter: blur(30px) saturate(125%)` | `rgb(44 44 44 / 0.85)` with the same filter | Browser approximation [MS: acrylic for the rule, values REC] |
| Solid overlay | `--w11-overlay-solid` | `#ffffff` | `#2b2b2b` | Dialogs and panels are opaque [MS: acrylic, vertical panes] |
| Scrim | `--w11-scrim` | `rgb(0 0 0 / 0.3)` | `rgb(0 0 0 / 0.5)` | REC |
| Accent | `--w11-accent` | Keep the existing accent, but only for the selection indicator, primary buttons and focus ring | Same | MS: no accent text on acrylic [MS: acrylic] |
| Text | `--w11-text`, `--w11-text-2` | `#1b1b1b`, `#5f5f5f` | `#ffffff`, `#c8c8c8` | REC; contrast to be measured |
| Focus | `--w11-focus` | 2px ring, accent-coloured, with a 1px inner white or black ring | Same pattern | MS: single focus visual [MS: keyboard-interactions] |
| Radius | `--w11-r-control` 4px, `--w11-r-card` 8px, `--w11-r-overlay` 8px | — | — | REC. Fluent 2 uses 4px controls and 8px overlays [UNV]. Matches the existing tokens. |
| Elevation | `--w11-elev-1`, `--w11-elev-2`, `--w11-elev-3` | Subtle shadow, plus a 1px hairline | Stronger shadow | REC |
| Type | `--w11-font` | Vazirmatn variable (`@fontsource-variable/vazirmatn`) | — | §7.2 |
| Type ramp | Caption 12px/18px Regular; Body 14px/20px Regular; Body strong 14px/20px Semibold; Subtitle 16px/22px Semibold; Title 20px/28px Semibold; Display 28px/36px Semibold | — | — | Min values [MS: typography]; ramp sizes REC |
| Spacing | 4px base grid: 4, 8, 12, 16, 20, 24 | — | — | REC; content margins 24 (or 12 minimal) [MS: navigationview] |
| Motion | `--w11-dur-fast` 83ms, `--w11-dur-normal` 167ms, `--w11-dur-slow` 250ms | — | — | REC; ease-out `cubic-bezier(0,0,0,1)` already in use |
| Z-index | Scrim 50, sheet 60, dialog 70, menu 80, snackbar 90 | — | — | Existing tokens in `tokens.css` |

### 7.2 Typography and Persian

- **Font:** Vazirmatn is the only UI font for Windows 11. Segoe UI Variable is the Windows default, but it does not provide the Persian script, so Vazirmatn stands in. [MS: typography says the default is Segoe UI Variable and points to recommended fonts for other languages, which were not read] [UNV: Microsoft's recommended Persian font]
- **Weights:** Regular for body, Semibold for titles and emphasis. [MS: typography]
- **Minimum size:** 14px for Semibold text and 12px for Regular text. [MS: typography]
- **Casing:** not applicable to Persian. Keep sentence case for any Latin text. [MS: typography]
- **Truncation:** ellipsis for lists and titles, clipping only in rare cases. [MS: typography, titlebar-design]
- **Numerals:** one numeral system per context. Dates and times in tables use the same format. [REC]
- **Line height:** 1.5 for body. Persian needs more vertical room than Latin. Verify at 125% and 150% zoom. [REC]

### 7.3 Icons

- Icons are Lucide SVGs for now, as in the rest of the app. [OBS] Fluent icons (Segoe Fluent Icons) are not available on the web. [REC]
- The menu item icon is 16×16px. Command bar icons are 16px. The nav icon is 20px. [MS: menus for 16px] [REC for others]
- Icons must have a visible label or a tooltip. Icons never carry the background of another platform (no tile backgrounds, no morph shapes). [REC]
- Standard glyphs for caption buttons are not drawn (see §4.2).

### 7.4 Component architecture

```
src/ds/win11/                       (new, Windows 11 only)
  shell/
    Win11Shell.tsx                  NavigationView model: pane, title bar, header row
    Win11Nav.tsx                    destinations, roving tabindex, F6, Ctrl+1–5
    Win11PageHeader.tsx             title, subtitle, breadcrumb, command bar slot
    Win11CommandBar.tsx             primary and secondary commands, overflow
  controls/                         Button, ToggleSwitch, CheckBox, ComboBox, TextBox, SegmentedControl, TabStrip, ListView, DataGrid, ProgressBar, ProgressRing, Avatar
  overlays/                         MenuFlyout (moved), ContextMenu, CommandBarFlyout, ContentDialog (moved), SidePanel (moved), Flyout, Tooltip, InfoBar
  screens/                          one file per screen view, consuming the same view-model hooks as other platforms
  styles/                           win11.css (scoped), tokens.css (scoped)
```

Rules:

1. **Business logic stays shared.** Screen view-models (data selection, filters, derived lists) live in hooks that every platform calls. Presentation lives in per-platform view components. [REC]
2. **Selection happens in one place.** Screens ask `useDsView()` (or the equivalent) for the view that matches the active design system. Screens do not branch on `ds` inside their JSX. [REC]
3. **No `ds` checks in `lib/`, `data/`, `components/nav-model.tsx`** beyond what exists today. [REC]
4. **Props API is extended, not replaced.** `TopAppBarProps` keeps `title`, `subtitle`, `back`, `actions`, `primary`, `variant`, and gains `breadcrumb`, `commands` (primary and secondary arrays) and `contextual` for Windows 11. Other platforms ignore the new fields. [REC]

---

## 8. Page-by-page redesign plan

Route and file references are from `src/lib/router.tsx` and `src/screens/`. Line counts are from the audit. [OBS]

| Route | File (lines) | Shared components used today [OBS] | Desktop requirement [REC] | Layout (≥1008px) | Notes |
| --- | --- | --- | --- | --- | --- |
| `/` Home | `Home.tsx` (521) | `Shape`, `WavyProgress`, `Ring`, `SubjectTile`, `CompleteCheck`, `SectionHead`, `IconButton` | Dashboard: today's schedule, due homework, grades summary, attendance, announcements. Three columns on wide windows. | Grid of cards, 24px gap | Remove `Shape` and `WavyProgress` for Windows 11. Win10 Home is separate and must not change. |
| `/schedule` Schedule | `Schedule.tsx` (343) | `ButtonGroup`, `LinearProgress`, `SubjectTile`, `TopAppBar` | Weekly timetable as a grid: periods as rows, days as columns. Arrow-key cell navigation. | Full-width grid | Lesson detail uses a flyout (`LessonSheet` replaced on Windows 11). |
| `/homework` Homework | `Homework.tsx` (309) | `FilterChip`, `ButtonGroup`, `CompleteCheck`, `EmptyState`, `TopAppBar` | List with checkboxes, filters in a segmented control, sort in the command bar. List–detail: selection opens the detail on the right. | List (≈40%) and detail (≈60%) | Space selects, Enter opens (MS list rule). |
| `/homework/:id` Homework detail | `HomeworkDetail.tsx` (360) | `Shape`, `Ring`, `SubjectTile`, `IconButton`, `EmptyState` | Detail page with breadcrumb to Homework. Metadata in a key-value table. Completion toggle is a checkbox. | Single column, 720px max | Remove `Shape` and `Ring` (use a progress bar). |
| `/messages` Messages | `Messages.tsx` (146) | `FilterChip`, `Tabs`, `Avatar`, `EmptyState`, `TopAppBar` | Conversation list with search only if search exists (it does not, so none). Right-click context menu per conversation. | List (≈35%) and thread (≈65%) | Two-pane is the desktop form of the iMessage model. Do not copy iOS bubbles. |
| `/messages/:id` Thread | `Thread.tsx` (249) | `Avatar`, `SubjectTile`, `EmptyState`, `IconButton`, `TopAppBar` | Thread view. Composer is a standard multi-line text box with a send button. Right-click on a message opens a context menu. | Right pane in two-pane; full page below 1008px with breadcrumb | Enter sends, Shift+Enter inserts a new line [REC]. |
| `/profile` Profile | `Profile.tsx` (311) | `Switch`, `ButtonGroup`, `Shape`, list rows, toggles | Settings page: grouped sections (account, notifications, app). Toggle switches. Choice lists use radio items. | Single column, 720px max | Footer nav item. No iPhone-only controls. |
| `/grades` Grades | `Grades.tsx` (135) | `Shape`, `SubjectTile`, `TopAppBar` | Data table: subject, score, change, date. Sortable columns. | Full-width table | Remove `Shape`. |
| `/attendance` Attendance | `Attendance.tsx` (150) | `Ring`, `TopAppBar` | Table of dates and status, with a summary row. Ring replaced by a progress bar with text. | Summary row plus table | — |
| `/reports` Reports | `Reports.tsx` (562) | `FilterChip`, `Tabs`, `CompleteCheck`, `EmptyState`, `SubjectTile`, `TopAppBar` | Static tab strip (sections). Largest screen: split into subsections and keep all content. | Tabs, then tables | Split the file during redesign. No content removed. |
| `/points` Points | `Points.tsx` (165) | `FilterChip`, `Tabs`, `Avatar` | Tabs (overview and rank). Rank as a list with position numbers. | Tabs, list | Route `/points/rank` keeps working. |
| `/announcements` | `Announcements.tsx` (78) | `FilterChip`, `TopAppBar` | List with filter segmented control. Selection opens detail. | List–detail | — |
| `/announcements/:id` | `AnnouncementDetail.tsx` (86) | `Shape`, `EmptyState` | Article view with breadcrumb. | Single column, 720px max | Remove `Shape`. |

Cross-screen rules:

- Every page uses the Windows 11 header row (52px) with title, subtitle, breadcrumb (detail pages) and the command bar. [MS: navigationview header; REC]
- Empty states use a short message and one action, not an illustration. [REC]
- Loading uses a progress ring, not a shimmer. [REC]
- Data screens offer keyboard sorting on column headers. [REC]

---

## 9. Responsive, keyboard, accessibility and RTL requirements

### 9.1 Responsive

| Requirement | Value | Source |
| --- | --- | --- |
| Display mode thresholds | Expanded ≥1008px, Compact 641–1007px, Minimal ≤640px | [MS: navigationview] |
| Content margins | 24px (Expanded, Compact), 12px (Minimal) | [MS: navigationview] |
| Header row | 52px fixed | [MS: navigationview] |
| Two-pane threshold | ≥1008px | [REC; aligned with Expanded] |
| Minimum tested width | 640px for layout. 480px for robustness, no horizontal scroll on content. | [REC] |
| Long text | Titles truncate with an ellipsis. Body text wraps. No fixed heights on cards. | [MS: typography] |
| Zoom | Test at 100%, 125% and 150%. Layout must not clip or overlap. | [REC; MS: text scaling is mentioned in titlebar-design] |
| Resizing | Mode switches without a reload and keeps route, scroll and form state. | [OBS: existing behaviour in `windows.tsx`; REC to keep] |

### 9.2 Keyboard

- Every interactive control is a tab stop. Labels and decorative elements are not. [MS: keyboard-interactions]
- Tab order follows the visual RTL order. [MS: keyboard-interactions]
- One focus visual for every control. Never `outline: none` without a replacement. [MS: keyboard-interactions]
- Initial focus: dialogs focus the primary action; panels focus the first field; route changes focus the page heading. [MS: keyboard-interactions "initial focus", REC for the specific targets]
- Arrow keys inside lists, menus, tab strips, combo boxes and the nav pane. [MS: keyboard-interactions "inner navigations"]
- Home and End in lists and menus. PageUp and PageDown in long lists. [MS: keyboard-interactions]
- F6 cycles major regions. [MS: keyboard-interactions]
- Shortcuts: Ctrl+1 to Ctrl+5 for destinations. Accelerators appear in tooltips. [MS: accelerators; REC for the set]
- No keyboard traps except modal dialogs, which trap focus and release it on close. [MS: menus for light dismiss; dialogs modal]

### 9.3 Accessibility

- Landmarks: `header` for title bar, `nav` for pane, `main` for content, `aside` or `section` for detail. [REC; landmarks page not read]
- Headings: one `h1` per page. Sections use `h2`. [REC]
- Dialogs: `role="dialog"`, `aria-modal`, labelled by the title. Panels use the same role. [REC; implemented in Phase 0 slice]
- Menus: `role="menu"` with `menuitem`, `menuitemcheckbox`, `menuitemradio`. [REC; WAI-ARIA]
- Status: InfoBar uses a live region. Changes must close and reopen to be announced, per the documented behaviour. [search result: infobar]
- Colour: text contrast at least 4.5:1 for body, 3:1 for large text and UI components. [UNV: WCAG 2.2, to confirm] Accent text never sits on acrylic. [MS: acrylic]
- Forced colours: the layout must render in `forced-colors: active`. Use system colours, not decorative fills. [MS: mica and titlebar-design mention system colours for high contrast; REC for the test]
- Reduced motion: `prefers-reduced-motion` removes transform animations and keeps opacity transitions at 0ms. [REC; code already uses `useReducedMotion`]
- Reduced transparency: `prefers-reduced-transparency` turns acrylic into the solid overlay token. [REC; MS: acrylic fallback behaviour]

### 9.4 RTL

- `dir="rtl"` on the document. Mirrored layout for the pane, command bar, menus and sub-menus. [MS: command-bar for reversal]
- Icons that imply direction (back, chevron, breadcrumb separator) are mirrored. Icons that do not (check, close, search) are not. [REC]
- Numbers and dates: one numeral system per context. Latin text inside Persian uses `bdi`. [REC]
- Menus open toward the inline-end side. In RTL that is left. Sub-menus open left. [REC]

---

## 10. Platform-isolation strategy

### 10.1 Current state [OBS]

- `family` (`windows`, `material`, `apple`) groups Windows 11 and Windows 10 under one shell (`src/ds/shells/windows.tsx`). The two desktop designs share the structure, and differ through `ds === 'windows-11'` checks and CSS. [OBS]
- Windows 11 and Windows 10 share `windows.css` (419 lines, shared). Windows 11 CSS is scoped to `html[data-ds='windows-11']`. Windows 10 CSS is scoped to `html[data-ds='windows-10']`. [OBS]
- Unscoped Material base rules in `components.css` (156 selectors) and possibly `screens.css` apply to all platforms, including Windows. [OBS, `screens.css` unaudited] [UNV]
- Windows 10 uses `GenericSheet`, a bottom sheet, for dialogs. This is a pre-existing Windows 10 issue, out of scope in this slice, and recorded for a future Windows 10 review. [OBS]

### 10.2 Proposed architecture

1. **Separate Windows 10 and Windows 11 shells.** Keep `family` as a grouping for the registry only. Create `src/ds/win11/shell/` and keep Windows 10 in `src/ds/shells/windows.tsx`. Shared Windows code is limited to data hooks and the `WinNavigation` destination list. [REC]
2. **Separate presentation by design system.** Screens call a view resolver. Windows 11 views live in `src/ds/win11/screens/`. Other platforms keep their existing JSX until they are migrated. [REC]
3. **CSS isolation.** Every Windows 11 rule is under `html[data-ds='windows-11']`. Tokens are defined only under that selector. [OBS: already true for `windows-11.css`] [REC: enforce with a lint check]
4. **Base reset.** Windows 11 overrides the Material base rules inside its own scope. Full isolation of the Material base (moving `components.css` into a layer or a scoped block) is a Phase 1 task, and it requires snapshot proof that Android and iPhone do not change. [REC]
5. **No `ds` checks in shared data or business logic.** Allowed `ds` branches are in `src/ds/`, in the shells and in the overlay dispatchers. [REC]
6. **Motion and timing.** Shared motion tokens remain. Windows 11 timing comes only from its scoped tokens. [REC]

### 10.3 Regression guard

- Before any Phase 1 change, capture computed-style snapshots for Android, iPhone, Windows 10 and Windows 11 across all 13 routes and the light and dark themes. The existing `snap.mjs` (in the sandbox QA folder) is the starting point. [OBS: snapshot tooling exists in the QA folder, not in the repository]
- Every later phase runs the same snapshot. Android, iPhone and Windows 10 must produce identical output except where a phase explicitly approves a change. [REC]
- Pixel diff for the four designs at 1280×800 and 900×700 on the home and messages routes. [REC]

---

## 11. Testing and acceptance criteria

### 11.1 Test matrix

| Dimension | Values |
| --- | --- |
| Design system | Windows 11 (changed), Windows 10, Android, iPhone (regression) |
| Routes | 13 routes listed in §8, plus the homework and thread detail routes |
| Width | 1280, 1008, 900, 641, 640, 480 |
| Zoom | 100%, 125%, 150% |
| Theme | Light, dark, forced colours |
| Input | Mouse, keyboard only, screen reader smoke test (NVDA or Narrator, if available) |
| Motion | Default, reduced motion |
| Transparency | Default, reduced transparency |

Automated tests should be added to the repository (for example `tests/win11/*.spec.ts` with Playwright). The existing QA scripts in `docs/qa-scripts/` are a starting point, but they are not run by any command in `package.json`. [OBS]

### 11.2 Acceptance criteria

**Shell and navigation**

1. At 1008px and wider, the pane shows labels. At 641–1007px, it shows icons with tooltips. At 640px and below, only the menu button is visible until the overlay opens. [MS: thresholds]
2. The page header is 52px. Content margins are 24px, or 12px in Minimal. [MS]
3. Current destination has `aria-current="page"`. Selection indicator is visible in light and dark.
4. F6 cycles regions. Ctrl+1 to Ctrl+5 navigate to destinations. [REC]
5. Route changes keep scroll position per route and move focus to the page heading. [REC]

**Menus and overlays**

6. A button menu opens on click and Enter or Space. Esc closes it and restores focus to the button. [MS]
7. A context menu opens on right-click and on long-press. Esc restores focus to the element. [MS]
8. Arrow keys move focus and wrap. Home and End move to the first and last items. Type-ahead moves focus. [MS and REC]
9. A flyout or menu flips above the opener when there is no room below, and never leaves the viewport. [REC]
10. A dialog traps focus, cancels on Esc, does not close on scrim click, and restores focus to the opener. [MS]
11. A side panel with unsaved input asks before closing. [REC]
12. Overlays use the documented layer order: scrim 50, sheet 60, dialog 70, menu 80, snackbar 90. [OBS: `tokens.css`]

**Controls and content**

13. Every control has a visible focus ring. [MS]
14. Every icon-only control has a tooltip or an accessible label. [MS: tooltips]
15. Text meets the minimum sizes (14px Semibold, 12px Regular). [MS: typography]
16. The command bar moves overflow commands into the "⋯" menu when space is limited, and keeps labels for the moved items. [MS: command-bar]
17. No Windows 11 screen uses `Shape` morphs, `WavyProgress` or Material chips. [REC]

**RTL and Persian**

18. The pane is on the right, the command bar's primary commands are on the left, and menus open to the left. [MS: command-bar RTL; REC for pane and menu]
19. No text is clipped at 125% or 150% zoom. [REC]

**Platform isolation**

20. Android, iPhone and Windows 10 produce identical computed-style snapshots before and after each phase, except where a phase approves a change. [REC]
21. No Windows 11 rule is outside `html[data-ds='windows-11']`. [REC; checked by script]
22. No `ds` branch is added to `lib/`, `data/` or business logic. [REC]

**Honesty of claims**

23. Materials and controls are described as browser approximations in code comments and in the final report. [REC]
24. The final report states what was tested in a browser and what was not tested on Windows. [REC]

---

## 12. Phased implementation plan

Phase 0 (this document) is complete when the document is approved. No implementation starts before approval.

| Phase | Goal | Work | Depends on | Priority | Exit criteria |
| --- | --- | --- | --- | --- | --- |
| **1. Foundations** | Make the change safe | Capture the four-design snapshot baseline and pixel baseline. Audit `screens.css` for scoping. Move QA scripts into a repository test folder with a run command. Add `npm run test:win11`. | Approval | P0 | Baseline saved. Test command runs. No visual change. |
| **2. Shell** | Correct navigation and header | Breakpoints 1008/641. Title bar 32px (if approved). 52px header row. `Win11Shell`, `Win11Nav` with roving tabindex, F6 and Ctrl+1–5, `Win11PageHeader` with breadcrumb, `Win11CommandBar` with overflow. | 1 | P0 | §11 criteria 1–5, 16, 18. Android, iPhone, Windows 10 unchanged. |
| **3. Controls** | Desktop controls | Button, ToggleSwitch, CheckBox, ComboBox, TextBox, SegmentedControl, TabStrip, ListView, DataGrid, ProgressBar and ProgressRing, Avatar. Each with keyboard tests. | 2 | P1 | §11 criteria 13–15. Control tests pass. |
| **4. Overlays** | Complete the overlay system | Context menu, CommandBarFlyout, Flyout (detail), Tooltip, InfoBar. Move Win11 overlays into `src/ds/win11/overlays/`. Keep the existing `Win11Flyout`, `Win11ContentDialog` and `Win11SidePanel`. | 2, 3 | P1 | §11 criteria 6–12. |
| **5. Screens** | Redesign every screen | Order: Homework and detail (list–detail pattern proof), Messages and Thread (two-pane), Schedule (grid), Grades and Attendance (tables), Home (dashboard), Profile (settings), Reports and Points (tabs), Announcements and detail. Split `Reports.tsx` (562 lines) during its redesign. | 2, 3, 4 | P1 | Each screen passes §11 at 1280 and 900. No content or route removed. |
| **6. Accessibility and responsive QA** | Verify | Keyboard-only pass, screen reader smoke test, forced colours, reduced motion, zoom 125 and 150, widths 640 to 1280. | 5 | P0 | §11 criteria 19–24 pass or have documented exceptions. |
| **7. Final cross-platform review** | Prove isolation | Snapshot diff for all four designs. Scope lint for Windows 11 rules. Diff review for `ds` branches. Rebuild the ZIP. Final report. | 6 | P0 | Snapshot diff shows only the approved Windows 11 changes. |

Dependencies: Phase 2 depends on Phase 1, because the snapshot baseline must exist before shell changes. Phase 5 depends on 2, 3 and 4, because screens consume controls and overlays. Windows 10 Home is a separate track and must not be merged into these phases.

Suggested first slice after approval: Phases 1 and 2 together, since they change the most visible structure and are cheapest to verify with the baseline.

---

## 13. Decisions requiring approval

1. **Breakpoints:** adopt the NavigationView thresholds 1008px and 640/641px (replacing 1200px and 600px). [REC]
2. **Title bar height:** 32px (documented standard) instead of 48px. [REC]
3. **Information architecture:** Option A (five destinations, hub breadcrumb) or Option B (academic group header in Expanded mode). [REC: A]
4. **Menu bar:** not used. [REC]
5. **Master–detail for Messages and Homework** at 1008px and wider. [REC]
6. **Font:** Vazirmatn in place of Segoe UI Variable for all Windows 11 text. [REC]
7. **Shapes:** remove morphing `Shape` and `WavyProgress` from Windows 11 screens. Windows 10 and other platforms are unchanged. [REC]
8. **Search:** no search control until a search capability exists. [REC]
9. **Windows 10 bottom sheet:** recorded as a pre-existing issue, out of scope. Confirm this is acceptable for the current request. [OBS]
10. **Window Controls Overlay for installed PWAs:** research in Phase 1 before deciding whether the in-page title bar uses the browser's title bar area. [UNV]
11. **Dialog rules (from §A.3 D5–D7):** Esc invokes Cancel and never the primary action. Enter inside a field never commits. A scrim press does not dismiss a dialog. [REC; MS ContentDialog remarks]
12. **Materials (from §A.3 D4):** the Windows 11 base layer is a solid token. Blur is limited to transient surfaces. The label says "browser approximation". [REC; MS Mica, Acrylic]
13. **Overlay geometry (from §A.2 P1):** port the anchored-position approach as a typed hook for Windows 11 flyouts. No FluentFlix code is copied, and its licence and provenance are unresolved. [REC]

---

## 14. Limitations

- Browser only. No WinUI 3, no native Mica or Acrylic, no Windows OS testing.
- Some references were read as search snippets (InfoBar, TeachingTip, Windows controls overview). Their content is cited accordingly.
- Several Microsoft pages linked from the reviewed pages were not read (§2.3). Items marked [UNV] must be checked before implementation.
- Real Windows applications were not run or inspected in this session.
- Screen-by-screen mapping in §8 is based on the file structure, component usage and line counts. Each screen's visual and interaction behaviour must be confirmed during its Phase 5 slice.
- Fluent 2 token values in §7 are recommendations. Where the Fluent 2 site was not read, they are marked [UNV] or REC.
- Persian legibility at 12px and 14px sizes, and Vazirmatn's rendering in the Windows 11 layout, must be checked visually before the typography decision is final.

---

## 15. Source list (for citation)

- NavigationView: https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview
- Menu flyout and menu bar: https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/menus
- Menus and context menus: https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/menus-and-context-menus
- Dialogs and flyouts: https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/dialogs-and-flyouts/
- Teaching tip: https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/dialogs-and-flyouts/teaching-tip
- Command bar: https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/command-bar
- InfoBar: https://learn.microsoft.com/en-us/windows/apps/design/controls/infobar
- Tooltips: https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/tooltips
- Tab view: https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/tab-view
- Navigation design basics: https://learn.microsoft.com/en-us/windows/apps/design/basics/navigation-basics
- Title bar design: https://learn.microsoft.com/en-us/windows/apps/design/basics/titlebar-design
- Mica material: https://learn.microsoft.com/en-us/windows/apps/design/style/mica
- Acrylic material: https://learn.microsoft.com/en-us/windows/apps/design/style/acrylic
- Typography in Windows: https://learn.microsoft.com/en-us/windows/apps/design/signature-experiences/typography
- Keyboard interactions: https://learn.microsoft.com/en-us/windows/apps/develop/input/keyboard-interactions
- Windows controls overview: https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/

---

## 16. Repository references

- `src/ds/registry.ts`: design-system registry, `family` grouping.
- `src/ds/index.ts`: `useDesignSystem()`, `chooseDesignSystem()`.
- `src/ds/shells/windows.tsx`: `WinNavigation`, `WinPageHeader` (shared Windows shell).
- `src/components/shell.tsx`: `TopAppBar` and `AppNavigation` dispatch by family.
- `src/components/overlays.tsx`: `Menu`, `Dialog`, `BottomSheet` dispatchers; `Win11Flyout`, `Win11ContentDialog`, `Win11SidePanel`, and generic implementations. `useOverlay` is shared (see §17.1).
- `src/components/ui.tsx`: Material visual components shared by all platforms.
- `src/components/nav-model.tsx`: destinations, badges, accessible labels.
- `src/styles/components.css`: unscoped Material base (156 selectors).
- `src/styles/ds/windows.css`: shared Windows styles.
- `src/styles/ds/windows-11.css`: Windows 11 tokens and scoped styles (406 lines, 41 top-level selector lines, including the flyout, dialog and panel sections added in the earlier slices).
- `src/styles/ds/windows-10.css`: Windows 10 tokens and styles.
- `src/styles/tokens.css`: shared z-index and shape tokens.
- `src/lib/router.tsx`: routes.
- `src/lib/store.ts`: preferences (`hm:prefs`).
- `docs/design-systems-plan.md`: earlier multi-design-system report. This document supersedes its Windows 11 section for the redesign only.
- `docs/qa-scripts/`: existing QA scripts. Not wired into `package.json`.

---

## 17. Source re-read findings (this revision)

Verified by reading the code and the cited pages. Nothing was run in a browser. Items that depend on runtime behaviour are marked [UNV].

### 17.1 Cross-platform couplings that constrain Phase 1

| # | Finding | Evidence | Consequence for Phase 1 |
| --- | --- | --- | --- |
| X1 | **The expanded-pane preference is shared by four platforms.** `prefs.railExpanded` is read by the Android rail, the iPhone rail, the Windows pane and the root `data-rail` attribute. | `src/components/shell.tsx:111` (Android `NavigationRail`), `src/ds/shells/apple.tsx:243` (iPhone), `src/ds/shells/windows.tsx:32` (Windows, expanded mode), `src/App.tsx:106,131` (`data-rail`), `src/styles/shell.css:143–174` (unscoped `.app[data-rail='expanded']` rules) | A Windows 11 pane change currently changes Android and iPhone. Add a Windows-only key, such as `winPaneExpanded`, with its default taken from `railExpanded` on first read. Scope the `shell.css` rules or verify all four platforms. |
| X2 | **`useOverlay` is shared.** The hook is used by the generic (non-Windows) sheet, dialog and menu, and by the Windows 11 components. | `src/components/overlays.tsx:21` (hook), `:126` (`GenericSheet`), `:221` (`GenericDialog`), `:434` (`GenericMenu`, `lock:false`), `:267`, `:328`, `:513` (Windows 11 dialog, panel and flyout), `src/ds/shells/windows.tsx:43` (Windows 11 nav overlay, gated by `ds === 'windows-11'`) | A fix for Escape, focus return or the nested-layer rule changes Android, iPhone and Windows 10 at the same time. Either gate the change with `ds === 'windows-11'` or test all four platforms. |
| X3 | **The overlay back stack is global.** | `src/lib/overlay.ts`; `src/lib/router.tsx:152` (`handleOverlayPop`), `:177` and `:190` (`consumeOverlaysForNavigation`); `src/ds/shells/windows.tsx:52` (`pushOverlay` for Windows 10 and 11) | Changing the stack semantics changes the back behaviour on every platform. Do not change it in Phase 1 without an all-platform test. |
| X4 | **`.brand-tile` is unscoped.** It reaches iPhone and Windows 10 as well as Windows 11. | `src/styles/ds/windows.css:67–68`; `BrandMark` is used by the Apple shell and by `Home.tsx`, `shell.tsx` and `DeviceChooser.tsx` | Any Windows 11 change to `.brand-tile` must be scoped with `html[data-ds='windows-11']`. Otherwise iPhone and Windows 10 change. |
| X5 | **Unscoped Material base.** `.btn`, `.btn-filled`, `.btn-text` and `.ripple` have unscoped base rules. iPhone overrides only the filled and text buttons. Windows 11 inherits everything else. | `src/styles/components.css` (grep); `src/styles/iphone.css` | Windows 11 must reset inherited button and ripple rules inside its own scope. Do not edit the base rules. |
| X6 | **Shared overlay call sites.** `Menu` is used in `Thread`, `Homework`, `HomeworkDetail` and `Messages`. `Dialog` is used in `HomeworkDetail` and `Profile`. `BottomSheet` has 8 JSX uses: `LessonSheet` (2), `Homework` (1), `HomeworkDetail` (1), `Reports` (3) and `Thread` (1). The dirty guard is used by `Homework.tsx:271–272` (add-task sheet) and `Reports.tsx:260`. | grep of `src` for JSX element names | Earlier counts (for example "7 BottomSheet") included type references and are wrong. Use these counts when sizing the work. |

### 17.2 FluentFlix checks added in this revision

- **No unsaved-change guard.** A search of the ZIP for `dirty` and `unsaved` finds nothing. The dirty guard for هم‌مدرسه therefore has no reference implementation. It must be designed from the Microsoft dialog rules. The Windows 11 implementation is original work and must be tested in a browser.
- **No nested dialogs.** `src/store/ui.js:113–115` keeps one `dialog` value, and `openDialog` replaces it. The case "side panel with a dirty guard that opens a confirmation dialog" has no FluentFlix precedent.
- **Navigation overlay Escape.** `src/components/layout/AppShell.jsx:118` closes the overlay on a global keydown. The handler does not return focus. In هم‌مدرسه, `useOverlay` restores focus on cleanup, which is the better behaviour. [Read in source; runtime not run.]
- **Menu height (D8)** is now source-verified (see §A.3).
- **ComboBox.jsx** (`src/components/ui/ComboBox.jsx`): ArrowUp, ArrowDown, Home, End, Enter and Space are handled. It sets `role="combobox"`, `aria-expanded`, `aria-haspopup="listbox"`, `role="option"`, `aria-selected` and `aria-disabled`. It has no Escape handler and no type-ahead. Escape therefore depends on the outer flyout. This is a pattern to compare against the Win11 flyout (which has type-ahead) and not a model to copy.
- **SearchBox.jsx** (`src/components/ui/SearchBox.jsx`): Enter submits (line 71), and Escape is handled at line 72. The full Escape behaviour was not read. [UNV]

### 17.3 Microsoft Learn checks added in this revision

- **Breakpoints.** The correct URL is `/windows/apps/design/layout/screen-sizes-and-breakpoints-for-responsive-design`. Read as a search snippet only. Small ≤640px, Medium 641–1007px, Large ≥1008px. Design for window width. Use the 4px base unit. [MS, snippet]
- **Keyboard accessibility** (`/windows/apps/design/accessibility/keyboard-accessibility`, chunks 0–1): Enter and Space must invoke invokable controls. A custom focusable control must show a visible focus indicator, and a retemplated control must keep equivalent focus visibility. The page says F6 region cycling must be implemented explicitly. [MS]
- **ComboBox** (`/develop/ui/controls/combo-box`, chunk 2): in editable mode, `TextSubmitted` fires on Enter or on focus loss, and not during arrow navigation. Setting `Handled` keeps the control in editing state. [MS]
- **AutoSuggestBox** (`/develop/ui/controls/auto-suggest-box`, chunk 1): the chunk shows the same three-handler sample as chunk 0 and adds `QueryIcon`. It adds no new keyboard rules. [MS]

### 17.4 Corrections to earlier figures

| Earlier figure | Corrected | Source |
| --- | --- | --- |
| `windows-11.css` has 43 selectors | 41 top-level selector lines, 406 lines in total | `wc -l` and grep (§1 and §14 corrected) |
| 7 `BottomSheet` in Reports | 3 JSX uses. 8 across the app. | §17.1 X6 |
| Breakpoints 600/1200px | 640/1008px (Microsoft). The code still uses 600/1200px. | §1 and `ds/shells/windows.tsx` header |
| Breakpoints page URL (guessed) | Correct URL in §2.3 and §17.3. The guessed path returns 404. | fetch result |

### 17.5 Open items for Phase 1 (unchanged by this revision)

- Escape in the Windows 11 nav overlay: code path is `useOverlay`, and runtime is still unverified (`win11-shell.mjs` line `afterEsc=false` is ambiguous).
- Nested dialog from the dirty side panel: not exercised in a browser.
- Focus visuals page (WinUI): not located.
- ComboBox Escape: not documented in the chunks read.
- `/home/user/qa/shots/win11-flyout-1280.png`: not viewed.

---

## 18. Lettered brief sections B–I (complete, verified this revision)

Every item is tagged. [OBS] is verified in source with the file cited. [MS] is documented by Microsoft with the page cited. [REC] is our recommendation. [UNV] is unverified. No browser test was run in this revision.

### 18.B. App shell

- **Current structure [OBS].** `App.tsx:131` renders `.app` with `data-nav-hidden` and `data-rail`. `ds/shells/windows.tsx` renders the title bar (`.win-titlebar`, `--win-tb-h: 48px` in `windows-11.css`), the pane and the page header. `windows.tsx:33–35` chooses mode from `useMediaQuery` at 1200px and 600px. The same `WinNavigation` serves Windows 10 and Windows 11.
- **Title bar [MS].** 32px standard, 48px with search or a person picture. Caption icons E921, E922, E923, E8BB (`titlebar-design`). **Web limit:** the browser owns the window, so there are no caption buttons. The 48px bar is a labelled approximation [REC].
- **Shell metrics [OBS].** `windows.css:9–12` sets `--app-bar-h: 52px` and `--rail-w: 48px` under `html[data-ds-family='windows']`, so both Windows skins get them. `windows-11.css` sets `--win-pane-w: 288px`.
- **Shared tokens [OBS].** `tokens.css` `:root` defines `--bp-medium: 600px`, `--bp-expanded: 840px` and `--bp-large: 1200px`. A grep found no consumer of these variables in `src`. They are dead tokens. The media queries use literal values instead: `shell.css:99` and `:141` (600 and 1200px, shared by all skins), `windows.css:21` and `:145` (family-scoped), `iphone.css` (its own).
- **Layout and page width [OBS].** `--content-max: 1120px` (`tokens.css`), and `.top-bar-row` is capped at 1040px in `windows.css`.
- **Decision for Phase 1.** Keep one shell component. Put Windows 11 thresholds and metrics in `windows-11.css` and in a Windows-11-only branch of the shell, so Windows 10 keeps its 600/1200 behaviour. See §19.3.

### 18.C. Navigation

- **Destinations [OBS].** `nav-model.tsx` `DESTINATIONS` holds five tabs: home, schedule, homework, messages, profile. Grades, Attendance, Reports, Points and Announcements are reached from Home. Badges come from `useBadges`. The list is shared by every skin, so do not change it in Windows 11 alone.
- **Modes [MS].** NavigationView modes are Top, Left, LeftCompact, LeftMinimal and Auto. Auto uses Left at ≥1008px, LeftCompact at 641–1007px and LeftMinimal at ≤640px (`navigationview`, search snippet). Top is for five or fewer equal categories. Left is for 5–10 categories. The header is 52px. Content margin is 12px in Minimal and 24px otherwise.
- **Recommended Windows 11 behaviour [REC].** Left pane with five destinations. Expanded at ≥1008px. Compact icon strip at 641–1007px. Minimal overlay at ≤640px. Pane state persists under a Windows-11-only key (§19.1).
- **Current code [OBS].** Expanded at ≥1200px, compact at 600–1199px and minimal below 600px. Expanded state is `prefs.railExpanded`, which is shared (§17 X1). The sliding pill is `layoutId` with spring 520/44 (Windows 11 only, `windows.tsx`).
- **Keyboard [MS, keyboard-accessibility chunks 0–2].** Composite controls keep the root in tab order and manage arrow keys inside. Enter and Space invoke. F6 region cycling must be implemented explicitly, with Shift+F6 in reverse, and regions need accessible names. [REC] Plan: F6 cycles nav pane → command bar → content → detail. Roving tabindex inside the pane.
- **Shortcuts [MS].** Accelerators and access keys only expose metadata. Behaviour must be coded separately. Show them in tooltips and in the document. [REC] Ctrl+1 to Ctrl+5 for destinations, only if they do not conflict with browser tab shortcuts (Ctrl+1–8 switch browser tabs; **verify in the browser**, §20).
- **Back and the history stack [OBS].** `lib/router.tsx` uses `pushState` and `popstate`. The global overlay stack in `lib/overlay.ts` runs first (`router.tsx:152`). This is shared (§17 X3).
- **Tooltips [MS].** Supplemental only, no interactive content, shown on focus or hover. [OBS] Windows 11 nav uses the native `title` attribute through `IconButton` (`ui.tsx`). It is not a Fluent tooltip. [REC] Replace it with a Windows-11-only tooltip in compact mode.

### 18.D. Menu and flyout

- **Components [OBS].** `Menu` dispatches to `Win11Flyout` only for `windows-11` (`overlays.tsx:425`, `:509`). Windows 10, Android and iPhone use `GenericMenu` (`:430`). Both use `useOverlay` (`:434`, `:513`).
- **Positioning [OBS].** `Win11Flyout` estimates height as `rows × 36 + 10`, using `items.length` plus separators. It is not measured. It places the flyout below the anchor, flips above when there is no room, and clamps to an 8px margin. Width is `min(320, viewport − 16)`. The CSS sets `max-height: calc(100dvh − 16px)` and `overflow-y: auto` (`windows-11.css:205–212`).
- **Estimate risk [OBS, UNV].** A label that wraps or a long shortcut column makes the real height differ from the estimate. Flip decisions can then be wrong. [REC] Measure the rendered height in a `useLayoutEffect` and reposition once. The current code runs no second pass.
- **Escape and focus [OBS].** `useOverlay` handles Escape and restores focus on cleanup (`overlays.tsx:21`). Tab in `Win11Flyout` calls `onClose`, and the overlay cleanup returns focus to the opener. This is better than the FluentFlix version (§A.3 D10).
- **Keyboard [OBS].** ArrowUp and ArrowDown wrap. Home and End move to the ends. Type-ahead matches the first character. Disabled items are skipped (`enabledItems`). Separators are `div`s, so focus skips them.
- **Selected items and checkable items [OBS, partly].** `Win11Flyout` renders `win-flyout-check` (16px). `aria` roles are `menuitem` and `menuitemcheckbox` (role prefix query). Checked state is not verified in a browser.
- **Overflow [OBS].** Windows 11 scrolls inside the flyout. Generic menus do not (§A.3 D8 is verified in the reference, and the same gap exists in `GenericMenu` in this repository [UNV]).
- **Microsoft guidance [MS].** A button whose job is to show commands gets a menu. A text or image element gets a context menu. CommandBarFlyout is recommended for context menus with common commands (`menus-and-context-menus`). Flyouts close on outside click, Escape or window resize (`dialogs-and-flyouts`).
- **Mouse rule [MS].** Do not use focus rectangles with mouse interactions. Reserve them for keyboard (`mouse-interactions`). The Windows 11 CSS already uses `:focus-visible` for flyout items (`windows-11.css`). Keep that rule.
- **Context menu [OBS].** `Messages.tsx:100` has `onContextMenu` on conversation rows. It is shared by all skins, so the Windows 11 feature is not new. The plan's "no right-click menu" claim (§plan 5) is stale for the Messages list.
- **Separators and disabled state [OBS].** `.win-flyout-sep` is 1px with 5px margins. Disabled items use `--win-text-disabled`.

### 18.E. Dialog and other overlays

- **Dialog choice [MS].** Dialogs are modal and reserved for blocking decisions. Do not use them for tips. Flyouts are for transient choices. InfoBar is for inline notices (`dialogs-and-flyouts`, `infobar` search snippet).
- **Current Windows 11 dialog [OBS].** `Win11ContentDialog` (`overlays.tsx:263`) is centred, 320–548px wide, with 24px padding. It uses `useOverlay` with `lock:false`. Default focus goes to `.btn-filled`, else the last action (`overlays.tsx:273`).
- **Default focus hazard [OBS, UNV].** In the unsaved-changes dialog (`overlays.tsx:385–392`), the filled button is the discard action. The default focus therefore lands on discard, and Enter discards the user's input. This is source-verified. It has not been run in a browser. Fix it in Phase 2 (§19.4).
- **Side panel [OBS].** `Win11SidePanel` (`:315`) is anchored below the title bar on the inline-end edge, 320–480px wide, with `lock:false`. Scrim, close button and Escape call `requestClose`. If `dirty` is true, the panel opens the nested dialog.
- **Other overlays [OBS].** `Win11SidePanel` is the sheet for Windows 11 only. `GenericSheet` (`:87`) is used by Android, iPhone and Windows 10. Its dirty guard is `dirty && family === 'apple'` (`:100`), so the guard is iPhone-only. Android and Windows 10 never confirm, even when `dirty` is passed (Homework and Reports pass it).
- **Toasts and snackbars [OBS].** `SnackbarHost` (`overlays.tsx:656`) is shared. Windows 11 uses it unchanged. [REC] Keep it shared, because its queue and timing logic is shared logic.
- **Bottom sheets.** [REC] Windows 11 should not use bottom sheets. Use the side panel for long forms and the dialog for decisions. Avoid full-screen modals.

### 18.F. Design tokens

- **Token layers [OBS].** `tokens.css` `:root` is the Material base. `[data-theme]` blocks set dark and light `--md-sys-*` values. Accent blocks (`[data-accent]`) override `--md-sys-primary`. `windows-11.css` overrides surfaces and adds `--win-*` tokens under `html[data-ds='windows-11']`.
- **Accent defect [OBS].** The default accent is `indigo` (`store.ts:91`). `tokens.css` has no `[data-accent='indigo']` block. In Windows 11, `--win-accent-fill` is `var(--md-sys-primary)`, which resolves to Material indigo (`#b8c3ff` dark, `#4a59a9` light). The focus ring is hard-coded Windows blue (`#60cdff` dark, `#005fb8` light). So fills and focus rings use two different hues. Windows 11 does not show the Windows accent by default.
- **Type [OBS, MS].** `windows-11.css` title weight 600. `windows.css:175` sets `--type-headline-l` to 28px (1.75rem) under `html[data-ds-family='windows']`, so it applies to both Windows skins. `--font-sans` leads with `Segoe UI Variable` (`windows.css`). Microsoft minimums: 14px Semibold or 12px Regular, sentence case (`typography`). Vazirmatn is the Persian fallback and is labelled as such.
- **Radius [OBS, MS].** Controls 4px, cards 6px, overlays 8px (`windows-11.css:4–8` tokens). Microsoft uses 4px for controls and 8px for overlays. This matches.
- **Spacing [OBS].** The 4px grid is in `tokens.css`. `--space-*` is shared.
- **Shadow and elevation [OBS].** Dialog shadow `0 32px 64px` (dark 0.37 alpha, light 0.19). Flyout shadow `0 8px 16px`. Both are hard-coded in `windows-11.css`.
- **Surfaces [OBS, MS].** Mica is a static radial tint on `body::before` (`windows-11.css`), which is a labelled approximation. Acrylic-like translucency is on `.win-flyout` only (`backdrop-filter: blur(30px) saturate(125%)`). Mica is for app-level surfaces, and acrylic is for transient surfaces (`mica`, `acrylic`). The flyout has a solid fallback under `@supports not`.
- **Motion [OBS].** `ds/motion.ts` `windows11` profile: screen transition scale 0.94 forward and 1.04 back, 300ms `fluentPoint`. Sheet and dialog 250ms `fluentDecel`. Menu 220ms. `playful: true` is shared with Material. [REC] Set `playful` to false for Windows 11 unless a specific use is approved. Reduced motion is honoured by `MotionConfig` in `App.tsx`. `windows-11.css` also has a reduced-motion rule for scrim, dialog and panel transitions.
- **Light and dark [OBS].** Dark layer `#202020`, light `#f3f3f3`, dark dialog `#2b2b2b`, light dialog `#ffffff`. The flyout uses translucent colours at 0.94 alpha.
- **Layers [OBS].** `--z-*` values are in `tokens.css`. Windows 11 uses `--z-scrim`, `--z-sheet`, `--z-dialog` and `--z-menu`.
- **Breakpoint tokens.** The `--bp-*` tokens are not used (§18.B). Do not rely on them.

### 18.G. Component inventory

Responsibilities, API and isolation. "Shared" means it is used by more than one platform.

| Component | File | Used by | Isolation |
| --- | --- | --- | --- |
| `IconButton` | `components/ui.tsx` | all | Shared. Adds `title` and `ripple` on every skin. Windows 11 must not depend on `ripple`. |
| `Shape`, `WavyProgress`, `Ring`, `FilterChip`, `ButtonGroup`, `Tabs`, `Switch`, `LinearProgress`, `SubjectTile`, `Avatar`, `CompleteCheck` | `components/ui.tsx` | all | Shared. Windows 11 must restyle through tokens or use Windows-11-only wrappers. Do not edit the shared implementation. |
| `BrandMark` | `components/nav-model.tsx` | Home, shell, DeviceChooser, Apple shell, Windows shell | Shared. Radius branch for `windows-11` exists. Its class `.brand-tile` is unscoped (§17 X4). |
| `TopAppBar` | `components/shell.tsx` | 12 screens | Shared dispatcher. Windows uses `WinPageHeader`. |
| `BottomSheet` | `components/overlays.tsx` | Homework, HomeworkDetail, Reports (3), Thread, LessonSheet (2) | Dispatcher. Windows 11 uses `Win11SidePanel`. Windows 10 uses `GenericSheet`. |
| `Dialog` | `components/overlays.tsx` | HomeworkDetail, Profile (2) | Dispatcher. Windows 11 uses `Win11ContentDialog`. |
| `Menu` | `components/overlays.tsx` | Thread, Homework, HomeworkDetail, Messages | Dispatcher. Windows 11 uses `Win11Flyout`. |
| `useOverlay` | `components/overlays.tsx:21` | every overlay | Shared (§17 X2). |
| `SnackbarHost` | `components/overlays.tsx:656` | all | Shared, keep. |
| `WinNavigation`, `WinPageHeader` | `ds/shells/windows.tsx` | Windows 10 and 11 | Family-shared. The nav overlay is gated to Windows 11 by `useOverlay(overlay && ds === 'windows-11')`. |
| `DesignSystemPicker`, `DeviceChooser`, `MiniPreview` | `ds/` | Settings and first run | Shared. Preview desktop branch covers both Windows skins. |

**Windows 11 components to build [REC].** Build them in a dedicated directory, for example `src/ds/win11/`, and import them only from Windows 11 branches. Build the flyout (measured positioning), the dialog (safe default focus), the side panel (its nested dialog), the navigation (roving tabindex, F6), the tooltip, the command bar, the combo box and the text box. Every new control needs a keyboard test. Do not reuse `ripple`.

### 18.H. Page redesign, per screen

Structural read of all 13 screen files, done this revision (not a line-by-line reading of every line). Counts are JSX uses.

| Screen | Lines | Shared primitives (JSX count) | Windows 11 notes [REC] |
| --- | --- | --- | --- |
| Home | 521 | Shape (4), SectionHead (4), IconButton (2), BrandMark (2), WavyProgress, Ring, QuickActions, StatsBento, PointsCard, NowCard, LessonSheet, InstallCard | Dashboard grid. Replace `Shape` with flat cards. Keep the data cards. |
| Schedule | 343 | LinearProgress (2), WeekGrid, DayTimeline, LessonSheet, ButtonGroup, LiveStatus | Timetable. Use a grid with roving tabindex and a live status line. |
| Homework | 309 | FilterChip (5), BottomSheet (1), CreateTaskSheet, Menu (1), ButtonGroup | Master–detail candidate at ≥1008px. Uses `dirty` (personal task). Fix default focus of the discard dialog. |
| HomeworkDetail | 360 | Dialog (1), BottomSheet (1), Menu (1), Ring, Shape, AttachmentPreview | Detail pane for master–detail. Keep the attachments. |
| Messages | 146 | Menu (2), Tabs, FilterChip, ThreadRow, Avatar | Master list. Right-click menu exists (shared). |
| Thread | 249 | BottomSheet (1), Menu (1), Avatar (4), MembersSheet | Detail pane. Composer. Keep the right-click behaviour. |
| Grades | 135 | SubjectTile (2), Shape, AnimatePresence | Table-like list. Use a list view with keyboard arrow navigation. |
| Attendance | 150 | Ring (1), AttendanceState | Summary plus list. |
| Points | 165 | FilterChip (3), Tabs, Avatar (2), Ranking, RankItem | Ranking list. Tabs. |
| Reports | 562 | BottomSheet (3), FilterChip (6), Tabs, SubjectTile (2), EmptyState (2) | Largest screen. Static tab strip (sections). Keep every section. Uses `dirty` (plan sheet). |
| Announcements | 78 | FilterChip (1), TopAppBar (1), EmptyState | List. |
| AnnouncementDetail | 86 | Shape (1), EmptyState, TopAppBar (2) | Detail. |
| Profile | 311 | ToggleRow (7), Row (6), Dialog (2), ButtonGroup (2), DesignSystemPicker, GlassTintSlider (iPhone only) | Settings. Keep every setting. `family` branches apply to Windows 10 too, so use `ds === 'windows-11'` for Windows 11 copy. |

Routes [OBS]: 13 routes in `lib/router.tsx` plus `/homework/:id`, `/messages/:id`, `/announcements/:id` and `/points/rank`. Every screen must keep its data and its handlers (business logic is out of scope for redesign).

### 18.I. Execution and test plan

The phased plan is in §19.6 with scope, acceptance criteria and regression tests for each platform. Summary:

- **Order.** Isolation first (no visual change), then correctness of overlays, then breakpoints, then tokens, then components, then screens, then keyboard and accessibility QA.
- **Regression baseline [OBS].** Before any Phase 1 change, capture computed-style snapshots for all four designs across the 13 routes and both themes. The existing `snap.mjs` is in the sandbox QA folder and was not run in this session. Its diff status is recorded as open.
- **Widths.** 1280, 1008, 1007, 900, 641, 640, 480. Browser checks only. No native Windows test.

---

## 19. Recommendations for the open decisions

### 19.1 Pane state: introduce `winPaneExpanded` (recommended)

- **Rationale [OBS].** `railExpanded` is read by Android `NavigationRail` (`components/shell.tsx:111`), the iPhone rail toggle (`ds/shells/apple.tsx:243`), the Windows pane (`ds/shells/windows.tsx:32`) and the root `data-rail` attribute (`App.tsx:106,131`). `shell.css:143–174` styles `.app[data-rail='expanded']` without a family or DS scope. A Windows pane toggle therefore changes Android and iPhone. The coupling is confirmed by reading the code. It has not been run in a browser.
- **Recommendation.** Add `winPaneExpanded` to the store (`lib/store.ts`), used only when `ds === 'windows-11'`. Its first read falls back to the current `railExpanded` value, so the first visit does not change the layout. Windows 10 keeps `railExpanded`, because it must not change. In `App.tsx`, compute `data-rail` from `winPaneExpanded` only when `ds === 'windows-11'`.
- **Affected files.** `lib/store.ts` (new key and default), `ds/shells/windows.tsx` (read and write the key by DS), `App.tsx:106,131` (DS-aware attribute), `styles/shell.css:143–174` (no change needed if the attribute is correct).
- **Cross-platform risks.** Store migration: an old `hm:prefs` object has no `winPaneExpanded`. The default must be defined, and the store merge must not overwrite other prefs [UNV: check the merge code in `lib/store.ts`]. The `data-rail` value on Windows 11 changes meaning, so check `.app-main` padding on Windows 11 specifically.
- **Verification.** Toggle the Windows 11 pane, then switch to Android and iPhone: their rail state must not change. Repeat in reverse. Reload. Check Windows 10 pane state is unchanged. Compare computed `padding-inline-start` on `.app-main` for all four designs.

### 19.2 Overlay behaviour: Windows-11-scoped change (recommended), with an opt-in option

- **Rationale [OBS].** `useOverlay` (`overlays.tsx:21`) is used by `GenericSheet` (`:126`), `GenericDialog` (`:221`), `GenericMenu` (`:434`) and the Windows 11 components (`:267`, `:328`, `:513`) and `windows.tsx:43`. A change to the shared hook would reach Android, iPhone and Windows 10. The architecture allows a safe split: add an opt-in option (for example `topOnly: true`) that is passed only by Windows 11 components. Its default is the current behaviour, so the other platforms do not change.
- **Recommendation.** (a) Add `isTopOverlay(id)` to `lib/overlay.ts`. It is additive, and no existing caller changes. (b) Add `topOnly` to `useOverlay`. Escape closes only the top layer when `topOnly` is true. (c) Pass `topOnly` only from Windows 11 components. (d) For the unsaved-changes dialog, make the safe action the default focus and Escape (see §19.4). (e) Where a shared primitive is needed (`lib/overlay.ts`, `useOverlay`), document the change here and test all four platforms.
- **Shared primitives that block full isolation [OBS].** `pushOverlay` and `handleOverlayPop` (`lib/overlay.ts`, `router.tsx:152`) are global, so the back stack is shared. Their semantics cannot change without affecting Android back gestures. Windows 11 must use them as they are.
- **Cross-platform risks.** A new option is safe only if its default is exactly the current behaviour. Check the four Escape paths: Android sheet, iPhone sheet, Windows 10 dialog and Windows 11 nested dialog.
- **Verification.** Browser: open the Windows 11 side panel with dirty input, then open the nested dialog, then press Escape. Expected: the dialog closes first. Repeat on the other three platforms (Escape behaviour must not change). Confirm `win11-shell.mjs` `afterEsc` for the navigation overlay with a real browser run (§20).

### 19.3 Breakpoints: 1008px and 641px for Windows 11 only (recommended)

- **Rationale [MS].** Expanded at ≥1008px, Compact at 641–1007px, Minimal at ≤640px (`navigationview`, search snippet). The current 1200/600 values do not match Microsoft's thresholds.
- **Layout analysis [OBS, REC].** At 1008px the expanded pane (288px) leaves 720px of content. The page content cap is 1040px, so content does not stretch. A 720px master–detail (list 300px plus detail 400px) fits. Below 1008px, compact (48px) keeps content at 960px at 1008px. There is no concrete reason to keep 1200px. One consideration: the Reports sections and the Messages master–detail need about 720px. Test them at 1008.
- **Recommendation.** Use the Microsoft thresholds for Windows 11 only. The breakpoint choice goes into `ds === 'windows-11'` branches in `ds/shells/windows.tsx:33–34` (currently `wide` and `medium`) and into Windows-11-scoped media queries in `windows-11.css`. Windows 10 keeps `1200/600`. Note that `windows.css:21` and `:145` (600px, family-scoped) also affect Windows 10, so they need scoping to `windows-11` only if they change Windows 11 layout.
- **Affected files.** `ds/shells/windows.tsx:33–34`, `styles/ds/windows-11.css`, `styles/ds/windows.css:21,145` (scoped override only).
- **Cross-platform risks.** The JS `useMediaQuery` is shared by the Windows family. Changing its value in place would change Windows 10. Use the DS check.
- **Verification.** Browser: 1280, 1008, 1007, 900, 641, 640, 480 on Windows 11 and Windows 10 (Windows 10 must match the baseline). No horizontal overflow. Check that expanded pane state persists at each width.

### 19.4 Dirty guard: keep the side-panel guard, fix the default focus, no page-level guard (recommended)

- **Current side-panel guard [OBS].** On dismissal with `dirty` true, `Win11SidePanel` opens `Win11ContentDialog` with "continue editing" (btn-text) and "discard" (btn-filled) (`overlays.tsx:315–392`). The question's own actions decide the outcome. The nested dialog's `onClose` sets `confirming` to false, which is "continue editing".
- **Defect [OBS, UNV].** Default focus goes to `.btn-filled` (`overlays.tsx:273`). In this dialog that button is discard. Enter therefore discards the input. Escape is safe (continue editing).
- **Page-level alternative.** A page-level confirm needs a navigation guard in the router. The router has no guard, and its `popstate` path and the overlay stack are shared (§17 X3). A guard would change Android, iPhone and Windows 10 navigation. It is not the least disruptive approach.
- **Recommendation.** Keep the side-panel guard, because it is local to Windows 11 and already works. Change the default focus of this dialog to "continue editing" (`data-safe`, as the generic sheet already does at `overlays.tsx:186`). Escape continues editing. Discard requires a deliberate activation. Do not add a router guard.
- **Open case [UNV].** Navigation while a dirty panel is open. Test whether the panel closes without the guard when the user clicks a nav item or uses Back. If so, decide in Phase 2 whether to close through the guard. This is the only case that might need a router change, and it must be tested first.
- **Affected files.** `components/overlays.tsx` (Windows 11 dialog and panel only, lines around 263–392). No router change.
- **Cross-platform risks.** The generic sheet's guard is iPhone-only (`:100`). Android and Windows 10 sheets with `dirty` have no guard, so a drag or scrim dismissal loses Homework and Reports input. This is existing behaviour. It is out of scope for Windows 11 and must be recorded as a finding for Android and Windows 10. Do not change it in this work.
- **Verification.** Browser: dirty Homework panel. Scrim click, close button and Escape each show the dialog. Enter on the dialog keeps the input. Discard clears it. Repeat Android and Windows 10: behaviour must be unchanged (no guard, as before).

### 19.5 Additional decision: Windows 11 accent (new, needs approval)

- **Finding [OBS].** The default accent is `indigo`, with no matching token block. Windows 11 fills resolve to Material indigo, and the focus ring is Windows blue. See §18.F.
- **Recommendation [REC].** Use a Windows-11-scoped accent: when `ds === 'windows-11'`, map the default to a Windows blue token (`#0078d4` light and `#60cdff` dark, matching the focus ring) and keep the user's explicit accent choices. Do not change the stored default for other platforms.
- **Verification.** Browser: primary buttons, the nav pill, toggles and focus ring use one hue in both themes.

### 19.6 Phased implementation plan (scope, acceptance, regression)

**Phase 1. Isolation and safety (no visual change on any platform).**
- Scope: scope the inherited Material button and ripple rules inside Windows 11 (`windows-11.css`). Scope `.brand-tile` in `windows.css:67–68` to Windows 11 (fixes iPhone and Windows 10 leakage, which is a visual change only where a leak exists). Add `winPaneExpanded` (§19.1). Add the `isTopOverlay` helper (§19.2a, no caller change).
- Files: `styles/ds/windows-11.css`, `styles/ds/windows.css`, `lib/store.ts`, `ds/shells/windows.tsx`, `App.tsx`, `lib/overlay.ts`.
- Acceptance: Android, iPhone and Windows 10 computed styles are unchanged except the `.brand-tile` fix, which must be explained per platform. Windows 11 pane state is independent of Android and iPhone. The Windows 11 pane toggle does not change other skins.
- Regression: computed-style snapshots for all four designs across the 13 routes, both themes (baseline in §18.I). Expected diff: zero, except the `.brand-tile` item.

**Phase 2. Overlay correctness (Windows 11 only).**
- Scope: `topOnly` option and Escape (§19.2). Measured flyout placement (§18.D). Safe default focus in the dirty dialog (§19.4). Keep Windows 10 and the generic sheet unchanged.
- Acceptance: Escape closes the top layer only. The flyout uses measured height. Discard is never the default focus. Focus returns to the opener.
- Regression: Escape and focus on Android sheet, iPhone sheet, Windows 10 dialog and menu. Back gesture on all four. Browser check of `win11-flyout-1280.png` (a fresh capture with the flyout open is needed, since the current file shows no flyout).

**Phase 3. Breakpoints and layout (Windows 11 only).**
- Scope: §19.3. Scoped thresholds in `ds/shells/windows.tsx` and `windows-11.css`. Windows 10 unchanged.
- Acceptance: Windows 11 expanded at ≥1008px, compact at 641–1007px, minimal at ≤640px. No horizontal overflow at any listed width.
- Regression: Windows 10 at 1280, 1200, 1199, 900, 600, 599 matches the baseline. Android and iPhone unchanged at the same widths.

**Phase 4. Tokens and accent (Windows 11 only).**
- Scope: §19.5 (pending approval). Windows 11 tokens only, under `html[data-ds='windows-11']`. Remove `--bp-*` usage (none).
- Acceptance: one accent hue for fills and focus in both themes. Contrast of text on accent meets WCAG AA for body text (browser check, not yet run).
- Regression: Android, iPhone and Windows 10 token snapshots unchanged.

**Phase 5. Components (Windows 11 only).**
- Scope: build `src/ds/win11/` components listed in §18.G. Do not modify shared `ui.tsx` implementations; wrap them only where needed.
- Acceptance: each control has a keyboard test (Tab, Enter, Space, arrows, Escape where applicable) and a visible focus state.
- Regression: shared components render identically on the other three skins (snapshot).

**Phase 6. Screens (Windows 11 only), in the order of §18.H.**
- Order: Homework and HomeworkDetail (master–detail proof), Messages and Thread, Schedule, Grades and Attendance, Home, Profile, Reports and Points, Announcements. Keep every screen, route and data path.
- Acceptance: every screen's existing features still work (manual checklist per screen). No placeholder data.
- Regression: data and route snapshots for all four designs. Business logic files are not changed.

**Phase 7. Keyboard, accessibility and final QA.**
- Scope: F6 regions, Ctrl+1–5 (checked against browser shortcuts), roving tabindex, focus visuals, reduced motion, zoom 125% and 150%, forced colours (browser check).
- Acceptance: keyboard-only pass of every Windows 11 route. Focus is visible for keyboard only. Reduced motion stops transitions.
- Regression: full four-platform run, the pixel regression baseline (104/104 in earlier work) and the open iPhone items.

**Scope boundaries (all phases).** No changes to Android, iPhone or Windows 10 styling or behaviour, except the explicit `.brand-tile` fix in Phase 1 (which must be justified per platform). No new dependencies. No router or data-model change without a separate approval. Every Windows 11 change is gated by `ds === 'windows-11'` or scoped under `html[data-ds='windows-11']`.

---

## 20. Evidence ledger (this revision)

| Behaviour | Status | Evidence |
| --- | --- | --- |
| `railExpanded` shared by Android, iPhone, Windows pane and `data-rail` | Verified in source | §17 X1 |
| `useOverlay` shared by generic and Windows 11 components | Verified in source | §17 X2 |
| Dirty guard is iPhone-only in the generic sheet | Verified in source | `overlays.tsx:100` |
| Windows 11 discard dialog default focus is discard | Verified in source, not run | `overlays.tsx:273`, `:387` |
| Windows 11 accent resolves to Material indigo | Verified in source, not run | `store.ts:91`, `tokens.css`, `windows-11.css` |
| `.win-fab` rule does not exist; plan claim stale | Verified in source (grep) | §18.B, plan correction |
| 40×20 switch and 48px rail are family-scoped (Windows 10 too) | Verified in source | `windows.css` |
| Context menu on Messages rows exists (shared) | Verified in source | `Messages.tsx:100` |
| `--bp-*` tokens unused | Verified in source (grep) | `tokens.css:87–89` |
| FluentFlix has no unsaved-change guard, no nested dialogs | Verified in source (grep of ZIP) | §17 |
| FluentFlix menu has no `maxHeight` caller (D8) | Verified in source (grep) | §A.3 |
| FluentFlix nav overlay Escape without focus return | Verified in source | `AppShell.jsx:118` |
| Esc in the Windows 11 nav overlay closes it | Unverified runtime. Source suggests `useOverlay` handles Escape | §17 |
| `win11-flyout-1280.png` shows an open flyout | Checked: the image shows the Messages page with the pane, and no open flyout | image read this revision |
| Measured flyout placement is correct with long labels | Unverified | §18.D |
| NavigationView thresholds 640/1008 | Documented by Microsoft (search snippet) | `navigationview`, `screen-sizes-and-breakpoints` |
| F6 must be implemented explicitly; Shift+F6 reverse | Documented by Microsoft | `keyboard-accessibility` chunk 1 |
| Focus visuals: any focusable custom control shows a visible indicator; retemplated controls keep equivalent focus visibility | Documented by Microsoft | `keyboard-accessibility` chunk 2 |
| Do not use focus rectangles with mouse interactions | Documented by Microsoft (search result) | `mouse-interactions` |
| ComboBox: `SelectionChanged` on click or Enter, not arrow keys; `TextSubmitted` on Enter or focus loss | Documented by Microsoft | `combo-box` chunks 0–2 |
| ComboBox Escape behaviour | Unverified (not in the chunks read) | `combo-box` |
| Shortcut metadata does not implement behaviour | Documented by Microsoft | `keyboard-accessibility` chunk 2 |
| Any browser behaviour in this revision | **Not run.** No browser test was performed in this revision | — |

Earlier-session Windows 11 slice verification (shell and primitives at 1280 and 900, light and dark) is recorded in the project history, not re-run here.

---

## 21. Implementation record: Phase 1A (CSS isolation)

Status: implemented and statically verified. **No browser verification was run.** The browser baseline (computed styles and screenshots, light and dark, four designs) is not captured. The browser install question was not answered.

**Modified files (uncommitted):**
- `src/styles/components.css`: added the shared `.brand-tile` base (display, place-items, flex, background), with declarations identical to the old `windows.css` rule.
- `src/styles/ds/windows.css`: removed the generic `.brand-tile` rule. The `.win-tb-title .brand-tile svg` rule stays, because it is already limited to the Windows title bar.
- `src/styles/ds/windows-11.css`: appended a block under `html[data-ds='windows-11']` that restates the Material base values Windows 11 already resolves to, for `.btn` layout, `.btn[disabled]` cursor, `.btn-tonal`, `.btn-outlined`, `.btn-text:has(svg:first-child)` padding, and the `.ripple` base, `::before`, hover and focus state layers.

**Evidence:**
- `npm ci` installed the locked dependencies. No new dependency was added.
- `npm run build` (`tsc -b && vite build`) passed, exit 0. There is no lint script in `package.json`, so no lint ran.
- The built CSS was compared with the pre-edit build as a multiset of rules (1761 baseline, 1770 after). **No rule was removed or changed.** The `.brand-tile` rule moved with identical text. The 9 added rules are all scoped under `html[data-ds='windows-11']` (or `@media (hover: hover)` wrapping such a rule).
- Specificity reasoning: each added rule has at least the specificity of the rule it restates, and the restated value equals the resolved value. This is reasoning, not measurement.

**Not verified:** computed-style equality in a browser, screenshot parity, light and dark rendering, and all functional behaviour. Android, iPhone and Windows 10 are unchanged at the rule level only, not tested at pixel level.

**Corrections made during the work:**
- The `.ripple` `overflow: hidden` does not clip the element's own `:focus-visible` outline, so it is not a defect. It was not changed.
- The Windows 11 focus ring is the shared `base.css` rule (`--md-sys-primary`). It is part of decision 3 (accent and focus), not Subphase 1A.
- `.btn-text:has(svg:first-child)` leaks the Material 12px padding into Windows 10 and Windows 11. The restated value is kept at 12px for parity. The correction to 10px is deferred to Phase 5.

**Correction found in Subphase 1B browser testing (fixed in 1B).** The 1A block also restated `.ripple` and `.ripple::before` under `html[data-ds='windows-11']`. The values were identical, but the more specific selector overrode `.fab { position: fixed }`. On the Windows 11 Homework screen the FAB lost its fixed position (computed `relative`), and the screen grew by 40px. The rule-level check in this section compared rule text, not cascade results, so it missed this. The Windows 11 `.ripple` copies were removed in 1B, which restores the HEAD cascade for those rules.

## 22. Implementation record: Phase 1B (state and overlay isolation)

Status: implemented and browser-tested in Chromium (headless shell 156, Linux, Playwright 1.x in `/home/user/qa-tools`, outside the repo). **Not tested on native Windows, Safari, Firefox or touch hardware.** Nothing is committed. The working tree is the reviewable state.

**Modified files (uncommitted):**
- `src/lib/store.ts`: `winPaneExpanded: boolean | null` (default `null`). Load validation makes any non-boolean value `null`. The exported helper `paneExpanded(prefs, ds)` returns `winPaneExpanded ?? railExpanded` on Windows 11 and `railExpanded` everywhere else. `railExpanded` is not migrated or written by init.
- `src/lib/overlay.ts`: `isTopOverlay(id)`.
- `src/components/overlays.tsx`: `useOverlay` takes opt-in `topOnly`. When set, Escape and the Tab trap act only while the overlay is the top of the stack. Windows 11 dialog and side panel opt in. The Windows 11 dialog's default focus prefers `[data-safe]`, then `.btn-filled`, then the last action. The panel's "continue editing" action carries `data-safe`. The dialog scrim gets the `win-scrim--modal` class.
- `src/ds/shells/windows.tsx`: Windows 11 bands: `(min-width: 641px)` for compact and `(min-width: 1008px)` for expanded. Windows 10 keeps 600px and 1200px. The pane toggle writes `winPaneExpanded` on Windows 11 and `railExpanded` on Windows 10. The Windows 11 navigation overlay opts into `topOnly`. The Windows 10 listener is unchanged.
- `src/App.tsx`: `Shell` reads `paneExpanded(prefs, ds)`, so `data-rail` matches the navigation.
- `src/styles/ds/windows-11.css`: `.win-scrim--modal { z-index: 65 }` (above the panel at 60, below the dialog wrap at 70). Windows blue values for `html[data-ds='windows-11'][data-accent='indigo']`, in light and dark. The 1A `.ripple` copies were removed (see the correction above).

**Measured behaviour (1B build against HEAD):**
- Store: no `winPaneExpanded` falls back to `railExpanded`. `winPaneExpanded` overrides it. An invalid value falls back. Windows 10 and Android ignore `winPaneExpanded`. The Windows 11 toggle writes only `winPaneExpanded`, and the Windows 10 toggle writes only `railExpanded`.
- Windows 11 breakpoints (live resize): 500 and 640 are minimal. 641 and 1007 are compact. 1008 and 1009 are expanded. Windows 10 is unchanged at 599, 600, 1199 and 1200.
- Dirty dialog: HEAD focused "دورریختن تغییرات" (discard). 1B focuses "ادامهٔ ویرایش". Escape closes only the dialog, and focus returns to the panel's close button.
- Pointer: on HEAD the side panel (z 60) took pointer input above the dialog's scrim (z 50). In 1B, `elementFromPoint` over the panel returns the modal scrim. Tab stays trapped in the dialog (6 of 6 presses).
- Clean panel Escape and discard both return focus to the opener. Windows 11 navigation overlay Escape returns focus to the hamburger. The Windows 11 flyout Escape closes the menu and returns focus to its trigger. Same on HEAD and 1B.
- Accent: `--md-sys-primary` is `#005fb8` (light) and `#60cdff` (dark) on Windows 11 with the default accent. A user-selected teal keeps its own primary. Windows 10, Android and iPhone keep `#4a59a9`, `#4a59a9` and `#5856d6`.

**Browser regression evidence (16 snapshots, computed styles and screenshots, 4 designs × light/dark × Home and Homework):**
- Windows 10, Android and iPhone on Homework: zero computed-style differences, and the screenshots are byte-identical.
- Home on all designs: two `width` values differ from HEAD. HEAD run against HEAD reproduces the same two differences, so they are clock-driven (the timeline position), not regressions.
- Windows 11: the only differences are colour properties (accent mapping). Non-colour differences were removed by the ripple fix.

**Known limits and decisions to review:**
- An explicit `indigo` choice on Windows 11 also shows Windows blue. It cannot be told apart from the default without a new preference flag. Other accents are preserved.
- The Windows 11 container values (`#cce4f7`, `#001d3d`, `#004578`, `#cce4f7`) are approximations of the Fluent accent ramp, not checked against a Windows system. The primary values match `--win-focus-ring`.
- `Win11ContentDialog` is used only on Windows 11. Every Windows 11 dialog now gets the `topOnly` opt-in and the raised scrim. There is no nested dialog in the app other than the dirty guard, so the only verified effect is the dirty guard.
- The Windows 11 page-chrome `@media (min-width: 600px)` rules in `windows.css` and `components.css` (gutter, screen border, FAB offset) are unchanged. Between 600 and 640px on Windows 11, the chrome is still the 600px layout while navigation is already minimal. This is from source reading, not measured.
- Windows 10 navigation overlay: after Escape, focus remains on a nav item in the hidden pane instead of returning to the hamburger. This is pre-existing on HEAD (test C14). It is Windows 10, which is out of 1B scope, so it was not changed. It should be handled in a later Windows 10 decision.
- Not tested: a flyout opened inside the Windows 11 side panel (no such flow was found in the screens), RTL/LTR switching (the app is RTL only), reduced-motion variants beyond the seeded preference, and the Windows 11 `ContentDialog` standalone use.
- The test suite and results are in `/home/user/qa-tools` (`suite.mjs`, `results/`, `snap/`). They are outside the repo.

## 23. Phase 1 completion record (verified, Chromium only)

Status: Phase 1 is implemented and tested in headless Chromium. Nothing is committed; the working tree is the reviewable state. Verification is browser-based on Linux. It does not cover native Windows, Safari, Firefox or touch.

**Changes made after §22, all found by browser testing:**
1. **Back on a dirty side panel** (regression risk from `topOnly`). `handleOverlayPop` removes the top entry before calling its close, so a dirty panel that asked through Back would leave the stack while still open, and its Escape would stop working. The panel now passes a `guard` that shows the unsaved-changes dialog and vetoes the pop. Back on a clean panel still closes it. Tests B1–B5 pass. HEAD also passes them. The intermediate build was not reproduced, so the failure is established from source reading only.
2. **Enter on the default-focused dialog action (defect on HEAD).** On HEAD, the default focus was discard, so pressing Enter discarded the draft. Test G1–G2 confirm that the new default ("continue editing") keeps the draft. G3 confirms that Tab moves to discard only deliberately.
3. **Keyboard focus colour (Windows 11).** The shared `:focus-visible` rule drew the on-surface colour. Windows 11 now uses `--win-focus-ring` for the outer ring, keeping the two-tone structure. Measured: `rgb(0,95,184)` light and `rgb(96,205,255)` dark, matching the token. Windows 10 keeps on-surface.
4. **Expanded pane overlap at 1008–1199px (defect found in screenshots).** The shared `shell.css` reserves `--rail-w-expanded` only at `min-width: 1200px`. Windows 11 expands its 288px pane from 1008px, so content ran under the pane. A Windows 11-scoped rule now reserves the width from 1008px. Measured: the screen's right edge is 720px at 1008px, and 992px at 1280px. The shared 1200px rule is unchanged.
5. **1A regression** (see §21 correction): the `.ripple` copies were removed.

**Enter inside a form field:** the task form is a single-field form. Enter submits and saves the task. It does not discard, and it opens no dialog. This behaviour is identical on HEAD (E1 on all four designs). I kept it: it commits rather than discarding, and I did not change it on Windows 11 alone.

**Verified results (current build; tests in `/home/user/qa-tools`, outside the repo):**
- `tsc -b` passes. `npm run build` passes. There is no lint script, so no lint ran.
- suite.mjs (main): all Windows 11 behaviour checks pass. The only failure is C14 on Windows 10 (focus after closing the navigation overlay), which also fails on HEAD and is out of Phase 1 scope.
- suite2.mjs: 11 of 11 pass. Recorded values for Android, iPhone and Windows 10 are identical to HEAD (sheet Escape and Back, Enter submit, overflow matrix).
- suite3.mjs: 3 of 3 pass.
- Computed styles versus a clean HEAD run (16 snapshots, four designs × light/dark × Home and Homework): Windows 10, Android and iPhone show zero non-colour differences on Homework, and their Homework screenshots are byte-identical. On Home, only two clock-driven `width` values differ, and HEAD against HEAD reproduces them. Windows 11 differs only in colour (accent mapping).
- Horizontal overflow matrix: 160 cells (4 designs, 6 widths from 360 to 1280, 5 routes, light; 640 and 1280 dark). One cell overflows: Windows 10 at 360px on Messages (375px against 360px). **HEAD has the same cell.** It is outside Phase 1 scope because it is Windows 10.

**Breakpoint and layout measurements (Windows 11, settled after the 250ms pane transition):**
| Width | Mode | Pane | Screen right edge |
|---|---|---|---|
| 640 | minimal | 48px collapsed | 592 |
| 641 | compact | 48px collapsed | 593 |
| 1008 | expanded | 288px | 720 |
| 1009 | expanded | 288px | 721 |
| 1280 | expanded | 288px | 992 |

HEAD at 1008 and 1009 showed compact (`screenRight` 960 and 961), so this is a deliberate change from the new breakpoint.

**Screenshots:** `/home/user/qa-tools/shots/base/` (HEAD) and `/home/user/qa-tools/shots/new/` (current). Files: `settled-win11-light-homework-{640,641,1008,1009,1280}.png` (settled), and `win11-*` (taken right after load, which can show a mid-transition pane; use the settled files).

**Not applicable:** master–detail. The app has no list-and-detail layout. The only split is the Points score bar. Command-bar overflow: no horizontal overflow on any tested route or width. Vertical command-bar wrapping was not separately measured.

**Remaining risks and unverified behaviour:**
- Explicit `indigo` choice on Windows 11 also shows Windows blue (no preference flag). Container colours are approximations of the Fluent ramp, not checked on a Windows system.
- Windows 11 page-chrome `@media (min-width: 600px)` rules remain at 600px. Between 600 and 640px, the navigation is minimal while the chrome is still the 600px layout. Source-based, not measured.
- Windows 10: focus does not return to the hamburger after Escape (pre-existing); the Windows 10 overflow at 360px on Messages (pre-existing).
- The Back guard on a dirty panel is verified only in Chromium.
- The Win11 dialog scrim (z 65) now applies to every Windows 11 dialog. Only the dirty guard uses it in the current app.
- Not tested: native Windows, Safari/Firefox, touch, screen readers, RTL→LTR switching (the app is RTL only), a flyout inside the side panel (no such flow exists).

## 24. Windows 11 native design audit: Material remnants and iconography

Status: partial. The items below are verified unless marked open. Full Fluent conformance is not claimed.

### 24.1 Icon source and Segoe Fluent Icons

- Before this pass every platform drew icons from `lucide-react`, including Windows 11.
- Windows 11 now uses Segoe Fluent Icons glyphs for 32 lucide-to-glyph entries (verified codepoints, some shared) in `src/ds/win-glyphs.tsx`. Codepoints were taken from Microsoft Learn's glyph table (learn.microsoft.com/windows/apps/design/iconography/segoe-fluent-icons-font): Home e80f, Calendar e787, Memo e77c, Mail e715, Contact e77b, People e716, GlobalNavButton e700, Back e72b, Forward e72a, ChevronLeft e76b, ChevronRight e76c, ChevronDown e70d, CheckMark e73e, Cancel e711, Add e710, Delete e74d, Send e724, Attach e723, Flag e7c1, Pin e718, Megaphone e789, More e712, Search e721, Settings e713, Share e72d, Lock e72e, MapPin e707, ReadingList e7bc, Education e7be.
- Licence and distribution: Microsoft permits the font for design and development use, but not shipping it to other platforms. The font is therefore not bundled. It is used only where it is installed (Windows 11 ships it). Elsewhere the lucide icon renders.
- Detection is a canvas width heuristic, run once. It is unverified on a real Windows 11 device.
- Rendering: glyphs are text, so they are sized by `font-size` (default 16px, the Fluent text size) rather than by the SVG width rules that some screens use. The glyph path was NOT rendered: this sandbox has no Segoe Fluent Icons font. Only the fallback path was rendered and checked (19 lucide SVGs on Windows 11, 0 glyph spans, 0 page errors).
- Exception (open): lucide icons with no verified glyph remain on Windows 11. These include the panel-close icon, the notification and status icons (for example Info, Clock, Trophy, Warning-type icons), chat (MessageCircle maps to Mail as a stand-in), and sort (ArrowDownUp). The Fluent chat, clock, accept and sort codepoints are on later pages of the glyph table, which were not fetched.
- Windows 10: unchanged. It still uses lucide. MDL2 Assets mappings are NOT done. Verifying MDL2 codepoints against Microsoft's MDL2 table is the next step; the Fluent codepoints above are not used on Windows 10.

### 24.2 Material and Android remnants on the Windows 11 path

| Pattern | Where | Action in this pass | Status |
|---|---|---|---|
| Lucide line icons | Nav, title bar, back and menu buttons, `IconButton`, `EmptyState`, screen icons | Verified icons replaced with Segoe Fluent glyphs (§24.1) | Partly done |
| Expressive cookie and burst shapes (`Shape`) | Profile avatar, Grades hero, homework done-state, announcement icon, empty state | Win11: avatar (`cookie12`) is a circle (PersonPicture-like). Other shapes are 22/100 rounded squares. | Done (in `ui.tsx`) |
| Linear progress 4px pill | Schedule progress, lesson rows | Win11: 2px bar with square ends (`windows-11.css`) | Done, not visually verified |
| M3 switch with check glyph | Settings toggles | Already handled family-wide in `windows.css` (check hidden, 40×20 track). No change. | Retained |
| Extended FAB | Homework, Reports | Already a Fluent accent command button with a permanent label (`windows.css`). No change. | Retained (see 24.3) |
| Ripple (Material ink) | All `.ripple` controls | JS ink is Android-only. Win11 keeps a hover state layer (`::before`), which is a flat tint, not ink. | Retained |
| Round completion check (`CompleteCheck`) | Homework list | Not changed | Open: should become a square Fluent CheckBox |
| Ring (determinate circle) | Attendance, homework detail | Not changed | Open: see 24.3 |
| Tabs with M3 indicator, `FilterChip` | Homework filters, Messages filters | Not changed | Open: SelectorBar for section switching |
| `md-sys-*` token names | Everywhere | Token names only. Win11 values are Fluent colours in `windows-11.css`. | Retained, name debt |

### 24.3 Components without a direct WinUI 3 equivalent

1. **Determinate `Ring` (Attendance, homework step ring).** WinUI 3 has ProgressRing, which is indeterminate only. Recommendation: keep the custom ring, but use a 2px stroke with butt caps on Windows 11. Essential: no. Decorative with a data value.
2. **Floating action button (Homework, Reports).** Fluent has no floating action buttons. Recommendation: move the "new" action into the title bar command bar as an accent button. The current accent button is in the right place for now. Essential: yes (create action).
3. **Round completion check (`CompleteCheck`).** Recommendation: a square Fluent CheckBox (20px, 4px radius). Essential: yes (completion state).
4. **Expressive cookie shapes.** No Fluent equivalent. Only avatars keep a circle. Removal is the recommendation. Essential: no (decorative).
5. **Wavy progress.** Material 3 Expressive only. Not used on Windows 11. Essential: no.

### 24.4 Verification in this pass

- `npx tsc -b`: passed.
- `npm run build`: passed.
- `suite2.mjs` on the new build: 11 checks, 0 failed.
- Icon probe (`icons.mjs`): Windows 11, Windows 10, Android and iOS render with 0 page errors. Windows 11 uses the lucide fallback. Windows 10 is unchanged.
- Not run: `suite.mjs` and `suite3.mjs` on this build, the computed-style diffs against HEAD for Windows 10, Android and iOS, dark theme, LTR, and the keyboard navigation checks for the new glyph spans. The glyph rendering path is unverified.

### 24.5 Files changed in this pass

- `src/ds/win-glyphs.tsx` (new): verified Fluent codepoints, font detection, `winGlyph()` wrapper with lucide fallback.
- `src/components/ui.tsx`: `usePlatformIcon` (Windows 11 glyphs), `platformGlyph()`, `EmptyState` (Windows 11 glyphs), `Shape` (Windows 11 shape rules).
- `src/ds/shells/windows.tsx`: nav icons, menu, back and breadcrumb separator use `platformGlyph`.
- `src/styles/ds/windows-11.css`: `.win-glyph` host rules and 2px `.lin-progress` (Windows 11 scope only).
- `docs/windows-11-design-architecture.md`: this section.

## 15. Implementation record: Material remnants, icons, breakpoints, accent, Enter, RTL

This section records what was implemented, what was verified, and what remains. It supersedes earlier "planned" wording where they conflict. Android, iPhone and Windows 10 are unchanged except where stated.

### 15.1 Material remnants found and their treatment (Windows 11 path)

| Remnant | Where | Treatment | Status |
|---|---|---|---|
| Create action as a Material FAB | Homework, Reports (`.fab`, `!ios`) | Windows 11 moves it into the title-bar command area as a Fluent accent button (`.btn-filled.win-command-create`, 32px, 4px radius). The FAB is not rendered on Windows 11. Android keeps its FAB. iPhone keeps `primary`. | Done. Rendered and tested. |
| `.fab` offset bands | `windows-11.css` | Windows 11 has its own offsets (≤640 space-4; ≥641 space-6, safe area). Not dependent on the shared 600px rule. The FAB rules are now dormant on Windows 11 because no FAB renders there. The `right:` rule at line ~522 is also dormant. | Done. |
| Circular completion checkbox | `CompleteCheck` (`.check` 48px circle, `.check-ring`) | Windows 11: 32px hit area with 4px radius. The inline SVG is replaced by the Fluent CheckMark glyph (lucide `Check` fallback). Android and iPhone keep the inline path. | Done. Fallback rendered; glyph not visually verified (see 15.6). |
| Round determinate progress ring | `Ring` (round caps, 6px stroke) | Windows 11: stroke capped at 4px with flat (`butt`) caps. The dash geometry is adjusted for flat caps. Other designs keep round caps and the original markup. | Done. Rendered at the code level; not screenshotted. |
| M3 tabs (`.tabs`, `.tab`, `.tab-indicator`) | `windows.css` (shared Windows family) | Fluent pivot-style text tabs with a 3px indicator and 4px radius, already in place. Windows 10 uses the same rules. | Retained as shared Windows geometry. Not changed in this pass. |
| FilterChip (`.chip`) | `windows.css` | Fluent-style toggle: 4px radius, accent fill when selected, no check mark. Chips use `aria-pressed`. | Retained as shared Windows geometry. |
| Lin-progress 4px | `windows-11.css` | 2px track, no radius. | Done (earlier). |
| `md-sys-*` token names | Throughout | Windows 11 remaps the token values to Fluent colours. The names are still Material. Renaming them is a broad change and is deferred. | Remaining. Documented as a naming remnant. |
| Ripple state layer (`.ripple`) | Shared | Still present on Windows 11 as a hover/pressed state layer. It is not a Fluent pattern. Not removed in this pass because removal touches shared markup. | Remaining. |
| Profile `family === 'material'` branch | `Profile.tsx` (haptics toggle) | Intentionally platform-specific. Haptics only fire on Android (`haptic()` in `store.ts`). Windows 11 is in the `windows` family, so it does not see the toggle. | Verified by code path. No leak. |

### 15.2 Icon wiring and exceptions

- **Wiring.** `src/ds/icons.tsx` is generated from all 102 lucide value imports in `src/`. Each export is a component with the lucide props contract. It resolves at render time: Windows 11 → Fluent glyph, Windows 10 → MDL2 glyph, anything else → the raw lucide icon. The raw icon is recoverable with `rawOf()` (`glyph-font.tsx`). `iosIcon` and `usePlatformIcon` unwrap before identity comparisons.
- **Verification of wiring.** Markup and computed-style comparisons against the Phase 1 baseline: Android and iPhone home/Reports/Profile DOM are identical (only random clip IDs differ). Windows 10 home DOM is identical, since the MDL2 font is absent here.
- **Fluent map** (`win-glyphs.tsx`): only codepoints verified in the Microsoft Segoe Fluent Icons table are used. Verified entries include E80F Home, E787 Calendar, E77C Memo, E8BD Message, E715 Mail, E77B Contact, E716 People, E700 GlobalNavButton, E72B/E72A Back/Forward, E76B/E76C chevrons, E70D ChevronDown, E73E CheckMark, E8FB Accept, E930 Completed, E711 Cancel, E710 Add, E70F Edit, E74D Delete, E724 Send, E723 Attach, E7C1 Flag, E718 Pin, E789 Megaphone, E712 More, E721 Search, E713 Settings, E72D Share, E72E Lock, E707 MapPin, E7BE Education, E8CB Sort, E89F ClosePane, E917 Clock, E916 Stopwatch, E946 Info, E734 FavoriteStar, E774 Globe, E7C3 Page, E7A7 Undo.
- **MDL2 map** (`win10-glyphs.tsx`): only codepoints verified in the MDL2 table. Windows 10 does not use Fluent codepoints. Clock and Trophy have no verified MDL2 codepoint and fall back to lucide.
- **Mapped counts.** Fluent: 45 icons mapped. MDL2: 45 icons mapped. Both maps are exact lists in `win-glyphs.tsx` and `win10-glyphs.tsx`.
- **Unmapped on Windows 11 (lucide fallback).** 63 icons, because no verified codepoint exists in the checked ranges: Bell, BellRing, BookHeart, BookMarked, BookOpen, BookOpenCheck, CalendarCheck, CalendarClock, CalendarOff, CalendarPlus, CalendarRange, ClipboardList, Clock3, Coffee, Crown, Download, Dumbbell, EllipsisVertical, Eye, Feather, FileCheck2, FileClock, Flame, FlaskConical, HeartHandshake, ImageIcon, Inbox, Landmark, Languages, Laptop, LayoutGrid, ListChecks, LocateFixed, MailOpen, MailWarning, Medal, Moon, MoonStar, Palette, Palmtree, PanelRight, PanelRightClose, PenLine, Repeat, RotateCcw, Rows3, SearchX, Shield, ShieldCheck, Sigma, Smartphone, Sparkles, Sun, SunMoon, Sunrise, Target, TrendingDown, TrendingUp, Trophy, Type, Vibrate, WifiOff, Wrench.
- **Unmapped on Windows 10 (lucide fallback).** 63 icons: the Windows 11 list above with the exception of BookOpen (mapped to MDL2 E7BC ReadingList) and with Clock added (no verified MDL2 codepoint).
- **EllipsisVertical** has no glyph entry. `usePlatformIcon` converts it to Ellipsis (More, E712) for IconButton on Windows, so the overflow button shows the Fluent glyph. A bare `<EllipsisVertical>` outside IconButton would still render lucide.
- **Exception rationale.** Each is a missing verified codepoint, not a claimed equivalence. Completing these needs further reads of the Fluent table (chunks 14+) and the MDL2 table (chunks 11–27). That work is not done.
- **Known semantic approximations.** Undo2 → Undo (E7A7) and GraduationCap → Education (E7BE) are the closest verified glyphs. The lucide originals differ slightly in shape.

### 15.3 Windows 11 and Windows 10 glyph fonts: licence and provenance

- **Segoe Fluent Icons** (Windows 11) and **Segoe MDL2 Assets** (Windows 10) are Microsoft fonts. **No font file is bundled.** The Fluent licence does not permit shipping the font to other platforms, so the app only uses it when the user already has it.
- **Detection** (`glyph-font.tsx`). A canvas width test measures three probe strings (PUA codepoints) against a non-existent family across three generic fallbacks. The font counts as present only if every probe differs from every fallback. Detection is cached per family. A CSS `font-family` declaration alone is never trusted.
- **Fallback.** Without the font, every glyph icon renders its lucide icon, with all props forwarded unchanged.
- **Consequence.** In this sandbox neither font is installed, so every Windows icon renders its lucide fallback. The glyph path has not been rendered on any machine.

### 15.4 Platform differences (summary)

| Area | Windows 11 | Windows 10 | Android / iPhone |
|---|---|---|---|
| Create action (Homework, Reports) | Title-bar accent button, no FAB | Unchanged (FAB) | Android: FAB; iPhone: primary bar button |
| Icons | Fluent glyph where verified and installed; lucide otherwise | MDL2 glyph where verified and installed; lucide otherwise | lucide (unchanged markup) |
| Gutter | 16px ≤640; 32px ≥641 | 32px ≥600 (unchanged) | unchanged |
| Screen border | none ≤640; layer border ≥641 | layer border ≥600 (unchanged) | unchanged |
| Completion check | 32px, 4px radius, Fluent glyph | unchanged | unchanged |
| Progress ring | 4px, flat caps | unchanged | unchanged |
| Accent default | Windows blue `#005fb8` (light) / `#60cdff` (dark) when not user-chosen | unchanged | unchanged |

### 15.5 Breakpoints, navigation and RTL (Windows 11)

Measured in the rendered app (Chromium, light and dark themes):

| Width | Band | Pane | Rail / pane geometry | Gutter | Screen border | Overflow |
|---|---|---|---|---|---|---|
| 600 | Small | hidden, hamburger opens overlay | off-screen (translateX) | 16px | none | 0 |
| 640 | Small | hidden | off-screen | 16px | none | 0 |
| 641 | Medium | compact rail | 48px, left | 32px | 1px left | 0 |
| 1008 | Large | expanded pane (pref-driven) | 288px, left | 32px | 1px left | 0 |
| 1009 | Large | expanded pane | 288px, left | 32px | 1px left | 0 |

- The Windows 11 band rules now live in `windows-11.css` and are not inherited from shared 600px rules. The shared 600px gutter, border, and `.screen` rules are scoped to `html[data-ds='windows-10']`, so Windows 10 is unchanged.
- **Navigation side.** The pane is always physically on the left under `dir="rtl"`: `.win-nav { left: 0; direction: ltr }`, with its labels kept as RTL. Forcing `dir="ltr"` at runtime leaves the pane on the left.
- **RTL content.** The document stays `dir="rtl"`. Persian text, form layout and reading order are unchanged. The title bar is LTR-structured, with the title in RTL.
- **Not yet audited in the rendered app:** flyout placement by available space (flyouts still use the shared overlay placement), breadcrumbs (none rendered on these screens), and keyboard order across the pane in RTL. These are listed as remaining in 15.7.

### 15.6 Accent migration

- `prefs.accentChosen` is set to `true` only when the user picks an accent in Profile. The default seed is `indigo` with `accentChosen: false`.
- Windows 11 remaps only `data-accent='indigo'` with `data-accent-source='default'` to Windows blue. An explicit indigo stays indigo, and other accents are unchanged.
- **Migration.** A saved preference without `accentChosen` is inferred on load: any non-indigo accent is treated as chosen. An indigo accent in an old save cannot be distinguished from the default, so it migrates to the default (Windows blue on Windows 11). This is a known, documented limitation. The inference is deterministic and is not written back until the user changes the accent.
- Tested: default → Windows blue; explicit indigo → indigo; explicit teal → teal; legacy teal → chosen; invalid accent → default; Windows 10 is not remapped.

### 15.7 Enter-key behaviour

- No global Enter handling exists, and none was added.
- The Homework create form submits on Enter. An empty title is ignored, so Enter does nothing.
- The unsaved-changes dialog's default focus is the safe action ("ادامهٔ ویرایش"). Enter on that action keeps the panel open and the text intact. Enter cannot discard. Discarding needs Tab to the destructive action, then Enter.
- Escape on a dirty panel opens the dialog instead of closing the panel.

### 15.8 Verification and limitations

**Verified in the sandbox (Chromium, Playwright, this build):**
- Typecheck (`tsc -b`) and production build (`vite build`) pass.
- Suite 1: 58 pass, 1 fail. The failure (C14, Windows 10 hamburger focus returning after Escape) also fails on the Phase 1 baseline. It is pre-existing. Two assertions (C2, C12) were updated: they expected focus to return to a `fab` element. Focus now correctly returns to the Windows 11 command button, which is the opener. The assertion now accepts either class; the behaviour is unchanged.
- Suite 2: 11 pass, 0 fail. Suite 3: 3 pass, 0 fail.
- Markup comparison: Android, iPhone and Windows 10 DOM match the baseline.
- Computed-style comparison: Android and iPhone show only 1–2 element differences in some routes, which is within the self-comparison noise (the baseline compared with itself also differs by 1 element). One Windows 10 Schedule dark case differs in 5 elements. This was not isolated; it is above the self-comparison noise and needs a follow-up look.
- Accent and Enter checks: 19/19 pass on two consecutive runs (`s5/accent-enter.mjs`).
- Shell geometry at 600/640/641/1008/1009, light and dark, and LTR forced: as in 15.5. Screenshots captured for each case.

**Not verified:**
- Glyph rendering of Segoe Fluent Icons or MDL2. Neither font is present, so only the lucide fallback has been rendered. Detection and fallback logic were checked by code path, not by a font-present test.
- Native Windows 10 or Windows 11 rendering, input, DPI, or font metrics. None has been tested.
- Screen-reader output for the command-bar button and the glyph spans.
- Flyout placement by available space in RTL, and keyboard order across the pane in RTL, beyond the existing suites.

### 15.9 Remaining work

1. Read further chunks of the Fluent (14+) and MDL2 (11–27) tables and extend the maps only with verified entries. Trophy stays unverified until found.
2. Replace the remaining `md-sys-*` names in Windows 11 styles with Fluent-named tokens (a rename, not a value change).
3. Decide whether to remove the shared `.ripple` state layer on Windows 11 or keep it as a documented retention.
4. Audit flyout placement in RTL by available space.
5. Investigate the Windows 10 Schedule dark computed-style difference (5 elements).
6. Test on actual Windows 10 and Windows 11 machines with and without the icon fonts installed.

## 15.10 Interaction and motion redesign (Windows 11)

Status: implemented and tested in the web build. Not verified on native Windows 11 or WinUI 3.

### Root causes
- Windows 11 reused Material motion. Local `mp.spring()` calls resolved to Material springs, several underdamped, so controls bounced.
- `playful` was `true` for Windows 11, so Homework and Profile rotated on state change (a Material check "pop").
- Messages, Grades, Announcements and Home imported `listStagger`/`listItem` directly and bypassed the profile.
- The screen tab transition slid 28 px on y (a Material shared-axis remnant).
- The nav pill used a Material spring hard-coded in the shell.
- `--ease-spring` (a `linear()` spring with overshoot) was shared by all skins.
- Status pulses (Schedule live dot, skeleton) were Android "alive" effects.
- Windows 11 nav had no arrow-key movement inside the pane.

### Motion system (`src/ds/motion.ts`, `WIN11_MOTION`)
| Token | Value | Use |
|---|---|---|
| durFast | 0.10 s | exits, scrim out |
| durShort | 0.15 s | fades |
| durNormal | 0.20 s | flyouts, list items, springs (tween) |
| durMedium | 0.25 s | sheets, dialogs, screens, snack |
| decelerate | cubic-bezier(0,0,0,1) | entrances |
| accelerate | cubic-bezier(0.7,0,1,0.5) | exits |
| standard | cubic-bezier(0.8,0,0.2,1) | in-place fades |
| pointToPoint | cubic-bezier(0.1,0.9,0.2,1) | connected flight, snack, `--ease-spring` on Win11 |

Rules: no overshoot; `mp.spring(s, d)` returns a 0.2 s decelerate tween on Windows 11; `playful: false`; `swatchTurn: 0`; screen tab transitions fade only; list stagger 15 ms; transform and opacity only. Reduced motion is honoured globally by `MotionConfig` and by `connectedAllowed()`.

### Material remnants removed from the Windows 11 path
- Material springs (all `mp.spring` call sites now tween): removed.
- Playful rotate (Homework celebrate, Profile swatch): removed.
- Shared-axis y-slide for tabs: replaced by fade.
- Direct `listStagger`/`listItem` imports in Messages, Grades, Announcements, Home: replaced by `useMotionProfile().list`.
- `--ease-spring` overshoot: re-pointed to the point-to-point curve on Windows 11 only.
- Schedule live-dot pulse and skeleton pulse: static on Windows 11.

### Material remnants retained (Windows 11), and why
- `.ripple` class: on Windows it is an opacity-only hover/focus state layer. `ripple-wave` is hidden. `installRipple` is Android-only. There is no ink animation.
- `WavyProgress`: Windows 11 uses the linear bar (the wave renders only for the Material family).
- `wave-shift` and `ripple-in`: Material-only keyframes, unused on Windows 11.
- `AnimatePresence mode="wait"` in `App.tsx`: exit then enter runs in sequence. Windows 11 exit is 0.1 s, so the gap is short. Kept, and documented.

### Navigation state model (Windows 11, `src/ds/shells/windows.tsx`)
- Expanded (≥1008 px): 288 px left pane, persisted as `winPaneExpanded`.
- Compact (641–1007 px): 48 px left rail, layer border, 32 px gutter. The pane is not persisted.
- Minimal (≤640 px): pane hidden off-screen. The hamburger opens it as a modal overlay with a scrim, Tab trapping, Escape, and focus restored to the hamburger (`useOverlay`).
- Left-permanent in RTL. Document direction stays `dir="rtl"`; the shell is not mirrored.
- Keyboard: ArrowDown/ArrowUp move with wrap, Home/End jump to the ends, among visible `.win-nav-item`s. Hidden rail items carry `tabindex=-1` and are skipped. Windows 10 keeps Tab-only order.
- Selected indicator: the `win-pill` `layoutId` uses the profile spring (tween on Windows 11).

### Connected transition (web approximation, not a WinUI ConnectedAnimation)
- Pair: Messages class-thread row subject tile → Thread header subject tile. Reason: the same subject identity moves from list to detail. Homework rows have no tile, so they are not used.
- Mechanics (`src/lib/connected.ts`): the source records its rectangle and a clone on click. The destination takes the record on mount and flies the clone with WAAPI (transform only, 300 ms, point-to-point curve). The destination is hidden only during the flight.
- Gating: Windows 11 only; skipped under reduced motion; no flight for a missing source or target or a zero-size rectangle.
- Safety: one pending record (latest wins); 1.2 s expiry; key match; cancel and restore on unmount; the clone is removed on finish and cancel (no pointer-blocking layer).
- Direct route entry: no record, no flight, no error.

### Accessibility
- Visible focus on `:focus-visible`; overlay focus restored; Escape closes overlay.
- No invisible pointer-blocking layers after overlay close (checked via `elementFromPoint`).

### Tests
- `s6/redesign-checks.mjs`: 11/11 PASS (nav roving on Win11 and absent on Win10; connected flight appears and is cleaned up; reduced motion skips; Win10 has no flight; direct entry; overlay Escape and focus restore).
- Build: `npx tsc -b` exit 0; `npx vite build` exit 0.
- Existing suites (final run): suite1 58 PASS / 1 FAIL (C14, pre-existing, Windows 10 overlay Escape focus); suite2 11/11; suite3 3/3.
- Isolation: markup-diff vs `/tmp/before` build: Android, iPhone and Windows 10 (5 routes each) all identical. Computed styles: 36/36 non-Windows-11 element sets identical. Windows 11 differs as intended.

### Known issues and limitations
- The flight was checked by element presence and cleanup, not by pixel geometry. One 70 ms capture showed a blank content area during route change; I did not finish diagnosing that frame.
- Overlay screenshot shows faint decorative blobs in the Win11 pane background; not investigated.
- Connected transition and flight duration are web-only; no native WinUI comparison.
- Native Windows 11 hardware verification is still required (font rendering, Segoe Fluent glyphs, real motion timing, high-contrast mode).

## 15.11 Review pass: blank frame, blobs, connected geometry, navigation, consistency

### 15.11.1 Blank navigation frame: diagnosed and fixed
- **Evidence.** Per-frame sampling (`qa-tools/s7/frames-detail.mjs`, `chain.mjs`) after a class-thread click, Windows 11, motion on. The outgoing list stayed in the DOM until the swap, and the incoming wrapper started at opacity 0 and needed about 150 ms to become visible. The content area was therefore empty for part of the transition. No long tasks were recorded. The earlier 70 ms screenshot was a real defect, not an intermediate frame.
- **Cause.** `AnimatePresence mode="wait"` mounts the incoming page only after the outgoing exit completes. The connected clone was created only when the destination mounted, so the source tile disappeared before any flight existed.
- **Fix.**
  - Windows 11 uses `mode="popLayout"` (`MotionProfile.pageMode`). The incoming page mounts immediately while the outgoing page fades out. Android, iPhone and Windows 10 keep `wait`.
  - Windows 11 page changes fade only (150 ms, standard curve). No scale or slide, because a scale moved the destination tile during the flight and caused a jump on settle.
  - The connected clone is created at click time and stays at the source rectangle until the destination mounts.
  - Routing: a pending clone is removed only when the route moves to a different path (`discardPendingUnlessFor`). A path-based rule was needed because lazy destinations mount in a later commit.
- **Measured after the fix** (`s7/geometry.mjs`, every frame): the wrapper opacity sum stays at or above about 0.59 during the crossfade. The clone starts exactly at the source rectangle and ends exactly on the destination rectangle. The destination is hidden only during the flight, and visibility is restored afterwards. The hold at the source before the flight is about 40 ms with the hover prefetch, down from about 140 ms.

### 15.11.2 Decorative blobs: removed
- **Source.** The soft blotches were the Windows 11 Mica gradients (`body::before`, a radial tint from the accent and tertiary colours) seen through the overlay pane's translucent background with `backdrop-filter: blur(30px)`. The rule lives in the shared `windows.css`, which Windows 10 also uses.
- **Decision.** Remove. A translucent blurred overlay has no Windows desktop meaning here, and the blotches were not an intended material. The overlay is now solid (`--md-sys-surface`) with no backdrop filter, under `html[data-ds='windows-11']` only. Windows 10 keeps its rule.
- **Verified** in rendered light and dark (`shots/redesign/overlay-*-after.png`). Computed background is `rgb(243,243,243)` light and `rgb(32,32,32)` dark, with `backdrop-filter: none`.
- **Not changed.** Flyouts (`.win-flyout`) and the menu and snackbar keep a 0.94 translucent surface with a blur. This is a restrained approximation of Acrylic and was not a visible defect in the rendered review. It is documented as an acrylic-inspired web approximation, not a native material.

### 15.11.3 Connected transition: geometry verified visually
- **Verified.** Per-frame geometry shows the clone starting at source `[1188,253,48,48]` and ending at destination `[1212,54,40,40]`, with the destination restored afterwards. Paused WAAPI screenshots at 90 ms and 150 ms (`shots/flight/paused-*.png`) show the tile mid-flight with its rounded corners and glyph intact, the title and page content still visible, and no clipping.
- **Stacking.** The clone is `position: fixed` on `body` with `z-index: 50`, `pointer-events: none`, and computed styles copied inline, so it renders the same outside its original CSS context.
- **Limits.** The flight is transform-only and approximates WinUI's ConnectedAnimation. It is not native. Scaling the tile scales its text and icon, which is acceptable for a square tile at this size.

### 15.11.4 NavigationView behaviour: tested (49/49)
`qa-tools/s7/nav-checks.mjs`, assertions on the rendered DOM and computed styles:
- **Breakpoints.** Minimal at 640; compact at 641 and 1007; expanded at 1008, 1024, 1366 and 1920. The pane is on the left (`left: 0`) in compact and expanded. In minimal the pane is hidden (`visibility: hidden`, off-canvas to the left in RTL). `dir="rtl"` is preserved at every width.
- **Overlap.** The page container (`.screen`) starts at 48 px in compact and 288 px in expanded, with no overlap at any tested width.
- **Tooltips.** Every compact item has an `aria-label` and a `title`.
- **Overlay.** Opens with focus inside the pane. Tab is trapped (12 of 12 presses stay inside). Escape closes it and restores focus to the hamburger. An outside click closes it and removes the scrim. Choosing a route navigates and closes it.
- **Keyboard.** ArrowDown, ArrowUp, End and Home move correctly. Home lands on the pane toggle, the first item in the pane. Rail items hidden in minimal mode carry `tabindex=-1` and are skipped.
- **Persistence.** The expanded preference survives navigation and a resize down and back up. Overlay state is not persisted.
- **Visual states.** The selected item shows an indicator pill (`rgb(0,95,184)`, 3 px wide). Idle items show none. Hover changes the background. Keyboard focus shows a 3 px solid ring.
- **Reduced motion.** No transform animation runs. Opacity-only page fades (150 ms) are kept, and this is a documented choice.

**Intentional differences from Microsoft NavigationView**
- Windows 11 NavigationView uses a native overlay with Acrylic and light dismiss. Here the overlay is a solid pane, for the reason given in 15.11.2.
- The toggle is part of the arrow-key roving order. In WinUI the pane toggle sits in its own position.
- Compact mode uses a 48 px rail, which matches the compact pane width of WinUI NavigationView. Its icon and item sizing are web-approximated and not verified against native metrics.
- Focus is rendered by CSS. Its visual weight is not identical to native Windows 11 focus visuals.

### 15.11.5 Transition edge cases: tested (11/11)
`qa-tools/s7/transition-checks.mjs`. Each case asserts the end state: no leftover clone, destination visible, content present.
- Normal click.
- Rapid double click on one row.
- Two different rows clicked in quick succession.
- Browser Back during the flight.
- Navigating to another tab mid-flight.
- Direct entry to a thread URL.
- Back then Forward.
- Reduced motion (no clone created).
- Windows 10 (no clone).
- Android (no clone).

### 15.11.6 Fluent consistency review: partial
- **Reviewed in rendered output:** Homework (expanded, light), Profile (expanded, light), Reports (expanded, dark, including the empty state and the breadcrumb). Every route was captured in expanded light, expanded dark and compact light (`shots/review/`) with no horizontal overflow.
- **Observed:** Command bars sit at the top end. Filter pills and cards are consistent. Dark mode uses the Windows accent. Iconography uses the lucide fallback, not Segoe Fluent glyphs, because the Fluent font is unverified in this environment.
- **Not yet reviewed in detail:** Messages, Thread, Schedule, Grades, Announcements, and dialogs, flyouts and tooltips across routes. Those captures exist but were not inspected. This review is therefore not complete.
- **Not changed in this pass:** No new animation was added. The only motion change was the removal of the scale on page changes.

### 15.11.7 Regression results (final run, current build)
| Check | Result |
|---|---|
| `npx tsc -b` | exit 0 |
| `npx vite build` | exit 0 |
| suite1 (`suite.mjs`) | 58 PASS / 1 FAIL. C14 (Windows 10 overlay Escape focus) pre-existing, unchanged |
| suite2 | 11 / 11 |
| suite3 | 3 / 3 |
| `s6/redesign-checks.mjs` | 11 / 11 |
| `s7/nav-checks.mjs` | 49 / 49 |
| `s7/transition-checks.mjs` | 11 / 11 |
| Markup vs baseline (`/tmp/before`), Android, iPhone, Windows 10 (15 routes) | 15 / 15 identical |
| Computed styles vs baseline, non-Windows-11 (36 sets) | 33 / 36. Three single-element differences (iPhone `/profile` dark, Windows 10 `/reports` light and dark). Self-compare of the current build also shows the Windows 10 `/reports` pair, so those are timing noise. The iPhone `/profile` element is the animated swatch and is unresolved. |

### 15.11.8 Remaining limitations
- The connected flight is a web approximation, verified in Chromium only.
- The Fluent consistency review (15.11.6) is incomplete for several routes and for dialogs, flyouts and tooltips.
- The iPhone `/profile` dark single-element difference is not attributed. It may be the animated swatch captured at a different spring position.
- Overlay and flyout blur remain Acrylic-style approximations in the shared CSS for flyouts and menus.
- Focus ring rendering is CSS, not native.

### 15.11.9 Requires Windows hardware verification
- Real Windows 11 rendering of Segoe Fluent glyphs (licence and font path unverified here).
- Connected-transition timing and smoothness at real frame rates.
- Narrator and NVDA behaviour for the nav overlay, focus restoration and the roving order.
- High-contrast mode, DPI scaling at 125% and 150%, and touch input for the overlay.
- Native Acrylic and Mica rendering, which the web cannot reproduce.

## 15.12 Final review follow-up: comparison investigation, iconography, review status

### 15.12.1 iPhone `/profile` dark: not reproduced; not attributed to these changes
- **Earlier observation.** One element (the animated colour swatch) differed in one `computed.mjs` run and not in the self-compare.
- **Controlled reproduction** (`qa-tools/s8/style-diff.mjs`, computed styles of every element, ten properties, baseline `/tmp/before` vs current, three runs each):
  - Settled 1500 ms with reduced motion: 0 differing elements in all three runs. The baseline's own noise floor is 0.
  - Early capture 150 ms with motion on: 0 differing elements in all three runs.
- **Conclusion.** Not reproducible under either controlled condition. The earlier value was captured mid-spring on the swatch, so it reflects timing and animation state, not a regression. No iPhone behaviour was changed.

### 15.12.2 Windows 10 `/reports`: confirmed timing noise
- Light and dark, each under both settled-with-reduced-motion and early-with-motion conditions, three runs each: 0 differing elements in all 12 captures.
- The two earlier single-element differences (light and dark) do not reproduce, and the self-compare was already showing them. They are timing noise.

### 15.12.3 Iconography: fallback verified, native glyphs not verified
- **Verified:** the lucide fallback renders in the Windows 11 path (rendered output, earlier passes). The mapping tables (Fluent and MDL2) are generated from source and are unchanged in this pass.
- **Not verified:** Segoe Fluent Icons and Segoe MDL2 Assets are not installed in this environment. Native glyph rendering has not been visually verified. Glyph codepoints were checked against Microsoft Learn charts (section 15.9), not against rendered glyphs.
- **Licence:** Segoe Fluent Icons is not bundled and is not allowed to ship to other platforms. Runtime detection is the only path, unchanged.

### 15.12.4 Visual review status (not complete)
- **Inspected in rendered output (light, expanded):** Messages list, Thread conversation, Grades, Homework, Profile, Reports (light and dark, including the empty state).
- **Observations from those captures:**
  - Page headers use the title and breadcrumb pattern. Command placement is consistent (a kebab at the start of the content area on Messages and Thread).
  - Grades uses teal progress bars. These are subject colours, not the Windows accent. Left unchanged.
  - Lists and cards follow Fluent spacing; subject tiles use the existing subject palette.
- **Not inspected in this pass:** Schedule, Announcements, and all dialogs, flyouts, menus, tooltips and overlays on Messages, Thread, Schedule, Grades and Announcements. Captures for the screens exist; the overlay captures were not made.
- **Not changed in this pass.** No new design fixes were made after the earlier pass, so the review is not complete.

### 15.12.5 Final verification (run on the current build; no source changed since the last full run)
- `npx tsc -b`: exit 0. `npx vite build`: exit 0.
- suite1: 58 PASS, 1 FAIL (C14, pre-existing; baseline comparison still supports the classification). suite2: 11/11. suite3: 3/3.
- `s6/redesign-checks.mjs`: 11/11. `s7/nav-checks.mjs`: 49/49. `s7/transition-checks.mjs`: 11/11.
- Markup vs baseline, Android, iPhone and Windows 10: 15/15 identical. Computed styles vs baseline: see 15.12.1 and 15.12.2.

### 15.12.6 Still open
- Complete the Fluent review of Schedule, Announcements, and all overlays on the listed screens. Capture the overlays first (dialog, flyout, tooltip, menu).
- Verify the connected-transition frame sequence once more after any further change.
- Native Windows hardware verification (see 15.11.9).

### 15.13 Visual review pass: Schedule, Announcements and overlays (browser)

Scope: Win11, expanded 1280×800, light and dark, RTL Persian, left-permanent nav. Probe: `qa-tools/s9/overlays.mjs` (opens each reachable header or content trigger, captures the open state, checks viewport containment, presses Escape, checks focus return). Raw results: `qa-tools/results/overlays.json`; screenshots: `qa-tools/shots/overlays/`.

Pages inspected as rendered output:
- Schedule (expanded light): segmented Daily/Weekly control, day strip with the selected day in Windows blue, timeline cards and break rows. Consistent with Fluent. Dark mode and the "classes finished" side panel were captured.
- Announcements (expanded light): breadcrumb title, filter pills, pinned and unread cards, category chips, icon-only mark-all-read command. Consistent. Dark mode was captured.

Overlays opened and captured:
- Messages: "more options" flyout (anchored under the trigger, inside viewport). Light and dark. Escape closes it and returns focus to the trigger.
- Thread: channel-members side panel (right edge, full height, scrim, Escape closes, focus returns). Light and dark.
- Thread: "more options" flyout. Light and dark. Escape closes it and returns focus.
- Schedule: "classes finished" side panel. Light and dark, captured. Escape closes it.
- Grades and Announcements: no popup, flyout, dialog or menu trigger is reachable from the header or content area. Recorded as "not applicable", not as tested-pass.
- Not covered by this probe: conversation context menu (right-click), dirty-guard dialog, teaching tip, tooltips, nav overlay in compact width. These need a dedicated probe. They are not claimed as verified in this pass.

Probe artefact (not a defect): the first probe run showed a blue outline on the Thread members panel. A real mouse click on the trigger shows `outline-style: none` and `:focus-visible` false (`s9/panel-mouse.mjs`). The outline came from the probe's programmatic `focus()`. Keyboard-opened overlays are expected to show a focus ring on their first focusable element.

Superseded by 15.14: the findings below were later re-checked in the final pass, which fixed defects (see 15.14).

> Final state: see section 15.14.


### 15.14 Final state (supersedes 15.10 and 15.13 where they differ)

All results below are from runs in this pass against the current working tree (not committed). Baseline is `/tmp/before` on port 4190; current is port 4180. Nothing was tested on native Windows.

#### Defects found and fixed in this pass
1. **Overflow-menu icon remap broken (all Windows designs).** `usePlatformIcon` compared the raw lucide icon with the `EllipsisVertical` platform wrapper, so the horizontal "more" remap never ran. Windows 10 Messages changed from `ellipsis` to `ellipsis-vertical`, and Windows 11 overflow buttons were vertical instead of horizontal. Fixed by comparing raw icons on both sides (`src/components/ui.tsx`). Windows 10 now matches the baseline; Windows 11 overflow is horizontal again.
2. **Breadcrumb ancestor typography flat.** `.win-crumb` used the page-title size, so the parent crumb competed with the current title. Now `--type-body-l`, scoped to `html[data-ds='windows-11']`.
3. **Selected filter chip used a Material check glyph.** Win11 toggle buttons show the checked state through the filled style only. The check is now hidden on Windows 11 (`FilterChip`, `useDesignSystem() === 'windows-11'`). Android, iOS and Windows 10 are unchanged.
4. **Text field is M3 filled.** Partially fixed in CSS (Windows 11 only): 4 px radius, 1 px control stroke, 2 px accent underline on focus, non-filled background. Remaining deviation below.

#### Audit items: status
| Item | Status | Evidence / reason |
|---|---|---|
| WavyProgress | Resolved (code path) | `WavyProgress` routes non-material families to `LinearProgress`. Win11 never renders the wavy path. Not separately screenshot-checked in this pass. |
| Tabs | Partially resolved | Sliding underline indicator reads as Fluent in render (Messages). The shared `.tab ripple` state layer still applies on Win11 (see open item A). |
| FilterChip | Partially resolved | Check glyph removed on Win11 (fix 3). The `.ripple` state layer still applies (open item A). Filled selected state retained as the toggle indication. |
| Button geometry | Resolved (measured) | `.btn` 32 px high, 4 px radius, 14 px text (`s10/input-geometry.mjs`, `s10/tokens-geometry.mjs`). |
| Input geometry | Partially resolved | Measured container 58 px with label inside the box. Fluent places the header above a 32 px TextBox; that needs JSX changes at three call sites (`Homework.tsx`, `HomeworkDetail.tsx`, `Reports.tsx`). Open item B. |
| `.win-flyout` backdrop blur | Intentionally retained | `blur(30px) saturate(1.25)` over a 0.94-alpha surface, as an approximation of Fluent Acrylic on MenuFlyout. Not a native material. Contrast checked in light and dark screenshots. Blocker for native claims: no native acrylic test. |
| Live-pulse | Resolved (measured) | `.live-dot::after` computes to `animation-name: none` on Windows 11 (`tokens-geometry.mjs`). |
| Skeleton | Resolved (CSS) | `.skeleton { animation: none }` on Windows 11. Not observed on a rendered page in this pass (no skeleton is visible on the review routes). |
| `--ease-spring` | Resolved (measured) | Computes to `cubic-bezier(.1, .9, .2, 1)` on Windows 11: no overshoot. |
| Teaching tip | Not applicable | No teaching-tip component exists in the codebase. Nothing to replace. |
| Tooltip | Intentionally retained (open for Fluent parity) | Icon commands use the native `title` attribute. No custom tooltip is implemented. Native tooltips cannot be captured in headless Chromium. Open item C. |

#### Open items (not resolved in this pass)
- **A. `.ripple` state layer on Windows 11.** `.ripple::before` (Material state layer, `components.css`) still drives hover and focus fills on buttons, chips, tabs and thread rows. Removing it needs explicit Fluent hover and pressed fills per control. Not done because it would silently drop hover feedback if done incompletely. Also affects Windows 10 via shared CSS (`windows.css`), so it must stay out of the Win10 path.
- **B. Text field header.** See the audit table.
- **C. Tooltips.** No Fluent ToolTip. Native `title` is used.
- **D. Icon font (corrected).** Windows 11 Segoe Fluent Icons is implemented (see the Font status section). The only remaining font limitation is Windows 10 Segoe MDL2 Assets, which is unavailable in this sandbox and therefore unverified.

#### Overlay and focus evidence (browser, Windows 11, 1280x800)
Probe: `qa-tools/s10/overlay-probe.mjs`, light and dark, 48/48 each. Each overlay was opened by mouse or keyboard, then checked for viewport containment, focus-visible state, Tab trapping, Escape and focus restoration, and outside click.
- **Conversation context menu** (Messages row, right-click and Shift+F10): anchored under the row, inside viewport. Mouse open leaves focus-visible false; keyboard open shows a focus ring on the first item. Escape restores focus to the row. Outside click dismisses.
- **Dirty-guard dialog** (Homework panel): default focus on "ادامهٔ ویرایش" (safe action). Enter on default focus dismisses the dialog and keeps the panel and typed text. Tab stays inside the dialog at every step. Escape keeps the panel and text. "دورریختن تغییرات" closes the dialog and panel and returns focus to the add button. Outside (scrim) click does not discard. The destructive action is styled as the filled primary; this is a deliberate choice, not a defect.
- **Compact nav overlay** (500 px, minimal): pinned left, inside viewport. Tab stays inside the overlay at every step. Escape closes and restores focus to the hamburger. Outside click dismisses.
- **Lesson side panel** (Schedule): right-anchored, inside viewport. Mouse open keeps focus-visible false; keyboard Enter moves focus into the panel with a ring. Escape restores focus to the opener (live-status card). Outside click dismisses.
- **Tooltips / teaching tips:** no custom `role=tooltip` or teaching-tip elements exist. Icon buttons have accessible names.
- Overlays on Grades and Announcements: no popup, flyout, dialog or menu trigger is reachable from the header or content.

#### Schedule and Announcements, compact and expanded
Probe: `qa-tools/s10/states.mjs`, light and dark, 28/28 each. Widths 800 (compact nav rail) and 1280 (expanded).
- RTL document direction and nav pane permanently left of content. No horizontal overflow.
- Keyboard Tab reaches content with a visible focus ring (`:focus-visible`).
- Toggle controls expose `aria-pressed` or `aria-selected` and behave per type: toggle buttons flip and flip back; tabs stay selected.
- Hover and pressed screenshots captured. The hover background delta is measured and recorded, not asserted, because some targets legitimately keep their background.
- Schedule side panel verified in section above.

#### Test results (final pass, current tree)
- `npx tsc -b`: exit 0.
- `npx vite build`: exit 0.
- Suite 1 (`results/s10-final2-s1.log`): 58 pass, 1 fail. The failure is C14 (Windows 10).
- Suite 2 (`results/s10-final2-s2.log`): 11/11.
- Suite 3 (`results/s10-final2-s3.log`): 3/3.
- `s6/redesign-checks.mjs`: 11/11.
- `s7/nav-checks.mjs`: 49/49.
- `s7/transition-checks.mjs`: 11/11.
- `s10/overlay-probe.mjs`: 48/48 light, 48/48 dark.
- `s10/states.mjs`: 28/28 light, 28/28 dark.
- `s7/route-shots.mjs`: 27 screenshots, overflow issues `{}`.

#### C14 comparison (Windows 10 nav overlay Escape returns focus to hamburger)
`s10/c14-compare.mjs`, three runs each, same viewport (500 px), same seed. Current and baseline both leave focus on BODY after Escape on Windows 10 (3/3 runs each). Windows 11 passes on both (3/3). **C14 is pre-existing.** It is not fixed here because Windows 10 must stay unchanged; it needs a separate decision.

#### Platform isolation (current vs `/tmp/before`)
- Markup (`markup/markup-diff.mjs`, 5 routes): Android 5/5, iPhone 5/5, Windows 10 5/5 identical. Windows 11 differs as intended.
- Computed styles (`markup/computed.mjs`, 6 routes, light and dark): Android and iPhone identical on every route in both themes. Windows 10 identical on all routes except `reports light`, which had one transient element in the full sweep. Three controlled runs (1500 ms settle, reduced motion, `s8/style-diff.mjs`) show zero differences, so it is recorded as transient and not reproduced. The Windows 10 Messages dark difference seen earlier was the icon regression (fix 1) and is gone.
- Caveat: the computed script reports identical counts for light and dark on Windows 11. I did not separately verify that the theme seed takes effect inside that script.

#### Browser-verified vs still needs native Windows
Browser-verified (Chromium, Linux): the behaviour and geometry listed above. Still needs native Windows: real Segoe Fluent Icons and Segoe MDL2 Assets glyph rendering; real acrylic and mica behaviour; system text scaling and high-contrast modes; screen reader announcements (NVDA, Narrator); touch and pen input; and native menu and tooltip timing.


### 15.15 Font status (corrected; supersedes earlier font-status statements)

These two fonts are tracked separately. Earlier sections that say both fonts were "not installed" or "unverified" are superseded by this section.

- **Windows 11, Segoe Fluent Icons: implemented.** The Windows 11 glyph path (`src/ds/win-glyphs.tsx`, `FLUENT_CODEPOINTS`) uses Segoe Fluent Icons codepoints taken from Microsoft Learn's glyph table. The font is not bundled. It is used only when installed on Windows 11. Per the project owner, this is implemented and is not an open limitation. The sandbox used for this document's browser tests does not have the font installed, so the rendered browser evidence reflects the Lucide fallback. Do not read the browser results as proof of Segoe glyph rendering; that is a native-Windows check.
- **Windows 10, Segoe MDL2 Assets: not verified.** The MDL2 mapping (`src/ds/win10-glyphs.tsx`) has not been verified against rendered output, because the font is not available in the sandbox. Windows 10 renders lucide icons in this environment. This is a separate limitation from Windows 11 and must not be merged with the Fluent status above.
- **Licence.** Neither font is bundled. Segoe Fluent Icons may be used on Windows 11 only; Microsoft's Learn page says it may not be shipped to another platform.

## Icon fonts: status

- **Segoe Fluent Icons (Windows 11): implemented.** Win11 draws mapped icons with Segoe Fluent Icons when the font is installed (it ships with Windows 11). The font is not bundled, because its licence does not allow shipping it elsewhere. When it is missing, the lucide icon renders.
- **Segoe MDL2 Assets (Windows 10): unverified in this sandbox.** The font is not installed here, so Win10 icons render as lucide fallbacks. This is a Windows 10 limitation only.
