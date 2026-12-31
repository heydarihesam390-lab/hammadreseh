import SwiftUI

struct SettingsScreen: View {
    @Environment(SchoolStore.self) private var store
    @AppStorage("school-language") private var language = SchoolLanguage.fa.rawValue
    @AppStorage("school-appearance") private var appearance = "system"
    @AppStorage("school-text-size") private var textSize = "system"
    @AppStorage(SchoolReminder.enabledKey) private var remindersOn = true
    @AppStorage(SchoolExamReminder.enabledKey) private var examRemindersOn = true
    @AppStorage(SchoolReminder.minuteKey) private var reminderMinute = 16 * 60

    var body: some View {
        Form {
            Section {
                Picker(L("زبان", "Language"), selection: $language) {
                    Text(L("فارسی", "Persian")).tag(SchoolLanguage.fa.rawValue)
                    Text(L("انگلیسی", "English")).tag(SchoolLanguage.en.rawValue)
                    Text(L("مطابق دستگاه", "Match Device")).tag(SchoolLanguage.system.rawValue)
                }
            } header: {
                Text(L("زبان", "Language"))
            } footer: {
                Text(L("با انتخاب انگلیسی، همهٔ متن‌های برنامه و ویجت انگلیسی می‌شوند و چیدمان چپ‌به‌راست می‌شود. داده‌هایی که از مدرسه می‌آیند ترجمه نمی‌شوند.",
                       "In English, all app and widget text is shown in English with a left-to-right layout. Data that comes from the school is not translated."))
            }

            Section {
                Picker(L("ظاهر", "Appearance"), selection: $appearance) {
                    Text(L("سیستم", "System")).tag("system")
                    Text(L("روشن", "Light")).tag("light")
                    Text(L("تیره", "Dark")).tag("dark")
                }
                .pickerStyle(.segmented)
            } header: {
                Text(L("ظاهر", "Appearance"))
            } footer: {
                Text(L("«سیستم» از تنظیم روشن و تاریک آیفون پیروی می‌کند.", "“System” follows the iPhone’s light and dark setting."))
            }

            Section {
                HStack(spacing: 12) {
                    Circle()
                        .fill(SchoolAccents.fixed)
                        .frame(width: 26, height: 26)
                        .accessibilityHidden(true)
                    Text(L("رنگ برنامه", "App Color"))
                    Spacer(minLength: 0)
                    Text(L("نیلی", "Indigo"))
                        .foregroundStyle(.secondary)
                }
            } header: {
                Text(L("رنگ", "Color"))
            } footer: {
                Text(L("رنگ برنامه ثابت و نیلی است و روی همهٔ صفحه‌ها و دکمه‌ها اعمال می‌شود.", "The app color is fixed to indigo and applies to every screen and button."))
            }

            Section {
                Picker(L("اندازهٔ متن", "Text Size"), selection: $textSize) {
                    ForEach(SchoolTextSize.allCases) { option in
                        Text(option.title).tag(option.rawValue)
                    }
                }
            } header: {
                Text(L("اندازهٔ متن", "Text Size"))
            } footer: {
                Text(L("متن همهٔ صفحه‌ها با این اندازه نمایش داده می‌شود. «مطابق سیستم» اندازهٔ متن آیفون را دنبال می‌کند.",
                       "Text across the app uses this size. “System” follows the iPhone’s text size."))
            }

            Section {
                Toggle(L("یادآوری تکالیف", "Homework Reminders"), isOn: $remindersOn)
                Toggle(L("یادآوری امتحان‌ها", "Exam Reminders"), isOn: $examRemindersOn)
                if remindersOn || examRemindersOn {
                    DatePicker(L("ساعت یادآوری", "Reminder Time"), selection: reminderTime, displayedComponents: .hourAndMinute)
                }
            } header: {
                Text(L("یادآوری", "Reminders"))
            } footer: {
                Text(store.demo
                     ? L("در حالت نمونه یادآوری تنظیم نمی‌شود؛ با حساب مدرسه، یک روز پیش از مهلت هر تکلیف و یک روز پیش از هر امتحان در ساعت انتخابی، و یک ساعت پیش از شروع امتحان یادآوری می‌رسد.",
                         "Reminders are not set in demo mode; with a school account, one arrives at the chosen hour one day before each homework deadline and one day before each exam, and one hour before an exam starts.")
                     : L("یک روز پیش از مهلت هر تکلیف و یک روز پیش از هر امتحان، در ساعت انتخابی، و یک ساعت پیش از شروع امتحان روی همین آیفون یادآوری می‌رسد. امتحانی که ساعتش هنوز اعلام نشده فقط یادآوری روز قبل را دارد.",
                         "A reminder arrives on this iPhone at the chosen hour one day before each homework deadline and one day before each exam, and one hour before an exam starts. An exam without a published time only gets the day-before reminder."))
            }

            Section {
                LabeledContent(L("برنامه", "App"), value: L("هم‌مدرسه برای آیفون", "HamMadreseh for iPhone"))
                LabeledContent(L("نسخه", "Version"), value: version)
                LabeledContent(L("سازنده", "Developer"), value: L("حسام حیدری", "Hesam Heydari"))
            } header: {
                Text(L("درباره", "About"))
            }

            Section {
                Text(L("هم‌مدرسه اثری اختصاصی است و همهٔ حقوق مالکیت فکری آن برای صاحب اثر محفوظ می‌ماند. استفاده، نسخه‌برداری، بازتولید، انتشار یا ساخت اثر مشتق، تمام یا جزئ، بدون اجازهٔ کتبی پیشین ممنوع است.",
                       "HamMadreseh is a proprietary work and all intellectual property rights are reserved for its author. Use, copying, reproduction, distribution, or creating derivative works, in whole or in part, without prior written permission is prohibited."))
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            } header: {
                Text(L("کپی‌رایت", "Copyright"))
            } footer: {
                Text(L("© ۲۰۲۶ حسام حیدری. همهٔ حقوق محفوظ است.", "© 2026 Hesam Heydari. All rights reserved."))
            }
        }
        .navigationTitle(L("تنظیمات", "Settings"))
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
