# HamMadreseh for iOS

[English](README.md) · [فارسی](README.fa.md) · [Main project](../README.md) · [Persian project overview](../README.fa.md)

A native SwiftUI student application for iOS. It shares the Supabase school backend with the web application, but has its own native interface and local state.

## Current scope

- Four native tabs: Home, Schedule, Homework, and Account.
- Native navigation for homework details, grades, attendance, study history, and announcements.
- Persian right-to-left interface, Jalali dates, Tehran school-time conventions, system text sizing, and light/dark appearance.
- A fictional demo mode that can be explored without a school account or backend connection.
- Student sign-in and student-scoped school records when Supabase is configured.

This is an early student-focused release. Staff dashboards, the AI advisor, exam schedules, and school requests are not included. Local homework progress, announcement read state, and study log are stored on the device and are not synchronized with the web application. Assignment reminders use local iOS notifications; remote push notifications are not configured.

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

## Supabase configuration

For real student accounts, provide the project URL and a **publishable** key (`sb_publishable_...`) or a legacy Supabase anon key through a secure build-time configuration mechanism. The app must never contain a `service_role` key, database password, or other privileged secret.

The app checks the signed-in session and rejects staff accounts. School records are fetched with the user's access token and rely on the existing database policies. Review the Supabase RLS policies before connecting real school data. No database migration is required when the backend already matches the schema used by the web application.

Do not treat encryption or obfuscation inside a client bundle as secret storage: anything shipped in an iOS app can be extracted. Keep privileged credentials on the server.

## Smoke test

- Launch the app and open **View Demo**.
- Switch between all four tabs.
- Open the weekly timetable and a lesson sheet.
- Complete a homework checklist item, close the app, and verify that local progress remains after relaunch.
- Check dark mode and a larger accessibility text size.
- With a test Supabase account, verify that a student can access only the records allowed by RLS and that a staff account is rejected.

## Project layout

```text
ios/
├── Hammadreseh iOS/          SwiftUI application source and assets
├── Hammadreseh iOSTests/     Unit tests
├── Hammadreseh iOSUITests/   UI tests
└── HammadresehIOS.xcodeproj  Xcode project and shared scheme
```

See the [main README](../README.md) for the complete platform overview and repository-wide setup.
