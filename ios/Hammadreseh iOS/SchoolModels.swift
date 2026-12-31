import Foundation
import SwiftUI

struct Subject {
    let name: String
    let symbol: String
    let color: Color
    /// The colour's name in the widget snapshot; the widget cannot read SwiftUI colours.
    let colorName: String

    /// Subject identifiers the app knows, for pickers that add a lesson or a study session.
    static let ids = ["farsi", "math", "science", "quran", "defense", "religion",
                      "writing", "dictation", "social", "english", "art", "pe", "tech", "arabic"]

    static func matching(_ text: String) -> String? {
        ids.first { text.contains(forID($0).name) }
    }

    static func forID(_ id: String) -> Subject {
        switch id {
        case "math": Subject(name: L("ریاضی", "Math"), symbol: "function", color: .blue, colorName: "blue")
        case "science": Subject(name: L("علوم تجربی", "Science"), symbol: "flask.fill", color: .green, colorName: "green")
        case "farsi": Subject(name: L("ادبیات فارسی", "Persian Literature"), symbol: "text.book.closed.fill", color: .pink, colorName: "pink")
        case "quran": Subject(name: L("قرآن", "Quran"), symbol: "book.fill", color: .teal, colorName: "teal")
        case "defense": Subject(name: L("آمادگی دفاعی", "Defense Readiness"), symbol: "shield.fill", color: .indigo, colorName: "indigo")
        case "religion": Subject(name: L("از من تا خدا", "Religious Studies"), symbol: "heart.text.square.fill", color: .brown, colorName: "brown")
        case "writing", "dictation":
            Subject(name: id == "writing" ? L("نگارش", "Writing") : L("املا فارسی", "Dictation"),
                    symbol: "pencil.line", color: .purple, colorName: "purple")
        case "social": Subject(name: L("مطالعات اجتماعی", "Social Studies"), symbol: "building.columns.fill", color: .orange, colorName: "orange")
        case "english": Subject(name: L("زبان انگلیسی", "English"), symbol: "globe", color: .orange, colorName: "orange")
        case "art": Subject(name: L("هنر", "Art"), symbol: "paintpalette.fill", color: .cyan, colorName: "cyan")
        case "pe": Subject(name: L("ورزش", "Physical Education"), symbol: "dumbbell.fill", color: .green, colorName: "green")
        case "tech": Subject(name: L("کار و فناوری", "Technology"), symbol: "wrench.fill", color: .indigo, colorName: "indigo")
        case "arabic": Subject(name: L("زبان عربی", "Arabic"), symbol: "character.book.closed.fill", color: .teal, colorName: "teal")
        default: Subject(name: L("درس", "Subject"), symbol: "book.fill", color: .indigo, colorName: "indigo")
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
    var time: String { L("\(SchoolCalendar.time(start)) تا \(SchoolCalendar.time(end))", "\(SchoolCalendar.time(start)) – \(SchoolCalendar.time(end))") }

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
    static var weekdays: [String] {
        SchoolLanguage.isEnglish
            ? ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
            : ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"]
    }
    static var weekdaysShort: [String] {
        SchoolLanguage.isEnglish
            ? ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"]
            : ["ش", "ی", "د", "س", "چ", "پ", "ج"]
    }
    static var monthNames: [String] {
        SchoolLanguage.isEnglish
            ? ["January", "February", "March", "April", "May", "June",
               "July", "August", "September", "October", "November", "December"]
            : ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
               "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"]
    }
    static func monthTitle(month: Int, year: Int) -> String {
        let name = monthNames.indices.contains(month - 1) ? monthNames[month - 1] : ""
        return "\(name) \(fa(year))"
    }
    /// Saturday to Wednesday; Thursday and Friday are the weekend.
    static let schoolDays = 5
    static let tehran = TimeZone(identifier: "Asia/Tehran") ?? .current
    static var calendar: Calendar {
        var cal = Calendar(identifier: .persian)
        cal.timeZone = tehran
        return cal
    }
    /// The calendar the screens lay out: Jalali in Persian, Gregorian in English.
    static var displayCalendar: Calendar {
        var cal = Calendar(identifier: SchoolLanguage.isEnglish ? .gregorian : .persian)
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
        formatter.locale = SchoolLanguage.locale
        formatter.calendar = SchoolLanguage.isEnglish ? displayCalendar : calendar
        formatter.timeZone = tehran
        if SchoolLanguage.isEnglish {
            formatter.dateFormat = time ? "EEEE, MMMM d • HH:mm" : "EEEE, MMMM d"
        } else {
            formatter.dateFormat = time ? "d MMMM، HH:mm" : "EEEE d MMMM"
        }
        return formatter.string(from: date)
    }
    static func dayLabel(_ raw: String) -> String {
        date(fromDay: raw).map { label($0) } ?? fa(raw)
    }
    static func longLabel(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = SchoolLanguage.locale
        formatter.calendar = SchoolLanguage.isEnglish ? displayCalendar : calendar
        formatter.timeZone = tehran
        formatter.dateFormat = SchoolLanguage.isEnglish ? "EEEE, MMMM d, yyyy" : "EEEE d MMMM yyyy"
        return formatter.string(from: date)
    }
    static func date(fromDay raw: String) -> Date? {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = tehran
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.date(from: raw)
    }
    static func dayString(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = tehran
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }
    /// First day of the current school year: 1 Mehr.
    static func schoolYearStart(_ date: Date = .now) -> Date {
        let today = calendar.startOfDay(for: date)
        for offset in 0..<400 {
            guard let day = calendar.date(byAdding: .day, value: -offset, to: today) else { break }
            let parts = calendar.dateComponents([.month, .day], from: day)
            if parts.month == 7, parts.day == 1 { return day }
        }
        return today
    }
    static func isSchoolDay(_ date: Date) -> Bool { schoolDay(date) < schoolDays }
}

func fa(_ value: String) -> String {
    schoolNumber(value)
}
func fa(_ value: Int) -> String { fa(String(value)) }
func faSigned(_ value: Int) -> String {
    if SchoolLanguage.isEnglish {
        return value > 0 ? "+\(value)" : value < 0 ? "-\(-value)" : "0"
    }
    return value > 0 ? "+\(fa(value))" : value < 0 ? "−\(fa(-value))" : fa(0)
}
/// A fixed number of decimals with Persian digits and the Persian decimal separator («۱۸٫۳»).
func faDecimal(_ value: Double, digits: Int = 1) -> String {
    let text = String(format: "%.\(digits)f", value)
    guard !SchoolLanguage.isEnglish else { return text }
    return fa(text.replacingOccurrences(of: ".", with: "٫"))
}

struct Assignment: Codable, Identifiable, Hashable {
    let id: String
    let subjectId: String
    let title: String
    let description: String
    let priority: String
    let steps: [String]?
    let dueAt: Date
}

struct Bulletin: Codable, Identifiable, Hashable {
    let id: String
    let title: String
    let summary: String
    let body: [String]
    let tag: String
    let author: String
    let pinned: Bool?
    let classes: [String]?
}

struct Grade: Codable, Identifiable {
    let id: String
    let subjectId: String
    let score: Double
    let max: Double
    let title: String?
    let givenOn: String
}

struct Attendance: Codable, Identifiable {
    let id: String
    let onDate: String
    let period: Int
    let kind: String
    let excused: Bool
    let note: String?
    var title: String {
        kind == "late" ? L("تأخیر", "Late")
            : excused ? L("غیبت موجه", "Excused absence") : L("غیبت ناموجه", "Unexcused absence")
    }
}

/// What a single day shows in the attendance calendar.
enum AttendanceState: String, Hashable {
    case present, late, excused, absent, holiday, future, none

