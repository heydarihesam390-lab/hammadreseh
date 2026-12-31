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
                            Label(L("حالت نمونه", "Demo Mode"), systemImage: "sparkles")
                                .font(.caption.bold()).foregroundStyle(tint)
                                .padding(.horizontal, 10).padding(.vertical, 5)
                                .background(tint.opacity(0.12), in: Capsule())
                        }
                        Text(SchoolCalendar.label(context.date)).font(.subheadline).foregroundStyle(.secondary)
                        let firstName = data.profile.fullName.split(separator: " ").first.map(String.init)
                        Text(L("روز بخیر، \(firstName ?? "دوست من")", "Hello, \(firstName ?? "friend")"))
                            .font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                        Text(summary(context.date, slots: slots))
                            .font(.subheadline).foregroundStyle(.secondary)
                        if let code = data.profile.classCode {
                            Text(L("کلاس \(code)", "Class \(code)")).font(.subheadline).foregroundStyle(.secondary)
                        }
                    }
                    ClassStatus(timetable: data.timetable, now: context.date) { slot, date in
                        lesson = LessonTarget(slot: slot, date: date)
                    }
                    SectionHeading(title: L("امروز", "Today"), action: L("برنامهٔ هفته", "Week Schedule"), perform: openSchedule)
                    if slots.isEmpty {
                        EmptyCard(title: day >= 5 ? L("پایان هفته است", "It’s the weekend") : L("برنامه‌ای برای امروز ثبت نشده", "No schedule for today"), icon: "calendar")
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
                        SectionHeading(title: L("امتحان‌های امروز و فردا", "Today’s and Tomorrow’s Exams"))
                        UpcomingExamsCard(items: upcomingExams)
                    }
                }
            }
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 74), spacing: 10)], spacing: 14) {
                shortcut(L("کارنامه", "Report Card"), "graduationcap.fill", .blue, .grades)
                shortcut(L("حضور و غیاب", "Attendance"), "person.crop.circle.badge.checkmark", .green, .attendance)
                shortcut(L("مطالعه", "Study"), "list.bullet.clipboard.fill", tint, .study)
                shortcut(L("اطلاعیه‌ها", "Announcements"), "megaphone.fill", .orange, .bulletins)
                shortcut(L("درخواست‌ها", "Requests"), "tray.fill", .teal, .requests)
                shortcut(L("برنامهٔ امتحانی", "Exam Schedule"), "calendar.badge.clock", .indigo, .exams)
                shortcut(L("مشاور", "Advisor"), "sparkles", .purple, .advisor)
            }.padding(.vertical, 7)
            SectionHeading(title: L("امتیازها", "Points"))
            PointsCard(data: data)
            SectionHeading(title: L("مطالعه", "Study"))
            TimelineView(.everyMinute) { _ in StudyCard() }
            SectionHeading(title: L("حضور و غیاب", "Attendance"))
            AttendanceCard(data: data)
            if let bulletin = data.bulletins.first {
                SectionHeading(title: L("اطلاعیهٔ مدرسه", "School Announcement"), action: L("همه", "All"), perform: openBulletins)
                LatestBulletinCard(item: bulletin)
            }
            SectionHeading(title: L("تکالیف نزدیک", "Upcoming Homework"), action: L("همهٔ تکالیف", "All Homework"), perform: openHomework)
            let upcoming = data.assignments.filter { !store.completed.contains($0.id) }.prefix(3)
            if upcoming.isEmpty {
                EmptyCard(title: L("تکلیف بازی ندارید", "You have no open homework"), icon: "checkmark.circle")
            } else {
                VStack(spacing: 8) {
                    ForEach(upcoming) { item in AssignmentRow(item: item) }
                }
            }
        }
        .refreshable { await store.refresh() }
        .navigationTitle(L("هم‌مدرسه", "HamMadreseh"))
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                NavigationLink(value: SchoolRoute.search) {
                    Image(systemName: "magnifyingglass")
                }.accessibilityLabel(L("جست‌وجو", "Search"))
            }
            ToolbarItem(placement: .topBarTrailing) {
                NavigationLink(value: SchoolRoute.bulletins) {
                    Image(systemName: store.read.isSuperset(of: data.bulletins.map(\.id)) ? "bell" : "bell.badge")
                }.accessibilityLabel(L("اطلاعیه‌ها", "Announcements"))
            }
        }
        .sheet(item: $lesson) { LessonSheet(target: $0) }
    }

    /// «۳ کلاس امروز • ۱ تکلیف تا امشب» like the web home header.
    private func summary(_ now: Date, slots: [ScheduleSlot]) -> String {
        var text = slots.isEmpty
            ? L("امروز کلاسی ندارید", "No classes today")
            : L("\(fa(slots.count)) کلاس امروز", "\(fa(slots.count)) \(slots.count == 1 ? "class" : "classes") today")
        let due = data.dueSoon(store.completed, now: now).count
        if due > 0 {
            text += L(" • \(fa(due)) تکلیف تا امشب", " • \(fa(due)) \(due == 1 ? "assignment" : "assignments") due tonight")
        }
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
        let label = current != nil ? L("در حال برگزاری", "In Progress")
            : isBreak ? L("زنگ تفریح • کلاس بعدی", "Break • Next Class")
            : later != nil ? L("زنگ بعدی", "Next Period")
            : slots.isEmpty ? L("کلاسی برای امروز نیست", "No Classes Today")
            : L("کلاس‌های امروز تمام شد", "Today’s Classes Are Over")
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
                        Text(L("\(fa(slot.end - time)) دقیقه تا پایان", "\(fa(slot.end - time)) min left")).font(.footnote).foregroundStyle(.secondary)
                    } else {
                        let prefix = current == nil && later == nil ? comingDay.map { "\(SchoolCalendar.weekdays[$0]) • " } ?? "" : ""
                        Text(prefix + slot.time).font(.footnote.weight(.semibold))
                            .padding(.horizontal, 11).padding(.vertical, 7)
                            .background(schoolCanvas, in: Capsule())
                    }
                }.schoolCard(padding: 20)
            }.buttonStyle(.plain)
        } else {
            EmptyCard(title: L("برنامهٔ کلاس هنوز ثبت نشده", "No Timetable Yet"), icon: "calendar.badge.clock")
        }
    }

    /// The day `index` falls on next: later this week when it is still ahead, otherwise its date next week.
    private static func comingDate(_ index: Int, after day: Int, now: Date) -> Date {
        let base = SchoolCalendar.weekDate(index, from: now)
        guard index <= day, let next = SchoolCalendar.calendar.date(byAdding: .day, value: 7, to: base) else { return base }
        return next
    }
}

