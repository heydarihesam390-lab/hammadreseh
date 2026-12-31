import SwiftUI

/// Global search over homework, announcements, exams, the weekly timetable, local requests and notes.
struct SearchScreen: View {
    @Environment(SchoolStore.self) private var store
    let data: SchoolData
    @State private var query = ""
    @State private var lesson: LessonTarget?

    var body: some View {
        let needle = SearchText.key(query)
        let results = needle.isEmpty ? [] : SearchResult.all(data: data, requests: store.requests, notes: store.notes)
            .filter { $0.searchText.contains(needle) }
        SchoolPage {
            if needle.isEmpty {
                EmptyCard(title: L("جست‌وجو در هم‌مدرسه", "Search HamMadreseh"), icon: "magnifyingglass",
                          detail: L("نام درس، تکلیف، اطلاعیه، امتحان، یادداشت یا درخواست را بنویسید. نیم‌فاصله و اعراب مهم نیستند.",
                                    "Type a subject, homework, announcement, exam, note or request. Half-spaces and diacritics do not matter."))
                let hints = suggestions
                if !hints.isEmpty {
                    SectionHeading(title: L("پیشنهادها", "Suggestions"))
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 104), spacing: 8)], alignment: .leading, spacing: 8) {
                        ForEach(hints, id: \.self) { hint in
                            Button { query = hint } label: {
                                Text(hint)
                                    .font(.subheadline.weight(.semibold))
                                    .padding(.horizontal, 14).padding(.vertical, 9)
                                    .background(schoolSurface, in: Capsule())
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
            } else if results.isEmpty {
                EmptyCard(title: L("نتیجه‌ای پیدا نشد", "No Results Found"), icon: "magnifyingglass",
                          detail: L("برای «\(query)» چیزی پیدا نشد. املا یا کلمهٔ دیگری را امتحان کنید.",
                                    "Nothing found for “\(query).” Try a different spelling or word."))
            } else {
                ForEach(SearchResult.Kind.allCases, id: \.self) { kind in
                    let items = results.filter { $0.kind == kind }
                    if !items.isEmpty {
                        SectionHeading(title: kind.title)
                        VStack(spacing: 8) {
                            ForEach(items) { item in
                                if let route = item.route {
                                    NavigationLink(value: route) { SearchRowLabel(result: item) }
                                        .buttonStyle(.plain)
                                } else if let target = item.lessonTarget {
                                    Button { lesson = target } label: { SearchRowLabel(result: item) }
                                        .buttonStyle(.plain)
                                }
                            }
                        }
                    }
                }
                Text(L("\(fa(results.count)) نتیجه از جست‌وجوی «\(query)»",
                       "\(fa(results.count)) \(results.count == 1 ? "result" : "results") for “\(query)”"))
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }
        .navigationTitle(L("جست‌وجو", "Search"))
        .navigationBarTitleDisplayMode(.inline)
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always),
                    prompt: L("جست‌وجوی درس، تکلیف، اطلاعیه…", "Search subjects, homework, announcements…"))
        .scrollDismissesKeyboard(.immediately)
        .sheet(item: $lesson) { LessonSheet(target: $0) }
    }

    /// Short terms taken from the student's own data, never invented.
    private var suggestions: [String] {
        var out: [String] = []
        func add(_ value: String) {
            let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty, !out.contains(trimmed), out.count < 6 { out.append(trimmed) }
        }
        for item in data.assignments where !store.completed.contains(item.id) {
            add(Subject.forID(item.subjectId).name)
        }
        for exam in data.exams { add(exam.title) }
        for day in 0..<SchoolCalendar.schoolDays {
            for slot in ScheduleSlot.forDay(day, in: data.timetable) {
                add(Subject.forID(slot.lesson.subjectId).name)
            }
        }
        return out
    }
}

private struct SearchRowLabel: View {
    let result: SearchResult

    var body: some View {
        HStack(spacing: 12) {
            SymbolTile(symbol: result.symbol, color: result.color, size: 42)
            VStack(alignment: .leading, spacing: 4) {
                Text(result.kind.title).font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                Text(result.title).font(.headline).lineLimit(3)
                if !result.detail.isEmpty {
                    Text(result.detail).font(.subheadline).foregroundStyle(.secondary).lineLimit(2)
                }
            }
            Spacer(minLength: 0)
            Image(systemName: "chevron.forward").font(.caption).foregroundStyle(.tertiary)
        }
        .schoolCard(padding: 13)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(L("\(result.kind.title)، \(result.title)، \(result.detail)",
                              "\(result.kind.title), \(result.title), \(result.detail)"))
    }
}

/// One searchable row, built from the same data the screens show.
private struct SearchResult: Identifiable {
    enum Kind: String, CaseIterable {
        case assignment, bulletin, exam, lesson, request, note

        var title: String {
            switch self {
            case .assignment: L("تکلیف", "Homework")
            case .bulletin: L("اطلاعیه", "Announcement")
            case .exam: L("امتحان", "Exam")
            case .lesson: L("درس برنامه", "Timetable Lesson")
            case .request: L("درخواست", "Request")
            case .note: L("یادداشت", "Note")
            }
        }
    }

