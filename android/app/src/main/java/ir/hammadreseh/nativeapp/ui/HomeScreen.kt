package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import ir.hammadreseh.nativeapp.ui.pressClickable
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBox
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Create
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material3.HorizontalDivider
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AccountInfo
import ir.hammadreseh.nativeapp.Role
import ir.hammadreseh.nativeapp.fa

/** One home card. Phase 1 shows the sections only; each one opens in a later phase. */
/** [sub] is the short caption under the title, as on the web admin cards. */
data class Section(val title: String, val icon: ImageVector, val route: String? = null, val sub: String = "")

private val studentSections get() = listOf(
    Section(tr("نمره‌ها", "Grades"), Icons.Filled.Edit, route = "grades"),
    Section(tr("امتیازها", "Points"), Icons.Filled.Star, route = "points"),
    Section(tr("حضور و غیاب", "Attendance"), Icons.Filled.Check, route = "attendance"),
    Section(tr("تکالیف", "Homework"), Icons.Filled.Create, route = "homework"),
    Section(tr("برنامهٔ هفتگی", "Weekly schedule"), Icons.Filled.DateRange, route = "schedule"),
    Section(tr("اطلاعیه‌ها", "Announcements"), Icons.Filled.Email, route = "announcements"),
    Section(tr("برنامهٔ امتحانی", "Exam schedule"), Icons.Filled.DateRange, route = "exams"),
    Section(tr("درخواست‌ها", "Requests"), Icons.Filled.Info, route = "requests"),
    Section(tr("مشاور هم‌مدرسه", "HamMadreseh advisor"), Icons.Filled.Favorite, route = "advisor"),
    Section(tr("گزارش مطالعه", "Study report"), Icons.Filled.Info, route = "study"),
)

private val staffSections get() = listOf(
    Section(tr("ثبت نمره", "Add grade"), Icons.Filled.Edit),
    Section(tr("ثبت امتیاز", "Add points"), Icons.Filled.Star),
    Section(tr("ثبت حضور و غیاب", "Record attendance"), Icons.Filled.Check, route = "staff-attendance"),
    Section(tr("تکالیف", "Homework"), Icons.Filled.Create, route = "staff-homework"),
    Section(tr("برنامهٔ هفتگی", "Weekly schedule"), Icons.Filled.DateRange),
    Section(tr("اطلاعیه‌ها", "Announcements"), Icons.Filled.Email),
)

private val managerSections get() = staffSections.filter { it.route != "staff-homework" && it.title != tr("اطلاعیه‌ها", "Announcements") } + listOf(
    Section(tr("مشخصات دانش‌آموزان", "Student profiles"), Icons.Filled.AccountBox, route = "staff-students"),
    Section(tr("درخواست‌ها", "Requests"), Icons.Filled.Info, route = "staff-requests"),
    Section(tr("برنامهٔ امتحانی", "Exam schedule"), Icons.Filled.DateRange, route = "admin-exams"),
)

fun roleLabel(role: Role): String = when (role) {
    Role.STUDENT -> tr("دانش‌آموز", "Student")
    Role.TEACHER -> tr("معلم", "Teacher")
    Role.DEPUTY -> tr("معاون", "Deputy")
    Role.ADMIN -> tr("مدیر", "Principal")
}

/** Web `AdminHome`: the teacher and the upbringing deputy get the homework editor; the admin's home has none. */
private val upbringingHomeworkSection get() = Section(tr("مدیریت تکلیف", "Homework management"), Icons.Filled.Create, route = "staff-homework")

/** Web `AdminHome`: announcements for the admin, the education deputy (full access) and the upbringing deputy. */
private val announcementsSection get() = Section(tr("اطلاعیه‌ها", "Announcements"), Icons.Filled.Email, route = "staff-announcements")

/**
 * Staff home cards, following web `AdminHome`:
 * - grades: admin and teacher enter them; the education deputy reads them (web `deputy-grades`).
 * - points: admin and teacher enter them; the upbringing deputy enters them (web `deputy-points`).
 * - attendance: admin and teacher take it; deputies open it as «غیبت‌ها».
 */
