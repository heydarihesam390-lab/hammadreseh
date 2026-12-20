package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.foundation.layout.Box

import androidx.compose.foundation.layout.size
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.GradeKinds
import ir.hammadreseh.nativeapp.GradeRow
import ir.hammadreseh.nativeapp.PointRow
import ir.hammadreseh.nativeapp.Subjects
import ir.hammadreseh.nativeapp.SupabaseApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale
import ir.hammadreseh.nativeapp.fa
import ir.hammadreseh.nativeapp.Jalali


/** Shared header with a back button, used by the record pages. */
@Composable
private fun PageHeader(title: String, onBack: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
        Text(title, style = MaterialTheme.typography.headlineSmall)
    }
}

/** Loads a list from the server with a retry button. Shows a spinner while loading. */
@Composable
private fun <T> LoadableList(
    session: AuthSession,
    load: (AuthSession) -> T,
    content: @Composable (T) -> Unit,
) {
    val scope = rememberCoroutineScope()
    var data by remember { mutableStateOf<T?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun reload() {
        error = null
        data = null
        scope.launch {
            val result = withContext(Dispatchers.IO) { runCatching { load(session) } }
            result.onSuccess { data = it }.onFailure { error = it.message ?: tr("خطا در دریافت اطلاعات.", "Failed to load data.") }
        }
    }

    LaunchedEffect(session.userId) { reload() }

    val current = data
    when {
        error != null -> Column(Modifier.fillMaxWidth().padding(top = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(error!!, textAlign = TextAlign.Center)
            Spacer(Modifier.height(8.dp))
            OutlinedButton(onClick = { reload() }) { Text(tr("تلاش دوباره", "Try again")) }
        }
        current == null -> Column(Modifier.fillMaxWidth().padding(top = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            ExpressiveLoader(Modifier.size(48.dp))
        }
        else -> content(current)
    }
}

@Composable
fun GradesScreen(session: AuthSession, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        PageHeader(tr("نمره‌ها", "Grades"), onBack)
        LoadableList(session, SupabaseApi::loadGrades) { rows: List<GradeRow> ->
            if (rows.isEmpty()) {
                Text(tr("هنوز نمره‌ای ثبت نشده است.", "No grades recorded yet."), modifier = Modifier.fillMaxWidth().padding(top = 16.dp), textAlign = TextAlign.Center)
                return@LoadableList
            }
            // Same rule as the web app: each grade is scaled to /20, then averaged per subject. Subjects sort by average.
            val bySubject = rows.groupBy { it.subjectId }
                .map { (subject, items) -> Triple(subject, items, items.map { scaled(it) }.average()) }
                .sortedByDescending { it.third }
            LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                itemsIndexed(bySubject, key = { _, it -> it.first }) { idx, (subject, items, avg) ->
    Box(Modifier.staggeredEnter(minOf(idx, 8))) {
                    SubjectGradeCard(subject, items, avg)
                }
    }
            }
        }
    }
}

private fun scaled(g: GradeRow): Double = if (g.max > 0) g.score / g.max * 20.0 else 0.0

@Composable
private fun SubjectGradeCard(subjectId: String, items: List<GradeRow>, avg: Double) {
    var open by remember(subjectId) { mutableStateOf(false) }
    Card(
        modifier = Modifier.fillMaxWidth().animateContentSize().pressClickable { open = !open },
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
    ) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(Subjects.name(subjectId), style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                Text(
                    String.format(Locale.ENGLISH, "%.2f", avg),
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.primary,
                )
            }
            Text(
                tr("از ۲۰ • ${items.size} نمره", "out of 20 • ${items.size} grades"),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            if (open) {
                items.sortedByDescending { it.givenOn }.forEach { g ->
                    Column(Modifier.fillMaxWidth().padding(top = 6.dp)) {
                        Text(
                            listOfNotNull(GradeKinds.label(g.kind), g.title?.takeIf { it.isNotBlank() }).joinToString(" • ")
                                .ifBlank { tr("نمره", "Grade") },
                            style = MaterialTheme.typography.bodyMedium,
                        )
                        Text(
                            tr("${Jalali.full(g.givenOn)} • ${formatNumber(g.score)} از ${formatNumber(g.max)}", "${Jalali.full(g.givenOn)} • ${formatNumber(g.score)} of ${formatNumber(g.max)}"),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun PointsScreen(session: AuthSession, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        PageHeader(tr("امتیازها", "Points"), onBack)
        LoadableList(session, SupabaseApi::loadPoints) { rows: List<PointRow> ->
            val total = rows.sumOf { it.delta }
            val positive = rows.filter { it.delta > 0 }.sumOf { it.delta }
            val negative = rows.filter { it.delta < 0 }.sumOf { it.delta }
            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(tr("مجموع امتیاز", "Total points"), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onPrimaryContainer)
                    Text(signed(total), style = MaterialTheme.typography.displaySmall, color = MaterialTheme.colorScheme.onPrimaryContainer)
                    Text(
                        tr("مثبت ${signed(positive)} • منفی ${signed(negative)}", "Positive ${signed(positive)} • Negative ${signed(negative)}"),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                    )
                }
            }
            if (rows.isEmpty()) {
                Text(tr("هنوز امتیازی ثبت نشده است.", "No points recorded yet."), modifier = Modifier.fillMaxWidth().padding(top = 16.dp), textAlign = TextAlign.Center)
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    itemsIndexed(rows, key = { _, it -> it.id }) { idx, p ->
    Box(Modifier.staggeredEnter(minOf(idx, 8))) {
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text(p.reason.ifBlank { tr("امتیاز", "Points") }, style = MaterialTheme.typography.bodyLarge)
                                    val sub = listOfNotNull(
                                        p.subjectId?.let { Subjects.name(it) },
                                        Jalali.full(p.givenOn),
                                    ).joinToString(" • ")
                                    Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Text(
                                    signed(p.delta),
                                    style = MaterialTheme.typography.titleMedium,
                                    color = if (p.delta < 0) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary,
                                )
                            }
                        }
                    }
    }
                }
            }
        }
    }
}

private fun signed(n: Int): String = (if (n > 0) "+$n" else "$n").fa()

private fun formatNumber(d: Double): String =
    if (d % 1.0 == 0.0) d.toLong().toString().fa() else String.format(Locale.ENGLISH, "%.2f", d).fa()
