package com.uttask.gradeos

import com.uttask.gradeos.data.local.CourseActivityEntity
import com.uttask.gradeos.data.local.CourseEntity
import com.uttask.gradeos.data.local.JoinedTrackerActivityRow
import com.uttask.gradeos.domain.ActivityCategory
import com.uttask.gradeos.domain.CalendarExport
import com.uttask.gradeos.domain.CourseInput
import com.uttask.gradeos.domain.TaskStatus
import com.uttask.gradeos.domain.UtRules
import com.uttask.gradeos.domain.UtScheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.ZonedDateTime

class UtRulesTest {

    private fun makeCourse(
        skema: UtScheme = UtScheme.TUTON,
        kodeMk: String = "MKWU4108",
        simulasiUas: Double = 80.0,
        sks: Int = 3,
    ) = CourseEntity(
        id = "c1",
        semesterId = "s1",
        kodeMk = kodeMk,
        namaMk = "Bahasa Indonesia",
        sks = sks,
        skema = skema.label,
        tanggalMulaiSesi1 = "2026-10-05",
        namaTutor = "Dr. Ratna",
        linkElearning = null,
        linkDrive = null,
        simulasiUas = simulasiUas,
        isGenerated = true,
        createdAtEpochMs = 0L,
        updatedAtEpochMs = 0L,
    )

    private fun makeActivity(
        id: String,
        category: ActivityCategory,
        score: Double? = null,
        eligible: Boolean = true,
        status: TaskStatus = TaskStatus.SELESAI,
    ) = CourseActivityEntity(
        id = id,
        courseId = "c1",
        activityCode = "CODE_$id",
        sesiKe = 1,
        tahapLabel = "Sesi 1",
        topikModul = "Topik $id",
        kategori = category.label,
        deskripsiChecklist = null,
        deadlineEpochMs = null,
        status = status.label,
        skor = score,
        linkJawaban = null,
        catatanTutor = null,
        isCalendarEligible = eligible,
        calendarSyncStatus = "not_synced",
        lastSyncedAtEpochMs = null,
        createdAtEpochMs = 0L,
        updatedAtEpochMs = 0L,
    )

    @Test
    fun gradeBoundariesMatchOfficialUtRules() {
        assertEquals("A", UtRules.convertScoreToGrade(80.0))
        assertEquals("A-", UtRules.convertScoreToGrade(79.99))
        assertEquals("A-", UtRules.convertScoreToGrade(75.0))
        assertEquals("B+", UtRules.convertScoreToGrade(70.0))
        assertEquals("B", UtRules.convertScoreToGrade(65.0))
        assertEquals("B-", UtRules.convertScoreToGrade(60.0))
        assertEquals("C+", UtRules.convertScoreToGrade(55.0))
        assertEquals("C", UtRules.convertScoreToGrade(50.0))
        assertEquals("D", UtRules.convertScoreToGrade(40.0))
        assertEquals("E", UtRules.convertScoreToGrade(39.99))
    }

    @Test
    fun tutonGradeAndUasBelow30Rule() {
        val course = makeCourse(skema = UtScheme.TUTON, simulasiUas = 80.0)
        val acts = listOf(
            makeActivity("k1", ActivityCategory.KEHADIRAN, 100.0, eligible = false),
            makeActivity("d1", ActivityCategory.DISKUSI, 90.0),
            makeActivity("t1", ActivityCategory.TUGAS_WAJIB, 80.0),
        )
        val summary = UtRules.calculateSummaryFromActivities(course, acts)
        assertEquals(87.0, summary.nilaiTutorial, 0.001)
        assertTrue(summary.isUasEligible)
        assertEquals(82.1, summary.prediksiNa, 0.001)
        assertEquals("A", summary.gradePrediksi)

        val failed = UtRules.calculateSummaryFromActivities(course.copy(simulasiUas = 29.0), acts)
        assertFalse(failed.isUasEligible)
        assertEquals(29.0, failed.prediksiNa, 0.001)
        assertEquals("E", failed.gradePrediksi)
    }

    @Test
    fun generateActivitiesMatchesCountsAndPreventsDuplicates() {
        val tutonSet = mutableSetOf<String>()
        assertEquals(28, UtRules.generateActivitiesForCourse(makeCourse(UtScheme.TUTON), tutonSet).size)
        assertEquals(0, UtRules.generateActivitiesForCourse(makeCourse(UtScheme.TUTON), tutonSet).size)

        assertEquals(31, UtRules.generateActivitiesForCourse(makeCourse(UtScheme.TUTON_PRAKTIKUM, "MSIM4404"), mutableSetOf()).size)
        assertEquals(12, UtRules.generateActivitiesForCourse(makeCourse(UtScheme.TUWEB, "EKMA4111"), mutableSetOf()).size)
        assertEquals(4, UtRules.generateActivitiesForCourse(makeCourse(UtScheme.TMK, "ISIP4130"), mutableSetOf()).size)
    }

