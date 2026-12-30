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
        .accessibilityValue(done ? "انجام شده" : "انجام نشده")
    }
}

struct HomeworkScreen: View {
    @Environment(SchoolStore.self) private var store
    @State private var filter = Filter.open
    @State private var search = ""
    let assignments: [Assignment]
    private enum Filter: String, CaseIterable { case open = "باز", done = "انجام‌شده", all = "همه" }

    var body: some View {
        let shown = assignments.filter { item in
            let done = store.completed.contains(item.id)
            let term = search.trimmingCharacters(in: .whitespacesAndNewlines)
            return (filter == .all || (filter == .done) == done) &&
                (term.isEmpty || item.title.localizedCaseInsensitiveContains(term) || Subject.forID(item.subjectId).name.localizedCaseInsensitiveContains(term))
        }
        SchoolPage {
            Picker("نمایش تکالیف", selection: $filter) {
                ForEach(Filter.allCases, id: \.self) { option in Text(option.rawValue).tag(option) }
            }.pickerStyle(.segmented)
            if shown.isEmpty {
                EmptyCard(title: search.isEmpty ? "تکلیفی در این بخش نیست" : "نتیجه‌ای پیدا نشد", icon: search.isEmpty ? "checklist" : "magnifyingglass")
            } else {
                LazyVStack(spacing: 8) {
                    ForEach(shown) { item in AssignmentRow(item: item) }
                }
            }
        }
        .navigationTitle("تکالیف")
        .searchable(text: $search, prompt: "جست‌وجوی تکلیف یا درس")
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
                if item.priority == "high" { Label("اولویت بالا", systemImage: "flag.fill").font(.footnote.bold()).foregroundStyle(.red) }
                Label(SchoolCalendar.label(item.dueAt, time: true), systemImage: "clock")
                    .font(.subheadline).foregroundStyle(.secondary)
                if !item.description.isEmpty { Text(item.description).padding(.top, 3) }
            }.schoolCard()
            let reminders = store.upcomingNotes(for: item.subjectId)
            if !reminders.isEmpty {
                SectionHeading(title: "یادآوری‌های شما")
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
                        .accessibilityLabel("یادداشت \(SchoolCalendar.label(note.date)): \(note.text)")
                        if note.id != reminders.last?.id { Divider() }
                    }
                }.schoolCard()
            }
            if let steps = item.steps, !steps.isEmpty {
                SectionHeading(title: "مراحل انجام")
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(steps.indices, id: \.self) { index in
                        let checked = store.steps[item.id]?.contains(index) == true
                        Button { store.toggleStep(index, assignment: item.id) } label: {
                            Label(steps[index], systemImage: checked ? "checkmark.circle.fill" : "circle")
                                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityValue(checked ? "انجام شده" : "انجام نشده")
                        if index < steps.count - 1 { Divider() }
                    }
                }.schoolCard(padding: 12)
            }
            Button { store.toggleAssignment(item.id) } label: {
                Label(done ? "بازگرداندن به تکالیف باز" : "انجام شد", systemImage: done ? "arrow.uturn.backward" : "checkmark.circle.fill")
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
                    Label("تنظیم یادآوری", systemImage: "bell").frame(maxWidth: .infinity, minHeight: 34)
                }.buttonStyle(.bordered).disabled(requestingReminder)
            }
            Text("وضعیت انجام و چک‌لیست فقط روی همین دستگاه ذخیره می‌شوند.")
                .font(.footnote).foregroundStyle(.secondary)
        }
        .navigationTitle("جزئیات تکلیف")
        .navigationBarTitleDisplayMode(.inline)
        .alert("یادآوری تکلیف", isPresented: $showReminder) {
            Button("باشه", role: .cancel) {}
        } message: { Text(reminderMessage) }
    }
}

struct BulletinScreen: View {
    @Environment(SchoolStore.self) private var store
    let bulletins: [Bulletin]

    var body: some View {
        SchoolPage {
            if bulletins.isEmpty {
                EmptyCard(title: "اطلاعیه‌ای ثبت نشده", icon: "megaphone")
            } else {
                ForEach(bulletins.filter { $0.pinned == true } + bulletins.filter { $0.pinned != true }) { item in
                    NavigationLink(value: SchoolRoute.bulletin(item.id)) {
                        HStack(alignment: .top, spacing: 12) {
                            SymbolTile(symbol: item.pinned == true ? "pin.fill" : "megaphone.fill", color: .orange, size: 43)
                            VStack(alignment: .leading, spacing: 6) {
                                Text(store.read.contains(item.id) ? item.tag : "\(item.tag) • خوانده‌نشده")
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
        .navigationTitle("اطلاعیه‌ها")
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
        .navigationTitle("اطلاعیه")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { store.markRead(item.id) }
    }
}
