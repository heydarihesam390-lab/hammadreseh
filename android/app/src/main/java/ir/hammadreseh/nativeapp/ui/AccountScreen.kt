package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import ir.hammadreseh.nativeapp.isEnglish
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.filled.Alarm
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Copyright
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Vibration
import androidx.compose.material.icons.filled.Assignment
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.border
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.foundation.layout.height
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.ui.graphics.vector.ImageVector
import ir.hammadreseh.nativeapp.AccountInfo
import ir.hammadreseh.nativeapp.AppPrefs
import ir.hammadreseh.nativeapp.AdvisorConsent
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.Role
import ir.hammadreseh.nativeapp.SupabaseApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import ir.hammadreseh.nativeapp.fa
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.launch
import ir.hammadreseh.nativeapp.ClassReminders

/** Shown in About. Keep in step with `versionName` in app/build.gradle. */
private const val APP_VERSION = "0.1.0"

private class CopyrightEntry(val name: String, val detail: String)

/** Accent colours from the web profile (`ACCENTS` in Profile.tsx), in the same order. */
private data class AccentChoice(val id: String, val label: String, val color: Color)

private val ACCENT_CHOICES get() = listOf(
    AccentChoice("indigo", tr("آبی نیلی", "Indigo blue"), Color(0xFF7f8ff0)),
    AccentChoice("blue", tr("آبی آسمانی", "Sky blue"), Color(0xFF4c9be8)),
    AccentChoice("cyan", tr("فیروزه‌ای", "Turquoise"), Color(0xFF2bb5c8)),
    AccentChoice("teal", tr("سبزآبی", "Teal"), Color(0xFF3fb3a3)),
    AccentChoice("green", tr("سبز", "Green"), Color(0xFF5aa85c)),
    AccentChoice("lime", tr("سبز زیتونی", "Olive green"), Color(0xFF8f9d35)),
    AccentChoice("amber", tr("کهربایی", "Amber"), Color(0xFFd9a21b)),
    AccentChoice("orange", tr("نارنجی", "Orange"), Color(0xFFe5813f)),
    AccentChoice("brown", tr("قهوه‌ای", "Brown"), Color(0xFFa07560)),
    AccentChoice("rose", tr("رز", "Rose"), Color(0xFFd97a99)),
    AccentChoice("magenta", tr("ارغوانی", "Magenta"), Color(0xFFc061c4)),
    AccentChoice("violet", tr("بنفش", "Purple"), Color(0xFF9a7ae0)),
    AccentChoice("slate", tr("خاکستری", "Grey"), Color(0xFF7d8597)),
)


private val ABOUT_PARAGRAPHS get() = listOf(
    tr("هم‌مدرسه یک وب‌اپ پیش‌رونده برای دانش‌آموز، معلم، معاون و مدیر است. اطلاعات مدرسه را خودتان وارد یا مشاهده می‌کنید و داده‌ها در حافظهٔ همین مرورگر می‌مانند.", "HamMadreseh is a progressive web app for students, teachers, deputies and principals. You enter or view school information yourself, and data stays in this browser's memory."),
    tr("ساخته‌شده توسط حسام حیدری", "Made by Hesam Heydari"))

private val COPYRIGHT_APP get() = listOf(
    CopyrightEntry(tr("هم‌مدرسه", "HamMadreseh"), tr("© 2026 Hesam Heydari. All rights reserved. حقوق مالکیت فکری قابل حمایت این اثر محفوظ است.", "© 2026 Hesam Heydari. All rights reserved. The intellectual property rights protecting this work are reserved."))
)

private val COPYRIGHT_TRADEMARKS get() = listOf(
    CopyrightEntry(tr("Apple و iPhone", "Apple and iPhone"), tr("علامت‌های تجاری Apple Inc.", "Apple Inc. trademarks.")),
    CopyrightEntry("Windows", tr("علامت تجاری Microsoft Corporation.", "Microsoft Corporation trademark.")),
    CopyrightEntry(tr("Android و Material Design", "Android and Material Design"), tr("علامت‌های تجاری Google LLC.", "Google LLC trademarks."))
)

