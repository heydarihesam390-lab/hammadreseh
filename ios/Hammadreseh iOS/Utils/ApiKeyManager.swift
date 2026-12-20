//
//  ApiKeyManager.swift
//  Hammadreseh iOS
//
//  Reads the app's service configuration from the encrypted plist in the bundle.
//

import Foundation
import CryptoKit

/// Holds the school's Supabase address and publishable key, decrypted from `ENCRYPTED_KEYS.plist`.
///
/// The values live in the app bundle, so they are read from there directly on every launch and kept in
/// memory. An earlier version mirrored them into the Keychain first, which silently left the app with no
/// configuration whenever the Keychain refused a write (an unsigned simulator build, for example).
final class ApiKeyManager {

    static let shared = ApiKeyManager()

    private var values: [String: String] = [:]
    private(set) var problem: String?

    private init() {
        load()
    }

    /// The value of a configured key, or nil when it is missing or could not be decrypted.
    func get(key: String) -> String? {
        values[key]
    }

    func has(key: String) -> Bool {
        values[key] != nil
    }

    private func load() {
        guard let url = Bundle.main.url(forResource: "ENCRYPTED_KEYS", withExtension: "plist") else {
            problem = "پروندهٔ تنظیمات سرویس مدرسه در برنامه نیست."
            return
        }
        guard let data = try? Data(contentsOf: url),
              let plist = try? PropertyListSerialization.propertyList(from: data, options: [], format: nil) as? [String: Any],
              !plist.isEmpty else {
            problem = "پروندهٔ تنظیمات سرویس مدرسه خوانده نشد."
            return
        }
        let key = Self.derivedKey(for: Self.projectName)
        var failed = 0
        for (name, value) in plist {
            guard let encrypted = value as? String,
                  let raw = Data(base64Encoded: encrypted),
                  let box = try? AES.GCM.SealedBox(combined: raw),
                  let plain = try? AES.GCM.open(box, using: key),
                  let text = String(data: plain, encoding: .utf8) else {
                failed += 1
                continue
            }
            values[name] = text
        }
        if values.isEmpty {
            problem = "کلیدهای سرویس مدرسه رمزگشایی نشدند (\(failed) مورد)."
        }
    }

    /// The key the values were encrypted with: the last part of the bundle identifier.
    private static var projectName: String {
        Bundle.main.bundleIdentifier?.components(separatedBy: ".").last ?? "Hammadreseh-iOS"
    }

    private static func derivedKey(for name: String) -> SymmetricKey {
        SymmetricKey(data: SHA256.hash(data: Data(name.utf8)))
    }
}