    var title: String {
        switch self {
        case .present: L("حاضر", "Present")
        case .late: L("تأخیر", "Late")
        case .excused: L("غیبت موجه", "Excused absence")
        case .absent: L("غیبت ناموجه", "Unexcused absence")
        case .holiday: L("تعطیل", "Holiday")
        case .future: L("پیش رو", "Upcoming")
        case .none: L("پیش از آغاز سال تحصیلی", "Before the school year")
        }
    }

    var symbol: String {
        switch self {
        case .present: "checkmark.circle.fill"
        case .late: "clock.fill"
        case .excused: "checkmark.seal.fill"
        case .absent: "xmark.circle.fill"
        case .holiday: "calendar"
        case .future: "calendar.badge.clock"
        case .none: "calendar"
        }
    }
}

struct AttendanceCell: Identifiable {
    let date: Date
    /// The Jalali day number inside its month.
    let day: Int
    let state: AttendanceState
    /// The school's own record for the day, when one exists.
    let record: Attendance?
    var id: Date { date }
}

/// One Jalali month laid out for the calendar grid.
struct AttendanceMonth: Identifiable {
    let year: Int
    let month: Int
    /// Empty cells before day 1 (Saturday is column 0).
    let leading: Int
    let cells: [AttendanceCell]
    var id: String { "\(year)-\(month)" }

