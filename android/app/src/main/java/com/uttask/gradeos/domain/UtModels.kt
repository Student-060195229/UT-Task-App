package com.uttask.gradeos.domain

import androidx.compose.runtime.Immutable

enum class UtScheme(
    val label: String,
    val tutorialWeight: Double,
    val uasWeight: Double,
    val breakdown: String,
) {
    TUTON(
        label = "Tuton",
        tutorialWeight = 0.3,
        uasWeight = 0.7,
        breakdown = "Kehadiran 20% + Diskusi 30% + Tugas Wajib 50% (Kontribusi 30% NA)",
    ),
    TUTON_PRAKTIKUM(
        label = "Tuton + Praktikum",
        tutorialWeight = 0.3,
        uasWeight = 0.7,
        breakdown = "Kehadiran 20% + Diskusi 30% + Tugas & Praktikum 50% (Kontribusi 30% NA)",
    ),
    TUWEB(
        label = "Tuweb",
        tutorialWeight = 0.5,
        uasWeight = 0.5,
        breakdown = "Kehadiran 30% + Tugas Wajib 70% (Kontribusi 50% NA)",
    ),
    TMK(
        label = "TMK",
        tutorialWeight = 0.2,
        uasWeight = 0.8,
        breakdown = "Rata-rata TMK 1–3 100% (Kontribusi 20% NA)",
    );

    companion object {
        fun fromLabel(label: String): UtScheme =
            entries.firstOrNull { it.label == label } ?: TUTON
    }
}

enum class ActivityCategory(val label: String) {
    KEHADIRAN("Kehadiran"),
    INISIASI("Inisiasi/Modul"),
    DISKUSI("Diskusi"),
    TUGAS_WAJIB("Tugas Wajib"),
    PRAKTIKUM("Praktikum"),
    TMK("TMK"),
    KUIS("Kuis"),
    UAS("UAS");

    companion object {
        val trackerCategories: List<ActivityCategory> = listOf(
            DISKUSI,
            TUGAS_WAJIB,
            PRAKTIKUM,
            TMK,
            UAS,
        )

        fun fromLabel(label: String): ActivityCategory =
            entries.firstOrNull { it.label == label } ?: DISKUSI
    }
}

enum class TaskStatus(val label: String) {
    BELUM("Belum"),
    DRAFT("Draft"),
    SELESAI("Selesai");

    companion object {
        fun fromLabel(label: String): TaskStatus =
            entries.firstOrNull { it.label == label } ?: BELUM
    }
}

enum class SyncStatus(val code: String, val label: String) {
    NOT_SYNCED("not_synced", "Belum Sync"),
    SYNCED("synced", "Synced"),
    NEEDS_UPDATE("needs_update", "Perlu Update"),
    FAILED("failed", "Gagal");

    companion object {
        fun fromCode(code: String): SyncStatus =
            entries.firstOrNull { it.code == code } ?: NOT_SYNCED
    }
}

enum class UrgencyTone {
    OVERDUE,
    TODAY,
    SOON,
    NORMAL,
    DONE,
}

@Immutable
data class DeadlineUrgency(
    val diffDays: Int,
    val label: String,
    val isUrgent: Boolean,
    val isOverdue: Boolean,
    val tone: UrgencyTone,
)

@Immutable
data class UserProfile(
    val fullName: String = "",
    val nim: String = "",
    val prodi: String = "",
    val upbjj: String = "",
    val targetIps: Double = 3.5,
    val portalElearningUrl: String = "https://elearning.ut.ac.id",
    val updatedAtEpochMs: Long? = null,
)

@Immutable
data class CourseGradeSummary(
    val courseId: String,
    val semesterId: String,
    val kodeMk: String,
    val namaMk: String,
    val sks: Int,
    val skema: UtScheme,
    val isGenerated: Boolean,
    val tanggalMulaiSesi1: String,
    val namaTutor: String?,
    val linkElearning: String?,
    val linkDrive: String?,
    val totalDeadline: Int,
    val totalSelesai: Int,
    val progresPersen: Double,
    val avgKehadiran: Double,
    val avgDiskusi: Double,
    val avgTugasPraktik: Double,
    val avgTmk: Double,
    val nilaiTutorial: Double,
    val simulasiUas: Double,
    val isUasEligible: Boolean,
    val prediksiNa: Double,
    val gradePrediksi: String,
)

@Immutable
data class DashboardKpi(
    val totalCourses: Int = 0,
    val totalSks: Int = 0,
    val totalDeadline: Int = 0,
    val selesai: Int = 0,
    val draft: Int = 0,
    val belum: Int = 0,
    val progresPersen: Double = 0.0,
    val estimatedIps: Double = 0.0,
)

@Immutable
data class RequiredUasResult(
    val requiredUas: Int,
    val achievable: Boolean,
)

@Immutable
data class CourseInput(
    val semesterId: String,
    val kodeMk: String,
    val namaMk: String,
    val sks: Int,
    val skema: UtScheme,
    val tanggalMulaiSesi1: String,
    val namaTutor: String?,
    val linkElearning: String?,
    val linkDrive: String?,
    val simulasiUas: Double,
)
