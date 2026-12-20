package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.animation.togetherWith

import androidx.compose.animation.core.tween

import androidx.compose.animation.fadeOut

import androidx.compose.animation.fadeIn

import androidx.compose.animation.ExitTransition

import androidx.compose.animation.EnterTransition

import androidx.compose.animation.AnimatedContent

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.EditNote
import androidx.compose.material.icons.filled.Home
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.platform.LocalContext
import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import ir.hammadreseh.nativeapp.AnnouncementNotifier
import ir.hammadreseh.nativeapp.HomeworkReminders
import ir.hammadreseh.nativeapp.Role
import ir.hammadreseh.nativeapp.SupabaseApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import ir.hammadreseh.nativeapp.AccountInfo
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.ClassReminders
import ir.hammadreseh.nativeapp.AppPrefs

/** Bottom destinations, the same ids and labels as web `nav-model.tsx`. */
private enum class Dest(val id: String, val label: String, val icon: ImageVector) {
    HOME("home", tr("خانه", "Home"), Icons.Filled.Home),
    SCHEDULE("schedule", tr("برنامه", "App"), Icons.Filled.DateRange),
    HOMEWORK("homework", tr("تکالیف", "Homework"), Icons.Filled.EditNote),
    PROFILE("profile", tr("حساب کاربری", "Account"), Icons.Filled.AccountCircle),
}

/** Mirrors web `destinationsFor(role)`: students get all four; teachers have no homework tab; admin and deputies get home and profile only. */
private fun destinationsFor(role: Role): List<Dest> = when (role) {
    Role.STUDENT -> listOf(Dest.HOME, Dest.SCHEDULE, Dest.HOMEWORK, Dest.PROFILE)
    Role.TEACHER -> listOf(Dest.HOME, Dest.SCHEDULE, Dest.PROFILE)
    Role.ADMIN, Role.DEPUTY -> listOf(Dest.HOME, Dest.PROFILE)
}

