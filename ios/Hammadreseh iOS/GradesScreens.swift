import SwiftUI
import UIKit

/// The report card: the overall average with a progress ring, the subject table with each
/// subject's average and expandable marks, and the A4 report for sharing or printing.
struct GradesScreen: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint
    @State private var expanded: String?
    @State private var showReport = false
    let data: SchoolData

    var body: some View {
        let report = data.gradesReport
        SchoolPage {
            if report.subjects.isEmpty {
                EmptyCard(title: "هنوز نمره‌ای ثبت نشده", icon: "graduationcap",
                          detail: "وقتی مدرسه نمره‌ای ثبت کند، میانگین هر درس، میانگین کل و گزارش چاپی همین‌جا آماده می‌شود.")
            } else {
                summary(report)
                subjectTable(report)
                Text("نمره‌ها از ۲۰ هستند. میانگین هر درس از میانگین نمره‌های ثبت‌شدهٔ همان درس و میانگین کل از میان همهٔ نمره‌ها به‌دست می‌آید.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }
        .navigationTitle("کارنامه")
        .refreshable { await store.refresh() }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button("گزارش") { showReport = true }
                    .disabled(report.subjects.isEmpty)
            }
        }
        .sheet(isPresented: $showReport) {
            GradesReportSheet(report: report, profile: data.profile, date: .now)
        }
    }

    /* ---------------- Summary ---------------- */

    private func summary(_ report: GradesReport) -> some View {
        let overall = report.overall ?? 0
        return VStack(alignment: .leading, spacing: 15) {
            HStack(alignment: .center, spacing: 16) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("میانگین کل").font(.subheadline).foregroundStyle(.secondary)
                    HStack(alignment: .firstTextBaseline, spacing: 6) {
                        Text(faDecimal(overall))
                            .font(.system(size: 46, weight: .bold, design: .rounded))
                            .monospacedDigit()
                        Text("از ۲۰").font(.subheadline).foregroundStyle(.secondary)
                    }
                }
                Spacer(minLength: 8)
                ring(overall)
            }
            if let classOverall = report.classOverall {
                Label(gradeComparison(overall, classOverall), systemImage: comparisonSymbol(overall, classOverall))
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(comparisonColor(overall, classOverall))
                    .environment(\.layoutDirection, .rightToLeft)
            } else {
                Text("میانگین کلاس از سوی مدرسه منتشر نشده است.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            Divider()
            facts(report)
        }
        .schoolCard(padding: 20)
    }

    private func ring(_ average: Double) -> some View {
        let ratio = min(max(average / 20, 0), 1)
        let percent = Int((ratio * 100).rounded())
        return ZStack {
            Circle().stroke(Color(uiColor: .tertiarySystemFill), lineWidth: 10)
            Circle()
                .trim(from: 0, to: ratio)
                .stroke(tint, style: StrokeStyle(lineWidth: 10, lineCap: .round))
                .rotationEffect(.degrees(-90))
            Text("\(fa(percent))٪")
                .font(.headline.bold())
                .monospacedDigit()
        }
        .frame(width: 86, height: 86)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("میانگین \(faDecimal(average)) از ۲۰، \(fa(percent)) درصد")
    }

    @ViewBuilder private func facts(_ report: GradesReport) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            fact(title: "نمره‌های ثبت‌شده", symbol: "list.number", color: tint,
                 value: fa(report.gradeCount), detail: nil)
            if report.subjects.count > 1, let best = report.best, let weakest = report.weakest {
                fact(title: "بهترین درس", symbol: "trophy.fill", color: .orange,
                     value: best.subject.name, detail: faDecimal(best.average))
                fact(title: "ضعیف‌ترین درس", symbol: "arrow.down.circle.fill", color: .red,
                     value: weakest.subject.name, detail: faDecimal(weakest.average))
            } else if let only = report.best {
                fact(title: "تنها درس ثبت‌شده", symbol: "book.fill", color: tint,
                     value: only.subject.name, detail: faDecimal(only.average))
            }
        }
    }

    private func fact(title: String, symbol: String, color: Color, value: String, detail: String?) -> some View {
        HStack(spacing: 10) {
            Image(systemName: symbol)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(color)
                .frame(width: 24)
                .accessibilityHidden(true)
            Text(title).font(.subheadline).foregroundStyle(.secondary)
            Spacer(minLength: 8)
            Text(value)
                .font(.subheadline.weight(.semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.75)
            if let detail {
                Text(detail)
                    .font(.subheadline.weight(.bold))
                    .monospacedDigit()
                    .foregroundStyle(tint)
                    .environment(\.layoutDirection, .leftToRight)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel(detail.map { "\(title): \(value)، \($0)" } ?? "\(title): \(value)")
    }

    /* ---------------- Subject table ---------------- */

    private func subjectTable(_ report: GradesReport) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
                Text("درس").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                Spacer(minLength: 8)
                Text("میانگین").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    .padding(.trailing, 26)
            }
            .padding(.bottom, 4)
            .accessibilityHidden(true)
            ForEach(Array(report.subjects.enumerated()), id: \.element.id) { index, row in
                if index > 0 { Divider() }
                subjectRow(row)
            }
        }
        .schoolCard()
    }

    private func subjectRow(_ row: SubjectGradeReport) -> some View {
        let open = expanded == row.subjectId
        return VStack(alignment: .leading, spacing: 0) {
            Button {
                withAnimation(.snappy) { expanded = open ? nil : row.subjectId }
            } label: {
                HStack(spacing: 12) {
                    SymbolTile(symbol: row.subject.symbol, color: row.subject.color, size: 38)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(row.subject.name).font(.headline)
                        Text("\(fa(row.count)) نمره").font(.caption).foregroundStyle(.secondary)
                    }
                    Spacer(minLength: 8)
                    Text(faDecimal(row.average))
                        .font(.title3.bold())
                        .monospacedDigit()
                        .foregroundStyle(tint)
                        .frame(minWidth: 52, alignment: .trailing)
                        .environment(\.layoutDirection, .leftToRight)
                    Image(systemName: "chevron.down")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.tertiary)
                        .rotationEffect(.degrees(open ? 180 : 0))
                        .frame(width: 16)
                }
                .padding(.vertical, 11)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("\(row.subject.name)، میانگین \(faDecimal(row.average)) از ۲۰، \(fa(row.count)) نمره")
            .accessibilityValue(open ? "باز" : "بسته")
            .accessibilityHint(open ? "بستن ریز نمره‌ها" : "نمایش ریز نمره‌ها")

            if open {
                VStack(alignment: .leading, spacing: 10) {
                    ForEach(row.grades) { grade in
                        gradeRow(grade, color: row.subject.color)
                    }
                    if let classAverage = row.classAverage {
                        Divider()
                        Text("میانگین کلاس: \(faDecimal(classAverage)) • \(gradeDifference(row.average, classAverage))")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(.bottom, 12)
                .padding(.leading, 50)
            }
        }
    }

    private func gradeRow(_ grade: Grade, color: Color) -> some View {
        HStack(alignment: .top, spacing: 8) {
            Circle()
                .fill(color)
                .frame(width: 6, height: 6)
                .padding(.top, 5)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(grade.title ?? "ارزشیابی").font(.subheadline)
                Text(SchoolCalendar.dayLabel(grade.givenOn)).font(.caption).foregroundStyle(.secondary)
            }
            Spacer(minLength: 8)
            Text("\(score(grade.score)) از \(score(grade.max))")
                .font(.subheadline.weight(.semibold))
                .monospacedDigit()
                .environment(\.layoutDirection, .leftToRight)
        }
        .accessibilityElement(children: .combine)
    }

    private func score(_ n: Double) -> String {
        n.formatted(.number.precision(.fractionLength(0...2)).locale(Locale(identifier: "fa_IR")))
    }
}

