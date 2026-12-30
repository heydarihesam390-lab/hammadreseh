import SwiftUI

/// A message in the conversation with «مشاور هم‌مدرسه», kept on the device for one account.
struct AdvisorMessage: Codable, Identifiable, Hashable {
    enum Role: String, Codable { case student, advisor }

    var id = UUID()
    var role: Role
    var text: String
    var date = Date.now
    /// A clear message shown in place of an answer when the advisor could not reply.
    var isError = false
}

/// The anonymous summary sent with each question: today's and tomorrow's lessons, open homework,
/// grade averages and points. No name, class code or other identifier is included.
enum AdvisorSummary {
    static func build(from data: SchoolData, completed: Set<String>, now: Date = .now) -> String {
        var lines: [String] = []

        let today = SchoolCalendar.schoolDay(now)
        lines.append("برنامهٔ امروز (\(SchoolCalendar.weekdays[today])): \(lessons(on: today, in: data.timetable))")
        let tomorrowDate = SchoolCalendar.calendar.date(byAdding: .day, value: 1, to: now) ?? now
        let tomorrow = SchoolCalendar.schoolDay(tomorrowDate)
        lines.append("برنامهٔ فردا (\(SchoolCalendar.weekdays[tomorrow])): \(lessons(on: tomorrow, in: data.timetable))")

        let open = data.assignments.filter { !completed.contains($0.id) }.sorted { $0.dueAt < $1.dueAt }
        lines.append("تکالیف: \(fa(open.count)) مورد باز از \(fa(data.assignments.count)) تکلیف")
        for item in open.prefix(10) {
            lines.append("- \(Subject.forID(item.subjectId).name): \(item.title) (مهلت: \(dueLabel(item.dueAt, now: now)))")
        }

        let report = data.gradesReport
        if let overall = report.overall {
            lines.append("میانگین کل نمره‌ها: \(faDecimal(overall)) از ۲۰")
            lines.append("نمره‌های ثبت‌شده:")
            for subject in report.subjects {
                lines.append("- \(subject.subject.name): میانگین \(faDecimal(subject.average)) از ۲۰ (\(fa(subject.count)) نمره)")
            }
        } else {
            lines.append("نمره‌ها: هنوز نمره‌ای ثبت نشده است.")
        }

        lines.append("امتیازها: مجموع \(faSigned(data.pointsTotal))")
        for point in data.points.prefix(6) {
            lines.append("- \(point.reason) (\(faSigned(point.delta)))")
        }
        if let rank = data.myRank {
            lines.append("رتبه در کلاس: \(fa(rank.rank)) از \(fa(data.ranking.count))")
        }
        return String(lines.joined(separator: "\n").prefix(3900))
    }

    private static func lessons(on day: Int, in timetable: [[Period]]) -> String {
        let slots = ScheduleSlot.forDay(day, in: timetable)
        guard !slots.isEmpty else { return "کلاسی نیست" }
        return slots.map {
            "\(Subject.forID($0.lesson.subjectId).name) \(SchoolCalendar.time($0.start)) تا \(SchoolCalendar.time($0.end))"
        }.joined(separator: "، ")
    }

    private static func dueLabel(_ date: Date, now: Date) -> String {
        let calendar = SchoolCalendar.calendar
        let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: now),
                                          to: calendar.startOfDay(for: date)).day ?? 0
        switch days {
        case 0: return "امروز"
        case 1: return "فردا"
        case 2: return "پس‌فردا"
        case -1: return "دیروز"
        default: return SchoolCalendar.label(date)
        }
    }
}

