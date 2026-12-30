import SwiftUI

struct SettingsScreen: View {
    @Environment(SchoolStore.self) private var store
    @AppStorage("school-appearance") private var appearance = "system"
    @AppStorage("school-text-size") private var textSize = "system"
    @AppStorage(SchoolReminder.enabledKey) private var remindersOn = true
    @AppStorage(SchoolExamReminder.enabledKey) private var examRemindersOn = true
    @AppStorage(SchoolReminder.minuteKey) private var reminderMinute = 16 * 60

    var body: some View {
        Form {
            Section {
                Picker("ظاهر", selection: $appearance) {
                    Text("سیستم").tag("system")
                    Text("روشن").tag("light")
                    Text("تیره").tag("dark")
                }
                .pickerStyle(.segmented)
            } header: {
                Text("ظاهر")
            } footer: {
                Text("«سیستم» از تنظیم روشن و تاریک آیفون پیروی می‌کند.")
            }

            Section {
                HStack(spacing: 12) {
                    Circle()
                        .fill(SchoolAccents.fixed)
                        .frame(width: 26, height: 26)
                        .accessibilityHidden(true)
                    Text("رنگ برنامه")
                    Spacer(minLength: 0)
                    Text("نیلی")
                        .foregroundStyle(.secondary)
                }
            } header: {
                Text("رنگ")
            } footer: {
                Text("رنگ برنامه ثابت و نیلی است و روی همهٔ صفحه‌ها و دکمه‌ها اعمال می‌شود.")
            }

            Section {
                Picker("اندازهٔ متن", selection: $textSize) {
                    ForEach(SchoolTextSize.allCases) { option in
                        Text(option.title).tag(option.rawValue)
                    }
                }
            } header: {
                Text("اندازهٔ متن")
            } footer: {
                Text("متن همهٔ صفحه‌ها با این اندازه نمایش داده می‌شود. «مطابق سیستم» اندازهٔ متن آیفون را دنبال می‌کند.")
            }

            Section {
                Toggle("یادآوری تکالیف", isOn: $remindersOn)
                Toggle("یادآوری امتحان‌ها", isOn: $examRemindersOn)
                if remindersOn || examRemindersOn {
                    DatePicker("ساعت یادآوری", selection: reminderTime, displayedComponents: .hourAndMinute)
                }
            } header: {
                Text("یادآوری")
            } footer: {
                Text(store.demo
                     ? "در حالت نمونه یادآوری تنظیم نمی‌شود؛ با حساب مدرسه، یک روز پیش از مهلت هر تکلیف و یک روز پیش از هر امتحان در ساعت انتخابی، و یک ساعت پیش از شروع امتحان یادآوری می‌رسد."
                     : "یک روز پیش از مهلت هر تکلیف و یک روز پیش از هر امتحان، در ساعت انتخابی، و یک ساعت پیش از شروع امتحان روی همین آیفون یادآوری می‌رسد. امتحانی که ساعتش هنوز اعلام نشده فقط یادآوری روز قبل را دارد.")
            }

            Section {
                LabeledContent("برنامه", value: "هم‌مدرسه برای آیفون")
                LabeledContent("نسخه", value: version)
                LabeledContent("سازنده", value: "حسام حیدری")
            } header: {
                Text("درباره")
            }

            Section {
                Text("هم‌مدرسه اثری اختصاصی است و همهٔ حقوق مالکیت فکری آن برای صاحب اثر محفوظ می‌ماند. استفاده، نسخه‌برداری، بازتولید، انتشار یا ساخت اثر مشتق، تمام یا جزئ، بدون اجازهٔ کتبی پیشین ممنوع است.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            } header: {
                Text("کپی‌رایت")
            } footer: {
                Text("© ۲۰۲۶ حسام حیدری. همهٔ حقوق محفوظ است.")
            }
        }
        .navigationTitle("تنظیمات")
        .navigationBarTitleDisplayMode(.inline)
        .onChange(of: remindersOn) { _, _ in Task { await store.refreshReminders() } }
        .onChange(of: examRemindersOn) { _, _ in Task { await store.refreshReminders() } }
        .onChange(of: reminderMinute) { _, _ in Task { await store.refreshReminders() } }
    }

    private var reminderTime: Binding<Date> {
        Binding(
            get: {
                var calendar = Calendar(identifier: .gregorian)
                calendar.timeZone = SchoolCalendar.tehran
                var components = DateComponents()
                components.hour = reminderMinute / 60
                components.minute = reminderMinute % 60
                return calendar.date(from: components) ?? .now
            },
            set: { date in
                var calendar = Calendar(identifier: .gregorian)
                calendar.timeZone = SchoolCalendar.tehran
                let parts = calendar.dateComponents([.hour, .minute], from: date)
                reminderMinute = (parts.hour ?? 16) * 60 + (parts.minute ?? 0)
            }
        )
    }

    private var version: String {
        let short = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"
        let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "1"
        return "\(fa(short)) (\(fa(build)))"
    }
}
