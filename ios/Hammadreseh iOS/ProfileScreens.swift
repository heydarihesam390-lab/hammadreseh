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

struct GradesScreen: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint
    let grades: [Grade]
    var body: some View {
        let grouped = Dictionary(grouping: grades, by: \.subjectId)
        SchoolPage {
            if grades.isEmpty {
                EmptyCard(title: "هنوز نمره‌ای ثبت نشده", icon: "graduationcap")
            } else {
                ForEach(grouped.keys.sorted(), id: \.self) { key in
                    let subject = Subject.forID(key)
                    VStack(alignment: .leading, spacing: 11) {
                        Label(subject.name, systemImage: subject.symbol).font(.headline)
                        ForEach(grouped[key] ?? []) { grade in
                            Divider()
                            HStack {
                                VStack(alignment: .leading, spacing: 5) {
                                    Text(grade.title ?? "ارزشیابی")
                                    Text(SchoolCalendar.dayLabel(grade.givenOn)).font(.caption).foregroundStyle(.secondary)
                                }
                                Spacer(minLength: 8)
                                Text("\(score(grade.score)) از \(score(grade.max))")
                                    .font(.subheadline.bold()).foregroundStyle(tint)
                            }
                        }
                    }.schoolCard()
                }
            }
        }.navigationTitle("کارنامه").refreshable { await store.refresh() }
    }

    private func score(_ n: Double) -> String {
        n.formatted(.number.precision(.fractionLength(0...2)).locale(Locale(identifier: "fa_IR")))
    }
}

struct AttendanceScreen: View {
    @Environment(SchoolStore.self) private var store
    let records: [Attendance]
    var body: some View {
        SchoolPage {
            if records.isEmpty {
                EmptyCard(title: "غیبت یا تأخیری ثبت نشده", icon: "person.badge.clock")
            } else {
                ForEach(records) { item in
                    HStack(alignment: .top, spacing: 12) {
                        SymbolTile(symbol: item.kind == "late" ? "clock" : "calendar.badge.exclamationmark",
                                   color: item.kind == "late" || item.excused ? .orange : .red, size: 42)
                        VStack(alignment: .leading, spacing: 5) {
                            Text(item.title).font(.headline)
                            Text("\(SchoolCalendar.dayLabel(item.onDate)) • زنگ \(fa(item.period))")
                                .font(.subheadline).foregroundStyle(.secondary)
                            if let note = item.note, !note.isEmpty { Text(note) }
                        }
                    }.schoolCard()
                }
            }
        }.navigationTitle("حضور و غیاب").refreshable { await store.refresh() }
    }
}
