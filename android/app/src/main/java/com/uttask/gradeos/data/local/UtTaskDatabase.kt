package com.uttask.gradeos.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        SemesterEntity::class,
        CourseEntity::class,
        CourseActivityEntity::class,
        CalendarSyncLogEntity::class,
    ],
    version = 1,
    exportSchema = true,
)
abstract class UtTaskDatabase : RoomDatabase() {
    abstract fun utTaskDao(): UtTaskDao

    companion object {
        private const val DB_NAME = "ut_task_grade_os.db"

        @Volatile
        private var instance: UtTaskDatabase? = null

        fun getInstance(context: Context): UtTaskDatabase =
            instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    UtTaskDatabase::class.java,
                    DB_NAME,
                )
                    // WAL enables fast concurrent reads & writes with low memory churn
                    .setJournalMode(JournalMode.WRITE_AHEAD_LOGGING)
                    .build()
                    .also { instance = it }
            }
    }
}
