package com.uttask.gradeos.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.doublePreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.uttask.gradeos.domain.UserProfile
import com.uttask.gradeos.domain.UtRules
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import java.io.IOException

private val Context.profileDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "ut_user_profile",
)

/**
 * Lightweight Preferences DataStore storing single-user UT profile settings directly on device
 * without keeping a heavy auth/session table in SQLite.
 */
class UserProfileStore(private val context: Context) {

    private object Keys {
        val FULL_NAME = stringPreferencesKey("full_name")
        val NIM = stringPreferencesKey("nim")
        val PRODI = stringPreferencesKey("prodi")
        val UPBJJ = stringPreferencesKey("upbjj")
        val TARGET_IPS = doublePreferencesKey("target_ips")
        val PORTAL_URL = stringPreferencesKey("portal_elearning_url")
        val UPDATED_AT = longPreferencesKey("updated_at_epoch_ms")
    }

    val profileFlow: Flow<UserProfile> = context.profileDataStore.data
        .catch { ex ->
            if (ex is IOException) emit(emptyPreferences()) else throw ex
        }
        .map { prefs ->
            val rawIps = prefs[Keys.TARGET_IPS] ?: 3.5
            UserProfile(
                fullName = prefs[Keys.FULL_NAME] ?: "",
                nim = prefs[Keys.NIM] ?: "",
                prodi = prefs[Keys.PRODI] ?: "",
                upbjj = prefs[Keys.UPBJJ] ?: "",
                targetIps = if (rawIps in 1.0..4.0) UtRules.round2(rawIps) else 3.5,
                portalElearningUrl = prefs[Keys.PORTAL_URL]?.takeIf { it.isNotBlank() }
                    ?: "https://elearning.ut.ac.id",
                updatedAtEpochMs = prefs[Keys.UPDATED_AT],
            )
        }
        .distinctUntilChanged()

    suspend fun saveProfile(profile: UserProfile) {
        val now = System.currentTimeMillis()
        context.profileDataStore.edit { prefs ->
            prefs[Keys.FULL_NAME] = profile.fullName.trim()
            prefs[Keys.NIM] = profile.nim.trim()
            prefs[Keys.PRODI] = profile.prodi.trim()
            prefs[Keys.UPBJJ] = profile.upbjj.trim()
            prefs[Keys.TARGET_IPS] = UtRules.round2(profile.targetIps.coerceIn(1.0, 4.0))
            prefs[Keys.PORTAL_URL] = profile.portalElearningUrl.trim()
                .ifEmpty { "https://elearning.ut.ac.id" }
            prefs[Keys.UPDATED_AT] = now
        }
    }

    suspend fun resetProfile() {
        context.profileDataStore.edit { it.clear() }
    }
}
