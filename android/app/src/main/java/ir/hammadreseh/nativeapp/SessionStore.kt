package ir.hammadreseh.nativeapp

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Keeps only the user id and the refresh token, in encrypted storage backed by the Android Keystore.
 * Nothing is written in plain text.
 */
class SessionStore(context: Context) {
    private val prefs: SharedPreferences by lazy {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "hm_session",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )
    }

    fun save(session: AuthSession) {
        prefs.edit()
            .putString(KEY_USER_ID, session.userId)
            .putString(KEY_REFRESH, session.refreshToken)
            .apply()
    }

    /** Returns (userId, refreshToken) if a session was saved. */
    fun load(): Pair<String, String>? {
        val userId = prefs.getString(KEY_USER_ID, null) ?: return null
        val refresh = prefs.getString(KEY_REFRESH, null) ?: return null
        return userId to refresh
    }

    fun clear() {
        prefs.edit().clear().apply()
    }

    private companion object {
        const val KEY_USER_ID = "user_id"
        const val KEY_REFRESH = "refresh_token"
    }
}
