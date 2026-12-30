import Foundation
import Testing
@testable import Hammadreseh_iOS

struct Hammadreseh_iOSTests {
    @Test func splitMondayBell() throws {
        let timetable = try JSONDecoder().decode([[Period]].self, from: Data("""
            [[], [], [{"subjectId":"math","topic":""},
              {"split":[{"subjectId":"science","topic":""},{"subjectId":"writing","topic":""}]}]]
            """.utf8))
        let slots = ScheduleSlot.forDay(2, in: timetable)
        #expect(slots.map(\.id) == ["1-0", "2-1", "2-2"])
        #expect(slots.map(\.start) == [450, 585, 645])
        #expect(slots.map(\.end) == [570, 645, 705])
        #expect(ScheduleSlot.forDay(5, in: timetable).isEmpty)
    }

    @Test func tehranDateAndPersianDigits() throws {
        let instant = try #require(ISO8601DateFormatter().date(from: "2026-11-20T21:00:00Z"))
        #expect(SchoolCalendar.schoolDay(instant) == 0)
        #expect(SchoolCalendar.minutes(instant) == 30)
        #expect(SchoolCalendar.time(450) == "۷:۳۰")
        #expect(fa("کلاس C1") == "کلاس C۱")
    }

    @Test func demoUsesOnlySampleIdentifiers() {
        let sample = SchoolData.sample
        #expect(sample.assignments.allSatisfy { $0.id.hasPrefix("sample-") })
        #expect(sample.bulletins.allSatisfy { $0.id.hasPrefix("sample-") })
        #expect(SchoolProfile(fullName: "نمونه", className: " کلاس C2 ").classCode == "C2")
    }

    @Test func attendanceCalendarFollowsTimetableAndRecords() throws {
        let sample = SchoolData.sample
        let calendar = SchoolCalendar.calendar
        let now = try #require(ISO8601DateFormatter().date(from: "2026-11-20T10:00:00Z"))
        // شنبه تا چهارشنبه درس دارد، پنجشنبه و جمعه تعطیل است.
        #expect(sample.hasLessons(on: 0))
        #expect(sample.hasLessons(on: 4))
        #expect(!sample.hasLessons(on: 5))
        #expect(!sample.hasLessons(on: 6))
        #expect(sample.attendanceState(on: calendar.startOfDay(for: now)) == .present)
        let month = sample.attendanceMonth(containing: now)
        #expect(month.cells.count >= 28)
        #expect(month.leading >= 0 && month.leading < 7)
        #expect(month.rate == nil || (month.rate ?? 0) <= 1)
        // Every cell is in the month it was asked for.
        #expect(month.cells.allSatisfy { calendar.component(.month, from: $0.date) == month.month })
        // A late record wins over the default present state.
        let lateDay = try #require(SchoolCalendar.date(fromDay: "2026-10-12"))
        #expect(sample.attendanceState(on: lateDay) == .late)
    }

    @Test func reportCardAveragesAndExtremes() throws {
        let grades = [
            Grade(id: "g1", subjectId: "math", score: 10, max: 20, title: nil, givenOn: "2026-10-10"),
            Grade(id: "g2", subjectId: "math", score: 15, max: 20, title: nil, givenOn: "2026-10-11"),
            Grade(id: "g3", subjectId: "farsi", score: 9, max: 10, title: nil, givenOn: "2026-10-12")
        ]
        let base = SchoolData.sample
        let data = SchoolData(profile: base.profile, timetable: [], assignments: [], bulletins: [],
                              grades: grades, attendance: [], points: [], exams: [], classmates: [],
                              classAverages: ["farsi": 15.0])
        let report = data.gradesReport
        #expect(report.gradeCount == 3)
        // Highest average first; a different maximum is normalised to 20 first.
        #expect(report.subjects.map(\.subjectId) == ["farsi", "math"])
        #expect(abs(report.subjects[0].average - 18) < 0.0001)
        #expect(abs(report.subjects[1].average - 12.5) < 0.0001)
        #expect(abs((report.overall ?? 0) - 43.0 / 3.0) < 0.0001)
        #expect(report.best?.subjectId == "farsi")
        #expect(report.weakest?.subjectId == "math")
        #expect(report.classOverall == 15.0)
        #expect(report.subjects[0].classAverage == 15.0)
        #expect(report.subjects[1].classAverage == nil)
    }

    @Test func reportCardSampleAndSavedData() throws {
        let sample = SchoolData.sample
        let report = sample.gradesReport
        #expect(report.best?.subjectId == "quran")
        #expect(report.weakest?.subjectId == "english")
        #expect(report.classOverall != nil)
        #expect(report.gradeCount == sample.grades.count)
        // Saved data from an earlier version has no class averages key and still decodes.
        let encoded = try JSONEncoder().encode(sample)
        var object = try #require(JSONSerialization.jsonObject(with: encoded) as? [String: Any])
        object.removeValue(forKey: "classAverages")
        let old = try JSONSerialization.data(withJSONObject: object)
        let restored = try JSONDecoder().decode(SchoolData.self, from: old)
        #expect(restored.classAverages == nil)
        #expect(restored.gradesReport.classOverall == nil)
        #expect(restored.gradesReport.overall != nil)
    }