    private var counted: [AttendanceCell] {
        cells.filter { $0.state == .present || $0.state == .late || $0.state == .excused || $0.state == .absent }
    }

    var total: Int { counted.count }
    var present: Int { counted.filter { $0.state == .present }.count }
    var late: Int { counted.filter { $0.state == .late }.count }
    var excused: Int { counted.filter { $0.state == .excused }.count }
    var absent: Int { counted.filter { $0.state == .absent }.count }
    /// Present or late counts as attended, as on the home card.
    var attended: Int { present + late }
    var rate: Double? { total == 0 ? nil : Double(attended) / Double(total) }
}

struct PointRecord: Codable, Identifiable, Hashable {
    let id: String
    let delta: Int
    let reason: String
    let subjectId: String?
    let givenOn: String
    var date: Date? { SchoolCalendar.date(fromDay: givenOn) }
}

struct Classmate: Codable, Hashable {
    let name: String
    let score: Int
}

struct RankingRow: Identifiable, Hashable {
    let name: String
    let score: Int
    let me: Bool
    /// Position in the class roster; equal scores keep this order.
    let order: Int
    var rank = 0
    var id: String { me ? "me" : "\(order)" }
}

struct SchoolRequest: Codable, Identifiable, Hashable {
    enum Kind: String, Codable, CaseIterable, Identifiable {
        case leave, certificate, grade, other

        var id: String { rawValue }

        var title: String {
            switch self {
            case .leave: L("مرخصی", "Leave")
            case .certificate: L("گواهی", "Certificate")
            case .grade: L("اصلاح نمره", "Grade Correction")
            case .other: L("سایر", "Other")
            }
        }

        var symbol: String {
            switch self {
            case .leave: "calendar"
            case .certificate: "doc.text"
            case .grade: "pencil.line"
            case .other: "square.and.pencil"
            }
        }
    }

    enum Status: String, Codable {
        case submitted, reviewing, done

        var title: String {
            switch self {
            case .submitted: L("ثبت‌شده", "Submitted")
            case .reviewing: L("در بررسی", "Under Review")
            case .done: L("انجام‌شده", "Done")
            }
        }
    }

    var id = UUID()
    var kind: Kind
    var subject: String
    var detail: String
    /// The day the request is about, chosen by the student.
    var date: Date
    var submittedAt = Date.now
    var status: Status = .submitted
}

/// A personal note the student wrote for a subject on a given day, saved on the device.
struct LessonNote: Codable, Identifiable, Hashable {
    var id = UUID()
    var subjectId: String
    /// Start of the day the note is for.
    var date: Date
    var text: String
    var updatedAt = Date.now

    /// The notes of a subject for today and later, soonest first, shown as reminders on its homework.
    static func upcoming(_ notes: [LessonNote], subjectId: String, from date: Date = .now) -> [LessonNote] {
        let calendar = SchoolCalendar.calendar
        let today = calendar.startOfDay(for: date)
        return notes
            .filter { $0.subjectId == subjectId && calendar.startOfDay(for: $0.date) >= today }
            .sorted { $0.date < $1.date }
    }
}

enum ExamKind: String, Codable, Hashable {
    case monthly, term1, term2, quiz, other

