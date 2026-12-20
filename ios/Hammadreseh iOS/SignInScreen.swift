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
                    Text("هم‌مدرسه").font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                    Text("برنامهٔ کلاس، تکالیف و کارنامه\nهمه در یک جا، کنار شما.")
                        .font(.title3).foregroundStyle(.secondary)
                }
                if store.configured {
                    VStack(alignment: .leading, spacing: 14) {
                        Text("ورود به حساب مدرسه").font(.headline)
                        VStack(alignment: .leading, spacing: 14) {
                            TextField("نام کاربری", text: $username)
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
                                        TextField("رمز عبور", text: $password)
                                    } else {
                                        SecureField("رمز عبور", text: $password)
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
                                .accessibilityLabel(revealed ? "پنهان کردن رمز" : "نمایش رمز")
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
                                        Text("در حال ورود…")
                                    }
                                } else {
                                    Text("ورود")
                                }
                            }
                            .frame(maxWidth: .infinity, minHeight: 36)
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(!ready)
                        .accessibilityIdentifier("school-sign-in")
                        if name.count > 0 && name.count < 3 {
                            Text("نام کاربری دست‌کم سه نویسه است.")
                                .font(.footnote).foregroundStyle(.secondary)
                        }
                    }.schoolCard()
                } else {
                    VStack(alignment: .leading, spacing: 8) {
                        Label("ورود به حساب مدرسه در دسترس نیست", systemImage: "exclamationmark.triangle")
                            .font(.headline)
                        Text(SchoolAPI.configurationProblem ?? "اتصال به سرویس مدرسه تنظیم نشده است.")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                        Text("تا رفع این مشکل می‌توانید نسخهٔ نمونه را ببینید.")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    .schoolCard()
                }
                Button { store.openDemo() } label: {
                    Label("مشاهدهٔ نسخهٔ نمونه", systemImage: "sparkles")
                        .frame(maxWidth: .infinity, minHeight: 34)
                }
                .buttonStyle(.bordered)
                .accessibilityIdentifier("open-demo")
                .disabled(store.busy)
                Text("نام کاربری و رمزی که مدرسه به شما داده است را وارد کنید. حالت نمونه از اطلاعات ساختگی استفاده می‌کند و به حساب مدرسه متصل نیست.")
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
                    Text("رمز اولیه‌ای که مدرسه به شما داده است بهتر است عوض شود تا حسابتان امن بماند. این کار اختیاری است.")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
                Section {
                    SecureField("رمز جدید", text: $password)
                        .textContentType(.newPassword)
                    SecureField("تکرار رمز جدید", text: $confirm)
                        .textContentType(.newPassword)
                } footer: {
                    if let error {
                        Text(error).foregroundStyle(.red)
                    } else {
                        Text("رمز باید دست‌کم \(fa(minimum)) نویسه باشد.")
                    }
                }
            }
            .navigationTitle("تغییر رمز عبور")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("بعداً") {
                        store.dismissPasswordSuggestion()
                        dismiss()
                    }
                    .disabled(busy)
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(busy ? "در حال ذخیره…" : "تغییر رمز") { submit() }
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
            error = "رمز باید دست‌کم \(fa(minimum)) نویسه باشد."
            return
        }
        guard password == confirm else {
            error = "دو رمز یکسان نیستند."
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
