import SwiftUI
import Network
import UserNotifications

@MainActor @Observable
final class SchoolStore {
    private(set) var data: SchoolData?
    private(set) var demo = false
    private(set) var restoring = true
    private(set) var busy = false
    /// True while the screen shows the data saved on the device because the school could not be reached.
    private(set) var usingCache = false
    /// When the data on screen was last fetched from the school.
    private(set) var cacheDate: Date?
    private(set) var completed: Set<String> = []
    private(set) var steps: [String: Set<Int>] = [:]
    private(set) var read: Set<String> = []
    private(set) var study: [StudyEntry] = []
    private(set) var plan: [StudyPlanItem] = []
    private(set) var goal: Int?
    private(set) var requests: [SchoolRequest] = []
    private(set) var notes: [LessonNote] = []
    private(set) var advisor: [AdvisorMessage] = []
    private(set) var advisorBusy = false
    private(set) var suggestPasswordChange = false
    var issue: String?
    private var session: SchoolSession?
    private var suggestionDismissed = false
    private var monitor: NWPathMonitor?
    private var scope: String? { demo ? "demo" : session?.user.id }
    var configured: Bool { SchoolAPI.configuration != nil }
    /// The name typed at sign-in, shown on the account screen. Nil in the demo.
    var username: String? { demo ? nil : session?.username }

    func restore() async {
        guard restoring else { return }
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("--skip-school-session") { restoring = false; return }
        #endif
        guard let stored = SessionVault.read(), let api = SchoolAPI.configuration else { restoring = false; return }
        session = stored
        startMonitoring()
        if let cached = SchoolCache.read(owner: stored.user.id) {
            // Open at once with the saved data; the refresh below replaces it when the school answers.
            loadLocalProgress()
            data = cached.data
            cacheDate = cached.savedAt
            usingCache = true
            restoring = false
            WidgetSync.publish(cached.data)
            await fetch(api, session: stored, owner: stored.user.id)
        } else {
            await fetch(api, session: stored, owner: stored.user.id)
            restoring = false
        }
    }

    func login(_ username: String, _ password: String) async {
        guard !busy else { return }
        guard let api = SchoolAPI.configuration else { issue = SchoolAPIError.missingConfig.localizedDescription; return }
        busy = true
        issue = nil
        defer { busy = false }
        do {
            let candidate = try await api.signIn(username: username, password: password)
            let loaded = try await api.load(candidate)
            session = candidate
            SessionVault.save(candidate)
            loadLocalProgress()
            adopt(loaded, owner: candidate.user.id)
            startMonitoring()
            suggestPasswordChange = candidate.passwordChangeSuggested && !suggestionDismissed
            Task { await refreshReminders() }
        } catch {
            issue = message(error)
        }
    }

    func dismissPasswordSuggestion() {
        suggestionDismissed = true
        suggestPasswordChange = false
    }

    /// Returns an error message, or nil when the password changed.
    func changePassword(_ password: String) async -> String? {
        guard let api = SchoolAPI.configuration, let current = session else {
            return SchoolAPIError.missingConfig.localizedDescription
        }
        do {
            let renewed = try await api.changePassword(current, to: password)
            session = renewed
            SessionVault.save(renewed)
            suggestPasswordChange = false
            return nil
        } catch {
            return message(error)
        }
    }

    func refresh() async {
        guard !demo, !busy, let api = SchoolAPI.configuration, let session else { return }
        let owner = session.user.id
        await fetch(api, session: session, owner: owner)
    }

    private func fetch(_ api: SchoolAPI, session: SchoolSession, owner: String) async {
        busy = true
        issue = nil
        defer { busy = false }
        do {
            var current = session
            if (current.expiresAt ?? 0) < Date.now.timeIntervalSince1970 + 60 {
                current = try await api.refresh(current)
                guard self.session?.user.id == owner, !demo else { return }
                self.session = current
                SessionVault.save(current)
            }
            let loaded = try await api.load(current)
            guard self.session?.user.id == owner, !demo else { return }
            loadLocalProgress()
            adopt(loaded, owner: owner)
            suggestPasswordChange = current.passwordChangeSuggested && !suggestionDismissed
            Task { await refreshReminders() }
        } catch {
            guard self.session?.user.id == owner, !demo else { return }
            if let failure = error as? SchoolAPIError {
                switch failure {
                case .sessionExpired, .notStudent: signOut(); return
                default: break
                }
            }
            if data != nil, cacheDate != nil {
                // Keep showing the saved data; the banner says the school could not be reached.
                usingCache = true
                return
            }
            issue = message(error)
        }
    }

