package ir.hammadreseh.nativeapp

import android.content.Context
import android.content.SharedPreferences
import androidx.compose.runtime.mutableStateOf

/**
 * Device settings from the web profile (`Prefs` in `store.ts`): theme, accent, text size, motion,
 * haptics, notification toggles and quiet hours. Stored only on this device.
 */
object AppPrefs {
    private const val PREFS = "app_prefs"

    /** "system" | "light" | "dark" */
    val theme = mutableStateOf("system")
    /** One of the web accent ids; "indigo" is the default palette. */
    val accent = mutableStateOf("indigo")
    /** "small" | "normal" | "large" */
    val textScale = mutableStateOf("normal")
    /** "fa" (Persian, default) | "en" (English). */
    val language = mutableStateOf("fa")
    val reduceMotion = mutableStateOf(false)
    val haptics = mutableStateOf(true)
    val notifyHomework = mutableStateOf(true)
    val notifyAnnouncements = mutableStateOf(true)
    val notifyClassReminder = mutableStateOf(false)
    val quietHours = mutableStateOf(true)

    private var prefs: SharedPreferences? = null

    /** Call once at start-up, before the first composition. */
    fun init(context: Context) {
        val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        prefs = p
        theme.value = p.getString("theme", "system") ?: "system"
        accent.value = p.getString("accent", "indigo") ?: "indigo"
        textScale.value = p.getString("textScale", "normal") ?: "normal"
        language.value = p.getString("language", "fa") ?: "fa"
        reduceMotion.value = p.getBoolean("reduceMotion", false)
        haptics.value = p.getBoolean("haptics", true)
        notifyHomework.value = p.getBoolean("notifyHomework", true)
        notifyAnnouncements.value = p.getBoolean("notifyAnnouncements", true)
        notifyClassReminder.value = p.getBoolean("notifyClassReminder", false)
        quietHours.value = p.getBoolean("quietHours", true)
    }

    fun setTheme(v: String) { theme.value = v; putString("theme", v) }
    fun setAccent(v: String) { accent.value = v; putString("accent", v) }
    fun setTextScale(v: String) { textScale.value = v; putString("textScale", v) }
    fun setLanguage(v: String) { language.value = v; putString("language", v) }
    fun setReduceMotion(v: Boolean) { reduceMotion.value = v; putBoolean("reduceMotion", v) }
    fun setHaptics(v: Boolean) { haptics.value = v; putBoolean("haptics", v) }
    fun setNotifyHomework(v: Boolean) { notifyHomework.value = v; putBoolean("notifyHomework", v) }
    fun setNotifyAnnouncements(v: Boolean) { notifyAnnouncements.value = v; putBoolean("notifyAnnouncements", v) }
    fun setNotifyClassReminder(v: Boolean) { notifyClassReminder.value = v; putBoolean("notifyClassReminder", v) }
    fun setQuietHours(v: Boolean) { quietHours.value = v; putBoolean("quietHours", v) }

    private fun putString(key: String, v: String) { prefs?.edit()?.putString(key, v)?.apply() }
    private fun putBoolean(key: String, v: Boolean) { prefs?.edit()?.putBoolean(key, v)?.apply() }
}
