import SwiftUI

/// The web home's attendance tile: the share of school days attended since 1 Mehr.
struct AttendanceCard: View {
    @Environment(\.schoolTint) private var tint
    let data: SchoolData

    var body: some View {
        let summary = data.attendanceSummary
        let percent = Int((summary.rate * 100).rounded())
        NavigationLink(value: SchoolRoute.attendance) {
            VStack(alignment: .leading, spacing: 12) {
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(L("نرخ حضور", "Attendance Rate")).font(.subheadline).foregroundStyle(.secondary)
                        Text(L("\(fa(percent))٪", "\(fa(percent))%")).font(.title.bold())
                            .accessibilityLabel(L("نرخ حضور \(fa(percent)) درصد", "Attendance rate \(fa(percent)) percent"))
                    }
                    Spacer(minLength: 8)
                    Text(L("از \(fa(summary.total)) روز آموزشی", "of \(fa(summary.total)) school days")).font(.footnote).foregroundStyle(.secondary)
                }
                ProgressView(value: summary.rate).tint(tint)
                HStack(spacing: 14) {
                    Label(L("\(fa(summary.present)) حاضر", "\(fa(summary.present)) Present"), systemImage: "checkmark.circle")
                    Label(L("\(fa(summary.late)) تأخیر", "\(fa(summary.late)) Late"), systemImage: "clock")
                    Label(L("\(fa(summary.excused + summary.absent)) غیبت", "\(fa(summary.excused + summary.absent)) Absent"), systemImage: "calendar")
                }
                .font(.caption)
                .foregroundStyle(.secondary)
                .labelStyle(.titleAndIcon)
            }
            .schoolCard()
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(L(
            "حضور و غیاب: \(fa(summary.total)) روز آموزشی، \(fa(summary.late)) تأخیر، \(fa(summary.excused)) غیبت موجه، \(fa(summary.absent)) غیبت ناموجه",
            "Attendance: \(fa(summary.total)) school days, \(fa(summary.late)) late, \(fa(summary.excused)) excused, \(fa(summary.absent)) unexcused"))
    }
}

/// The newest school announcement, as the web home shows it.
struct LatestBulletinCard: View {
    @Environment(SchoolStore.self) private var store
    let item: Bulletin

    var body: some View {
        let unread = !store.read.contains(item.id)
        NavigationLink(value: SchoolRoute.bulletin(item.id)) {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 8) {
                    Label(item.tag, systemImage: item.pinned == true ? "pin.fill" : "megaphone.fill")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.orange)
                    if unread {
                        Text(L("تازه", "New"))
                            .font(.caption2.bold())
                            .foregroundStyle(.white)
                            .padding(.horizontal, 7).padding(.vertical, 2)
                            .background(.red, in: .capsule)
                    }
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.forward").font(.caption).foregroundStyle(.tertiary)
                }
                Text(item.title).font(.headline)
                if !item.summary.isEmpty {
                    Text(item.summary).font(.subheadline).foregroundStyle(.secondary).lineLimit(2)
                }
                Text(item.author).font(.caption).foregroundStyle(.secondary)
            }
            .schoolCard()
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(L("اطلاعیهٔ \(item.tag)، \(item.title)\(unread ? "، خوانده‌نشده" : "")",
                              "\(item.tag) announcement, \(item.title)\(unread ? ", unread" : "")"))
    }
}

/// Today's and tomorrow's exams, as the home card shows them.
struct UpcomingExamsCard: View {
    @Environment(\.schoolTint) private var tint
    let items: [UpcomingExam]

    var body: some View {
        NavigationLink(value: SchoolRoute.exams) {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                    if index > 0 { Divider() }
                    row(item)
                }
                HStack(spacing: 4) {
                    Text(L("برنامهٔ امتحانی", "Exam Schedule")).font(.subheadline.weight(.semibold)).foregroundStyle(tint)
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.forward").font(.caption).foregroundStyle(.tertiary)
                }
                .padding(.top, 12)
            }
            .schoolCard()
        }
        .buttonStyle(.plain)
    }

    private func row(_ item: UpcomingExam) -> some View {
        let exam = item.exam
        let subject = exam.subjectID.map(Subject.forID)
        let supporting = details(exam)
        return HStack(alignment: .top, spacing: 12) {
            if let subject {
                SymbolTile(symbol: subject.symbol, color: subject.color, size: 38)
            } else {
                SymbolTile(symbol: "doc.text", color: .gray, size: 38)
            }
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 7) {
                    Text(item.isTomorrow ? L("فردا", "Tomorrow") : L("امروز", "Today"))
                        .font(.caption.weight(.bold))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 2)
                        .background(item.isTomorrow ? Color.orange : Color.red, in: .capsule)
                    Text(exam.subjectName).font(.headline)
                }
                if !supporting.isEmpty {
                    Text(supporting).font(.subheadline).foregroundStyle(.secondary)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(.vertical, 9)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(accessibilityLabel(item, supporting: supporting))
    }

    /// The time and room when the school has published them, otherwise the exam's own title.
    private func details(_ exam: Exam) -> String {
        var parts: [String] = []
        if let start = exam.start {
            if let end = exam.endDate {
                parts.append(L("\(SchoolCalendar.time(start)) تا \(SchoolCalendar.time(SchoolCalendar.minutes(end)))",
                               "\(SchoolCalendar.time(start)) – \(SchoolCalendar.time(SchoolCalendar.minutes(end)))"))
            } else {
                parts.append(L("ساعت \(SchoolCalendar.time(start))", "at \(SchoolCalendar.time(start))"))
            }
        }
        if let room = exam.room?.trimmingCharacters(in: .whitespacesAndNewlines), !room.isEmpty {
            parts.append(room)
        }
        return parts.isEmpty ? exam.title : parts.joined(separator: " • ")
    }

    private func accessibilityLabel(_ item: UpcomingExam, supporting: String) -> String {
        let subject = item.exam.subjectName
        let day = item.isTomorrow ? L("فردا", "Tomorrow") : L("امروز", "Today")
        return supporting.isEmpty
            ? L("\(day)، امتحان \(subject)", "\(day), \(subject) exam")
            : L("\(day)، امتحان \(subject)، \(supporting)", "\(day), \(subject) exam, \(supporting)")
    }
}
