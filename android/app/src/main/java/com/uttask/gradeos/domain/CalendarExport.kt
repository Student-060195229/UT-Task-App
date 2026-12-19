package com.uttask.gradeos.domain

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import com.uttask.gradeos.data.local.JoinedTrackerActivityRow
import java.io.File
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter

object CalendarExport {
    private val ICS_UTC_FORMAT: DateTimeFormatter =
        DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC)

    fun getCalendarTitlePrefix(category: ActivityCategory, status: TaskStatus): String {
        if (status == TaskStatus.SELESAI) return "✅ [SELESAI]"
        return when (category) {
            ActivityCategory.TUGAS_WAJIB -> "🚨 [TUGAS UT]"
            ActivityCategory.PRAKTIKUM -> "🟣 [PRAKTIKUM UT]"
            ActivityCategory.TMK -> "🟠 [TMK UT]"
            ActivityCategory.UAS -> "🎯 [UAS UT]"
            ActivityCategory.DISKUSI -> "📘 [DISKUSI UT]"
            else -> "📌 [UT]"
        }
    }

    fun getValarmTriggers(category: ActivityCategory, status: TaskStatus): List<String> {
        if (status == TaskStatus.SELESAI) return emptyList()
        return when (category) {
            ActivityCategory.TUGAS_WAJIB, ActivityCategory.PRAKTIKUM -> listOf("-P3D", "-P1D", "-PT3H")
            ActivityCategory.TMK -> listOf("-P4D", "-P2D", "-PT6H")
            ActivityCategory.DISKUSI -> listOf("-P1D", "-PT4H")
            ActivityCategory.UAS -> listOf("-P7D", "-P2D", "-PT2H")
            else -> listOf("-P1D")
        }
    }

    fun buildEventTitle(item: JoinedTrackerActivityRow): String {
        val prefix = getCalendarTitlePrefix(
            ActivityCategory.fromLabel(item.kategori),
            TaskStatus.fromLabel(item.status),
        )
        return "$prefix ${item.kodeMk} — ${item.topikModul}"
    }

    fun buildEventDescription(item: JoinedTrackerActivityRow): String = buildString(256) {
        append("Mata Kuliah: ").append(item.kodeMk).append(" - ").append(item.namaMk)
            .append(" (").append(item.sks).append(" SKS · ").append(item.skema).append(")\n")
        append("Tahap: ").append(item.tahapLabel).append(" · Kategori: ").append(item.kategori).append('\n')
        append("Status Saat Ini: ").append(item.status)
        if (!item.deskripsiChecklist.isNullOrBlank()) {
            append("\nChecklist: ").append(item.deskripsiChecklist)
        }
        if (!item.linkElearning.isNullOrBlank()) {
            append("\nE-Learning UT: ").append(item.linkElearning)
        }
        if (!item.linkDrive.isNullOrBlank()) {
            append("\nFolder Drive: ").append(item.linkDrive)
        }
        if (item.status == TaskStatus.SELESAI.label) {
            append("\nCatatan: Aktivitas sudah selesai; pengingat otomatis dinonaktifkan.")
        }
    }

    private fun escapeIcs(text: String): String = text
        .replace("\\", "\\\\")
        .replace("\r\n", "\\n")
        .replace("\r", "\\n")
        .replace("\n", "\\n")
        .replace(",", "\\,")
        .replace(";", "\\;")

    fun generateIcsContent(
        items: List<JoinedTrackerActivityRow>,
        nowEpochMs: Long = System.currentTimeMillis(),
    ): String {
        val dtStamp = ICS_UTC_FORMAT.format(Instant.ofEpochMilli(nowEpochMs))
        val estimatedSize = 256 + items.size * 512
        return buildString(estimatedSize) {
            append("BEGIN:VCALENDAR\r\n")
            append("VERSION:2.0\r\n")
            append("PRODID:-//UT Task & Grade OS//Android Local SQLite//ID\r\n")
            append("CALSCALE:GREGORIAN\r\n")
            append("METHOD:PUBLISH\r\n")
            append("X-WR-CALNAME:UT Task & Grade OS Deadlines\r\n")
            append("X-WR-TIMEZONE:Asia/Jakarta\r\n")

            for (item in items) {
                val endMs = item.deadlineEpochMs ?: continue
                val startMs = endMs - 3_600_000L
                val summary = buildEventTitle(item)
                val description = buildEventDescription(item)
                val status = TaskStatus.fromLabel(item.status)
                val category = ActivityCategory.fromLabel(item.kategori)
                val triggers = getValarmTriggers(category, status)
                val uid = "${item.activityCode.lowercase()}-${item.id}@ut-task-grade-os"

                append("BEGIN:VEVENT\r\n")
                append("UID:").append(escapeIcs(uid)).append("\r\n")
                append("DTSTAMP:").append(dtStamp).append("\r\n")
                append("DTSTART:").append(ICS_UTC_FORMAT.format(Instant.ofEpochMilli(startMs))).append("\r\n")
                append("DTEND:").append(ICS_UTC_FORMAT.format(Instant.ofEpochMilli(endMs))).append("\r\n")
                append("SUMMARY:").append(escapeIcs(summary)).append("\r\n")
                append("DESCRIPTION:").append(escapeIcs(description)).append("\r\n")
                append("CATEGORIES:").append(escapeIcs(item.kategori)).append("\r\n")
                append("STATUS:").append(if (status == TaskStatus.SELESAI) "COMPLETED" else "CONFIRMED").append("\r\n")

                for (trigger in triggers) {
                    append("BEGIN:VALARM\r\n")
                    append("ACTION:DISPLAY\r\n")
                    append("TRIGGER:").append(trigger).append("\r\n")
                    append("DESCRIPTION:").append(escapeIcs("Pengingat tenggat: $summary")).append("\r\n")
                    append("END:VALARM\r\n")
                }

                append("END:VEVENT\r\n")
            }
            append("END:VCALENDAR\r\n")
        }
    }

    fun buildGoogleCalendarUrl(item: JoinedTrackerActivityRow): String {
        val endMs = item.deadlineEpochMs ?: System.currentTimeMillis()
        val startMs = endMs - 3_600_000L
        val enc = { s: String -> URLEncoder.encode(s, StandardCharsets.UTF_8.name()) }
        val dates = "${ICS_UTC_FORMAT.format(Instant.ofEpochMilli(startMs))}/${ICS_UTC_FORMAT.format(Instant.ofEpochMilli(endMs))}"
        return "https://calendar.google.com/calendar/render?action=TEMPLATE" +
            "&text=${enc(buildEventTitle(item))}" +
            "&dates=$dates" +
            "&details=${enc(buildEventDescription(item))}" +
            "&ctz=Asia%2FJakarta"
    }

    fun shareIcsFile(context: Context, filename: String, icsContent: String) {
        val exportDir = File(context.cacheDir, "calendar_exports").apply { mkdirs() }
        // Clean previous temporary exports to keep app cache footprint minimal
        exportDir.listFiles()?.forEach { it.delete() }
        val safeName = if (filename.endsWith(".ics")) filename else "$filename.ics"
        val file = File(exportDir, safeName)
        file.writeText(icsContent, StandardCharsets.UTF_8)

        val uri: Uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file,
        )
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/calendar"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, safeName)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(intent, "Ekspor Jadwal .ICS ke Kalender"))
    }

    fun openExternalUrl(context: Context, url: String) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
        context.startActivity(intent)
    }
}
