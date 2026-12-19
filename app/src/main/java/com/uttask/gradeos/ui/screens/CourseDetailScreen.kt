package com.uttask.gradeos.ui.screens

import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.DateRange
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uttask.gradeos.R
import com.uttask.gradeos.data.local.CourseActivityEntity
import com.uttask.gradeos.data.local.CourseEntity
import com.uttask.gradeos.domain.CalendarExport
import com.uttask.gradeos.domain.TaskStatus
import com.uttask.gradeos.domain.UtRules
import com.uttask.gradeos.domain.UtScheme
import com.uttask.gradeos.ui.components.UtCard
import com.uttask.gradeos.ui.components.categoryColor
import com.uttask.gradeos.ui.components.gradeColor
import com.uttask.gradeos.ui.components.statusColor
import com.uttask.gradeos.ui.theme.UtColors
import com.uttask.gradeos.ui.theme.UtMonoFontFamily
import java.util.Locale
import kotlin.math.roundToInt

private val UAS_PRESETS = listOf(25, 55, 70, 85)

@Composable
fun CourseDetailScreen(
    course: CourseEntity,
    activities: List<CourseActivityEntity>,
    onBack: () -> Unit,
    onEditCourse: () -> Unit,
    onUpdateSimulasiUas: (Double) -> Unit,
    onGenerateSchedule: () -> Unit,
    onExportCourseIcs: () -> Unit,
    onUpdateStatus: (String, TaskStatus) -> Unit,
    onUpdateDetails: (String, Long?, Double?, String?, String?) -> Unit,
) {
    BackHandler { onBack() }

    val context = LocalContext.current
    var sliderUas by remember(course.id, course.simulasiUas) {
        mutableFloatStateOf(course.simulasiUas.toFloat())
    }
    var activityFilter by remember { mutableStateOf("all") }
    val collapsedSessions = remember { mutableStateMapOf<Int, Boolean>() }
    var editingActivity by remember { mutableStateOf<CourseActivityEntity?>(null) }

    val scheme = remember(course.skema) { UtScheme.fromLabel(course.skema) }
    val liveSummary = remember(course, activities, sliderUas) {
        UtRules.calculateSummaryFromActivities(
            course = course.copy(simulasiUas = sliderUas.roundToInt().toDouble()),
            activities = activities,
        )
    }
    val targetA = remember(scheme, liveSummary.nilaiTutorial) {
        UtRules.calculateRequiredUasForTarget(scheme, liveSummary.nilaiTutorial, 80.0)
    }
    val targetB = remember(scheme, liveSummary.nilaiTutorial) {
        UtRules.calculateRequiredUasForTarget(scheme, liveSummary.nilaiTutorial, 65.0)
    }

    val groupedSessions = remember(activities, activityFilter) {
        val filtered = when (activityFilter) {
            "deadline" -> activities.filter { it.isCalendarEligible }
            "pending" -> activities.filter { it.status != TaskStatus.SELESAI.label }
            else -> activities
        }
        filtered.groupBy { it.sesiKe }.toSortedMap()
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Course Header
        item(key = "course_header", contentType = "header") {
            UtCard {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        TextButton(
                            onClick = onBack,
                            contentPadding = PaddingValues(horizontal = 4.dp),
                            modifier = Modifier.testTag("course_detail_back_button"),
                        ) {
                            Icon(
                                Icons.AutoMirrored.Rounded.ArrowBack,
                                contentDescription = stringResource(R.string.cd_back),
                                tint = UtColors.Sky,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(Modifier.width(4.dp))
                            Text("Kembali", color = UtColors.Sky, fontSize = 12.sp)
                        }
                        OutlinedButton(
                            onClick = onEditCourse,
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                        ) {
                            Icon(Icons.Rounded.Edit, contentDescription = null, modifier = Modifier.size(14.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Edit MK", fontSize = 11.sp)
                        }
                    }

                    Text(
                        "${course.kodeMk} · ${course.sks} SKS · ${scheme.label}",
                        color = UtColors.Sky,
                        fontSize = 12.sp,
                        fontFamily = UtMonoFontFamily,
                        fontWeight = FontWeight.Bold,
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(course.namaMk, color = UtColors.TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(4.dp))
                    Text(scheme.breakdown, color = UtColors.TextMuted, fontSize = 11.sp)

                    if (!course.linkElearning.isNullOrBlank() || !course.linkDrive.isNullOrBlank() || activities.any { it.isCalendarEligible }) {
                        Spacer(Modifier.height(10.dp))
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            if (!course.linkElearning.isNullOrBlank()) {
                                OutlinedButton(
                                    onClick = { runCatching { CalendarExport.openExternalUrl(context, course.linkElearning) } },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                                ) {
                                    Text("E-Learning", color = UtColors.Sky, fontSize = 11.sp)
                                }
                            }
                            if (!course.linkDrive.isNullOrBlank()) {
                                OutlinedButton(
                                    onClick = { runCatching { CalendarExport.openExternalUrl(context, course.linkDrive) } },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                                ) {
                                    Text("Google Drive", color = UtColors.TextPrimary, fontSize = 11.sp)
                                }
                            }
                            if (activities.any { it.isCalendarEligible }) {
                                OutlinedButton(
                                    onClick = onExportCourseIcs,
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                                ) {
                                    Icon(Icons.Rounded.Share, contentDescription = null, tint = UtColors.Emerald, modifier = Modifier.size(14.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("Ekspor .ICS", color = UtColors.Emerald, fontSize = 11.sp)
                                }
                            }
                        }
                    }
                }
            }
        }

        // Interactive Grade Simulator
        item(key = "simulator", contentType = "simulator") {
            UtCard {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Simulator Nilai Akhir Resmi UT", color = UtColors.TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)

                    if (!liveSummary.isUasEligible) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(UtColors.RoseContainer, RoundedCornerShape(10.dp))
                                .padding(10.dp),
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Icons.Rounded.Warning, contentDescription = null, tint = UtColors.Rose, modifier = Modifier.size(18.dp))
                            Text(
                                text = "UAS < 30: kontribusi nilai tutorial (${String.format(Locale.US, "%.2f", liveSummary.nilaiTutorial)}) hangus (0%). NA langsung mengikuti skor UAS.",
                                color = UtColors.Rose,
                                fontSize = 12.sp,
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Simulasi Skor UAS", color = UtColors.TextSecondary, fontSize = 12.sp)
                        Text(
                            text = "${sliderUas.roundToInt()}",
                            color = if (sliderUas < 30f) UtColors.Rose else UtColors.TextPrimary,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = UtMonoFontFamily,
                        )
                    }

                    Slider(
                        value = sliderUas,
                        onValueChange = { sliderUas = it },
                        onValueChangeFinished = { onUpdateSimulasiUas(sliderUas.roundToInt().toDouble()) },
                        valueRange = 0f..100f,
                        modifier = Modifier.testTag("uas_simulator_slider"),
                        colors = SliderDefaults.colors(
                            thumbColor = UtColors.TextPrimary,
                            activeTrackColor = if (sliderUas < 30f) UtColors.Rose else UtColors.Sky,
                        ),
                    )

                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        UAS_PRESETS.forEach { preset ->
                            FilterChip(
                                selected = sliderUas.roundToInt() == preset,
                                onClick = {
                                    sliderUas = preset.toFloat()
                                    onUpdateSimulasiUas(preset.toDouble())
                                },
                                label = { Text(if (preset == 25) "Uji <30 ($preset)" else "$preset", fontSize = 11.sp) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = UtColors.SkyContainer,
                                    selectedLabelColor = UtColors.Sky,
                                ),
                            )
                        }
                    }

                    HorizontalDivider(color = UtColors.Border)

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Column {
                            Text("Tutorial", color = UtColors.TextMuted, fontSize = 10.sp)
                            Text(String.format(Locale.US, "%.2f", liveSummary.nilaiTutorial), color = UtColors.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = UtMonoFontFamily)
                        }
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text("Prediksi NA", color = UtColors.TextMuted, fontSize = 10.sp)
                            Text(String.format(Locale.US, "%.2f", liveSummary.prediksiNa), color = UtColors.Sky, fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = UtMonoFontFamily)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text("Grade", color = UtColors.TextMuted, fontSize = 10.sp)
                            Text(liveSummary.gradePrediksi, color = gradeColor(liveSummary.gradePrediksi), fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, fontFamily = UtMonoFontFamily)
                        }
                    }

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(
                            text = "Target A: ${if (targetA.achievable) "UAS ≥ ${targetA.requiredUas}" else "Naikkan Tutorial"}",
                            color = UtColors.Emerald,
                            fontSize = 11.sp,
                            fontFamily = UtMonoFontFamily,
                        )
                        Text(
                            text = "Target B: ${if (targetB.achievable) "UAS ≥ ${targetB.requiredUas}" else "Naikkan Tutorial"}",
                            color = UtColors.Sky,
                            fontSize = 11.sp,
                            fontFamily = UtMonoFontFamily,
                        )
                    }
                }
            }
        }

        // Session Controls
        item(key = "session_controls", contentType = "controls") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("all" to "Semua", "deadline" to "Wajib", "pending" to "Belum").forEach { (key, label) ->
                        FilterChip(
                            selected = activityFilter == key,
                            onClick = { activityFilter = key },
                            label = { Text(label, fontSize = 11.sp) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = UtColors.SkyContainer,
                                selectedLabelColor = UtColors.Sky,
                            ),
                        )
                    }
                }
                TextButton(onClick = onGenerateSchedule) {
                    Icon(Icons.Rounded.DateRange, contentDescription = null, tint = UtColors.Emerald, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Lengkapi", color = UtColors.Emerald, fontSize = 12.sp)
                }
            }
        }

        if (activities.isEmpty()) {
            item(key = "no_activities", contentType = "empty") {
                UtCard {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text("Jadwal sesi belum dibuat", color = UtColors.TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(10.dp))
                        Button(
                            onClick = onGenerateSchedule,
                            modifier = Modifier.testTag("generate_schedule_button"),
                            colors = ButtonDefaults.buttonColors(containerColor = UtColors.Sky, contentColor = UtColors.Background),
                        ) {
                            Text("Generate Jadwal Sesi", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        } else {
            groupedSessions.forEach { (sesi, itemsInSession) ->
                val isCollapsed = collapsedSessions[sesi] == true
                val doneCount = itemsInSession.count { it.status == TaskStatus.SELESAI.label }
                val label = itemsInSession.first().tahapLabel

                item(key = "sesi-header-$sesi", contentType = "session_header") {
                    UtCard {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { collapsedSessions[sesi] = !isCollapsed }
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Icon(
                                    imageVector = if (isCollapsed) Icons.Rounded.KeyboardArrowRight else Icons.Rounded.KeyboardArrowDown,
                                    contentDescription = null,
                                    tint = UtColors.TextSecondary,
                                )
                                Text(label, color = UtColors.TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                            }
                            Text(
                                "$doneCount/${itemsInSession.size} Selesai",
                                color = if (doneCount == itemsInSession.size) UtColors.Emerald else UtColors.TextMuted,
                                fontSize = 12.sp,
                                fontFamily = UtMonoFontFamily,
                            )
                        }
                    }
                }

                if (!isCollapsed) {
                    items(itemsInSession, key = { it.id }, contentType = { "activity_row" }) { act ->
                        ActivityCardRow(
                            activity = act,
                            onStatusChange = { next -> onUpdateStatus(act.id, next) },
                            onOpenEdit = { editingActivity = act },
                        )
                    }
                }
            }
        }
    }

    editingActivity?.let { act ->
        ActivityEditDialog(
            activity = act,
            onDismiss = { editingActivity = null },
            onSave = { deadline, score, link, note ->
                onUpdateDetails(act.id, deadline, score, link, note)
                editingActivity = null
            },
        )
    }
}

@Composable
private fun ActivityCardRow(
    activity: CourseActivityEntity,
    onStatusChange: (TaskStatus) -> Unit,
    onOpenEdit: () -> Unit,
) {
    var menuExpanded by remember { mutableStateOf(false) }

    UtCard(modifier = Modifier.padding(start = 8.dp)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable { onOpenEdit() }
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = activity.kategori,
                    color = categoryColor(activity.kategori),
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                )
                Text(
                    text = activity.topikModul,
                    color = UtColors.TextPrimary,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        UtRules.formatDateTimeWib(activity.deadlineEpochMs),
                        color = UtColors.TextMuted,
                        fontSize = 10.sp,
                        fontFamily = UtMonoFontFamily,
                    )
                    activity.skor?.let { score ->
                        Text(
                            "Skor: ${score.toInt()}",
                            color = UtColors.Sky,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = UtMonoFontFamily,
                        )
                    }
                }
            }

            Box {
                OutlinedButton(
                    onClick = { menuExpanded = true },
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                ) {
                    Text(activity.status, color = statusColor(activity.status), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
                DropdownMenu(
                    expanded = menuExpanded,
                    onDismissRequest = { menuExpanded = false },
                ) {
                    TaskStatus.entries.forEach { st ->
                        DropdownMenuItem(
                            text = { Text(st.label, color = statusColor(st.label)) },
                            onClick = {
                                menuExpanded = false
                                onStatusChange(st)
                            },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ActivityEditDialog(
    activity: CourseActivityEntity,
    onDismiss: () -> Unit,
    onSave: (Long?, Double?, String?, String?) -> Unit,
) {
    var deadlineText by remember(activity) { mutableStateOf(UtRules.formatWibDateTimeInput(activity.deadlineEpochMs)) }
    var scoreText by remember(activity) { mutableStateOf(activity.skor?.toString() ?: "") }
    var linkText by remember(activity) { mutableStateOf(activity.linkJawaban ?: "") }
    var notesText by remember(activity) { mutableStateOf(activity.catatanTutor ?: "") }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = UtColors.Surface,
        title = { Text(activity.topikModul, fontWeight = FontWeight.Bold, color = UtColors.TextPrimary, fontSize = 16.sp) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                errorMsg?.let { Text(it, color = UtColors.Rose, fontSize = 12.sp) }
                OutlinedTextField(
                    value = deadlineText,
                    onValueChange = { deadlineText = it },
                    label = { Text("Deadline WIB (YYYY-MM-DD HH:mm)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = scoreText,
                    onValueChange = { scoreText = it },
                    label = { Text("Skor (0–100)") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = linkText,
                    onValueChange = { linkText = it },
                    label = { Text("Link Jawaban (Opsional)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = notesText,
                    onValueChange = { notesText = it },
                    label = { Text("Catatan Evaluasi Tutor") },
                    maxLines = 3,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            Button(
                colors = ButtonDefaults.buttonColors(containerColor = UtColors.Sky, contentColor = UtColors.Background),
                onClick = {
                    val (validDeadline, parsedDeadline) = UtRules.parseWibDateTimeInput(deadlineText)
                    if (!validDeadline) {
                        errorMsg = "Format deadline WIB harus YYYY-MM-DD HH:mm."
                        return@Button
                    }
                    val (validScore, parsedScore) = UtRules.validateScoreText(scoreText)
                    if (!validScore) {
                        errorMsg = "Skor wajib angka antara 0 sampai 100."
                        return@Button
                    }
                    if (!UtRules.isValidOptionalUrl(linkText)) {
                        errorMsg = "Tautan jawaban harus diawali http:// atau https://."
                        return@Button
                    }
                    onSave(parsedDeadline, parsedScore, linkText.trim().ifEmpty { null }, notesText.trim().ifEmpty { null })
                },
            ) {
                Text("Simpan", fontWeight = FontWeight.SemiBold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Batal", color = UtColors.TextSecondary)
            }
        },
    )
}
