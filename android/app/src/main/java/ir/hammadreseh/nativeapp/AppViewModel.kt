package ir.hammadreseh.nativeapp

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

sealed interface UiState {
    data object Loading : UiState
    data object SignedOut : UiState
    data class SignedIn(val session: AuthSession, val account: AccountInfo) : UiState
}

class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val store = SessionStore(app)

    var uiState by mutableStateOf<UiState>(UiState.Loading)
        private set

    var loginError by mutableStateOf<String?>(null)
        private set

    var busy by mutableStateOf(false)
        private set

    init {
        viewModelScope.launch {
            val saved = store.load()
            if (saved == null) {
                uiState = UiState.SignedOut
                return@launch
            }
            val restored = withContext(Dispatchers.IO) {
                runCatching {
                    val session = SupabaseApi.refresh(saved.second)
                    store.save(session)
                    session to SupabaseApi.loadAccount(session)
                }
            }
            restored.onSuccess { (session, account) ->
                uiState = UiState.SignedIn(session, account)
            }.onFailure {
                // Expired or unreachable: ask for sign-in again. An expired token means the stored session is no longer valid.
                if (it is AuthException) store.clear()
                uiState = UiState.SignedOut
            }
        }
    }

    fun signIn(username: String, password: String) {
        if (busy) return
        busy = true
        loginError = null
        viewModelScope.launch {
            val result = withContext(Dispatchers.IO) {
                runCatching {
                    val session = SupabaseApi.signIn(username, password)
                    val account = SupabaseApi.loadAccount(session)
                    store.save(session)
                    session to account
                }
            }
            result.onSuccess { (session, account) ->
                uiState = UiState.SignedIn(session, account)
            }.onFailure {
                loginError = if (it is AuthException) it.message else tr("ورود انجام نشد. اتصال اینترنت را بررسی کنید.", "Sign-in failed. Check your internet connection.")
            }
            busy = false
        }
    }

    fun signOut() {
        val current = uiState as? UiState.SignedIn ?: return
        viewModelScope.launch {
            withContext(Dispatchers.IO) { SupabaseApi.signOut(current.session) }
            store.clear()
            ir.hammadreseh.nativeapp.ui.ScreenCache.clear()
            uiState = UiState.SignedOut
        }
    }
}