    /// Shows freshly loaded data and saves it for the next offline launch.
    private func adopt(_ loaded: SchoolData, owner: String) {
        let now = Date.now
        data = loaded
        cacheDate = now
        usingCache = false
        SchoolCache.save(loaded, owner: owner, at: now)
        WidgetSync.publish(loaded)
    }

    /// Refreshes by itself as soon as the connection comes back while saved data is on screen.
    private func startMonitoring() {
        guard monitor == nil else { return }
        let monitor = NWPathMonitor()
        monitor.pathUpdateHandler = { [weak self] path in
            guard path.status == .satisfied else { return }
            Task { @MainActor [weak self] in
                guard let self, !self.demo, !self.busy, self.usingCache,
                      let api = SchoolAPI.configuration, let session = self.session else { return }
                await self.fetch(api, session: session, owner: session.user.id)
            }
        }
        monitor.start(queue: DispatchQueue(label: "ir.hammadreseh.network"))
        self.monitor = monitor
    }

    private func stopMonitoring() {
        monitor?.cancel()
        monitor = nil
    }

    func openDemo() {
        guard !busy else { return }
        demo = true
        issue = nil
        usingCache = false
        cacheDate = nil
        loadLocalProgress()
        data = .sample
        WidgetSync.publish(.sample)
    }

    func signOut() {
        if !demo {
            if let owner = session?.user.id { SchoolCache.clear(owner: owner) }
            stopMonitoring()
            SessionVault.clear()
            UNUserNotificationCenter.current().removeAllPendingNotificationRequests()
        }
        WidgetSync.clear()
        demo = false
        session = nil
        data = nil
        cacheDate = nil
        usingCache = false
        completed = []
        steps = [:]
        read = []
        study = []
        plan = []
        goal = nil
        requests = []
        notes = []
        advisor = []
        advisorBusy = false
        suggestPasswordChange = false
        issue = nil
    }