    var title: String {
        switch self {
        case .monthly: L("امتحان ماهانه", "Monthly Exam")
        case .term1: L("امتحان ترم اول", "Term 1 Exam")
        case .term2: L("امتحان ترم دوم", "Term 2 Exam")
        case .quiz: L("امتحان تستی", "Quiz")
        case .other: L("سایر", "Other")
        }
    }
}

struct Exam: Codable, Identifiable, Hashable {
    let id: String
    let kind: ExamKind
    var kindLabel = ""
    let title: String
    /// The subject the exam is in, when the school's text names one.
    let subjectID: String?
    /// Start of the exam day.
    let date: Date
    /// Minutes from midnight; nil when the school has not published a time.
    let start: Int?
    /// Length in minutes; nil when not published.
    let minutes: Int?
    let room: String?

    var kindTitle: String { kind == .other && !kindLabel.isEmpty ? kindLabel : kind.title }

    var startDate: Date? {
        guard let start else { return nil }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = SchoolCalendar.tehran
        return calendar.date(bySettingHour: start / 60, minute: start % 60, second: 0, of: date)
    }

    var endDate: Date? {
        guard let start, let minutes else { return nil }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = SchoolCalendar.tehran
        return calendar.date(bySettingHour: (start + minutes) / 60, minute: (start + minutes) % 60,
                             second: 0, of: date)
    }

    /// An exam with a known time is over when it ends; without one, when its day has passed.
    func isOver(now: Date = .now) -> Bool {
        if let endDate { return endDate < now }
        return date < SchoolCalendar.calendar.startOfDay(for: now)
    }
}

/// The two moments an exam is reminded: the day before at the chosen hour and one hour before the start.
struct ExamReminderMoment: Equatable {
    enum Kind: Equatable { case dayBefore, hourBefore }
    let kind: Kind
    let date: Date
}

extension Exam {
    /// The subject's name for cards and reminders; the exam's own title when no subject is known.
    var subjectName: String { subjectID.map { Subject.forID($0).name } ?? title }

    /// When this exam's reminders fire. The day before is at the chosen hour; the hour-before
    /// reminder exists only when the school has published a start time. Past moments are skipped.
    func reminderMoments(dayBeforeMinute: Int, now: Date = .now) -> [ExamReminderMoment] {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = SchoolCalendar.tehran
        var moments: [ExamReminderMoment] = []
        if let dayBefore = calendar.date(byAdding: .day, value: -1, to: date),
           let moment = calendar.date(bySettingHour: dayBeforeMinute / 60, minute: dayBeforeMinute % 60,
                                      second: 0, of: dayBefore),
           moment > now {
            moments.append(ExamReminderMoment(kind: .dayBefore, date: moment))
        }
        if let startDate,
           let moment = calendar.date(byAdding: .hour, value: -1, to: startDate),
           moment > now {
            moments.append(ExamReminderMoment(kind: .hourBefore, date: moment))
        }
        return moments
    }

    /// The reminder text: the subject, the start time and the room, as far as the school has published them.
    func reminderBody(kind: ExamReminderMoment.Kind) -> String {
        var parts = [kind == .dayBefore
            ? L("فردا امتحان \(subjectName)", "\(subjectName) exam tomorrow")
            : L("امتحان \(subjectName) تا یک ساعت دیگر آغاز می‌شود", "\(subjectName) exam starts in one hour")]
        if let start {
            parts.append(L("ساعت \(SchoolCalendar.time(start))", "at \(SchoolCalendar.time(start))"))
        }
        if let room = room?.trimmingCharacters(in: .whitespacesAndNewlines), !room.isEmpty { parts.append(room) }
        return parts.joined(separator: " • ")
    }
}

/// An exam on today's or tomorrow's schedule, for the home card.
struct UpcomingExam: Identifiable {
    let exam: Exam
    let isTomorrow: Bool
    var id: String { exam.id }
}

struct SchoolProfile: Codable {
    let fullName: String
    let className: String?
    var classCode: String? {
        guard let className else { return nil }
        let cleaned = className.trimmingCharacters(in: .whitespacesAndNewlines)
        let code = cleaned.hasPrefix("کلاس ") ? String(cleaned.dropFirst(5)) : cleaned
        return code.isEmpty ? nil : code
    }
}

/// One subject's grades with the average the report card shows.
struct SubjectGradeReport: Identifiable {
    let subjectId: String
    let grades: [Grade]
    /// Mean of the grades on a 20-point scale.
    let average: Double
    /// The class's average in this subject, when the school publishes it.
    let classAverage: Double?

