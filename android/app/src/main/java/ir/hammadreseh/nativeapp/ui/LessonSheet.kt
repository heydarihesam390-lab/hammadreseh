package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.shape.RoundedCornerShape
import ir.hammadreseh.nativeapp.DaySlot
import ir.hammadreseh.nativeapp.Homework
import ir.hammadreseh.nativeapp.Jalali
import ir.hammadreseh.nativeapp.LocalStudy
import ir.hammadreseh.nativeapp.Subjects
import java.time.ZoneId

/**
 * Bottom sheet for one lesson, as the web's `LessonSheet`: time, room, teacher, topic, note,
 * open homework of the subject, and the reminder switch.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LessonSheet(
    dayIdx: Int,
    slot: DaySlot,
    room: String,
    related: List<Homework>,
    onHomework: (Homework) -> Unit,
    onDismiss: () -> Unit,
) {
    val lesson = slot.lesson ?: return
    val subjectId = lesson.subjectId
    val context = LocalContext.current
    val key = "$dayIdx-${slot.id}"
    val isDark = LocalHamColors.current.isDark
    val palette = subjectPalette(Subjects.color(subjectId), isDark)
    var reminder by remember(key) { mutableStateOf(LocalStudy.lessonReminder(context, key)) }
    val scheme = MaterialTheme.colorScheme

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(start = 24.dp, end = 24.dp, bottom = 32.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                SubjectTile(subjectId, 56.dp, isDark)
                Spacer(Modifier.width(14.dp))
                Column {
                    Text(
                        "${slot.label} • ${Jalali.WEEKDAYS[dayIdx]}",
                        style = MaterialTheme.typography.labelLarge,
                        color = scheme.onSurfaceVariant,
                    )
                    Text(
                        Subjects.name(subjectId),
                        style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                        color = scheme.onSurface,
                    )
                }
            }

            Column(Modifier.padding(top = 18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Fact(Icons.Filled.Schedule, tr("${Jalali.clock(slot.start)} تا ${Jalali.clock(slot.end)}", "${Jalali.clock(slot.start)} to ${Jalali.clock(slot.end)}"), tr("${Jalali.digits(slot.end - slot.start)} دقیقه", "${Jalali.digits(slot.end - slot.start)} min"))
                Fact(Icons.Filled.LocationOn, room, null)
                Fact(Icons.Filled.Person, lesson.teacher?.takeIf { it.isNotBlank() } ?: Subjects.teacher(subjectId), Subjects.name(subjectId))
                Fact(Icons.Filled.MenuBook, lesson.topic.ifBlank { tr("موضوع این جلسه ثبت نشده است", "No topic recorded for this session") }, tr("موضوع این جلسه", "Session topic"))
                lesson.note?.takeIf { it.isNotBlank() }?.let { note ->
                    Row(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(palette.container).padding(12.dp),
                        verticalAlignment = Alignment.Top,
                    ) {
                        Icon(Icons.Filled.Info, contentDescription = null, tint = palette.onContainer)
                        Spacer(Modifier.width(10.dp))
                        Text(note, style = MaterialTheme.typography.bodyMedium, color = palette.onContainer)
                    }
                }
            }

            if (related.isNotEmpty()) {
                Text(
                    tr("تکالیف این درس", "Homework for this subject"),
                    style = MaterialTheme.typography.titleSmall,
                    color = scheme.onSurface,
                    modifier = Modifier.padding(top = 22.dp, bottom = 8.dp),
                )
                Column(Modifier.clip(RoundedCornerShape(20.dp)).background(scheme.surfaceContainer)) {
                    related.forEach { hw ->
                        Row(
                            Modifier.fillMaxWidth().clickable { onHomework(hw) }.padding(horizontal = 16.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(Modifier.weight(1f)) {
                                Text(hw.title, style = MaterialTheme.typography.bodyLarge, color = scheme.onSurface)
                                val due = hw.dueAt.atZoneSameInstant(ZoneId.of("Asia/Tehran"))
                                val (_, month, day) = Jalali.parts(due.toLocalDate())
                                Text(
                                    tr("مهلت: ${Jalali.digits(day)} ${Jalali.MONTHS[month]} • ${Jalali.clock(due.hour * 60 + due.minute)}", "Due: ${Jalali.digits(day)} ${Jalali.MONTHS[month]} • ${Jalali.clock(due.hour * 60 + due.minute)}"),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = scheme.onSurfaceVariant,
                                )
                            }
                            Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = null, tint = scheme.onSurfaceVariant)
                        }
                    }
                }
            }

            Row(
                Modifier.fillMaxWidth().padding(top = 22.dp).clip(RoundedCornerShape(20.dp)).background(scheme.surfaceContainer).padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Filled.Notifications, contentDescription = null, tint = scheme.onSurfaceVariant)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(tr("یادآوری پیش از کلاس", "Reminder before class"), style = MaterialTheme.typography.bodyLarge, color = scheme.onSurface)
                    Text(
                        tr("۱۰ دقیقه قبل • در نسخهٔ آزمایشی اعلان واقعی ارسال نمی‌شود", "10 minutes before • In the test version, real notifications are not sent"),
                        style = MaterialTheme.typography.bodySmall,
                        color = scheme.onSurfaceVariant,
                    )
                }
                Switch(
                    checked = reminder,
                    onCheckedChange = {
                        reminder = it
                        LocalStudy.setLessonReminder(context, key, it)
                    },
                )
            }
        }
    }
}

@Composable
private fun Fact(icon: ImageVector, title: String, subtitle: String?) {
    val scheme = MaterialTheme.colorScheme
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, contentDescription = null, tint = scheme.primary, modifier = Modifier.size(24.dp))
        Spacer(Modifier.width(14.dp))
        Column {
            Text(title, style = MaterialTheme.typography.titleSmall, color = scheme.onSurface)
            if (subtitle != null) Text(subtitle, style = MaterialTheme.typography.bodySmall, color = scheme.onSurfaceVariant)
        }
    }
}
