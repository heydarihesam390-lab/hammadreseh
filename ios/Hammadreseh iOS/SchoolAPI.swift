import Foundation
import Security

struct SchoolSession: Codable {
    struct User: Codable {
        struct Metadata: Codable {
            var passwordChangeSuggested: Bool?
        }
        let id: String
        var metadata: Metadata?
    }
    let accessToken: String
    let refreshToken: String
    let expiresAt: Double?
    let user: User
    /// The name typed at sign-in, kept so the account screen can show it. Never sent anywhere.
    var username: String?

    var passwordChangeSuggested: Bool { user.metadata?.passwordChangeSuggested == true }
}

enum SchoolAPIError: LocalizedError {
    case missingConfig, invalidLogin, sessionExpired, notStudent, profileMissing, server
    case rateLimited, weakPassword, emailNotConfirmed

    var errorDescription: String? {
        switch self {
        case .missingConfig: L("اتصال به سرویس مدرسه هنوز تنظیم نشده است. برای دیدن محیط برنامه از حالت نمونه استفاده کنید.",
                               "The school service connection is not configured yet. Use demo mode to explore the app.")
        case .invalidLogin: L("نام کاربری یا رمز عبور درست نیست.", "The username or password is incorrect.")
        case .sessionExpired: L("نشست شما پایان یافته است؛ دوباره وارد شوید.", "Your session has expired. Sign in again.")
        case .notStudent: L("این نسخهٔ آیفون فعلاً برای حساب دانش‌آموزی است.", "This iPhone app is currently for student accounts only.")
        case .profileMissing: L("پروفایل مدرسه پیدا نشد. با مدیر مدرسه تماس بگیرید.", "School profile not found. Contact your school administrator.")
        case .server: L("دریافت اطلاعات انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.",
                        "Could not load data. Check your internet connection and try again.")
        case .rateLimited: L("تلاش‌های زیاد. کمی بعد دوباره امتحان کنید.", "Too many attempts. Try again in a little while.")
        case .weakPassword: L("رمز عبور ضعیف است. رمز طولانی‌تری انتخاب کنید.", "The password is too weak. Choose a longer password.")
        case .emailNotConfirmed: L("این حساب هنوز تأیید نشده است. با مدیر مدرسه تماس بگیرید.",
                                   "This account has not been confirmed yet. Contact your school administrator.")
        }
    }
}

/// Why «مشاور هم‌مدرسه» could not answer; each case carries a clear Persian message for the chat.
enum AdvisorError: LocalizedError {
    case notAvailable, notConfigured, offline, consentRequired, sessionExpired, upstream, other

    var errorDescription: String? {
        switch self {
        case .notAvailable: L("مشاور در حالت نمونه در دسترس نیست؛ برای گفت‌وگو با حساب مدرسه وارد شوید.",
                              "The advisor is not available in demo mode; sign in to a school account to chat.")
        case .notConfigured: L("سرویس مشاور هنوز تنظیم نشده است. کمی بعد دوباره تلاش کنید.",
                               "The advisor service is not configured yet. Try again shortly.")
        case .offline: L("اتصال به سرویس مشاور برقرار نشد. اینترنت را بررسی کنید و دوباره تلاش کنید.",
                         "Could not reach the advisor service. Check your internet connection and try again.")
        case .consentRequired: L("برای استفاده از مشاور، اجازهٔ دسترسی به داده‌هایتان لازم است.",
                                 "To use the advisor, permission to access your data is required.")
        case .sessionExpired: L("نشست شما منقضی شده است. دوباره وارد شوید.", "Your session has expired. Sign in again.")
        case .upstream: L("سرویس مشاور پاسخ نداد. کمی بعد دوباره تلاش کنید.",
                          "The advisor service did not respond. Try again shortly.")
        case .other: L("پیشنهاد دریافت نشد. دوباره تلاش کنید.", "No suggestion was received. Try again.")
        }
    }
}

struct SchoolAPI {
    let base: URL
    let key: String

    static var configuration: SchoolAPI? {
        guard let address = ApiKeyManager.shared.get(key: "SUPABASE_URL")?.trimmingCharacters(in: .whitespacesAndNewlines),
              let base = URL(string: address), base.scheme == "https", base.host != nil,
              base.user == nil, base.password == nil, base.query == nil, base.fragment == nil,
              let key = ApiKeyManager.shared.get(key: "SUPABASE_PUBLISHABLE_KEY")?.trimmingCharacters(in: .whitespacesAndNewlines),
              key.hasPrefix("sb_publishable_") || Self.isLegacyAnonKey(key) else { return nil }
        return SchoolAPI(base: base, key: key)
    }

