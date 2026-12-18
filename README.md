# هم‌مدرسه (HamMadreseh)

A mobile-first school companion PWA for a Persian-speaking high-school student. It is built with React, TypeScript and Vite. It ships **four design languages over one shared core**: Windows 11, Windows 10, Android (Material 3 Expressive) and iPhone. The whole interface is Persian and RTL.

> **The app uses Supabase for sign-in and for the school records** (grades, points, homework, attendance, study reports and staff views). Some personal data, such as notes, reminders and some preferences, is still stored only in this browser's `localStorage`. The interface says so wherever it matters, for example: "فقط روی همین دستگاه ذخیره می‌شود".

## Copyright and intellectual property

HamMadreseh is a proprietary work. All rights in the project that are protectable under applicable law are reserved by its rights holder. Access to this repository does not grant permission to use, reproduce, adapt, redistribute or create derivative works from protected parts of the project without prior written permission. See [`COPYRIGHT.md`](COPYRIGHT.md) for the full notice and the in-app **کپی‌رایت‌ها** section for third-party licence and attribution details.

## Run

```bash
npm install
npm run dev        # dev server on 0.0.0.0:5173
npm run build      # tsc -b && vite build → dist/ (+ generated dist/sw.js)
npm run preview    # serve the production build on 0.0.0.0:4173
npm run icons      # regenerate PNG icons from scripts/make-icons.mjs (uses sharp)
```

The service worker is generated only in production builds. To test offline behaviour or installing the app, use `npm run build && npm run preview`.

## Design languages

On first launch a chooser asks «با چه دستگاهی وارد هم‌مدرسه می‌شوید؟». The user picks a device first, then an OS:

- desktop: Windows 11 or Windows 10;
- mobile: Android or iPhone.

Capability-based detection suggests an option, but the user always decides. The choice is saved in `localStorage` (`hm:prefs.designSystem`) and can be changed in **حساب کاربری › سبک ظاهری**. Switching happens in place: no reload, the same page and state, and no effect on data. If storage is cleared, the chooser appears again.

The selection is a single attribute pair on `<html>`: `data-ds` and `data-ds-family`. The per-language CSS in `src/styles/ds/` remaps the shared tokens. Navigation and page headers have dedicated components in `src/ds/shells/`; everything else is shared. See [`docs/design-systems-plan.md`](docs/design-systems-plan.md) for the architecture, status and honest limitations. Screenshots are in `docs/screenshots/ds/`.

These are web interpretations of each platform's design language, not native apps.

## Native iOS app

A native SwiftUI app is included in [`ios/`](ios/), alongside the web and Android code. Open [`ios/HammadresehIOS.xcodeproj`](ios/HammadresehIOS.xcodeproj) in Xcode. The iOS app has its own README and GitHub Actions build workflow.

The iPhone web variant has its own audit against the iOS 26 HIG. That document covers the material roles, the icon audit and SF Symbols licensing (no Apple artwork is bundled), the deviations, and the test results: [`docs/iphone-design-system.md`](docs/iphone-design-system.md).

Follow-up 9 (iPhone only) added per-tab navigation stacks, a discard-changes question for form sheets, toolbar grouping by function, iOS 26 system colours with Increased-contrast variants, a higher glass legibility floor, 44 × 44 hit regions, and a per-icon audit with verified SF Symbols reference names: [`docs/iphone-icon-audit.md`](docs/iphone-icon-audit.md).

