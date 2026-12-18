import Foundation
import Security

struct SchoolSession: Codable {
    struct User: Codable { let id: String }
    let accessToken: String
    let refreshToken: String
    let expiresAt: Double?
    let user: User
}

enum SchoolAPIError: LocalizedError {
    case missingConfig, invalidLogin, sessionExpired, notStudent, profileMissing, server
    var errorDescription: String? {
        switch self {
        case .missingConfig: "اتصال به سرویس مدرسه هنوز تنظیم نشده است. برای دیدن محیط برنامه از حالت نمونه استفاده کنید."
        case .invalidLogin: "نام کاربری یا رمز عبور درست نیست."
        case .sessionExpired: "نشست شما پایان یافته است؛ دوباره وارد شوید."
        case .notStudent: "این نسخهٔ آیفون فعلاً برای حساب دانش‌آموزی است."
        case .profileMissing: "پروفایل مدرسه پیدا نشد. با مدیر مدرسه تماس بگیرید."
        case .server: "دریافت اطلاعات انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید."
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
        return try await request("auth/v1/token", query: ["grant_type": "password"],
                                 body: ["email": "\(name)@students.hammadreseh.internal", "password": password],
                                 unauthorized: .invalidLogin)
    }

    func refresh(_ session: SchoolSession) async throws -> SchoolSession {
        try await request("auth/v1/token", query: ["grant_type": "refresh_token"],
                          body: ["refresh_token": session.refreshToken], unauthorized: .sessionExpired)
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
        let profileRows = try await profiles
        guard let profile = profileRows.first else { throw SchoolAPIError.profileMissing }
        let code = profile.classCode
        var schedule: [[Period]] = []
        if let code {
            let rows: [ContentRow<[[Period]]>] = try await request("rest/v1/class_content", query: ["key": "eq.timetable:\(code)", "select": "value"], token: token)
            schedule = rows.first?.value ?? []
        }
        let (assignments, gradeRows, attendanceRows, bulletinRows) = try await (homework, grades, attendance, bulletins)
        let visible = (bulletinRows.first?.value ?? []).filter { item in
            guard let classes = item.classes, !classes.isEmpty else { return true }
            return code.map { classes.contains($0) } ?? false
        }
        return SchoolData(profile: profile, timetable: schedule, assignments: assignments,
                          bulletins: visible, grades: gradeRows, attendance: attendanceRows)
    }

    private struct ContentRow<Value: Decodable>: Decodable { let value: Value }
    private struct RoleRow: Decodable { let userId: String }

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
        guard var parts = URLComponents(url: base.appendingPathComponent(path), resolvingAgainstBaseURL: false) else {
            throw SchoolAPIError.missingConfig
        }
        if !query.isEmpty { parts.queryItems = query.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) } }
        guard let url = parts.url else { throw SchoolAPIError.missingConfig }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        request.setValue(key, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let body {
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONEncoder().encode(body)
        }
        let (data, response) = try await Self.transport.data(for: request)
        guard let status = (response as? HTTPURLResponse)?.statusCode else { throw SchoolAPIError.server }
        if status == 401 || (status == 400 && path == "auth/v1/token") { throw unauthorized }
        guard (200..<300).contains(status) else { throw SchoolAPIError.server }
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
}

enum SessionVault {
    private static let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                               kSecAttrService as String: "ir.hammadreseh.school-session",
                                               kSecAttrAccount as String: "current-user"]
    static func read() -> SchoolSession? {
        var request = query
        request[kSecReturnData as String] = true
        request[kSecMatchLimit as String] = kSecMatchLimitOne
        var value: CFTypeRef?
        guard SecItemCopyMatching(request as CFDictionary, &value) == errSecSuccess, let data = value as? Data else { return nil }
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
    }
    static func clear() { SecItemDelete(query as CFDictionary) }
}
