import SwiftUI

/// The web home's attendance tile: the share of school days attended since 1 Mehr.
struct AttendanceCard: View {
    @Environment(\.schoolTint) private var tint
    let data: SchoolData

    var body: some View {
        let summary = data.attendanceSummary
        NavigationLink(value: SchoolRoute.attendance) {
            VStack(alignment: .leading, spacing: 12) {
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text("نرخ حضور").font(.subheadline).foregroundStyle(.secondary)
                        Text("\(fa(Int((summary.rate * 100).rounded())))٪").font(.title.bold())
                            .accessibilityLabel("نرخ حضور \(fa(Int((summary.rate * 100).rounded()))) درصد")
                    }
                    Spacer(minLength: 8)
                    Text("از \(fa(summary.total)) روز آموزشی").font(.footnote).foregroundStyle(.secondary)
                }
                ProgressView(value: summary.rate).tint(tint)
                HStack(spacing: 14) {
                    Label("\(fa(summary.present)) حاضر", systemImage: "checkmark.circle")
                    Label("\(fa(summary.late)) تأخیر", systemImage: "clock")
                    Label("\(fa(summary.excused + summary.absent)) غیبت", systemImage: "calendar")
                }
                .font(.caption)
                .foregroundStyle(.secondary)
                .labelStyle(.titleAndIcon)
            }
            .schoolCard()
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("حضور و غیاب: \(fa(summary.total)) روز آموزشی، \(fa(summary.late)) تأخیر، \(fa(summary.excused)) غیبت موجه، \(fa(summary.absent)) غیبت ناموجه")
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
                        Text("تازه")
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
        .accessibilityLabel("اطلاعیهٔ \(item.tag)، \(item.title)\(unread ? "، خوانده‌نشده" : "")")
    }
}