**Icon credit (iPhone variant):** the iPhone design language draws its icons with the [Icons8](https://icons8.com) "Apple SF Symbols" family (`sf-regular` / `sf-regular-filled`, free PNG tier, used under the Icons8 licence with a link to icons8.com, also shown in Profile › درباره). These are Icons8 artwork, not Apple's SF Symbols files. The sprite is `public/ios-symbols/sprite.png`; it is rebuilt with `docs/qa-scripts/i8-sprite.mjs`. Other design languages use Lucide (ISC).

## What's inside

| Area | Notes |
|---|---|
| **Design tokens** (`src/styles/tokens.css`) | <ul><li>Colour roles for dark (default) and light themes</li><li>Thirteen accent palettes (Material 3 tonal values, dark and light)</li><li>Per-subject colours (`--subj-*`)</li><li>Type scale (Vazirmatn variable), spacing, a set of corner shapes</li><li>Elevation, motion durations and easings, breakpoints, layout sizes, z-index scale</li></ul> |
| **Theme** | <ul><li>Choice of system, light or dark, plus accent colour and text size, saved in `hm:prefs`</li><li>A small inline script in `index.html` applies the theme before first paint, so there is no flash of the wrong theme</li><li>Updates `theme-color` to match</li></ul> |
| **Shell** | <ul><li>Under 600px: bottom navigation bar with 5 destinations in RTL order, an animated pill indicator and safe-area padding</li><li>600–1199px: navigation rail</li><li>1200px and up: expanded drawer, which can be collapsed</li><li>Contextual top app bar (small, medium or home variant) with back button, actions and a notification badge. The bar changes tone when you scroll.</li></ul> |
| **Screens** | <ul><li>Main tabs: خانه، برنامه، تکالیف، پیام‌ها، حساب کاربری</li><li>Detail screens: homework detail, message thread, امتیازات (points and class ranking), کارنامه (grades), حضور و غیاب (attendance), مطالعه (study planner: weekly plan, daily goal and log), announcements list and detail</li><li>Lesson detail opens as a bottom sheet</li></ul> |
| **Interactions** | <ul><li>Overlays: bottom sheets (drag down to dismiss), dialogs, menus, snackbars with undo</li><li>Chips, filters and tabs; button groups whose corners change shape</li><li>Ripple and state layers, haptics where the device supports them</li><li>The FAB collapses on scroll and moves up out of the way of snackbars</li></ul> |
| **Navigation** | <ul><li>History-based router: the system Back button closes the open overlay first, then the detail screen</li><li>Tabs don't pile up history entries</li><li>Scroll position is restored for each screen</li><li>Deep links work, for example `/homework/hw-math-sets` or `/messages/ch-math`</li></ul> |
| **Motion** | <ul><li>Material-style easings and durations (short exits, emphasised-decelerate entrances)</li><li>Shared-layout indicators for nav, day picker and calendar</li><li>Respects `prefers-reduced-motion`, and there is also an in-app «کاهش جلوه‌های حرکتی» switch</li><li>The only looping animation is the small "live" dot, and it stops when reduced motion is on</li></ul> |
| **PWA** | <ul><li>`manifest.webmanifest`: Persian name and short name, `dir: rtl`, standalone display</li><li>Icons: any, maskable and monochrome</li><li>Service worker: precaches the app shell and all screen chunks. Page loads try the network first, then fall back to the cached app, then to `offline.html`. Static assets are served cache-first.</li><li>An offline pill appears when there's no connection</li><li>Install row in Profile: uses the real `beforeinstallprompt` where available, otherwise shows manual steps for Chrome or iOS Safari</li></ul> |
| **Accessibility** | <ul><li>Semantic buttons and links, with `aria-pressed`, `aria-current` and `aria-label` where needed</li><li>Visible focus rings; focus is trapped in dialogs and sheets, and Escape closes them</li><li>Live regions for snackbars; touch targets of at least 48px</li></ul> |

### Live clock

The schedule and home screen run on the **real device clock** by default and stay current without a reload. The clock re-renders on every minute boundary, plus a 30-second heartbeat, and resyncs as soon as the app comes back to the foreground (`visibilitychange` / `focus`).

- **Schedule → status card** shows what is happening now: the lesson in progress with minutes left and a progress bar, the break and the next lesson, the countdown before school, the «کلاس‌های امروز تمام شد» state with tomorrow's first lesson, or the Thursday/Friday weekend state. Tapping the card opens the related lesson.
- **Day view:** finished lessons are marked «برگزار شد». The current lesson or break shows «اکنون» with the minutes left.
- **Week view:** today's row is tagged «امروز». Finished lessons (including earlier days this week) are dimmed with a check. The live cell gets a ring, a live dot and a progress strip, and the next lesson is outlined.

Profile → «ساعت نمایشی» is now **off by default**. Turning it on pins the time to 09:45 for demos, and the status card then says «نمایشی» instead of «زنده». Saved settings from earlier versions, which had the demo clock on, are migrated to the real clock once (prefs `v: 2`).

## Verified

I tested the production build (`vite preview`) with Playwright (Chromium):

- **Screen sizes:** 360×740, 412×915, 840×1000 and 1280×800, in both dark and light themes. No page scrolls sideways at any size, and there were no console errors or page errors.
- **Flows:**
  - Home → lesson sheet, then Back closes the sheet.
  - Home → homework detail: tick steps, mark done, undo via snackbar, open the attachment preview, then Back twice.
  - Messages: open a subject channel, view its 36 members in roster order, send a local message.
  - Points: Home card → points screen, filter my history, class ranking (podium, «رتبهٔ من» jump, zero and below-zero sections).
  - Theme switch, with the choice persisting.
  - Grades: expand a subject; ungraded subjects listed.
  - Accent colour: the 13 palettes sit in one horizontal scrolling row with previous/next arrow buttons. The arrows are disabled at each end and the selected colour scrolls into view. Tested in dark and light at 360px.
  - Live schedule: with Playwright's fake clock, checked Saturday mid-lesson, during a break, before school and after school, a Monday half-period, a Tuesday last lesson and a Thursday weekend. Advancing the clock 61 seconds updates the minutes left, 26 minutes moves into the break, and old saved prefs with the demo clock on migrate to the live clock.
  - Study: set a daily goal, add weekly plan sessions (subject, days, start time, duration), tick a session so it lands in the log, view the log chart.
  - Announcements: open one, and mark as read and unread.
  - Create a personal reminder.
  - Sort menu.
  - Schedule: pick a day (including Monday's half periods), switch to the week view, open a half-period lesson.
- **Service worker:** it takes control of the page, puts 29 entries in the precache, and after going offline both a tab and a lazy-loaded detail screen still render.

Screenshots are in `docs/screenshots/`.

## Known limitations (honest list)

- **Partial backend.**
  - Notes, personal reminders, read states and the old local study logs and plans are stored only on this device.
  - Grades, points, homework, attendance and study reports are stored in Supabase and are visible to the people allowed to see them.
  - Attachments are simulated previews; the «دریافت» (download) button is disabled because no file exists.
- **No real notifications.** The notification preferences and quiet hours are saved settings only. The app doesn't use the Push API or Notification API, and Profile states this.
- **Demo data and privacy.** All names, student identifiers, school details, staff labels, class rosters, timetable entries, homework, grades, points, attendance examples, announcements and messages in the committed demo fixtures are synthetic. They are provided only to demonstrate the interface and do not describe a real student, class or school. Live records are loaded only after an authorized user signs in; database access is governed by the existing Supabase policies.
- **Schedule.** The bundled timetable and bell times are illustrative demo fixtures. They can be replaced with a school's own schedule when configuring a deployment.
- **Study section starts empty.** There is no seeded study data. The weekly plan, the daily goal and the log are created entirely by the user and stored in `localStorage` (`hm:data:v2`). Changing that key reset older saved data once.
- **Subject channels are simulated group chats.** Each of the 13 subjects has a channel showing 36 members (the teacher, one demo student and 34 fictional classmates). The messages are sample data, and anything the demo user sends stays on the device.
- **Jalali calendar.** Dates come from the browser's `Intl` Persian calendar. Very old browsers without `Intl` calendar support will show incorrect dates.
- **Install prompt.**
  - The `beforeinstallprompt` path was not tested on a real phone (headless Chromium never fires it). The manual instructions for iOS and other browsers are text only.
  - I didn't run a Lighthouse PWA audit.
- **Haptics** use `navigator.vibrate`, which does nothing on iOS Safari and in most desktop browsers.
- **Bundle size.**
  - The first load is about 127 KB of gzipped JavaScript: React about 43 KB, Motion about 45 KB, app about 39 KB. The detail screens are split into separate chunks of 1–5 KB gzipped each. CSS is about 14 KB gzipped.
  - Motion is loaded with its full `domMax` feature set because drag-to-dismiss and shared layout need it. Writing these animations in plain CSS could cut that by about 30 KB.
- **Font.** Vazirmatn is self-hosted (woff2, `font-display: swap`). The Arabic-script subset is about 46 KB. Until it loads, text uses the system font (Tahoma, Segoe UI or a sans-serif fallback), which looks slightly different.
- **Not yet tested:**
  - Screen readers: I checked the ARIA markup in code but haven't run TalkBack or VoiceOver.
  - Real-device testing: no physical Android or iOS phone and no notch/safe-area hardware. Safe areas are handled with `env(safe-area-inset-*)` but were only checked in emulation.
  - Text size «درشت» (large) works but hasn't been checked on every screen at 360px width.
- **Unknown routes** fall back to Home. Unknown homework or thread IDs show a "not found" message instead of an error page.

## Structure

```
src/
  styles/        tokens.css · base.css · components.css · shell.css · screens.css
  lib/           store (localStorage state) · router · overlay (back-button stack) · clock
                 selectors · format (Persian digits/dates) · motion · ripple · pwa
  data/          subjects.ts · mock.ts
  components/    ui.tsx · overlays.tsx · shell.tsx · LessonSheet.tsx
  screens/       Home · Schedule · Homework · HomeworkDetail · Messages · Thread · Profile
                 Grades · Attendance · Reports · Announcements · AnnouncementDetail
  sw-template.js → emitted as dist/sw.js with a content-hashed precache list
public/          manifest.webmanifest · offline.html · icons/
```
