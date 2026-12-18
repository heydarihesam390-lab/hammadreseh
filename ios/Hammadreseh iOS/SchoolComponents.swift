import SwiftUI
import UIKit

let schoolTint = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 0.67, green: 0.66, blue: 1, alpha: 1)
        : UIColor(red: 0.32, green: 0.29, blue: 0.82, alpha: 1)
})
let schoolCanvas = Color(uiColor: .systemGroupedBackground)
let schoolSurface = Color(uiColor: .secondarySystemGroupedBackground)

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