    @Test func persianOneDecimal() {
        #expect(faDecimal(18.5) == "۱۸٫۵")
        #expect(faDecimal(20) == "۲۰٫۰")
        #expect(gradeComparison(18.2, 16.4) == "۱٫۸ بالاتر از میانگین کلاس")
        #expect(gradeComparison(15.0, 16.4) == "۱٫۴ پایین‌تر از میانگین کلاس")
        #expect(gradeComparison(16.4, 16.4) == "برابر میانگین کلاس")
    }

    @Test func examRemindersFallOnTheDayBeforeAndAnHourBefore() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = SchoolCalendar.tehran
        let examDay = try #require(calendar.date(from: DateComponents(year: 2026, month: 11, day: 21, hour: 0, minute: 0)))
        let now = try #require(calendar.date(from: DateComponents(year: 2026, month: 11, day: 19, hour: 12, minute: 0)))
        let exam = Exam(id: "e1", kind: .term1, title: "ریاضی • فصل ۱", subjectID: "math",
                        date: examDay, start: 8 * 60, minutes: 90, room: "سالن امتحان")
        let moments = exam.reminderMoments(dayBeforeMinute: 16 * 60, now: now)
        #expect(moments.map(\.kind) == [.dayBefore, .hourBefore])
        #expect(calendar.component(.day, from: moments[0].date) == 20)
        #expect(calendar.component(.hour, from: moments[0].date) == 16)
        #expect(calendar.component(.hour, from: moments[1].date) == 7)
        #expect(exam.reminderBody(kind: .dayBefore) == "فردا امتحان ریاضی • ساعت ۸:۰۰ • سالن امتحان")
        #expect(exam.reminderBody(kind: .hourBefore) == "امتحان ریاضی تا یک ساعت دیگر آغاز می‌شود • ساعت ۸:۰۰ • سالن امتحان")
        // Past moments are skipped.
        let eveningBefore = try #require(calendar.date(from: DateComponents(year: 2026, month: 11, day: 20, hour: 18, minute: 0)))
        #expect(exam.reminderMoments(dayBeforeMinute: 16 * 60, now: eveningBefore).map(\.kind) == [.hourBefore])
        let afterStart = try #require(calendar.date(from: DateComponents(year: 2026, month: 11, day: 21, hour: 7, minute: 30)))
        #expect(exam.reminderMoments(dayBeforeMinute: 16 * 60, now: afterStart).isEmpty)
        // Without a published start time only the day-before reminder remains.
        let timeless = Exam(id: "e2", kind: .other, title: "علوم", subjectID: "science",
                            date: examDay, start: nil, minutes: nil, room: nil)
        #expect(timeless.reminderMoments(dayBeforeMinute: 16 * 60, now: now).map(\.kind) == [.dayBefore])
        #expect(timeless.reminderBody(kind: .dayBefore) == "فردا امتحان علوم تجربی")
    }

    @Test func homeCardShowsTodayAndTomorrowExams() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = SchoolCalendar.tehran
        let now = try #require(calendar.date(from: DateComponents(year: 2026, month: 11, day: 21, hour: 10, minute: 0)))
        let today = SchoolCalendar.calendar.startOfDay(for: now)
        let tomorrow = try #require(SchoolCalendar.calendar.date(byAdding: .day, value: 1, to: today))
        let dayAfter = try #require(SchoolCalendar.calendar.date(byAdding: .day, value: 2, to: today))
        let yesterday = try #require(SchoolCalendar.calendar.date(byAdding: .day, value: -1, to: today))
        let exams = [
            Exam(id: "late", kind: .quiz, title: "دیر", subjectID: "art", date: today, start: 10 * 60, minutes: nil, room: nil),
            Exam(id: "early", kind: .quiz, title: "صبح", subjectID: "math", date: today, start: 8 * 60, minutes: nil, room: nil),
            Exam(id: "tomorrow", kind: .term1, title: "فردا", subjectID: "science", date: tomorrow, start: 9 * 60, minutes: nil, room: nil),
            Exam(id: "after", kind: .term1, title: "بعد", subjectID: "farsi", date: dayAfter, start: nil, minutes: nil, room: nil),
            Exam(id: "yesterday", kind: .term1, title: "دیروز", subjectID: "quran", date: yesterday, start: nil, minutes: nil, room: nil)
        ]
        let base = SchoolData.sample
        let data = SchoolData(profile: base.profile, timetable: [], assignments: [], bulletins: [],
                              grades: [], attendance: [], points: [], exams: exams, classmates: [])
        let soon = data.examsSoon(now: now)
        #expect(soon.map(\.id) == ["early", "late", "tomorrow"])
        #expect(soon.map(\.isTomorrow) == [false, false, true])
    }

    @Test func lessonNotesAreKeptPerSubjectAndDay() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = SchoolCalendar.tehran
        let now = try #require(calendar.date(from: DateComponents(year: 2026, month: 11, day: 21, hour: 10, minute: 0)))
        let today = SchoolCalendar.calendar.startOfDay(for: now)
        let tomorrow = try #require(SchoolCalendar.calendar.date(byAdding: .day, value: 1, to: today))
        let twoDaysAgo = try #require(SchoolCalendar.calendar.date(byAdding: .day, value: -2, to: today))
        let notes = [
            LessonNote(subjectId: "math", date: today, text: "امروز تمرین"),
            LessonNote(subjectId: "math", date: tomorrow, text: "فردا تمرین صفحهٔ ۱۲ را ببرم"),
            LessonNote(subjectId: "math", date: twoDaysAgo, text: "قدیمی"),
            LessonNote(subjectId: "science", date: tomorrow, text: "آزمایش")
        ]
        let upcomingMath = LessonNote.upcoming(notes, subjectId: "math", from: today)
        #expect(upcomingMath.map(\.text) == ["امروز تمرین", "فردا تمرین صفحهٔ ۱۲ را ببرم"])
        #expect(LessonNote.upcoming(notes, subjectId: "art", from: today).isEmpty)
    }

    @Test func widgetShowsCurrentNextAndHolidayClass() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = SchoolCalendar.tehran
        func at(_ day: Int, _ hour: Int, _ minute: Int) throws -> Date {
            try #require(calendar.date(from: DateComponents(year: 2026, month: 11, day: day, hour: hour, minute: minute)))
        }
        // 2026-11-21 is a Saturday (school day 0) and 2026-11-26 is a Thursday (holiday).
        let math = WidgetLesson(subjectId: "math", name: "ریاضی", symbol: "function", color: "blue",
                                topic: "", start: 7 * 60 + 30, end: 9 * 60)
        let art = WidgetLesson(subjectId: "art", name: "هنر", symbol: "paintpalette.fill", color: "cyan",
                               topic: "", start: 11 * 60, end: 12 * 60 + 30)
        let schedule = WidgetSchedule(days: [WidgetDay(day: 0, lessons: [art, math]),
                                             WidgetDay(day: 2, lessons: [art])], updatedAt: .now)

        let beforeSchool = schedule.moment(at: try at(21, 7, 0))
        #expect(beforeSchool.kind == .nextToday)
        #expect(beforeSchool.lesson == math)
        #expect(beforeSchool.minutes == 30)
        #expect(beforeSchool.dayLabel == nil)

        let duringClass = schedule.moment(at: try at(21, 8, 0))
        #expect(duringClass.kind == .current)
        #expect(duringClass.minutes == 60)
        #expect(duringClass.lesson == math)

        let between = schedule.moment(at: try at(21, 10, 0))
        #expect(between.kind == .nextToday)
        #expect(between.lesson == art)
        #expect(between.minutes == 60)

        let afterSchool = schedule.moment(at: try at(21, 13, 0))
        #expect(afterSchool.kind == .nextDay)
        #expect(afterSchool.lesson == art)
        #expect(afterSchool.dayLabel == "دوشنبه")
        #expect(afterSchool.minutes == nil)

        let holiday = schedule.moment(at: try at(26, 10, 0))
        #expect(holiday.kind == .holiday)
        #expect(holiday.lesson == math)
        #expect(holiday.dayLabel == "شنبه")

        let empty = WidgetSchedule(days: [], updatedAt: .now).moment(at: try at(21, 8, 0))
        #expect(empty.kind == .none)
        #expect(empty.lesson == nil)
        #expect(WidgetText.range(math) == "۷:۳۰ تا ۹:۰۰")
        #expect(WidgetText.fa(12) == "۱۲")
    }

    @Test func advisorSummaryCarriesTheStudentsOwnData() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = SchoolCalendar.tehran
        let now = try #require(calendar.date(from: DateComponents(year: 2026, month: 11, day: 21, hour: 10, minute: 0)))
        let base = SchoolData.sample
        let summary = AdvisorSummary.build(from: base, completed: [], now: now)
        #expect(summary.contains("برنامهٔ امروز"))
        #expect(summary.contains("برنامهٔ فردا"))
        #expect(summary.contains("تکالیف"))
        #expect(summary.contains("تمرین‌های فصل مجموعه‌ها"))
        #expect(summary.contains("نمره‌های ثبت‌شده"))
        #expect(summary.contains("ریاضی"))
        #expect(summary.contains("میانگین کل"))
        #expect(summary.contains("امتیازها"))
        #expect(summary.count <= 4000)
        // Homework ticked off is left out of the open list.
        let done = AdvisorSummary.build(from: base, completed: Set(base.assignments.map(\.id)), now: now)
        #expect(done.contains("تکالیف: ۰ مورد باز"))
    }
}
