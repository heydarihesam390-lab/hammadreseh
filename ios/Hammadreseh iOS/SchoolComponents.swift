import SwiftUI
import UIKit

let schoolCanvas = Color(uiColor: .systemGroupedBackground)
let schoolSurface = Color(uiColor: .secondarySystemGroupedBackground)

/// The accent colour, chosen in Settings from the iOS system palette.
/// It lives in the environment so every screen picks a change up at once.
enum SchoolAccents {
    struct Option: Identifiable {
        let id: String
        let name: String
        let base: UIColor
    }

    static let all: [Option] = [
        Option(id: "indigo", name: "نیلی", base: .systemIndigo),
        Option(id: "blue", name: "آبی", base: .systemBlue),
        Option(id: "teal", name: "سبزآبی", base: .systemTeal),
        Option(id: "mint", name: "نعنایی", base: .systemMint),
        Option(id: "green", name: "سبز", base: .systemGreen),
        Option(id: "orange", name: "نارنجی", base: .systemOrange),
        Option(id: "pink", name: "صورتی", base: .systemPink),
        Option(id: "purple", name: "بنفش", base: .systemPurple),
        Option(id: "red", name: "قرمز", base: .systemRed),
        Option(id: "brown", name: "قهوه‌ای", base: .systemBrown)
    ]

    static func color(_ id: String) -> Color {
        guard let option = all.first(where: { $0.id == id }) else { return Color(uiColor: .systemIndigo) }
        return Color(uiColor: UIColor { traits in
            let base = option.base.resolvedColor(with: traits)
            return traits.userInterfaceStyle == .dark ? base.lightened(0.3) : base
        })
    }

    static func name(_ id: String) -> String {
        all.first { $0.id == id }?.name ?? "نیلی"
    }
}

private extension UIColor {
    /// Lifts a fill colour so it stays readable as text on a dark background.
    func lightened(_ amount: CGFloat) -> UIColor {
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 0
        guard getRed(&red, green: &green, blue: &blue, alpha: &alpha) else { return self }
        return UIColor(red: red + (1 - red) * amount,
                       green: green + (1 - green) * amount,
                       blue: blue + (1 - blue) * amount,
                       alpha: alpha)
    }
}

private struct SchoolTintKey: EnvironmentKey {
    static let defaultValue = Color(uiColor: .systemIndigo)
}

extension EnvironmentValues {
    var schoolTint: Color {
        get { self[SchoolTintKey.self] }
        set { self[SchoolTintKey.self] = newValue }
    }
}

/// The text size chosen in Settings; `system` follows Dynamic Type.
enum SchoolTextSize: String, CaseIterable, Identifiable {
    case system, small, normal, large, larger

    init(key: String) { self = SchoolTextSize(rawValue: key) ?? .system }

    var id: String { rawValue }

    var title: String {
        switch self {
        case .system: "مطابق سیستم"
        case .small: "کوچک"
        case .normal: "معمولی"
        case .large: "بزرگ"
        case .larger: "بزرگ‌تر"
        }
    }

    /// A single size, expressed as a range so the modifier is always applied and the
    /// view tree keeps its identity: no navigation or scroll state is lost on a change.
    var range: ClosedRange<DynamicTypeSize> {
        switch self {
        case .system: DynamicTypeSize.xSmall...DynamicTypeSize.accessibility5
        case .small: .small...DynamicTypeSize.small
        case .normal: .large...DynamicTypeSize.large
        case .large: .xLarge...DynamicTypeSize.xLarge
        case .larger: .xxLarge...DynamicTypeSize.xxLarge
        }
    }
}

extension View {
    func schoolTextSize(_ key: String) -> some View {
        dynamicTypeSize(SchoolTextSize(key: key).range)
    }
}

struct SchoolPage<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) { content }
                .frame(maxWidth: 680)
                .padding(.horizontal, 18)
                .padding(.vertical, 16)
                .frame(maxWidth: .infinity)
        }
        .background(schoolCanvas.ignoresSafeArea())
    }
}

extension View {
    func schoolCard(padding: CGFloat = 16) -> some View {
        self.padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(schoolSurface, in: .rect(cornerRadius: 24))
    }
}

struct SymbolTile: View {
    let symbol: String
    let color: Color
    var size: CGFloat = 48
    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: size * 0.42, weight: .semibold))
            .foregroundStyle(color)
            .frame(width: size, height: size)
            .background(color.opacity(0.15), in: .rect(cornerRadius: size * 0.27))
            .accessibilityHidden(true)
    }
}

struct SectionHeading: View {
    let title: String
    var action: String? = nil
    var perform: (() -> Void)? = nil
    var body: some View {
        HStack {
            Text(title).font(.title3.bold()).accessibilityAddTraits(.isHeader)
            Spacer()
            if let action, let perform {
                Button(action, action: perform).font(.subheadline.weight(.semibold))
                    .frame(minHeight: 44)
            }
        }
    }
}

struct EmptyCard: View {
    let title: String
    let icon: String
    var detail: String = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label(title, systemImage: icon).font(.headline)
            if !detail.isEmpty { Text(detail).font(.subheadline).foregroundStyle(.secondary) }
        }
        .schoolCard()
    }
}

/// Shown at the top of the app while the screen shows school data saved on the device.
struct OfflineBanner: View {
    let date: Date
    private var updated: String { SchoolCalendar.label(date, time: true) }

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: "wifi.slash")
                .font(.footnote.weight(.semibold))
                .accessibilityHidden(true)
            Text("بدون اتصال • آخرین به‌روزرسانی \(updated)")
                .font(.footnote.weight(.semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
            Spacer(minLength: 0)
        }
        .foregroundStyle(.primary)
        .padding(.horizontal, 16)
        .padding(.vertical, 9)
        .frame(maxWidth: .infinity)
        .background(Color(uiColor: .secondarySystemGroupedBackground))
        .overlay(alignment: .bottom) { Divider() }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("بدون اتصال. آخرین به‌روزرسانی \(updated)")
    }
}
