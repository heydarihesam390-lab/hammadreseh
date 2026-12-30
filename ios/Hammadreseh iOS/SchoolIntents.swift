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
            return "اول برنامه را باز کنید و وارد حساب مدرسه شوید تا داده‌های مدرسه روی دستگاه ذخیره شوند."
        }
        return "هنوز داده‌ای از مدرسه روی این دستگاه ذخیره نشده است. اینترنت را وصل کنید و برنامه را یک بار باز کنید."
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
            return "کلاس \(subject(slot)) • ساعت \(slot.time) • \(fa(slot.end - minute)) دقیقهٔ باقی‌مانده."
        }
        if let slot = slots.first(where: { minute < $0.start }) {
            return "کلاس بعدی: \(subject(slot)) • ساعت \(slot.time) • \(fa(slot.start - minute)) دقیقهٔ دیگر."
        }
        guard let next = weekClass(after: day, in: timetable) else {
            return "برنامهٔ کلاسی روی این دستگاه ثبت نشده است."
        }
        if day < SchoolCalendar.schoolDays {
            return "کلاس‌های امروز تمام شد. کلاس بعدی: \(SchoolCalendar.weekdays[next.day])، \(subject(next.slot)) • ساعت \(next.slot.time)."
        }
        return "امروز تعطیل است. کلاس بعدی هفته: \(SchoolCalendar.weekdays[next.day])، \(subject(next.slot)) • ساعت \(next.slot.time)."
    }

    static func todaySchedule() -> String {
        guard let loaded = load() else { return missing() }
        let timetable = loaded.data.timetable
        let day = SchoolCalendar.schoolDay(.now)
        if day >= SchoolCalendar.schoolDays {
            if let next = weekClass(after: day, in: timetable) {
                return "امروز (\(SchoolCalendar.weekdays[day])) تعطیل است. کلاس بعدی هفته: \(SchoolCalendar.weekdays[next.day])، \(subject(next.slot)) • ساعت \(next.slot.time)."
            }
            return "امروز (\(SchoolCalendar.weekdays[day])) تعطیل است و کلاس بعدی در برنامه ثبت نشده است."
        }
        let slots = ScheduleSlot.forDay(day, in: timetable)
        guard !slots.isEmpty else { return "امروز کلاسی ندارید." }
        let list = slots.map { "\(subject($0)) \($0.time)" }.joined(separator: "، ")
        return "برنامهٔ امروز، \(fa(slots.count)) کلاس: \(list)."
    }

    static func openHomework() -> String {
        guard let loaded = load() else { return missing() }
        let done = completed(owner: loaded.owner)
        let open = loaded.data.assignments.filter { !done.contains($0.id) }.sorted { $0.dueAt < $1.dueAt }
        guard !open.isEmpty else { return "تکلیف بازی ندارید." }
        let now = Date.now
        let list = open.prefix(3).map {
            "\(Subject.forID($0.subjectId).name): \($0.title) (\(dueLabel($0.dueAt, now: now)))"
        }.joined(separator: "، ")
        return "\(fa(open.count)) تکلیف باز دارید: \(list)."
    }

    static func dueLabel(_ date: Date, now: Date) -> String {
        let calendar = SchoolCalendar.calendar
        let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: now),
                                          to: calendar.startOfDay(for: date)).day ?? 0
        switch days {
        case 0: return "امروز"
        case 1: return "فردا"
        case 2: return "پس‌فردا"
        case -1: return "دیروز"
        default:
            if days > 2, days < 7 { return SchoolCalendar.label(date) }
            if days < -1, days > -7 { return "\(fa(-days)) روز پیش" }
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
