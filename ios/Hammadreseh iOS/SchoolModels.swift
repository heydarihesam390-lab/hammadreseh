import Foundation
import SwiftUI

struct Subject {
    let name: String
    let symbol: String
    let color: Color

    static func forID(_ id: String) -> Subject {
        switch id {
        case "math": Subject(name: "ریاضی", symbol: "function", color: .blue)
        case "science": Subject(name: "علوم تجربی", symbol: "flask.fill", color: .green)
        case "farsi": Subject(name: "ادبیات فارسی", symbol: "feather", color: .pink)
        case "quran": Subject(name: "قرآن", symbol: "book.fill", color: .teal)
        case "defense": Subject(name: "آمادگی دفاعی", symbol: "shield.fill", color: .indigo)
        case "religion": Subject(name: "از من تا خدا", symbol: "heart.text.square.fill", color: .brown)
        case "writing", "dictation": Subject(name: id == "writing" ? "نگارش" : "املا فارسی", symbol: "pencil.line", color: .purple)
        case "social": Subject(name: "مطالعات اجتماعی", symbol: "building.columns.fill", color: .orange)
        case "english": Subject(name: "زبان انگلیسی", symbol: "globe", color: .orange)
        case "art": Subject(name: "هنر", symbol: "paintpalette.fill", color: .cyan)
        case "pe": Subject(name: "ورزش", symbol: "dumbbell.fill", color: .green)
        case "tech": Subject(name: "کار و فناوری", symbol: "wrench.fill", color: .indigo)
        case "arabic": Subject(name: "زبان عربی", symbol: "character.book.closed.fill", color: .teal)
        default: Subject(name: "درس", symbol: "book.fill", color: .indigo)
        }
    }
}

struct Lesson: Codable, Hashable {
    let subjectId: String
    let topic: String
    var note: String? = nil
    var teacher: String? = nil
}

struct Period: Codable {
    let subjectId: String?
    let topic: String?
    var note: String? = nil
    var teacher: String? = nil
    var split: [Lesson]? = nil

    var lessons: [Lesson] {
        if let split, !split.isEmpty { return Array(split.prefix(2)) }
        guard let subjectId else { return [] }
        return [Lesson(subjectId: subjectId, topic: topic ?? "", note: note, teacher: teacher)]
    }
}

struct ScheduleSlot: Identifiable, Hashable {
    let period: Int
    let half: Int
    let start: Int
    let end: Int
    let lesson: Lesson
    var id: String { "\(period)-\(half)" }
    var time: String { "\(SchoolCalendar.time(start)) تا \(SchoolCalendar.time(end))" }

    static func forDay(_ day: Int, in timetable: [[Period]]) -> [ScheduleSlot] {
        let hours: [(Int, Int)]
        switch day {
        case 0: hours = [(450, 535), (550, 635), (655, 740), (755, 840)]
        case 2: hours = [(450, 570), (585, 705), (720, 840)]
        case 1, 3, 4: hours = [(450, 540), (560, 650), (660, 750)]
        default: return []
        }
        guard timetable.indices.contains(day) else { return [] }
        return zip(timetable[day], hours).enumerated().flatMap { pair -> [ScheduleSlot] in
            let (index, item) = pair
            let (period, hour) = item
            let (start, end) = hour
            let lessons = period.lessons
            let mid = (start + end) / 2
            return lessons.enumerated().map { i, lesson in
                ScheduleSlot(period: index + 1, half: lessons.count == 2 ? i + 1 : 0,
                             start: i == 1 ? mid : start, end: lessons.count == 2 && i == 0 ? mid : end,
                             lesson: lesson)
            }
        }
    }
}

struct SchoolCalendar {
    static let weekdays = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"]
    static let tehran = TimeZone(identifier: "Asia/Tehran") ?? .current
    static var calendar: Calendar {
        var cal = Calendar(identifier: .persian)
        cal.timeZone = tehran
        return cal
    }
    static func schoolDay(_ date: Date) -> Int { calendar.component(.weekday, from: date) % 7 }
    static func minutes(_ date: Date) -> Int {
        let parts = calendar.dateComponents([.hour, .minute], from: date)
        return (parts.hour ?? 0) * 60 + (parts.minute ?? 0)
    }
    static func weekDate(_ day: Int, from date: Date = .now) -> Date {
        calendar.date(byAdding: .day, value: day - schoolDay(date), to: date) ?? date
    }
    static func time(_ minutes: Int) -> String { fa("\(minutes / 60):\(String(format: "%02d", minutes % 60))") }
    static func label(_ date: Date, time: Bool = false) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "fa_IR")
        formatter.calendar = calendar
        formatter.timeZone = tehran
        formatter.dateFormat = time ? "d MMMM، HH:mm" : "EEEE d MMMM"
        return formatter.string(from: date)
    }
    static func dayLabel(_ raw: String) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = tehran
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.date(from: raw).map { label($0) } ?? fa(raw)
    }
}

func fa(_ value: String) -> String {
    forPersianDigits(value)
}
func fa(_ value: Int) -> String { fa(String(value)) }
private func forPersianDigits(_ value: String) -> String {
    let digits = Array("۰۱۲۳۴۵۶۷۸۹")
    return String(value.map { char in
        guard char.isASCII, let n = char.wholeNumberValue, digits.indices.contains(n) else { return char }
        return digits[n]
    })
}