    let id: String
    let kind: Kind
    let title: String
    let detail: String
    let symbol: String
    let color: Color
    let route: SchoolRoute?
    let lessonTarget: LessonTarget?

    var searchText: String { SearchText.key("\(kind.title) \(title) \(detail)") }

    static func all(data: SchoolData, requests: [SchoolRequest], notes: [LessonNote]) -> [SearchResult] {
        var out: [SearchResult] = []
        for item in data.assignments {
            let subject = Subject.forID(item.subjectId)
            out.append(SearchResult(id: "hw-\(item.id)", kind: .assignment, title: item.title,
                                    detail: "\(subject.name) • \(SchoolCalendar.label(item.dueAt, time: true))",
                                    symbol: subject.symbol, color: subject.color,
                                    route: .assignment(item.id), lessonTarget: nil))
        }
        for item in data.bulletins {
            out.append(SearchResult(id: "bl-\(item.id)", kind: .bulletin, title: item.title,
                                    detail: "\(item.tag) • \(item.summary)",
                                    symbol: item.pinned == true ? "pin.fill" : "megaphone.fill", color: .orange,
                                    route: .bulletin(item.id), lessonTarget: nil))
        }
        for item in data.exams {
            let subject = item.subjectID.map(Subject.forID)
            out.append(SearchResult(id: "ex-\(item.id)", kind: .exam, title: item.title,
                                    detail: "\(item.kindTitle) • \(SchoolCalendar.label(item.date))",
                                    symbol: subject?.symbol ?? "pencil.and.outline",
                                    color: subject?.color ?? .indigo,
                                    route: .exams, lessonTarget: nil))
        }
        var seen = Set<String>()
        for day in 0..<SchoolCalendar.schoolDays {
            for slot in ScheduleSlot.forDay(day, in: data.timetable) {
                let pairing = "\(slot.lesson.subjectId)|\(slot.lesson.topic)"
                guard seen.insert(pairing).inserted else { continue }
                let subject = Subject.forID(slot.lesson.subjectId)
                let topic = slot.lesson.topic.isEmpty
                    ? L("روزهای \(SchoolCalendar.weekdays[day])", "\(SchoolCalendar.weekdays[day])s")
                    : slot.lesson.topic
                out.append(SearchResult(id: "ls-\(pairing)-\(day)", kind: .lesson, title: subject.name,
                                        detail: topic, symbol: subject.symbol, color: subject.color,
                                        route: nil,
                                        lessonTarget: LessonTarget(slot: slot, date: SchoolCalendar.weekDate(day))))
            }
        }
        for item in requests {
            out.append(SearchResult(id: "rq-\(item.id.uuidString)", kind: .request, title: item.subject,
                                    detail: item.detail.isEmpty
                                        ? "\(item.kind.title) • \(item.status.title)"
                                        : item.detail,
                                    symbol: item.kind.symbol, color: .teal,
                                    route: .requests, lessonTarget: nil))
        }
        for note in notes {
            let trimmed = note.text.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else { continue }
            let subject = Subject.forID(note.subjectId)
            let slot = ScheduleSlot.forDay(SchoolCalendar.schoolDay(note.date), in: data.timetable)
                .first { $0.lesson.subjectId == note.subjectId }
                ?? ScheduleSlot(period: 0, half: 0, start: 0, end: 0,
                                lesson: Lesson(subjectId: note.subjectId, topic: ""))
            out.append(SearchResult(id: "nt-\(note.id.uuidString)", kind: .note, title: trimmed,
                                    detail: "\(subject.name) • \(SchoolCalendar.label(note.date))",
                                    symbol: subject.symbol, color: subject.color,
                                    route: nil, lessonTarget: LessonTarget(slot: slot, date: note.date)))
        }
        return out
    }
}

/// Comparison key that ignores diacritics, the half-space (ZWNJ), tatweel, spaces and
/// Arabic/Persian letter variants, so «هم‌مدرسه»، «هم مدرسه» and «هَم‌مَدرَسه» all match.
private enum SearchText {
    static func key(_ text: String) -> String {
        var out = ""
        for scalar in text.lowercased().unicodeScalars {
            let v = scalar.value
            if (0x064B...0x065F).contains(v) || v == 0x0670 || (0x06D6...0x06ED).contains(v) { continue }
            if v == 0x200C || v == 0x200D || v == 0x0640 { continue }
            if CharacterSet.whitespacesAndNewlines.contains(scalar) { continue }
            switch v {
            case 0x064A, 0x0649, 0x0626: out += "ی"
            case 0x0643: out += "ک"
            case 0x0629, 0x06C0: out += "ه"
            case 0x0622, 0x0623, 0x0625, 0x0671: out += "ا"
            case 0x0624: out += "و"
            default: out.unicodeScalars.append(scalar)
            }
        }
        return out
    }
}