private val PROPRIETARY_NOTICE get() = listOf(
    tr("نرم‌افزار HamMadreseh و کلیه حقوق مالکیت فکری قابل حمایت مرتبط با آن، به‌صورت انحصاری متعلق به صاحب حقوق این اثر است.", "The HamMadreseh software and all related intellectual property rights belong exclusively to the rights holder of this work."),
    tr("این اثر تحت حمایت قوانین و مقررات مربوط به مالکیت فکری و حقوق پدیدآورندگان قرار دارد. هیچ‌گونه مجوز، امتیاز یا حق بهره‌برداری از طریق دسترسی، مشاهده، دریافت، بررسی یا تعامل با این اثر به اشخاص ثالث اعطا نمی‌شود.", "This work is protected by intellectual property and copyright laws. No license, permission or right of use is granted to third parties through access, viewing, downloading, review or interaction with this work."),
    tr("هرگونه استفاده، نسخه‌برداری، بازتولید، اقتباس، بازنشر، انتشار، توزیع، انتقال، بهره‌برداری یا ایجاد آثار مشتق‌شده، تماماً یا جزئاً، بدون مجوز کتبی و قبلی صاحب حقوق، ممنوع است.", "Any use, copying, reproduction, adaptation, republication, publication, distribution, transfer, exploitation or creation of derivative works, in whole or in part, without prior written permission of the rights holder is prohibited."),
    tr("هرگونه اقدام ناقض حقوق قانونی صاحب اثر، حسب مورد، می‌تواند موجب پیگیری حقوقی و مطالبه جبران خسارات از طریق مراجع ذی‌صلاح شود.", "Any action that violates the legal rights of the rights holder may, as applicable, lead to legal action and claims for damages through the competent authorities."),
    tr("عدم درج نام صاحب اثر، تغییر قالب یا ساختار، ایجاد تغییرات ظاهری یا فنی و استفاده از روش‌های غیرمستقیم، به‌خودی‌خود موجب رفع مسئولیت ناشی از نقض حقوق قانونی نخواهد بود.", "Omitting the rights holder's name, changing the format or structure, making cosmetic or technical changes, or using indirect methods does not by itself remove liability for violating legal rights."),
    tr("کلیه حقوقی که صراحتاً و به‌صورت معتبر واگذار نشده‌اند، محفوظ باقی می‌مانند.", "All rights not expressly and validly transferred remain reserved.")
)
private fun groupShape(index: Int, count: Int): Shape = when {
    count == 1 -> RoundedCornerShape(20.dp)
    index == 0 -> RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomStart = 4.dp, bottomEnd = 4.dp)
    index == count - 1 -> RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp, bottomStart = 20.dp, bottomEnd = 20.dp)
    else -> RoundedCornerShape(4.dp)
}

/** A `.list-group` of rows: the outer corners are rounded 20, the inner ones 4. */
@Composable
private fun SettingsGroup(vararg rows: @Composable (Shape) -> Unit) {
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(2.dp)) {
        rows.forEachIndexed { i, row -> row(groupShape(i, rows.size)) }
    }
}

/** `.settings-title`: primary colour, title-s, with the web's margins. */
@Composable
private fun SettingsTitle(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.titleSmall,
        color = MaterialTheme.colorScheme.primary,
        modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 28.dp, bottom = 12.dp),
    )
}

/** `.list-item`: min 64 high, 16 side padding, title-m headline and body-m supporting line. */
@Composable
private fun ListRow(
    shape: Shape,
    headline: String,
    supporting: String? = null,
    headlineColor: Color = MaterialTheme.colorScheme.onSurface,
    leading: (@Composable () -> Unit)? = null,
    trailing: (@Composable () -> Unit)? = null,
    onClick: (() -> Unit)? = null,
    content: (@Composable () -> Unit)? = null,
) {
    val scheme = MaterialTheme.colorScheme
    Row(
        Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(scheme.surfaceContainer)
            .let { if (onClick != null) it.pressClickable(onClick = onClick) else it }
            .heightIn(min = 64.dp)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (leading != null) {
            Box(Modifier.size(24.dp), contentAlignment = Alignment.Center) { leading() }
            Spacer(Modifier.width(16.dp))
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(headline, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Medium), color = headlineColor)
            if (supporting != null) {
                Text(supporting, style = MaterialTheme.typography.bodyMedium, color = scheme.onSurfaceVariant)
            }
            content?.invoke()
        }
        if (trailing != null) {
            Spacer(Modifier.width(12.dp))
            trailing()
        }
    }
}

