# HamMadreseh

[English](README.md) · [Persian README](README.fa.md) · [Live application](https://hammadreseh.vercel.app)

**A cross-platform school companion for Windows 11, Android, iOS, and the web.** HamMadreseh brings schedules, homework, grades, attendance, announcements, study tracking, and role-based school tools into one connected experience.

## Applications

| Target | Technology | Status and scope |
|---|---|---|
| Native Windows 11 | WinUI 3 | Native Windows desktop application. |
| Web / PWA | React 18, TypeScript, Vite | Main cross-platform web application; installable and includes an offline app shell. |
| Android | Capacitor 7, Android project | The current APK runs the web application. A fully native Android app is in development and will replace it. |
| Native iOS | SwiftUI, Xcode project | Native student app in [`ios/`](ios/): sign-in with the school account, home, schedule, homework, points and class ranking, grades, attendance, the study planner, the exam schedule, requests, announcements and appearance settings. |

The web application offers four selectable design languages over one shared codebase: **Windows 11**, **Windows 10**, **Android / Material 3 Expressive**, and an **iPhone-inspired design**. The iPhone web theme is a browser implementation, not a native iOS interface. The SwiftUI app in `ios/` is the separate native iOS application.

## Features

- **Student experience:** home dashboard, class timetable, homework and checklists, grades, attendance, points, announcements, study plans, study logs, and personal reminders.
- **School staff tools:** role-based views for administrators, deputies, and teachers, including student records, grade and attendance entry, class schedules, homework, announcements, and reports.
- **AI study advisor:** an optional advisor flow in the web application. Students choose whether to share permitted context; the Supabase Edge Function forwards requests to the configured AI provider.
- **Personalization:** light/dark/system themes, accent palettes, text sizing, reduced motion, and device-specific design languages.
- **Navigation and accessibility:** responsive navigation, keyboard support, focus handling, reduced-motion support, and touch-friendly controls.
- **Offline behaviour:** the PWA caches its application shell and static assets. This does not make every server-backed record available offline.

## Architecture

```text
HamMadreseh/
├── src/                 React + TypeScript web application
├── public/              PWA manifest, icons, and static assets
├── android/             Current Capacitor Android project
├── ios/                 Native SwiftUI iOS project
├── supabase/            SQL schema, policies, and Edge Functions
├── docs/                Architecture notes, audits, and QA guides
└── .github/workflows/   CI workflows
```

- **Windows 11:** native WinUI 3 desktop application.
- **Web:** React, TypeScript, Vite, Motion, Lucide, and Supabase JS.
- **Android:** current Capacitor-based package around the web application; a native Android application is under development and will replace it.
- **iOS:** SwiftUI application with its own Xcode project and tests.
- **Backend:** Supabase Auth and PostgreSQL with row-level security (RLS), plus Edge Functions.

## Data, privacy, and security

- The committed mock names, identifiers, schedules, grades, points, attendance examples, announcements, and messages are synthetic demonstration data. They do not describe real students or a real school.
- Live school records are requested after sign-in and are subject to the configured Supabase policies. Correct RLS policies and server configuration are essential; the client interface is not a security boundary.
- Some personal preferences, reminders, read states, and study information are stored locally, depending on the feature. The web and native iOS applications do not currently synchronize every local-only item with one another.
- The iOS app uses a Supabase publishable key (or a legacy anon key) for client access. **Never place a `service_role` key, database password, or other privileged secret in a client app or public repository.** Publishable keys rely on RLS and server-side controls; they are not substitutes for those controls.
- The AI advisor should only receive information the user has explicitly permitted the app to share. Review the Edge Function and provider configuration before deploying it for real users.

## Getting started

### Android

The current Android project is based on Capacitor. Open it in Android Studio and follow the project's Android build workflow. The native Android application is in development and will replace the current web-based APK. The project is under [`android/`](android/).

### Native iOS

Open [`ios/HammadresehIOS.xcodeproj`](ios/HammadresehIOS.xcodeproj) in Xcode. See the [iOS guide](ios/README.md) for the current feature scope, configuration requirements, and smoke checks. Do not commit real credentials or signing assets.

## Documentation

- [Documentation index](docs/README.md)
- [Design-system architecture and status](docs/design-systems-plan.md)
- [iPhone web design-system audit](docs/iphone-design-system.md)
- [iPhone icon audit](docs/iphone-icon-audit.md)
- [Windows 11 design architecture proposal](docs/windows-11-design-architecture.md)
- [QA scripts and instructions](docs/qa-scripts/README.md)
- [Feature comparison](docs/dayamooz-comparison.md)
- [Changelog](CHANGELOG.md) · [Persian changelog](CHANGELOG.fa.md)
- [Copyright and intellectual property](COPYRIGHT.md) · [Persian copyright notice](COPYRIGHT.fa.md)

## Verification and limitations

The repository contains automated tests and documented browser checks, but not every platform has been verified on physical hardware. The web UI has been exercised in Chromium; native platform projects require their respective development environments and devices or simulators for full validation. Do not interpret a successful web build as proof that the Windows, Android, or iOS targets build successfully.

The native iOS app is student-focused: staff workflows and the AI advisor are not included there. Some web features are local-only or have simulated previews; see the in-app limitations and the documentation before relying on them in production.

## Release

The next release is coming soon.

## License

HamMadreseh is a proprietary project. All rights in the project code and original assets are reserved by the rights holder unless a component is explicitly identified as third-party material under its own licence. Repository visibility does not grant a licence to reuse the project. See [`COPYRIGHT.md`](COPYRIGHT.md) and the in-app copyright section for details and third-party attributions.
