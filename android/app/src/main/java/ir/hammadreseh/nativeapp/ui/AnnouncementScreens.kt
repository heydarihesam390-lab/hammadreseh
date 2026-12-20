package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.foundation.layout.Box

import androidx.compose.foundation.layout.size
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.Announcement
import ir.hammadreseh.nativeapp.AnnouncementReads
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.SupabaseApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.util.Locale
import ir.hammadreseh.nativeapp.fa
import ir.hammadreseh.nativeapp.Jalali


/** When a notice was posted, in words the way the web app shows it. */
private fun postedLabel(daysAgo: Int): String = when (daysAgo) {
    0 -> tr("امروز", "Today")
    1 -> tr("دیروز", "Yesterday")
    else -> tr("$daysAgo روز پیش", "$daysAgo days ago")
}

@Composable
fun AnnouncementsScreen(session: AuthSession, classCode: String, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<Announcement>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var open by remember { mutableStateOf<Announcement?>(null) }
    val context = LocalContext.current
    var reads by remember { mutableStateOf(AnnouncementReads.load(context)) }
    var unreadOnly by remember { mutableStateOf(false) }

    fun markRead(ids: List<String>) {
        reads = reads + ids.associateWith { true }
        AnnouncementReads.save(context, reads)
    }

    fun reload() {
        error = null
        list = null
        scope.launch {
            val result = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadAnnouncements(session, classCode) } }
            result.onSuccess { list = it }.onFailure { error = it.message ?: tr("خطا در دریافت اطلاعیه‌ها.", "Failed to load announcements.") }
        }
    }

    LaunchedEffect(session.userId, classCode) { reload() }

    val selected = open
    if (selected != null) {
        BackHandler { open = null }
        AnnouncementDetail(selected, onBack = { open = null })
        return
    }

    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
            Text(tr("اطلاعیه‌ها", "Announcements"), style = MaterialTheme.typography.headlineSmall)
        }

        val current = list
        val unreadCount = current?.count { AnnouncementReads.isUnread(it, reads) } ?: 0
        if (current != null && current.isNotEmpty()) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                FilterChip(
                    selected = unreadOnly,
                    onClick = { unreadOnly = !unreadOnly },
                    label = { Text(if (unreadCount > 0) tr("تازه‌ها ($unreadCount)", "New ($unreadCount)").fa() else tr("تازه‌ها", "New")) },
                )
                Spacer(Modifier.weight(1f))
                TextButton(
                    onClick = { markRead(current.map { it.id }) },
                    enabled = unreadCount > 0,
                ) { Text(tr("علامت همه به‌عنوان خوانده‌شده", "Mark all as read")) }
            }
        }
        when {
            error != null -> Column(Modifier.fillMaxWidth().padding(top = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(error!!, textAlign = TextAlign.Center)
                OutlinedButton(onClick = { reload() }) { Text(tr("تلاش دوباره", "Try again")) }
            }
            current == null -> Column(Modifier.fillMaxWidth().padding(top = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                ExpressiveLoader(Modifier.size(48.dp))
            }
            current.isEmpty() -> Text(
                tr("اطلاعیه‌ای نیست.", "No announcements."),
                modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
                textAlign = TextAlign.Center,
            )
            else -> {
                val visible = current.filter { !unreadOnly || AnnouncementReads.isUnread(it, reads) }
                if (visible.isEmpty()) {
                    Text(
                        tr("اطلاعیهٔ تازه‌ای نیست.", "No new announcements."),
                        modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
                        textAlign = TextAlign.Center,
                    )
                } else {
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        itemsIndexed(visible, key = { _, it -> it.id }) { idx, a ->
    Box(Modifier.staggeredEnter(minOf(idx, 8))) {
                            AnnouncementCard(
                                a,
                                unread = AnnouncementReads.isUnread(a, reads),
                                onClick = {
                                    markRead(listOf(a.id))
                                    open = a
                                },
                            )
                        }
    }
                    }
                }
            }
        }
    }
}

@Composable
private fun AnnouncementCard(a: Announcement, unread: Boolean, onClick: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth().pressClickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = toneColor(a.tone)),
    ) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                if (a.tag.isNotBlank()) {
                    Text(a.tag, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                }
                if (unread) {
                    Text(tr("تازه  • ", "New  • "), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                }
                if (a.pinned) {
                    Text(tr("  • سنجاق‌شده", "  • Pinned"), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Spacer(Modifier.weight(1f))
                Text(postedLabel(a.postedDaysAgo), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text(
                a.title,
                style = if (unread) MaterialTheme.typography.titleMedium.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Bold) else MaterialTheme.typography.titleMedium,
            )
            if (a.summary.isNotBlank()) {
                Text(a.summary, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}

@Composable
private fun AnnouncementDetail(a: Announcement, onBack: () -> Unit) {
    val posted = LocalDate.now().minusDays(a.postedDaysAgo.toLong())
    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
            Text(tr("اطلاعیه", "Announcement"), style = MaterialTheme.typography.headlineSmall)
        }
        Card(
            colors = CardDefaults.cardColors(containerColor = toneColor(a.tone)),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                if (a.tag.isNotBlank()) {
                    Text(a.tag, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                }
                Text(a.title, style = MaterialTheme.typography.titleLarge)
                val meta = listOfNotNull(
                    a.author.takeIf { it.isNotBlank() },
                    tr("ارسال: ${Jalali.full(posted)}", "Posted: ${Jalali.full(posted)}"),
                    a.eventDate?.let { tr("زمان: ${Jalali.full(it)}", "Time: ${Jalali.full(it)}") },
                ).joinToString(" • ")
                Text(meta, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        if (a.body.isEmpty() && a.summary.isNotBlank()) {
            Text(a.summary, style = MaterialTheme.typography.bodyLarge)
        }
        a.body.forEach { paragraph ->
            if (paragraph.isNotBlank()) {
                Text(paragraph, style = MaterialTheme.typography.bodyLarge)
            }
        }
        Spacer(Modifier.height(8.dp))
    }
}

/** Card colour for each announcement tone, using the theme where a matching role exists. */
@Composable
private fun toneColor(tone: String): Color = when (tone) {
    "primary" -> MaterialTheme.colorScheme.primaryContainer
    "tertiary" -> MaterialTheme.colorScheme.tertiaryContainer
    "warning" -> MaterialTheme.colorScheme.secondaryContainer
    else -> MaterialTheme.colorScheme.surfaceVariant
}
