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
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ir.hammadreseh.nativeapp.AnnouncementInput
import ir.hammadreseh.nativeapp.AuthSession
import ir.hammadreseh.nativeapp.StaffAnnouncement
import ir.hammadreseh.nativeapp.SupabaseApi
import ir.hammadreseh.nativeapp.fa
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** Announcement writer and list for admin and the upbringing deputy, matching web `AdminAnnouncements.tsx`. */
@Composable
fun StaffAnnouncementsScreen(session: AuthSession, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val scheme = MaterialTheme.colorScheme

    var tab by remember { mutableStateOf(0) }
    var items by remember { mutableStateOf<List<StaffAnnouncement>?>(null) }
    var loadError by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<StaffAnnouncement?>(null) }
    var title by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }
    var allClasses by remember { mutableStateOf(true) }
    var picked by remember { mutableStateOf<List<String>>(emptyList()) }
    var busy by remember { mutableStateOf(false) }
    var pendingDelete by remember { mutableStateOf<StaffAnnouncement?>(null) }

    fun load() {
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { SupabaseApi.loadStaffAnnouncements(session) } }
            r.onSuccess {
                items = it
                loadError = false
            }.onFailure { loadError = true }
        }
    }

    LaunchedEffect(Unit) { load() }

    fun message(text: String) {
        scope.launch { snackbar.showSnackbar(text) }
    }

    fun resetForm() {
        editing = null
        title = ""
        body = ""
        allClasses = true
        picked = emptyList()
    }

    fun startEdit(a: StaffAnnouncement) {
        editing = a
        title = a.title
        body = a.body.joinToString("\n")
        allClasses = a.classes.isEmpty()
        picked = a.classes
        tab = 0
    }

    fun publish() {
        val t = title.trim()
        val paragraphs = body.split(Regex("\\n+")).map { it.trim() }.filter { it.isNotEmpty() }
        if (t.isEmpty() || paragraphs.isEmpty()) return message(tr("عنوان و متن اطلاعیه را وارد کنید.", "Enter the announcement title and text."))
        if (!allClasses && picked.isEmpty()) return message(tr("حداقل یک کلاس را انتخاب کنید.", "Select at least one class."))
        val classes = if (allClasses) emptyList() else CLASS_GROUPS.flatMap { it.second }.filter { it in picked }
        val target = editing
        busy = true
        scope.launch {
            val res = withContext(Dispatchers.IO) {
                runCatching {
                    SupabaseApi.saveAnnouncement(
                        session,
                        target?.id,
                        target?.postedDaysAgo ?: 0,
                        AnnouncementInput(title = t, paragraphs = paragraphs, classes = classes),
                    )
                }
            }
            busy = false
            if (res.isSuccess) {
                resetForm()
                load()
                message(tr("اطلاعیه منتشر شد", "Announcement published"))
            } else {
                message(tr("انتشار انجام نشد. دوباره امتحان کنید.", "Publishing failed. Try again."))
            }
        }
    }

    fun deleteNow(a: StaffAnnouncement) {
        scope.launch {
            val res = withContext(Dispatchers.IO) { runCatching { SupabaseApi.deleteAnnouncement(session, a.id) } }
            if (res.isSuccess) {
                if (editing?.id == a.id) resetForm()
                load()
                message(tr("اطلاعیه حذف شد", "Announcement deleted"))
            } else {
                message(tr("حذف انجام نشد. دوباره امتحان کنید.", "Deletion failed. Try again."))
            }
        }
    }

    Scaffold(snackbarHost = { SnackbarHost(snackbar) }) { padding ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            StaffHeader(title = tr("اطلاعیه‌ها", "Announcements"), subtitle = if (tab == 0) (if (editing != null) tr("ویرایش", "Edit") else tr("نوشتن اطلاعیه", "Write announcement")) else tr("اطلاعیه‌های ثبت‌شده", "Published announcements"), onBack = onBack)

            StaffSegmented(
                options = listOf(if (editing != null) tr("ویرایش اطلاعیه", "Edit announcement") else tr("نوشتن", "Write"), tr("ثبت‌شده‌ها", "Recorded")),
                selected = tab,
                onSelect = { if (it == 0) resetForm(); tab = it },
            )

            if (tab == 0) {
                Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainer), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text(tr("عنوان", "Title")) }, singleLine = true, modifier = Modifier.fillMaxWidth())

                        Text(tr("برای کدام کلاس‌ها؟", "For which classes?"), style = MaterialTheme.typography.labelLarge)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(checked = allClasses, onCheckedChange = { allClasses = it })
                            Text(tr("همهٔ کلاس‌ها", "All classes"))
                        }
                        if (!allClasses) {
                            CLASS_GROUPS.forEach { (grade, codes) ->
                                Text(tr("پایهٔ ${grade.toString().fa()}", "Grade ${grade.toString().fa()}"), style = MaterialTheme.typography.labelMedium, color = scheme.onSurfaceVariant)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                                    codes.forEach { code ->
                                        FilterChip(
                                            selected = code in picked,
                                            onClick = { picked = if (code in picked) picked - code else picked + code },
                                            label = { Text(tr("کلاس $code", "Class $code")) },
                                        )
                                    }
                                }
                            }
                        }

                        OutlinedTextField(
                            value = body,
                            onValueChange = { body = it },
                            label = { Text(tr("متن (هر خط یک پاراگراف)", "Text (one paragraph per line)")) },
                            minLines = 5,
                            modifier = Modifier.fillMaxWidth(),
                        )

                        Button(onClick = { publish() }, enabled = !busy) {
                            Text(if (busy) tr("در حال انتشار…", "Publishing…") else tr("انتشار", "Publish"))
                        }
                    }
                }
            } else {
                when {
                    loadError -> Text(tr("اطلاعیه‌ها بارگذاری نشد.", "Announcements failed to load."), color = scheme.error)
                    items == null -> Text(tr("در حال بارگذاری…", "Loading…"), color = scheme.onSurfaceVariant)
                    items!!.isEmpty() -> Text(tr("هنوز اطلاعیه‌ای ثبت نشده است.", "No announcements have been added yet."), color = scheme.onSurfaceVariant)
                }
                items.orEmpty().forEachIndexed { staggerIdx, a -> Box(Modifier.staggeredEnter(staggerIdx)) {
                    val scope2 = if (a.classes.isEmpty()) tr("همهٔ کلاس‌ها", "All classes") else a.classes.joinToString(tr("، ", ", ")) { classLabel(it) }
                    val when2 = if (a.postedDaysAgo == 0) tr("امروز", "Today") else tr("${a.postedDaysAgo.toString().fa()} روز پیش", "${a.postedDaysAgo.toString().fa()} days ago")
                    Card(colors = CardDefaults.cardColors(containerColor = scheme.surfaceContainerLow), shape = StaffItemShape, modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(a.title, style = MaterialTheme.typography.titleSmall)
                            Text("${a.author} • $scope2 • $when2", style = MaterialTheme.typography.bodySmall, color = scheme.onSurfaceVariant)
                            Text(a.summary, style = MaterialTheme.typography.bodyMedium)
                            Row(horizontalArrangement = Arrangement.End, modifier = Modifier.fillMaxWidth()) {
                                TextButton(onClick = { startEdit(a) }) { Text(tr("ویرایش", "Edit")) }
                                TextButton(onClick = { pendingDelete = a }) { Text(tr("حذف", "Delete"), color = scheme.error) }
                            }
                        }
                    }
                } }
            }
        }
    }

    pendingDelete?.let { a ->
        AlertDialog(
            onDismissRequest = { pendingDelete = null },
            title = { Text(tr("حذف اطلاعیه", "Delete announcement")) },
            text = { Text(tr("«${a.title}» حذف شود؟", "«${a.title}» be deleted?")) },
            confirmButton = {
                TextButton(onClick = {
                    pendingDelete = null
                    deleteNow(a)
                }) { Text(tr("حذف", "Delete"), color = scheme.error) }
            },
            dismissButton = { TextButton(onClick = { pendingDelete = null }) { Text(tr("انصراف", "Cancel")) } },
        )
    }
}
