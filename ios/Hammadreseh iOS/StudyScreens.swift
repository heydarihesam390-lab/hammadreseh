import SwiftUI

/// Home summary: today's minutes against the daily goal, and the next session of the day.
struct StudyCard: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint

    var body: some View {
        NavigationLink(value: SchoolRoute.study) {
            VStack(alignment: .leading, spacing: 12) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text("مطالعهٔ امروز").font(.subheadline).foregroundStyle(.secondary)
                        Text("\(fa(store.minutes(on: .now))) دقیقه").font(.title.bold())
                    }
                    Spacer(minLength: 6)
                    if let goal = store.goal {
                        Text("هدف: \(fa(goal)) دقیقه").font(.footnote).foregroundStyle(.secondary)
                    } else {
                        Text("هدفی تعیین نشده").font(.footnote).foregroundStyle(.secondary)
                    }
                }
                if let goal = store.goal, goal > 0 {
                    ProgressView(value: Double(min(store.minutes(on: .now), goal)), total: Double(goal))
                        .tint(tint)
                }
                Divider()
                HStack(spacing: 8) {
                    Image(systemName: "clock").font(.footnote).foregroundStyle(.secondary)
                        .accessibilityHidden(true)
                    Text(next)
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.forward").font(.caption).foregroundStyle(.tertiary)
                }
            }
            .schoolCard()
        }
        .buttonStyle(.plain)
    }

    private var next: String {
        guard let session = store.nextSession() else {
            return store.plan.isEmpty ? "برنامهٔ مطالعهتان را بچینید" : "برای امروز جلسهای نمانده"
        }
        let subject = Subject.forID(session.subjectID)
        return "بعدی: \(subject.name) • ساعت \(SchoolCalendar.time(session.start))"
    }
}

