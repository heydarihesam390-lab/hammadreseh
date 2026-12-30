import SwiftUI

struct HomeScreen: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint
    @State private var lesson: LessonTarget?
    let data: SchoolData
    let openSchedule: () -> Void
    let openHomework: () -> Void
    let openBulletins: () -> Void

    var body: some View {
        SchoolPage {
            TimelineView(.everyMinute) { context in
                let day = SchoolCalendar.schoolDay(context.date)
                let slots = ScheduleSlot.forDay(day, in: data.timetable)
                let minute = SchoolCalendar.minutes(context.date)
                VStack(alignment: .leading, spacing: 18) {
                    VStack(alignment: .leading, spacing: 6) {
                        if store.demo {
                            Label("حالت نمونه", systemImage: "sparkles")
                                .font(.caption.bold()).foregroundStyle(tint)
                                .padding(.horizontal, 10).padding(.vertical, 5)
                                .background(tint.opacity(0.12), in: Capsule())
                        }
                        Text(SchoolCalendar.label(context.date)).font(.subheadline).foregroundStyle(.secondary)
                        Text("روز بخیر، \(data.profile.fullName.split(separator: " ").first.map(String.init) ?? "دوست من")")
                            .font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                        Text(summary(context.date, slots: slots))
                            .font(.subheadline).foregroundStyle(.secondary)
                        if let code = data.profile.classCode {
                            Text("کلاس \(code)").font(.subheadline).foregroundStyle(.secondary)
                        }
                    }
                    ClassStatus(timetable: data.timetable, now: context.date) { slot, date in
                        lesson = LessonTarget(slot: slot, date: date)
                    }
                    SectionHeading(title: "امروز", action: "برنامهٔ هفته", perform: openSchedule)
                    if slots.isEmpty {
                        EmptyCard(title: day >= 5 ? "پایان هفته است" : "برنامه‌ای برای امروز ثبت نشده", icon: "calendar")
                    } else {
                        ScrollView(.horizontal) {
                            HStack(spacing: 8) {
                                ForEach(slots) { slot in
                                    Button { lesson = LessonTarget(slot: slot, date: context.date) } label: {
                                        VStack(alignment: .leading, spacing: 5) {
                                            Text(SchoolCalendar.time(slot.start)).font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                                            Text(Subject.forID(slot.lesson.subjectId).name).font(.subheadline.bold())
                                        }
                                        .padding(12).frame(minWidth: 92, alignment: .leading)
                                        .background(schoolSurface, in: .rect(cornerRadius: 17))
                                        .opacity(slot.end <= minute ? 0.75 : 1)
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }.scrollIndicators(.hidden)
                    }
                }
            }
            TimelineView(.everyMinute) { context in
                let upcomingExams = data.examsSoon(now: context.date)
                if !upcomingExams.isEmpty {
                    VStack(alignment: .leading, spacing: 12) {
                        SectionHeading(title: "امتحان‌های امروز و فردا")
                        UpcomingExamsCard(items: upcomingExams)
                    }
                }
            }
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 74), spacing: 10)], spacing: 14) {
                shortcut("کارنامه", "graduationcap.fill", .blue, .grades)
                shortcut("حضور و غیاب", "person.crop.circle.badge.checkmark", .green, .attendance)
                shortcut("مطالعه", "list.bullet.clipboard.fill", tint, .study)
                shortcut("اطلاعیه‌ها", "megaphone.fill", .orange, .bulletins)
                shortcut("درخواست‌ها", "tray.fill", .teal, .requests)
                shortcut("برنامهٔ امتحانی", "calendar.badge.clock", .indigo, .exams)
                shortcut("مشاور", "sparkles", .purple, .advisor)
            }.padding(.vertical, 7)
            SectionHeading(title: "امتیازها")
            PointsCard(data: data)
            SectionHeading(title: "مطالعه")
            TimelineView(.everyMinute) { _ in StudyCard() }
            SectionHeading(title: "حضور و غیاب")
            AttendanceCard(data: data)
            if let bulletin = data.bulletins.first {
                SectionHeading(title: "اطلاعیهٔ مدرسه", action: "همه", perform: openBulletins)
                LatestBulletinCard(item: bulletin)
            }
            SectionHeading(title: "تکالیف نزدیک", action: "همهٔ تکالیف", perform: openHomework)
            let upcoming = data.assignments.filter { !store.completed.contains($0.id) }.prefix(3)
            if upcoming.isEmpty {
                EmptyCard(title: "تکلیف بازی ندارید", icon: "checkmark.circle")
            } else {
                VStack(spacing: 8) {
                    ForEach(upcoming) { item in AssignmentRow(item: item) }
                }
            }
        }
        .refreshable { await store.refresh() }
        .navigationTitle("هم‌مدرسه")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                NavigationLink(value: SchoolRoute.search) {
                    Image(systemName: "magnifyingglass")
                }.accessibilityLabel("جست‌وجو")
            }
            ToolbarItem(placement: .topBarTrailing) {
                NavigationLink(value: SchoolRoute.bulletins) {
                    Image(systemName: store.read.isSuperset(of: data.bulletins.map(\.id)) ? "bell" : "bell.badge")
                }.accessibilityLabel("اطلاعیه‌ها")
            }
        }
        .sheet(item: $lesson) { LessonSheet(target: $0) }
    }

    /// «۳ کلاس امروز • ۱ تکلیف تا امشب» like the web home header.
    private func summary(_ now: Date, slots: [ScheduleSlot]) -> String {
        var text = slots.isEmpty ? "امروز کلاسی ندارید" : "\(fa(slots.count)) کلاس امروز"
        let due = data.dueSoon(store.completed, now: now).count
        if due > 0 { text += " • \(fa(due)) تکلیف تا امشب" }
        return text
    }

    private func shortcut(_ title: String, _ icon: String, _ color: Color, _ route: SchoolRoute) -> some View {
        NavigationLink(value: route) {
            VStack(spacing: 7) {
                Image(systemName: icon)
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(.white)
                    .frame(width: 54, height: 54)
                    .background(color, in: .rect(cornerRadius: 15))
                    .accessibilityHidden(true)
                Text(title).font(.caption.weight(.semibold)).multilineTextAlignment(.center)
            }.frame(maxWidth: .infinity)
        }.buttonStyle(.plain)
    }
}

