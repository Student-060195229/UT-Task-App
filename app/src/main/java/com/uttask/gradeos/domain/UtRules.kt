package com.uttask.gradeos.domain

import com.uttask.gradeos.data.local.CourseActivityEntity
import com.uttask.gradeos.data.local.CourseEntity
import com.uttask.gradeos.data.local.CourseGradeAggregateRow
import java.net.URI
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale
import java.util.UUID
import kotlin.math.ceil
import kotlin.math.round

object UtRules {
    val WIB_ZONE: ZoneId = ZoneId.of("Asia/Jakarta")
    private val WIB_DISPLAY_FORMAT: DateTimeFormatter =
        DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm", Locale.forLanguageTag("id-ID"))
    private val WIB_INPUT_FORMAT: DateTimeFormatter =
        DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm", Locale.US)

    val UT_UPBJJ_LIST: List<String> = listOf(
        "UT Jakarta", "UT Bogor", "UT Bandung", "UT Serang",
        "UT Purwokerto", "UT Semarang", "UT Surakarta", "UT Yogyakarta",
        "UT Surabaya", "UT Malang", "UT Jember", "UT Denpasar",
        "UT Medan", "UT Padang", "UT Pekanbaru", "UT Palembang",
        "UT Bandar Lampung", "UT Pontianak", "UT Banjarmasin", "UT Samarinda",
        "UT Makassar", "UT Manado", "UT Jayapura", "UT Layanan Luar Negeri",
    )

    val TARGET_IPS_PRESETS: List<Double> = listOf(3.0, 3.25, 3.5, 3.75, 4.0)

    fun round2(value: Double): Double = round(value * 100.0) / 100.0

    fun convertScoreToGrade(score: Double): String = when {
        score >= 80.0 -> "A"
        score >= 75.0 -> "A-"
        score >= 70.0 -> "B+"
        score >= 65.0 -> "B"
        score >= 60.0 -> "B-"
        score >= 55.0 -> "C+"
        score >= 50.0 -> "C"
        score >= 40.0 -> "D"
        else -> "E"
    }

    fun convertGradeToPoint(grade: String): Double = when (grade) {
        "A" -> 4.0
        "A-" -> 3.75
        "B+" -> 3.5
        "B" -> 3.0
        "B-" -> 2.75
        "C+" -> 2.5
        "C" -> 2.0
        "D" -> 1.0
        else -> 0.0
    }

    fun calculateEstimatedIps(summaries: List<CourseGradeSummary>): Double {
        val totalSks = summaries.sumOf { it.sks }
        if (totalSks == 0) return 0.0
        val weightedSum = summaries.sumOf { convertGradeToPoint(it.gradePrediksi) * it.sks }
        return round2(weightedSum / totalSks)
    }

    fun calculateRequiredUasForTarget(
        skema: UtScheme,
        nilaiTutorial: Double,
        targetNa: Double,
    ): RequiredUasResult {
        val rawNeeded = (targetNa - nilaiTutorial * skema.tutorialWeight) / skema.uasWeight
        val clampedMin = maxOf(30, ceil(rawNeeded).toInt())
        return if (clampedMin > 100) {
            RequiredUasResult(requiredUas = 100, achievable = false)
        } else {
            RequiredUasResult(requiredUas = clampedMin, achievable = true)
        }
    }