struct StudyScreen: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint
    @State private var day = SchoolCalendar.schoolDay(.now)
    @State private var editing: StudyPlanItem?
    @State private var showEditor = false
    @State private var showGoal = false

    var body: some View {
        SchoolPage {
            summary
            SectionHeading(title: "هفت روز گذشته")
            StudyChart(days: recentDays)
            dayPicker
            SectionHeading(title: "برنامهٔ \(SchoolCalendar.weekdays[day])", action: "جلسهٔ تازه") {
                editing = nil
                showEditor = true
            }
            sessions
            Text("برنامه هر هفته تکرار می‌شود؛ با تیک‌زدن یک جلسه، مدت آن در گزارش ثبت می‌شود. همهٔ این داده‌ها فقط روی همین دستگاه می‌مانند.")
                .font(.footnote).foregroundStyle(.secondary)
        }
        .navigationTitle("مطالعه")
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { showGoal = true } label: { Image(systemName: "target") }
                    .accessibilityLabel("هدف روزانه")
            }
            ToolbarItem(placement: .topBarTrailing) {
                Button { editing = nil; showEditor = true } label: { Image(systemName: "plus") }
                    .accessibilityLabel("جلسهٔ مطالعهٔ تازه")
            }
        }
        .sheet(isPresented: $showEditor, onDismiss: { editing = nil }) {
            StudyPlanSheet(item: editing, defaultDay: day)
        }
        .sheet(isPresented: $showGoal) { StudyGoalSheet(goal: store.goal) }
    }

    private var summary: some View {
        let minutes = store.minutes(on: .now)
        return VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 8) {
                Label("مطالعهٔ امروز", systemImage: "timer").font(.headline).foregroundStyle(tint)
                Spacer(minLength: 0)
                Button(store.goal == nil ? "تعیین هدف" : "ویرایش هدف") { showGoal = true }
                    .font(.subheadline.weight(.semibold))
                    .frame(minHeight: 44)
            }
            Text("\(fa(minutes)) دقیقه").font(.largeTitle.bold())
            if let goal = store.goal, goal > 0 {
                ProgressView(value: Double(min(minutes, goal)), total: Double(goal))
                    .tint(tint)
                Text(minutes >= goal ? "هدف امروز کامل شد." : "\(fa(goal - minutes)) دقیقه تا هدف روزانه")
                    .font(.footnote).foregroundStyle(.secondary)
            } else {
                Text("هنوز هدف روزانه‌ای تعیین نکرده‌اید؛ مقدارش به انتخاب خودتان است.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }
        .schoolCard(padding: 20)
    }

    private var recentDays: [StudyDay] {
        let today = SchoolCalendar.calendar.startOfDay(for: .now)
        return (0..<7).reversed().compactMap { offset in
            guard let date = SchoolCalendar.calendar.date(byAdding: .day, value: -offset, to: today) else { return nil }
            return StudyDay(date: date, minutes: store.minutes(on: date), isToday: offset == 0)
        }
    }

    private var dayPicker: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 7) {
                ForEach(0..<7, id: \.self) { index in
                    let date = SchoolCalendar.weekDate(index)
                    Button { day = index } label: {
                        VStack(spacing: 4) {
                            Text(SchoolCalendar.weekdaysShort[index]).font(.caption.bold())
                            Text(fa(SchoolCalendar.calendar.component(.day, from: date)))
                                .font(.title3.bold())
                            if !store.sessions(on: index).isEmpty {
                                Circle()
                                    .fill(day == index ? Color(uiColor: .systemBackground) : tint)
                                    .frame(width: 5, height: 5)
                            }
                        }
                        .frame(minWidth: 58, minHeight: 66)
                        .foregroundStyle(day == index ? Color(uiColor: .systemBackground) : .primary)
                        .background(day == index ? tint : schoolSurface, in: .rect(cornerRadius: 18))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(SchoolCalendar.weekdays[index])، \(fa(store.sessions(on: index).count)) جلسه")
                    .accessibilityAddTraits(day == index ? [.isSelected] : [])
                }
            }
        }
        .scrollIndicators(.hidden)
    }

    @ViewBuilder private var sessions: some View {
        let items = store.sessions(on: day)
        if items.isEmpty {
            EmptyCard(title: "برای این روز برنامه‌ای نچیده‌اید", icon: "calendar.badge.plus",
                      detail: "زمان و مدت هر جلسه را خودتان تعیین کنید؛ هر جلسه می‌تواند در چند روز هفته تکرار شود.")
        } else {
            VStack(spacing: 8) {
                ForEach(items) { item in row(item) }
            }
        }
    }

    private func row(_ item: StudyPlanItem) -> some View {
        let date = SchoolCalendar.calendar.startOfDay(for: SchoolCalendar.weekDate(day))
        let tickable = date <= SchoolCalendar.calendar.startOfDay(for: .now)
        let done = store.isDone(item, on: date)
        let subject = Subject.forID(item.subjectID)
        return HStack(spacing: 12) {
            if tickable {
                Button { store.togglePlan(item, on: date) } label: {
                    Image(systemName: done ? "checkmark.circle.fill" : "circle")
                        .font(.title3)
                        .foregroundStyle(done ? Color.green : Color.secondary)
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(done ? "برگرداندن به انجام‌نشده" : "انجام شد")
                .accessibilityHint("\(subject.name)، \(item.time)")
            } else {
                SymbolTile(symbol: subject.symbol, color: subject.color, size: 42)
            }
            Button {
                editing = item
                showEditor = true
            } label: {
                VStack(alignment: .leading, spacing: 4) {
                    Text(subject.name).font(.headline).strikethrough(done)
                    Text("\(item.time) • \(fa(item.minutes)) دقیقه")
                        .font(.caption).foregroundStyle(.secondary)
                    if item.days.count > 1 {
                        Text("\(fa(item.days.count)) روز در هفته").font(.caption).foregroundStyle(.secondary)
                    }
                }
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("ویرایش جلسهٔ \(subject.name)، \(item.time)")
            Spacer(minLength: 0)
            if tickable {
                Image(systemName: "chevron.forward").font(.caption).foregroundStyle(.tertiary)
            } else {
                Text("پیش رو").font(.caption).foregroundStyle(.secondary)
            }
        }
        .schoolCard(padding: 12)
    }
}

struct StudyDay: Identifiable {
    let date: Date
    let minutes: Int
    let isToday: Bool
    var id: Date { date }
}

private struct StudyChart: View {
    @Environment(\.schoolTint) private var tint
    let days: [StudyDay]

    var body: some View {
        let peak = max(days.map(\.minutes).max() ?? 0, 60)
        HStack(alignment: .bottom, spacing: 8) {
            ForEach(days) { day in
                VStack(spacing: 6) {
                    Text(day.minutes == 0 ? " " : fa(day.minutes))
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    Capsule()
                        .fill(day.isToday ? tint : Color(uiColor: .tertiarySystemFill))
                        .frame(height: max(6, CGFloat(day.minutes) / CGFloat(peak) * 104))
                    Text(SchoolCalendar.weekdaysShort[SchoolCalendar.schoolDay(day.date)])
                        .font(.caption2.weight(day.isToday ? .bold : .regular))
                        .foregroundStyle(day.isToday ? tint : Color.secondary)
                }
                .frame(maxWidth: .infinity)
            }
        }
        .frame(height: 150, alignment: .bottom)
        .frame(maxWidth: .infinity)
        .schoolCard()
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(summary)
    }

    private var summary: String {
        days.map { day in
            "\(SchoolCalendar.weekdays[SchoolCalendar.schoolDay(day.date)])\(day.isToday ? " (امروز)" : ""): \(fa(day.minutes)) دقیقه"
        }.joined(separator: "، ")
    }
}

struct StudyPlanSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(SchoolStore.self) private var store
    let item: StudyPlanItem?
    let defaultDay: Int

    @State private var subjectID: String
    @State private var days: Set<Int>
    @State private var startMinutes: Int
    @State private var minutes: Int
    @State private var confirmDelete = false

    init(item: StudyPlanItem?, defaultDay: Int) {
        self.item = item
        self.defaultDay = defaultDay
        _subjectID = State(initialValue: item?.subjectID ?? "math")
        _days = State(initialValue: Set(item?.days ?? [defaultDay]))
        _startMinutes = State(initialValue: item?.start ?? 17 * 60)
        _minutes = State(initialValue: item?.minutes ?? 45)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("درس") {
                    Picker("درس", selection: $subjectID) {
                        ForEach(Subject.ids, id: \.self) { id in
                            Text(Subject.forID(id).name).tag(id)
                        }
                    }
                }
                Section {
                    WeekdayPicker(selection: $days)
                } header: {
                    Text("روزهای هفته")
                } footer: {
                    if days.isEmpty {
                        Text("دست‌کم یک روز را انتخاب کنید.").foregroundStyle(.red)
                    } else {
                        Text("جلسه در هر روزی که انتخاب کنید تکرار می‌شود.")
                    }
                }
                Section {
                    DatePicker("ساعت شروع", selection: startTime, displayedComponents: .hourAndMinute)
                    Stepper("مدت: \(fa(minutes)) دقیقه", value: $minutes, in: 10...240, step: 5)
                } footer: {
                    Text("پایان جلسه: \(SchoolCalendar.time(startMinutes + minutes))")
                }
                if item != nil {
                    Section {
                        Button("حذف جلسه", role: .destructive) { confirmDelete = true }
                    }
                }
            }
            .navigationTitle(item == nil ? "جلسهٔ مطالعهٔ تازه" : "ویرایش جلسه")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("انصراف") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("ذخیره") { save() }.disabled(days.isEmpty)
                }
            }
            .confirmationDialog("این جلسه از برنامهٔ هفتگی حذف شود؟", isPresented: $confirmDelete, titleVisibility: .visible) {
                Button("حذف", role: .destructive) {
                    if let item { store.deletePlanItem(item.id) }
                    dismiss()
                }
                Button("انصراف", role: .cancel) {}
            } message: {
                Text("زمان‌هایی که تا امروز ثبت کرده‌اید در گزارش مطالعه می‌مانند.")
            }
        }
        .presentationDetents([.large])
    }

    private var startTime: Binding<Date> {
        Binding(
            get: {
                var calendar = Calendar(identifier: .gregorian)
                calendar.timeZone = SchoolCalendar.tehran
                var components = DateComponents()
                components.hour = startMinutes / 60
                components.minute = startMinutes % 60
                return calendar.date(from: components) ?? .now
            },
            set: { date in
                var calendar = Calendar(identifier: .gregorian)
                calendar.timeZone = SchoolCalendar.tehran
                let parts = calendar.dateComponents([.hour, .minute], from: date)
                startMinutes = (parts.hour ?? 17) * 60 + (parts.minute ?? 0)
            }
        )
    }

    private func save() {
        let value = StudyPlanItem(id: item?.id ?? UUID(), subjectID: subjectID,
                                  days: days.sorted(), start: startMinutes, minutes: minutes)
        store.savePlanItem(value)
        dismiss()
    }
}