struct ClassStatus: View {
    @Environment(\.schoolTint) private var tint
    let timetable: [[Period]]
    let now: Date
    let select: (ScheduleSlot, Date) -> Void

    var body: some View {
        let day = SchoolCalendar.schoolDay(now)
        let time = SchoolCalendar.minutes(now)
        let slots = ScheduleSlot.forDay(day, in: timetable)
        let current = slots.first { $0.start <= time && time < $0.end }
        let later = slots.first { time < $0.start }
        let comingDay = (1...7).map { (day + $0) % 7 }.first { !ScheduleSlot.forDay($0, in: timetable).isEmpty }
        let nextDay = comingDay.flatMap { ScheduleSlot.forDay($0, in: timetable).first }
        let isBreak = current == nil && later != nil && slots.contains { $0.end <= time }
        let label = current != nil ? "در حال برگزاری" : isBreak ? "زنگ تفریح • کلاس بعدی" : later != nil ? "زنگ بعدی" : slots.isEmpty ? "کلاسی برای امروز نیست" : "کلاس‌های امروز تمام شد"
        if let slot = current ?? later ?? nextDay {
            let subject = Subject.forID(slot.lesson.subjectId)
            let slotDate = current != nil || later != nil ? now : comingDay.map { ClassStatus.comingDate($0, after: day, now: now) } ?? now
            Button { select(slot, slotDate) } label: {
                VStack(alignment: .leading, spacing: 11) {
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 6) {
                            Label(label, systemImage: current != nil ? "clock.fill" : "clock")
                                .font(.subheadline.weight(.semibold)).foregroundStyle(tint)
                            Text(subject.name).font(.title.bold())
                            if !slot.lesson.topic.isEmpty {
                                Text(slot.lesson.topic).font(.subheadline).foregroundStyle(.secondary)
                            }
                        }
                        Spacer(minLength: 8)
                        SymbolTile(symbol: subject.symbol, color: subject.color, size: 57)
                    }
                    if current != nil {
                        ProgressView(value: Double(time - slot.start), total: Double(slot.end - slot.start))
                        Text("\(fa(slot.end - time)) دقیقه تا پایان").font(.footnote).foregroundStyle(.secondary)
                    } else {
                        let prefix = current == nil && later == nil ? comingDay.map { "\(SchoolCalendar.weekdays[$0]) • " } ?? "" : ""
                        Text(prefix + slot.time).font(.footnote.weight(.semibold))
                            .padding(.horizontal, 11).padding(.vertical, 7)
                            .background(schoolCanvas, in: Capsule())
                    }
                }.schoolCard(padding: 20)
            }.buttonStyle(.plain)
        } else {
            EmptyCard(title: "برنامهٔ کلاس هنوز ثبت نشده", icon: "calendar.badge.clock")
        }
    }

    /// The day `index` falls on next: later this week when it is still ahead, otherwise its date next week.
    private static func comingDate(_ index: Int, after day: Int, now: Date) -> Date {
        let base = SchoolCalendar.weekDate(index, from: now)
        guard index <= day, let next = SchoolCalendar.calendar.date(byAdding: .day, value: 7, to: base) else { return base }
        return next
    }
}

