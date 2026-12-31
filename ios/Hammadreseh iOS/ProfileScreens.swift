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
                        if let code = profile.classCode { Text(L("کلاس \(code)", "Class \(code)")).foregroundStyle(.secondary) }
                        if let username = store.username {
                            Text(L("نام کاربری: \(username)", "Username: \(username)"))
                                .font(.footnote).foregroundStyle(.secondary)
                                .environment(\.layoutDirection, .leftToRight)
                                .multilineTextAlignment(.leading)
                        }
                        if store.demo { Text(L("حساب نمونه • بدون اتصال به مدرسه", "Demo Account • Not connected to a school")).font(.footnote).foregroundStyle(.secondary) }
                    }
                }.padding(.vertical, 5)
            }
            Section(L("مدرسه", "School")) {
                NavigationLink(value: SchoolRoute.grades) { Label(L("کارنامه", "Report Card"), systemImage: "graduationcap") }
                NavigationLink(value: SchoolRoute.attendance) { Label(L("حضور و غیاب", "Attendance"), systemImage: "person.badge.clock") }
                NavigationLink(value: SchoolRoute.study) { Label(L("ثبت مطالعه", "Study"), systemImage: "list.bullet.clipboard") }
                NavigationLink(value: SchoolRoute.bulletins) { Label(L("اطلاعیه‌ها", "Announcements"), systemImage: "megaphone") }
            }
            Section(L("برنامه", "App")) {
                NavigationLink(value: SchoolRoute.settings) { Label(L("تنظیمات", "Settings"), systemImage: "gearshape") }
            }
            Section {
                Button(store.demo ? L("خروج از حالت نمونه", "Exit Demo Mode") : L("خروج از حساب", "Sign Out"), role: .destructive) { confirmExit = true }
            } footer: {
                Text(L("هم‌مدرسه برای آیفون • نسخهٔ دانش‌آموزی", "HamMadreseh for iPhone • Student Edition"))
            }
        }
        .navigationTitle(L("حساب کاربری", "Account"))
        .confirmationDialog(store.demo ? L("از حالت نمونه خارج می‌شوید؟", "Exit demo mode?") : L("از حساب مدرسه خارج می‌شوید؟", "Sign out of your school account?"), isPresented: $confirmExit, titleVisibility: .visible) {
            Button(L("خروج", "Sign Out"), role: .destructive) { store.signOut() }
            Button(L("انصراف", "Cancel"), role: .cancel) {}
        }
    }
}
