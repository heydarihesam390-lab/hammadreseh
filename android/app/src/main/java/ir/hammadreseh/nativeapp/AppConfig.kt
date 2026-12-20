package ir.hammadreseh.nativeapp

/**
 * Public project settings, the same values as the web and Windows apps.
 * Only the URL and the publishable key belong here. The secret key must never be added to the app.
 */
object AppConfig {
    const val SUPABASE_URL = "https://jwkcbpsxtcqqsrxzujlx.supabase.co"
    const val PUBLISHABLE_KEY = "sb_publishable_LweEX3PDB3YkDmnU84uXvA_ADtMyQiH"

    /** Must match INTERNAL_DOMAIN in the web app (src/lib/auth.ts). */
    const val INTERNAL_DOMAIN = "students.hammadreseh.internal"
}
