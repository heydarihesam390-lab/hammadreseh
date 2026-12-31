import SwiftUI

/// Monthly Jalali attendance calendar: month summary on top, a grid of days with a shape-and-colour
/// mark for each state, and a native sheet with the day's own records.
struct AttendanceScreen: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint
    let data: SchoolData
    @AppStorage("school-language") private var language = SchoolLanguage.fa.rawValue
    @State private var year = currentYear
    @State private var month = currentMonth
    @State private var selected: AttendanceCell?

    private static var currentYear: Int { SchoolCalendar.displayCalendar.component(.year, from: .now) }
    private static var currentMonth: Int { SchoolCalendar.displayCalendar.component(.month, from: .now) }

    private var shown: AttendanceMonth {
        data.attendanceMonth(year: year, month: month)
    }

    var body: some View {
        let calendar = shown
        SchoolPage {
            summary(calendar)
            VStack(alignment: .leading, spacing: 14) {
                header
                weekdayRow
                grid(calendar)
                legend
            }
            .schoolCard(padding: 14)
            Text(L("روزهای مدرسه از برنامهٔ هفتگی همین کلاس می‌آید؛ شنبه تا چهارشنبه تعطیل نیست مگر برنامه‌ای نباشد.",
                   "School days come from this class’s weekly timetable; Saturday to Wednesday are school days unless no lessons are scheduled."))
                .font(.footnote).foregroundStyle(.secondary)
        }
        .navigationTitle(L("حضور و غیاب", "Attendance"))
        .refreshable { await store.refresh() }
        .onChange(of: language) { _, _ in
            year = Self.currentYear
            month = Self.currentMonth
        }
        .sheet(item: $selected) { cell in
            AttendanceDaySheet(cell: cell, records: data.attendanceRecords(on: cell.date))
        }
    }

    /* ---------------- Month summary ---------------- */

    @ViewBuilder private func summary(_ calendar: AttendanceMonth) -> some View {
        let ratio = calendar.rate ?? 0
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(L("نرخ حضور ماه", "Monthly Attendance Rate")).font(.subheadline).foregroundStyle(.secondary)
                    if let rate = calendar.rate {
                        let percent = Int((rate * 100).rounded())
                        Text(L("\(fa(percent))٪", "\(fa(percent))%"))
                            .font(.system(size: 40, weight: .bold, design: .rounded))
                            .accessibilityLabel(L("نرخ حضور \(fa(percent)) درصد", "Attendance rate \(fa(percent)) percent"))
                    } else {
                        Text("—").font(.system(size: 40, weight: .bold, design: .rounded))
                            .accessibilityLabel(L("روز آموزشی ثبت‌شده‌ای در این ماه نیست", "No recorded school days this month"))
                    }
                }
                Spacer(minLength: 8)
                Text(L("\(fa(calendar.total)) روز آموزشی", "\(fa(calendar.total)) school days"))
                    .font(.footnote).foregroundStyle(.secondary)
            }
            ProgressView(value: ratio).tint(tint)
                .accessibilityHidden(true)
            HStack(spacing: 10) {
                stat(L("حاضر", "Present"), calendar.present, .green)
                stat(L("تأخیر", "Late"), calendar.late, .orange)
                stat(L("غیبت", "Absent"), calendar.excused + calendar.absent, .red)
            }
        }
        .schoolCard(padding: 20)
    }

    private func stat(_ title: String, _ value: Int, _ color: Color) -> some View {
        VStack(spacing: 3) {
            Text(fa(value))
                .font(.title3.bold())
                .monospacedDigit()
                .foregroundStyle(color)
            Text(title)
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 8)
        .background(color.opacity(0.12), in: .rect(cornerRadius: 14))
        .accessibilityElement(children: .combine)
        .accessibilityLabel(L("\(title) \(fa(value)) روز", "\(title) \(fa(value)) days"))
    }

    /* ---------------- Header and navigation ---------------- */

    private var header: some View {
        HStack(spacing: 8) {
            Button { step(-1) } label: {
                Image(systemName: "chevron.backward")
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .foregroundStyle(tint)
            .accessibilityLabel(L("ماه قبل", "Previous Month"))
            Spacer(minLength: 4)
            Text(SchoolCalendar.monthTitle(month: month, year: year))
                .font(.title3.bold())
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: 4)
            Button { step(1) } label: {
                Image(systemName: "chevron.forward")
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .foregroundStyle(tint)
            .accessibilityLabel(L("ماه بعد", "Next Month"))
        }
    }

    private func step(_ delta: Int) {
        var m = month + delta
        var y = year
        if m < 1 { m = 12; y -= 1 }
        if m > 12 { m = 1; y += 1 }
        month = m
        year = y
    }

    /* ---------------- Grid ---------------- */

    private var weekdayRow: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 7), spacing: 6) {
            ForEach(0..<7, id: \.self) { index in
                Text(SchoolCalendar.weekdaysShort[index])
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.secondary)
                    .accessibilityLabel(SchoolCalendar.weekdays[index])
            }
        }
    }

    private func grid(_ calendar: AttendanceMonth) -> some View {
        let today = SchoolCalendar.displayCalendar.startOfDay(for: .now)
        let columns = Array(repeating: GridItem(.flexible(), spacing: 6), count: 7)
        return LazyVGrid(columns: columns, spacing: 10) {
            ForEach(0..<calendar.leading, id: \.self) { index in
                Color.clear.frame(height: 46).id("blank-\(index)")
            }
            ForEach(calendar.cells) { cell in
                dayCell(cell, isToday: SchoolCalendar.displayCalendar.isDate(cell.date, inSameDayAs: today))
            }
        }
    }

    private func dayCell(_ cell: AttendanceCell, isToday: Bool) -> some View {
        let color = stateColor(cell.state)
        let quiet = cell.state == .holiday || cell.state == .future || cell.state == .none
        return Button { selected = cell } label: {
            VStack(spacing: 2) {
                Text(fa(cell.day))
                    .font(.subheadline.weight(isToday ? .bold : .regular))
                    .monospacedDigit()
                    .foregroundStyle(isToday ? tint : (quiet ? Color.secondary : Color.primary))
                    .frame(width: 32, height: 32)
                    .overlay {
                        if isToday {
                            Circle().strokeBorder(tint, lineWidth: 1.5)
                        }
                    }
                mark(cell.state, color: color)
                    .frame(height: 8)
            }
            .frame(maxWidth: .infinity)
            .frame(height: 46)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(L("\(SchoolCalendar.label(cell.date))، \(cell.state.title)", "\(SchoolCalendar.label(cell.date)), \(cell.state.title)"))
        .accessibilityAddTraits(isToday ? [.isSelected] : [])
    }

    /// Shape and colour together, so the state never depends on colour alone.
    @ViewBuilder private func mark(_ state: AttendanceState, color: Color) -> some View {
        switch state {
        case .present:
            Circle().fill(color).frame(width: 6, height: 6)
        case .late:
            Circle().strokeBorder(color, lineWidth: 1.6).frame(width: 8, height: 8)
        case .excused:
            RoundedRectangle(cornerRadius: 1.5).fill(color).frame(width: 7, height: 7)
        case .absent:
            Capsule().fill(color).frame(width: 11, height: 3)
        case .holiday:
            Capsule().fill(Color.secondary.opacity(0.5)).frame(width: 6, height: 1.5)
        case .future, .none:
            Color.clear.frame(width: 1, height: 1)
        }
    }

    private func stateColor(_ state: AttendanceState) -> Color {
        switch state {
        case .present: .green
        case .late: .orange
        case .excused: tint
        case .absent: .red
        case .holiday, .future, .none: .secondary
        }
    }

    private var legend: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 88), spacing: 6)], alignment: .leading, spacing: 8) {
            ForEach([AttendanceState.present, .late, .excused, .absent, .holiday], id: \.self) { state in
                HStack(spacing: 6) {
                    mark(state, color: stateColor(state))
                        .frame(width: 14, height: 10)
                    Text(state.title).font(.caption).foregroundStyle(.secondary)
                }
            }
        }
        .padding(.top, 4)
        .accessibilityHidden(true)
    }
}