    func toggleAssignment(_ id: String) {
        toggle(id, in: &completed)
        if !demo, completed.contains(id) {
            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [id])
        }
        saveLocalProgress()
    }

    func toggleStep(_ step: Int, assignment id: String) {
        var set = steps[id] ?? []
        toggle(step, in: &set)
        steps[id] = set
        saveLocalProgress()
    }

    func markRead(_ id: String) {
        if read.insert(id).inserted { saveLocalProgress() }
    }

    /* ---------- Weekly study plan ---------- */

    func sessions(on day: Int) -> [StudyPlanItem] {
        plan.filter { $0.days.contains(day) }.sorted { $0.start < $1.start }
    }

    func isDone(_ item: StudyPlanItem, on date: Date) -> Bool {
        study.contains { $0.planID == item.id && SchoolCalendar.calendar.isDate($0.date, inSameDayAs: date) }
    }

    /// Minutes logged for the day of `date`.
    func minutes(on date: Date) -> Int {
        study.filter { SchoolCalendar.calendar.isDate($0.date, inSameDayAs: date) }.reduce(0) { $0 + $1.minutes }
    }

    /// The session running now or coming up today, skipping the ones already ticked.
    func nextSession(on date: Date = .now) -> StudyPlanItem? {
        let minute = SchoolCalendar.minutes(date)
        return sessions(on: SchoolCalendar.schoolDay(date)).first {
            !isDone($0, on: date) && $0.start + $0.minutes > minute
        }
    }

    func togglePlan(_ item: StudyPlanItem, on date: Date) {
        let day = SchoolCalendar.calendar.startOfDay(for: date)
        if let index = study.firstIndex(where: {
            $0.planID == item.id && SchoolCalendar.calendar.isDate($0.date, inSameDayAs: day)
        }) {
            study.remove(at: index)
        } else {
            study.append(StudyEntry(subject: Subject.forID(item.subjectID).name, minutes: item.minutes,
                                    date: day, subjectID: item.subjectID, planID: item.id))
        }
        saveLocalProgress()
    }

    func savePlanItem(_ item: StudyPlanItem) {
        if let index = plan.firstIndex(where: { $0.id == item.id }) {
            plan[index] = item
        } else {
            plan.append(item)
        }
        saveLocalProgress()
    }

    func deletePlanItem(_ id: UUID) {
        plan.removeAll { $0.id == id }
        saveLocalProgress()
    }

    func setGoal(_ minutes: Int?) {
        goal = minutes
        saveLocalProgress()
    }

    /* ---------- School requests ---------- */

    func addRequest(_ request: SchoolRequest) {
        requests.insert(request, at: 0)
        saveLocalProgress()
    }

    /* ---------- Personal lesson notes ---------- */

    /// The note written for a subject on a day, if there is one.
    func note(subjectId: String, on date: Date) -> LessonNote? {
        let calendar = SchoolCalendar.calendar
        return notes.first { $0.subjectId == subjectId && calendar.isDate($0.date, inSameDayAs: date) }
    }

    func noteText(subjectId: String, on date: Date) -> String {
        note(subjectId: subjectId, on: date)?.text ?? ""
    }

    /// Saves the note as it is typed; empty text removes the note for that day.
    func saveNote(_ text: String, subjectId: String, date: Date) {
        let calendar = SchoolCalendar.calendar
        if text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            deleteNote(subjectId: subjectId, date: date)
            return
        }
        if let index = notes.firstIndex(where: { $0.subjectId == subjectId && calendar.isDate($0.date, inSameDayAs: date) }) {
            guard notes[index].text != text else { return }
            notes[index].text = text
            notes[index].updatedAt = .now
        } else {
            notes.append(LessonNote(subjectId: subjectId, date: calendar.startOfDay(for: date), text: text))
        }
        saveLocalProgress()
    }

    /// Removes the note of a subject on a day.
    func deleteNote(subjectId: String, date: Date) {
        let calendar = SchoolCalendar.calendar
        let before = notes.count
        notes.removeAll { $0.subjectId == subjectId && calendar.isDate($0.date, inSameDayAs: date) }
        if notes.count != before { saveLocalProgress() }
    }

    /// The notes of a subject for today and later, shown as reminders on its homework.
    func upcomingNotes(for subjectId: String, from date: Date = .now) -> [LessonNote] {
        LessonNote.upcoming(notes, subjectId: subjectId, from: date)
    }

    /* ---------- AI advisor ---------- */

    /// Sends one message to «مشاور هم‌مدرسه» with an anonymous summary of this account's own data
    /// and keeps the answer — or a clear reason it could not answer — in the conversation.
    func sendAdvisorMessage(_ text: String) async {
        let question = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !question.isEmpty, !advisorBusy else { return }
        let owner = scope
        advisor.append(AdvisorMessage(role: .student, text: question))
        saveLocalProgress()
        advisorBusy = true
        defer { advisorBusy = false }
        do {
            guard let api = SchoolAPI.configuration else { throw AdvisorError.notConfigured }
            guard !demo, let stored = session else { throw AdvisorError.notAvailable }
            var current = stored
            if (current.expiresAt ?? 0) < Date.now.timeIntervalSince1970 + 60 {
                current = try await api.refresh(current)
                guard self.session?.user.id == stored.user.id, !demo else { return }
                self.session = current
                SessionVault.save(current)
            }
            guard let data else { throw AdvisorError.other }
            let summary = AdvisorSummary.build(from: data, completed: completed)
            let suggestion = try await api.advice(summary: summary, message: question, session: current)
            guard scope == owner else { return }
            advisor.append(AdvisorMessage(role: .advisor, text: suggestion))
            saveLocalProgress()
        } catch {
            guard scope == owner else { return }
            let message = (error as? AdvisorError)?.errorDescription
                ?? (error as? SchoolAPIError)?.errorDescription
                ?? AdvisorError.other.errorDescription
                ?? L("پیشنهاد دریافت نشد. دوباره تلاش کنید.", "No suggestion was received. Try again.")
            advisor.append(AdvisorMessage(role: .advisor, text: message, isError: true))
            saveLocalProgress()
        }
    }

    /// Empties the conversation with the advisor for this account.
    func clearAdvisor() {
        guard !advisorBusy else { return }
        advisor = []
        saveLocalProgress()
    }

    func scheduleReminder(_ assignment: Assignment) async -> String {
        guard !demo, let owner = session?.user.id else {
            return L("برای تنظیم یادآوری وارد حساب مدرسه شوید.", "Sign in to your school account to set a reminder.")
        }
        guard SchoolReminder.enabled else {
            return L("یادآوری تکالیف در تنظیمات خاموش است.", "Homework reminders are off in Settings.")
        }
        guard let date = SchoolReminder.date(for: assignment.dueAt) else {
            return L("زمان یادآوری (یک روز پیش از مهلت) گذشته است.", "The reminder time (one day before the deadline) has passed.")
        }
        do {
            let center = UNUserNotificationCenter.current()
            guard try await center.requestAuthorization(options: [.alert, .sound]) else {
                return L("برای دریافت یادآوری، اعلان‌های هم‌مدرسه را در تنظیمات آیفون فعال کنید.",
                         "To receive reminders, turn on HamMadreseh notifications in iPhone Settings.")
            }
            guard session?.user.id == owner, !demo, !completed.contains(assignment.id) else {
                return L("یادآوری تنظیم نشد.", "Reminder not set.")
            }
            try await center.add(SchoolReminder.request(identifier: assignment.id, date: date))
            return L("یادآوری برای \(SchoolCalendar.label(date, time: true)) تنظیم شد.",
                     "Reminder set for \(SchoolCalendar.label(date, time: true)).")
        } catch {
            return L("یادآوری تنظیم نشد. دوباره تلاش کنید.", "Reminder could not be set. Try again.")
        }
    }

    /// Rebuilds every pending reminder from the current data: homework when its switch is on and
    /// exams when theirs is on. Run after the data loads, and when a switch or the chosen hour changes;
    /// exams that were changed or removed lose their old reminders this way.
    func refreshReminders() async {
        guard !demo, let data else { return }
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        let now = Date.now
        var requests: [UNNotificationRequest] = []
        if SchoolReminder.enabled {
            for item in data.assignments where !completed.contains(item.id) {
                guard let date = SchoolReminder.date(for: item.dueAt, now: now) else { continue }
                requests.append(SchoolReminder.request(identifier: item.id, date: date))
            }
        }
        if SchoolExamReminder.enabled {
            requests.append(contentsOf: SchoolExamReminder.requests(for: data.exams, now: now))
        }
        guard !requests.isEmpty else { return }
        var settings = await center.notificationSettings()
        if settings.authorizationStatus == .notDetermined {
            _ = try? await center.requestAuthorization(options: [.alert, .sound])
            settings = await center.notificationSettings()
        }
        guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else { return }
        // Signing out while the permission prompt was up clears the account; do not add its reminders back.
        guard session != nil, !demo, data != nil else { return }
        for request in requests {
            try? await center.add(request)
        }
    }

    private func message(_ error: Error) -> String {
        (error as? SchoolAPIError)?.localizedDescription ?? SchoolAPIError.server.localizedDescription
    }

    private func loadLocalProgress() {
        let key = scope.map { "school-progress.\($0)" }
        let value = key.flatMap { UserDefaults.standard.data(forKey: $0) }
            .flatMap { try? JSONDecoder().decode(LocalProgress.self, from: $0) } ?? LocalProgress()
        completed = value.completed
        steps = value.steps
        read = value.read
        study = value.study
        plan = value.plan
        goal = value.goal
        requests = value.requests
        notes = value.notes
        advisor = value.advisor
    }

    private func saveLocalProgress() {
        let value = LocalProgress(completed: completed, steps: steps, read: read, study: study,
                                  plan: plan, goal: goal, requests: requests, notes: notes, advisor: advisor)
        guard let scope, let data = try? JSONEncoder().encode(value) else { return }
        UserDefaults.standard.set(data, forKey: "school-progress.\(scope)")
    }
}

