import SwiftUI

/// The home-screen summary: this term's total, the class rank and the three latest entries.
struct PointsCard: View {
    @Environment(\.schoolTint) private var tint
    let data: SchoolData

    var body: some View {
        NavigationLink(value: SchoolRoute.points) {
            VStack(alignment: .leading, spacing: 13) {
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text("امتیاز این نیمسال").font(.subheadline).foregroundStyle(.secondary)
                        Text(faSigned(data.pointsTotal))
                            .font(.system(size: 40, weight: .bold, design: .rounded))
                            .monospacedDigit()
                            .environment(\.layoutDirection, .leftToRight)
                    }
                    Spacer(minLength: 6)
                    if let mine = data.myRank {
                        VStack(alignment: .trailing, spacing: 3) {
                            Text("رتبهٔ \(fa(mine.rank)) از \(fa(data.ranking.count))")
                                .font(.subheadline.weight(.semibold))
                            if data.sharedRank {
                                Text("مشترک با هم‌کلاسی‌ها").font(.caption).foregroundStyle(.secondary)
                            }
                        }
                    } else {
                        Text("رتبه‌بندی کلاس منتشر نشده")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                            .multilineTextAlignment(.trailing)
                    }
                }
                if data.points.isEmpty {
                    Text("هنوز امتیازی ثبت نشده است.").font(.subheadline).foregroundStyle(.secondary)
                } else {
                    Divider()
                    VStack(alignment: .leading, spacing: 10) {
                        ForEach(Array(data.points.prefix(3).enumerated()), id: \.element.id) { index, point in
                            if index > 0 { Divider() }
                            PointRow(point: point, plain: true)
                        }
                    }
                }
                HStack(spacing: 4) {
                    Text("همهٔ امتیازها").font(.subheadline.weight(.semibold)).foregroundStyle(tint)
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.forward").font(.caption).foregroundStyle(.tertiary)
                }
            }
            .schoolCard()
        }
        .buttonStyle(.plain)
    }
}