    var id: String { subjectId }
    var subject: Subject { Subject.forID(subjectId) }
    var count: Int { grades.count }
}

/// The report card: per-subject averages, the overall average and the class comparison.
struct GradesReport {
    /// Subjects with grades, highest average first.
    let subjects: [SubjectGradeReport]
    let gradeCount: Int
    /// Mean of every grade on a 20-point scale, or nil when nothing is recorded.
    let overall: Double?
    /// Mean of the class's averages for the subjects the student has grades in.
    let classOverall: Double?

    var best: SubjectGradeReport? { subjects.first }
    var weakest: SubjectGradeReport? { subjects.last }
}

struct SchoolData: Codable {
    let profile: SchoolProfile
    let timetable: [[Period]]
    let assignments: [Assignment]
    let bulletins: [Bulletin]
    let grades: [Grade]
    let attendance: [Attendance]
    let points: [PointRecord]
    /// The school's exam schedule, one row per exam day.
    let exams: [Exam]
    /// The class roster with everyone's score. Empty when the school has not made it readable,
    /// so no rank is ever invented for a real account.
    let classmates: [Classmate]
    /// The class's average in each subject, keyed by subject id. The school does not publish it to
    /// students, so a real account leaves it empty and the report card omits the comparison.
    var classAverages: [String: Double]? = nil

    /// School days from 1 Mehr until today, with what the attendance records say about each.
    struct AttendanceDay: Identifiable {
        let date: Date
        let kind: Attendance
        var id: Date { date }
    }

    struct AttendanceSummary {
        let total: Int
        let present: Int
        let late: Int
        let excused: Int
        let absent: Int
        let rate: Double
    }

    /// Whether the class's weekly timetable has any lesson on that weekday (0 = Saturday … 6 = Friday).
    /// A timetable with no lessons at all falls back to Saturday–Wednesday, so the calendar is never empty.
    func hasLessons(on day: Int) -> Bool {
        guard (0..<7).contains(day) else { return false }
        let anyLesson = timetable.contains { slots in
            !slots.isEmpty && slots.contains { !$0.lessons.isEmpty }
        }
        guard anyLesson else { return day < SchoolCalendar.schoolDays }
        guard timetable.indices.contains(day) else { return false }
        return timetable[day].contains { !$0.lessons.isEmpty }
    }

    /// A date is a school day when the class has lessons that weekday.
    func isSchoolDay(_ date: Date) -> Bool {
        hasLessons(on: SchoolCalendar.schoolDay(date))
    }

    /// The school's own records for one calendar day, in period order.
    func attendanceRecords(on date: Date) -> [Attendance] {
        let key = SchoolCalendar.dayString(date)
        return attendance.filter { $0.onDate == key }.sorted { $0.period < $1.period }
    }

    /// The state of one day, the same rule the web app uses: the first record of the day wins,
    /// a school day with no record counts as present, and a day off is a holiday.
    func attendanceState(on date: Date, now: Date = .now) -> AttendanceState {
        let calendar = SchoolCalendar.calendar
        let day = calendar.startOfDay(for: date)
        let today = calendar.startOfDay(for: now)
        let records = attendanceRecords(on: date)
        if let first = records.first {
            if first.kind == "late" { return .late }
            return first.excused ? .excused : .absent
        }
        if !isSchoolDay(day) { return .holiday }
        if day > today { return .future }
        if day < SchoolCalendar.schoolYearStart(now) { return .none }
        return .present
    }