private func toggle<T: Hashable>(_ value: T, in set: inout Set<T>) {
    if !set.insert(value).inserted { set.remove(value) }
}

enum SchoolReminder {
    static let enabledKey = "school-reminder-on"
    static let minuteKey = "school-reminder-minute"

    static var enabled: Bool {
        UserDefaults.standard.object(forKey: enabledKey) as? Bool ?? true
    }

    /// Minutes from midnight, the time a reminder is shown the day before a due date.
    static var minuteOfDay: Int {
        let stored = UserDefaults.standard.object(forKey: minuteKey) as? Int ?? 16 * 60
        return min(max(stored, 0), 23 * 60 + 59)
    }

    /// The day before the due date, at the chosen time, or nil when that moment has passed.
    static func date(for due: Date, now: Date = .now) -> Date? {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = SchoolCalendar.tehran
        guard let dayBefore = calendar.date(byAdding: .day, value: -1, to: due),
              let date = calendar.date(bySettingHour: minuteOfDay / 60, minute: minuteOfDay % 60, second: 0, of: dayBefore),
              date > now else { return nil }
        return date
    }

    static func request(identifier: String, date: Date) -> UNNotificationRequest {
        let content = UNMutableNotificationContent()
        content.title = L("یادآوری تکلیف", "Homework Reminder")
        content.body = L("مهلت یکی از تکالیف نزدیک است. هم‌مدرسه را باز کنید.",
                         "A homework deadline is coming up. Open HamMadreseh.")
        content.sound = .default
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = SchoolCalendar.tehran
        var components = calendar.dateComponents([.year, .month, .day, .hour, .minute], from: date)
        components.timeZone = SchoolCalendar.tehran
        return UNNotificationRequest(identifier: identifier, content: content,
                                     trigger: UNCalendarNotificationTrigger(dateMatching: components, repeats: false))
    }
}

