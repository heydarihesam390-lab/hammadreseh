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
}
