# HamMadreseh for iOS

[English](README.md) · [فارسی](README.fa.md) · [Main project](../README.md) · [Persian project overview](../README.fa.md)

A native SwiftUI student application for iOS 26. It shares the Supabase school backend with the web application, but has its own native interface and local state.

## What it does

- **Sign-in with the school account.** The same username and password as the web and Android apps: no email address and no sign-up. The session is kept in the Keychain and renewed before it expires, service error codes are turned into Persian messages, and an account the school created with a first password is offered a password change once after signing in.
- **Four native tabs:** Home, Schedule, Homework and Account.
- **Home:** the running or next lesson, the day's lessons, shortcuts, points, the study summary and the nearest homework.
- **Schedule:** the weekly timetable with half-periods, a day view, a week list and a week table, a live lesson card and a lesson sheet.
- **Homework:** filters, search, steps with a checklist, local reminders and per-item progress.
- **Grades and attendance** with Jalali dates.
- **Points:** this term's total, the class rank, the full history with a positive/negative filter and the class ranking with podium, shared ranks and a "my rank" jump.
- **Study planner:** sessions (subject, weekdays, start, length), a daily goal, a seven-day chart, and a tick that logs the minutes.
- **Exam schedule:** the school's exams grouped by Jalali day, with today/tomorrow markers, a countdown and past exams marked as held.
- **Requests:** leave, certificate, grade correction and other requests, stored per account.
- **Advisor:** a chat with the school's AI advisor, which reads a summary of this account's homework, today's and tomorrow's schedule, grades and points. The conversation is kept on the device, per account, and can be cleared.
- **Announcements, settings, language and appearance:** Persian, English or device language (English switches the layout to left-to-right, uses Latin digits and Gregorian dates, and translates the widget text and reminders while leaving school data untranslated), system/light/dark, a fixed indigo accent colour, text size, reminder hour, and the About and copyright sections.
- **Demo mode** with fictional data, so the app can be tried without a school account or backend.

Persian right-to-left (or English left-to-right) interface, Jalali or Gregorian dates, Tehran school-time conventions, Dynamic Type and light/dark appearance throughout.

Homeworks progress, announcements read state, the study plan, requests and the chosen appearance are stored on the device and are not synchronized with the web application. Assignment reminders use local iOS notifications; remote push notifications are not configured. Staff dashboards are not part of this app.

## Requirements

- macOS with a compatible Xcode version.
- An iOS Simulator or a supported physical iPhone/iPad for runtime testing.
- A configured Supabase project for live sign-in and school data. Demo mode does not require it.

## Open and run

1. Open [`HammadresehIOS.xcodeproj`](HammadresehIOS.xcodeproj) in Xcode.
2. Select the `HammadresehIOS` scheme.
3. Choose an iOS Simulator or connected device.
4. Build and run the app.
5. Choose **مشاهدهٔ نسخهٔ نمونه** (View Demo) to explore the fictional sample experience.

From the command line:

```bash
cd ios
xcodebuild -project HammadresehIOS.xcodeproj -scheme HammadresehIOS \
  -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

The `iOS build` workflow (`.github/workflows/ios-build.yml`) runs that build on every change under `ios/`.

## Supabase configuration

For real student accounts, provide the project URL and a **publishable** key (`sb_publishable_...`) or a legacy Supabase anon key through a secure build-time configuration mechanism. The app must never contain a `service_role` key, database password, or other privileged secret.

[`ENCRYPTED_KEYS.plist`](Hammadreseh%20iOS/ENCRYPTED_KEYS.plist) holds that URL and publishable key, encrypted with the scheme the app decrypts at launch. The publishable key is the one the web application already ships to every browser; it is protected by row-level security, not by secrecy.

The app checks the signed-in session and rejects staff accounts. School records are fetched with the user's access token and rely on the existing database policies. Review the Supabase RLS policies before connecting real school data. No database migration is required when the backend already matches the schema used by the web application.

Do not treat encryption or obfuscation inside a client bundle as secret storage: anything shipped in an iOS app can be extracted. Keep privileged credentials on the server.

## Smoke test

- Launch the app and open **View Demo**.
- Switch between all four tabs.
- Open the weekly timetable and a lesson sheet.
- Complete a homework checklist item, close the app, and verify that local progress remains after relaunch.
- Open the points card, switch to the class ranking and tap «رتبهٔ من».
- Open Study, set a goal, add a session, tick it and check the chart and the Home card.
- Open برنامهٔ امتحانی and درخواست‌ها from Home and try the empty states.
- Change the appearance and text size in Account › Settings, then reopen the app to confirm they survived.
- Check dark mode and a larger accessibility text size.
- With a test Supabase account, verify that a wrong password shows «نام کاربری یا رمز عبور درست نیست», that a student can access only the records allowed by RLS, and that a staff account is rejected.

## Project layout

```text
ios/
├── Hammadreseh iOS/          SwiftUI application source and assets
├── Hammadreseh iOSTests/     Unit tests
├── Hammadreseh iOSUITests/   UI tests
└── HammadresehIOS.xcodeproj  Xcode project and shared scheme
```

See the [main README](../README.md) for the complete platform overview and repository-wide setup.
