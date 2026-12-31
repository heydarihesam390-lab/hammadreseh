import SwiftUI
import UIKit
import WidgetKit

struct NextClassEntry: TimelineEntry {
    let date: Date
    let moment: NextClassMoment
}

struct NextClassProvider: TimelineProvider {
    func placeholder(in context: Context) -> NextClassEntry {
        NextClassEntry(date: .now, moment: NextClassPreview.moment)
    }

    func getSnapshot(in context: Context, completion: @escaping (NextClassEntry) -> Void) {
        let moment = WidgetShared.load()?.moment(at: .now) ?? NextClassPreview.moment
        completion(NextClassEntry(date: .now, moment: moment))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<NextClassEntry>) -> Void) {
        let now = Date.now
        let schedule = WidgetShared.load()
        var entries = [entry(at: now, schedule: schedule)]
        if let schedule {
            for date in transitionDates(after: now, schedule: schedule) where entries.count < 16 {
                entries.append(entry(at: date, schedule: schedule))
            }
        }
        let calendar = WidgetSchedule.calendar
        let start = calendar.startOfDay(for: now)
        let tomorrow = calendar.date(byAdding: .day, value: 1, to: start) ?? now.addingTimeInterval(24 * 3600)
        completion(Timeline(entries: entries, policy: .after(tomorrow)))
    }

    private func entry(at date: Date, schedule: WidgetSchedule?) -> NextClassEntry {
        let moment = schedule?.moment(at: date)
            ?? NextClassMoment(kind: .none, lesson: nil, day: nil, minutes: nil, dayLabel: nil)
        return NextClassEntry(date: date, moment: moment)
    }

    /// The moments today when the class in progress or the next class changes.
    private func transitionDates(after now: Date, schedule: WidgetSchedule) -> [Date] {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = WidgetSchedule.tehran
        var dates: [Date] = []
        for lesson in schedule.lessons(on: WidgetSchedule.schoolDay(now)) {
            for minute in [lesson.start, lesson.end] {
                if let date = calendar.date(bySettingHour: minute / 60, minute: minute % 60, second: 0, of: now),
                   date > now {
                    dates.append(date)
                }
            }
        }
        return Array(Set(dates)).sorted()
    }
}

private enum NextClassPreview {
    static let moment = NextClassMoment(
        kind: .current,
        lesson: WidgetLesson(subjectId: "math", name: "ریاضی", symbol: "function", color: "blue",
                             topic: "فصل اول", start: 7 * 60 + 30, end: 9 * 60),
        day: 0, minutes: 25, dayLabel: nil)
}

