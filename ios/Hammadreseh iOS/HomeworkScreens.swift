import SwiftUI

struct AssignmentRow: View {
    @Environment(SchoolStore.self) private var store
    let item: Assignment
    var body: some View {
        let subject = Subject.forID(item.subjectId)
        let done = store.completed.contains(item.id)
        NavigationLink(value: SchoolRoute.assignment(item.id)) {
            HStack(spacing: 12) {
                SymbolTile(symbol: done ? "checkmark" : subject.symbol, color: done ? .green : subject.color, size: 43)
                VStack(alignment: .leading, spacing: 4) {
                    Text(subject.name).font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    Text(item.title).font(.headline).strikethrough(done)
                    Text(SchoolCalendar.label(item.dueAt, time: true))
                        .font(.caption).foregroundStyle(item.dueAt < .now && !done ? Color.red : Color.secondary)
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.forward").font(.caption).foregroundStyle(.tertiary)
            }.schoolCard(padding: 13)
        }.buttonStyle(.plain)
        .accessibilityValue(done ? L("انجام شده", "Done") : L("انجام نشده", "Not done"))
    }
}

struct HomeworkScreen: View {
    @Environment(SchoolStore.self) private var store
    @State private var filter = Filter.open
    @State private var search = ""
    let assignments: [Assignment]
    private enum Filter: String, CaseIterable {
        case open, done, all

        var title: String {
            switch self {
            case .open: L("باز", "Open")
            case .done: L("انجام‌شده", "Done")
            case .all: L("همه", "All")
            }
        }
    }

    var body: some View {
        let shown = assignments.filter { item in
            let done = store.completed.contains(item.id)
            let term = search.trimmingCharacters(in: .whitespacesAndNewlines)
            return (filter == .all || (filter == .done) == done) &&
                (term.isEmpty || item.title.localizedCaseInsensitiveContains(term) || Subject.forID(item.subjectId).name.localizedCaseInsensitiveContains(term))
        }
        SchoolPage {
            Picker(L("نمایش تکالیف", "Show Homework"), selection: $filter) {
                ForEach(Filter.allCases, id: \.self) { option in Text(option.title).tag(option) }
            }.pickerStyle(.segmented)
            if shown.isEmpty {
                EmptyCard(title: search.isEmpty
                          ? L("تکلیفی در این بخش نیست", "No homework in this section")
                          : L("نتیجه‌ای پیدا نشد", "No Results Found"),
                          icon: search.isEmpty ? "checklist" : "magnifyingglass")
            } else {
                LazyVStack(spacing: 8) {
                    ForEach(shown) { item in AssignmentRow(item: item) }
                }
            }
        }
        .navigationTitle(L("تکالیف", "Homework"))
        .searchable(text: $search, prompt: L("جست‌وجوی تکلیف یا درس", "Search homework or subject"))
        .refreshable { await store.refresh() }
    }
}

struct AssignmentScreen: View {
    @Environment(SchoolStore.self) private var store
    @State private var showReminder = false
    @State private var reminderMessage = ""
    @State private var requestingReminder = false
    let item: Assignment

