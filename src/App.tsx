import { useDeputyKind } from './lib/role';
import { lazy, Suspense, useEffect, useLayoutEffect, type ComponentType } from 'react';
import { useRole } from './lib/role';
import { AnimatePresence, LazyMotion, MotionConfig, domMax, m } from 'motion/react';
import { WifiOff } from './ds/icons';
import { RouterProvider, useRouter, savedScroll, type Route } from './lib/router';
import { discardPendingUnlessFor } from './lib/connected';
import { paneExpanded, useStore } from './lib/store';
import { useOnline } from './lib/pwa';
import { useCachedSince } from './lib/offline';
import { setNotificationNavigator } from './lib/notifications';
import { AppNavigation } from './components/shell';
import { applyDsAttributes, useChooserOpen, useDesignSystem } from './ds';
import { useMotionProfile } from './ds/motion';
import { DeviceChooser } from './ds/DeviceChooser';
import { SnackbarHost } from './components/overlays';
import { AdvisorConsentGate } from './components/AdvisorConsentDialog';
import { PasswordSuggestionGate } from './components/PasswordSuggestion';
import { HomeScreen } from './screens/Home';
import { ScheduleScreen } from './screens/Schedule';
import { HomeworkScreen } from './screens/Homework';
import { ProfileScreen } from './screens/Profile';

/* Secondary screens are split into their own chunks and prefetched when idle. */
const loaders = {
  'homework-detail': () => import('./screens/HomeworkDetail'),
  grades: () => import('./screens/Grades'),
  admin: () => import('./screens/Admin'),
  'admin-homework': () => import('./screens/AdminHomework'),
  'class-report': () => import('./screens/ClassReport'),
  exams: () => import('./screens/ExamSchedule').then((m) => ({ default: m.StudentExams })),
  'admin-exams': () => import('./screens/ExamSchedule'),
  requests: () => import('./screens/Requests'),
  'admin-requests': () => import('./screens/Requests').then((m) => ({ default: m.StaffRequests })),
  'admin-announcements': () => import('./screens/AdminAnnouncements'),
  'staff-attendance': () => import('./screens/StaffAttendance'),
  deputy: () => import('./screens/Deputy'),
  'my-status': () => import('./screens/MyStatus'),
  advisor: () => import('./screens/Advisor'),
  'staff-profiles': () => import('./screens/StaffStudentsPage'),
  'admin-grades': () => import('./screens/Admin'),
  'admin-points': () => import('./screens/Admin'),
  'deputy-grades': () => import('./screens/Deputy'),
  'deputy-points': () => import('./screens/Deputy'),
  'deputy-attendance': () => import('./screens/Deputy'),
  'student-status': () => import('./screens/StudentStatus'),
  'student-status-detail': () => import('./screens/StudentStatus'),
  'student-report': () => import('./screens/StudentReport'),
  attendance: () => import('./screens/Attendance'),
  reports: () => import('./screens/Reports'),
  'study-report': () => import('./screens/StudyReportPage'),
  'study-monitor': () => import('./screens/StudyMonitor'),
  'schedule-edit': () => import('./screens/ScheduleEditor'),
  points: () => import('./screens/Points'),
  announcements: () => import('./screens/Announcements'),
  announcement: () => import('./screens/AnnouncementDetail'),
};
const lazyScreens = Object.fromEntries(
  Object.entries(loaders).map(([k, load]) => [k, lazy(() => load().then((mod) => ({ default: mod.default as ComponentType<{ route: Route }> })))]),
) as unknown as Record<keyof typeof loaders, ComponentType<{ route: Route }>>;

const eager: Record<string, ComponentType<{ route: Route }>> = {
  home: HomeScreen,
  schedule: ScheduleScreen,
  homework: HomeworkScreen,
  profile: ProfileScreen,
};

