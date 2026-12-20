package ir.hammadreseh.nativeapp.ui

import ir.hammadreseh.nativeapp.tr
import ir.hammadreseh.nativeapp.isEnglish

/**
 * Data loaded for a screen, kept while the app runs so going back to a screen does not show the loader again.
 * Data is refreshed only by the user (pull down). Cleared on sign-out.
 */
object ScreenCache {
    private val values = HashMap<String, Any>()

    @Suppress("UNCHECKED_CAST")
    fun <T> get(key: String): T? = values[key] as T?

    fun put(key: String, value: Any) {
        values[key] = value
    }

    fun clear() = values.clear()
}