    /// Why the school service is unusable, for the sign-in screen. Nil once it is configured.
    static var configurationProblem: String? {
        if configuration != nil { return nil }
        if let problem = ApiKeyManager.shared.problem { return problem }
        return L("نشانی یا کلید سرویس مدرسه معتبر نیست.", "The school service address or key is invalid.")
    }

    private static func isLegacyAnonKey(_ key: String) -> Bool {
        let pieces = key.split(separator: ".")
        guard pieces.count == 3 else { return false }
        var payload = pieces[1].replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        payload += String(repeating: "=", count: (4 - payload.count % 4) % 4)
        guard let data = Data(base64Encoded: payload),
              let claims = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return false }
        return claims["role"] as? String == "anon"
    }

    func signIn(username: String, password: String) async throws -> SchoolSession {
        let name = username.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard name.range(of: "^[a-z0-9_]{3,32}$", options: .regularExpression) != nil, !password.isEmpty else {
            throw SchoolAPIError.invalidLogin
        }
        var session: SchoolSession = try await request("auth/v1/token", query: ["grant_type": "password"],
                                                      body: ["email": "\(name)@students.hammadreseh.internal", "password": password],
                                                      unauthorized: .invalidLogin)
        session.username = name
        return session
    }

    func refresh(_ session: SchoolSession) async throws -> SchoolSession {
        var renewed: SchoolSession = try await request("auth/v1/token", query: ["grant_type": "refresh_token"],
                                                      body: ["refresh_token": session.refreshToken], unauthorized: .sessionExpired)
        renewed.username = session.username
        return renewed
    }

    /// Sets a new password and clears the "change it" mark the school put on the account.
    func changePassword(_ session: SchoolSession, to password: String) async throws -> SchoolSession {
        let json = try JSONSerialization.data(withJSONObject: ["password": password,
                                                               "data": ["password_change_suggested": false]])
        var renewed: SchoolSession = try await send("auth/v1/user", token: session.accessToken,
                                                    method: "PUT", json: json, unauthorized: .sessionExpired)
        renewed.username = session.username
        return renewed
    }

    func load(_ session: SchoolSession) async throws -> SchoolData {
        let token = session.accessToken
        let own = ["user_id": "eq.\(session.user.id)", "select": "user_id"]
        async let admin: Bool = request("rest/v1/rpc/is_admin", token: token, body: [:])
        async let teachers: [RoleRow] = request("rest/v1/teachers", query: own, token: token)
        async let deputies: [RoleRow] = request("rest/v1/deputies", query: own, token: token)
        let (isAdmin, teacherRows, deputyRows) = try await (admin, teachers, deputies)
        guard !isAdmin && teacherRows.isEmpty && deputyRows.isEmpty else { throw SchoolAPIError.notStudent }

        async let profiles: [SchoolProfile] = request("rest/v1/profiles", query: ["select": "full_name,class_name", "id": "eq.\(session.user.id)"], token: token)
        async let homework: [Assignment] = request("rest/v1/homework", query: ["select": "id,subject_id,title,description,priority,steps,due_at", "order": "due_at.asc"], token: token)
        async let grades: [Grade] = request("rest/v1/grades", query: ["select": "id,subject_id,score,max,title,given_on", "student_id": "eq.\(session.user.id)", "order": "given_on.desc"], token: token)
        async let attendance: [Attendance] = request("rest/v1/attendance", query: ["select": "id,on_date,period,kind,excused,note", "student_id": "eq.\(session.user.id)", "order": "on_date.desc,period.asc"], token: token)
        async let bulletins: [ContentRow<[Bulletin]>] = request("rest/v1/class_content", query: ["key": "eq.announcements", "select": "value"], token: token)
        async let points: [PointRecord] = request("rest/v1/points", query: ["select": "id,delta,reason,subject_id,given_on", "student_id": "eq.\(session.user.id)", "order": "given_on.desc"], token: token)
        async let exams: [ExamScheduleRow] = request("rest/v1/exam_schedules", query: ["select": "id,kind,kind_label,exam_items(exam_date,book)", "order": "created_at.desc"], token: token)
        let profileRows = try await profiles
        guard let profile = profileRows.first else { throw SchoolAPIError.profileMissing }
        let code = profile.classCode
        var schedule: [[Period]] = []
        if let code {
            let rows: [ContentRow<[[Period]]>] = try await request("rest/v1/class_content", query: ["key": "eq.timetable:\(code)", "select": "value"], token: token)
            schedule = rows.first?.value ?? []
        }
        let (assignments, gradeRows, attendanceRows, bulletinRows, pointRows, examRows) = try await (homework, grades, attendance, bulletins, points, exams)
        let visible = (bulletinRows.first?.value ?? []).filter { item in
            guard let classes = item.classes, !classes.isEmpty else { return true }
            return code.map { classes.contains($0) } ?? false
        }
        return SchoolData(profile: profile, timetable: schedule, assignments: assignments,
                          bulletins: visible, grades: gradeRows, attendance: attendanceRows,
                          points: pointRows, exams: Self.exams(from: examRows), classmates: [])
    }

    private struct ExamScheduleRow: Decodable {
        let id: String
        let kind: String
        let kindLabel: String
        let items: [ExamItemRow]?

        struct ExamItemRow: Decodable {
            let examDate: String
            let book: String
        }
    }

    /// One row per exam day. The school's table carries the date, the book and the exam kind;
    /// time, length and room stay empty until it publishes them, so the screen shows what it has.
    private static func exams(from rows: [ExamScheduleRow]) -> [Exam] {
        rows.flatMap { row -> [Exam] in
            let kind = ExamKind(rawValue: row.kind) ?? .other
            return (row.items ?? []).compactMap { item in
                guard let day = SchoolCalendar.date(fromDay: item.examDate) else { return nil }
                return Exam(id: "\(row.id)-\(item.examDate)-\(item.book)",
                            kind: kind, kindLabel: row.kindLabel.isEmpty ? "" : row.kindLabel,
                            title: item.book,
                            subjectID: Subject.matching(item.book),
                            date: SchoolCalendar.calendar.startOfDay(for: day),
                            start: nil, minutes: nil, room: nil)
            }
        }
    }

    private struct ContentRow<Value: Decodable>: Decodable { let value: Value }
    private struct RoleRow: Decodable { let userId: String }

    /// Asks the school's «مشاور هم‌مدرسه» Edge Function. It checks the student's permission on the
    /// server and answers with a suggestion built from the anonymous summary and the question.
    func advice(summary: String, message: String, session: SchoolSession) async throws -> String {
        var request = URLRequest(url: base.appendingPathComponent("functions/v1/student-advisor"),
                                 cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 45)
        request.httpMethod = "POST"
        request.setValue(key, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(session.accessToken)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["summary": summary, "message": message])
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await Self.transport.data(for: request)
        } catch {
            throw AdvisorError.offline
        }
        guard let status = (response as? HTTPURLResponse)?.statusCode else { throw AdvisorError.offline }
        if status == 200, let reply = try? JSONDecoder().decode(AdviceReply.self, from: data),
           let suggestion = reply.suggestion, !suggestion.isEmpty {
            return suggestion
        }
        let code = (try? JSONDecoder().decode(AdviceFailure.self, from: data))?.error
        switch code {
        case "unauthorized": throw AdvisorError.sessionExpired
        case "consent_required": throw AdvisorError.consentRequired
        case "not_configured": throw AdvisorError.notConfigured
        case "upstream_error", "upstream_unreachable", "empty_reply": throw AdvisorError.upstream
        case "consent_check_failed", "summary_required", "method_not_allowed": throw AdvisorError.other
        default: break
        }
        switch status {
        case 401: throw AdvisorError.sessionExpired
        case 403: throw AdvisorError.consentRequired
        case 404, 500: throw AdvisorError.notConfigured
        case 502, 503, 504: throw AdvisorError.upstream
        default: throw AdvisorError.other
        }
    }

    private struct AdviceReply: Decodable { let suggestion: String? }
    private struct AdviceFailure: Decodable { let error: String? }

    private static let transport = URLSession(configuration: .ephemeral, delegate: NoRedirects(), delegateQueue: nil)

    private final class NoRedirects: NSObject, URLSessionTaskDelegate {
        func urlSession(_ session: URLSession, task: URLSessionTask,
                        willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                        completionHandler: @escaping (URLRequest?) -> Void) {
            // Do not forward school credentials or headers to a redirect destination.
            completionHandler(nil)
        }
    }

    private func request<T: Decodable>(_ path: String, query: [String: String] = [:], token: String? = nil,
                                       body: [String: String]? = nil, unauthorized: SchoolAPIError = .sessionExpired) async throws -> T {
        try await send(path, query: query, token: token,
                       method: body == nil ? "GET" : "POST",
                       json: body.flatMap { try? JSONEncoder().encode($0) },
                       unauthorized: unauthorized)
    }

    private func send<T: Decodable>(_ path: String, query: [String: String] = [:], token: String? = nil,
                                    method: String = "GET", json: Data? = nil,
                                    unauthorized: SchoolAPIError = .sessionExpired) async throws -> T {
        guard var parts = URLComponents(url: base.appendingPathComponent(path), resolvingAgainstBaseURL: false) else {
            throw SchoolAPIError.missingConfig
        }
        if !query.isEmpty { parts.queryItems = query.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) } }
        guard let url = parts.url else { throw SchoolAPIError.missingConfig }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        request.httpMethod = method
        request.setValue(key, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let json {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = json
        }
        let (data, response) = try await Self.transport.data(for: request)
        guard let status = (response as? HTTPURLResponse)?.statusCode else { throw SchoolAPIError.server }
        if !(200..<300).contains(status) { throw Self.failure(status: status, data: data, unauthorized: unauthorized) }
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        decoder.dateDecodingStrategy = .custom { decoder in
            let container = try decoder.singleValueContainer()
            let value = try container.decode(String.self)
            let formatter = ISO8601DateFormatter()
            formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            if let date = formatter.date(from: value) { return date }
            formatter.formatOptions = [.withInternetDateTime]
            if let date = formatter.date(from: value) { return date }
            throw DecodingError.dataCorruptedError(in: container, debugDescription: "Unrecognized timestamp")
        }
        return try decoder.decode(T.self, from: data)
    }

    /// The service's own error codes say more than the status alone (wrong password versus too many tries).
    private static func failure(status: Int, data: Data, unauthorized: SchoolAPIError) -> SchoolAPIError {
        let body = try? JSONDecoder().decode(AuthFailure.self, from: data)
        switch body?.errorCode {
        case "invalid_credentials", "invalid_grant": return .invalidLogin
        case "email_not_confirmed": return .emailNotConfirmed
        case "weak_password": return .weakPassword
        case "over_request_rate_limit", "too_many_requests", "over_email_send_rate_limit": return .rateLimited
        default: break
        }
        if status == 401 || status == 400 { return unauthorized }
        return .server
    }

    private struct AuthFailure: Decodable {
        let errorCode: String?
        let code: Int?
        let msg: String?
        let message: String?

        init(from decoder: Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            errorCode = try container.decodeIfPresent(String.self, forKey: .errorCode)
            code = try container.decodeIfPresent(Int.self, forKey: .code)
            msg = try container.decodeIfPresent(String.self, forKey: .msg)
            message = try? container.decodeIfPresent(String.self, forKey: .message)
        }

        private enum CodingKeys: String, CodingKey {
            case errorCode = "error_code"
            case code, msg, message
        }
    }
}

