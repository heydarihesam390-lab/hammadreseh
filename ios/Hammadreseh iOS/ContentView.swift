import SwiftUI

struct ContentView: View {
    @State private var store = SchoolStore()
    @AppStorage("school-appearance") private var appearance = "system"
    @Environment(\.scenePhase) private var phase

    var body: some View {
        Group {
            if store.restoring {
                ProgressView("در حال آماده‌سازی هم‌مدرسه…")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(schoolCanvas.ignoresSafeArea())
            } else if let data = store.data {
                SchoolTabs(data: data)
                    .id(store.demo ? "demo" : "student")
            } else {
                SignInScreen()
            }
        }
        .environment(store)
        .environment(\.layoutDirection, .rightToLeft)
        .environment(\.locale, Locale(identifier: "fa_IR"))
        .preferredColorScheme(appearance == "dark" ? .dark : appearance == "light" ? .light : nil)
        .tint(schoolTint)
        .task { await store.restore() }
        .onChange(of: phase) { _, value in
            if value == .active, store.data != nil { Task { await store.refresh() } }
        }
    }
}

private struct SignInScreen: View {
    @Environment(SchoolStore.self) private var store
    @State private var username = ""
    @State private var password = ""
    @FocusState private var focus: Field?
    private enum Field { case username, password }

    var body: some View {
        SchoolPage {
            VStack(alignment: .leading, spacing: 24) {
                SymbolTile(symbol: "book.fill", color: schoolTint, size: 64)
                VStack(alignment: .leading, spacing: 8) {
                    Text("هم‌مدرسه").font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                    Text("برنامهٔ کلاس، تکالیف و کارنامه\nهمه در یک جا، کنار شما.")
                        .font(.title3).foregroundStyle(.secondary)
                }
                if store.configured {
                    VStack(alignment: .leading, spacing: 16) {
                        Text("ورود به حساب مدرسه").font(.headline)
                        TextField("نام کاربری", text: $username)
                            .textContentType(.username)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .keyboardType(.asciiCapable)
                            .focused($focus, equals: .username)
                            .submitLabel(.next)
                            .onSubmit { focus = .password }
                        Divider()
                        SecureField("رمز عبور", text: $password)
                            .textContentType(.password)
                            .focused($focus, equals: .password)
                            .submitLabel(.go)
                            .onSubmit(signIn)
                        Button(action: signIn) {
                            Group {
                                if store.busy { ProgressView().tint(.white) }
                                else { Text("ورود") }
                            }.frame(maxWidth: .infinity, minHeight: 36)
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(username.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || password.isEmpty || store.busy)
                    }.schoolCard()
                } else {
                    Label("اتصال به حساب مدرسه هنوز تنظیم نشده است.", systemImage: "info.circle")
                        .foregroundStyle(.secondary).schoolCard()
                }
                if let issue = store.issue {
                    Label(issue, systemImage: "exclamationmark.circle")
                        .font(.subheadline).foregroundStyle(.red)
                }
                Button { store.openDemo() } label: {
                    Label("مشاهدهٔ نسخهٔ نمونه", systemImage: "sparkles")
                        .frame(maxWidth: .infinity, minHeight: 34)
                }
                .buttonStyle(.bordered)
                .accessibilityIdentifier("open-demo")
                .disabled(store.busy)
                Text("حالت نمونه از اطلاعات ساختگی استفاده می‌کند و به حساب مدرسه متصل نیست.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .padding(.top, 32)
        }
        .scrollDismissesKeyboard(.interactively)
    }

    private func signIn() {
        guard !username.isEmpty, !password.isEmpty, !store.busy else { return }
        focus = nil
        let value = password
        password = ""
        Task { await store.login(username, value) }
    }
}

private enum SchoolTab: Hashable { case home, schedule, homework, profile }
enum SchoolRoute: Hashable { case grades, attendance, study, bulletins, assignment(String), bulletin(String) }

private struct SchoolTabs: View {
    @Environment(SchoolStore.self) private var store
    @State private var tab: SchoolTab = .home
    @State private var homePath: [SchoolRoute] = []
    @State private var homeworkPath: [SchoolRoute] = []
    @State private var profilePath: [SchoolRoute] = []
    let data: SchoolData

    var body: some View {
        TabView(selection: $tab) {
            Tab("خانه", systemImage: "house", value: .home) {
                NavigationStack(path: $homePath) {
                    HomeScreen(data: data, openSchedule: { tab = .schedule }, openHomework: {
                        homeworkPath = []
                        tab = .homework
                    })
                    .schoolRoutes(data)
                }
            }
            Tab("برنامه", systemImage: "calendar", value: .schedule) {
                NavigationStack { ScheduleScreen(data: data) }
            }
            Tab("تکالیف", systemImage: "checklist", value: .homework) {
                NavigationStack(path: $homeworkPath) {
                    HomeworkScreen(assignments: data.assignments).schoolRoutes(data)
                }
            }
            .badge(data.assignments.filter { $0.dueAt <= .now && !store.completed.contains($0.id) }.count)
            Tab("حساب کاربری", systemImage: "person.crop.circle", value: .profile) {
                NavigationStack(path: $profilePath) {
                    ProfileScreen(profile: data.profile).schoolRoutes(data)
                }
            }
        }
        .tabViewStyle(.tabBarOnly)
        .alert("هم‌مدرسه", isPresented: Binding(get: { store.issue != nil }, set: { if !$0 { store.issue = nil } })) {
            Button("باشه", role: .cancel) {}
        } message: {
            Text(store.issue ?? "")
        }
    }
}

private extension View {
    func schoolRoutes(_ data: SchoolData) -> some View {
        navigationDestination(for: SchoolRoute.self) { route in
            switch route {
            case .grades: GradesScreen(grades: data.grades)
            case .attendance: AttendanceScreen(records: data.attendance)
            case .study: StudyScreen()
            case .bulletins: BulletinScreen(bulletins: data.bulletins)
            case let .assignment(id):
                if let item = data.assignments.first(where: { $0.id == id }) { AssignmentScreen(item: item) }
                else { ContentUnavailableView("تکلیف پیدا نشد", systemImage: "checklist") }
            case let .bulletin(id):
                if let item = data.bulletins.first(where: { $0.id == id }) { BulletinDetail(item: item) }
                else { ContentUnavailableView("اطلاعیه پیدا نشد", systemImage: "megaphone") }
            }
        }
    }
}

#Preview { ContentView() }