fun sectionsFor(account: AccountInfo): List<Section> {
    val role = account.role
    if (role == Role.STUDENT) return studentSections
    val full = role == Role.ADMIN || (role == Role.DEPUTY && account.deputyKind == "education")
    val upbringing = role == Role.DEPUTY && account.deputyKind == "upbringing"
    val base: List<Section> = if (role == Role.TEACHER) staffSections.filter { it.title != tr("اطلاعیه‌ها", "Announcements") } else managerSections
    return buildList {
        base.forEach { s ->
            val card: Section? = when (s.title) {
                tr("ثبت نمره", "Add grade") -> when (role) {
                    Role.DEPUTY -> if (full) s.copy(title = tr("نمره‌دهی", "Grading"), route = "deputy-grades", sub = tr("مشاهدهٔ نمره‌ها", "View grades")) else null
                    else -> s.copy(title = tr("نمره‌دهی", "Grading"), route = "admin-grades", sub = if (role == Role.ADMIN) tr("همهٔ دانش‌آموزان", "All students") else tr("درس من", "My lesson"))
                }
                tr("ثبت امتیاز", "Add points") -> when (role) {
                    Role.DEPUTY -> if (upbringing) s.copy(title = tr("امتیازدهی", "Points"), route = "deputy-points", sub = tr("ثبت امتیاز انضباطی", "Add discipline points")) else null
                    else -> s.copy(title = tr("امتیازدهی", "Points"), route = "admin-points", sub = if (role == Role.ADMIN) tr("همهٔ دانش‌آموزان", "All students") else tr("درس من", "My lesson"))
                }
                // Web: the timetable editor is for admin and the education deputy.
                tr("برنامهٔ هفتگی", "Weekly schedule") -> if (full) s.copy(route = "schedule-edit") else null
                tr("ثبت حضور و غیاب", "Record attendance") -> if (role == Role.DEPUTY) s.copy(title = tr("غیبت‌ها", "Absences"), route = "deputy-attendance", sub = tr("حضور و غیاب", "Attendance")) else s
                else -> s
            }
            if (card != null) add(card)
        }
        if (upbringing) add(upbringingHomeworkSection)
        // Web: the class report card is for the full-access staff (admin and education deputy).
        if (full) add(Section(tr("گزارش کلاس", "Class report"), Icons.Filled.Info, route = "class-report"))
        // Web: the study monitor card is for admin and both deputy kinds.
        if (full || upbringing) add(Section(tr("گزارش مطالعه", "Study report"), Icons.Filled.Info, route = "study-monitor"))
        if (full || upbringing) add(announcementsSection)
        // Web `AdminHome`: student status for the admin and the upbringing deputy; class message for the upbringing deputy.
        if (full || upbringing) add(
            Section(
                tr("وضعیت دانش‌آموزان", "Student status"), Icons.Filled.AccountBox, route = "student-status",
                sub = if (full) tr("انضباطی و تحصیلی همهٔ دانش‌آموزان", "Discipline and academics, all students") else tr("انضباطی دانش‌آموزان", "Student discipline"),
            ),
        )
        if (upbringing) add(Section(tr("پیام به کلاس‌ها", "Message to classes"), Icons.Filled.Email, route = "class-message", sub = tr("پیام عمومی", "General message")))
    }
}

