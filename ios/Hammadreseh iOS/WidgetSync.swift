import Foundation
import WidgetKit

extension SchoolData {
    /// The week's lessons in the shape the widget reads from the App Group.
    var widgetSchedule: WidgetSchedule {
        let days = (0..<SchoolCalendar.schoolDays).map { day -> WidgetDay in
            let lessons = ScheduleSlot.forDay(day, in: timetable).map { slot -> WidgetLesson in
                let subject = Subject.forID(slot.lesson.subjectId)
                return WidgetLesson(subjectId: slot.lesson.subjectId, name: subject.name,
                                    symbol: subject.symbol, color: subject.colorName,
                                    topic: slot.lesson.topic, start: slot.start, end: slot.end)
            }
            return WidgetDay(day: day, lessons: lessons)
        }.filter { !$0.lessons.isEmpty }
        return WidgetSchedule(days: days, updatedAt: .now)
    }
}

/// Keeps the widget's shared copy of the timetable in step with what the app shows.
enum WidgetSync {
    static func publish(_ data: SchoolData) {
        WidgetShared.save(data.widgetSchedule)
        WidgetCenter.shared.reloadTimelines(ofKind: WidgetShared.kind)
    }

    static func clear() {
        WidgetShared.clear()
        WidgetCenter.shared.reloadTimelines(ofKind: WidgetShared.kind)
    }

    /// Redraws the widget after a language change; the schedule itself stays as it is.
    static func reload() {
        WidgetCenter.shared.reloadAllTimelines()
    }
}