function useThemeSync() {
  const { theme, accent, accentChosen, textScale, reduceMotion, glassTint } = useStore((s) => s.prefs);
  const ds = useDesignSystem();
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      const root = document.documentElement;
      root.dataset.theme = dark ? 'dark' : 'light';
      root.dataset.accent = accent;
      // 'user' when Profile set the accent; 'default' for the seed. Windows 11 keys its default blue on this.
      root.dataset.accentSource = accentChosen ? 'user' : 'default';
      root.dataset.text = textScale;
      // iPhone Liquid Glass amount (only read by iphone.css; harmless elsewhere).
      root.style.setProperty('--glass-amt', String(glassTint));
      applyDsAttributes(ds);
      if (reduceMotion) root.dataset.motion = 'reduced';
      else delete root.dataset.motion;
      // Keep browser / OS chrome in sync with the app surface colour.
      const surface = getComputedStyle(root).getPropertyValue('--md-sys-surface').trim();
      document.querySelectorAll('meta[name="theme-color"]').forEach((el) => {
        el.setAttribute('content', surface);
        el.removeAttribute('media');
      });
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme, accent, accentChosen, textScale, reduceMotion, glassTint, ds]);
}

function ScreenSkeleton() {
  return (
    <div className="screen-skeleton" aria-busy="true" aria-label="در حال بارگذاری">
      <div className="skeleton" style={{ height: 28, width: '40%' }} />
      <div className="skeleton" style={{ height: 160, borderRadius: "var(--shape-lg, 16px)" }} />
      <div className="skeleton" style={{ height: 72 }} />
      <div className="skeleton" style={{ height: 72 }} />
    </div>
  );
}

function ScrollRestore({ routeKey }: { routeKey: string }) {
  useLayoutEffect(() => {
    window.scrollTo(0, savedScroll(routeKey));
  }, [routeKey]);
  return null;
}

/** Screens that only make sense for a student (their own grades, attendance, points, reports). */
const STUDENT_ONLY = new Set(['grades', 'attendance', 'reports', 'points', 'my-status', 'study-report', 'exams', 'requests', 'advisor']);

/** Screens only for staff (admin or teacher). */
const STAFF_ONLY = new Set(['admin', 'admin-homework', 'staff-attendance', 'deputy', 'staff-profiles', 'admin-grades', 'admin-points', 'deputy-grades', 'deputy-points', 'deputy-attendance']);

/** Pages of the deputy cards. Only deputies open them. */
const DEPUTY_ONLY = new Set(['deputy', 'deputy-grades', 'deputy-points', 'deputy-attendance']);

/** Screens that a deputy account may not open (the admin and teacher tools). */
const DEPUTY_BLOCKED = new Set(['admin', 'admin-grades', 'admin-points', 'admin-homework', 'student-status', 'student-status-detail', 'student-report']);

/** Screens an upbringing deputy may open even though they are listed above. */
const UPBRINGING_OPEN = new Set(['admin-homework', 'student-status', 'student-status-detail', 'student-report']);

/** Screens only for the admin account (student status of everyone). */
const ADMIN_ONLY = new Set(['student-status', 'student-status-detail', 'student-report']);

/** Homework tool screens that the admin account may not open. */
const ADMIN_HIDDEN_HW = new Set(['homework', 'homework-detail']);

function AdminBlocked({ route }: { route: Route }) {
  const text = ADMIN_HIDDEN_HW.has(route.name) ? 'این بخش برای مدیر در دسترس نیست.' : DEPUTY_ONLY.has(route.name) ? 'این بخش فقط برای معاونان است.' : route.name === 'admin-homework' ? 'این بخش فقط برای معلمان است.' : ADMIN_ONLY.has(route.name) ? 'این بخش فقط برای مدیر است.' : STAFF_ONLY.has(route.name) ? 'این بخش فقط برای مدیر و معلمان است.' : 'این بخش فقط برای دانش‌آموزان است.';
  return (
    <div className="screen">
      <div className="content narrow" style={{ padding: 24 }}>
        <p>{text}</p>
      </div>
    </div>
  );
}