enum SessionVault {
    private static let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                               kSecAttrService as String: "ir.hammadreseh.school-session",
                                               kSecAttrAccount as String: "current-user"]

    /// A protected file in the app's own container, used when the Keychain is not writable
    /// (an unsigned simulator build has no keychain access group).
    private static var file: URL? {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first?
            .appendingPathComponent("school-session.json")
    }

    static func read() -> SchoolSession? {
        var request = query
        request[kSecReturnData as String] = true
        request[kSecMatchLimit as String] = kSecMatchLimitOne
        var value: CFTypeRef?
        if SecItemCopyMatching(request as CFDictionary, &value) == errSecSuccess,
           let data = value as? Data,
           let session = try? JSONDecoder().decode(SchoolSession.self, from: data) {
            return session
        }
        guard let file, let data = try? Data(contentsOf: file) else { return nil }
        return try? JSONDecoder().decode(SchoolSession.self, from: data)
    }

    static func save(_ session: SchoolSession) {
        guard let data = try? JSONEncoder().encode(session) else { return }
        let update = [kSecValueData as String: data]
        if SecItemUpdate(query as CFDictionary, update as CFDictionary) == errSecItemNotFound {
            var item = query
            item[kSecValueData as String] = data
            item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
            SecItemAdd(item as CFDictionary, nil)
        }
        guard let file else { return }
        try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(),
                                                 withIntermediateDirectories: true)
        try? data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    static func clear() {
        SecItemDelete(query as CFDictionary)
        if let file { try? FileManager.default.removeItem(at: file) }
    }
}

/// The last school data loaded for an account, kept on the device so the app opens without internet.
struct CachedSchool: Codable {
    let savedAt: Date
    let data: SchoolData
}

enum SchoolCache {
    private static var folder: URL? {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first?
            .appendingPathComponent("school-cache", isDirectory: true)
    }

    private static func file(owner: String) -> URL? {
        let safe = String(owner.filter { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" })
        guard !safe.isEmpty, let folder else { return nil }
        return folder.appendingPathComponent("\(safe).json")
    }

    /// The saved data for the account, or nil when it has none.
    static func read(owner: String) -> CachedSchool? {
        guard let file = file(owner: owner), let data = try? Data(contentsOf: file) else { return nil }
        return try? JSONDecoder().decode(CachedSchool.self, from: data)
    }

    static func save(_ data: SchoolData, owner: String, at date: Date) {
        guard let file = file(owner: owner),
              let encoded = try? JSONEncoder().encode(CachedSchool(savedAt: date, data: data)) else { return }
        try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? encoded.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    /// Removes everything saved for the account.
    static func clear(owner: String) {
        guard let file = file(owner: owner) else { return }
        try? FileManager.default.removeItem(at: file)
    }
}