    /// One state per school day, from 1 Mehr until today, newest first.
    var attendanceDays: [AttendanceDay] {
        let start = SchoolCalendar.schoolYearStart()
        let today = SchoolCalendar.calendar.startOfDay(for: .now)
        var byDay: [String: Attendance] = [:]
        for record in attendance where byDay[record.onDate] == nil {
            byDay[record.onDate] = record
        }
        var days: [AttendanceDay] = []
        var cursor = today
        while cursor >= start {
            if isSchoolDay(cursor) {
                let key = SchoolCalendar.dayString(cursor)
                if let record = byDay[key] {
                    days.append(AttendanceDay(date: cursor, kind: record))
                } else {
                    days.append(AttendanceDay(date: cursor,
                                              kind: Attendance(id: key, onDate: key, period: 0, kind: "present",
                                                               excused: false, note: nil)))
                }
            }
            guard let previous = SchoolCalendar.calendar.date(byAdding: .day, value: -1, to: cursor) else { break }
            cursor = previous
        }
        return days
    }

    var attendanceSummary: AttendanceSummary {
        let days = attendanceDays
        let late = days.filter { $0.kind.kind == "late" }.count
        let excused = days.filter { $0.kind.kind != "late" && $0.kind.excused }.count
        let absent = days.filter { $0.kind.kind != "late" && !$0.kind.excused }.count
        let present = days.count - late - excused - absent
        let attended = present + late
        return AttendanceSummary(total: days.count, present: present, late: late, excused: excused, absent: absent,
                                 rate: days.isEmpty ? 1 : Double(attended) / Double(days.count))
    }

    /// The Jalali month with the given year and month (1 = فروردین) laid out as a calendar grid.
    func attendanceMonth(year: Int, month: Int, now: Date = .now) -> AttendanceMonth {
        let calendar = SchoolCalendar.displayCalendar
        var components = DateComponents()
        components.year = year
        components.month = month
        components.day = 1
        guard let first = calendar.date(from: components) else {
            return AttendanceMonth(year: year, month: month, leading: 0, cells: [])
        }
        let count = calendar.range(of: .day, in: .month, for: first)?.count ?? 0
        var cells: [AttendanceCell] = []
        for offset in 0..<count {
            guard let date = calendar.date(byAdding: .day, value: offset, to: first) else { continue }
            let day = calendar.component(.day, from: date)
            let records = attendanceRecords(on: date)
            cells.append(AttendanceCell(date: date, day: day,
                                        state: attendanceState(on: date, now: now),
                                        record: records.first))
        }
        return AttendanceMonth(year: year, month: month,
                               leading: SchoolCalendar.schoolDay(first), cells: cells)
    }

    /// The displayed month that contains `now`.
    func attendanceMonth(containing now: Date = .now) -> AttendanceMonth {
        let parts = SchoolCalendar.displayCalendar.dateComponents([.year, .month], from: now)
        return attendanceMonth(year: parts.year ?? 1404, month: parts.month ?? 1, now: now)
    }

    /// Homework not ticked off whose deadline is today or has passed.
    func dueSoon(_ done: Set<String>, now: Date = .now) -> [Assignment] {
        let calendar = SchoolCalendar.calendar
        return assignments.filter {
            !done.contains($0.id) && calendar.isDate($0.dueAt, inSameDayAs: now)
        }
    }

    /// Today's and tomorrow's exams, today first and then in start-time order, for the home card.
    func examsSoon(now: Date = .now) -> [UpcomingExam] {
        let calendar = SchoolCalendar.calendar
        let today = calendar.startOfDay(for: now)
        guard let tomorrow = calendar.date(byAdding: .day, value: 1, to: today) else { return [] }
        return exams.compactMap { exam -> UpcomingExam? in
            let day = calendar.startOfDay(for: exam.date)
            if calendar.isDate(day, inSameDayAs: today) { return UpcomingExam(exam: exam, isTomorrow: false) }
            if calendar.isDate(day, inSameDayAs: tomorrow) { return UpcomingExam(exam: exam, isTomorrow: true) }
            return nil
        }.sorted { first, second in
            if first.isTomorrow != second.isTomorrow { return !first.isTomorrow }
            let firstStart = first.exam.start ?? Int.max
            let secondStart = second.exam.start ?? Int.max
            if firstStart != secondStart { return firstStart < secondStart }
            return first.exam.title.localizedCompare(second.exam.title) == .orderedAscending
        }
    }

    /// A grade on the 20-point scale, the normalisation the web app's averages use.
    static func onTwenty(_ grade: Grade) -> Double {
        grade.max > 0 ? grade.score / grade.max * 20 : 0
    }

