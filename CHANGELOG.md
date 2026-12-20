# Changelog

[English](CHANGELOG.md) · [فارسی](CHANGELOG.fa.md)

This file records notable changes to HamMadreseh. It is not a guarantee that every listed feature is available on every platform.

## 4.9.0

### Native iOS app in this repository
- The SwiftUI project under `ios/` is now complete: sign-in with the school username and password, home, the weekly schedule, homework, points and class ranking, grades, attendance, the study planner with a daily goal and chart, the exam schedule, requests, announcements and appearance settings.
- The iOS build workflow now runs only on changes under `ios/` and compiles the project for the simulator.
- The guide is in [`ios/README.md`](ios/README.md), with its Persian twin in [`ios/README.fa.md`](ios/README.fa.md).

## 4.8.0

### Grade entry and grade types
- Improved alignment and spacing in the grade-entry form.
- Standardized the Add and Save actions with the app's full-width primary button style.
- Added grouped grade types for classroom work and exams, including class grades, activities, questions, exams, monthly tests, midterms, and term exams.
- Grade types are displayed in grade lists and student academic details.
- Added the database migration `supabase/grade-kind.sql`. Existing grades without a type remain unchanged until edited.

### Student academic details
- Each subject in the academic tab can expand to show its grade title, date, and score.
- Separated Grades and Points into distinct home-screen cards.
- Added a printable A4 student report with grade summaries, averages, points, lateness, and attendance details.

### Deputy access and student profiles
- Expanded the educational deputy's access to the student and class data needed for academic oversight, reports, announcements, attendance, exam schedules, and requests.
- Account management for teachers and deputies remains an administrator-only action.
- Added a full student profile for administrators and deputies, including student and guardian details, emergency contacts, and staff notes.
- Restricted full profile details to authorized staff roles through database policies.
- Added in-app student creation with a generated initial password and an optional first-login password-change prompt.
- Profile change history records changed field names, not the previous or new field values.

### Fixes
- Fixed a profile-tab navigation issue that could reopen a screen already launched from the home page.

## 4.7.60

### AI study advisor
- Added an optional student-facing advisor chat to the web application.
- Added a consent step before sharing permitted context with the advisor, plus controls to review access and clear the conversation.
- Added advisor entry points from Study, Study Reports, Homework, and Grades.
- Added the Supabase `student-advisor` Edge Function, configured to call the selected OpenRouter model.
- Added visible error reporting for advisor service failures.

### Other changes
- Added class-specific weekly timetables.
- Updated the intellectual-property notice and in-app attribution section.
- Aligned advisor screens with the shared design tokens and light/dark themes.

## 4.7.0

Previous baseline release.