struct PointsScreen: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint
    @State private var section = Pane.mine
    @State private var filter = Filter.all
    let data: SchoolData

    private enum Pane: Hashable { case mine, rank }
    private enum Filter: Hashable { case all, positive, negative }

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    summary
                    Picker("بخش امتیازها", selection: $section) {
                        Text("امتیازهای من").tag(Pane.mine)
                        Text("رتبه‌بندی کلاس").tag(Pane.rank)
                    }.pickerStyle(.segmented)
                    if section == .mine {
                        myPoints
                    } else {
                        ranking(proxy)
                    }
                }
                .frame(maxWidth: 680)
                .padding(.horizontal, 18)
                .padding(.vertical, 16)
                .frame(maxWidth: .infinity)
            }
            .background(schoolCanvas.ignoresSafeArea())
        }
        .navigationTitle("امتیازات")
        .navigationBarTitleDisplayMode(.inline)
        .refreshable { await store.refresh() }
    }

    /* ---------------- Summary ---------------- */

    private var summary: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                VStack(alignment: .leading, spacing: 3) {
                    Text("امتیاز شما").font(.subheadline).foregroundStyle(.secondary)
                    Text(faSigned(data.pointsTotal))
                        .font(.system(size: 46, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .environment(\.layoutDirection, .leftToRight)
                }
                Spacer(minLength: 8)
                if let mine = data.myRank {
                    VStack(alignment: .trailing, spacing: 3) {
                        Text("رتبهٔ \(fa(mine.rank))").font(.title3.bold())
                        Text("از \(fa(data.ranking.count))\(data.sharedRank ? " • مشترک" : "")")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                }
            }
            split
            HStack(spacing: 16) {
                Label("مثبت: \(fa(data.pointsPositive))", systemImage: "arrow.up.right")
                Label("منفی: \(fa(-data.pointsNegative))", systemImage: "arrow.down.right")
            }
            .font(.footnote)
            .foregroundStyle(.secondary)
            if data.myRank == nil {
                Text("رتبه‌بندی کلاس را مدرسه هنوز منتشر نکرده است؛ امتیازهای خودتان در فهرست پایین می‌آید.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }
        .schoolCard(padding: 20)
    }

    private var split: some View {
        GeometryReader { proxy in
            let gap: CGFloat = data.pointsPositive > 0 && data.pointsNegative < 0 ? 3 : 0
            let available = max(proxy.size.width - gap, 1)
            let span = max(data.pointsPositive - data.pointsNegative, 1)
            HStack(spacing: gap) {
                if data.pointsPositive > 0 {
                    Capsule().fill(Color.green)
                        .frame(width: available * CGFloat(data.pointsPositive) / CGFloat(span))
                }
                if data.pointsNegative < 0 {
                    Capsule().fill(Color.red)
                }
                if data.pointsPositive == 0 && data.pointsNegative == 0 {
                    Capsule().fill(Color(uiColor: .tertiaryLabel))
                }
            }
        }
        .frame(height: 8)
        .accessibilityElement()
        .accessibilityLabel("\(fa(data.pointsPositive)) امتیاز مثبت و \(fa(-data.pointsNegative)) امتیاز منفی")
    }

    /* ---------------- My points ---------------- */

    private var shown: [PointRecord] {
        data.points.filter { point in
            switch filter {
            case .all: true
            case .positive: point.delta > 0
            case .negative: point.delta < 0
            }
        }
    }

    @ViewBuilder private var myPoints: some View {
        HStack(spacing: 8) {
            chip("همه (\(fa(data.points.count)))", .all)
            chip("مثبت", .positive)
            chip("منفی", .negative)
        }
        if shown.isEmpty {
            EmptyCard(title: emptyTitle, icon: "medal")
        } else {
            VStack(spacing: 8) {
                ForEach(shown) { point in PointRow(point: point) }
            }
        }
    }

    private var emptyTitle: String {
        switch filter {
        case .positive: "هنوز امتیاز مثبتی ثبت نشده است."
        case .negative: "امتیاز منفی ندارید."
        case .all: "هنوز امتیازی ثبت نشده است."
        }
    }

    private func chip(_ title: String, _ value: Filter) -> some View {
        Button { filter = value } label: {
            Text(title)
                .font(.subheadline.weight(.semibold))
                .padding(.horizontal, 14)
                .frame(minHeight: 36)
                .foregroundStyle(filter == value ? Color(uiColor: .systemBackground) : Color.primary)
                .background(filter == value ? tint : schoolSurface, in: .capsule)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(filter == value ? [.isSelected] : [])
    }

    /* ---------------- Class ranking ---------------- */

    private var podiumRows: [RankingRow] { Array(data.ranking.filter { $0.score > 0 }.prefix(3)) }

    @ViewBuilder private func ranking(_ proxy: ScrollViewProxy) -> some View {
        if data.ranking.isEmpty {
            EmptyCard(title: "رتبه‌بندی کلاس در دسترس نیست", icon: "chart.bar.xaxis",
                      detail: "مدرسه امتیازهای هم‌کلاسی‌ها را منتشر نکرده است. امتیازهای خودتان در بخش «امتیازهای من» دیده می‌شود.")
        } else {
            if podiumRows.isEmpty {
                EmptyCard(title: "هنوز کسی در کلاس امتیاز مثبت نگرفته است", icon: "medal")
            } else {
                Podium(rows: podiumRows)
            }
            let rest = Array(data.ranking.dropFirst(podiumRows.count))
            let firstNonPositive = rest.firstIndex { $0.score <= 0 }
            let firstNegative = rest.firstIndex { $0.score < 0 }
            HStack(spacing: 8) {
                Text("همهٔ کلاس").font(.title3.bold()).accessibilityAddTraits(.isHeader)
                Spacer(minLength: 0)
                Button {
                    withAnimation(.easeInOut) { proxy.scrollTo("rank-me", anchor: .center) }
                } label: {
                    Label("رتبهٔ من", systemImage: "location.circle")
                }
                .font(.subheadline.weight(.semibold))
                .frame(minHeight: 44)
                .disabled(data.myRank == nil)
            }
            VStack(spacing: 8) {
                ForEach(Array(rest.enumerated()), id: \.element.id) { index, row in
                    if index == firstNonPositive {
                        divider(row.score == 0 ? "بدون امتیاز" : "زیر صفر")
                    } else if index == firstNegative && firstNegative != firstNonPositive {
                        divider("زیر صفر")
                    }
                    rankRow(row)
                }
            }
        }
    }

    private func divider(_ title: String) -> some View {
        HStack(spacing: 8) {
            Text(title).font(.caption.weight(.semibold)).foregroundStyle(.secondary)
            Rectangle().fill(.quaternary).frame(height: 1)
        }
        .padding(.top, 6)
        .accessibilityHidden(true)
    }

    private func rankRow(_ row: RankingRow) -> some View {
        HStack(spacing: 12) {
            Text(fa(row.rank))
                .font(.subheadline.bold())
                .monospacedDigit()
                .foregroundStyle(row.me ? tint : Color.secondary)
                .frame(minWidth: 26, alignment: .trailing)
            Text(schoolInitials(row.name))
                .font(.caption.bold())
                .foregroundStyle(row.me ? Color(uiColor: .systemBackground) : Color.primary)
                .frame(width: 36, height: 36)
                .background(row.me ? tint : Color(uiColor: .tertiarySystemFill), in: .circle)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(row.name).font(.subheadline.weight(row.me ? .semibold : .regular))
                if row.me { Text("شما").font(.caption).foregroundStyle(.secondary) }
            }
            Spacer(minLength: 8)
            Text(faSigned(row.score))
                .font(.subheadline.weight(.semibold))
                .monospacedDigit()
                .foregroundStyle(row.score > 0 ? Color.green : row.score < 0 ? Color.red : Color.secondary)
                .environment(\.layoutDirection, .leftToRight)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(schoolSurface, in: .rect(cornerRadius: 20))
        .overlay {
            if row.me { RoundedRectangle(cornerRadius: 20).strokeBorder(tint, lineWidth: 1.5) }
        }
        .id(row.me ? "rank-me" : row.id)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("رتبهٔ \(fa(row.rank))، \(row.me ? "شما" : row.name)، \(scorePhrase(row.score))")
    }
}

private struct Podium: View {
    @Environment(\.schoolTint) private var tint
    let rows: [RankingRow]

    var body: some View {
        let ordered = rows.count == 3 ? [rows[1], rows[0], rows[2]] : rows.count == 2 ? [rows[1], rows[0]] : rows
        HStack(alignment: .bottom, spacing: 10) {
            ForEach(ordered) { row in column(row) }
        }
        .frame(maxWidth: .infinity)
    }

    private func column(_ row: RankingRow) -> some View {
        VStack(spacing: 7) {
            Image(systemName: "crown.fill")
                .font(.caption)
                .foregroundStyle(.orange)
                .opacity(row.rank == 1 ? 1 : 0)
                .frame(height: 15)
                .accessibilityHidden(true)
            Text(schoolInitials(row.name))
                .font(.subheadline.bold())
                .foregroundStyle(row.me ? Color(uiColor: .systemBackground) : Color.primary)
                .frame(width: 48, height: 48)
                .background(row.me ? tint : Color(uiColor: .tertiarySystemFill), in: .circle)
                .accessibilityHidden(true)
            Text(row.me ? "شما" : row.name)
                .font(.caption.weight(.semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            Text(faSigned(row.score))
                .font(.subheadline.bold())
                .monospacedDigit()
                .environment(\.layoutDirection, .leftToRight)
            Text(fa(row.rank))
                .font(.headline)
                .frame(maxWidth: .infinity)
                .frame(height: row.rank == 1 ? 58 : row.rank == 2 ? 44 : 32)
                .background(row.me ? tint.opacity(0.2) : Color(uiColor: .tertiarySystemFill),
                            in: .rect(cornerRadius: 10))
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("رتبهٔ \(fa(row.rank))، \(row.me ? "شما" : row.name)، \(scorePhrase(row.score))")
    }
}

struct PointRow: View {
    var plain = false
    let point: PointRecord

    init(point: PointRecord, plain: Bool = false) {
        self.point = point
        self.plain = plain
    }

    var body: some View {
        Group {
            if plain {
                row
            } else {
                row.schoolCard(padding: 14)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel(accessibilityLabel)
    }

    private var row: some View {
        let subject = point.subjectId.map(Subject.forID)
        return HStack(spacing: 12) {
            if let subject {
                SymbolTile(symbol: subject.symbol, color: subject.color, size: plain ? 36 : 42)
            } else {
                SymbolTile(symbol: "shield.lefthalf.filled", color: .gray, size: plain ? 36 : 42)
            }
            VStack(alignment: .leading, spacing: 3) {
                Text(point.reason).font(plain ? .subheadline.weight(.semibold) : .headline)
                Text(supporting).font(.caption).foregroundStyle(.secondary)
            }
            Spacer(minLength: 8)
            Text(faSigned(point.delta))
                .font(.subheadline.weight(.bold))
                .monospacedDigit()
                .foregroundStyle(point.delta > 0 ? Color.green : point.delta < 0 ? Color.red : Color.secondary)
                .environment(\.layoutDirection, .leftToRight)
        }
    }

    private var supporting: String {
        let from = point.subjectId.map { Subject.forID($0).name } ?? "مدرسه"
        guard let date = point.date else { return from }
        return "\(from) • \(SchoolCalendar.label(date))"
    }

    private var accessibilityLabel: String {
        let sign = point.delta > 0 ? "مثبت \(fa(point.delta))" : point.delta < 0 ? "منفی \(fa(-point.delta))" : "بدون تغییر"
        return "\(point.reason)، \(sign) امتیاز، \(supporting)"
    }
}

func schoolInitials(_ name: String) -> String {
    name.split(separator: " ").prefix(2).compactMap { $0.first }.map(String.init).joined()
}

/// Words, not colour alone: «مثبت ۱۸» / «منفی ۱» / «بدون امتیاز».
func scorePhrase(_ score: Int) -> String {
    score > 0 ? "مثبت \(fa(score)) امتیاز" : score < 0 ? "منفی \(fa(-score)) امتیاز" : "بدون امتیاز"
}