    var body: some View {
        let subject = Subject.forID(item.subjectId)
        let done = store.completed.contains(item.id)
        SchoolPage {
            VStack(alignment: .leading, spacing: 11) {
                SymbolTile(symbol: subject.symbol, color: subject.color)
                Text(subject.name).font(.subheadline).foregroundStyle(.secondary)
                Text(item.title).font(.title.bold())
                if item.priority == "high" { Label(L("اولویت بالا", "High Priority"), systemImage: "flag.fill").font(.footnote.bold()).foregroundStyle(.red) }
                Label(SchoolCalendar.label(item.dueAt, time: true), systemImage: "clock")
                    .font(.subheadline).foregroundStyle(.secondary)
                if !item.description.isEmpty { Text(item.description).padding(.top, 3) }
            }.schoolCard()
            let reminders = store.upcomingNotes(for: item.subjectId)
            if !reminders.isEmpty {
                SectionHeading(title: L("یادآوری‌های شما", "Your Reminders"))
                VStack(alignment: .leading, spacing: 10) {
                    ForEach(reminders) { note in
                        VStack(alignment: .leading, spacing: 4) {
                            Label(SchoolCalendar.label(note.date), systemImage: "calendar")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(.secondary)
                            Text(note.text)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        .accessibilityElement(children: .combine)
                        .accessibilityLabel(L("یادداشت \(SchoolCalendar.label(note.date)): \(note.text)",
                                              "Note \(SchoolCalendar.label(note.date)): \(note.text)"))
                        if note.id != reminders.last?.id { Divider() }
                    }
                }.schoolCard()
            }
            if let steps = item.steps, !steps.isEmpty {
                SectionHeading(title: L("مراحل انجام", "Steps"))
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(steps.indices, id: \.self) { index in
                        let checked = store.steps[item.id]?.contains(index) == true
                        Button { store.toggleStep(index, assignment: item.id) } label: {
                            Label(steps[index], systemImage: checked ? "checkmark.circle.fill" : "circle")
                                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityValue(checked ? L("انجام شده", "Done") : L("انجام نشده", "Not done"))
                        if index < steps.count - 1 { Divider() }
                    }
                }.schoolCard(padding: 12)
            }
            Button { store.toggleAssignment(item.id) } label: {
                Label(done ? L("بازگرداندن به تکالیف باز", "Move Back to Open Homework") : L("انجام شد", "Mark as Done"),
                      systemImage: done ? "arrow.uturn.backward" : "checkmark.circle.fill")
                    .frame(maxWidth: .infinity, minHeight: 34)
            }
            .buttonStyle(.borderedProminent)
            .sensoryFeedback(.success, trigger: done) { _, value in value }
            if !done && !store.demo {
                Button {
                    requestingReminder = true
                    Task {
                        reminderMessage = await store.scheduleReminder(item)
                        requestingReminder = false
                        showReminder = true
                    }
                } label: {
                    Label(L("تنظیم یادآوری", "Set Reminder"), systemImage: "bell").frame(maxWidth: .infinity, minHeight: 34)
                }.buttonStyle(.bordered).disabled(requestingReminder)
            }
            Text(L("وضعیت انجام و چک‌لیست فقط روی همین دستگاه ذخیره می‌شوند.",
                   "Completion and checklist state are saved only on this device."))
                .font(.footnote).foregroundStyle(.secondary)
        }
        .navigationTitle(L("جزئیات تکلیف", "Homework Details"))
        .navigationBarTitleDisplayMode(.inline)
        .alert(L("یادآوری تکلیف", "Homework Reminder"), isPresented: $showReminder) {
            Button(L("باشه", "OK"), role: .cancel) {}
        } message: { Text(reminderMessage) }
    }
}

struct BulletinScreen: View {
    @Environment(SchoolStore.self) private var store
    let bulletins: [Bulletin]

    var body: some View {
        SchoolPage {
            if bulletins.isEmpty {
                EmptyCard(title: L("اطلاعیه‌ای ثبت نشده", "No Announcements Yet"), icon: "megaphone")
            } else {
                ForEach(bulletins.filter { $0.pinned == true } + bulletins.filter { $0.pinned != true }) { item in
                    NavigationLink(value: SchoolRoute.bulletin(item.id)) {
                        HStack(alignment: .top, spacing: 12) {
                            SymbolTile(symbol: item.pinned == true ? "pin.fill" : "megaphone.fill", color: .orange, size: 43)
                            VStack(alignment: .leading, spacing: 6) {
                                Text(store.read.contains(item.id) ? item.tag : L("\(item.tag) • خوانده‌نشده", "\(item.tag) • Unread"))
                                    .font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                                Text(item.title).font(.headline)
                                Text(item.summary).font(.subheadline).foregroundStyle(.secondary)
                            }
                            Spacer(minLength: 0)
                        }.schoolCard()
                    }.buttonStyle(.plain)
                }
            }
        }
        .navigationTitle(L("اطلاعیه‌ها", "Announcements"))
        .refreshable { await store.refresh() }
    }
}

struct BulletinDetail: View {
    @Environment(SchoolStore.self) private var store
    let item: Bulletin
    var body: some View {
        SchoolPage {
            VStack(alignment: .leading, spacing: 12) {
                SymbolTile(symbol: "megaphone.fill", color: .orange)
                Text(item.tag).font(.caption.bold()).foregroundStyle(.secondary)
                Text(item.title).font(.title.bold())
                Text(item.author).font(.subheadline).foregroundStyle(.secondary)
                if !item.summary.isEmpty { Text(item.summary).font(.headline) }
                ForEach(item.body.indices, id: \.self) { index in Text(item.body[index]) }
            }.schoolCard()
        }
        .navigationTitle(L("اطلاعیه", "Announcement"))
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { store.markRead(item.id) }
    }
}