@Composable
private fun LeadingIcon(icon: androidx.compose.ui.graphics.vector.ImageVector) {
    Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(24.dp))
}

/** A row with a switch on the trailing edge; the whole row toggles it, as on the web (`ToggleRow`). */
@Composable
private fun ToggleRow(
    shape: Shape,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    headline: String,
    supporting: String?,
    checked: Boolean,
    enabled: Boolean = true,
    onChange: (Boolean) -> Unit,
) {
    ListRow(
        shape = shape,
        headline = headline,
        supporting = supporting,
        leading = { LeadingIcon(icon) },
        onClick = if (enabled) ({ onChange(!checked) }) else null,
        trailing = {
            Switch(checked = checked, onCheckedChange = if (enabled) onChange else null, enabled = enabled)
        },
    )
}

@Composable
fun AccountScreen(account: AccountInfo, session: AuthSession, onSignOut: () -> Unit, onOpen: (String) -> Unit) {
    val scheme = MaterialTheme.colorScheme
    val isStudent = account.role == Role.STUDENT
    val fullName = account.profile.fullName.trim()
    val initials = fullName.split(" ").filter { it.isNotBlank() }.take(2).joinToString("") { it.take(1) }.ifBlank { tr("؟", "?") }
    val className = account.profile.className.trim()

    val scope = rememberCoroutineScope()
    val ctx = LocalContext.current

    var confirmSignOut by remember { mutableStateOf(false) }
    var about by remember { mutableStateOf(false) }
    var copyright by remember { mutableStateOf(false) }
    var advisorStatus by remember { mutableStateOf(tr("در حال بررسی", "Under review")) }

    // Advisor consent, only for students (web: `useAdvisorConsent`).
    LaunchedEffect(session.userId, isStudent) {
        if (!isStudent) return@LaunchedEffect
        val consent: AdvisorConsent? = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadAdvisorConsent(session) }.getOrNull() }
        advisorStatus = when {
            consent == null -> tr("بررسی نشد", "Not checked")
            !consent.decided -> tr("هنوز تصمیم نگرفته‌اید", "Not decided yet")
            consent.allowed -> tr("فعال است", "Enabled")
            else -> tr("غیرفعال است", "Disabled")
        }
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 12.dp),
    ) {
        Text(tr("حساب کاربری", "Account"), style = MaterialTheme.typography.headlineSmall, color = scheme.onSurface, modifier = Modifier.padding(start = 4.dp))

        // `.profile-hero`: avatar in a 112 cookie with the initials, name, role and class.
        Column(
            Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            ExpressiveShape(ShapeKind.COOKIE12, 112.dp, scheme.primaryContainer, modifier = Modifier.padding(bottom = 12.dp)) {
                Text(
                    initials,
                    style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.ExtraBold),
                    color = scheme.onPrimaryContainer,
                )
            }
            Text(
                fullName.ifBlank { tr("نام ثبت نشده", "Name not set") },
                style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.Bold),
                color = scheme.onSurface,
                textAlign = TextAlign.Center,
            )
            Text(roleLabel(account.role), style = MaterialTheme.typography.bodyLarge, color = scheme.onSurfaceVariant, textAlign = TextAlign.Center)
            if (className.isNotBlank()) {
                Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Chip(tr("کلاس $className", "Class $className").fa(), primary = true)
                }
            }
        }

        // Account block: name and role, then sign-out (web `AccountCard`).
        SettingsGroup(
            { shape -> ListRow(shape, headline = fullName.ifBlank { tr("نام ثبت نشده", "Name not set") }, supporting = tr("نقش: ${roleLabel(account.role)}", "Role: ${roleLabel(account.role)}")) },
            { shape ->
                ListRow(
                    shape,
                    headline = tr("خروج از حساب", "Sign out"),
                    headlineColor = scheme.error,
                    onClick = { confirmSignOut = true },
                )
            },
        )

        // Web `status-entry`: students open their own discipline and academic status.
        if (isStudent) {
            Card(Modifier.fillMaxWidth().padding(top = 12.dp), colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainer)) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(tr("وضعیت من", "My status"), style = MaterialTheme.typography.titleMedium, color = scheme.onSurface)
                    Text(tr("انضباطی و تحصیلی خودم", "My discipline and academic record"), style = MaterialTheme.typography.bodyMedium, color = scheme.onSurfaceVariant)
                    Button(onClick = { onOpen("my-status") }, modifier = Modifier.padding(top = 6.dp)) { Text(tr("نمایش وضعیت من", "Show my status")) }
                }
            }
        }

        SettingsTitle(tr(tr("ظاهر", "Appearance"), "Appearance"))
        SettingsGroup(
            { shape ->
                ListRow(shape, headline = tr("زبان / Language", "Language"), supporting = tr(tr("فارسی", "فارسی"), "English"), content = {
                    ChoiceRow(
                        options = listOf("fa" to tr("فارسی", "فارسی"), "en" to "English"),
                        selected = AppPrefs.language.value,
                        onSelect = { AppPrefs.setLanguage(it) },
                        modifier = Modifier.padding(top = 8.dp),
                    )
                })
            },
            { shape ->
                ListRow(shape, headline = tr("پوستهٔ برنامه", "App theme"), supporting = when (AppPrefs.theme.value) {
                    "dark" -> tr("همیشه تیره", "Always dark")
                    "light" -> tr("همیشه روشن", "Always light")
                    else -> tr("هماهنگ با تنظیمات دستگاه", "Follows the device setting")
                }, content = {
                    ChoiceRow(
                        options = listOf("system" to tr("سیستم", "System"), "light" to tr("روشن", "Light"), "dark" to tr("تیره", "Dark")),
                        selected = AppPrefs.theme.value,
                        onSelect = { AppPrefs.setTheme(it) },
                        modifier = Modifier.padding(top = 8.dp),
                    )
                })
            },
            { shape ->
                ListRow(shape, headline = tr("رنگ اصلی", "Accent color"), supporting = ACCENT_CHOICES.firstOrNull { it.id == AppPrefs.accent.value }?.label, content = {
                    AccentRow(Modifier.padding(top = 8.dp))
                })
            },
            { shape ->
                ListRow(shape, headline = tr("اندازهٔ متن", "Text size"), content = {
                    ChoiceRow(
                        options = listOf("small" to tr("کوچک", "Small"), "normal" to tr("معمولی", "Normal"), "large" to tr("درشت", "Large")),
                        selected = AppPrefs.textScale.value,
                        onSelect = { AppPrefs.setTextScale(it) },
                        modifier = Modifier.padding(top = 8.dp),
                    )
                })
            },
            { shape ->
                ToggleRow(
                    shape,
                    icon = Icons.Filled.AutoAwesome,
                    headline = tr("کاهش جلوه‌های حرکتی", "Reduce motion"),
                    supporting = tr("انیمیشن‌ها کوتاه و ساده می‌شوند", "Animations become shorter and simpler"),
                    checked = AppPrefs.reduceMotion.value,
                    onChange = { AppPrefs.setReduceMotion(it) },
                )
            },
        )

        if (isStudent) {
            SettingsTitle(tr("اعلان‌ها", "Notifications"))
            SettingsGroup(
                { shape ->
                    ToggleRow(
                        shape,
                        icon = Icons.Filled.Assignment,
                        headline = tr("تکالیف و مهلت‌ها", "Homework and due dates"),
                        supporting = tr("یادآوری عصرِ روز پیش از مهلت", "Reminder on the evening before a due date"),
                        checked = AppPrefs.notifyHomework.value,
                        onChange = { AppPrefs.setNotifyHomework(it) },
                    )
                },
                { shape ->
                    ToggleRow(
                        shape,
                        icon = Icons.Filled.Campaign,
                        headline = tr("اطلاعیه‌های مدرسه", "School announcements"),
                        supporting = null,
                        checked = AppPrefs.notifyAnnouncements.value,
                        onChange = { AppPrefs.setNotifyAnnouncements(it) },
                    )
                },
                { shape ->
                    ToggleRow(
                        shape,
                        icon = Icons.Filled.Alarm,
                        headline = tr("یادآوری شروع کلاس", "Class start reminder"),
                        supporting = tr("۱۰ دقیقه پیش از هر زنگ", "10 minutes before each period"),
                        checked = AppPrefs.notifyClassReminder.value,
                        onChange = { on ->
                            AppPrefs.setNotifyClassReminder(on)
                            scope.launch {
                                val days = if (on && className.isNotBlank()) {
                                    withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadTimetable(session, className) }.getOrNull() }
                                } else null
                                withContext(Dispatchers.IO) {
                                    ClassReminders.refresh(ctx, days.orEmpty(), on, AppPrefs.quietHours.value)
                                }
                            }
                        },
                    )
                },
                { shape ->
                    ToggleRow(
                        shape,
                        icon = Icons.Filled.Bedtime,
                        headline = tr("ساعت سکوت", "Quiet hours"),
                        supporting = tr("از ۲۲ تا ۷ صبح هیچ اعلانی نمایش داده نشود", "No notifications from 22:00 to 07:00"),
                        checked = AppPrefs.quietHours.value,
                        onChange = { AppPrefs.setQuietHours(it) },
                    )
                },
            )
        }

        SettingsTitle(tr("تجربهٔ برنامه", "App experience"))
        SettingsGroup(
            { shape ->
                ToggleRow(
                    shape,
                    icon = Icons.Filled.Vibration,
                    headline = tr("بازخورد لمسی", "Haptic feedback"),
                    supporting = tr("لرزش کوتاه هنگام انجام کارها", "Short vibration when you complete actions"),
                    checked = AppPrefs.haptics.value,
                    onChange = { AppPrefs.setHaptics(it) },
                )
            },
        )

        SettingsTitle(tr("برنامه", "App"))
        val appRows = buildList<@Composable (Shape) -> Unit> {
            if (isStudent) {
                add { shape ->
                    ListRow(
                        shape,
                        headline = tr("مشاور هم‌مدرسه", "HamMadreseh advisor"),
                        supporting = advisorStatus,
                        leading = { LeadingIcon(Icons.Filled.Psychology) },
                        onClick = { onOpen("advisor") },
                        trailing = { Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = null, tint = scheme.onSurfaceVariant) },
                    )
                }
            }
            add { shape ->
                ListRow(
                    shape,
                    headline = tr("دربارهٔ هم‌مدرسه", "About HamMadreseh"),
                    supporting = tr("نسخهٔ ${APP_VERSION.fa()} • نسخهٔ آزمایشی", "Version ${APP_VERSION.fa()} • Test version"),
                    leading = { LeadingIcon(Icons.Filled.Info) },
                    onClick = { about = true },
                    trailing = { Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = null, tint = scheme.onSurfaceVariant) },
                )
            }
            add { shape ->
                ListRow(
                    shape,
                    headline = tr("کپی‌رایت‌ها", "Copyright"),
                    supporting = tr("مجوزها، کتابخانه‌ها، نمادها و علامت‌های تجاری", "Licenses, libraries, icons and trademarks"),
                    leading = { LeadingIcon(Icons.Filled.Copyright) },
                    onClick = { copyright = true },
                    trailing = { Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = null, tint = scheme.onSurfaceVariant) },
                )
            }
        }
        SettingsGroup(*appRows.toTypedArray())

        Spacer(Modifier.height(24.dp))
    }

    if (confirmSignOut) {
        AlertDialog(
            onDismissRequest = { confirmSignOut = false },
            title = { Text(tr("از حساب خارج می‌شوید؟", "Sign out of your account?")) },
            text = { Text(tr("برای ورود دوباره باید نام کاربری و رمز خود را وارد کنید.", "You will need to enter your username and password to sign in again.")) },
            confirmButton = {
                TextButton(onClick = {
                    confirmSignOut = false
                    onSignOut()
                }) { Text(tr("خروج", "Sign out")) }
            },
            dismissButton = { TextButton(onClick = { confirmSignOut = false }) { Text(tr("انصراف", "Cancel")) } },
        )
    }

    if (about) {
        AlertDialog(
            onDismissRequest = { about = false },
            title = { Text(tr("دربارهٔ هم‌مدرسه", "About HamMadreseh")) },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState()), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    BrandMark(size = 72.dp, color = scheme.primary, glyph = scheme.onPrimary)
                    Text(tr("هم‌مدرسه", "HamMadreseh"), style = MaterialTheme.typography.titleLarge, color = scheme.onSurface, modifier = Modifier.padding(top = 6.dp))
                    Text(tr("نسخهٔ ${APP_VERSION.fa()} • نسخهٔ آزمایشی", "Version ${APP_VERSION.fa()} • Test version"), style = MaterialTheme.typography.bodyMedium, color = scheme.onSurfaceVariant)
                    ABOUT_PARAGRAPHS.forEach { p ->
                        Text(p, style = MaterialTheme.typography.bodyMedium, color = scheme.onSurface, modifier = Modifier.padding(top = 10.dp), textAlign = TextAlign.Start)
                    }
                }
            },
            confirmButton = { Button(onClick = { about = false }) { Text(tr("متوجه شدم", "Got it")) } },
            dismissButton = { TextButton(onClick = { about = false; copyright = true }) { Text(tr("کپی‌رایت‌ها", "Copyright")) } },
        )
    }

    if (copyright) {
        AlertDialog(
            onDismissRequest = { copyright = false },
            title = { Text(tr("کپی‌رایت‌ها", "Copyright")) },
            text = {
                Column(Modifier.heightIn(max = 520.dp).verticalScroll(rememberScrollState())) {
                    CopyrightSection(tr("اعلامیهٔ مالکیت فکری", "Intellectual property notice")) {
                        Text("© 2026 Hesam Heydari. All Rights Reserved.", style = MaterialTheme.typography.bodySmall, color = scheme.onSurface, fontWeight = FontWeight.Bold)
                        PROPRIETARY_NOTICE.forEach { p ->
                            Text(p, style = MaterialTheme.typography.bodySmall, color = scheme.onSurface, modifier = Modifier.padding(top = 6.dp))
                        }
                        Text(
                            "UNAUTHORIZED USE IS PROHIBITED.\nALL RIGHTS RESERVED.",
                            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Bold),
                            color = scheme.onSurface,
                            modifier = Modifier.padding(top = 6.dp),
                        )
                    }
                    CopyrightSection(tr("برنامه", "App")) {
                        COPYRIGHT_APP.forEach { CopyrightLine(it) }
                    }
                    CopyrightSection(tr("علامت‌های تجاری", "Trademarks")) {
                        COPYRIGHT_TRADEMARKS.forEach { CopyrightLine(it) }
                    }
                }
            },
            confirmButton = { Button(onClick = { copyright = false }) { Text(tr("متوجه شدم", "Got it")) } },
        )
    }
}

