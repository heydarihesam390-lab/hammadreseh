package ir.hammadreseh.nativeapp

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.lifecycle.viewmodel.compose.viewModel
import ir.hammadreseh.nativeapp.ui.App
import ir.hammadreseh.nativeapp.AppViewModel
import ir.hammadreseh.nativeapp.ui.HamTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        ir.hammadreseh.nativeapp.AppPrefs.init(this)
        setContent {
            HamTheme {
                // The app is written in Persian: layout follows right-to-left.
                CompositionLocalProvider(LocalLayoutDirection provides if (isEnglish) LayoutDirection.Ltr else LayoutDirection.Rtl) {
                    App(viewModel<AppViewModel>())
                }
            }
        }
    }
}