struct ScheduleScreen: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var day = ScheduleScreen.initialDay
    private static var initialDay: Int {
        let today = SchoolCalendar.schoolDay(.now)
        return today < 5 ? today : 0
    }
    @State private var fullWeek = false
    @State private var lesson: LessonTarget?
    let data: SchoolData

    var body: some View {
        SchoolPage {
            if let code = data.profile.classCode {
                Text("کلاس \(code) • زمان به وقت تهران").font(.subheadline).foregroundStyle(.secondary)
            }
            Picker("نمای برنامه", selection: $fullWeek) {
                Text("روزانه").tag(false)
                Text("هفتگی").tag(true)
            }.pickerStyle(.segmented)
            TimelineView(.everyMinute) { context in
                ClassStatus(timetable: data.timetable, now: context.date) { slot, date in
                    lesson = LessonTarget(slot: slot, date: date)
                }
            }
            if fullWeek {
                ForEach(0..<5) { index in
                    VStack(alignment: .leading, spacing: 8) {
                        SectionHeading(title: SchoolCalendar.weekdays[index])
                        lessonRows(index)
                    }
                }
            } else {
                ScrollView(.horizontal) {
                    HStack(spacing: 7) {
                        ForEach(0..<5) { index in
                            Button { day = index } label: {
                                VStack(spacing: 5) {
                                    Text(SchoolCalendar.weekdays[index]).font(.caption.bold())
                                    Text(fa(SchoolCalendar.calendar.component(.day, from: SchoolCalendar.weekDate(index))))
                                        .font(.title3.bold())
                                }
                                .frame(minWidth: typeSize.isAccessibilitySize ? 92 : 63, minHeight: 67)
                                .padding(.horizontal, 2)
                                .foregroundStyle(day == index ? Color(uiColor: .systemBackground) : .primary)
                                .background(day == index ? tint : schoolSurface, in: .rect(cornerRadius: 19))
                            }
                            .buttonStyle(.plain)
                            .accessibilityAddTraits(day == index ? [.isSelected] : [])
                        }
                    }
                }.scrollIndicators(.hidden)
                lessonRows(day)
            }
        }
        .navigationTitle("برنامهٔ هفتگی")
        .refreshable { await store.refresh() }
        .sheet(item: $lesson) { LessonSheet(target: $0) }
        .onReceive(NotificationCenter.default.publisher(for: .schoolShortcut)) { _ in openRequestedLesson() }
        .onAppear { openRequestedLesson() }
    }

    /// Opens the lesson the widget asked for, on its day, when the tab shows.
    private func openRequestedLesson() {
        guard let link = ShortcutRouter.shared.takeLesson(),
              link.day >= 0, link.day < SchoolCalendar.schoolDays,
              let slot = ScheduleSlot.forDay(link.day, in: data.timetable)
                  .first(where: { $0.lesson.subjectId == link.subjectId })
        else { return }
        day = link.day
        fullWeek = false
        let now = Date.now
        let today = SchoolCalendar.schoolDay(now)
        let base = SchoolCalendar.weekDate(link.day, from: now)
        let date: Date
        if link.day == today {
            date = now
        } else if link.day > today {
            date = base
        } else {
            date = SchoolCalendar.calendar.date(byAdding: .day, value: 7, to: base) ?? base
        }
        lesson = LessonTarget(slot: slot, date: date)
    }

    @ViewBuilder private func lessonRows(_ day: Int) -> some View {
        let slots = ScheduleSlot.forDay(day, in: data.timetable)
        let date = SchoolCalendar.weekDate(day)
        if slots.isEmpty {
            EmptyCard(title: "کلاسی ثبت نشده", icon: "calendar")
        } else {
            VStack(spacing: 8) {
                ForEach(slots) { slot in
                    Button { lesson = LessonTarget(slot: slot, date: date) } label: {
                        let subject = Subject.forID(slot.lesson.subjectId)
                        HStack(spacing: 12) {
                            SymbolTile(symbol: subject.symbol, color: subject.color, size: 42)
                            VStack(alignment: .leading, spacing: 4) {
                                Text(subject.name).font(.headline)
                                if !slot.lesson.topic.isEmpty {
                                    Text(slot.lesson.topic).font(.subheadline).foregroundStyle(.secondary)
                                }
                                Text(slot.time).font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                            }
                            Spacer(minLength: 0)
                            Image(systemName: "chevron.forward").font(.caption).foregroundStyle(.tertiary)
                        }.schoolCard(padding: 13)
                    }.buttonStyle(.plain)
                }
            }
        }
    }
}

