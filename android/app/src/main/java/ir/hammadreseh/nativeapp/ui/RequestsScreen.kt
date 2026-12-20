package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import androidx.compose.foundation.layout.size
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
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
import ir.hammadreseh.nativeapp.RequestLabels
import ir.hammadreseh.nativeapp.SupportRequest
import ir.hammadreseh.nativeapp.SupabaseApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import ir.hammadreseh.nativeapp.fa
import ir.hammadreseh.nativeapp.Jalali

private const val MAX_BODY = 2000

/** The student's own requests, and a form to send a new one. */
@Composable
fun RequestsScreen(session: AuthSession, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<SupportRequest>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var composing by remember { mutableStateOf(false) }
    var category by remember { mutableStateOf("education") }
    var body by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    var sendError by remember { mutableStateOf<String?>(null) }
    var sent by remember { mutableStateOf(false) }

    fun reload() {
        error = null
        list = null
        scope.launch {
            val result = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadRequests(session) } }
            result.onSuccess { list = it }.onFailure { error = it.message ?: tr("خطا در دریافت درخواست‌ها.", "Failed to load requests.") }
        }
    }

    LaunchedEffect(session.userId) { reload() }

    fun send() {
        if (sending || body.isBlank()) return
        sending = true
        sendError = null
        scope.launch {
            val result = withContext(Dispatchers.IO) {
                runCatching { SupabaseApi.createRequest(session, category, body) }
            }
            sending = false
            result.onSuccess {
                body = ""
                composing = false
                sent = true
                reload()
            }.onFailure { sendError = it.message ?: tr("ثبت انجام نشد. دوباره امتحان کنید.", "Submission failed. Try again.") }
        }
    }

    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = tr("بازگشت", "Back")) }
                Text(tr("درخواست‌ها", "Requests"), style = MaterialTheme.typography.headlineSmall)
            }

            if (composing) {
                Card(modifier = Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)) {
                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(tr("درخواست جدید", "New request"), style = MaterialTheme.typography.titleSmall)
                        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            RequestLabels.categories.forEach { (key, label) ->
                                FilterChip(selected = category == key, onClick = { category = key }, label = { Text(label) })
                            }
                        }
                        OutlinedTextField(
                            value = body,
                            onValueChange = { if (it.length <= MAX_BODY) body = it },
                            modifier = Modifier.fillMaxWidth(),
                            minLines = 3,
                            placeholder = { Text(tr("متن درخواست را بنویسید", "Write your request")) },
                            supportingText = { Text(tr("${body.length} از $MAX_BODY", "${body.length} of $MAX_BODY").fa()) },
                        )
                        sendError?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { send() }, enabled = body.isNotBlank() && !sending) {
                                Text(if (sending) tr("در حال ثبت…", "Submitting…") else tr("ارسال", "Send"))
                            }
                            OutlinedButton(onClick = { composing = false; sendError = null }) { Text(tr("انصراف", "Cancel")) }
                        }
                    }
                }
            }

            if (sent && !composing) {
                Text(tr("درخواست شما ثبت شد.", "Your request was submitted."), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.primary)
            }

            val current = list
            when {
                error != null -> Column(Modifier.fillMaxWidth().padding(top = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(error!!, textAlign = TextAlign.Center)
                    OutlinedButton(onClick = { reload() }) { Text(tr("تلاش دوباره", "Try again")) }
                }
                current == null -> Column(Modifier.fillMaxWidth().padding(top = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    ExpressiveLoader(Modifier.size(48.dp))
                }
                current.isEmpty() -> Text(
                    tr("هنوز درخواستی ثبت نکرده‌اید.", "You have not submitted any requests yet."),
                    modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
                    textAlign = TextAlign.Center,
                )
                else -> LazyColumn(contentPadding = PaddingValues(bottom = 88.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(current, key = { it.id }) { r -> RequestCard(r) }
                }
            }
        }

        if (!composing) {
            PrimaryFab(
                label = tr("درخواست جدید", "New request"),
                onClick = { composing = true; sent = false },
                modifier = Modifier.align(Alignment.BottomEnd).padding(16.dp),
            )
        }
    }
}

@Composable
private fun RequestCard(r: SupportRequest) {
    Card(modifier = Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(RequestLabels.category(r.category), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
                Spacer(Modifier.weight(1f))
                Text(
                    RequestLabels.status(r.status),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Text(r.body, style = MaterialTheme.typography.bodyMedium)
            Text(
                Jalali.full(r.createdAt.atZoneSameInstant(java.time.ZoneId.systemDefault()).toLocalDate()),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            if (r.staffReply.isNotBlank()) {
                Card(modifier = Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)) {
                    Column(Modifier.padding(10.dp)) {
                        Text(tr("پاسخ مدرسه", "School reply"), style = MaterialTheme.typography.labelMedium)
                        Text(r.staffReply, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
    }
}