@Composable
fun MainScreen(session: AuthSession, account: AccountInfo, onSignOut: () -> Unit) {
    var tab by rememberSaveable { mutableStateOf("home") }
    val destinations = destinationsFor(account.role)
    var page by rememberSaveable { mutableStateOf<String?>(null) }
    val context = LocalContext.current

    val isStudent = account.role == Role.STUDENT
    val classCode = account.profile.className.trim()

    // Notifications are for students only. Ask for permission once (Android 13+).
    val askPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    LaunchedEffect(isStudent) {
        val prefs = context.getSharedPreferences("notify_permission", android.content.Context.MODE_PRIVATE)
        if (isStudent && Build.VERSION.SDK_INT >= 33 && !prefs.getBoolean("asked", false)) {
            prefs.edit().putBoolean("asked", true).apply()
            askPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    // Rebuild homework reminders for this account; finished items are left out.
    // Also notify about new announcements (students only).
    LaunchedEffect(session.userId, isStudent) {
        if (!isStudent) return@LaunchedEffect
        withContext(Dispatchers.IO) {
            runCatching {
                val hw = SupabaseApi.loadHomework(session)
                val done = SupabaseApi.loadProgress(session).filterValues { it.done }.keys
                HomeworkReminders.refresh(context, hw, done)
            }
            runCatching { SupabaseApi.loadAnnouncements(session, classCode) }
                .onSuccess { AnnouncementNotifier.check(context, it) }
            if (classCode.isNotBlank()) {
                runCatching { SupabaseApi.loadTimetable(session, classCode) }.onSuccess {
                    ClassReminders.refresh(context, it, AppPrefs.notifyClassReminder.value, AppPrefs.quietHours.value)
                }
            }
        }
    }

    Scaffold(
        bottomBar = {
            NavigationBar {
                destinations.forEach { d ->
                    NavigationBarItem(
                        selected = tab == d.id,
                        onClick = { tab = d.id; page = null },
                        icon = { Icon(d.icon, contentDescription = null) },
                        label = { Text(d.label) },
                    )
                }
            }
        },
    ) { padding ->
        Box(Modifier.padding(padding).fillMaxSize()) {
            // Screen changes fade through (Material motion). The key carries tab and page, so the leaving
            // screen keeps its own state while it fades out.
            val screenKey = "$tab|${page.orEmpty()}"
            AnimatedContent(
                targetState = screenKey,
                modifier = Modifier.fillMaxSize(),
                transitionSpec = {
                    if (AppPrefs.reduceMotion.value) {
                        EnterTransition.None togetherWith ExitTransition.None
                    } else {
                        fadeIn(tween(260, delayMillis = 80)) togetherWith fadeOut(tween(120))
                    }
                },
                label = "screen",
            ) { key ->
                val t = key.substringBefore('|')
                val p = key.substringAfter('|').ifEmpty { null }
            when {
                t == "schedule" -> ScheduleScreen(session, classCode = classCode, onBack = { tab = "home" }, asTab = true)
                t == "homework" -> HomeworkScreen(session, onBack = { tab = "home" }, asTab = true)
                t == "profile" -> AccountScreen(
                    account,
                    session,
                    onSignOut = {
                        HomeworkReminders.cancelAll(context)
                        AnnouncementNotifier.clear(context)
                        onSignOut()
                    },
                    onOpen = { target -> tab = "home"; page = target },
                )
                p == "homework" -> HomeworkScreen(session, onBack = { page = null })
                p == "grades" -> GradesScreen(session, onBack = { page = null })
                p == "points" -> PointsScreen(session, onBack = { page = null })
                p == "attendance" -> AttendanceScreen(session, onBack = { page = null })
                p == "study" -> StudyReportScreen(session, onBack = { page = null })
                p == "advisor" -> AdvisorScreen(session, firstName = account.profile.fullName.trim().split(" ").firstOrNull().orEmpty(), onBack = { page = null })
                p == "my-status" -> MyStatusScreen(session, onBack = { page = null })
                p == "staff-homework" -> StaffHomeworkScreen(session, account, onBack = { page = null })
                p == "staff-requests" -> StaffRequestsScreen(session, onBack = { page = null })
                p == "staff-announcements" -> StaffAnnouncementsScreen(session, onBack = { page = null })
                p == "staff-attendance" -> StaffAttendanceScreen(
                    session,
                    if (account.role == Role.ADMIN) AttendanceMode.ADMIN else AttendanceMode.TEACHER,
                    onBack = { page = null },
                )
                p == "deputy-attendance" -> StaffAttendanceScreen(session, AttendanceMode.DEPUTY, onBack = { page = null })
                p == "class-report" -> ClassReportScreen(session, onBack = { page = null })
                p == "study-monitor" -> StudyMonitorScreen(session, account, onBack = { page = null })
                p == "staff-students" -> StaffStudentsScreen(session, account, onBack = { page = null })
                p == "schedule-edit" -> ScheduleEditorScreen(session, onBack = { page = null })
                p == "student-status" -> StudentStatusScreen(session, account, onBack = { page = null })
                p == "class-message" -> ClassMessageScreen(session, onBack = { page = null })
                p == "admin-exams" -> StaffExamsScreen(session, onBack = { page = null })
                p == "admin-grades" || p == "deputy-grades" -> StaffRecordsScreen(session, account, RecordsSection.GRADES, onBack = { page = null })
                p == "admin-points" || p == "deputy-points" -> StaffRecordsScreen(session, account, RecordsSection.POINTS, onBack = { page = null })
                p == "requests" -> RequestsScreen(session, onBack = { page = null })
                p == "exams" -> ExamScheduleScreen(session, classCode = classCode, onBack = { page = null })
                p == "announcements" -> AnnouncementsScreen(session, classCode = classCode, onBack = { page = null })
                p == "plan" -> StudyPlanScreen(onBack = { page = null })
                p == "schedule" -> ScheduleScreen(session, classCode = classCode, onBack = { page = null })
                else -> HomeScreen(session, account, onOpen = { page = it }, onProfile = { tab = "profile" })
            }
        }
        }
    }
}