/* ---------------- A4 report ---------------- */

/// The A4 report card, white and black for paper. It is shown in the report sheet and rendered
/// straight into a PDF by ImageRenderer.
struct GradesReportPage: View {
    static let width: CGFloat = 595.28
    static let height: CGFloat = 841.89

    let report: GradesReport
    let profile: SchoolProfile
    let date: Date

    private var showsClassAverage: Bool {
        report.subjects.contains { $0.classAverage != nil }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            header
            Divider().overlay(Color(white: 0.25))
            studentRow
            summaryRow
            table
            Spacer(minLength: 12)
            footer
        }
        .padding(36)
        .frame(width: Self.width, height: Self.height, alignment: .topLeading)
        .background(Color.white)
        .foregroundStyle(Color.black)
        .environment(\.layoutDirection, .rightToLeft)
        .environment(\.locale, Locale(identifier: "fa_IR"))
        .environment(\.colorScheme, .light)
    }

    private var header: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text("هم‌مدرسه")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Color(white: 0.35))
                Text("کارنامهٔ تحصیلی")
                    .font(.system(size: 26, weight: .bold))
            }
            Spacer(minLength: 8)
            Text("تاریخ چاپ: \(SchoolCalendar.longLabel(date))")
                .font(.system(size: 11))
                .foregroundStyle(Color(white: 0.25))
        }
        .padding(.bottom, 14)
    }

    private var studentRow: some View {
        HStack(spacing: 12) {
            Text("نام دانش‌آموز: \(profile.fullName)")
            Spacer(minLength: 12)
            Text("کلاس: \(profile.classCode ?? "—")")
        }
        .font(.system(size: 13, weight: .semibold))
        .padding(.top, 14)
        .padding(.bottom, 10)
    }

    private var summaryRow: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 12) {
                Text("میانگین کل: \(report.overall.map { "\(faDecimal($0)) از ۲۰" } ?? "—")")
                    .font(.system(size: 15, weight: .bold))
                Spacer(minLength: 8)
                Text("تعداد نمره‌ها: \(fa(report.gradeCount))")
                    .font(.system(size: 12))
                    .foregroundStyle(Color(white: 0.25))
            }
            if let overall = report.overall, let classOverall = report.classOverall {
                Text("میانگین کلاس: \(faDecimal(classOverall)) • \(gradeComparison(overall, classOverall))")
                    .font(.system(size: 11))
                    .foregroundStyle(Color(white: 0.25))
            }
        }
        .padding(.bottom, 12)
    }

    private var table: some View {
        VStack(spacing: 0) {
            HStack(spacing: 6) {
                Text("درس").frame(maxWidth: .infinity, alignment: .leading)
                Text("تعداد نمره").frame(width: 64, alignment: .center)
                Text("میانگین").frame(width: 70, alignment: .center)
                if showsClassAverage {
                    Text("میانگین کلاس").frame(width: 86, alignment: .center)
                }
            }
            .font(.system(size: 10.5, weight: .bold))
            .foregroundStyle(Color(white: 0.2))
            .padding(.horizontal, 10)
            .padding(.vertical, 8)
            .background(Color(white: 0.93))
            ForEach(Array(report.subjects.enumerated()), id: \.element.id) { index, row in
                if index > 0 { Divider().overlay(Color(white: 0.82)) }
                tableRow(row)
            }
        }
        .background(Color.white)
        .overlay(Rectangle().stroke(Color(white: 0.55), lineWidth: 0.7))
    }

    private func tableRow(_ row: SubjectGradeReport) -> some View {
        HStack(spacing: 6) {
            Text(row.subject.name).frame(maxWidth: .infinity, alignment: .leading)
            Text(fa(row.count)).frame(width: 64, alignment: .center)
            Text(faDecimal(row.average))
                .fontWeight(.semibold)
                .frame(width: 70, alignment: .center)
            if showsClassAverage {
                Text(row.classAverage.map { faDecimal($0) } ?? "—")
                    .frame(width: 86, alignment: .center)
                    .foregroundStyle(row.classAverage == nil ? Color(white: 0.5) : Color.black)
            }
        }
        .font(.system(size: 12))
        .foregroundStyle(Color.black)
        .padding(.horizontal, 10)
        .padding(.vertical, 7)
    }

    private var footer: some View {
        VStack(alignment: .leading, spacing: 5) {
            Divider().overlay(Color(white: 0.8))
            Text("نمره‌ها از ۲۰ هستند. میانگین هر درس از میانگین نمره‌های ثبت‌شدهٔ همان درس و میانگین کل از میان همهٔ نمره‌ها محاسبه شده است.")
                .font(.system(size: 10))
                .foregroundStyle(Color(white: 0.35))
            Text("هم‌مدرسه برای آیفون")
                .font(.system(size: 10))
                .foregroundStyle(Color(white: 0.45))
        }
    }
}

