package com.uttask.gradeos

import android.app.Application
import com.uttask.gradeos.data.local.UserProfileStore
import com.uttask.gradeos.data.local.UtTaskDatabase
import com.uttask.gradeos.data.repository.UtTaskRepository

/**
 * Manual lightweight dependency container avoiding Hilt/Dagger reflection and extra APK/RAM cost.
 */
class AppContainer(application: Application) {
    val database: UtTaskDatabase by lazy { UtTaskDatabase.getInstance(application) }
    val profileStore: UserProfileStore by lazy { UserProfileStore(application) }
    val repository: UtTaskRepository by lazy { UtTaskRepository(database, profileStore) }
}

class UtTaskApplication : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
    }
}
