# هم‌مدرسه — iPhone design system (follows 7–9, superseded for icons, dock and glass by follow-up 12)

[English](#) · [فارسی: راهنمای مستندات](README.fa.md) · [Project documentation index](README.md)


> **Follow-up 12 (current state — read this first).** Where the older sections below disagree, this section wins.
>
> - **Icons: restored (follow-up 13).** The iPhone theme shows symbols again, from the Icons8 "Apple SF Symbols" family (sf-regular / sf-regular-filled, free PNG tier, 100 px), packed in `public/ios-symbols/sprite.png` and masked onto the Lucide `<svg>` elements (`src/styles/ds/iphone-symbols.css`, `src/ds/ios-symbol-map.ts`). These are Icons8 drawings, **not** Apple's files, and are not official Apple artwork. The exclusive-source rule of follow-up 12 was overridden by the user's explicit Icons8 instruction. Licence: free use needs a visible link to icons8.com; the restored credit is in Profile › درباره only, and the Icons8 licence asks for it on all pages that use the icons (open item). The andrewtavis/sf-symbols-online repo, phuocqb9/sf-symbols-online, brendanballon/sfsymbols-svg and wan-kong/sf-symbols-online all have no licence and contain Apple artwork; they are not used.
> - **Dock: one container, one item set, two presentations.** Expanded at the top (56 px, labels). Compact after scrolling down (48 px, the same five labels, tighter spacing, width = the measured content width with a 44 px minimum per tab). Scroll up or top expands it. **Deviation from the earlier plan:** labels are kept in compact. The icon-only compact state of follow-up 8 is gone because no icons remain, and a label-less dock would be unlabelled. Centred, above the home indicator, `--nav-bar-h` unchanged, no page content shift.
> - **Dock state source:** one capture-phase passive `scroll` listener (`useDockCompact` in `src/ds/shells/apple.tsx`) that reads the scroll position of the page and of any large nested scroller, ignores sheets, menus, dialogs, the keyboard-open state, and tiny or short scrollers. It resets on route change. No corner positioning, no transforms on the whole dock.
> - **liquidGL (npm `liquid-gl` 3.0.0, MIT © NaughtyDuk; `scripts/`+`package/` only, `assets/` excluded):** an optional refraction layer under the dock only (`src/ds/useLiquidGlass.ts`). It is lazy-loaded (its own chunk, not in the main bundle), used on phone widths only, never on Windows or Android, and never in Safari/WebKit by default (the README warns about lenses over 50% of the viewport). It is off when Reduce Transparency or Increase Contrast is set, or when WebGL/WebGPU is unavailable, and it falls back to the CSS glass after a 5-second watchdog, a context loss, or unmount. Setting: Profile › سبک ظاهری › «شکست نور در نوار پایین». Its tint is not used (it is multiplicative); the CSS glass colour stays on top so text contrast is unchanged. Lens target: an empty decorative span. It sets `pointer-events: none`, so touches go to the dock buttons.
> - **Verified in headless Chromium (SwiftShader WebGL, not a real iPhone):** init and one canvas; all five tabs hit-testable over the canvas; WebGL disabled → CSS glass; WebGL context loss → teardown and CSS glass; Reduce Transparency and Increase Contrast → not loaded; Strict Mode → one lens, one canvas, one style tag across route changes; settings switch on/off → canvas and style tag removed. **Not verified:** Safari/WebKit, a physical device, WebGPU, and the refraction's visual quality on a real GPU.
> - **Text-only controls:** `IconButton` takes a `text` prop on iPhone (e.g. «افزودن», «ثبت», «بیشتر», «حذف», «قبلی/بعدی», «خواندن همه»). Sheet close is the text «بستن»; the snackbar dismiss is «بستن»; the nav back button is «بازگشت». Other design languages are unchanged.
> - **Test scripts** are in `docs/qa-scripts/` (see its README). Results of the final run are in the follow-up 12 report.

Scope: **only** the `iphone` design language (`html[data-ds='iphone']`, family `apple`).
Windows 11, Windows 10 and Android were not changed. That was checked by pixel comparison (see §8).

> This is a web app that follows the **iOS 26 Human Interface Guidelines** as closely as a browser allows.
> It is **not** a native iOS app, and its CSS glass is **not** Apple's Liquid Glass material.
> No Apple SF Symbols files and no SF font files are bundled. Since follow-up 8 the iPhone icons are
> **Icons8 "Apple SF Symbols"-family PNGs** (free tier, link attribution). They are Icons8 artwork, **not Apple-official** (see §0 and §5).

---

## 00. Follow-up 9 — HIG / "Adopting Liquid Glass" audit (iPhone only)

### Primary sources read in this round
| Source | Takeaway that changed code |
| --- | --- |
| developer.apple.com › Technology overviews › **Adopting Liquid Glass** | Glass = a functional layer for controls/navigation, used sparingly; toggles/sliders turn glass while active; **`tabBarMinimizeBehavior(.onScrollDown)` is an official opt-in** (tab bar recedes on scroll-down, returns on scroll-up); toolbars: **group items by function**, label every icon; sheets: rounder corners, inset half sheets; lists: larger rows, title-style section headers. |
| HIG › **Color** (incl. Specifications › System colors) | Don't use one colour for two meanings; supply light, dark **and Increased-contrast** variants; full iOS 26 system-colour table (default + increased contrast, light + dark). |
| HIG › **Layout** | Differentiate controls from content with Liquid Glass + scroll-edge effect, not solid bars; respect safe areas; be ready for text-size changes. |
| HIG › Materials, Tab bars, Toolbars, Sheets, Toggles, Right-to-left (read in follow-ups 7–8) | see §1. |
| github.com/andrewtavis/sf-symbols-online | Unofficial index of SF Symbols **1** names (1,672). No licence file → used only to verify names, never bundled or hotlinked. |

### What changed
| Area | Before | After | Why |
| --- | --- | --- | --- |
| Tab navigation | Switching tabs reset the other tab to its root | **Per-tab stacks.** Each tab remembers the last screen opened inside it (this session); returning to the tab reopens it on top of the tab root, so Back still goes to the root. Tapping the selected tab pops to its root (or scrolls to top when already there). | iOS keeps a navigation stack per tab (removes old deviation §7-5). Implemented in `ds/shells/apple.tsx` + an optional `restore` argument of the shared router's `goTab` (other languages never pass it). |
| Sheets with unsaved input | Scrim / Esc / Back / drag / Close dismissed and lost the edits (Plan sheet) | **Discard question** («تغییرات ذخیره نشده‌اند. از آن‌ها صرف‌نظر شود؟» → «صرف‌نظر از تغییرات» / «ادامهٔ ویرایش») on every dismissal path, including system Back (the overlay history entry is restored, so history stays consistent). Safe choice gets focus; the rest of the sheet is `inert`. Used by *یادآور شخصی* (typed title) and *جلسهٔ مطالعه* (any change). Save closes without asking. | HIG Sheets: confirm before discarding changes. iPhone only (`family === 'apple'`); Android/Windows behave as before. |
| Nav-bar actions | «+» shared one glass capsule with sort/goal | **Primary action in its own glass control**, secondary actions in the group (`TopAppBarProps.primary`, ignored by other shells). | Adopting Liquid Glass › Toolbars: group items by function. |
| System colours | iOS ≤18 values | Fills (`--ios-c-*`) = **iOS 26 table** values; **Increased-contrast** variants added under `prefers-contrast: more` (fills in both themes; text tints in dark). Light-mode *text* tints kept on darker values that pass 4.5:1 on white and on 18 % tinted containers (the iOS 26 increased-contrast light values measure ≈4.55:1 on white only). | HIG Color. Contrast numbers from `qa/contrast.mjs`. |
| Glass legibility | Clear end of the slider: alpha 0.28 (dark) / 0.34 (light) — white label over yellow content ≈ 2.4:1 | Floor raised to **0.45 / 0.50** (max unchanged 0.92 / 0.94). Worst case now **3.73:1**. | Legibility first; HIG warns Clear needs a dimming layer. |
| Colour meaning | Homework section headers and unread timestamps/senders used the tint colour | Section headers = secondary label; unread time/sender = label colour (unread still shown by weight + badge). | HIG Color: don't use the interactive tint for non-interactive text. |
| Touch targets | 42 controls had hit regions under 44×44 (icon buttons 40, chips/segments/small buttons 34, switches 28) | Invisible `::after` hit slop (visual size unchanged); chip rows and segmented tracks got 3 px more padding so the slop isn't clipped. **0 misses** in a real `elementFromPoint` test on 14 routes. | HIG Accessibility: 44×44 pt. |
| Icons | `iphone14-pro` drawing for Smartphone/Vibrate; open-book for homework notifications | generic `smartphone`; `notepad` (= Homework tab symbol). Full per-icon audit with verified SF names: **docs/iphone-icon-audit.md** (102 icons, 92 names verified, 10 marked unverified). | No Apple-product depiction; one concept = one symbol. |
| Tab-bar minimise | Documented as a deviation | Re-classified: it is the web counterpart of the official `tabBarMinimizeBehavior(.onScrollDown)` opt-in. | Adopting Liquid Glass. |

### Not changed (checked)
- Glass stays on the functional layer only (tab bar/sidebar, nav-bar controls, menus, alerts, toasts, the new discard panel). Content is opaque.
- No fake Dynamic Island / status bar; safe-area insets only.
- `iphone.css` has **0** physical left/right properties (static check in `qa/f9.mjs`).

---

## 00c. Follow-up 9, third pass (iPhone only unless noted)

Areas not covered by the first two passes: software keyboard, forms, CSS duplication/tokens, local springs, keyboard focus, reduced transparency.

| Area | Defect found | Fix | Evidence |
| --- | --- | --- | --- |
| Software keyboard | The viewport relied on `interactive-widget=resizes-content`, which WebKit does not implement (Chrome 108+ / Firefox 132+ only). On iPhone the keyboard therefore covers bottom sheets and the chat composer | `useKeyboardInset()` in `shells/apple.tsx` reads `visualViewport` and sets `--ios-kb` + `data-kb="open"` on `<html>` while a text field has focus. Sheets and the composer are lifted above the keyboard; the tab bar and the homework action bar hide while typing (UIKit's keyboard covers them) | `f9c.mjs` K1–K6, with a simulated `visualViewport` and Chrome's resize path; screenshots `f9c-keyboard-*-sim-dark.png` (grey block = where the keyboard would be) |
| Disabled buttons | `[data-ds='iphone'] .btn-filled` out-ranked `.btn[disabled]`, so a disabled «ذخیره» was drawn in full accent colour | iOS disabled state: system fill + tertiary label | `f9c` P0; `f9c-plan-form-*.png` |
| Fields in sheets | Field surface = sheet surface (`#fff` / `#1c1c1e`): text fields and the time pickers had no visible boundary until focused | `.sheet .field` uses the system fill | `f9c` P0; screenshots |
| Study-plan duration slider | Browser default range control (`accent-color`), not the iOS slider used elsewhere | Shares the existing `.ios-range` rules (no duplicate CSS) | screenshot |
| Form validation (shared markup, no visual change) | «دست‌کم یک روز را انتخاب کنید» was not announced or tied to the day group; the reminder title was not marked required | `role="alert"` + `aria-describedby`; `aria-required` + hint linked | `f9c` P1–P2; regress 104/104 identical |
| Local springs (shared screens) | Screens passed one spring to every language; on iPhone the homework check mark overshot ×1.25 and spun 38°; the accent swatch, calendar and week-strip indicators were at ζ ≈ 0.55–0.78 | `MotionProfile.spring()` — Android/Windows unchanged, iPhone raises damping to ζ ≥ 0.9; `playful` flag removes the spin on iPhone | `f9c` S1 (iPhone max scale 1.001, 0°) and S2 (Android still 1.249, 38°) |
| Capsules | Half-height radii (22px on a 44px button) stop being capsules when large text makes a control taller | `--ios-r-capsule` token on buttons, chips, segmented controls, glass groups and tags | `f9c` C1 with `textScale: 'large'` |
| CSS hygiene | 2 dead duplicate declarations; one easing curve repeated 9× | Removed; `--ios-ease` token | `qa/css-audit.mjs` |
| Slider focus in Firefox | Ring only for WebKit | `::-moz-range-thumb` ring added | `f9c-slider-focus-light.png` |

Also verified, no change needed: no physical `left`/`right` in iphone.css; no infinite animations; every Tab stop on Home/Homework/Messages/Profile (117) is visible and shows a focus indicator; with `prefers-reduced-transparency: reduce` (emulated through Chromium DevTools Protocol) no element keeps a backdrop blur and the tab bar is opaque; the error red is ~5:1 on both sheet surfaces.

**Test correction:** the f9b "320 × 568 · large text" case passed `textScale: 1.1`, which the store ignores (`'normal' | 'large'`), so the second-pass run did not actually use large text. Fixed and re-run: 38/38.

**Not verified:** a real iPhone keyboard (only the `visualViewport` signal was simulated), Safari/WebKit rendering, VoiceOver announcements of the new alert.

---

## 00b. Follow-up 9, second pass (iPhone only)

Extra sources read: HIG › **SF Symbols** ("an iOS tab bar prefers the fill variant, whereas a toolbar takes the outline variant"; availability depends on OS version; terms forbid symbols or confusingly similar images in app icons/logos) and developer.apple.com/sf-symbols (current release ships as *SF Symbols 27*, new symbols for iOS 27; symbols adapt to reading direction).

| Area | Before | After | Evidence |
| --- | --- | --- | --- |
| iPhone landscape (compact height) | ≥ 600 px wide switched to the iPad sidebar, so an 852 × 393 iPhone in landscape lost its tab bar | `@media (min-width: 600px) and (max-height: 500px)` keeps the tab bar (48 px, symbol beside label, as UIKit does in compact height), hides the sidebar, removes the rail offset | `f9b.mjs`: tab bar and no sidebar on 14 routes at 852 × 393 and 667 × 375; 1024 × 768 still gets the sidebar |
| Per-tab stacks | Only the top screen came back, scrolled to the top | The **whole stack** comes back (Home › اطلاعیه‌ها › اطلاعیه; Back walks both levels) and every screen, the tab root included, keeps its **scroll position**. The router reuses the original history keys, so the existing ScrollRestore does the work | `f9b.mjs` stack + 3 scroll checks |
| Tab symbols | Filled only when selected | **Fill variant on every tab**; selection = lens + 700 label (still not colour-only) | HIG SF Symbols |
| Segmented controls at 320–375 px | «کانال‌های درسی» truncated | Segments size to their content below 400 px (UIKit `apportionsSegmentWidthsByContent` behaviour) | 0 truncated labels at 320 (large text), 375, 440, both landscapes |

**Persian/RTL audit (rendered text, 14 routes):** `lang=fa dir=rtl`; no physical `text-align`; every text field is RTL; Persian digits everywhere, except ASCII digits inside Latin terms from the real data (class «C1», English textbook titles «Lesson 1 • Personality», «Workbook»), which are kept as given. Mixed Persian + Latin strings were checked visually (`f9b-bidi-check-light.png`): each Latin phrase stays one left-to-right run inside the right-to-left line, the correct Unicode bidi result, so no extra isolation was added.

**Also checked:** the lesson sheet (dialog role, `aria-modal`, focus inside, labelled Close, Escape); the messages empty state («پیام خوانده‌نشده‌ای ندارید» with symbol and action); the study-plan empty day; no overflow and nothing hidden under the tab bar at 320 × 568 with large text, 375 × 667, 440 × 956 and both landscapes.

---

## 0. Follow-up 8 — what changed (iPhone only)

Requested by the user: bring back tab-bar minimise, use official-style icons only (no glyphs drawn by us), adopt the iOS 26 toggle,
add a Liquid Glass Clear ↔ Tinted slider, remove the accent from the tab bar, and strip Android / Material DNA from the iPhone variant.

| Area | Before (follow-up 7) | After (follow-up 8) | Notes |
|---|---|---|---|
| Icon source | Lucide outline + 5 hand-drawn tab glyphs | **Icons8 "Apple SF Symbols" family** (`sf-regular`, `sf-regular-filled`), 97 glyphs packed into `public/ios-symbols/sprite.png` (78 KB, precached by the service worker). | The source was chosen by the user. Free PNG tier ≤ 100 px; licence requires a link to icons8.com → shown in Profile › درباره (iPhone only). SVG is a paid format and is not used. |
| How icons render | — | `styles/ds/iphone-symbols.css` (generated by `docs/qa-scripts/i8-sprite.mjs`) masks every Lucide `<svg class="lucide lucide-…">` with its Icons8 glyph **on iPhone only**: `background: currentColor` + `mask`. Size, colour, RTL flip and `aria` are unchanged; no component code was forked. | 102 Lucide icons are mapped; the QA script checks that **every visible icon** on 6 screens is a sprite symbol. |
| Hand-drawn glyphs | `IOS_TAB_GLYPHS` (5 original paths) | **Removed.** | Nothing in the iPhone UI is drawn by this project any more. |
| Tab bar colour | Selected tab = accent tint + lens | **No accent.** Every tab uses the label colour; selected = lens + **filled** symbol + bold label. Badges stay red. | HIG: monochrome when content is colourful; prefer filled symbols. State still does not rely on colour alone. |
| Tab bar minimise | Removed (HIG reserves it for bars with an accessory) | **Restored at the user's request.** Scrolling down shrinks the bar to a 52 px glass capsule at the leading edge (right in RTL) that holds only the selected tab's symbol. Scrolling up, returning near the top, changing route, or tapping the capsule expands it. Tapping the capsule does **not** navigate. | **Deliberate HIG deviation (user-requested)** — see §7. The folded tabs get `aria-hidden` and `tabindex=-1`; the capsule says «…، بازکردن نوار زبانه‌ها». |
| Toggle | 51×31 track, 27 px round thumb | **iOS 26 proportions:** 64×28 track, 38×24 white capsule thumb, 2 px inset, grey off, system green on. While pressed the thumb grows ~1.35× beyond the track and turns glass-like. | The glass look on press is CSS (translucent white + edge highlights + small backdrop blur), not Apple's material. |
| Liquid Glass amount | — | **New iPhone-only control** in Profile › سبک ظاهری › «شیشهٔ مایع»: a native `<input type="range">` (0–1, step 0.05). Outline square = شفاف (right), filled square = رنگی (left), system-blue fill, white capsule thumb, three tick dots, Persian caption. Stored as `prefs.glassTint` (default 0.5) and written to `--glass-amt` before first paint. | It maps to the alpha of the navigation material (dark 0.28 → 0.92, light 0.34 → 0.94) and overlays (≈0.74 → 0.97). Blur is constant. Increase Contrast and Reduce Transparency still override it. Icons are Icons8 `unchecked-checkbox` outline/filled, not Apple's two-square glyph. |
| Floating action button | One round glass FAB | **None on iPhone.** Homework and Study put a «+» in the navigation-bar glass group. | iOS has no FAB idiom. |
| Subject colours | M3 tonal pastel containers | **iOS system colours** (blue, indigo, teal, green, pink, yellow, orange, brown, cyan, gray). Solid squircle tiles with a white glyph (black on yellow). Text uses Apple's darker accessible variants in light mode. Text-bearing containers (live lesson, lesson note, live status, day strip) are light tints, Calendar-style. | |
| Now card | Pastel M3 card with a large decorative cookie shape and wavy progress | Neutral grouped card; 52 px solid subject tile; tinted overline; plain linear progress; the «next» row is a hairline-separated row. | |
| Quick actions | Tonal M3 shapes that rotate on press | Solid system-colour squircles (`<Shape iosTile>`) with white symbols; press = dim, no rotation. | |
| Empty states | Glyph inside a 112 px container shape | ContentUnavailableView idiom: 48 px secondary symbol, title, body. | |
| List leading icons | Bare outline icon | Settings idiom: 30 px grey (#8e8e93) rounded tile, white symbol. | |
| Tonal containers | primary/tertiary/warning/error containers | Neutral cards; status tags become light system-colour tints with tinted text; my chat bubbles are solid tint with white text; the profile avatar is a grey contact-style circle. | |
| Kept as iOS idioms | — | Filter chips (capsules), the glass snackbar capsule, segmented controls, the attendance ring. | |

Non-iPhone design languages: the same pixel regression as follow-up 7 (see §8) shows them unchanged.



---

## 1. Apple references used

The pages were read from developer.apple.com in October 2026. Dates are the "updated" stamps shown in each page's change log.

| Source | Date | Principle applied | Web limitation |
|---|---|---|---|
| HIG › Materials | 2025-09-09 | Liquid Glass is the functional layer for controls and navigation, **not** content. Use it sparingly. The *regular* variant is the default. The *clear* variant is only for use over rich media, with a 35% dimming layer. Toggles take on glass while active. The material adapts to Reduce Transparency and Increase Contrast. | `backdrop-filter` only blurs and saturates. It has no lensing, refraction, specular response to motion, or adaptive tinting. |
| Liquid Glass overview (developer.apple.com/documentation/technologyoverviews/liquid-glass) | 2025 | Content comes first. Use colour judiciously. Use standard iconography. Keep placement predictable. | Same as above. |
| HIG › Tab bars | 2026-06-08 | Tab bars are for navigation. **Keep the bar visible** and hide it only for modal views. Prefer filled symbols. Use single-word labels where possible. Badges carry only critical info. Minimise the bar only when it has an accessory. | No system tab bar is available, so it is reimplemented in DOM. |
| HIG › Toolbars | 2025-12-16 | Reduce toolbar backgrounds and tinted controls. Use the standard Back and Close symbols **without text labels**. Don't use the app name as a title. Use a scroll-edge effect. | The scroll edge is a CSS gradient plus mask. |
| HIG › Sheets | 2026-03-24 | Close/Cancel goes at the leading edge. Show one sheet at a time. Use a grabber for resizable sheets. | Detents are not implemented. The sheet is drag-to-dismiss only. |
| HIG › Alerts | — | Cancel goes on the leading side and the default action on the trailing side. The title should be "Cancel" («انصراف»). | — |
| HIG › Segmented controls | — | Use 5 or fewer segments on iPhone. **Use text or images, not both.** | — |
| HIG › Menus | — | Use standard icons for common actions. Either every item in a group has an icon or none does. | — |
| HIG › Toggles | — | Use the default green (or the accent colour, if contrast is sufficient). State must not rely on colour alone. | — |
| HIG › Right to left | — | The back button points right. Flip progress and ordered navigation. Don't reverse digits. Don't flip artwork. | — |
| HIG › Icons (standard icons table) | 2025-06-09 | This table is the list of SF Symbol names Apple documents for common actions. It is the "verified" source in the icon audit. | — |
| HIG › SF Symbols / sf-symbols page | 2025-07-28 / fetched 2026-10 | Over 7,000 symbols. Availability depends on the OS release. Many symbols have localized RTL variants. | Symbols can't be used on the web (licence, see §5). |
| Xcode and Apple SDKs Agreement, §2.10 "System-Provided Images" | current PDF | Licensed "solely for the purpose of developing Applications for Apple-branded products that run on the system for which the image was provided". The SF Symbols terms state that all symbols are system-provided images. | **Blocks bundling in a cross-platform web app.** |

## 2. What changed (summary)

| Area | Before | After | Why |
|---|---|---|---|
| Tab bar visibility | Hidden on every pushed screen | Visible on all screens except the chat thread | HIG Tab bars: hide only for modal views. The thread's composer needs the bottom edge and the keyboard. This is the one documented deviation. |
| Tab bar minimise | Folded on scroll-down | Removed (**restored in follow-up 8 at the user's request**, see §0) | HIG: minimising applies to tab bars with an accessory. We have none. |
| Tab icons | Lucide outline icons, tint only | 5 **original filled glyphs** (**replaced in follow-up 8** by Icons8 filled/outline symbols, no accent). Selected state = tint **plus** lens (not colour alone). Increase Contrast also underlines the label. | HIG: prefer filled symbols. State must not rely on colour alone. |
| Material system | One `.glass` class (unscoped) | Role tokens `--mat-nav / --mat-overlay / --mat-clear + --mat-dim / --mat-content`. Scoped `.glass`, `.glass-clear`, and a no glass-on-glass rule. | HIG Materials. Prevents CSS leaking into other design languages. |
| Reduce Transparency | Partly covered (the custom header groups kept their blur) | Every blurred surface becomes opaque. The fallback block is now last in the cascade. | Verified: 0 `backdrop-filter` elements under emulation. |
| Increase Contrast | None | `prefers-contrast: more` gives stronger secondary labels, separators and glass edges, plus opaque glass. | HIG Accessibility / Materials. |
| Home header | App-name brand row, tinted bell | Brand hidden. The greeting acts as the large title. Bell and account sit in one monochrome glass group. | HIG Toolbars: no app name as title; fewer tinted controls. |
| Nav-bar actions | Tinted (a specificity bug) | Monochrome label colour. Disabled = tertiary label. | HIG Toolbars. |
| Chat thread | Transparent header; Lucide "send" mirrored | Scroll-edge header fade, a pill field, and a round send button with an upward arrow (direction-neutral). Back is monochrome. | Legibility; iOS convention. |
| Homework detail bar | Slab panel at the very bottom | Rests just above the tab bar on a scroll-edge fade. | The tab bar now stays visible. |
| FAB | Wide glass capsule with label | One 52 px round glass button (**removed on iPhone in follow-up 8**: «+» moved to the nav bar). The label is kept for assistive technology. | Avoids a floating capsule covering list text and competing with the tab bar. |
| Segmented controls | Icon + text; red badges; wrapped labels | Text only. Counts shown as plain text. One line, 13 px semibold. | HIG Segmented controls. |
| Switch | Static white thumb | The thumb takes a glass look **only while pressed** (follow-up 8: iOS 26 64×28 / 38×24 proportions, see §0). | HIG Materials. |
| Sheet | `width:100%` plus 8 px insets, so it overflowed on the left (bug) | `width:auto`, safe-area-aware insets | Found in the audit and fixed. |
| Attendance calendar | Colour-only dots | Shape + colour: present = dot, late = ring, excused = square, absent = bar. The legend matches. | Not colour-only. |
| Undo glyph | Pointed left in RTL | Mirrored on iPhone (same meaning as `arrow.uturn.backward` in RTL) | HIG RTL. |
| Typography | `-apple-system` first, so on Apple devices Persian rendered in the system Arabic font (untested) | **Vazirmatn for Persian** (a second name for the same Arabic-subset file, with no extra download), then `-apple-system` for Latin | Keeps the project's Persian typography while giving Latin text the platform font. |
| Motion | Dialog/menu springs ζ≈0.70–0.75 (slight bounce) | ζ ≥ 0.85 everywhere. Values are documented as our own approximations. | No excessive spring; no fake "exact Apple curves". |

Already correct and kept (checked in the audit):
- RTL push direction: a pushed screen enters from the left in RTL.
- The sheet's close button sits at the leading edge.
- Alert order: Cancel leading, action trailing.
- Glass menus with trailing icons.
- The grabber.
- `viewport-fit=cover` and `interactive-widget=resizes-content`.
- `env()` safe-area variables.
- Vibration only on Android: iPhone never fakes haptics.

## 3. Material roles

| Role | Token | Used by | Never used by |
|---|---|---|---|
| Navigation (regular glass) | `--mat-nav` + `--mat-blur` | Tab bar, iPad-width sidebar, nav-bar back button and action group, Home/Thread header groups, FAB | Cards, lists, sheets, form fields, bubbles |
| Overlay (regular, denser) | `--mat-overlay` | Menus, alerts, snackbar, offline pill | — |
| Clear + dim | `--mat-clear` + `--mat-dim` (35%) | Reserved for controls over photos/video. **No current screen needs it.** | Anything over text |
| Content (opaque) | `--mat-content` = grouped surface | Grades, attendance, homework, reports, messages, announcements, forms, sheets | — |

Rules:
- `.glass .glass` is flattened (no glass on glass).
- Scroll edges use a gradient plus mask, not a blurred slab.
- Glass budget measured on Home, Homework, Homework detail and Grades: **2–3 blurred elements per screen, 0 nested, 0 inside content**.

## 4. Typography

- **Persian** uses Vazirmatn. The `'HM Persian'` face points at the very same `vazirmatn-arabic-wght-normal.woff2` that fontsource already ships. Vite emits it once, so there is no extra request or byte.
- **Latin text and Latin digits** use `-apple-system, BlinkMacSystemFont` (San Francisco on Apple devices), then fall back to Vazirmatn's Latin subset elsewhere.
- Persian digits (U+06F0–06F9) are inside the Arabic range, so they stay in Vazirmatn.
- No SF font file is bundled or referenced by URL.
- No letter-spacing is applied to Persian.
- Large-text mode (`data-text='large'`, ×1.1) was tested on 4 screens with no horizontal overflow. At large size the Messages segment «کانال‌های درسی» truncates with an ellipsis, as a native segmented control would; the full label stays in the accessibility tree.

## 5. Icons — licensing and audit

### Licensing decision
- **SF Symbols:** not bundled, not exported, not traced, not loaded from any CDN. §2.10 of the Xcode/SDK agreement restricts system-provided images to apps for Apple platforms, and this is a cross-platform web app. SF names below are **design references only**.
- **Follow-up 8 — Icons8 "Apple SF Symbols" family** (https://icons8.com/icons/family-sf-symbols), chosen by the user, is what the iPhone variant now renders. Icons8 says the family was "created to complement Apple's standard SF symbol library"; the drawings are Icons8's, not Apple's files, so §2.10 of the Apple agreement does not apply to them, and they are **not** described as Apple-official anywhere. Licence: free use requires a link to icons8.com (shown in Profile › درباره on iPhone); the free tier is PNG up to 100 px, which is what is bundled. The mapping Lucide → Icons8 name lives in `docs/qa-scripts/i8-sprite.mjs` and `src/ds/ios-symbol-map.ts`. Where Icons8 had no exact match the closest meaning was used: Flag → `high-priority`, Type (text size) → `abc`, Sidebar → `close-pane`, Send → `up`, Vibrate → `iphone14-pro` (the vibration row is Android-only anyway).
- The tables below describe the follow-up 7 state (Lucide). On iPhone every one of those Lucide icons is now drawn with its Icons8 counterpart; the SF names remain design references.
- **Lucide** (`lucide-react`, ISC licence, already a dependency) is the substitute set (still used by Android/Windows). Lucide icons are **not** Apple symbols and are never described as official.
- ~~The five tab glyphs~~ — removed in follow-up 8 (the user asked for no self-drawn icons).
- **Verification column:**
  - "HIG table" means the name appears in the HIG Icons standard-icons table (2025-06-09).
  - **"unverified"** means it is a likely SF name that I did not confirm against an Apple source during this work. Do not treat it as confirmed. Check it in the SF Symbols app before relying on it.
  - "—" means no symbol is proposed.

### Central registry
`src/ds/ios-symbols.tsx` contains:
- `IOS_SYMBOLS`: semantic key → action, SF reference, verification, what is rendered, RTL mirroring.
- `iosIcon()`: the iPhone convention swaps, used by `IconButton` via `usePlatformIcon`.
- `IOS_TAB_GLYPHS`: the five original filled tab glyphs.

Sizing:
- tab glyph 25 px;
- nav-bar symbols 24 px in 40–44 px targets;
- menu icons 20 px;
- the inline icons each screen sets.

Labels:
- every icon-only control has an `aria-label` or `title`;
- decorative icons are `aria-hidden`.

### Audit table — shell, navigation and system actions (every one is visible on iPhone)

| Application action | Current implementation | Proposed official symbol | Verified symbol name | Version / availability evidence | Intended variant | Licensing / implementation status | Final decision |
|---|---|---|---|---|---|---|---|
| Tab: خانه | Original filled glyph (house) | house.fill | unverified | — | filled (HIG: prefer filled in tab bars) | Original drawing | Keep the original glyph |
| Tab: برنامه | Original filled glyph (calendar) | calendar | **calendar** (HIG table) | HIG Icons 2025-06-09 | filled | Original drawing | Keep the original glyph |
| Tab: تکالیف | Original filled glyph (clipboard + list, bullets on the right for RTL) | list.bullet.clipboard.fill | unverified | — | filled, RTL-drawn | Original drawing | Keep the original glyph |
| Tab: پیام‌ها | Original filled glyph (speech bubble) | message.fill | unverified | — | filled | Original drawing | Keep the original glyph |
| Tab: حساب کاربری | Original filled glyph (person in circle) | person.crop.circle.fill | **person.crop.circle** (HIG table, outline name) | HIG Icons 2025-06-09 | filled | Original drawing | Keep the original glyph |
| Back | Lucide `ChevronRight` (points right in RTL), glass circle, no text | chevron.backward | unverified (the HIG Toolbars text says "standard Back symbol" but gives no name) | — | regular | Lucide (ISC) | Keep |
| Close sheet | Lucide `X` in a filled circle, leading edge | xmark | **xmark** (HIG table: Close/Cancel) | HIG Icons 2025-06-09 | regular | Lucide (ISC) | Keep |
| More / overflow | Lucide `Ellipsis` (horizontal; Android's vertical dots are swapped by `iosIcon`) | ellipsis | **ellipsis** (HIG table: More) | HIG Icons 2025-06-09 | regular | Lucide (ISC) | Keep |
| Done / selected / mark done | Lucide `Check` | checkmark | **checkmark** (HIG table: Done) | HIG Icons 2025-06-09 | regular | Lucide (ISC) | Keep |
| Delete | Lucide `Trash2` | trash | **trash** (HIG table: Delete) | HIG Icons 2025-06-09 | regular | Lucide (ISC). The glyph shape differs slightly. | Keep |
| Add (FAB, reports) | Lucide `Plus` | plus | **plus** (HIG table: Add) | HIG Icons 2025-06-09 | regular | Lucide (ISC) | Keep |
| Undo «علامت انجام‌نشده» | Lucide `Undo2`, mirrored in RTL on iPhone | arrow.uturn.backward | **arrow.uturn.backward** (HIG table: Undo) | HIG Icons 2025-06-09 | regular, RTL-mirrored | Lucide (ISC) | Keep, mirrored |
| Attachment | Lucide `Paperclip` | paperclip | **paperclip** (HIG table: Attach) | HIG Icons 2025-06-09 | regular | Lucide (ISC) | Keep |
| Sort homework | Lucide `ArrowDownUp` | arrow.up.arrow.down | unverified | — | regular | Lucide (ISC) | Keep |
| Send message | Lucide `ArrowUp` in a filled tint circle (swapped from `Send`) | arrow.up.circle.fill | unverified | — | filled circle | Lucide (ISC) | Keep |
| Sidebar toggle (≥ 1200 px) | Lucide `PanelRight` | sidebar.right | unverified | — | regular | Lucide (ISC) | Keep |
| Mark all read | Lucide `CheckCheck` | — | — | — | — | Lucide (ISC) | Keep (no standard symbol claimed) |
| Mark unread | Lucide `MailWarning` | envelope.badge | unverified | — | regular | Lucide (ISC) | Keep |
| Notifications (Home) | Lucide `Bell` | bell | unverified | — | regular | Lucide (ISC) | Keep |
| Offline indicator | Lucide `WifiOff` | wifi.slash | unverified | — | regular | Lucide (ISC) | Keep |
| Disclosure chevrons in lists | Lucide `ChevronLeft` (points left = forward in RTL) | chevron.forward | unverified | — | regular | Lucide (ISC) | Keep |
| Filter | Chips (no icon) | line.3.horizontal.decrease | **line.3.horizontal.decrease** (HIG table) | HIG Icons 2025-06-09 | — | Not rendered | Not used |
| Share | Not used | square.and.arrow.up | **square.and.arrow.up** (HIG table) | HIG Icons 2025-06-09 | — | Not rendered | Not used (no share feature) |

### Audit table — content icons (inside screens; Lucide substitutes; no SF claim)

Content icons stay Lucide outline at stroke 2. Each was checked for meaning and RTL direction. "Candidate" names are **unverified** suggestions for a future native port. They are not confirmed.

| Screen | Action / meaning | Current (Lucide) | Candidate SF name | Verified | RTL | Final decision |
|---|---|---|---|---|---|---|
| Subjects (all screens) | Math / Persian / Quran / Defence / Religion / Science / Writing / Social studies / English / Art / PE / Work-tech / Arabic | Sigma, Feather, BookOpen, Shield, BookHeart, FlaskConical, PenLine, Landmark, Globe, Palette, Dumbbell, Wrench, Languages | sigma, pencil.and.scribble, book, shield, book.closed, flask, pencil.line, building.columns, globe, paintpalette, dumbbell, wrench.and.screwdriver, character.bubble | unverified | neutral | Keep. These are subject identities, not system actions. |
| Home | Day period / break / install / greeting | Sunrise, MoonStar, Coffee, Download, Clock, GraduationCap, CalendarCheck, ListChecks, Megaphone | sunrise, moon.stars, cup.and.saucer, arrow.down.circle, clock, graduationcap, calendar.badge.checkmark, checklist, megaphone | unverified | neutral (`ChevronLeft` = forward ✓) | Keep |
| LessonSheet | Time / room / teacher / info / reminder / message | Clock, MapPin, UserRound, Info, BellRing, MessageCircle, BookOpen | clock, mappin, person, info.circle, bell.badge, message, book | unverified | neutral | Keep |
| Schedule | View modes / break / holiday | CalendarDays, LayoutGrid, Rows3, Coffee, Check, Sunrise, Moon, Palmtree | calendar, square.grid.2x2, list.bullet, cup.and.saucer, checkmark (HIG table), sunrise, moon, beach.umbrella | only `checkmark`, `calendar` verified | neutral | Keep. Segmented icons are hidden on iPhone. |
| Homework list | Urgent flag / notebook / done / due | Flag, BookMarked, Notebook, CircleCheckBig, CalendarClock, ChevronDown | flag, bookmark, book.closed, checkmark.circle (HIG table: Select), calendar.badge.clock, chevron.down | `checkmark.circle` verified | neutral | Keep |
| Homework detail | Due date / assigned / teacher / file / image / download / message / view | CalendarClock, CalendarPlus, UserRound, FileText, ImageIcon, Download, MessageCircle, Eye, SearchX | calendar.badge.clock, calendar.badge.plus, person, doc.text, photo, arrow.down.circle, message, eye, magnifyingglass (HIG table: Search) | `magnifyingglass` verified (the SearchX variant has no table entry) | Undo mirrored ✓ | Keep |
| Messages / Thread | Read state / channel / info / members / not found | CheckCheck, MailOpen, Inbox, Megaphone, Info, Clock3, Users, SearchX, MailWarning | envelope.open, tray, megaphone, info.circle, clock, person.2, envelope.badge | unverified | neutral | Keep |
| Grades | Report card / best grade / subjects | Trophy, ClipboardList, FileClock, ChevronDown | trophy, list.clipboard, doc.badge.clock | unverified | neutral | Keep |
| Attendance | Present / late / excused / absent / no school | CircleCheck, Clock, FileCheck2, CircleX, CalendarOff, CalendarClock | checkmark.circle (HIG table), clock, doc.badge.checkmark, xmark.circle, calendar.badge.minus | `checkmark.circle` verified | neutral | Keep. Paired with labels **and** shapes. |
| Reports (study) | Streak / timer / target / repeat / delete / add | Flame, Timer, Target, Repeat, Trash2, Plus, CalendarPlus, Sigma, BookOpen | flame, timer, target, repeat, trash (HIG), plus (HIG), calendar.badge.plus | `trash`, `plus` verified | neutral | Keep |
| Points | Rank / up / down / locate me / medal | Crown, TrendingUp, TrendingDown, LocateFixed, Medal | crown, chart.line.uptrend.xyaxis, chart.line.downtrend.xyaxis, location, medal | unverified | **not mirrored** (trend arrows show value change, not reading order) | Keep. +/−/0 are also shown as signs and text, not colour alone. |
| Announcements | Pinned / read / category | Pin, CheckCheck, MailOpen, Megaphone, CalendarDays, UserRound | pin, envelope.open, megaphone, calendar, person | `calendar` verified | neutral | Keep |
| Profile | Theme / school / staff / notifications / text size / reset / install / about | SunMoon, Sun, Moon, School, UserRound, HeartHandshake, CalendarRange, BookOpenCheck, MessageCircle, Megaphone, BellRing, MoonStar, Vibrate, Clock4, Download, Info, RotateCcw, Type, Sparkles, Smartphone, ShieldCheck | circle.lefthalf.filled, sun.max, moon, building.columns, person, hand.raised, calendar, book, message, megaphone, bell.badge, moon.stars, iphone.radiowaves.left.and.right, clock, arrow.down.circle, info.circle, arrow.counterclockwise, textformat.size, sparkles, iphone, checkmark.shield | unverified | neutral | Keep |
| Points card / privacy | Data stays local | ShieldCheck | checkmark.shield | unverified | neutral | Keep |
| Device chooser (shared, all design languages) | Laptop / phone / close / next | Laptop, Smartphone, X, ArrowRight, Check | — | — | — | Not changed (shared component, out of scope) |

## 6. Shell and navigation

- **Phone (< 600 px):** a floating glass tab bar with 5 destinations, Icons8 symbols (filled when selected), no accent colour, single-line labels, badges and safe-area insets. It minimises to a leading-edge capsule on scroll-down (follow-up 8).
  - It is visible on pushed screens and hidden only in the chat thread.
  - Tapping the selected tab pops to that tab's root (scroll position is saved per route).
- **≥ 600 px:** a glass sidebar (icons only up to 1199 px, labelled from 1200 px). Pushed screens keep the sidebar.
- **Navigation bar:**
  - large title that collapses to a centred inline title;
  - round glass Back button (chevron, no text);
  - monochrome action group;
  - scroll-edge fade.
- **Secondary navigation** (grades, attendance, reports, points, announcements) is reached from Home and stays under the Home tab.
- **Floating elements:** at most the tab bar and transient toasts (no FAB on iPhone since follow-up 8). The homework action bar sits above the tab bar instead of overlapping it.

## 7. Known deviations and limitations

1. **CSS glass ≠ Liquid Glass.** There is no refraction or lensing, and no motion-responsive highlights.
2. **No Apple SF Symbols, by licence.** Icons8's SF-style family is used instead (follow-up 8). It is close to, but not identical with, Apple's symbols, and it needs the Icons8 credit link. A paid Icons8 licence would remove the link requirement; none was bought.
2b. ~~Tab-bar minimise without an accessory~~ — **no longer a deviation** (follow-up 9): Apple's *Adopting Liquid Glass* documents `tabBarMinimizeBehavior(.onScrollDown)` as an opt-in for tab bars in general.
2c. **Liquid Glass slider** changes the opacity of our CSS materials only; it cannot reproduce iOS 26.1's real Clear/Tinted rendering.
3. **The chat thread hides the tab bar.** This deviates from the HIG's "keep it visible"; the composer needs the bottom edge and keyboard space.
4. **Sheets** have one height and no medium/large detents. The discard question (follow-up 9) is drawn inside the sheet rather than as a separate system action sheet; the Log and Goal sheets (one slider/one chip choice) don't ask, because nothing typed can be lost.
   - Forms keep the bottom Save/Cancel pair in addition to the leading Close button. This is redundant with HIG guidance, but kept because forms are shared with the other design languages.
5. **Tab state** (fixed in follow-up 9): each tab restores its whole stack and scroll positions. Limit: memory lasts for the session only (not across reloads).
6. **Reduce Transparency / Increase Contrast** depend on the browser exposing `prefers-reduced-transparency` / `prefers-contrast`.
   - Chromium supports both. Safari's support for `prefers-reduced-transparency` was not verified on a device.
   - The fallbacks were tested only in Chromium emulation.
7. **Large text:** the app's own ×1.1 setting was tested. iOS Dynamic Type is not wired: browsers don't expose it, apart from Safari's `-apple-system-body` font keyword, which is not used.
8. **Haptics:** none on iPhone. Vibration is Android-only, and iOS Safari has no web vibration API.
8b. **Software keyboard:** a web approximation. WebKit ignores `interactive-widget`, so the app reads `visualViewport` to lift sheets/composer and hide the bottom bars while typing. It follows the keyboard only after the browser reports the resize (no keyboard-synchronised animation as in UIKit), and was tested with a simulated `visualViewport`, not a real iPhone keyboard.
9. **Cross-variant notes, not fixed because the scope is iPhone only:**
   - the `Undo2` glyph isn't mirrored in RTL on Android/Windows;
   - attendance dots are colour-only on Android/Windows.

## 8. How it was tested (Chromium emulation only)

**Follow-up 9, third pass:** `tsc -b` + `vite build` pass; `f9c.mjs` **22/22**; `ios-qa.mjs` **71/71**; `f9.mjs` **39/39**; `f9b.mjs` **38/38** (now with real large text); `ios-all.mjs`, `f8.mjs`, `ov.mjs` iphone light/dark pass; `regress.mjs` vs `8c54332`: **104/104 pixel-identical** (Android, Windows 10, Windows 11).

**Follow-up 9, second pass:** `tsc -b` + `vite build` pass; `ios-qa.mjs` **71/71** (the outline-when-unselected check replaced by fill-on-every-tab, per HIG SF Symbols); `f9.mjs` **39/39**; new `f9b.mjs` **38/38**; `ios-all.mjs`, `f8.mjs`, `ov.mjs` iphone light/dark pass; `regress.mjs` vs `0854f93`: **104/104 pixel-identical**.

**Follow-up 9 run:** `tsc -b` + `vite build` pass; `qa/ios-qa.mjs` **71/71** (one threshold updated for the raised glass floor); new `qa/f9.mjs` **39/39** — accessible names on every visible control of 14 routes, 0 broken images, 0 overflow, 0 console errors, 0 failed requests, 44×44 hit regions by real hit test, per-tab stacks (restore, Back to root, re-tap pops, Home stack), discard question on Escape / scrim / «انصراف» / system Back with consistent history, Plan sheet guard, Android unchanged, iOS 26 + increased-contrast colour tokens, Clear-end contrast ≥ 3:1, 0 physical directions in iphone.css, icon-audit coverage, focus ring on first 8 Tab stops, reduced motion. Regression for the other languages: `qa/regress.mjs` vs `14de456` (Android 412, Windows 11 412 + 1280, Windows 10 1280; light + dark; 13 routes) — **104/104 pixel-identical**. Also `ios-all.mjs` (13 routes, light + dark, no errors), `f8.mjs`, `ov.mjs` iphone light/dark + android pass. New screenshots: `docs/screenshots/iphone/f9-*.png`.

**Follow-up 8 run:** `tsc -b` + `vite build` pass; `ios-qa.mjs` **71/71** (25 new checks: minimise, capsule tap, scroll-up expand, no hand-drawn glyphs, sprite icons on every visible icon of 6 screens, no tab accent, filled vs outline, toggle geometry, slider range and opacity effect, persistence, caption, grey tiles, Icons8 credit, no FAB + nav «+», ContentUnavailableView, squircle quick actions, neutral now-card, no wavy progress); `ios-all.mjs` light + dark on 13 routes with no page errors and no horizontal overflow; `regress.mjs` vs `c6f07cb`: **103/104 pixel-identical on the first run**, and the single difference (4 anti-aliased pixels on Windows 11 1280 light /messages) was a timing flake: re-running that case three times gave 2 identical runs out of 3.

Follow-up 7 run (kept for reference):

All results come from Playwright 1.56 with headless Chromium in this sandbox. **Nothing was run on a real iPhone or in Safari/WebKit.**

- `tsc -b` and `vite build`: pass.
- `qa/ios-qa.mjs`: **46/46 checks pass**. They cover:
  - tab bar visibility on 8 pushed routes, hidden plus `aria-hidden` in the thread;
  - selected tab lens; tap-to-pop-to-root; no minimise state;
  - last content clears the tab bar on 5 screens; homework action bar above the tab bar;
  - mirrored undo; text-only segmented controls; segment labels fit at 393 px;
  - horizontal ellipsis; monochrome nav controls; Home brand hidden plus glass group;
  - bar touch targets ≥ 40 px; 5 glyphs rendered;
  - font stack, and the HM Persian face actually loaded;
  - glass budget on 4 screens;
  - 820 px sidebar;
  - Increase Contrast tokens; Reduce Transparency leaves 0 blurred elements;
  - no horizontal overflow on 4 screens with large text;
  - sheet insets of 8 px, close at the leading edge, focus moved into the sheet, Escape closes it.
- `qa/ios-all.mjs`: all 13 routes at 393×852, light and dark, with no page errors and no horizontal overflow. Screenshots were reviewed manually.
- `qa/ov.mjs iphone`: sheet, menu, alert and toast captured and reviewed.
- **Regression for the other design languages** (`qa/regress.mjs`): the previous commit (`cc8702a`) and this build were compared with a fixed clock and reduced motion. The comparison covered Android 412 px, Windows 11 at 412 and 1280 px, and Windows 10 at 1280 px, in light and dark, across 13 routes. **104/104 screenshots were pixel-identical.**
- `qa/switch.mjs` (design-language switching e2e) and `qa/ov.mjs` for android and windows-11 pass.

Screenshots are in `docs/screenshots/iphone/`.