/// The report sheet: a preview of the white A4 page, with the native share sheet for the PDF
/// and the system print dialog.
struct GradesReportSheet: View {
    @Environment(\.dismiss) private var dismiss
    let report: GradesReport
    let profile: SchoolProfile
    let date: Date
    @State private var pdfData: Data?
    @State private var pdfURL: URL?

    var body: some View {
        NavigationStack {
            GeometryReader { proxy in
                let scale = min(max((proxy.size.width - 32) / GradesReportPage.width, 0.1), 1)
                ScrollView {
                    GradesReportPage(report: report, profile: profile, date: date)
                        .scaleEffect(scale, anchor: .topLeading)
                        .frame(width: GradesReportPage.width * scale,
                               height: GradesReportPage.height * scale,
                               alignment: .topLeading)
                        .background(Color.white)
                        .clipShape(.rect(cornerRadius: 4))
                        .shadow(color: .black.opacity(0.15), radius: 8, y: 3)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 16)
                        .frame(maxWidth: .infinity)
                }
                .background(Color(uiColor: .systemGroupedBackground))
            }
            .navigationTitle("گزارش کارنامه")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("بستن") { dismiss() }
                }
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                HStack(spacing: 12) {
                    if let pdfURL {
                        ShareLink(item: pdfURL) {
                            Label("اشتراک PDF", systemImage: "square.and.arrow.up")
                                .frame(maxWidth: .infinity, minHeight: 44)
                        }
                        .buttonStyle(.borderedProminent)
                    }
                    Button {
                        if let pdfData { printReport(pdfData) }
                    } label: {
                        Label("پرینت", systemImage: "printer")
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .buttonStyle(.bordered)
                    .disabled(pdfData == nil)
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 10)
                .background(.bar)
            }
        }
        .task { preparePDF() }
    }

    private func preparePDF() {
        guard pdfData == nil else { return }
        guard let data = gradesReportPDF(report, profile: profile, date: date) else { return }
        pdfData = data
        let name = profile.fullName
            .replacingOccurrences(of: "/", with: "-")
            .replacingOccurrences(of: ":", with: "-")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        let file = FileManager.default.temporaryDirectory
            .appendingPathComponent("کارنامه \(name.isEmpty ? "دانش‌آموز" : name).pdf")
        if (try? data.write(to: file, options: .atomic)) != nil {
            pdfURL = file
        }
    }

    private func printReport(_ data: Data) {
        let controller = UIPrintInteractionController.shared
        let info = UIPrintInfo(dictionary: nil)
        info.jobName = "کارنامه"
        info.outputType = .general
        controller.printInfo = info
        controller.printingItem = data
        if UIDevice.current.userInterfaceIdiom == .pad,
           let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first,
           let window = scene.windows.first(where: \.isKeyWindow) ?? scene.windows.first {
            // On iPad the print options open in a popover anchored to a point in the window.
            let anchor = CGRect(x: window.bounds.midX, y: window.bounds.midY, width: 1, height: 1)
            controller.present(from: anchor, in: window, animated: true, completionHandler: nil)
        } else {
            controller.present(animated: true, completionHandler: nil)
        }
    }
}