struct NextClassWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: NextClassEntry

    var body: some View {
        Group {
            if family == .systemMedium {
                mediumLayout
            } else {
                smallLayout
            }
        }
        .environment(\.layoutDirection, SchoolLanguage.isEnglish ? .leftToRight : .rightToLeft)
        .containerBackground(for: .widget) {
            Color(uiColor: .secondarySystemGroupedBackground)
        }
        .widgetURL(link)
    }

    private var moment: NextClassMoment { entry.moment }
    private var lesson: WidgetLesson? { moment.lesson }
    private var accent: Color { WidgetPalette.color(moment.lesson?.color) }

    private var title: String {
        switch moment.kind {
        case .current: return L("در حال برگزاری", "In Progress")
        case .nextToday, .nextDay: return L("کلاس بعدی", "Next Class")
        case .holiday: return L("تعطیل • کلاس بعدی هفته", "Holiday • Next Class This Week")
        case .none: return L("کلاس بعدی", "Next Class")
        }
    }

    private var minutesText: String? {
        guard let minutes = moment.minutes else { return nil }
        switch moment.kind {
        case .current: return L("\(WidgetText.fa(minutes)) دقیقه مانده", "\(WidgetText.fa(minutes)) min left")
        case .nextToday: return L("\(WidgetText.fa(minutes)) دقیقه دیگر", "in \(WidgetText.fa(minutes)) min")
        default: return nil
        }
    }

    private var minutesUnit: String? {
        switch moment.kind {
        case .current: return L("دقیقه مانده", "min left")
        case .nextToday: return L("دقیقه دیگر", "min")
        default: return nil
        }
    }

    /// The lesson's day and subject, so the app opens on it.
    private var link: URL? {
        var components = URLComponents()
        components.scheme = "hammadreseh"
        components.host = "schedule"
        var items: [URLQueryItem] = []
        if let day = moment.day { items.append(URLQueryItem(name: "day", value: String(day))) }
        if let lesson { items.append(URLQueryItem(name: "subject", value: lesson.subjectId)) }
        if !items.isEmpty { components.queryItems = items }
        return components.url
    }

    private var smallLayout: some View {
        VStack(alignment: .leading, spacing: 6) {
            if let lesson {
                HStack(spacing: 7) {
                    SymbolBadge(symbol: lesson.symbol, color: accent, size: 30)
                    Text(title)
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(.secondary)
                        .lineLimit(2)
                        .minimumScaleFactor(0.8)
                    Spacer(minLength: 0)
                }
                Text(lesson.name)
                    .font(.headline.weight(.bold))
                    .lineLimit(2)
                    .minimumScaleFactor(0.75)
                Spacer(minLength: 0)
                if moment.kind == .current, let minutes = moment.minutes {
                    progress(lesson, minutesLeft: minutes)
                }
                if let day = moment.dayLabel {
                    Text(day)
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(accent)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 2)
                        .background(accent.opacity(0.16), in: .capsule)
                }
                Text(WidgetText.range(lesson))
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(.secondary)
                if let minutesText {
                    Text(minutesText)
                        .font(.footnote.weight(.bold))
                        .foregroundStyle(accent)
                }
            } else {
                emptyState
            }
        }
    }

    private var mediumLayout: some View {
        HStack(alignment: .center, spacing: 16) {
            if let lesson {
                VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 9) {
                        SymbolBadge(symbol: lesson.symbol, color: accent, size: 38)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(title)
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(.secondary)
                                .lineLimit(1)
                                .minimumScaleFactor(0.8)
                            Text(lesson.name)
                                .font(.title3.weight(.bold))
                                .lineLimit(2)
                                .minimumScaleFactor(0.8)
                        }
                    }
                    if let day = moment.dayLabel {
                        Text(day)
                            .font(.caption.weight(.bold))
                            .foregroundStyle(accent)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 2)
                            .background(accent.opacity(0.16), in: .capsule)
                    }
                    Text(WidgetText.range(lesson))
                        .font(.subheadline.monospacedDigit())
                        .foregroundStyle(.secondary)
                }
                Spacer(minLength: 0)
                VStack(alignment: .trailing, spacing: 4) {
                    if let minutes = moment.minutes, let minutesUnit {
                        Text(WidgetText.fa(minutes))
                            .font(.system(size: 40, weight: .bold, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(accent)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                        Text(minutesUnit)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.secondary)
                        if moment.kind == .current {
                            progress(lesson, minutesLeft: minutes)
                                .frame(width: 86)
                        }
                    } else if let day = moment.dayLabel {
                        Text(day)
                            .font(.title2.weight(.bold))
                            .foregroundStyle(accent)
                        Text(moment.kind == .holiday ? L("کلاس بعدی هفته", "Next Class This Week") : L("کلاس بعدی", "Next Class"))
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.secondary)
                    }
                }
            } else {
                emptyState
            }
        }
    }

    private func progress(_ lesson: WidgetLesson, minutesLeft: Int) -> some View {
        let total = max(lesson.end - lesson.start, 1)
        let elapsed = min(max(total - minutesLeft, 0), total)
        let fraction = Double(elapsed) / Double(total)
        return GeometryReader { proxy in
            ZStack(alignment: .leading) {
                Capsule().fill(accent.opacity(0.2))
                Capsule().fill(accent).frame(width: proxy.size.width * fraction)
            }
        }
        .frame(height: 6)
        .accessibilityHidden(true)
    }

    private var emptyState: some View {
        VStack(alignment: .leading, spacing: 6) {
            SymbolBadge(symbol: "calendar.badge.clock", color: .indigo, size: 32)
            Text(L("برنامهٔ کلاسی ثبت نشده", "No Timetable Yet"))
                .font(.subheadline.weight(.semibold))
            Text(L("برنامه را باز کنید و وارد حساب مدرسه شوید.", "Open the app and sign in to your school account."))
                .font(.caption)
                .foregroundStyle(.secondary)
                .lineLimit(2)
        }
    }
}

private struct SymbolBadge: View {
    let symbol: String
    let color: Color
    let size: CGFloat

    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: size * 0.46, weight: .semibold))
            .foregroundStyle(color)
            .frame(width: size, height: size)
            .background(color.opacity(0.18), in: .rect(cornerRadius: size * 0.28))
            .accessibilityHidden(true)
    }
}

private enum WidgetPalette {
    static func color(_ name: String?) -> Color {
        switch name {
        case "blue": return .blue
        case "green": return .green
        case "pink": return .pink
        case "teal": return .teal
        case "brown": return .brown
        case "purple": return .purple
        case "orange": return .orange
        case "cyan": return .cyan
        default: return .indigo
        }
    }
}

struct NextClassWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetShared.kind, provider: NextClassProvider()) { entry in
            NextClassWidgetView(entry: entry)
        }
        .configurationDisplayName(L("کلاس بعدی", "Next Class"))
        .description(L("درس جاری یا کلاس بعدی امروز را با رنگ درس، ساعت و دقیقه‌های باقی‌مانده نشان می‌دهد.",
                       "Shows the class in progress or the next class today with its subject color, time and minutes left."))
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