    fun mapAggregateToSummary(row: CourseGradeAggregateRow): CourseGradeSummary {
        val scheme = UtScheme.fromLabel(row.skema)
        val avgKehadiran = round2(row.avgKehadiran ?: 0.0)
        val avgDiskusi = round2(row.avgDiskusi ?: 0.0)
        val avgTugasPraktik = round2(
            if (scheme == UtScheme.TUTON_PRAKTIKUM) {
                row.avgTugasPraktik ?: 0.0
            } else {
                row.avgTugasWajib ?: 0.0
            },
        )
        val avgTmk = round2(row.avgTmk ?: 0.0)

        val nilaiTutorial = when (scheme) {
            UtScheme.TUTON, UtScheme.TUTON_PRAKTIKUM ->
                round2(avgKehadiran * 0.2 + avgDiskusi * 0.3 + avgTugasPraktik * 0.5)
            UtScheme.TUWEB ->
                round2(avgKehadiran * 0.3 + avgTugasPraktik * 0.7)
            UtScheme.TMK ->
                round2(avgTmk)
        }

        val simulasiUas = round2(row.simulasiUas.coerceIn(0.0, 100.0))
        val isUasEligible = simulasiUas >= 30.0
        val prediksiNa = if (isUasEligible) {
            round2(nilaiTutorial * scheme.tutorialWeight + simulasiUas * scheme.uasWeight)
        } else {
            simulasiUas
        }
        val grade = convertScoreToGrade(prediksiNa)
        val progress = if (row.totalDeadline > 0) {
            round2((row.totalSelesai.toDouble() / row.totalDeadline.toDouble()) * 100.0)
        } else {
            0.0
        }

        return CourseGradeSummary(
            courseId = row.courseId,
            semesterId = row.semesterId,
            kodeMk = row.kodeMk,
            namaMk = row.namaMk,
            sks = row.sks,
            skema = scheme,
            isGenerated = row.isGenerated,
            tanggalMulaiSesi1 = row.tanggalMulaiSesi1,
            namaTutor = row.namaTutor,
            linkElearning = row.linkElearning,
            linkDrive = row.linkDrive,
            totalDeadline = row.totalDeadline,
            totalSelesai = row.totalSelesai,
            progresPersen = progress,
            avgKehadiran = avgKehadiran,
            avgDiskusi = avgDiskusi,
            avgTugasPraktik = avgTugasPraktik,
            avgTmk = avgTmk,
            nilaiTutorial = nilaiTutorial,
            simulasiUas = simulasiUas,
            isUasEligible = isUasEligible,
            prediksiNa = prediksiNa,
            gradePrediksi = grade,
        )
    }

    fun calculateSummaryFromActivities(
        course: CourseEntity,
        activities: List<CourseActivityEntity>,
    ): CourseGradeSummary {
        val eligible = activities.filter { it.isCalendarEligible }
        val totalDeadline = eligible.size
        val totalSelesai = eligible.count { it.status == TaskStatus.SELESAI.label }

        fun avg(categories: Set<String>): Double? {
            val scored = activities.mapNotNull { act ->
                if (act.kategori in categories) act.skor else null
            }
            return if (scored.isEmpty()) null else scored.average()
        }

        val agg = CourseGradeAggregateRow(
            courseId = course.id,
            semesterId = course.semesterId,
            kodeMk = course.kodeMk,
            namaMk = course.namaMk,
            sks = course.sks,
            skema = course.skema,
            isGenerated = course.isGenerated,
            tanggalMulaiSesi1 = course.tanggalMulaiSesi1,
            namaTutor = course.namaTutor,
            linkElearning = course.linkElearning,
            linkDrive = course.linkDrive,
            simulasiUas = course.simulasiUas,
            totalDeadline = totalDeadline,
            totalSelesai = totalSelesai,
            avgKehadiran = avg(setOf(ActivityCategory.KEHADIRAN.label)),
            avgDiskusi = avg(setOf(ActivityCategory.DISKUSI.label)),
            avgTugasWajib = avg(setOf(ActivityCategory.TUGAS_WAJIB.label)),
            avgTugasPraktik = avg(setOf(ActivityCategory.TUGAS_WAJIB.label, ActivityCategory.PRAKTIKUM.label)),
            avgTmk = avg(setOf(ActivityCategory.TMK.label)),
        )
        return mapAggregateToSummary(agg)
    }

    fun buildWibDeadlineEpochMs(
        baseDateYmd: String,
        addDays: Long,
        hour: Int,
        minute: Int,
    ): Long {
        val date = LocalDate.parse(baseDateYmd).plusDays(addDays)
        return ZonedDateTime.of(date.year, date.monthValue, date.dayOfMonth, hour, minute, 0, 0, WIB_ZONE)
            .toInstant()
            .toEpochMilli()
    }