struct Assignment: Decodable, Identifiable, Hashable {
    let id: String
    let subjectId: String
    let title: String
    let description: String
    let priority: String
    let steps: [String]?
    let dueAt: Date
}

struct Bulletin: Decodable, Identifiable, Hashable {
    let id: String
    let title: String
    let summary: String
    let body: [String]
    let tag: String
    let author: String
    let pinned: Bool?
    let classes: [String]?
}

struct Grade: Decodable, Identifiable {
    let id: String
    let subjectId: String
    let score: Double
    let max: Double
    let title: String?
    let givenOn: String
}

struct Attendance: Decodable, Identifiable {
    let id: String
    let onDate: String
    let period: Int
    let kind: String
    let excused: Bool
    let note: String?
    var title: String { kind == "late" ? "تأخیر" : excused ? "غیبت موجه" : "غیبت ناموجه" }
}

struct SchoolProfile: Decodable {
    let fullName: String
    let className: String?
    var classCode: String? {
        guard let className else { return nil }
        let cleaned = className.trimmingCharacters(in: .whitespacesAndNewlines)
        let code = cleaned.hasPrefix("کلاس ") ? String(cleaned.dropFirst(5)) : cleaned
        return code.isEmpty ? nil : code
    }
}

struct SchoolData {
    let profile: SchoolProfile
    let timetable: [[Period]]
    let assignments: [Assignment]
    let bulletins: [Bulletin]
    let grades: [Grade]
    let attendance: [Attendance]

    static var sample: SchoolData {
        let now = Date.now
        return SchoolData(
            profile: SchoolProfile(fullName: "دانش‌آموز نمونه", className: "C1"),
            timetable: [
                [Period(subjectId: "farsi", topic: "خواندن و گفت‌وگو"), Period(subjectId: "math", topic: "فصل اول • مجموعه‌ها"), Period(subjectId: "science", topic: "مواد و کاربرد آن‌ها"), Period(subjectId: "art", topic: "طراحی از طبیعت")],
                [Period(subjectId: "quran", topic: "روخوانی و ترجمه"), Period(subjectId: "defense", topic: "مبانی ایمنی"), Period(subjectId: "religion", topic: "پرسش و پاسخ")],
                [Period(subjectId: "math", topic: "احتمال"), Period(subjectId: nil, topic: nil, split: [Lesson(subjectId: "science", topic: "فعالیت آزمایشگاهی"), Lesson(subjectId: "writing", topic: "نوشتن پیش‌نویس")]), Period(subjectId: "social", topic: "مرور فصل")],
                [Period(subjectId: "english", topic: "Lesson 1 • Personality"), Period(subjectId: "social", topic: "خواندن و خلاصه‌نویسی"), Period(subjectId: "art", topic: "اسکیس در کلاس")],
                [Period(subjectId: "pe", topic: "تمرین گروهی", note: "لباس ورزشی همراه داشته باشید."), Period(subjectId: "tech", topic: "معرفی پروژه"), Period(subjectId: "arabic", topic: "مرور واژه‌ها")]
            ],
            assignments: [
                Assignment(id: "sample-math", subjectId: "math", title: "تمرین‌های فصل مجموعه‌ها", description: "مسئله‌های صفحهٔ ۸ و ۹ را حل کنید و راه‌حل خود را در دفتر بنویسید.", priority: "high", steps: ["مرور مثال کلاس", "حل تمرین‌های صفحهٔ ۸", "حل تمرین‌های صفحهٔ ۹"], dueAt: now.addingTimeInterval(20 * 3600)),
                Assignment(id: "sample-quran", subjectId: "quran", title: "روخوانی و ترجمهٔ درس دوم", description: "ترجمهٔ آیات درس دوم را مرور کنید.", priority: "medium", steps: ["یک بار روخوانی", "یادداشت واژه‌های تازه"], dueAt: now.addingTimeInterval(2 * 86400)),
                Assignment(id: "sample-art", subjectId: "art", title: "طراحی از طبیعت", description: "یک طرح کوچک با مداد آماده کنید.", priority: "low", steps: [], dueAt: now.addingTimeInterval(5 * 86400))
            ],
            bulletins: [
                Bulletin(id: "sample-library", title: "کتابخانهٔ مدرسه", summary: "ثبت‌نام امانت کتاب برای این هفته آغاز شد.", body: ["برای دریافت کارت عضویت، در زنگ تفریح به کتابخانه مراجعه کنید."], tag: "مدرسه", author: "کتابخانه", pinned: true, classes: nil),
                Bulletin(id: "sample-sports", title: "تمرین مسابقات ورزشی", summary: "زمان تمرین از طریق مسئول ورزش اعلام می‌شود.", body: ["علاقه‌مندان می‌توانند نام خود را در دفتر ورزش ثبت کنند."], tag: "ورزشی", author: "مدرسه", pinned: false, classes: nil)
            ],
            grades: [Grade(id: "sample-grade", subjectId: "math", score: 19, max: 20, title: "ارزشیابی کلاسی", givenOn: "2026-10-14")],
            attendance: [Attendance(id: "sample-late", onDate: "2026-10-12", period: 1, kind: "late", excused: false, note: nil)]
        )
    }
}