    @Test
    fun deadlineUrgencyUsesWibCalendarDays() {
        val now = ZonedDateTime.of(2026, 11, 20, 10, 0, 0, 0, UtRules.WIB_ZONE).toInstant().toEpochMilli()
        assertEquals("TERLAMBAT", UtRules.getDeadlineUrgency(UtRules.buildWibDeadlineEpochMs("2026-11-19", 0, 23, 59), TaskStatus.BELUM, now).label)
        assertEquals("HARI INI", UtRules.getDeadlineUrgency(UtRules.buildWibDeadlineEpochMs("2026-11-20", 0, 23, 59), TaskStatus.DRAFT, now).label)
        assertEquals("H-1", UtRules.getDeadlineUrgency(UtRules.buildWibDeadlineEpochMs("2026-11-21", 0, 23, 59), TaskStatus.BELUM, now).label)
        assertFalse(UtRules.getDeadlineUrgency(UtRules.buildWibDeadlineEpochMs("2026-11-24", 0, 23, 59), TaskStatus.BELUM, now).isUrgent)
        assertFalse(UtRules.getDeadlineUrgency(UtRules.buildWibDeadlineEpochMs("2026-11-19", 0, 23, 59), TaskStatus.SELESAI, now).isUrgent)
    }

    @Test
    fun parseWibDateTimeInputRoundTrips() {
        val (valid, epoch) = UtRules.parseWibDateTimeInput("2026-11-25 23:59")
        assertTrue(valid)
        assertNotNull(epoch)
        assertEquals("2026-11-25 23:59", UtRules.formatWibDateTimeInput(epoch))
        assertFalse(UtRules.parseWibDateTimeInput("invalid-date").first)
    }

    @Test
    fun requiredUasAndValidationWorkCorrectly() {
        val resA = UtRules.calculateRequiredUasForTarget(UtScheme.TUTON, 90.0, 80.0)
        assertEquals(76, resA.requiredUas)
        assertTrue(resA.achievable)

        val min30 = UtRules.calculateRequiredUasForTarget(UtScheme.TUWEB, 100.0, 50.0)
        assertEquals(30, min30.requiredUas)

        val impossible = UtRules.calculateRequiredUasForTarget(UtScheme.TUTON, 0.0, 80.0)
        assertFalse(impossible.achievable)

        assertNotNull(
            UtRules.validateCourseInput(
                CourseInput("s1", "", "", 9, UtScheme.TUTON, "bad-date", null, "ftp://x", null, 120.0),
            ),
        )
        assertNull(
            UtRules.validateCourseInput(
                CourseInput("s1", "MKWU4108", "Bahasa Indonesia", 3, UtScheme.TUTON, "2026-10-05", null, "https://elearning.ut.ac.id", null, 80.0),
            ),
        )
    }

    @Test
    fun icsExportDisablesAlarmsWhenCompleted() {
        val rowActive = JoinedTrackerActivityRow(
            id = "a1", courseId = "c1", activityCode = "MKWU4108_S3_TUGAS1",
            kodeMk = "MKWU4108", namaMk = "Bahasa Indonesia", sks = 3, skema = "Tuton",
            linkElearning = null, linkDrive = null, tahapLabel = "Sesi 3",
            topikModul = "Tugas Wajib 1", kategori = "Tugas Wajib",
            deskripsiChecklist = "Unggah PDF", deadlineEpochMs = 1_795_000_000_000L,
            status = "Belum", calendarSyncStatus = "not_synced",
        )
        val icsActive = CalendarExport.generateIcsContent(listOf(rowActive))
        assertTrue(icsActive.contains("BEGIN:VALARM"))
        assertTrue(icsActive.contains("TRIGGER:-P3D"))
        assertTrue(icsActive.contains("[TUGAS UT]"))

        val icsDone = CalendarExport.generateIcsContent(listOf(rowActive.copy(status = "Selesai")))
        assertTrue(icsDone.contains("[SELESAI]"))
        assertTrue(icsDone.contains("STATUS:COMPLETED"))
        assertFalse(icsDone.contains("BEGIN:VALARM"))
    }
}
