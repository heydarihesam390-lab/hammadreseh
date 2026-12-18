import SwiftUI
import UserNotifications

@MainActor @Observable
final class SchoolStore {
    private(set) var data: SchoolData?
    private(set) var demo = false
    private(set) var restoring = true
    private(set) var busy = false
    private(set) var completed: Set<String> = []
    private(set) var steps: [String: Set<Int>] = [:]
    private(set) var read: Set<String> = []
    private(set) var study: [StudyEntry] = []
    var issue: String?
    private var session: SchoolSession?
    private var scope: String? { demo ? "demo" : session?.user.id }
    var configured: Bool { SchoolAPI.configuration != nil }

    func restore() async {
        guard restoring else { return }
        defer { restoring = false }
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("--skip-school-session") { return }
        #endif
        guard let stored = SessionVault.read(), let api = SchoolAPI.configuration else { return }
        session = stored
        await fetch(api, session: stored, owner: stored.user.id)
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
            data = loaded
        } catch {
            issue = message(error)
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
            data = loaded
        } catch {
            guard self.session?.user.id == owner, !demo else { return }
            if let failure = error as? SchoolAPIError {
                switch failure {
                case .sessionExpired, .notStudent: signOut()
                default: break
                }
            }
            issue = message(error)
        }
    }

    func openDemo() {
        guard !busy else { return }
        demo = true
        issue = nil
        loadLocalProgress()
        data = .sample
    }

    func signOut() {
        if !demo {
            SessionVault.clear()
            UNUserNotificationCenter.current().removeAllPendingNotificationRequests()
        }
        demo = false
        session = nil
        data = nil
        completed = []
        steps = [:]
        read = []
        study = []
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

    func addStudy(subject: String, minutes: Int) {
        study.insert(StudyEntry(subject: subject, minutes: minutes), at: 0)
        saveLocalProgress()
    }

    func deleteStudy(_ id: UUID) {
        study.removeAll { $0.id == id }
        saveLocalProgress()
    }

    func scheduleReminder(_ assignment: Assignment) async -> String {
        guard !demo, let owner = session?.user.id else { return "برای تنظیم یادآوری وارد حساب مدرسه شوید." }
        guard let dayBefore = SchoolCalendar.calendar.date(byAdding: .day, value: -1, to: assignment.dueAt),
              let date = SchoolCalendar.calendar.date(bySettingHour: 16, minute: 0, second: 0, of: dayBefore),
              date > .now else { return "زمان یادآوری (ساعت ۱۶ روز پیش از مهلت) گذشته است." }
        do {
            let center = UNUserNotificationCenter.current()
            guard try await center.requestAuthorization(options: [.alert, .sound]) else {
                return "برای دریافت یادآوری، اعلان‌های هم‌مدرسه را در تنظیمات آیفون فعال کنید."
            }
            guard session?.user.id == owner, !demo, !completed.contains(assignment.id) else {
                return "یادآوری تنظیم نشد."
            }
            let content = UNMutableNotificationContent()
            content.title = "یادآوری تکلیف"
            content.body = "مهلت یکی از تکالیف نزدیک است. هم‌مدرسه را باز کنید."
            content.sound = .default
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = SchoolCalendar.tehran
            var components = calendar.dateComponents([.year, .month, .day, .hour, .minute], from: date)
            components.timeZone = SchoolCalendar.tehran
            try await center.add(UNNotificationRequest(identifier: assignment.id, content: content,
                                                       trigger: UNCalendarNotificationTrigger(dateMatching: components, repeats: false)))
            return "یادآوری برای \(SchoolCalendar.label(date, time: true)) تنظیم شد."
        } catch {
            return "یادآوری تنظیم نشد. دوباره تلاش کنید."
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
    }

    private func saveLocalProgress() {
        guard let scope,
              let data = try? JSONEncoder().encode(LocalProgress(completed: completed, steps: steps, read: read, study: study)) else { return }
        UserDefaults.standard.set(data, forKey: "school-progress.\(scope)")
    }
}

private func toggle<T: Hashable>(_ value: T, in set: inout Set<T>) {
    if !set.insert(value).inserted { set.remove(value) }
}

struct StudyEntry: Codable, Identifiable {
    var id = UUID()
    let subject: String
    let minutes: Int
    var date = Date.now
}

private struct LocalProgress: Codable {
    var completed: Set<String> = []
    var steps: [String: Set<Int>] = [:]
    var read: Set<String> = []
    var study: [StudyEntry] = []
}