private enum ScheduleViewMode: Hashable { case day, list, table }

struct ScheduleScreen: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var day = ScheduleScreen.initialDay
    private static var initialDay: Int {
        let today = SchoolCalendar.schoolDay(.now)
        return today < 5 ? today : 0
    }
    @State private var mode: ScheduleViewMode = .day
    @State private var lesson: LessonTarget?
    let data: SchoolData

    var body: some View {
        SchoolPage {
            if let code = data.profile.classCode {
                Text(L("کلاس \(code) • زمان به وقت تهران", "Class \(code) • Tehran Time")).font(.subheadline).foregroundStyle(.secondary)
            }
            Picker(L("نمای برنامه", "Schedule View"), selection: $mode) {
                Text(L("روزانه", "Day")).tag(ScheduleViewMode.day)
                Text(L("هفتگی", "Week")).tag(ScheduleViewMode.list)
                Text(L("جدول", "Table")).tag(ScheduleViewMode.table)
            }.pickerStyle(.segmented)
            TimelineView(.everyMinute) { context in
                ClassStatus(timetable: data.timetable, now: context.date) { slot, date in
                    lesson = LessonTarget(slot: slot, date: date)
                }
            }
            switch mode {
            case .list:
                ForEach(0..<5) { index in
                    VStack(alignment: .leading, spacing: 8) {
                        SectionHeading(title: SchoolCalendar.weekdays[index])
                        lessonRows(index)
                    }
                }
            case .table:
                WeekTable(timetable: data.timetable) { slot, date in
                    lesson = LessonTarget(slot: slot, date: date)
                }
            case .day:
                ScrollView(.horizontal) {
                    HStack(spacing: 7) {
                        ForEach(0..<5) { index in
                            Button { day = index } label: {
                                VStack(spacing: 5) {
                                    Text(SchoolCalendar.weekdays[index]).font(.caption.bold())
                                    Text(fa(SchoolCalendar.displayCalendar.component(.day, from: SchoolCalendar.weekDate(index))))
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
        .navigationTitle(L("برنامهٔ هفتگی", "Weekly Schedule"))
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
        mode = .day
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
            EmptyCard(title: L("کلاسی ثبت نشده", "No Classes Recorded"), icon: "calendar")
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

/// The week as a Saturday–Wednesday table: periods down the side with their start time, one
/// column per school day. Every filled cell opens the same lesson sheet as the list.
private struct WeekTable: View {
    @Environment(\.schoolTint) private var tint
    @ScaledMetric(relativeTo: .caption2) private var timeWidth: CGFloat = 36
    @ScaledMetric(relativeTo: .caption2) private var minCellHeight: CGFloat = 42
    let timetable: [[Period]]
    let select: (ScheduleSlot, Date) -> Void

    private let gap: CGFloat = 4
    private var days: [Int] { Array(0..<SchoolCalendar.schoolDays) }
    private var slotsByDay: [[ScheduleSlot]] { days.map { ScheduleSlot.forDay($0, in: timetable) } }
    private var periods: [Int] {
        let last = slotsByDay.flatMap { $0 }.map(\.period).max() ?? 0
        return Array(1...max(1, last))
    }

    var body: some View {
        if slotsByDay.contains(where: { !$0.isEmpty }) {
            VStack(alignment: .leading, spacing: 10) {
                TimelineView(.everyMinute) { context in
                    grid(now: context.date)
                }
                Text(L("ساعت هر زنگ در هر روز کمی فرق دارد؛ برای دیدن ساعت و جزئیات کلاس روی خانهٔ آن بزنید.",
                       "Each period’s time differs slightly by day; tap a cell to see the class time and details."))
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .schoolCard(padding: 10)
            .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        } else {
            EmptyCard(title: L("کلاسی ثبت نشده", "No Classes Recorded"), icon: "calendar")
        }
    }

    private func grid(now: Date) -> some View {
        let minute = SchoolCalendar.minutes(now)
        let today = SchoolCalendar.schoolDay(now)
        let todayIndex = today < SchoolCalendar.schoolDays ? today : -1
        return VStack(spacing: gap) {
            HStack(alignment: .bottom, spacing: gap) {
                Image(systemName: "clock")
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(.secondary)
                    .frame(width: timeWidth)
                    .accessibilityHidden(true)
                ForEach(days, id: \.self) { day in
                    dayHeader(day, today: todayIndex, now: now)
                }
            }
            ForEach(periods, id: \.self) { period in
                HStack(alignment: .top, spacing: gap) {
                    timeCell(period)
                    ForEach(days, id: \.self) { day in
                        cell(day: day, period: period, today: todayIndex, minute: minute, now: now)
                    }
                }
            }
        }
        .accessibilityElement(children: .contain)
    }

    /// Day column header: the weekday name, and today / holiday / this week's date beneath it.
    private func dayHeader(_ day: Int, today: Int, now: Date) -> some View {
        let isToday = day == today
        let holiday = slotsByDay[day].isEmpty
        let date = SchoolCalendar.weekDate(day, from: now)
        let tag = holiday ? L("تعطیل", "Off")
            : isToday ? L("امروز", "Today")
            : fa(SchoolCalendar.displayCalendar.component(.day, from: date))
        return VStack(spacing: 3) {
            Text(SchoolCalendar.weekdays[day])
                .font(.caption2.weight(.bold))
            Text(tag)
                .font(.caption2.weight(isToday ? .bold : .regular))
                .monospacedDigit()
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .foregroundStyle(isToday ? Color(uiColor: .systemBackground) : (holiday ? Color.secondary : Color.primary))
        .frame(maxWidth: .infinity)
        .padding(.vertical, 6)
        .padding(.horizontal, 2)
        .background(isToday ? tint : schoolCanvas, in: .rect(cornerRadius: 10))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(SchoolCalendar.weekdays[day]
                            + (isToday ? L("، امروز", ", today") : "")
                            + (holiday ? L("، تعطیل", ", holiday") : ""))
        .accessibilityAddTraits(isToday ? [.isSelected] : [])
    }

    /// The period label and the time that period starts, beside every row.
    private func timeCell(_ period: Int) -> some View {
        let start = slotsByDay.flatMap { $0 }.filter { $0.period == period }.map(\.start).min()
        return VStack(spacing: 2) {
            if let start {
                Text(SchoolCalendar.time(start))
                    .font(.caption2.weight(.bold))
                    .monospacedDigit()
            }
            Text(L("زنگ \(fa(period))", "Period \(fa(period))"))
                .font(.caption2)
                .foregroundStyle(.secondary)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .padding(.top, 7)
        .frame(width: timeWidth)
        .frame(maxHeight: .infinity, alignment: .top)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(start.map {
            L("زنگ \(fa(period))، ساعت شروع \(SchoolCalendar.time($0))",
              "Period \(fa(period)), starts at \(SchoolCalendar.time($0))")
        } ?? L("زنگ \(fa(period))", "Period \(fa(period))"))
    }

    @ViewBuilder
    private func cell(day: Int, period: Int, today: Int, minute: Int, now: Date) -> some View {
        let slots = slotsByDay[day].filter { $0.period == period }
        let isToday = day == today
        if slots.isEmpty {
            emptyCell(day: day, period: period, isToday: isToday)
        } else {
            let date = SchoolCalendar.weekDate(day, from: now)
            VStack(spacing: gap) {
                ForEach(slots) { slot in
                    lessonButton(slot, day: day, date: date, isToday: isToday, minute: minute)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        }
    }

    private func emptyCell(day: Int, period: Int, isToday: Bool) -> some View {
        Text("—")
            .font(.caption2)
            .foregroundStyle(.tertiary)
            .frame(maxWidth: .infinity, minHeight: minCellHeight, maxHeight: .infinity)
            .background(isToday ? tint.opacity(0.06) : Color.clear, in: .rect(cornerRadius: 10))
            .overlay {
                RoundedRectangle(cornerRadius: 10)
                    .strokeBorder(isToday ? tint.opacity(0.4) : Color.secondary.opacity(0.25),
                                  style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
            }
            .accessibilityLabel(L("\(SchoolCalendar.weekdays[day])، زنگ \(fa(period)): کلاس ندارد",
                                  "\(SchoolCalendar.weekdays[day]), period \(fa(period)): no class"))
    }

    private func lessonButton(_ slot: ScheduleSlot, day: Int, date: Date, isToday: Bool, minute: Int) -> some View {
        let subject = Subject.forID(slot.lesson.subjectId)
        let live = isToday && slot.start <= minute && minute < slot.end
        let past = isToday && minute >= slot.end
        let border: Color = live ? tint : (isToday ? tint.opacity(0.55) : Color.clear)
        return Button { select(slot, date) } label: {
            VStack(spacing: 2) {
                Text(subject.name)
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(subject.color)
                if let teacher = slot.lesson.teacher, !teacher.isEmpty {
                    Text(teacher)
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
                if live {
                    Text(L("اکنون", "Now"))
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 5)
                        .padding(.vertical, 1)
                        .background(tint, in: Capsule())
                }
            }
            .multilineTextAlignment(.center)
            .lineLimit(3)
            .minimumScaleFactor(0.6)
            .padding(.vertical, 6)
            .padding(.horizontal, 3)
            .frame(maxWidth: .infinity, minHeight: minCellHeight, maxHeight: .infinity, alignment: .top)
            .background(subject.color.opacity(live ? 0.3 : 0.14), in: .rect(cornerRadius: 10))
            .overlay {
                RoundedRectangle(cornerRadius: 10).strokeBorder(border, lineWidth: live ? 2 : 1.2)
            }
            .contentShape(.rect(cornerRadius: 10))
        }
        .buttonStyle(.plain)
        .opacity(past ? 0.65 : 1)
        .accessibilityLabel(lessonLabel(slot, subject: subject, day: day, live: live))
    }

    private func lessonLabel(_ slot: ScheduleSlot, subject: Subject, day: Int, live: Bool) -> String {
        var parts = [SchoolCalendar.weekdays[day], L("زنگ \(fa(slot.period))", "Period \(fa(slot.period))")]
        if slot.half > 0 { parts.append(L("نیم‌زنگ \(fa(slot.half))", "Part \(fa(slot.half))")) }
        parts.append(subject.name)
        if let teacher = slot.lesson.teacher, !teacher.isEmpty { parts.append(teacher) }
        parts.append(slot.time)
        if live { parts.append(L("در حال برگزاری", "In Progress")) }
        return parts.joined(separator: L("، ", ", "))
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
                        Text(slot.half == 0
                             ? L("زنگ \(fa(slot.period))", "Period \(fa(slot.period))")
                             : L("زنگ \(fa(slot.period)) • نیم‌زنگ \(fa(slot.half))", "Period \(fa(slot.period)) • Part \(fa(slot.half))"))
                            .font(.subheadline).foregroundStyle(.secondary)
                    }
                    if !slot.lesson.topic.isEmpty { Text(slot.lesson.topic).font(.body) }
                    if let teacher = slot.lesson.teacher, !teacher.isEmpty { Label(teacher, systemImage: "person") }
                    if let note = slot.lesson.note, !note.isEmpty { Label(note, systemImage: "note.text") }
                }.schoolCard()
                SectionHeading(title: L("یادداشت شخصی", "Personal Note"))
                VStack(alignment: .leading, spacing: 10) {
                    Label(SchoolCalendar.label(target.date), systemImage: "calendar")
                        .font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    TextField(L("مثلاً: فردا تمرین صفحهٔ ۱۲ را ببرم", "e.g. Bring the page 12 exercise tomorrow"), text: $text, axis: .vertical)
                        .lineLimit(3...8)
                    if !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                        Divider()
                        Button(role: .destructive) { confirmDelete = true } label: {
                            Label(L("حذف یادداشت", "Delete Note"), systemImage: "trash").font(.subheadline)
                        }
                    }
                }.schoolCard()
                Text(L("یادداشت خودکار روی همین دستگاه و جدا برای همین حساب ذخیره می‌شود.",
                       "The note is saved automatically on this device, separately for this account."))
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .navigationTitle(L("جزئیات کلاس", "Class Details"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(L("بستن", "Done")) { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .onAppear { text = store.noteText(subjectId: subjectId, on: target.date) }
        .onChange(of: text) { _, value in
            store.saveNote(value, subjectId: subjectId, date: target.date)
        }
        .confirmationDialog(L("این یادداشت حذف شود؟", "Delete this note?"), isPresented: $confirmDelete, titleVisibility: .visible) {
            Button(L("حذف", "Delete"), role: .destructive) {
                store.deleteNote(subjectId: subjectId, date: target.date)
                text = ""
            }
            Button(L("انصراف", "Cancel"), role: .cancel) {}
        }
    }
}