/// «مشاور هم‌مدرسه»: a chat with the school's AI advisor about this account's own lessons, homework,
/// grades and points. The conversation is kept on the device and separately for each account.
struct AdvisorScreen: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint
    @State private var draft = ""
    @State private var confirmClear = false
    @FocusState private var writing: Bool

    private static let suggestions = [
        "برنامهٔ فردا را بگو",
        "برای امتحان چطور بخوانم؟",
        "نمره‌هایم را بررسی کن"
    ]

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 12) {
                    if store.advisor.isEmpty {
                        emptyState
                    }
                    ForEach(store.advisor) { message in
                        AdvisorBubble(message: message)
                    }
                    if store.advisorBusy {
                        typing
                    }
                    Color.clear.frame(height: 1).id("bottom")
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 14)
            }
            .scrollDismissesKeyboard(.interactively)
            .onChange(of: store.advisor.count) { _, _ in scrollToBottom(proxy) }
            .onChange(of: store.advisorBusy) { _, _ in scrollToBottom(proxy) }
            .onAppear { scrollToBottom(proxy, animated: false) }
            .safeAreaInset(edge: .bottom, spacing: 0) { composer }
        }
        .background(schoolCanvas.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .principal) {
                HStack(spacing: 6) {
                    Image(systemName: "sparkles")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(tint)
                        .accessibilityHidden(true)
                    Text("مشاور هم‌مدرسه").font(.headline)
                }
                .accessibilityElement(children: .combine)
                .accessibilityAddTraits(.isHeader)
            }
            ToolbarItem(placement: .topBarTrailing) {
                Button { confirmClear = true } label: { Image(systemName: "trash") }
                    .accessibilityLabel("پاک کردن گفت‌وگو")
                    .disabled(store.advisor.isEmpty || store.advisorBusy)
            }
        }
        .confirmationDialog("این گفت‌وگو پاک شود؟", isPresented: $confirmClear, titleVisibility: .visible) {
            Button("پاک کردن", role: .destructive) { store.clearAdvisor() }
            Button("انصراف", role: .cancel) {}
        } message: {
            Text("همهٔ پیام‌های این گفت‌وگو از همین دستگاه پاک می‌شود.")
        }
    }

    private var canSend: Bool {
        !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !store.advisorBusy
    }

    private func send(_ text: String? = nil) {
        let value = (text ?? draft).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !value.isEmpty, !store.advisorBusy else { return }
        if text == nil { draft = "" }
        Task { await store.sendAdvisorMessage(value) }
    }

    private func scrollToBottom(_ proxy: ScrollViewProxy, animated: Bool = true) {
        DispatchQueue.main.async {
            if animated {
                withAnimation(.easeOut(duration: 0.2)) { proxy.scrollTo("bottom", anchor: .bottom) }
            } else {
                proxy.scrollTo("bottom", anchor: .bottom)
            }
        }
    }

    private var emptyState: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 12) {
                SymbolTile(symbol: "sparkles", color: tint, size: 52)
                VStack(alignment: .leading, spacing: 4) {
                    Text("مشاور هم‌مدرسه").font(.title3.bold()).accessibilityAddTraits(.isHeader)
                    Text("دربارهٔ برنامه، تکالیف، نمره‌ها و امتیازهای خودت بپرس.")
                        .font(.subheadline).foregroundStyle(.secondary)
                }
            }
            VStack(alignment: .leading, spacing: 8) {
                ForEach(Self.suggestions, id: \.self) { suggestion in
                    Button { send(suggestion) } label: {
                        HStack(spacing: 8) {
                            Text(suggestion)
                                .font(.subheadline.weight(.semibold))
                                .multilineTextAlignment(.leading)
                            Spacer(minLength: 0)
                            Image(systemName: "chevron.forward")
                                .font(.caption)
                                .foregroundStyle(.tertiary)
                        }
                        .padding(.horizontal, 14)
                        .padding(.vertical, 12)
                        .background(schoolCanvas, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .disabled(store.advisorBusy)
                }
            }
            Text("گفت‌وگو فقط روی همین دستگاه و برای همین حساب نگه داشته می‌شود.")
                .font(.footnote).foregroundStyle(.secondary)
        }
        .schoolCard(padding: 18)
        .padding(.bottom, 4)
    }

    private var typing: some View {
        HStack {
            HStack(spacing: 8) {
                ProgressView().controlSize(.small)
                Text("در حال نوشتن…").font(.subheadline).foregroundStyle(.secondary)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background(Color(uiColor: .tertiarySystemFill), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            Spacer(minLength: 44)
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("در حال نوشتن…")
    }

    private var composer: some View {
        HStack(alignment: .bottom, spacing: 8) {
            TextField("پیام به مشاور…", text: $draft)
                .focused($writing)
                .padding(.horizontal, 15)
                .padding(.vertical, 10)
                .background(schoolSurface, in: Capsule())
                .overlay {
                    Capsule().strokeBorder(Color(uiColor: .separator), lineWidth: 0.5)
                }
                .submitLabel(.send)
                .onSubmit { send() }
                .accessibilityLabel("پیام به مشاور")
            Button { send() } label: {
                Image(systemName: "arrow.up")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundStyle(.white)
                    .frame(width: 40, height: 40)
                    .background(canSend ? tint : Color(uiColor: .tertiarySystemFill), in: Circle())
            }
            .buttonStyle(.plain)
            .disabled(!canSend)
            .accessibilityLabel("ارسال")
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .background(.bar)
    }
}

private struct AdvisorBubble: View {
    @Environment(\.schoolTint) private var tint
    let message: AdvisorMessage

    var body: some View {
        let mine = message.role == .student
        VStack(alignment: mine ? .trailing : .leading, spacing: 4) {
            HStack(alignment: .top, spacing: 6) {
                if mine { Spacer(minLength: 44) }
                if message.isError && !mine {
                    Image(systemName: "exclamationmark.circle.fill")
                        .font(.footnote)
                        .foregroundStyle(.red)
                        .padding(.top, 3)
                        .accessibilityHidden(true)
                }
                Text(message.text)
                    .font(.body)
                    .foregroundStyle(mine ? Color.white : Color.primary)
                    .multilineTextAlignment(.leading)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 10)
                    .background(bubbleColor(mine: mine), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                if !mine { Spacer(minLength: 44) }
            }
            Text(SchoolCalendar.label(message.date, time: true))
                .font(.caption2)
                .foregroundStyle(.secondary)
                .padding(.horizontal, 5)
        }
        .frame(maxWidth: .infinity, alignment: mine ? .trailing : .leading)
        .accessibilityElement(children: .combine)
        .accessibilityLabel((mine ? "پیام شما" : "پاسخ مشاور") + "، " + message.text)
    }

    private func bubbleColor(mine: Bool) -> Color {
        if mine { return tint }
        return message.isError ? Color.red.opacity(0.12) : Color(uiColor: .tertiarySystemFill)
    }
}
