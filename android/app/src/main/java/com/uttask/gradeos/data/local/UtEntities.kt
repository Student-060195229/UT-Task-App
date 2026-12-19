package com.uttask.gradeos.data.local

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "semesters",
    indices = [Index(value = ["is_active", "created_at_epoch_ms"])],
)
data class SemesterEntity(
    @PrimaryKey val id: String,
    @ColumnInfo(name = "nama_semester") val namaSemester: String,
    @ColumnInfo(name = "is_active") val isActive: Boolean,
    @ColumnInfo(name = "created_at_epoch_ms") val createdAtEpochMs: Long,
    @ColumnInfo(name = "updated_at_epoch_ms") val updatedAtEpochMs: Long,
)

@Entity(
    tableName = "courses",
    foreignKeys = [
        ForeignKey(
            entity = SemesterEntity::class,
            parentColumns = ["id"],
            childColumns = ["semester_id"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [
        Index(value = ["semester_id"]),
        Index(value = ["semester_id", "kode_mk"], unique = true),
    ],
)
data class CourseEntity(
    @PrimaryKey val id: String,
    @ColumnInfo(name = "semester_id") val semesterId: String,
    @ColumnInfo(name = "kode_mk") val kodeMk: String,
    @ColumnInfo(name = "nama_mk") val namaMk: String,
    val sks: Int,
    val skema: String,
    @ColumnInfo(name = "tanggal_mulai_sesi1") val tanggalMulaiSesi1: String,
    @ColumnInfo(name = "nama_tutor") val namaTutor: String?,
    @ColumnInfo(name = "link_elearning") val linkElearning: String?,
    @ColumnInfo(name = "link_drive") val linkDrive: String?,
    @ColumnInfo(name = "simulasi_uas") val simulasiUas: Double,
    @ColumnInfo(name = "is_generated") val isGenerated: Boolean,
    @ColumnInfo(name = "created_at_epoch_ms") val createdAtEpochMs: Long,
    @ColumnInfo(name = "updated_at_epoch_ms") val updatedAtEpochMs: Long,
)

@Entity(
    tableName = "course_activities",
    foreignKeys = [
        ForeignKey(
            entity = CourseEntity::class,
            parentColumns = ["id"],
            childColumns = ["course_id"],
            onDelete = ForeignKey.CASCADE,
        ),
    ],
    indices = [
        Index(value = ["course_id"]),
        Index(value = ["course_id", "activity_code"], unique = true),
        Index(value = ["course_id", "is_calendar_eligible", "status"]),
        Index(value = ["deadline_epoch_ms"]),
    ],
)
data class CourseActivityEntity(
    @PrimaryKey val id: String,
    @ColumnInfo(name = "course_id") val courseId: String,
    @ColumnInfo(name = "activity_code") val activityCode: String,
    @ColumnInfo(name = "sesi_ke") val sesiKe: Int,
    @ColumnInfo(name = "tahap_label") val tahapLabel: String,
    @ColumnInfo(name = "topik_modul") val topikModul: String,
    val kategori: String,
    @ColumnInfo(name = "deskripsi_checklist") val deskripsiChecklist: String?,
    @ColumnInfo(name = "deadline_epoch_ms") val deadlineEpochMs: Long?,
    val status: String,
    val skor: Double?,
    @ColumnInfo(name = "link_jawaban") val linkJawaban: String?,
    @ColumnInfo(name = "catatan_tutor") val catatanTutor: String?,
    @ColumnInfo(name = "is_calendar_eligible") val isCalendarEligible: Boolean,
    @ColumnInfo(name = "calendar_sync_status") val calendarSyncStatus: String,
    @ColumnInfo(name = "last_synced_at_epoch_ms") val lastSyncedAtEpochMs: Long?,
    @ColumnInfo(name = "created_at_epoch_ms") val createdAtEpochMs: Long,
    @ColumnInfo(name = "updated_at_epoch_ms") val updatedAtEpochMs: Long,
)

@Entity(
    tableName = "calendar_sync_logs",
    indices = [
        Index(value = ["created_at_epoch_ms"]),
        Index(value = ["activity_id"]),
    ],
)
data class CalendarSyncLogEntity(
    @PrimaryKey val id: String,
    @ColumnInfo(name = "activity_id") val activityId: String,
    val action: String,
    val provider: String,
    @ColumnInfo(name = "status_code") val statusCode: Int,
    val message: String?,
    @ColumnInfo(name = "created_at_epoch_ms") val createdAtEpochMs: Long,
)

/**
 * SQLite projection computing course grade averages and completion counts in native C SQLite,
 * avoiding loading full activity lists into JVM heap on Dashboard & Courses screens.
 */
data class CourseGradeAggregateRow(
    @ColumnInfo(name = "course_id") val courseId: String,
    @ColumnInfo(name = "semester_id") val semesterId: String,
    @ColumnInfo(name = "kode_mk") val kodeMk: String,
    @ColumnInfo(name = "nama_mk") val namaMk: String,
    val sks: Int,
    val skema: String,
    @ColumnInfo(name = "is_generated") val isGenerated: Boolean,
    @ColumnInfo(name = "tanggal_mulai_sesi1") val tanggalMulaiSesi1: String,
    @ColumnInfo(name = "nama_tutor") val namaTutor: String?,
    @ColumnInfo(name = "link_elearning") val linkElearning: String?,
    @ColumnInfo(name = "link_drive") val linkDrive: String?,
    @ColumnInfo(name = "simulasi_uas") val simulasiUas: Double,
    @ColumnInfo(name = "total_deadline") val totalDeadline: Int,
    @ColumnInfo(name = "total_selesai") val totalSelesai: Int,
    @ColumnInfo(name = "avg_kehadiran") val avgKehadiran: Double?,
    @ColumnInfo(name = "avg_diskusi") val avgDiskusi: Double?,
    @ColumnInfo(name = "avg_tugas_wajib") val avgTugasWajib: Double?,
    @ColumnInfo(name = "avg_tugas_praktik") val avgTugasPraktik: Double?,
    @ColumnInfo(name = "avg_tmk") val avgTmk: Double?,
)

/** Lightweight single-row SQLite aggregation for Dashboard KPI strip. */
data class SemesterKpiAggregateRow(
    @ColumnInfo(name = "total_deadline") val totalDeadline: Int,
    val selesai: Int,
    val draft: Int,
    val belum: Int,
)

/** Joined projection for Urgent Deadlines & Global Tracker without extra in-memory Maps. */
data class JoinedTrackerActivityRow(
    val id: String,
    @ColumnInfo(name = "course_id") val courseId: String,
    @ColumnInfo(name = "activity_code") val activityCode: String,
    @ColumnInfo(name = "kode_mk") val kodeMk: String,
    @ColumnInfo(name = "nama_mk") val namaMk: String,
    val sks: Int,
    val skema: String,
    @ColumnInfo(name = "link_elearning") val linkElearning: String?,
    @ColumnInfo(name = "link_drive") val linkDrive: String?,
    @ColumnInfo(name = "tahap_label") val tahapLabel: String,
    @ColumnInfo(name = "topik_modul") val topikModul: String,
    val kategori: String,
    @ColumnInfo(name = "deskripsi_checklist") val deskripsiChecklist: String?,
    @ColumnInfo(name = "deadline_epoch_ms") val deadlineEpochMs: Long?,
    val status: String,
    @ColumnInfo(name = "calendar_sync_status") val calendarSyncStatus: String,
)