function Screens() {
  const { route, direction } = useRouter();
  const { screen: screenVariants, pageMode } = useMotionProfile();
  // A connected clone whose destination is not this page is removed. Its own destination may mount later.
  useEffect(() => { discardPendingUnlessFor(route.path); }, [route.key, route.path]);
  const role = useRole();
  const deputyKind = useDeputyKind();
  // Full admin access: the admin, and the educational deputy (all admin tools except account management).
  const full = role === 'admin' || (role === 'deputy' && deputyKind === 'education');
  const deputyBlocked = role === 'deputy'
    ? !full && DEPUTY_BLOCKED.has(route.name) && !(deputyKind === 'upbringing' && UPBRINGING_OPEN.has(route.name))
    : DEPUTY_ONLY.has(route.name);
  const adminOrUpbringing = full || (role === 'deputy' && deputyKind === 'upbringing');
  const staffOrDeputy = role === 'admin' || role === 'deputy';
  const toolBlocked = (route.name === 'class-report' && !full) || (route.name === 'admin-announcements' && !adminOrUpbringing) || ((route.name === 'admin-exams' || route.name === 'admin-requests') && !staffOrDeputy);
  const blocked = toolBlocked || deputyBlocked || (full && ADMIN_HIDDEN_HW.has(route.name)) || (route.name === 'admin-homework' ? full : (role !== 'student' && STUDENT_ONLY.has(route.name)) || (role === 'student' && STAFF_ONLY.has(route.name) && route.name !== 'admin-homework') || (!full && ADMIN_ONLY.has(route.name) && !(role === 'deputy' && deputyKind === 'upbringing')));
  const Screen = blocked ? AdminBlocked : eager[route.name] ?? lazyScreens[route.name as keyof typeof loaders] ?? HomeScreen;
  return (
    <AnimatePresence mode={pageMode} initial={false} custom={direction}>
      <m.div key={route.key} custom={direction} variants={screenVariants} initial="initial" animate="enter" exit="exit">
        <ScrollRestore routeKey={route.key} />
        <Suspense fallback={<ScreenSkeleton />}>
          <Screen route={route} />
        </Suspense>
      </m.div>
    </AnimatePresence>
  );
}

function Shell() {
  const { route } = useRouter();
  const shellDs = useDesignSystem();
  const railExpanded = useStore((s) => paneExpanded(s.prefs, shellDs));
  const online = useOnline();
  const cachedSince = useCachedSince();
  const notice = !online || cachedSince !== null;
  const { navigate: navigateForNotifications } = useRouter();
  useEffect(() => setNotificationNavigator(navigateForNotifications), [navigateForNotifications]);
  // Bar on root screens only, in every design language.
  const navHidden = !route.root;

  useEffect(() => {
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 1200));
    idle(() => Object.values(loaders).forEach((l) => l()));
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty('--snack-offset', navHidden ? '0px' : 'var(--nav-bar-h)');
  }, [navHidden]);

  useEffect(() => {
    // The offline pill sits above the nav bar; lift FAB and snackbars clear of it.
    const root = document.documentElement;
    if (online) root.style.removeProperty('--offline-lift');
    else root.style.setProperty('--offline-lift', '48px');
  }, [online]);

  return (
    <div className="app" data-nav-hidden={navHidden} data-rail={railExpanded ? 'expanded' : 'collapsed'}>
      <main className="app-main" id="main">
        <Screens />
      </main>
      <AppNavigation navHidden={navHidden} />
      <AnimatePresence>
        {notice && (
          <m.div
            className="offline-pill"
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
          >
            <WifiOff aria-hidden />
            {online ? 'نمایش داده‌های ذخیره‌شده' : 'آفلاین • نمایش نسخهٔ ذخیره‌شده'}
          </m.div>
        )}
      </AnimatePresence>
      <SnackbarHost />
      <AdvisorConsentGate />
      <PasswordSuggestionGate />
    </div>
  );
}

/** First run (nothing chosen yet): only the chooser renders. Later it can be reopened over the live app. */
function Root() {
  const chosen = useStore((s) => s.prefs.designSystem);
  const chooserOpen = useChooserOpen();
  useThemeSync();
  if (!chosen) return <DeviceChooser firstRun />;
  return (
    <RouterProvider>
      <Shell />
      {chooserOpen && <DeviceChooser />}
    </RouterProvider>
  );
}

export function App() {
  const reduce = useStore((s) => s.prefs.reduceMotion);
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion={reduce ? 'always' : 'user'}>
        <Root />
      </MotionConfig>
    </LazyMotion>
  );
}
