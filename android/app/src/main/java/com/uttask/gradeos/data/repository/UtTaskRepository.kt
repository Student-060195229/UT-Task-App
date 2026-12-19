package com.uttask.gradeos.data.repository

import androidx.room.withTransaction
import com.uttask.gradeos.data.local.CalendarSyncLogEntity
import com.uttask.gradeos.data.local.CourseActivityEntity
import com.uttask.gradeos.data.local.CourseEntity
import com.uttask.gradeos.data.local.JoinedTrackerActivityRow
import com.uttask.gradeos.data.local.EmptyStarterBuilder
import com.uttask.gradeos.data.local.SemesterEntity
import com.uttask.gradeos.data.local.SemesterKpiAggregateRow
import com.uttask.gradeos.data.local.UserProfileStore
import com.uttask.gradeos.data.local.UtTaskDatabase
import com.uttask.gradeos.domain.ActivityCategory
import com.uttask.gradeos.domain.CourseGradeSummary
import com.uttask.gradeos.domain.CourseInput
import com.uttask.gradeos.domain.SyncStatus
import com.uttask.gradeos.domain.TaskStatus
import com.uttask.gradeos.domain.UserProfile
import com.uttask.gradeos.domain.UtRules
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext
import java.util.UUID

class UtTaskRepository(
    private val db: UtTaskDatabase,
    private val profileStore: UserProfileStore,
) {
    private val dao = db.utTaskDao()

    val profileFlow: Flow<UserProfile> = profileStore.profileFlow
    val semestersFlow: Flow<List<SemesterEntity>> = dao.observeSemesters().distinctUntilChanged()

    suspend fun ensureSeeded() = withContext(Dispatchers.IO) {
        db.withTransaction {
            if (dao.countSemesters() == 0) {
                dao.insertSemester(EmptyStarterBuilder.buildDefaultSemester())
            }
        }
    }

    suspend fun resetDemoData() = withContext(Dispatchers.IO) {
        db.withTransaction {
            dao.clearSyncLogs()
            dao.clearAllSemesters()
            dao.insertSemester(EmptyStarterBuilder.buildDefaultSemester())
        }
        profileStore.resetProfile()
    }

    // -------------------------------------------------------------------------
    // Semesters
    // -------------------------------------------------------------------------
    suspend fun createSemester(nama: String): SemesterEntity = withContext(Dispatchers.IO) {
        val trimmed = nama.trim()
        require(trimmed.isNotEmpty()) { "Nama semester tidak boleh kosong." }
        val now = System.currentTimeMillis()
        val entity = SemesterEntity(
            id = "sem-${UUID.randomUUID()}",
            namaSemester = trimmed,
            isActive = true,
            createdAtEpochMs = now,
            updatedAtEpochMs = now,
        )
        db.withTransaction {
            dao.insertSemester(entity)
            dao.setActiveSemester(entity.id, now)
        }
        entity
    }

    suspend fun renameSemester(id: String, nama: String) = withContext(Dispatchers.IO) {
        val trimmed = nama.trim()
        require(trimmed.isNotEmpty()) { "Nama semester tidak boleh kosong." }
        dao.renameSemester(id, trimmed, System.currentTimeMillis())
    }

    suspend fun setActiveSemester(id: String) = withContext(Dispatchers.IO) {
        dao.setActiveSemester(id, System.currentTimeMillis())
    }

    suspend fun deleteSemester(id: String) = withContext(Dispatchers.IO) {
        db.withTransaction {
            dao.deleteSemester(id)
            val remaining = dao.getAllSemesters()
            if (remaining.isNotEmpty() && remaining.none { it.isActive }) {
                dao.setActiveSemester(remaining.first().id, System.currentTimeMillis())
            }
        }
    }

    // -------------------------------------------------------------------------
    // Courses & Aggregated Grade Projections
    // -------------------------------------------------------------------------
    fun observeCourseSummaries(semesterId: String): Flow<List<CourseGradeSummary>> =
        dao.observeCourseGradeAggregates(semesterId)
            .map { rows -> rows.map(UtRules::mapAggregateToSummary) }
            .distinctUntilChanged()

    fun observeSemesterKpi(semesterId: String): Flow<SemesterKpiAggregateRow> =
        dao.observeSemesterKpi(semesterId).distinctUntilChanged()

    fun observeCourseById(courseId: String): Flow<CourseEntity?> =
        dao.observeCourseById(courseId).distinctUntilChanged()

    fun observeActivitiesForCourse(courseId: String): Flow<List<CourseActivityEntity>> =
        dao.observeActivitiesForCourse(courseId).distinctUntilChanged()

    suspend fun createCourse(input: CourseInput): CourseEntity = withContext(Dispatchers.IO) {
        val error = UtRules.validateCourseInput(input)
        require(error == null) { error ?: "Data mata kuliah tidak valid." }

        val kode = input.kodeMk.trim().uppercase()
        val now = System.currentTimeMillis()
        val entity = CourseEntity(
            id = "course-${UUID.randomUUID()}",
            semesterId = input.semesterId,
            kodeMk = kode,
            namaMk = input.namaMk.trim(),
            sks = input.sks,
            skema = input.skema.label,
            tanggalMulaiSesi1 = input.tanggalMulaiSesi1,
            namaTutor = input.namaTutor?.trim()?.ifEmpty { null },
            linkElearning = input.linkElearning?.trim()?.ifEmpty { null },
            linkDrive = input.linkDrive?.trim()?.ifEmpty { null },
            simulasiUas = input.simulasiUas,
            isGenerated = false,
            createdAtEpochMs = now,
            updatedAtEpochMs = now,
        )
        db.withTransaction {
            val dup = dao.countDuplicateCourseCode(input.semesterId, kode, excludeId = null)
            if (dup > 0) {
                throw IllegalArgumentException("Kode MK $kode sudah terdaftar pada semester ini.")
            }
            dao.insertCourse(entity)
        }
        entity
    }

    suspend fun updateCourse(courseId: String, input: CourseInput): CourseEntity =
        withContext(Dispatchers.IO) {
            val error = UtRules.validateCourseInput(input)
            require(error == null) { error ?: "Data mata kuliah tidak valid." }

            val kode = input.kodeMk.trim().uppercase()
            val now = System.currentTimeMillis()
            db.withTransaction {
                val prev = dao.getCourseById(courseId)
                    ?: throw IllegalArgumentException("Mata kuliah tidak ditemukan.")
                val dup = dao.countDuplicateCourseCode(prev.semesterId, kode, excludeId = courseId)
                if (dup > 0) {
                    throw IllegalArgumentException("Kode MK $kode sudah terdaftar pada semester ini.")
                }
                val updated = prev.copy(
                    kodeMk = kode,
                    namaMk = input.namaMk.trim(),
                    sks = input.sks,
                    skema = input.skema.label,
                    tanggalMulaiSesi1 = input.tanggalMulaiSesi1,
                    namaTutor = input.namaTutor?.trim()?.ifEmpty { null },
                    linkElearning = input.linkElearning?.trim()?.ifEmpty { null },
                    linkDrive = input.linkDrive?.trim()?.ifEmpty { null },
                    simulasiUas = input.simulasiUas,
                    updatedAtEpochMs = now,
                )
                dao.updateCourse(updated)
                updated
            }
        }

    suspend fun updateSimulasiUas(courseId: String, simulasiUas: Double) =
        withContext(Dispatchers.IO) {
            dao.updateCourseSimulasiUas(
                courseId = courseId,
                simulasiUas = simulasiUas.coerceIn(0.0, 100.0),
                updatedAt = System.currentTimeMillis(),
            )
        }

    suspend fun deleteCourse(courseId: String) = withContext(Dispatchers.IO) {
        dao.deleteCourse(courseId)
    }

    suspend fun generateCourseActivities(courseId: String): Int = withContext(Dispatchers.IO) {
        db.withTransaction {
            val course = dao.getCourseById(courseId)
                ?: throw IllegalArgumentException("Mata kuliah tidak ditemukan.")
            val existingCodes = dao.getActivityCodesForCourse(courseId).toMutableSet()
            val now = System.currentTimeMillis()
            val drafts = UtRules.generateActivitiesForCourse(course, existingCodes, now)
            val insertedCount = if (drafts.isNotEmpty()) {
                dao.insertActivitiesIgnoreDuplicates(drafts).count { it != -1L }
            } else {
                0
            }
            dao.markCourseGenerated(courseId, now)
            insertedCount
        }
    }

    // -------------------------------------------------------------------------
    // Activities & Urgent Deadlines & Calendar Sync
    // -------------------------------------------------------------------------
    fun observeUrgentDeadlines(semesterId: String): Flow<List<JoinedTrackerActivityRow>> {
        val maxEpoch = UtRules.endOfWibDayPlusDays(3)
        return dao.observeUrgentDeadlines(semesterId, maxEpoch).distinctUntilChanged()
    }

    fun observeFilteredTracker(
        semesterId: String,
        courseId: String?,
        kategori: String?,
        statusMode: String,
        searchQuery: String,
    ): Flow<List<JoinedTrackerActivityRow>> =
        dao.observeFilteredTrackerActivities(
            semesterId = semesterId,
            courseId = courseId,
            kategori = kategori,
            statusMode = statusMode,
            searchQuery = searchQuery.trim(),
        ).distinctUntilChanged()

    suspend fun getExportableActivities(
        semesterId: String,
        onlyIncomplete: Boolean,
    ): List<JoinedTrackerActivityRow> = withContext(Dispatchers.IO) {
        dao.getExportableActivities(semesterId, onlyIncomplete)
    }

    suspend fun updateActivityStatus(activityId: String, nextStatus: TaskStatus) =
        withContext(Dispatchers.IO) {
            val now = System.currentTimeMillis()
            db.withTransaction {
                val prev = dao.getActivityById(activityId) ?: return@withTransaction
                val nextSkor = if (
                    nextStatus == TaskStatus.SELESAI &&
                    prev.kategori == ActivityCategory.KEHADIRAN.label &&
                    prev.skor == null
                ) {
                    100.0
                } else {
                    prev.skor
                }
                val nextSync = if (
                    prev.calendarSyncStatus == SyncStatus.SYNCED.code &&
                    prev.status != nextStatus.label
                ) {
                    SyncStatus.NEEDS_UPDATE.code
                } else {
                    prev.calendarSyncStatus
                }
                dao.updateActivity(
                    prev.copy(
                        status = nextStatus.label,
                        skor = nextSkor,
                        calendarSyncStatus = nextSync,
                        updatedAtEpochMs = now,
                    ),
                )
                if (
                    nextStatus == TaskStatus.SELESAI &&
                    prev.status != TaskStatus.SELESAI.label &&
                    prev.isCalendarEligible
                ) {
                    dao.insertSyncLogs(
                        listOf(
                            CalendarSyncLogEntity(
                                id = "log-${UUID.randomUUID()}",
                                activityId = activityId,
                                action = "mark_completed_disable_alarm",
                                provider = "local_status",
                                statusCode = 200,
                                message = "Status berubah ke Selesai — label kalender [SELESAI] aktif & alarm nonaktif.",
                                createdAtEpochMs = now,
                            ),
                        ),
                    )
                    dao.pruneOldSyncLogs()
                }
            }
        }

    suspend fun updateActivityScore(activityId: String, score: Double?) =
        withContext(Dispatchers.IO) {
            val now = System.currentTimeMillis()
            db.withTransaction {
                val prev = dao.getActivityById(activityId) ?: return@withTransaction
                dao.updateActivity(prev.copy(skor = score?.coerceIn(0.0, 100.0), updatedAtEpochMs = now))
            }
        }

    suspend fun updateActivityNotes(
        activityId: String,
        linkJawaban: String?,
        catatanTutor: String?,
    ) = withContext(Dispatchers.IO) {
        val trimmedLink = linkJawaban?.trim()?.ifEmpty { null }
        require(UtRules.isValidOptionalUrl(trimmedLink)) {
            "Tautan jawaban harus diawali http:// atau https://."
        }
        val now = System.currentTimeMillis()
        db.withTransaction {
            val prev = dao.getActivityById(activityId) ?: return@withTransaction
            dao.updateActivity(
                prev.copy(
                    linkJawaban = trimmedLink,
                    catatanTutor = catatanTutor?.trim()?.ifEmpty { null },
                    updatedAtEpochMs = now,
                ),
            )
        }
    }

    suspend fun recordCalendarSync(
        activityIds: List<String>,
        provider: String,
        action: String,
        message: String,
    ) = withContext(Dispatchers.IO) {
        if (activityIds.isEmpty()) return@withContext
        val now = System.currentTimeMillis()
        db.withTransaction {
            dao.markActivitiesSynced(activityIds, now)
            val logs = activityIds.take(20).map { actId ->
                CalendarSyncLogEntity(
                    id = "log-${UUID.randomUUID()}",
                    activityId = actId,
                    action = action,
                    provider = provider,
                    statusCode = 200,
                    message = message,
                    createdAtEpochMs = now,
                )
            }
            dao.insertSyncLogs(logs)
            dao.pruneOldSyncLogs()
        }
    }

    fun observeSyncLogs(limit: Int = 20): Flow<List<CalendarSyncLogEntity>> =
        dao.observeSyncLogs(limit).distinctUntilChanged()

    // -------------------------------------------------------------------------
    // Profile (Preferences DataStore)
    // -------------------------------------------------------------------------
    suspend fun saveProfile(profile: UserProfile) {
        val error = UtRules.validateProfile(profile)
        require(error == null) { error ?: "Profil tidak valid." }
        profileStore.saveProfile(profile)
    }
}
