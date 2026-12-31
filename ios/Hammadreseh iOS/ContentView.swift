import SwiftUI

struct ContentView: View {
    @State private var store = SchoolStore()
    @AppStorage("school-appearance") private var appearance = "system"
    @AppStorage("school-text-size") private var textSize = "system"
    @AppStorage("school-language") private var language = SchoolLanguage.fa.rawValue
    @Environment(\.scenePhase) private var phase

    var body: some View {
        Group {
            if store.restoring {
                ProgressView(L("در حال آماده‌سازی هم‌مدرسه…", "Preparing HamMadreseh…"))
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
        .environment(\.layoutDirection, SchoolLanguage.isEnglish ? .leftToRight : .rightToLeft)
        .environment(\.locale, SchoolLanguage.locale)
        .environment(\.schoolTint, SchoolAccents.fixed)
        .schoolTextSize(textSize)
        .preferredColorScheme(appearance == "dark" ? .dark : appearance == "light" ? .light : nil)
        .tint(SchoolAccents.fixed)
        .task {
            SchoolLanguage.store(SchoolLanguage(rawValue: language) ?? .fa)
            await store.restore()
        }
        .onChange(of: language) { _, value in
            SchoolLanguage.store(SchoolLanguage(rawValue: value) ?? .fa)
            WidgetSync.reload()
            Task { await store.refreshReminders() }
        }
        .sheet(isPresented: Binding(get: { store.suggestPasswordChange }, set: { if !$0 { store.dismissPasswordSuggestion() } })) {
            ChangePasswordSheet()
        }
        .onChange(of: phase) { _, value in
            if value == .active, store.data != nil { Task { await store.refresh() } }
        }
        .onOpenURL { openWidgetLink($0) }
    }

    /// Opens the page the widget asked for: hammadreseh://schedule?day=0&subject=math
    private func openWidgetLink(_ url: URL) {
        guard url.scheme?.lowercased() == "hammadreseh", url.host?.lowercased() == "schedule" else { return }
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        let day = items.first { $0.name == "day" }?.value.flatMap(Int.init)
        let subject = items.first { $0.name == "subject" }?.value
        if let day, let subject, !subject.isEmpty {
            ShortcutRouter.shared.openLesson(day: day, subjectId: subject)
        } else {
            ShortcutRouter.shared.open(.schedule)
        }
    }
}

private enum SchoolTab: Hashable { case home, schedule, homework, profile }
enum SchoolRoute: Hashable { case grades, attendance, study, bulletins, points, settings, requests, exams, search, advisor, assignment(String), bulletin(String) }

private struct SchoolTabs: View {
    @Environment(SchoolStore.self) private var store
    @State private var tab: SchoolTab = .home
    @State private var homePath: [SchoolRoute] = []
    @State private var homeworkPath: [SchoolRoute] = []
    @State private var profilePath: [SchoolRoute] = []
    let data: SchoolData

    var body: some View {
        TabView(selection: $tab) {
            Tab(L("خانه", "Home"), systemImage: "house", value: .home) {
                NavigationStack(path: $homePath) {
                    HomeScreen(data: data, openSchedule: { tab = .schedule }, openHomework: {
                        homeworkPath = []
                        tab = .homework
                    }, openBulletins: {
                        homePath.append(.bulletins)
                    })
                    .schoolRoutes(data)
                }
            }
            Tab(L("برنامه", "Schedule"), systemImage: "calendar", value: .schedule) {
                NavigationStack { ScheduleScreen(data: data) }
            }
            Tab(L("تکالیف", "Homework"), systemImage: "checklist", value: .homework) {
                NavigationStack(path: $homeworkPath) {
                    HomeworkScreen(assignments: data.assignments).schoolRoutes(data)
                }
            }
            .badge(data.assignments.filter { $0.dueAt <= .now && !store.completed.contains($0.id) }.count)
            Tab(L("حساب کاربری", "Account"), systemImage: "person.crop.circle", value: .profile) {
                NavigationStack(path: $profilePath) {
                    ProfileScreen(profile: data.profile).schoolRoutes(data)
                }
            }
        }
        .tabViewStyle(.tabBarOnly)
        .safeAreaInset(edge: .top, spacing: 0) {
            if store.usingCache, let updated = store.cacheDate {
                OfflineBanner(date: updated)
                    .transition(.move(edge: .top).combined(with: .opacity))
            }
        }
        .animation(.snappy, value: store.usingCache)
        .onReceive(NotificationCenter.default.publisher(for: .schoolShortcut)) { _ in openRequestedPage() }
        .onAppear { openRequestedPage() }
        .alert(L("هم‌مدرسه", "HamMadreseh"), isPresented: Binding(get: { store.issue != nil }, set: { if !$0 { store.issue = nil } })) {
            Button(L("باشه", "OK"), role: .cancel) {}
        } message: {
            Text(store.issue ?? "")
        }
    }

    /// Switches to the page a shortcut asked for when it opens the app.
    private func openRequestedPage() {
        guard let page = ShortcutRouter.shared.page else { return }
        ShortcutRouter.shared.take(page)
        switch page {
        case .schedule:
            tab = .schedule
        case .homework:
            homeworkPath = []
            tab = .homework
        }
    }
}

private extension View {
    func schoolRoutes(_ data: SchoolData) -> some View {
        navigationDestination(for: SchoolRoute.self) { route in
            switch route {
            case .grades: GradesScreen(data: data)
            case .attendance: AttendanceScreen(data: data)
            case .study: StudyScreen()
            case .bulletins: BulletinScreen(bulletins: data.bulletins)
            case .points: PointsScreen(data: data)
            case .settings: SettingsScreen()
            case .requests: RequestsScreen()
            case .exams: ExamScreen(exams: data.exams)
            case .search: SearchScreen(data: data)
            case .advisor: AdvisorScreen()
            case let .assignment(id):
                if let item = data.assignments.first(where: { $0.id == id }) { AssignmentScreen(item: item) }
                else { ContentUnavailableView(L("تکلیف پیدا نشد", "Homework Not Found"), systemImage: "checklist") }
            case let .bulletin(id):
                if let item = data.bulletins.first(where: { $0.id == id }) { BulletinDetail(item: item) }
                else { ContentUnavailableView(L("اطلاعیه پیدا نشد", "Announcement Not Found"), systemImage: "megaphone") }
            }
        }
    }
}

#Preview { ContentView() }
