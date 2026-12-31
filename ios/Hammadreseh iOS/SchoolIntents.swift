import AppIntents
import Foundation
import SwiftUI

/// The page a shortcut wants the app to open on.
enum ShortcutPage: Hashable {
    case schedule, homework
}

/// The lesson a widget asked to open: its weekday and subject.
struct ShortcutLesson: Equatable {
    let day: Int
    let subjectId: String
}

extension Notification.Name {
    static let schoolShortcut = Notification.Name("ir.hammadreseh.shortcut")
}

/// Hands a shortcut's or widget's request to the open app; the tabs and the schedule act on it.
final class ShortcutRouter {
    static let shared = ShortcutRouter()
    private let lock = NSLock()
    private var requested: ShortcutPage?
    private var lesson: ShortcutLesson?

    var page: ShortcutPage? {
        lock.lock()
        defer { lock.unlock() }
        return requested
    }

    func open(_ page: ShortcutPage) {
        lock.lock()
        requested = page
        lesson = nil
        lock.unlock()
        post()
    }

    /// Opens the app on the schedule at one lesson of a day.
    func openLesson(day: Int, subjectId: String) {
        lock.lock()
        requested = .schedule
        lesson = ShortcutLesson(day: day, subjectId: subjectId)
        lock.unlock()
        post()
    }

    func take(_ page: ShortcutPage) {
        lock.lock()
        if requested == page { requested = nil }
        lock.unlock()
    }

    func takeLesson() -> ShortcutLesson? {
        lock.lock()
        defer { lock.unlock() }
        let value = lesson
        lesson = nil
        return value
    }

    private func post() {
        DispatchQueue.main.async {
            NotificationCenter.default.post(name: .schoolShortcut, object: nil)
        }
    }
}

/// What the shortcuts say, read only from the school data saved on this device for this account.
private enum ShortcutText {
    static func load() -> (owner: String, data: SchoolData)? {
        guard let session = SessionVault.read(),
              let cached = SchoolCache.read(owner: session.user.id) else { return nil }
        return (session.user.id, cached.data)
    }

    static func missing() -> String {
        if SessionVault.read() == nil {
            return L("اول برنامه را باز کنید و وارد حساب مدرسه شوید تا داده‌های مدرسه روی دستگاه ذخیره شوند.",
                     "Open the app first and sign in to your school account so school data is saved on this device.")
        }
        return L("هنوز داده‌ای از مدرسه روی این دستگاه ذخیره نشده است. اینترنت را وصل کنید و برنامه را یک بار باز کنید.",
                 "No school data is saved on this device yet. Connect to the internet and open the app once.")
    }

    static func subject(_ slot: ScheduleSlot) -> String {
        Subject.forID(slot.lesson.subjectId).name
    }

    /// The first class of the next school day after `day`, wrapping around the week.
    static func weekClass(after day: Int, in timetable: [[Period]]) -> (day: Int, slot: ScheduleSlot)? {
        for offset in 1...7 {
            let index = (day + offset) % 7
            if let slot = ScheduleSlot.forDay(index, in: timetable).first { return (index, slot) }
        }
        return nil
    }

    static func nextClass() -> String {
        guard let loaded = load() else { return missing() }
        let timetable = loaded.data.timetable
        let now = Date.now
        let day = SchoolCalendar.schoolDay(now)
        let minute = SchoolCalendar.minutes(now)
        let slots = ScheduleSlot.forDay(day, in: timetable)

        if let slot = slots.first(where: { $0.start <= minute && minute < $0.end }) {
            return L("کلاس \(subject(slot)) • ساعت \(slot.time) • \(fa(slot.end - minute)) دقیقهٔ باقی‌مانده.",
                     "\(subject(slot)) class • \(slot.time) • \(fa(slot.end - minute)) minutes left.")
        }
        if let slot = slots.first(where: { minute < $0.start }) {
            return L("کلاس بعدی: \(subject(slot)) • ساعت \(slot.time) • \(fa(slot.start - minute)) دقیقهٔ دیگر.",
                     "Next class: \(subject(slot)) • \(slot.time) • in \(fa(slot.start - minute)) minutes.")
        }
        guard let next = weekClass(after: day, in: timetable) else {
            return L("برنامهٔ کلاسی روی این دستگاه ثبت نشده است.", "No timetable is saved on this device.")
        }
        if day < SchoolCalendar.schoolDays {
            return L("کلاس‌های امروز تمام شد. کلاس بعدی: \(SchoolCalendar.weekdays[next.day])، \(subject(next.slot)) • ساعت \(next.slot.time).",
                     "Today’s classes are over. Next class: \(SchoolCalendar.weekdays[next.day]), \(subject(next.slot)) • \(next.slot.time).")
        }
        return L("امروز تعطیل است. کلاس بعدی هفته: \(SchoolCalendar.weekdays[next.day])، \(subject(next.slot)) • ساعت \(next.slot.time).",
                 "Today is a holiday. Next class this week: \(SchoolCalendar.weekdays[next.day]), \(subject(next.slot)) • \(next.slot.time).")
    }