/// The lesson a sheet shows: the slot and the day it belongs to.
struct LessonTarget: Identifiable {
    let slot: ScheduleSlot
    let date: Date
    var id: String { "\(slot.id)-\(SchoolCalendar.dayString(date))" }
}

struct LessonSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(SchoolStore.self) private var store
    let target: LessonTarget
    @State private var text = ""
    @State private var confirmDelete = false

    private var slot: ScheduleSlot { target.slot }
    private var subjectId: String { slot.lesson.subjectId }

    var body: some View {
        let subject = Subject.forID(subjectId)
        NavigationStack {
            SchoolPage {
                VStack(alignment: .leading, spacing: 12) {
                    SymbolTile(symbol: subject.symbol, color: subject.color, size: 55)
                    Text(subject.name).font(.title.bold())
                    if slot.period > 0 {
                        Label(slot.time, systemImage: "clock").font(.subheadline)
                        Text(slot.half == 0 ? "زنگ \(fa(slot.period))" : "زنگ \(fa(slot.period)) • نیم‌زنگ \(fa(slot.half))")
                            .font(.subheadline).foregroundStyle(.secondary)
                    }
                    if !slot.lesson.topic.isEmpty { Text(slot.lesson.topic).font(.body) }
                    if let teacher = slot.lesson.teacher, !teacher.isEmpty { Label(teacher, systemImage: "person") }
                    if let note = slot.lesson.note, !note.isEmpty { Label(note, systemImage: "note.text") }
                }.schoolCard()
                SectionHeading(title: "یادداشت شخصی")
                VStack(alignment: .leading, spacing: 10) {
                    Label(SchoolCalendar.label(target.date), systemImage: "calendar")
                        .font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    TextField("مثلاً: فردا تمرین صفحهٔ ۱۲ را ببرم", text: $text, axis: .vertical)
                        .lineLimit(3...8)
                    if !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                        Divider()
                        Button(role: .destructive) { confirmDelete = true } label: {
                            Label("حذف یادداشت", systemImage: "trash").font(.subheadline)
                        }
                    }
                }.schoolCard()
                Text("یادداشت خودکار روی همین دستگاه و جدا برای همین حساب ذخیره می‌شود.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .navigationTitle("جزئیات کلاس")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("بستن") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .onAppear { text = store.noteText(subjectId: subjectId, on: target.date) }
        .onChange(of: text) { _, value in
            store.saveNote(value, subjectId: subjectId, date: target.date)
        }
        .confirmationDialog("این یادداشت حذف شود؟", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("حذف", role: .destructive) {
                store.deleteNote(subjectId: subjectId, date: target.date)
                text = ""
            }
            Button("انصراف", role: .cancel) {}
        }
    }
}