/// The native sheet with one day's attendance details.
private struct AttendanceDaySheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.schoolTint) private var tint
    let cell: AttendanceCell
    let records: [Attendance]

    var body: some View {
        NavigationStack {
            SchoolPage {
                VStack(alignment: .leading, spacing: 12) {
                    Label(cell.state.title, systemImage: cell.state.symbol)
                        .font(.headline)
                        .foregroundStyle(color)
                    Text(SchoolCalendar.longLabel(cell.date))
                        .font(.title3.bold())
                        .accessibilityAddTraits(.isHeader)
                    Text(message)
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
                .schoolCard()
                if !records.isEmpty {
                    VStack(alignment: .leading, spacing: 0) {
                        ForEach(Array(records.enumerated()), id: \.element.id) { index, record in
                            if index > 0 { Divider() }
                            HStack(alignment: .top, spacing: 12) {
                                SymbolTile(symbol: record.kind == "late" ? "clock.fill" : "calendar.badge.exclamationmark",
                                           color: record.kind == "late" || record.excused ? .orange : .red, size: 40)
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(record.title).font(.headline)
                                    Text(record.period > 0 ? L("زنگ \(fa(record.period))", "Period \(fa(record.period))") : L("تمام روز", "All Day"))
                                        .font(.subheadline).foregroundStyle(.secondary)
                                    if let note = record.note, !note.isEmpty {
                                        Text(note).font(.subheadline)
                                    }
                                }
                                Spacer(minLength: 0)
                            }
                            .padding(.vertical, 8)
                        }
                    }
                    .schoolCard()
                }
            }
            .navigationTitle(L("جزئیات روز", "Day Details"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(L("بستن", "Done")) { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }

    private var color: Color {
        switch cell.state {
        case .present: .green
        case .late: .orange
        case .excused: tint
        case .absent: .red
        case .holiday, .future, .none: .secondary
        }
    }

    private var message: String {
        switch cell.state {
        case .present: L("در همهٔ زنگ‌های این روز حاضر بودید.", "You were present in every period that day.")
        case .late: L("در این روز تأخیر ثبت شده است.", "A late arrival was recorded that day.")
        case .excused: L("در این روز غیبت موجه ثبت شده است.", "An excused absence was recorded that day.")
        case .absent: L("در این روز غیبت ناموجه ثبت شده است.", "An unexcused absence was recorded that day.")
        case .holiday: L("این روز با توجه به برنامهٔ هفتگی کلاس، روز مدرسه نیست.", "This day is not a school day according to the class timetable.")
        case .future: L("این روز هنوز فرا نرسیده است.", "This day has not arrived yet.")
        case .none: L("این روز پیش از آغاز سال تحصیلی است.", "This day is before the start of the school year.")
        }
    }
}