    static func todaySchedule() -> String {
        guard let loaded = load() else { return missing() }
        let timetable = loaded.data.timetable
        let day = SchoolCalendar.schoolDay(.now)
        if day >= SchoolCalendar.schoolDays {
            if let next = weekClass(after: day, in: timetable) {
                return L("امروز (\(SchoolCalendar.weekdays[day])) تعطیل است. کلاس بعدی هفته: \(SchoolCalendar.weekdays[next.day])، \(subject(next.slot)) • ساعت \(next.slot.time).",
                         "Today (\(SchoolCalendar.weekdays[day])) is a holiday. Next class this week: \(SchoolCalendar.weekdays[next.day]), \(subject(next.slot)) • \(next.slot.time).")
            }
            return L("امروز (\(SchoolCalendar.weekdays[day])) تعطیل است و کلاس بعدی در برنامه ثبت نشده است.",
                     "Today (\(SchoolCalendar.weekdays[day])) is a holiday and no next class is scheduled.")
        }
        let slots = ScheduleSlot.forDay(day, in: timetable)
        guard !slots.isEmpty else { return L("امروز کلاسی ندارید.", "You have no classes today.") }
        let list = slots.map { "\(subject($0)) \($0.time)" }.joined(separator: L("، ", ", "))
        return L("برنامهٔ امروز، \(fa(slots.count)) کلاس: \(list).",
                 "Today’s schedule, \(fa(slots.count)) \(slots.count == 1 ? "class" : "classes"): \(list).")
    }

    static func openHomework() -> String {
        guard let loaded = load() else { return missing() }
        let done = completed(owner: loaded.owner)
        let open = loaded.data.assignments.filter { !done.contains($0.id) }.sorted { $0.dueAt < $1.dueAt }
        guard !open.isEmpty else { return L("تکلیف بازی ندارید.", "You have no open homework.") }
        let now = Date.now
        let list = open.prefix(3).map {
            "\(Subject.forID($0.subjectId).name): \($0.title) (\(dueLabel($0.dueAt, now: now)))"
        }.joined(separator: L("، ", ", "))
        return L("\(fa(open.count)) تکلیف باز دارید: \(list).",
                 "You have \(fa(open.count)) open \(open.count == 1 ? "assignment" : "assignments"): \(list).")
    }

    static func dueLabel(_ date: Date, now: Date) -> String {
        let calendar = SchoolCalendar.calendar
        let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: now),
                                          to: calendar.startOfDay(for: date)).day ?? 0
        switch days {
        case 0: return L("امروز", "today")
        case 1: return L("فردا", "tomorrow")
        case 2: return L("پس‌فردا", "in two days")
        case -1: return L("دیروز", "yesterday")
        default:
            if days > 2, days < 7 { return SchoolCalendar.label(date) }
            if days < -1, days > -7 { return L("\(fa(-days)) روز پیش", "\(fa(-days)) days ago") }
            return SchoolCalendar.label(date)
        }
    }

    /// The homework ticked off on this device for the account.
    private static func completed(owner: String) -> Set<String> {
        guard let data = UserDefaults.standard.data(forKey: "school-progress.\(owner)"),
              let value = try? JSONDecoder().decode(Progress.self, from: data) else { return [] }
        return value.completed
    }

    /// Only the `completed` field is read here; the rest of the saved progress is ignored.
    private struct Progress: Decodable {
        let completed: Set<String>

        init(from decoder: Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            completed = try container.decodeIfPresent(Set<String>.self, forKey: .completed) ?? []
        }

        private enum CodingKeys: String, CodingKey { case completed }
    }
}

private func dialog(_ text: String) -> IntentDialog {
    IntentDialog(LocalizedStringResource(stringLiteral: text))
}

struct NextClassIntent: AppIntent {
    static let title: LocalizedStringResource = "کلاس بعدی"
    static let description = IntentDescription("درس جاری یا کلاس بعدی را با ساعت و دقیقه‌های باقی‌مانده می‌گوید.")
    static let supportedModes: IntentModes = .foreground

    func perform() async throws -> some IntentResult & ProvidesDialog {
        ShortcutRouter.shared.open(.schedule)
        return .result(dialog: dialog(ShortcutText.nextClass()))
    }
}

struct OpenHomeworkIntent: AppIntent {
    static let title: LocalizedStringResource = "تکالیف باز"
    static let description = IntentDescription("تعداد تکالیف باز و نزدیک‌ترین سه مورد را می‌گوید.")
    static let supportedModes: IntentModes = .foreground

    func perform() async throws -> some IntentResult & ProvidesDialog {
        ShortcutRouter.shared.open(.homework)
        return .result(dialog: dialog(ShortcutText.openHomework()))
    }
}

struct TodayScheduleIntent: AppIntent {
    static let title: LocalizedStringResource = "برنامهٔ امروز"
    static let description = IntentDescription("درس‌های امروز را با ساعتشان فهرست می‌کند.")
    static let supportedModes: IntentModes = .foreground

    func perform() async throws -> some IntentResult & ProvidesDialog {
        ShortcutRouter.shared.open(.schedule)
        return .result(dialog: dialog(ShortcutText.todaySchedule()))
    }
}

/// The three shortcuts appear in Siri and the Shortcuts app; no extension is needed.
struct SchoolShortcutProvider: AppShortcutsProvider {
    @AppShortcutsBuilder
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: NextClassIntent(),
                    phrases: ["کلاس بعدی در \(.applicationName)",
                              "کلاس بعدی من در \(.applicationName)",
                              "درس بعدی من در \(.applicationName)"],
                    shortTitle: "کلاس بعدی",
                    systemImageName: "calendar")
        AppShortcut(intent: OpenHomeworkIntent(),
                    phrases: ["تکالیف باز در \(.applicationName)",
                              "تکالیف باز من در \(.applicationName)"],
                    shortTitle: "تکالیف باز",
                    systemImageName: "checklist")
        AppShortcut(intent: TodayScheduleIntent(),
                    phrases: ["برنامهٔ امروز در \(.applicationName)",
                              "برنامهٔ امروز من در \(.applicationName)",
                              "درس‌های امروز در \(.applicationName)"],
                    shortTitle: "برنامهٔ امروز",
                    systemImageName: "calendar.badge.clock")
    }
}
