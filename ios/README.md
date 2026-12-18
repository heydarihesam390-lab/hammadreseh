# هم‌مدرسه برای آیفون

A native SwiftUI student app for iOS 26, inspired by the iPhone design language of the web app. It shares the school backend, not the web UI. The web and Android applications live at the repository root; this native project lives in `ios/`.

- Four native tabs: Home, Schedule, Homework, and Account. Homework details, grades, attendance, the study log and announcements use native navigation. Lesson details open in a sheet.
- Persian right-to-left interface, Jalali dates, Tehran school hours, system text sizes and light/dark appearance. The demo uses fictional data and requires no account or backend.
- For real student accounts, configure `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with the same project used by the web app. A legacy `anon` key is also accepted; never use a `service_role` or secret key. No database migrations are needed for the schema already used by the web app.
- School records are fetched using the signed-in user's session and existing database policies. The session is stored in Keychain. Homework progress, announcement read status and the study log are device-local, not synced to the web. Assignment reminders are local iOS notifications; no push notifications are configured.
- This first release is student-only. Staff tools, the advisor, exam schedules and school requests are not included.

## Smoke check

Use Run and open «مشاهدهٔ نسخهٔ نمونه». Switch between the four tabs, switch to the weekly timetable, open a lesson sheet, and complete a homework checklist item. Reopen the app and confirm the local progress survives. Check the interface in dark mode and at an accessibility text size. With Supabase configured, verify that a test student sees their own grades, attendance, class timetable and announcements and that a staff account is declined.
