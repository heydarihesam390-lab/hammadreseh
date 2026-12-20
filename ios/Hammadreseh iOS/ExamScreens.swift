import SwiftUI

struct ExamScreen: View {
    @Environment(SchoolStore.self) private var store
    let exams: [Exam]

    var body: some View {
        SchoolPage {
            if exams.isEmpty {
                EmptyCard(title: "برنامهٔ امتحانی اعلام نشده است", icon: "calendar.badge.exclamationmark",
                          detail: "وقتی مدرسه برنامهٔ امتحان‌ها را منتشر کند، همین‌جا به ترتیب تاریخ دیده می‌شود.")
            } else {
                TimelineView(.everyMinute) { context in
                    VStack(alignment: .leading, spacing: 18) {
                        ForEach(days(now: context.date)) { day in
                            VStack(alignment: .leading, spacing: 8) {
                                header(day, now: context.date)
                                VStack(spacing: 8) {
                                    ForEach(day.exams) { exam in
                                        ExamRow(exam: exam, now: context.date)
                                    }
                                }
                            }
                        }
                    }
                }
                Text("زمان‌ها به وقت تهران است.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }
        .navigationTitle("برنامهٔ امتحانی")
        .refreshable { await store.refresh() }
    }

    private func days(now: Date) -> [ExamDay] {
        let grouped = Dictionary(grouping: exams) { SchoolCalendar.calendar.startOfDay(for: $0.date) }
        return grouped.keys.sorted().map { date in
            ExamDay(date: date, exams: (grouped[date] ?? []).sorted {
                ($0.start ?? Int.max) == ($1.start ?? Int.max)
                    ? $0.title < $1.title
                    : ($0.start ?? Int.max) < ($1.start ?? Int.max)
            })
        }
    }

    private func header(_ day: ExamDay, now: Date) -> some View {
        let today = SchoolCalendar.calendar.startOfDay(for: now)
        let relative = SchoolCalendar.calendar.dateComponents([.day], from: today, to: day.date).day
        return HStack(spacing: 8) {
            Text(SchoolCalendar.label(day.date))
                .font(.headline)
                .accessibilityAddTraits(.isHeader)
            if relative == 0 {
                Text("امروز").font(.caption.weight(.bold)).foregroundStyle(.white)
                    .padding(.horizontal, 9).padding(.vertical, 3)
                    .background(.red, in: .capsule)
            } else if relative == 1 {
                Text("فردا").font(.caption.weight(.bold)).foregroundStyle(.white)
                    .padding(.horizontal, 9).padding(.vertical, 3)
                    .background(.orange, in: .capsule)
            }
            Spacer(minLength: 0)
        }
        .opacity(day.exams.allSatisfy { $0.isOver(now: now) } ? 0.6 : 1)
    }
}

private struct ExamDay: Identifiable {
    let date: Date
    let exams: [Exam]
    var id: Date { date }
}

private struct ExamRow: View {
    let exam: Exam
    let now: Date

    var body: some View {
        let subject = exam.subjectID.map(Subject.forID)
        let over = exam.isOver(now: now)
        HStack(alignment: .top, spacing: 12) {
            if let subject {
                SymbolTile(symbol: subject.symbol, color: subject.color, size: 42)
            } else {
                SymbolTile(symbol: "doc.text", color: .gray, size: 42)
            }
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) {
                    Text(subject?.name ?? "امتحان").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    Text("•").foregroundStyle(.tertiary).accessibilityHidden(true)
                    Text(exam.kindTitle).font(.caption).foregroundStyle(.secondary)
                }
                Text(exam.title).font(.headline)
                if !details.isEmpty {
                    Text(details).font(.subheadline).foregroundStyle(.secondary)
                }
            }
            Spacer(minLength: 8)
            VStack(alignment: .trailing, spacing: 4) {
                if over {
                    Label("برگزار شد", systemImage: "checkmark.circle")
                        .labelStyle(.titleAndIcon)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.secondary)
                } else if let countdown {
                    Text(countdown)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.trailing)
                }
            }
        }
        .schoolCard()
        .opacity(over ? 0.6 : 1)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(accessibilityLabel(over: over))
    }

    private var details: String {
        var parts: [String] = []
        if let start = exam.start {
            if let end = exam.endDate {
                parts.append("\(SchoolCalendar.time(start)) تا \(SchoolCalendar.time(SchoolCalendar.minutes(end)))")
            } else {
                parts.append("ساعت \(SchoolCalendar.time(start))")
            }
        }
        if let minutes = exam.minutes {
            parts.append("\(fa(minutes)) دقیقه")
        }
        if let room = exam.room, !room.isEmpty {
            parts.append(room)
        }
        return parts.joined(separator: " • ")
    }

    /// «۴۵ دقیقه دیگر» / «۲ ساعت و ۱۰ دقیقه دیگر» / «۳ روز دیگر».
    private var countdown: String? {
        guard let start = exam.startDate, start > now else { return nil }
        let minutes = max(Int(start.timeIntervalSince(now) / 60), 1)
        if minutes < 60 { return "\(fa(minutes)) دقیقه دیگر" }
        if minutes < 24 * 60 {
            let rest = minutes % 60
            return rest == 0 ? "\(fa(minutes / 60)) ساعت دیگر" : "\(fa(minutes / 60)) ساعت و \(fa(rest)) دقیقه دیگر"
        }
        return "\(fa(minutes / (24 * 60))) روز دیگر"
    }

    private func accessibilityLabel(over: Bool) -> String {
        var parts = [exam.kindTitle, exam.title]
        if let subjectID = exam.subjectID { parts.insert(Subject.forID(subjectID).name, at: 0) }
        if !details.isEmpty { parts.append(details) }
        parts.append(SchoolCalendar.label(exam.date))
        parts.append(over ? "برگزار شد" : (countdown ?? "پیش رو"))
        return parts.joined(separator: "، ")
    }
}
