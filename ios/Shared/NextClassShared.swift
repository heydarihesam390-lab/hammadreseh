import Foundation

/// A lesson as the widget needs it: what to show, its colour and when it starts and ends.
struct WidgetLesson: Codable, Hashable {
    let subjectId: String
    let name: String
    let symbol: String
    let color: String
    let topic: String
    /// Minutes from midnight in Tehran time.
    let start: Int
    let end: Int
}

struct WidgetDay: Codable {
    /// 0 = Saturday … 6 = Friday.
    let day: Int
    let lessons: [WidgetLesson]
}

/// The week's timetable, shared with the widget through the App Group.
struct WidgetSchedule: Codable {
    let days: [WidgetDay]
    let updatedAt: Date

    static let weekdays = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"]
    static let schoolDays = 5
    static let tehran = TimeZone(identifier: "Asia/Tehran") ?? .current

    static var calendar: Calendar {
        var cal = Calendar(identifier: .persian)
        cal.timeZone = tehran
        return cal
    }

    static func schoolDay(_ date: Date) -> Int {
        calendar.component(.weekday, from: date) % 7
    }

    static func minutes(_ date: Date) -> Int {
        let parts = calendar.dateComponents([.hour, .minute], from: date)
        return (parts.hour ?? 0) * 60 + (parts.minute ?? 0)
    }

    /// The lessons of a weekday, earliest first.
    func lessons(on day: Int) -> [WidgetLesson] {
        (days.first { $0.day == day }?.lessons ?? []).sorted { $0.start < $1.start }
    }

    /// What the widget shows at a moment: the class in progress, the next class today,
    /// or the next one of the week on a holiday.
    func moment(at date: Date) -> NextClassMoment {
        let day = WidgetSchedule.schoolDay(date)
        let minute = WidgetSchedule.minutes(date)
        let today = lessons(on: day)
        if let current = today.first(where: { $0.start <= minute && minute < $0.end }) {
            return NextClassMoment(kind: .current, lesson: current, day: day, minutes: current.end - minute, dayLabel: nil)
        }
        if let next = today.first(where: { minute < $0.start }) {
            return NextClassMoment(kind: .nextToday, lesson: next, day: day, minutes: next.start - minute, dayLabel: nil)
        }
        for offset in 1...7 {
            let index = (day + offset) % 7
            if let first = lessons(on: index).first {
                let kind: NextClassMoment.Kind = day >= WidgetSchedule.schoolDays ? .holiday : .nextDay
                return NextClassMoment(kind: kind, lesson: first, day: index, minutes: nil,
                                       dayLabel: WidgetSchedule.weekdays[index])
            }
        }
        return NextClassMoment(kind: .none, lesson: nil, day: nil, minutes: nil, dayLabel: nil)
    }
}

/// What the widget shows at one moment of the day.
struct NextClassMoment: Equatable {
    enum Kind: Equatable {
        case current, nextToday, nextDay, holiday, none
    }

    let kind: Kind
    let lesson: WidgetLesson?
    /// Weekday of the lesson shown; 0 = Saturday.
    let day: Int?
    /// Minutes left of the class in progress, or until the next class today starts.
    let minutes: Int?
    /// The weekday's name when the lesson is not today.
    let dayLabel: String?
}

/// The App Group the app and its widget share.
enum WidgetShared {
    static let appGroup = "group.com.organizationName.Hammadreseh-iOS"
    static let scheduleKey = "widget.schedule.v1"
    static let kind = "NextClassWidget"

    static var defaults: UserDefaults? { UserDefaults(suiteName: appGroup) }

    static func load() -> WidgetSchedule? {
        guard let data = defaults?.data(forKey: scheduleKey) else { return nil }
        return try? JSONDecoder().decode(WidgetSchedule.self, from: data)
    }

    static func save(_ schedule: WidgetSchedule) {
        guard let data = try? JSONEncoder().encode(schedule) else { return }
        defaults?.set(data, forKey: scheduleKey)
    }

    static func clear() {
        defaults?.removeObject(forKey: scheduleKey)
    }
}

/// Persian text helpers the widget uses; the app has its own copy for the screens.
enum WidgetText {
    static func fa(_ value: String) -> String {
        let digits = Array("۰۱۲۳۴۵۶۷۸۹")
        return String(value.map { char in
            guard char.isASCII, let number = char.wholeNumberValue, digits.indices.contains(number) else { return char }
            return digits[number]
        })
    }

    static func fa(_ value: Int) -> String { fa(String(value)) }

    /// «۷:۳۰» from minutes after midnight.
    static func time(_ minutes: Int) -> String {
        fa("\(minutes / 60):\(String(format: "%02d", minutes % 60))")
    }

    /// «۷:۳۰ تا ۹:۰۰»
    static func range(_ lesson: WidgetLesson) -> String {
        "\(time(lesson.start)) تا \(time(lesson.end))"
    }
}