    /// The report card: each subject's average, the overall average and the class comparison
    /// when the school has published class averages.
    var gradesReport: GradesReport {
        let grouped = Dictionary(grouping: grades, by: \.subjectId)
        let subjects = grouped.map { subjectId, items -> SubjectGradeReport in
            let values = items.map(Self.onTwenty)
            let average = values.isEmpty ? 0 : values.reduce(0, +) / Double(values.count)
            return SubjectGradeReport(subjectId: subjectId, grades: items, average: average,
                                      classAverage: classAverages?[subjectId])
        }.sorted {
            if abs($0.average - $1.average) > 0.0001 { return $0.average > $1.average }
            return $0.subject.name.localizedCompare($1.subject.name) == .orderedAscending
        }
        let all = grades.map(Self.onTwenty)
        let overall = all.isEmpty ? nil : all.reduce(0, +) / Double(all.count)
        let published = subjects.compactMap(\.classAverage)
        let classOverall = published.isEmpty ? nil : published.reduce(0, +) / Double(published.count)
        return GradesReport(subjects: subjects, gradeCount: grades.count, overall: overall,
                            classOverall: classOverall)
    }

    var pointsTotal: Int { points.reduce(0) { $0 + $1.delta } }
    var pointsPositive: Int { points.filter { $0.delta > 0 }.reduce(0) { $0 + $1.delta } }
    var pointsNegative: Int { points.filter { $0.delta < 0 }.reduce(0) { $0 + $1.delta } }

    /// The whole class, highest score first. Equal scores share a rank (1, 2, 2, 4 …)
    /// and stay in roster order.
    var ranking: [RankingRow] {
        guard !classmates.isEmpty else { return [] }
        var rows = classmates.enumerated().map { index, mate in
            RankingRow(name: mate.name, score: mate.score, me: false, order: index)
        }
        rows.append(RankingRow(name: profile.fullName, score: pointsTotal, me: true, order: classmates.count))
        rows.sort { $0.score == $1.score ? $0.order < $1.order : $0.score > $1.score }
        for index in rows.indices {
            rows[index].rank = index > 0 && rows[index].score == rows[index - 1].score
                ? rows[index - 1].rank
                : index + 1
        }
        return rows
    }

    var myRank: RankingRow? { ranking.first { $0.me } }

    var sharedRank: Bool {
        guard let mine = myRank else { return false }
        return ranking.filter { $0.rank == mine.rank }.count > 1
    }

