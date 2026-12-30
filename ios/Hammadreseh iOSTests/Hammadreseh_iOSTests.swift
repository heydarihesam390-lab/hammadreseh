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
}
