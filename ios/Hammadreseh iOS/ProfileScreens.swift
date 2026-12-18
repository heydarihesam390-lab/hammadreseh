import SwiftUI

struct ProfileScreen: View {
    @Environment(SchoolStore.self) private var store
    @AppStorage("school-appearance") private var appearance = "system"
    @State private var confirmExit = false
    let profile: SchoolProfile

    var body: some View {
        Form {
            Section {
                HStack(spacing: 14) {
                    SymbolTile(symbol: "person.crop.circle.fill", color: schoolTint, size: 54)
                    VStack(alignment: .leading, spacing: 6) {
                        Text(profile.fullName).font(.title3.bold())
                        if let code = profile.classCode { Text("کلاس \(code)").foregroundStyle(.secondary) }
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
            Section("ظاهر") {
                Picker("رنگ‌بندی", selection: $appearance) {
                    Text("مطابق سیستم").tag("system")
                    Text("روشن").tag("light")
                    Text("تیره").tag("dark")
                }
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
                                    .font(.subheadline.bold()).foregroundStyle(schoolTint)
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

struct StudyScreen: View {
    @Environment(SchoolStore.self) private var store
    @State private var showAdd = false
    @State private var removing: StudyEntry?

    var body: some View {
        let today = store.study.filter { SchoolCalendar.calendar.isDate($0.date, inSameDayAs: .now) }
        SchoolPage {
            VStack(alignment: .leading, spacing: 8) {
                Label("مطالعهٔ امروز", systemImage: "timer").font(.headline).foregroundStyle(schoolTint)
                Text("\(fa(today.reduce(0) { $0 + $1.minutes })) دقیقه").font(.title.bold())
                Text("زمان‌های ثبت‌شده فقط روی همین دستگاه نگه داشته می‌شوند.")
                    .font(.footnote).foregroundStyle(.secondary)
            }.schoolCard(padding: 20)
            SectionHeading(title: "گزارش مطالعه", action: "ثبت مطالعه", perform: { showAdd = true })
            if store.study.isEmpty {
                EmptyCard(title: "هنوز مطالعه‌ای اضافه نکرده‌اید", icon: "list.bullet.clipboard")
            } else {
                ForEach(store.study) { entry in
                    HStack {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(entry.subject).font(.headline)
                            Text(SchoolCalendar.label(entry.date, time: true)).font(.caption).foregroundStyle(.secondary)
                        }
                        Spacer()
                        Text("\(fa(entry.minutes)) دقیقه").font(.subheadline.bold())
                    }
                    .schoolCard()
                    .contextMenu { Button("حذف", systemImage: "trash", role: .destructive) { removing = entry } }
                    .accessibilityAction(named: Text("حذف")) { removing = entry }
                }
            }
        }
        .navigationTitle("مطالعه")
        .sheet(isPresented: $showAdd) { StudyForm() }
        .confirmationDialog("این زمان مطالعه حذف شود؟", isPresented: Binding(get: { removing != nil }, set: { if !$0 { removing = nil } }), titleVisibility: .visible, presenting: removing) { entry in
            Button("حذف", role: .destructive) { store.deleteStudy(entry.id); removing = nil }
            Button("انصراف", role: .cancel) { removing = nil }
        }
    }
}

private struct StudyForm: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(SchoolStore.self) private var store
    @State private var subject = ""
    @State private var minutes = 30
    var body: some View {
        NavigationStack {
            Form {
                TextField("نام درس", text: $subject)
                Stepper("مدت: \(fa(minutes)) دقیقه", value: $minutes, in: 5...240, step: 5)
            }
            .navigationTitle("ثبت مطالعه")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("انصراف") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("ذخیره") {
                        store.addStudy(subject: subject.trimmingCharacters(in: .whitespacesAndNewlines), minutes: minutes)
                        dismiss()
                    }.disabled(subject.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
        }.presentationDetents([.medium, .large])
    }
}