    static var sample: SchoolData {
        let now = Date.now
        let day = { (offset: Int) in SchoolCalendar.dayString(now.addingTimeInterval(Double(offset) * 86400)) }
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
            grades: [
                Grade(id: "sample-grade-math-1", subjectId: "math", score: 19, max: 20, title: "ارزشیابی کلاسی", givenOn: day(-9)),
                Grade(id: "sample-grade-math-2", subjectId: "math", score: 17.5, max: 20, title: "آزمون فصل مجموعه‌ها", givenOn: day(-24)),
                Grade(id: "sample-grade-farsi", subjectId: "farsi", score: 19.5, max: 20, title: "روخوانی و معنی شعر", givenOn: day(-11)),
                Grade(id: "sample-grade-science", subjectId: "science", score: 18, max: 20, title: "گزارش آزمایشگاه", givenOn: day(-14)),
                Grade(id: "sample-grade-quran", subjectId: "quran", score: 20, max: 20, title: "روخوانی", givenOn: day(-16)),
                Grade(id: "sample-grade-social", subjectId: "social", score: 16.5, max: 20, title: "آزمون فصل اول", givenOn: day(-19)),
                Grade(id: "sample-grade-english", subjectId: "english", score: 16, max: 20, title: "آزمون واژگان درس ۱", givenOn: day(-7)),
                Grade(id: "sample-grade-art", subjectId: "art", score: 19, max: 20, title: "طراحی از طبیعت", givenOn: day(-5))
            ],
            attendance: {
                // A few records inside the current Jalali month, so the demo calendar has something to show.
                let calendar = SchoolCalendar.calendar
                let today = calendar.startOfDay(for: now)
                var records = [Attendance(id: "sample-late", onDate: "2026-10-12", period: 1, kind: "late", excused: false, note: nil)]
                let month = calendar.component(.month, from: today)
                let kinds: [(String, Bool, String)] = [
                    ("late", false, "دیر رسیدن به مدرسه"),
                    ("absent", true, "غیبت موجه"),
                    ("absent", false, "غیبت ناموجه")
                ]
                var index = 0
                var cursor = today
                while index < kinds.count {
                    let day = calendar.component(.day, from: cursor)
                    let weekday = SchoolCalendar.schoolDay(cursor)
                    if day < calendar.component(.day, from: today) && weekday < SchoolCalendar.schoolDays && calendar.component(.month, from: cursor) == month {
                        let key = SchoolCalendar.dayString(cursor)
                        records.append(Attendance(id: "sample-att-\(key)", onDate: key, period: index + 1,
                                                  kind: kinds[index].0, excused: kinds[index].1, note: kinds[index].2))
                        index += 1
                    }
                    guard let previous = calendar.date(byAdding: .day, value: -1, to: cursor), index < kinds.count else { break }
                    cursor = previous
                }
                return records
            }(),
            points: [
                PointRecord(id: "sample-point-study", delta: 16, reason: "گزارش مطالعه", subjectId: nil, givenOn: day(-1)),
                PointRecord(id: "sample-point-basketball", delta: 1, reason: "پرتاب صحیح بسکتبال", subjectId: "pe", givenOn: day(-6)),
                PointRecord(id: "sample-point-math", delta: 2, reason: "پاسخ درست در کلاس", subjectId: "math", givenOn: day(-9)),
                PointRecord(id: "sample-point-order", delta: -1, reason: "بی‌نظمی در کلاس", subjectId: nil, givenOn: day(-12))
            ],
            exams: {
                let today = SchoolCalendar.calendar.startOfDay(for: now)
                let date = { (offset: Int) in
                    SchoolCalendar.calendar.date(byAdding: .day, value: offset, to: today) ?? today
                }
                // One exam today that has not started yet, so the countdown is always visible in the demo.
                let later = min(SchoolCalendar.minutes(now) + 90, 23 * 60)
                return [
                    Exam(id: "sample-exam-math", kind: .term1, title: "ریاضی • فصل ۱ و ۲", subjectID: "math",
                         date: today, start: later, minutes: 90, room: "سالن امتحان"),
                    Exam(id: "sample-exam-science", kind: .quiz, title: "علوم • آزمایشگاه", subjectID: "science",
                         date: date(1), start: 10 * 60 + 30, minutes: 60, room: "کلاس C1"),
                    Exam(id: "sample-exam-farsi", kind: .monthly, title: "ادبیات فارسی • درس ۱ تا ۴", subjectID: "farsi",
                         date: date(3), start: 8 * 60, minutes: 120, room: "سالن امتحان"),
                    Exam(id: "sample-exam-quran", kind: .term1, title: "قرآن • روخوانی", subjectID: "quran",
                         date: date(-2), start: 8 * 60, minutes: 60, room: "کلاس C1")
                ]
            }(),
            classmates: [
                Classmate(name: "آرمین رضایی", score: 12),
                Classmate(name: "سینا محمدی", score: 7),
                Classmate(name: "پارسا احمدی", score: 7),
                Classmate(name: "متین کریمی", score: 3),
                Classmate(name: "رضا شریفی", score: 1),
                Classmate(name: "امید نوری", score: 0),
                Classmate(name: "بردیا صادقی", score: 0),
                Classmate(name: "کیان مرادی", score: 0),
                Classmate(name: "طاها قاسمی", score: 0),
                Classmate(name: "نیما رستمی", score: -1),
                Classmate(name: "مهدی زمانی", score: -1),
                Classmate(name: "سجاد بهرامی", score: -2)
            ],
            // Sample class averages, so the demo report card shows the comparison. A real student
            // account has none, because the school does not publish class averages to students.
            classAverages: [
                "math": 16.2, "farsi": 17.1, "science": 15.4, "quran": 18.0,
                "social": 15.0, "english": 14.8, "art": 18.2
            ]
        )
    }
}