@Composable
private fun CopyrightSection(title: String, content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(title, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
        content()
    }
}

@Composable
private fun CopyrightLine(e: CopyrightEntry) {
    Column {
        Text(e.name, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold), color = MaterialTheme.colorScheme.onSurface)
        if (e.detail.isNotBlank()) {
            Text(e.detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

/** `.tag` (and `.tag-primary`): 24 high, radius 8, title-s label. */
@Composable
private fun Chip(text: String, primary: Boolean = false) {
    val scheme = MaterialTheme.colorScheme
    Box(
        Modifier
            .height(24.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(if (primary) scheme.primaryContainer else scheme.surfaceContainerHighest)
            .padding(horizontal = 8.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text,
            style = MaterialTheme.typography.labelMedium,
            color = if (primary) scheme.onPrimaryContainer else scheme.onSurfaceVariant,
        )
    }
}

/** A row of mutually exclusive choices (the web `ButtonGroup`). */
@Composable
private fun ChoiceRow(options: List<Pair<String, String>>, selected: String, onSelect: (String) -> Unit, modifier: Modifier = Modifier) {
    Row(modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        options.forEach { (value, label) ->
            FilterChip(
                selected = selected == value,
                onClick = { onSelect(value) },
                label = { Text(label, style = MaterialTheme.typography.labelLarge) },
                modifier = Modifier.weight(1f),
            )
        }
    }
}

/** The 13 accent dots (`.accent-row`), each in its own colour; the chosen one shows a tick and a ring. */
@Composable
private fun AccentRow(modifier: Modifier = Modifier) {
    // Expressive cookie swatches, larger than before (the primary colour picker).
    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        ACCENT_CHOICES.chunked(7).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                row.forEach { a ->
                    val on = AppPrefs.accent.value == a.id
                    ExpressiveShape(
                        kind = ShapeKind.COOKIE9,
                        size = 46.dp,
                        fill = a.color,
                        modifier = Modifier
                            .clickable { AppPrefs.setAccent(a.id) }
                            .semantics { selected = on; contentDescription = a.label },
                    ) {
                        if (on) Icon(Icons.Filled.Check, contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
                    }
                }
            }
        }
    }
}
