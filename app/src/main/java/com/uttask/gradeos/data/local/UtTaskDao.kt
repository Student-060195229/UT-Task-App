package com.uttask.gradeos.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface UtTaskDao {

    // Semesters
    @Query("SELECT * FROM semesters ORDER BY is_active DESC, created_at_epoch_ms DESC")
    fun observeSemesters(): Flow<List<SemesterEntity>>

    @Query("SELECT * FROM semesters ORDER BY is_active DESC, created_at_epoch_ms DESC")
    suspend fun getAllSemesters(): List<SemesterEntity>

    @Query("SELECT COUNT(*) FROM semesters")
    suspend fun countSemesters(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertSemester(semester: SemesterEntity)

    @Query("UPDATE semesters SET nama_semester = :name, updated_at_epoch_ms = :updatedAt WHERE id = :id")
    suspend fun renameSemester(id: String, name: String, updatedAt: Long)

    @Query("UPDATE semesters SET is_active = CASE WHEN id = :activeId THEN 1 ELSE 0 END, updated_at_epoch_ms = :updatedAt")
    suspend fun setActiveSemester(activeId: String, updatedAt: Long)

    @Query("DELETE FROM semesters WHERE id = :id")
    suspend fun deleteSemester(id: String)

    // Courses & SQLite-aggregated Grade Summary
    @Query("SELECT * FROM courses WHERE id = :courseId LIMIT 1")
    fun observeCourseById(courseId: String): Flow<CourseEntity?>

    @Query("SELECT * FROM courses WHERE id = :courseId LIMIT 1")
    suspend fun getCourseById(courseId: String): CourseEntity?

    @Query("SELECT COUNT(*) FROM courses WHERE semester_id = :semesterId AND UPPER(kode_mk) = UPPER(:kodeMk) AND (:excludeId IS NULL OR id != :excludeId)")
    suspend fun countDuplicateCourseCode(semesterId: String, kodeMk: String, excludeId: String?): Int

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertCourse(course: CourseEntity)

    @Update
    suspend fun updateCourse(course: CourseEntity)

    @Query("UPDATE courses SET simulasi_uas = :simulasiUas, updated_at_epoch_ms = :updatedAt WHERE id = :courseId")
    suspend fun updateCourseSimulasiUas(courseId: String, simulasiUas: Double, updatedAt: Long)

    @Query("UPDATE courses SET is_generated = 1, updated_at_epoch_ms = :updatedAt WHERE id = :courseId")
    suspend fun markCourseGenerated(courseId: String, updatedAt: Long)

    @Query("DELETE FROM courses WHERE id = :courseId")
    suspend fun deleteCourse(courseId: String)

    @Query(
        """
        SELECT
            c.id AS course_id,
            c.semester_id AS semester_id,
            c.kode_mk AS kode_mk,
            c.nama_mk AS nama_mk,
            c.sks AS sks,
            c.skema AS skema,
            c.is_generated AS is_generated,
            c.tanggal_mulai_sesi1 AS tanggal_mulai_sesi1,
            c.nama_tutor AS nama_tutor,
            c.link_elearning AS link_elearning,
            c.link_drive AS link_drive,
            c.simulasi_uas AS simulasi_uas,
            SUM(CASE WHEN a.is_calendar_eligible = 1 THEN 1 ELSE 0 END) AS total_deadline,
            SUM(CASE WHEN a.is_calendar_eligible = 1 AND a.status = 'Selesai' THEN 1 ELSE 0 END) AS total_selesai,
            AVG(CASE WHEN a.kategori = 'Kehadiran' AND a.skor IS NOT NULL THEN a.skor END) AS avg_kehadiran,
            AVG(CASE WHEN a.kategori = 'Diskusi' AND a.skor IS NOT NULL THEN a.skor END) AS avg_diskusi,
            AVG(CASE WHEN a.kategori = 'Tugas Wajib' AND a.skor IS NOT NULL THEN a.skor END) AS avg_tugas_wajib,
            AVG(CASE WHEN a.kategori IN ('Tugas Wajib', 'Praktikum') AND a.skor IS NOT NULL THEN a.skor END) AS avg_tugas_praktik,
            AVG(CASE WHEN a.kategori = 'TMK' AND a.skor IS NOT NULL THEN a.skor END) AS avg_tmk
        FROM courses c
        LEFT JOIN course_activities a ON a.course_id = c.id
        WHERE c.semester_id = :semesterId
        GROUP BY c.id
        ORDER BY c.kode_mk ASC
        """,
    )
    fun observeCourseGradeAggregates(semesterId: String): Flow<List<CourseGradeAggregateRow>>

    @Query(
        """
        SELECT
            COUNT(a.id) AS total_deadline,
            COALESCE(SUM(CASE WHEN a.status = 'Selesai' THEN 1 ELSE 0 END), 0) AS selesai,
            COALESCE(SUM(CASE WHEN a.status = 'Draft' THEN 1 ELSE 0 END), 0) AS draft,
            COALESCE(SUM(CASE WHEN a.status = 'Belum' THEN 1 ELSE 0 END), 0) AS belum
        FROM course_activities a
        INNER JOIN courses c ON c.id = a.course_id
        WHERE c.semester_id = :semesterId AND a.is_calendar_eligible = 1
        """,
    )
    fun observeSemesterKpi(semesterId: String): Flow<SemesterKpiAggregateRow>

    @Query(
        """
        SELECT
            COALESCE(SUM(CASE WHEN a.calendar_sync_status = 'synced' THEN 1 ELSE 0 END), 0) AS synced,
            COALESCE(SUM(CASE WHEN a.calendar_sync_status = 'needs_update' THEN 1 ELSE 0 END), 0) AS needs_update,
            COALESCE(SUM(CASE WHEN a.calendar_sync_status NOT IN ('synced', 'needs_update') THEN 1 ELSE 0 END), 0) AS not_synced
        FROM course_activities a
        INNER JOIN courses c ON c.id = a.course_id
        WHERE c.semester_id = :semesterId AND a.is_calendar_eligible = 1
        """,
    )
    fun observeSyncStats(semesterId: String): Flow<SyncStatsRow>

    // Course Activities
    @Query("SELECT * FROM course_activities WHERE course_id = :courseId ORDER BY sesi_ke ASC, activity_code ASC")
    fun observeActivitiesForCourse(courseId: String): Flow<List<CourseActivityEntity>>

    @Query("SELECT * FROM course_activities WHERE id = :activityId LIMIT 1")
    suspend fun getActivityById(activityId: String): CourseActivityEntity?

    @Query("SELECT activity_code FROM course_activities WHERE course_id = :courseId")
    suspend fun getActivityCodesForCourse(courseId: String): List<String>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertActivitiesIgnoreDuplicates(activities: List<CourseActivityEntity>): List<Long>

    @Update
    suspend fun updateActivity(activity: CourseActivityEntity)

    @Query(
        """
        SELECT
            a.id,
            a.course_id,
            a.activity_code,
            c.kode_mk,
            c.nama_mk,
            c.sks,
            c.skema,
            c.link_elearning,
            c.link_drive,
            a.tahap_label,
            a.topik_modul,
            a.kategori,
            a.deskripsi_checklist,
            a.deadline_epoch_ms,
            a.status,
            a.calendar_sync_status
        FROM course_activities a
        INNER JOIN courses c ON c.id = a.course_id
        WHERE c.semester_id = :semesterId
          AND a.is_calendar_eligible = 1
          AND a.status != 'Selesai'
          AND a.deadline_epoch_ms IS NOT NULL
          AND a.deadline_epoch_ms <= :maxEpochMs
        ORDER BY a.deadline_epoch_ms ASC
        LIMIT 25
        """,
    )
    fun observeUrgentDeadlines(semesterId: String, maxEpochMs: Long): Flow<List<JoinedTrackerActivityRow>>

    @Query(
        """
        SELECT
            a.id,
            a.course_id,
            a.activity_code,
            c.kode_mk,
            c.nama_mk,
            c.sks,
            c.skema,
            c.link_elearning,
            c.link_drive,
            a.tahap_label,
            a.topik_modul,
            a.kategori,
            a.deskripsi_checklist,
            a.deadline_epoch_ms,
            a.status,
            a.calendar_sync_status
        FROM course_activities a
        INNER JOIN courses c ON c.id = a.course_id
        WHERE c.semester_id = :semesterId
          AND a.is_calendar_eligible = 1
          AND (:courseId IS NULL OR a.course_id = :courseId)
          AND (:kategori IS NULL OR a.kategori = :kategori)
          AND (
              (:statusMode = 'ACTIVE' AND a.status != 'Selesai')
              OR (:statusMode = 'ALL')
              OR (a.status = :statusMode)
          )
          AND (
              :searchQuery = ''
              OR LOWER(a.topik_modul) LIKE '%' || LOWER(:searchQuery) || '%'
              OR LOWER(a.tahap_label) LIKE '%' || LOWER(:searchQuery) || '%'
              OR LOWER(c.kode_mk) LIKE '%' || LOWER(:searchQuery) || '%'
              OR LOWER(c.nama_mk) LIKE '%' || LOWER(:searchQuery) || '%'
          )
        ORDER BY CASE WHEN a.deadline_epoch_ms IS NULL THEN 1 ELSE 0 END, a.deadline_epoch_ms ASC
        """,
    )
    fun observeFilteredTrackerActivities(
        semesterId: String,
        courseId: String?,
        kategori: String?,
        statusMode: String,
        searchQuery: String,
    ): Flow<List<JoinedTrackerActivityRow>>

    @Query(
        """
        SELECT
            a.id,
            a.course_id,
            a.activity_code,
            c.kode_mk,
            c.nama_mk,
            c.sks,
            c.skema,
            c.link_elearning,
            c.link_drive,
            a.tahap_label,
            a.topik_modul,
            a.kategori,
            a.deskripsi_checklist,
            a.deadline_epoch_ms,
            a.status,
            a.calendar_sync_status
        FROM course_activities a
        INNER JOIN courses c ON c.id = a.course_id
        WHERE c.semester_id = :semesterId
          AND a.is_calendar_eligible = 1
          AND a.deadline_epoch_ms IS NOT NULL
          AND (:onlyIncomplete = 0 OR a.status != 'Selesai')
        ORDER BY a.deadline_epoch_ms ASC
        """,
    )
    suspend fun getExportableActivities(semesterId: String, onlyIncomplete: Boolean): List<JoinedTrackerActivityRow>

    @Query(
        """
        SELECT
            a.id,
            a.course_id,
            a.activity_code,
            c.kode_mk,
            c.nama_mk,
            c.sks,
            c.skema,
            c.link_elearning,
            c.link_drive,
            a.tahap_label,
            a.topik_modul,
            a.kategori,
            a.deskripsi_checklist,
            a.deadline_epoch_ms,
            a.status,
            a.calendar_sync_status
        FROM course_activities a
        INNER JOIN courses c ON c.id = a.course_id
        WHERE a.course_id = :courseId
          AND a.is_calendar_eligible = 1
          AND a.deadline_epoch_ms IS NOT NULL
        ORDER BY a.deadline_epoch_ms ASC
        """,
    )
    suspend fun getExportableActivitiesForCourse(courseId: String): List<JoinedTrackerActivityRow>

    @Query(
        """
        UPDATE course_activities
        SET calendar_sync_status = 'synced',
            last_synced_at_epoch_ms = :syncedAt,
            updated_at_epoch_ms = :syncedAt
        WHERE id IN (:activityIds)
        """,
    )
    suspend fun markActivitiesSynced(activityIds: List<String>, syncedAt: Long)

    // Bounded Sync Logs
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertSyncLogs(logs: List<CalendarSyncLogEntity>)

    @Query("SELECT * FROM calendar_sync_logs ORDER BY created_at_epoch_ms DESC LIMIT :limit")
    fun observeSyncLogs(limit: Int = 20): Flow<List<CalendarSyncLogEntity>>

    @Query(
        """
        DELETE FROM calendar_sync_logs
        WHERE id NOT IN (
            SELECT id FROM calendar_sync_logs
            ORDER BY created_at_epoch_ms DESC
            LIMIT 100
        )
        """,
    )
    suspend fun pruneOldSyncLogs()

    // Reset Data
    @Query("DELETE FROM calendar_sync_logs")
    suspend fun clearSyncLogs()

    @Query("DELETE FROM semesters")
    suspend fun clearAllSemesters()
}
