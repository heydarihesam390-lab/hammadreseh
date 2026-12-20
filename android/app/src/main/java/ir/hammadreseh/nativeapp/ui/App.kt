package ir.hammadreseh.nativeapp.ui

import androidx.compose.runtime.Composable
import ir.hammadreseh.nativeapp.AppViewModel
import ir.hammadreseh.nativeapp.UiState

@Composable
fun App(vm: AppViewModel) {
    when (val state = vm.uiState) {
        UiState.Loading -> FullPageLoader()
        UiState.SignedOut -> LoginScreen(
            busy = vm.busy,
            error = vm.loginError,
            onSignIn = vm::signIn,
        )
        is UiState.SignedIn -> MainScreen(
            session = state.session,
            account = state.account,
            onSignOut = vm::signOut,
        )
    }
}