    fun formatDateTimeWib(epochMs: Long?): String {
        if (epochMs == null) return "Belum diatur"
        val zdt = Instant.ofEpochMilli(epochMs).atZone(WIB_ZONE)
        return "${WIB_DISPLAY_FORMAT.format(zdt)} WIB"
    }

    fun formatWibDateTimeInput(epochMs: Long?): String {
        if (epochMs == null) return ""
        return WIB_INPUT_FORMAT.format(Instant.ofEpochMilli(epochMs).atZone(WIB_ZONE))
    }

    /** Parses `YYYY-MM-DD HH:mm` or `YYYY-MM-DD` (defaults to 23:59 WIB) into epoch millis. */
    fun parseWibDateTimeInput(raw: String): Pair<Boolean, Long?> {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return true to null
        return try {
            val normalized = trimmed.replace('T', ' ')
            val ldt = if (normalized.length == 10) {
                LocalDate.parse(normalized).atTime(23, 59)
            } else {
                LocalDateTime.parse(normalized, WIB_INPUT_FORMAT)
            }
            true to ldt.atZone(WIB_ZONE).toInstant().toEpochMilli()
        } catch (_: Exception) {
            false to null
        }
    }

    fun getDeadlineUrgency(
        deadlineEpochMs: Long?,
        status: TaskStatus,
        nowEpochMs: Long = System.currentTimeMillis(),
    ): DeadlineUrgency {
        if (status == TaskStatus.SELESAI) {
            return DeadlineUrgency(999, "SELESAI", isUrgent = false, isOverdue = false, tone = UrgencyTone.DONE)
        }
        if (deadlineEpochMs == null) {
            return DeadlineUrgency(999, "Tanpa Tenggat", isUrgent = false, isOverdue = false, tone = UrgencyTone.NORMAL)
        }

        val targetDate = Instant.ofEpochMilli(deadlineEpochMs).atZone(WIB_ZONE).toLocalDate()
        val nowDate = Instant.ofEpochMilli(nowEpochMs).atZone(WIB_ZONE).toLocalDate()
        val diffDays = ChronoUnit.DAYS.between(nowDate, targetDate).toInt()

        return when {
            diffDays < 0 || (diffDays == 0 && deadlineEpochMs < nowEpochMs) -> DeadlineUrgency(
                diffDays = if (diffDays < 0) diffDays else -1,
                label = "TERLAMBAT",
                isUrgent = true,
                isOverdue = true,
                tone = UrgencyTone.OVERDUE,
            )
            diffDays == 0 -> DeadlineUrgency(0, "HARI INI", isUrgent = true, isOverdue = false, tone = UrgencyTone.TODAY)
            diffDays <= 3 -> DeadlineUrgency(diffDays, "H-$diffDays", isUrgent = true, isOverdue = false, tone = UrgencyTone.SOON)
            else -> DeadlineUrgency(diffDays, "H-$diffDays", isUrgent = false, isOverdue = false, tone = UrgencyTone.NORMAL)
        }
    }

    fun endOfWibDayPlusDays(days: Long, nowEpochMs: Long = System.currentTimeMillis()): Long {
        val targetDate = Instant.ofEpochMilli(nowEpochMs).atZone(WIB_ZONE).toLocalDate().plusDays(days)
        return ZonedDateTime.of(targetDate.year, targetDate.monthValue, targetDate.dayOfMonth, 23, 59, 59, 0, WIB_ZONE)
            .toInstant()
            .toEpochMilli()
    }

    fun todayWibYmd(nowEpochMs: Long = System.currentTimeMillis()): String =
        Instant.ofEpochMilli(nowEpochMs).atZone(WIB_ZONE).toLocalDate().toString()