/// Renders the A4 report page straight into a vector PDF, ready for the share sheet or a printer.
@MainActor
func gradesReportPDF(_ report: GradesReport, profile: SchoolProfile, date: Date) -> Data? {
    let renderer = ImageRenderer(content: GradesReportPage(report: report, profile: profile, date: date))
    renderer.proposedSize = ProposedViewSize(width: GradesReportPage.width, height: GradesReportPage.height)
    var data: Data?
    renderer.render { size, draw in
        let bounds = CGRect(origin: .zero, size: size)
        data = UIGraphicsPDFRenderer(bounds: bounds).pdfData { context in
            context.beginPage()
            draw(context.cgContext)
        }
    }
    return data
}

/* ---------------- Wording ---------------- */

/// «۱٫۸ بالاتر از میانگین کلاس»، «۰٫۵ پایین‌تر از میانگین کلاس» یا «برابر میانگین کلاس».
func gradeComparison(_ value: Double, _ classAverage: Double) -> String {
    let difference = value - classAverage
    if abs(difference) < 0.05 { return "برابر میانگین کلاس" }
    return difference > 0
        ? "\(faDecimal(difference)) بالاتر از میانگین کلاس"
        : "\(faDecimal(-difference)) پایین‌تر از میانگین کلاس"
}

/// «۲٫۵ بالاتر از کلاس» for the line inside one subject's marks.
private func gradeDifference(_ value: Double, _ classAverage: Double) -> String {
    let difference = value - classAverage
    if abs(difference) < 0.05 { return "برابر کلاس" }
    return difference > 0
        ? "\(faDecimal(difference)) بالاتر از کلاس"
        : "\(faDecimal(-difference)) پایین‌تر از کلاس"
}

private func comparisonSymbol(_ value: Double, _ classAverage: Double) -> String {
    let difference = value - classAverage
    if abs(difference) < 0.05 { return "equal.circle.fill" }
    return difference > 0 ? "arrow.up.circle.fill" : "arrow.down.circle.fill"
}

private func comparisonColor(_ value: Double, _ classAverage: Double) -> Color {
    let difference = value - classAverage
    if abs(difference) < 0.05 { return .secondary }
    return difference > 0 ? .green : .orange
}
