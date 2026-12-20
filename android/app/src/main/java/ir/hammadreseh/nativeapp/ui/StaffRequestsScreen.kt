package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.Jalali
import ir.hammadreseh.nativeapp.RequestLabels
import ir.hammadreseh.nativeapp.StaffRequest
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.fa
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val REQUEST_STATUSES = listOf("new", "in_progress", "answered", "closed")

/** Staff inbox for student requests, matching web `StaffRequests` in `Requests.tsx`. */
@Composable
fun StaffRequestsScreen(session: AuthSession, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    var list by remember { mutableStateOf<List<StaffRequest>?>(null) }
    var names by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    var loadError by remember { mutableStateOf(false) }
    var filter by remember { mutableStateOf("all") }

    fun load() {
        scope.launch {
            val r = withContext(Dispatchers.IO) {
                runCatching { SupabaseApi.loadAllRequests(session) to SupabaseApi.loadProfileNames(session) }
            }
            r.onSuccess { (reqs, n) ->
                list = reqs
                names = n
                loadError = false
            }.onFailure { loadError = true }
        }
    }

    LaunchedEffect(Unit) { load() }

    val scheme = MaterialTheme.colorScheme
    val shown = (list ?: emptyList()).filter { filter == "all" || it.status == filter }

    Scaffold(snackbarHost = { SnackbarHost(snackbar) }) { padding ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            StaffHeader(title = tr("درخواست‌ها", "Requests"), subtitle = tr("بررسی و پاسخ", "Review and reply"), onBack = onBack)

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                FilterChip(selected = filter == "all", onClick = { filter = "all" }, label = { Text(tr("همه", "All")) })
                REQUEST_STATUSES.forEach { s ->
                    FilterChip(selected = filter == s, onClick = { filter = s }, label = { Text(RequestLabels.status(s)) })
                }
            }

            when {
                loadError -> StaffEmpty(tr("درخواست‌ها بارگذاری نشد.", "Requests failed to load."), error = true)
                list == null -> StaffEmpty(tr("در حال بارگذاری…", "Loading…"))
                shown.isEmpty() -> StaffEmpty(tr("درخواستی برای نمایش نیست.", "No requests to show."))
            }

            shown.forEachIndexed { idx, r ->
                key(r.id) {
                    Box(Modifier.staggeredEnter(idx)) { StaffRequestCard(
                        r = r,
                        studentName = names[r.studentId] ?: tr("دانش‌آموز", "Student"),
                        onSaved = { load() },
                        onMessage = { msg -> scope.launch { snackbar.showSnackbar(msg) } },
                        session = session,
                    ) }
                }
            }
        }
    }
}

@Composable
private fun StaffRequestCard(
    r: StaffRequest,
    studentName: String,
    session: AuthSession,
    onSaved: () -> Unit,
    onMessage: (String) -> Unit,
) {
    val scope = rememberCoroutineScope()
    val scheme = MaterialTheme.colorScheme
    var status by remember { mutableStateOf(r.status) }
    var reply by remember { mutableStateOf(r.staffReply) }
    var busy by remember { mutableStateOf(false) }
    val local = r.createdAt.atZoneSameInstant(java.time.ZoneId.systemDefault()).toLocalDate()

    Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("$studentName — ${RequestLabels.category(r.category)}", style = MaterialTheme.typography.titleSmall)
            Text(
                "${Jalali.full(local)} • ${RequestLabels.status(r.status)}",
                style = MaterialTheme.typography.bodySmall,
                color = scheme.onSurfaceVariant,
            )
            Text(r.body, style = MaterialTheme.typography.bodyMedium)

            Text(tr("وضعیت", "Status"), style = MaterialTheme.typography.labelLarge)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                REQUEST_STATUSES.forEach { s ->
                    FilterChip(selected = status == s, onClick = { status = s }, label = { Text(RequestLabels.status(s)) })
                }
            }

            OutlinedTextField(
                value = reply,
                onValueChange = { reply = it.take(2000) },
                label = { Text(tr("پاسخ به دانش‌آموز", "Reply to student")) },
                minLines = 2,
                modifier = Modifier.fillMaxWidth(),
            )

            Button(
                enabled = !busy,
                onClick = {
                    busy = true
                    scope.launch {
                        val res = withContext(Dispatchers.IO) {
                            runCatching { SupabaseApi.updateRequest(session, r.id, status, reply) }
                        }
                        busy = false
                        if (res.isSuccess) {
                            onMessage(tr("وضعیت ذخیره شد", "Status saved"))
                            onSaved()
                        } else {
                            onMessage(tr("ذخیره انجام نشد.", "Save failed."))
                        }
                    }
                },
            ) { Text(tr("ذخیره", "Save")) }
        }
    }
}