/// Local reminders for the exam schedule: the day before at the chosen hour and one hour before the start.
enum SchoolExamReminder {
    static let enabledKey = "school-exam-reminder-on"
    private static let prefix = "exam-reminder-"

    static var enabled: Bool {
        UserDefaults.standard.object(forKey: enabledKey) as? Bool ?? true
    }

    /// One request per reminder moment of every exam; past moments and exams without a start time
    /// simply contribute fewer requests.
    static func requests(for exams: [Exam], now: Date = .now) -> [UNNotificationRequest] {
        exams.flatMap { exam in
            exam.reminderMoments(dayBeforeMinute: SchoolReminder.minuteOfDay, now: now).map { moment in
                request(identifier: "\(prefix)\(exam.id)-\(moment.kind == .dayBefore ? "day" : "hour")",
                        body: exam.reminderBody(kind: moment.kind), date: moment.date)
            }
        }
    }

    private static func request(identifier: String, body: String, date: Date) -> UNNotificationRequest {
        let content = UNMutableNotificationContent()
        content.title = L("یادآوری امتحان", "Exam Reminder")
        content.body = body
        content.sound = .default
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = SchoolCalendar.tehran
        var components = calendar.dateComponents([.year, .month, .day, .hour, .minute], from: date)
        components.timeZone = SchoolCalendar.tehran
        return UNNotificationRequest(identifier: identifier, content: content,
                                     trigger: UNCalendarNotificationTrigger(dateMatching: components, repeats: false))
    }
}

struct StudyEntry: Codable, Identifiable {
    var id = UUID()
    let subject: String
    let minutes: Int
    var date = Date.now
    var subjectID: String?
    var planID: UUID?
}

/// One weekly study session: a subject, the weekdays it repeats on, a start time and a length.
struct StudyPlanItem: Codable, Identifiable, Hashable {
    var id = UUID()
    var subjectID: String
    var days: [Int]
    /// Minutes from midnight.
    var start: Int
    var minutes: Int

    var time: String {
        L("\(SchoolCalendar.time(start)) تا \(SchoolCalendar.time(start + minutes))",
          "\(SchoolCalendar.time(start)) – \(SchoolCalendar.time(start + minutes))")
    }
}

private struct LocalProgress: Codable {
    var completed: Set<String> = []
    var steps: [String: Set<Int>] = [:]
    var read: Set<String> = []
    var study: [StudyEntry] = []
    var plan: [StudyPlanItem] = []
    var goal: Int?
    var requests: [SchoolRequest] = []
    var notes: [LessonNote] = []
    var advisor: [AdvisorMessage] = []

    /// Written by hand so saved progress from earlier versions, without a plan or a goal, still loads.
    init(completed: Set<String> = [], steps: [String: Set<Int>] = [:], read: Set<String> = [],
         study: [StudyEntry] = [], plan: [StudyPlanItem] = [], goal: Int? = nil,
         requests: [SchoolRequest] = [], notes: [LessonNote] = [], advisor: [AdvisorMessage] = []) {
        self.completed = completed
        self.steps = steps
        self.read = read
        self.study = study
        self.plan = plan
        self.goal = goal
        self.requests = requests
        self.notes = notes
        self.advisor = advisor
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        completed = try container.decodeIfPresent(Set<String>.self, forKey: .completed) ?? []
        steps = try container.decodeIfPresent([String: Set<Int>].self, forKey: .steps) ?? [:]
        read = try container.decodeIfPresent(Set<String>.self, forKey: .read) ?? []
        study = try container.decodeIfPresent([StudyEntry].self, forKey: .study) ?? []
        plan = try container.decodeIfPresent([StudyPlanItem].self, forKey: .plan) ?? []
        goal = try container.decodeIfPresent(Int.self, forKey: .goal)
        requests = try container.decodeIfPresent([SchoolRequest].self, forKey: .requests) ?? []
        notes = try container.decodeIfPresent([LessonNote].self, forKey: .notes) ?? []
        advisor = try container.decodeIfPresent([AdvisorMessage].self, forKey: .advisor) ?? []
    }
}