    fun generateActivitiesForCourse(
        course: CourseEntity,
        existingCodes: MutableSet<String>,
        nowEpochMs: Long = System.currentTimeMillis(),
        idFactory: () -> String = { UUID.randomUUID().toString() },
    ): List<CourseActivityEntity> {
        val scheme = UtScheme.fromLabel(course.skema)
        val prefix = course.kodeMk.trim().uppercase().replace(Regex("\\s+"), "")
        val result = ArrayList<CourseActivityEntity>(32)

        fun pushIfUnique(
            activityCode: String,
            sesiKe: Int,
            tahapLabel: String,
            topikModul: String,
            kategori: ActivityCategory,
            checklist: String,
            deadlineEpochMs: Long,
            isCalendarEligible: Boolean,
        ) {
            if (!existingCodes.add(activityCode)) return
            result.add(
                CourseActivityEntity(
                    id = idFactory(),
                    courseId = course.id,
                    activityCode = activityCode,
                    sesiKe = sesiKe,
                    tahapLabel = tahapLabel,
                    topikModul = topikModul,
                    kategori = kategori.label,
                    deskripsiChecklist = checklist,
                    deadlineEpochMs = deadlineEpochMs,
                    status = TaskStatus.BELUM.label,
                    skor = null,
                    linkJawaban = null,
                    catatanTutor = null,
                    isCalendarEligible = isCalendarEligible,
                    calendarSyncStatus = SyncStatus.NOT_SYNCED.code,
                    lastSyncedAtEpochMs = null,
                    createdAtEpochMs = nowEpochMs,
                    updatedAtEpochMs = nowEpochMs,
                ),
            )
        }

        when (scheme) {
            UtScheme.TUTON, UtScheme.TUTON_PRAKTIKUM -> {
                var tugasCounter = 0
                var praktikumCounter = 0
                for (sesi in 1..8) {
                    val sesiEnd = buildWibDeadlineEpochMs(course.tanggalMulaiSesi1, sesi * 7L - 1L, 23, 59)
                    val label = "Sesi $sesi"

                    pushIfUnique(
                        activityCode = "${prefix}_S${sesi}_KEHADIRAN",
                        sesiKe = sesi,
                        tahapLabel = label,
                        topikModul = "Konfirmasi Kehadiran Sesi $sesi",
                        kategori = ActivityCategory.KEHADIRAN,
                        checklist = "Klik tombol Hadir pada e-learning UT untuk Sesi $sesi.",
                        deadlineEpochMs = sesiEnd,
                        isCalendarEligible = false,
                    )
                    pushIfUnique(
                        activityCode = "${prefix}_S${sesi}_INISIASI",
                        sesiKe = sesi,
                        tahapLabel = label,
                        topikModul = "Materi Inisiasi & Modul Sesi $sesi",
                        kategori = ActivityCategory.INISIASI,
                        checklist = "Pelajari BMP dan materi inisiasi Sesi $sesi sebelum menjawab diskusi.",
                        deadlineEpochMs = sesiEnd,
                        isCalendarEligible = false,
                    )
                    pushIfUnique(
                        activityCode = "${prefix}_S${sesi}_DISKUSI",
                        sesiKe = sesi,
                        tahapLabel = label,
                        topikModul = "Forum Diskusi $sesi",
                        kategori = ActivityCategory.DISKUSI,
                        checklist = "Tulis tanggapan orisinal disertai referensi BMP UT untuk Diskusi $sesi.",
                        deadlineEpochMs = sesiEnd,
                        isCalendarEligible = true,
                    )

                    if (sesi == 3 || sesi == 5 || sesi == 7) {
                        tugasCounter++
                        val tugasEnd = buildWibDeadlineEpochMs(course.tanggalMulaiSesi1, (sesi + 1) * 7L - 1L, 23, 59)
                        pushIfUnique(
                            activityCode = "${prefix}_S${sesi}_TUGAS$tugasCounter",
                            sesiKe = sesi,
                            tahapLabel = label,
                            topikModul = "Tugas Wajib $tugasCounter",
                            kategori = ActivityCategory.TUGAS_WAJIB,
                            checklist = "Kerjakan Tugas Wajib $tugasCounter, unggah PDF/DOCX sesuai format, cek plagiarisme.",
                            deadlineEpochMs = tugasEnd,
                            isCalendarEligible = true,
                        )
                        if (scheme == UtScheme.TUTON_PRAKTIKUM) {
                            praktikumCounter++
                            pushIfUnique(
                                activityCode = "${prefix}_S${sesi}_PRAKTIKUM$praktikumCounter",
                                sesiKe = sesi,
                                tahapLabel = label,
                                topikModul = "Laporan Praktikum $praktikumCounter",
                                kategori = ActivityCategory.PRAKTIKUM,
                                checklist = "Lakukan praktik mandiri, lampirkan bukti tangkapan layar/log, dan unggah Laporan Praktikum $praktikumCounter.",
                                deadlineEpochMs = tugasEnd,
                                isCalendarEligible = true,
                            )
                        }
                    }
                }
                pushIfUnique(
                    activityCode = "${prefix}_UAS",
                    sesiKe = 9,
                    tahapLabel = "UAS",
                    topikModul = "Ujian Akhir Semester (${course.kodeMk})",
                    kategori = ActivityCategory.UAS,
                    checklist = "Cetak KTPU, review seluruh BMP Modul 1–9, dan pastikan nilai UAS minimal >= 30.",
                    deadlineEpochMs = buildWibDeadlineEpochMs(course.tanggalMulaiSesi1, 70L, 8, 0),
                    isCalendarEligible = true,
                )
            }

            UtScheme.TUWEB -> {
                var tugasCounter = 0
                for (pertemuan in 1..8) {
                    val end = buildWibDeadlineEpochMs(course.tanggalMulaiSesi1, pertemuan * 7L - 1L, 23, 59)
                    val label = "Pertemuan $pertemuan"
                    pushIfUnique(
                        activityCode = "${prefix}_P${pertemuan}_KEHADIRAN",
                        sesiKe = pertemuan,
                        tahapLabel = label,
                        topikModul = "Kehadiran & Partisipasi Pertemuan $pertemuan",
                        kategori = ActivityCategory.KEHADIRAN,
                        checklist = "Hadir tepat waktu di sesi Tuweb (Microsoft Teams/Zoom) dan aktif berdiskusi.",
                        deadlineEpochMs = end,
                        isCalendarEligible = false,
                    )
                    if (pertemuan == 3 || pertemuan == 5 || pertemuan == 7) {
                        tugasCounter++
                        pushIfUnique(
                            activityCode = "${prefix}_P${pertemuan}_TUGAS$tugasCounter",
                            sesiKe = pertemuan,
                            tahapLabel = label,
                            topikModul = "Tugas Tutorial $tugasCounter",
                            kategori = ActivityCategory.TUGAS_WAJIB,
                            checklist = "Selesaikan Tugas Tutorial $tugasCounter dan unggah ke Silayar UT sebelum tenggat.",
                            deadlineEpochMs = end,
                            isCalendarEligible = true,
                        )
                    }
                }
                pushIfUnique(
                    activityCode = "${prefix}_UAS",
                    sesiKe = 9,
                    tahapLabel = "UAS",
                    topikModul = "Ujian Akhir Semester (${course.kodeMk})",
                    kategori = ActivityCategory.UAS,
                    checklist = "Cetak KTPU, review catatan Tuweb & 3 Tugas Tutorial, pastikan nilai UAS >= 30.",
                    deadlineEpochMs = buildWibDeadlineEpochMs(course.tanggalMulaiSesi1, 70L, 8, 0),
                    isCalendarEligible = true,
                )
            }

            UtScheme.TMK -> {
                for (tahap in 1..3) {
                    val end = buildWibDeadlineEpochMs(course.tanggalMulaiSesi1, tahap * 14L - 1L, 23, 59)
                    pushIfUnique(
                        activityCode = "${prefix}_TMK$tahap",
                        sesiKe = tahap,
                        tahapLabel = "TMK $tahap",
                        topikModul = "Tugas Mata Kuliah $tahap",
                        kategori = ActivityCategory.TMK,
                        checklist = "Unduh naskah soal TMK $tahap dari tmk.ut.ac.id, kerjakan pada BJT, dan unggah PDF.",
                        deadlineEpochMs = end,
                        isCalendarEligible = true,
                    )
                }
                pushIfUnique(
                    activityCode = "${prefix}_UAS",
                    sesiKe = 4,
                    tahapLabel = "UAS",
                    topikModul = "Ujian Akhir Semester (${course.kodeMk})",
                    kategori = ActivityCategory.UAS,
                    checklist = "Cetak KTPU, review seluruh BMP & latihan TMK 1–3, pastikan nilai UAS >= 30.",
                    deadlineEpochMs = buildWibDeadlineEpochMs(course.tanggalMulaiSesi1, 56L, 8, 0),
                    isCalendarEligible = true,
                )
            }
        }
        return result
    }