/** Section grid for teachers, deputies and admins. The student home is in StudentHome.kt. */
@Composable
fun SectionsHome(account: AccountInfo, onOpen: (String) -> Unit) {
    val name = account.profile.fullName.ifBlank { tr("کاربر", "User") }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Card(
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(16.dp)) {
                Text(
                    text = tr("سلام، $name", "Hello, $name"),
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onPrimaryContainer,
                )
                val classText = if (account.profile.className.isBlank()) "" else tr(" • کلاس ${account.profile.className}", " • Class ${account.profile.className}").fa()
                Text(
                    text = roleLabel(account.role) + classText,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onPrimaryContainer,
                )
            }
        }

        if (account.passwordSuggested) {
            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.tertiaryContainer),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = tr("برای امنیت بیشتر، رمز عبور خود را از بخش حساب کاربری تغییر دهید.", "For better security, change your password in the Account section."),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onTertiaryContainer,
                    modifier = Modifier.padding(16.dp),
                )
            }
        }

        // Grouped by purpose (teaching, discipline and status, reports, management), one list per group.
        var index = 0
        sectionsFor(account).groupBy { groupTitle(it.route) }.forEach { (title, items) ->
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.padding(start = 4.dp, top = 8.dp),
            )
            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLow),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column {
                    items.forEachIndexed { i, section ->
                        SectionRow(section, Modifier.staggeredEnter(index++), onOpen)
                        if (i < items.lastIndex) {
                            HorizontalDivider(
                                modifier = Modifier.padding(start = 70.dp),
                                color = MaterialTheme.colorScheme.outlineVariant,
                            )
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(8.dp))
    }
}

/** Group heading for a staff section, by its route. */
private fun groupTitle(route: String?): String = when (route) {
    "admin-grades", "deputy-grades", "admin-exams", "schedule-edit", "staff-homework",
    "staff-attendance", "deputy-attendance" -> tr("آموزش", "Teaching")
    "admin-points", "deputy-points", "student-status", "class-message" -> tr("انضباط و وضعیت", "Discipline and status")
    "class-report", "study-monitor" -> tr("گزارش‌ها", "Reports")
    else -> tr("مدیریت و ارتباط", "Management and communication")
}

/** One row in a group card: tonal icon, title, caption and a trailing arrow (mirrored in RTL). */
@Composable
private fun SectionRow(section: Section, modifier: Modifier, onOpen: (String) -> Unit) {
    val route = section.route
    val scheme = MaterialTheme.colorScheme
    Row(
        modifier = modifier
            .fillMaxWidth()
            .then(if (route != null) Modifier.pressClickable { onOpen(route) } else Modifier)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Box(
            Modifier.size(42.dp).clip(CircleShape).background(scheme.secondaryContainer),
            contentAlignment = Alignment.Center,
        ) {
            Icon(section.icon, contentDescription = null, tint = scheme.onSecondaryContainer, modifier = Modifier.size(22.dp))
        }
        Column(Modifier.weight(1f)) {
            Text(section.title, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(
                if (route == null) tr("به‌زودی", "Coming soon") else section.sub.ifBlank { defaultSubs[section.title] ?: tr("باز کنید", "Open") },
                style = MaterialTheme.typography.bodySmall,
                color = scheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        if (route != null) {
            Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = null, tint = scheme.onSurfaceVariant, modifier = Modifier.size(20.dp))
        }
    }
}

/** Captions for sections whose role-specific caption is not set (web admin card text). */
private val defaultSubs get() = mapOf(
    tr("مشخصات دانش‌آموزان", "Student profiles") to tr("اطلاعات کامل و افزودن", "Full details and add"),
    tr("درخواست‌ها", "Requests") to tr("بررسی و پاسخ", "Review and reply"),
    tr("برنامهٔ امتحانی", "Exam schedule") to tr("ثبت و مشاهدهٔ برنامه", "Add and view schedule"),
    tr("اطلاعیه‌ها", "Announcements") to tr("نوشتن و ویرایش", "Write and edit"),
    tr("مدیریت تکلیف", "Homework management") to tr("ثبت و ویرایش", "Add and edit"),
    tr("ثبت حضور و غیاب", "Record attendance") to tr("ثبت تاخیر و غیبت", "Record lateness and absence"),
    tr("برنامهٔ هفتگی", "Weekly schedule") to tr("ویرایش", "Edit"),
    tr("گزارش کلاس", "Class report") to tr("چاپ معدل کلاس", "Print class average"),
    tr("گزارش مطالعه", "Study report") to tr("بر حسب کلاس و روز", "By class and day"),
    tr("تکالیف", "Homework") to tr("ثبت و ویرایش درس من", "Add and edit my lesson"),
)