private struct WeekdayPicker: View {
    @Environment(\.schoolTint) private var tint
    @Binding var selection: Set<Int>
    private let columns = Array(repeating: GridItem(.flexible(), spacing: 8), count: 4)

    var body: some View {
        LazyVGrid(columns: columns, spacing: 8) {
            ForEach(0..<7, id: \.self) { index in
                Button { toggle(index) } label: {
                    Text(SchoolCalendar.weekdays[index])
                        .font(.subheadline.weight(.semibold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                        .frame(maxWidth: .infinity, minHeight: 40)
                        .foregroundStyle(selection.contains(index) ? Color(uiColor: .systemBackground) : Color.primary)
                        .background(selection.contains(index) ? tint : schoolSurface, in: .rect(cornerRadius: 12))
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(selection.contains(index) ? [.isSelected] : [])
            }
        }
        .padding(.vertical, 4)
    }

    private func toggle(_ index: Int) {
        if selection.contains(index) { selection.remove(index) } else { selection.insert(index) }
    }
}

struct StudyGoalSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(SchoolStore.self) private var store
    @State private var minutes: Int

    init(goal: Int?) {
        _minutes = State(initialValue: goal ?? 90)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Stepper("هدف روزانه: \(fa(minutes)) دقیقه", value: $minutes, in: 15...360, step: 15)
                } footer: {
                    Text("این عدد فقط برای مقایسه با مطالعهٔ هر روز، در نمودار و کارت خانه، به کار می‌رود.")
                }
                if store.goal != nil {
                    Section {
                        Button("برداشتن هدف", role: .destructive) {
                            store.setGoal(nil)
                            dismiss()
                        }
                    }
                }
            }
            .navigationTitle("هدف مطالعهٔ روزانه")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("انصراف") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("ذخیره") {
                        store.setGoal(minutes)
                        dismiss()
                    }
                }
            }
            .onAppear { minutes = store.goal ?? minutes }
        }
        .presentationDetents([.medium])
    }
}