    fun isValidOptionalUrl(value: String?): Boolean {
        if (value.isNullOrBlank()) return true
        return try {
            val uri = URI(value.trim())
            uri.scheme == "http" || uri.scheme == "https"
        } catch (_: Exception) {
            false
        }
    }

    fun validateCourseInput(input: CourseInput): String? {
        if (input.kodeMk.trim().length < 4) return "Kode MK minimal 4 karakter (contoh: MKWU4108)."
        if (input.namaMk.isBlank()) return "Nama mata kuliah wajib diisi."
        if (input.sks !in 1..6) return "Bobot SKS harus antara 1 sampai 6."
        if (!Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(input.tanggalMulaiSesi1)) {
            return "Tanggal mulai Sesi 1 wajib berformat YYYY-MM-DD."
        }
        val dateValid = runCatching { LocalDate.parse(input.tanggalMulaiSesi1) }.isSuccess
        if (!dateValid) {
            return "Tanggal mulai Sesi 1 tidak valid."
        }
        if (input.simulasiUas.isNaN() || input.simulasiUas !in 0.0..100.0) {
            return "Simulasi UAS wajib berada di rentang 0–100."
        }
        if (!isValidOptionalUrl(input.linkElearning)) {
            return "URL E-Learning harus diawali http:// atau https://."
        }
        if (!isValidOptionalUrl(input.linkDrive)) {
            return "URL Google Drive harus diawali http:// atau https://."
        }
        return null
    }

