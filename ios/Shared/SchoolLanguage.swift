import Foundation

/// The language chosen in Settings: Persian, English, or following the device.
enum SchoolLanguage: String, CaseIterable, Identifiable {
    case fa, en, system

    var id: String { rawValue }

    static let storageKey = "school-language"
    static let appGroup = "group.com.organizationName.Hammadreseh-iOS"

    /// The saved choice. The app keeps it in standard defaults and mirrors it to the App Group
    /// so the widget picks up the same language.
    static var selected: SchoolLanguage {
        if let raw = UserDefaults.standard.string(forKey: storageKey),
           let value = SchoolLanguage(rawValue: raw) {
            return value
        }
        if let raw = UserDefaults(suiteName: appGroup)?.string(forKey: storageKey),
           let value = SchoolLanguage(rawValue: raw) {
            return value
        }
        return .fa
    }

    /// The language actually used for text and layout.
    static var resolved: SchoolLanguage {
        switch selected {
        case .fa: return .fa
        case .en: return .en
        case .system:
            let preferred = Locale.preferredLanguages.first ?? "fa"
            return preferred.lowercased().hasPrefix("en") ? .en : .fa
        }
    }

    static var isEnglish: Bool { resolved == .en }

    static var locale: Locale { Locale(identifier: isEnglish ? "en_US" : "fa_IR") }

    /// Saves the choice for both the app and the widget.
    static func store(_ value: SchoolLanguage) {
        UserDefaults.standard.set(value.rawValue, forKey: storageKey)
        UserDefaults(suiteName: appGroup)?.set(value.rawValue, forKey: storageKey)
    }
}

/// Picks the Persian or English text for the language currently in use.
func L(_ fa: String, _ en: String) -> String {
    SchoolLanguage.isEnglish ? en : fa
}

/// Latin digits in English; Persian digits in Persian.
func schoolNumber(_ value: String) -> String {
    guard !SchoolLanguage.isEnglish else { return value }
    let digits = Array("۰۱۲۳۴۵۶۷۸۹")
    return String(value.map { char in
        guard char.isASCII, let number = char.wholeNumberValue, digits.indices.contains(number) else { return char }
        return digits[number]
    })
}

func schoolNumber(_ value: Int) -> String { schoolNumber(String(value)) }

/// A count with its unit in the right language: «۳ روز» / «3 days».
func countText(_ count: Int, _ faUnit: String, _ enSingular: String, _ enPlural: String) -> String {
    if SchoolLanguage.isEnglish {
        return "\(schoolNumber(count)) \(count == 1 ? enSingular : enPlural)"
    }
    return "\(schoolNumber(count)) \(faUnit)"
}
