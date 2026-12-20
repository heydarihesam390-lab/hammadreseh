package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.Jalali
import java.time.LocalDate
import java.time.temporal.ChronoUnit

/** The Gregorian date of a Persian date (year, month 0..11, day). Walks from the nearby Gregorian date; exact for any valid day. */
fun Jalali.fromParts(jy: Int, jm0: Int, jd: Int): LocalDate {
    val target = Triple(jy, jm0, jd)
    var d = LocalDate.of(jy + 621, 3, 21)
    var guard = 0
    while (guard++ < 800) {
        val p = parts(d)
        when {
            p == target -> return d
            p.first < jy || (p.first == jy && (p.second < jm0 || (p.second == jm0 && p.third < jd))) -> d = d.plusDays(1)
            else -> d = d.minusDays(1)
        }
    }
    return d
}

/** Date button in Persian calendar text (e.g. "۵ آذر ۱۴۰۵"). Opens [JalaliDatePickerDialog]. */
@Composable
internal fun DatePickerField(label: String, value: LocalDate, onChange: (LocalDate) -> Unit) {
    var open by remember { mutableStateOf(false) }
    OutlinedButton(onClick = { open = true }) {
        Text("$label: ${Jalali.full(value)}")
    }
    if (open) {
        JalaliDatePickerDialog(
            initial = value,
            onDismiss = { open = false },
            onConfirm = {
                onChange(it)
                open = false
            },
        )
    }
}

/** Month grid in the Persian calendar, Saturday first, like the web's school week. */
@Composable
fun JalaliDatePickerDialog(initial: LocalDate, onDismiss: () -> Unit, onConfirm: (LocalDate) -> Unit) {
    val scheme = MaterialTheme.colorScheme
    val (startY, startM, _) = Jalali.parts(initial)
    var viewY by remember { mutableStateOf(startY) }
    var viewM by remember { mutableStateOf(startM) }
    var selected by remember { mutableStateOf(initial) }
    val today = remember { LocalDate.now(java.time.ZoneId.of("Asia/Tehran")) }

    val first = Jalali.fromParts(viewY, viewM, 1)
    val nextFirst = if (viewM == 11) Jalali.fromParts(viewY + 1, 0, 1) else Jalali.fromParts(viewY, viewM + 1, 1)
    val length = ChronoUnit.DAYS.between(first, nextFirst).toInt()
    val offset = Jalali.schoolDayIndex(first)

    fun shiftMonth(delta: Int) {
        val total = viewY * 12 + viewM + delta
        viewY = Math.floorDiv(total, 12)
        viewM = Math.floorMod(total, 12)
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(tr("انتخاب تاریخ", "Choose date")) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = { shiftMonth(-1) }) {
                        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = tr("ماه قبل", "Previous month"))
                    }
                    Text(
                        "${Jalali.MONTHS[viewM]} ${Jalali.digits(viewY)}",
                        style = MaterialTheme.typography.titleMedium,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.weight(1f),
                    )
                    IconButton(onClick = { shiftMonth(1) }) {
                        Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = tr("ماه بعد", "Next month"))
                    }
                }
                Row(Modifier.fillMaxWidth()) {
                    Jalali.WEEKDAYS.forEach { name ->
                        Text(
                            name.take(1),
                            style = MaterialTheme.typography.labelMedium,
                            color = scheme.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
                val weeks = (offset + length + 6) / 7
                for (w in 0 until weeks) {
                    Row(Modifier.fillMaxWidth()) {
                        for (c in 0 until 7) {
                            val day = w * 7 + c - offset + 1
                            Box(Modifier.weight(1f).aspectRatio(1f), contentAlignment = Alignment.Center) {
                                if (day in 1..length) {
                                    val date = first.plusDays((day - 1).toLong())
                                    val isSelected = date == selected
                                    val isToday = date == today
                                    Box(
                                        Modifier
                                            .fillMaxWidth(0.92f)
                                            .aspectRatio(1f)
                                            .clip(CircleShape)
                                            .background(if (isSelected) scheme.primary else Color.Transparent)
                                            .then(
                                                if (isToday && !isSelected) Modifier.border(1.dp, scheme.primary, CircleShape) else Modifier,
                                            )
                                            .clickable { selected = date },
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Text(
                                            Jalali.digits(day),
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = if (isSelected) scheme.onPrimary else scheme.onSurface,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = { onConfirm(selected) }) { Text(tr("تأیید", "OK")) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text(tr("انصراف", "Cancel")) } },
    )
}
