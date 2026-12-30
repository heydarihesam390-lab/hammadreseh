import SwiftUI

struct ProfileScreen: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint
    @State private var confirmExit = false
    let profile: SchoolProfile

    var body: some View {
        Form {
            Section {
                HStack(spacing: 14) {
                    SymbolTile(symbol: "person.crop.circle.fill", color: tint, size: 54)
                    VStack(alignment: .leading, spacing: 6) {
                        Text(profile.fullName).font(.title3.bold())
                        if let code = profile.classCode { Text("کلاس \(code)").foregroundStyle(.secondary) }
                        if let username = store.username {
                            Text("نام کاربری: \(username)")
                                .font(.footnote).foregroundStyle(.secondary)
                                .environment(\.layoutDirection, .leftToRight)
                                .multilineTextAlignment(.leading)
                        }
                        if store.demo { Text("حساب نمونه • بدون اتصال به مدرسه").font(.footnote).foregroundStyle(.secondary) }
                    }
                }.padding(.vertical, 5)
            }
            Section("مدرسه") {
                NavigationLink(value: SchoolRoute.grades) { Label("کارنامه", systemImage: "graduationcap") }
                NavigationLink(value: SchoolRoute.attendance) { Label("حضور و غیاب", systemImage: "person.badge.clock") }
                NavigationLink(value: SchoolRoute.study) { Label("ثبت مطالعه", systemImage: "list.bullet.clipboard") }
                NavigationLink(value: SchoolRoute.bulletins) { Label("اطلاعیه‌ها", systemImage: "megaphone") }
            }
            Section("برنامه") {
                NavigationLink(value: SchoolRoute.settings) { Label("تنظیمات", systemImage: "gearshape") }
            }
            Section {
                Button(store.demo ? "خروج از حالت نمونه" : "خروج از حساب", role: .destructive) { confirmExit = true }
            } footer: {
                Text("هم‌مدرسه برای آیفون • نسخهٔ دانش‌آموزی")
            }
        }
        .navigationTitle("حساب کاربری")
        .confirmationDialog(store.demo ? "از حالت نمونه خارج می‌شوید؟" : "از حساب مدرسه خارج می‌شوید؟", isPresented: $confirmExit, titleVisibility: .visible) {
            Button("خروج", role: .destructive) { store.signOut() }
            Button("انصراف", role: .cancel) {}
        }
    }
}

