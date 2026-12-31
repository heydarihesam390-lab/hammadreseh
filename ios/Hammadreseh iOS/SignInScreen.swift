import SwiftUI

struct SignInScreen: View {
    @Environment(SchoolStore.self) private var store
    @Environment(\.schoolTint) private var tint
    @State private var username = ""
    @State private var password = ""
    @State private var revealed = false
    @FocusState private var focus: Field?
    private enum Field { case username, password }

    private var name: String { username.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var ready: Bool { name.count >= 3 && !password.isEmpty && !store.busy }

    var body: some View {
        SchoolPage {
            VStack(alignment: .leading, spacing: 24) {
                SymbolTile(symbol: "book.fill", color: tint, size: 64)
                VStack(alignment: .leading, spacing: 8) {
                    Text(L("هم‌مدرسه", "HamMadreseh")).font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                    Text(L("برنامهٔ کلاس، تکالیف و کارنامه\nهمه در یک جا، کنار شما.",
                           "Your class schedule, homework and report card,\nall in one place with you."))
                        .font(.title3).foregroundStyle(.secondary)
                }
                if store.configured {
                    VStack(alignment: .leading, spacing: 14) {
                        Text(L("ورود به حساب مدرسه", "Sign In to Your School Account")).font(.headline)
                        VStack(alignment: .leading, spacing: 14) {
                            TextField(L("نام کاربری", "Username"), text: $username)
                                .textContentType(.username)
                                .textInputAutocapitalization(.never)
                                .autocorrectionDisabled()
                                .keyboardType(.asciiCapable)
                                .environment(\.layoutDirection, .leftToRight)
                                .focused($focus, equals: .username)
                                .submitLabel(.next)
                                .onSubmit { focus = .password }
                                .onChange(of: username) { _, value in
                                    let cleaned = String(value.lowercased().filter { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "_") }.prefix(32))
                                    if cleaned != value { username = cleaned }
                                }
                                .accessibilityIdentifier("school-username")
                            Divider()
                            HStack(spacing: 8) {
                                Group {
                                    if revealed {
                                        TextField(L("رمز عبور", "Password"), text: $password)
                                    } else {
                                        SecureField(L("رمز عبور", "Password"), text: $password)
                                    }
                                }
                                .textContentType(.password)
                                .textInputAutocapitalization(.never)
                                .autocorrectionDisabled()
                                .focused($focus, equals: .password)
                                .submitLabel(.go)
                                .onSubmit(signIn)
                                .accessibilityIdentifier("school-password")
                                Button {
                                    revealed.toggle()
                                } label: {
                                    Image(systemName: revealed ? "eye.slash" : "eye")
                                        .frame(width: 44, height: 44)
                                        .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .foregroundStyle(.secondary)
                                .accessibilityLabel(revealed ? L("پنهان کردن رمز", "Hide Password") : L("نمایش رمز", "Show Password"))
                            }
                        }
                        if let issue = store.issue {
                            Label(issue, systemImage: "exclamationmark.circle.fill")
                                .font(.subheadline)
                                .foregroundStyle(.red)
                                .accessibilityAddTraits(.isStaticText)
                        }
                        Button(action: signIn) {
                            Group {
                                if store.busy {
                                    HStack(spacing: 8) {
                                        ProgressView().tint(.white)
                                        Text(L("در حال ورود…", "Signing In…"))
                                    }
                                } else {
                                    Text(L("ورود", "Sign In"))
                                }
                            }
                            .frame(maxWidth: .infinity, minHeight: 36)
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(!ready)
                        .accessibilityIdentifier("school-sign-in")
                        if name.count > 0 && name.count < 3 {
                            Text(L("نام کاربری دست‌کم سه نویسه است.", "Username must be at least three characters."))
                                .font(.footnote).foregroundStyle(.secondary)
                        }
                    }.schoolCard()
                } else {
                    VStack(alignment: .leading, spacing: 8) {
                        Label(L("ورود به حساب مدرسه در دسترس نیست", "School account sign-in unavailable"), systemImage: "exclamationmark.triangle")
                            .font(.headline)
                        Text(SchoolAPI.configurationProblem ?? L("اتصال به سرویس مدرسه تنظیم نشده است.", "The school service connection is not configured."))
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                        Text(L("تا رفع این مشکل می‌توانید نسخهٔ نمونه را ببینید.", "Until this is fixed, you can open the demo version."))
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    .schoolCard()
                }
                Button { store.openDemo() } label: {
                    Label(L("مشاهدهٔ نسخهٔ نمونه", "View Demo"), systemImage: "sparkles")
                        .frame(maxWidth: .infinity, minHeight: 34)
                }
                .buttonStyle(.bordered)
                .accessibilityIdentifier("open-demo")
                .disabled(store.busy)
                Text(L("نام کاربری و رمزی که مدرسه به شما داده است را وارد کنید. حالت نمونه از اطلاعات ساختگی استفاده می‌کند و به حساب مدرسه متصل نیست.",
                       "Enter the username and password your school gave you. Demo mode uses fictional data and is not connected to a school account."))
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .padding(.top, 32)
        }
        .scrollDismissesKeyboard(.interactively)
    }

    private func signIn() {
        guard ready else { return }
        focus = nil
        let value = password
        password = ""
        Task { await store.login(name, value) }
    }
}

/// Shown once when the school created the account with a first password.
struct ChangePasswordSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(SchoolStore.self) private var store
    @State private var password = ""
    @State private var confirm = ""
    @State private var error: String?
    @State private var busy = false

    private let minimum = 8

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Text(L("رمز اولیه‌ای که مدرسه به شما داده است بهتر است عوض شود تا حسابتان امن بماند. این کار اختیاری است.",
                           "It is best to change the initial password your school gave you to keep your account safe. This is optional."))
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
                Section {
                    SecureField(L("رمز جدید", "New Password"), text: $password)
                        .textContentType(.newPassword)
                    SecureField(L("تکرار رمز جدید", "Confirm New Password"), text: $confirm)
                        .textContentType(.newPassword)
                } footer: {
                    if let error {
                        Text(error).foregroundStyle(.red)
                    } else {
                        Text(L("رمز باید دست‌کم \(fa(minimum)) نویسه باشد.", "Password must be at least \(fa(minimum)) characters."))
                    }
                }
            }
            .navigationTitle(L("تغییر رمز عبور", "Change Password"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(L("بعداً", "Later")) {
                        store.dismissPasswordSuggestion()
                        dismiss()
                    }
                    .disabled(busy)
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(busy ? L("در حال ذخیره…", "Saving…") : L("تغییر رمز", "Change Password")) { submit() }
                        .disabled(busy)
                }
            }
            .interactiveDismissDisabled(busy)
        }
        .presentationDetents([.medium, .large])
    }

    private func submit() {
        guard !busy else { return }
        guard password.count >= minimum else {
            error = L("رمز باید دست‌کم \(fa(minimum)) نویسه باشد.", "Password must be at least \(fa(minimum)) characters.")
            return
        }
        guard password == confirm else {
            error = L("دو رمز یکسان نیستند.", "The passwords do not match.")
            return
        }
        error = nil
        busy = true
        Task {
            let failure = await store.changePassword(password)
            busy = false
            if let failure {
                error = failure
            } else {
                dismiss()
            }
        }
    }
}