    fun validateScoreText(raw: String): Pair<Boolean, Double?> {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return true to null
        val parsed = trimmed.toDoubleOrNull() ?: return false to null
        return if (parsed in 0.0..100.0) true to round2(parsed) else false to null
    }

    fun validateProfile(profile: UserProfile): String? {
        if (profile.fullName.trim().length > 80) return "Nama lengkap maksimal 80 karakter."
        val nim = profile.nim.trim()
        if (nim.isNotEmpty() && !Regex("^\\d{8,12}$").matches(nim)) {
            return "NIM UT harus berupa 8–12 digit angka."
        }
        if (profile.prodi.trim().length > 80) return "Program Studi maksimal 80 karakter."
        if (profile.upbjj.trim().length > 80) return "UT Daerah / UPBJJ maksimal 80 karakter."
        if (profile.targetIps.isNaN() || profile.targetIps !in 1.0..4.0) {
            return "Target IPS harus berada di rentang 1.00 sampai 4.00."
        }
        if (!isValidOptionalUrl(profile.portalElearningUrl)) {
            return "URL Portal E-Learning harus diawali http:// atau https://."
        }
        return null
    }

    fun getInitials(fullName: String): String {
        val parts = fullName.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        return when {
            parts.size >= 2 -> "${parts.first().first()}${parts.last().first()}".uppercase()
            parts.size == 1 -> parts.first().take(2).uppercase()
            else -> "UT"
        }
    }
}
