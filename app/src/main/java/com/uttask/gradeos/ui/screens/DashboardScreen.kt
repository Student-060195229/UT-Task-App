package com.uttask.gradeos.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uttask.gradeos.R
import com.uttask.gradeos.data.local.JoinedTrackerActivityRow
import com.uttask.gradeos.domain.CourseGradeSummary
import com.uttask.gradeos.domain.DashboardKpi
import com.uttask.gradeos.domain.TaskStatus
import com.uttask.gradeos.domain.UserProfile
import com.uttask.gradeos.domain.UtRules
import com.uttask.gradeos.ui.components.UrgencyChip
import com.uttask.gradeos.ui.components.UtCard
import com.uttask.gradeos.ui.components.categoryColor
import com.uttask.gradeos.ui.components.gradeColor
import com.uttask.gradeos.ui.theme.UtColors
import com.uttask.gradeos.ui.theme.UtMonoFontFamily
import java.util.Locale

@Composable
fun DashboardScreen(
    semesterName: String,
    profile: UserProfile,
    kpi: DashboardKpi,
    urgentItems: List<JoinedTrackerActivityRow>,
    summaries: List<CourseGradeSummary>,
    onOpenCourse: (String) -> Unit,
    onAddCourse: () -> Unit,
    onQuickComplete: (String) -> Unit,
    onNavigateTracker: () -> Unit,
) {
    val nowMs = remember(urgentItems) { System.currentTimeMillis() }
    var urgentTab by remember { mutableStateOf("all") }

    val urgencies = remember(urgentItems, nowMs) {
        urgentItems.associate { item ->
            item.id to UtRules.getDeadlineUrgency(item.deadlineEpochMs, TaskStatus.fromLabel(item.status), nowMs)
        }
    }
    val overdueCount = remember(urgencies) { urgencies.values.count { it.isOverdue } }
    val visibleUrgent = remember(urgentItems, urgencies, urgentTab) {
        when (urgentTab) {
            "overdue" -> urgentItems.filter { urgencies[it.id]?.isOverdue == true }
            "upcoming" -> urgentItems.filter { urgencies[it.id]?.isOverdue != true }
            else -> urgentItems
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // Semester Hero + KPI Grid
        item(key = "hero", contentType = "hero") {
            UtCard {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            Brush.verticalGradient(
                                listOf(UtColors.SkyContainer.copy(alpha = 0.25f), Color.Transparent),
                            ),
                        ),
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = if (profile.fullName.isNotBlank()) {
                                "${profile.fullName}${if (profile.prodi.isNotBlank()) " · ${profile.prodi}" else ""}"
                            } else {
                                "Semester Aktif Non-SIPAS"
                            },
                            color = UtColors.Sky,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = semesterName.ifBlank { "Ringkasan Studi Semester" },
                            color = UtColors.TextPrimary,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                        )
                        Spacer(Modifier.height(6.dp))
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Text(
                                "${kpi.totalCourses} MK · ${kpi.totalSks} SKS",
                                color = UtColors.TextSecondary,
                                fontSize = 12.sp,
                                fontFamily = UtMonoFontFamily,
                            )
                            Text("·", color = UtColors.TextMuted)
                            val ipsColor = if (summaries.isNotEmpty() && kpi.estimatedIps < profile.targetIps) {
                                UtColors.Amber
                            } else {
                                UtColors.Emerald
                            }
                            Text(
                                text = String.format(
                                    Locale.US,
                                    "IPS %.2f / %.2f",
                                    kpi.estimatedIps,
                                    profile.targetIps,
                                ),
                                color = ipsColor,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = UtMonoFontFamily,
                            )
                        }

                        Spacer(Modifier.height(14.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text("Penyelesaian Semester", color = UtColors.TextSecondary, fontSize = 11.sp)
                            Text(
                                text = "${kpi.progresPersen.toInt()}%",
                                color = UtColors.Sky,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = UtMonoFontFamily,
                            )
                        }
                        Spacer(Modifier.height(6.dp))
                        LinearProgressIndicator(
                            progress = { (kpi.progresPersen / 100.0).toFloat().coerceIn(0f, 1f) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(6.dp)
                                .clip(RoundedCornerShape(4.dp)),
                            color = UtColors.Emerald,
                            trackColor = UtColors.TrackDark,
                        )
                    }

                    HorizontalDivider(color = UtColors.Border)

                    Row(modifier = Modifier.fillMaxWidth()) {
                        KpiCell("Deadline", kpi.totalDeadline.toString(), UtColors.TextPrimary, Modifier.weight(1f))
                        KpiCell("Selesai", kpi.selesai.toString(), UtColors.Emerald, Modifier.weight(1f))
                        KpiCell("Draft", kpi.draft.toString(), UtColors.Amber, Modifier.weight(1f))
                        KpiCell("Belum", kpi.belum.toString(), UtColors.Rose, Modifier.weight(1f))
                    }
                }
            }
        }

        // Urgent Deadlines Header
        item(key = "urgent_header", contentType = "section_header") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Tenggat Mendesak (≤ H-3)", color = UtColors.TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                        Text("Prioritas Belum / Draft yang harus segera tuntas.", color = UtColors.TextMuted, fontSize = 11.sp)
                    }
                    TextButton(
                        onClick = onNavigateTracker,
                        modifier = Modifier.testTag("dashboard_open_tracker_button"),
                    ) {
                        Text("Tracker", color = UtColors.Sky, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.width(2.dp))
                        Icon(Icons.AutoMirrored.Rounded.ArrowForward, contentDescription = null, tint = UtColors.Sky, modifier = Modifier.size(14.dp))
                    }
                }

                if (urgentItems.isNotEmpty()) {
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        listOf(
                            "all" to "Semua (${urgentItems.size})",
                            "overdue" to "Terlambat ($overdueCount)",
                            "upcoming" to "H-0..H-3 (${urgentItems.size - overdueCount})",
                        ).forEach { (key, label) ->
                            FilterChip(
                                selected = urgentTab == key,
                                onClick = { urgentTab = key },
                                label = { Text(label, fontSize = 11.sp) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = UtColors.SkyContainer,
                                    selectedLabelColor = UtColors.Sky,
                                ),
                            )
                        }
                    }
                }
            }
        }

        if (visibleUrgent.isEmpty()) {
            item(key = "urgent_empty", contentType = "empty") {
                UtCard {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text("Tidak ada tenggat mendesak", color = UtColors.Emerald, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(4.dp))
                        Text("Semua tugas dekat tenggat sudah selesai atau > H-3.", color = UtColors.TextMuted, fontSize = 12.sp)
                    }
                }
            }
        } else {
            items(visibleUrgent, key = { "urg-${it.id}" }, contentType = { "urgent_item" }) { item ->
                val urgency = urgencies[item.id] ?: UtRules.getDeadlineUrgency(item.deadlineEpochMs, TaskStatus.fromLabel(item.status), nowMs)
                UtCard {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onOpenCourse(item.courseId) }
                            .padding(start = 14.dp, top = 12.dp, bottom = 12.dp, end = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                UrgencyChip(urgency)
                                Text(item.kodeMk, color = UtColors.TextPrimary, fontSize = 11.sp, fontFamily = UtMonoFontFamily, fontWeight = FontWeight.Bold)
                                Text(item.kategori, color = categoryColor(item.kategori), fontSize = 11.sp, fontWeight = FontWeight.Medium)
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = item.topikModul,
                                color = UtColors.TextPrimary,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = UtRules.formatDateTimeWib(item.deadlineEpochMs),
                                color = UtColors.TextMuted,
                                fontSize = 11.sp,
                                fontFamily = UtMonoFontFamily,
                            )
                        }
                        IconButton(onClick = { onQuickComplete(item.id) }) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .background(UtColors.EmeraldContainer, RoundedCornerShape(10.dp)),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    Icons.Rounded.Check,
                                    contentDescription = stringResource(R.string.cd_mark_done),
                                    tint = UtColors.Emerald,
                                    modifier = Modifier.size(18.dp),
                                )
                            }
                        }
                    }
                }
            }
        }

        // Course Progress Header
        item(key = "courses_header", contentType = "section_header") {
            Text(
                text = "Progres & Prediksi Nilai Mata Kuliah",
                color = UtColors.TextPrimary,
                fontSize = 15.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(top = 4.dp),
            )
        }

        if (summaries.isEmpty()) {
            item(key = "courses_empty", contentType = "empty") {
                UtCard {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text("Belum ada mata kuliah", color = UtColors.TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(6.dp))
                        Text("Tambahkan MK Non-SIPAS lalu generate jadwal sesi otomatis.", color = UtColors.TextMuted, fontSize = 12.sp)
                        Spacer(Modifier.height(14.dp))
                        Button(
                            onClick = onAddCourse,
                            modifier = Modifier.testTag("dashboard_add_first_course_button"),
                            colors = ButtonDefaults.buttonColors(containerColor = UtColors.Sky, contentColor = UtColors.Background),
                        ) {
                            Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Tambah MK Pertama", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        } else {
            items(summaries, key = { "sum-${it.courseId}" }, contentType = { "course_summary" }) { summary ->
                UtCard {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onOpenCourse(summary.courseId) }
                            .padding(16.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.Top,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "${summary.kodeMk} · ${summary.skema.label} · ${summary.sks} SKS",
                                    color = UtColors.Sky,
                                    fontSize = 11.sp,
                                    fontFamily = UtMonoFontFamily,
                                    fontWeight = FontWeight.Bold,
                                )
                                Spacer(Modifier.height(3.dp))
                                Text(
                                    text = summary.namaMk,
                                    color = UtColors.TextPrimary,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Column(horizontalAlignment = Alignment.End) {
                                Text("Prediksi", color = UtColors.TextMuted, fontSize = 10.sp)
                                Text(
                                    text = summary.gradePrediksi,
                                    color = gradeColor(summary.gradePrediksi),
                                    fontSize = 22.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontFamily = UtMonoFontFamily,
                                )
                            }
                        }

                        if (!summary.isUasEligible) {
                            Spacer(Modifier.height(8.dp))
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(UtColors.RoseContainer, RoundedCornerShape(8.dp))
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Icon(Icons.Rounded.Warning, contentDescription = null, tint = UtColors.Rose, modifier = Modifier.size(14.dp))
                                Text(
                                    "Simulasi UAS < 30: kontribusi tutorial hangus (0%).",
                                    color = UtColors.Rose,
                                    fontSize = 11.sp,
                                )
                            }
                        }

                        Spacer(Modifier.height(12.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text("Progres Wajib", color = UtColors.TextMuted, fontSize = 11.sp)
                            Text(
                                "${summary.totalSelesai}/${summary.totalDeadline} (${summary.progresPersen.toInt()}%)",
                                color = UtColors.TextSecondary,
                                fontSize = 11.sp,
                                fontFamily = UtMonoFontFamily,
                            )
                        }
                        Spacer(Modifier.height(5.dp))
                        LinearProgressIndicator(
                            progress = { (summary.progresPersen / 100.0).toFloat().coerceIn(0f, 1f) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(5.dp)
                                .clip(RoundedCornerShape(3.dp)),
                            color = UtColors.Emerald,
                            trackColor = UtColors.TrackDark,
                        )

                        Spacer(Modifier.height(12.dp))
                        HorizontalDivider(color = UtColors.Border)
                        Spacer(Modifier.height(10.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            MetricMini("Tutorial", String.format(Locale.US, "%.2f", summary.nilaiTutorial), UtColors.TextPrimary)
                            MetricMini("Sim. UAS", summary.simulasiUas.toInt().toString(), UtColors.TextPrimary)
                            MetricMini("Prediksi NA", String.format(Locale.US, "%.2f", summary.prediksiNa), UtColors.Sky)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun KpiCell(label: String, value: String, valueColor: Color, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.padding(vertical = 12.dp, horizontal = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(label, color = UtColors.TextMuted, fontSize = 10.sp)
        Spacer(Modifier.height(2.dp))
        Text(
            text = value,
            color = valueColor,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = UtMonoFontFamily,
        )
    }
}

@Composable
private fun MetricMini(label: String, value: String, color: Color) {
    Column {
        Text(label, color = UtColors.TextMuted, fontSize = 10.sp)
        Text(value, color = color, fontSize = 13.sp, fontWeight = FontWeight.Bold, fontFamily = UtMonoFontFamily)
    }
}
