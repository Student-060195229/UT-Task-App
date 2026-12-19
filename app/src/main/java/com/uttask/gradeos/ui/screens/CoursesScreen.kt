package com.uttask.gradeos.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.rounded.DateRange
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uttask.gradeos.domain.CourseGradeSummary
import com.uttask.gradeos.domain.UtScheme
import com.uttask.gradeos.ui.components.UtCard
import com.uttask.gradeos.ui.components.gradeColor
import com.uttask.gradeos.ui.theme.UtColors
import com.uttask.gradeos.ui.theme.UtMonoFontFamily
import java.util.Locale

@Composable
fun CoursesScreen(
    summaries: List<CourseGradeSummary>,
    onAddCourse: () -> Unit,
    onEditCourse: (CourseGradeSummary) -> Unit,
    onDeleteCourse: (CourseGradeSummary) -> Unit,
    onGenerateSchedule: (CourseGradeSummary) -> Unit,
    onOpenDetail: (String) -> Unit,
) {
    var searchQuery by remember { mutableStateOf("") }
    var schemeFilter by remember { mutableStateOf<UtScheme?>(null) }

    val filtered = remember(summaries, searchQuery, schemeFilter) {
        val q = searchQuery.trim().lowercase()
        summaries.filter { item ->
            if (schemeFilter != null && item.skema != schemeFilter) return@filter false
            if (q.isEmpty()) return@filter true
            item.kodeMk.lowercase().contains(q) ||
                item.namaMk.lowercase().contains(q) ||
                (item.namaTutor?.lowercase()?.contains(q) == true)
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item(key = "header", contentType = "header") {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("Master Mata Kuliah", color = UtColors.TextPrimary, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                        val totalSks = summaries.sumOf { it.sks }
                        Text(
                            "${summaries.size} MK · $totalSks SKS",
                            color = UtColors.TextMuted,
                            fontSize = 12.sp,
                            fontFamily = UtMonoFontFamily,
                        )
                    }
                    Button(
                        onClick = onAddCourse,
                        modifier = Modifier.testTag("courses_add_button"),
                        colors = ButtonDefaults.buttonColors(containerColor = UtColors.Sky, contentColor = UtColors.Background),
                    ) {
                        Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("MK Baru", fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                    }
                }

                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text("Cari kode MK, nama, atau tutor...", fontSize = 13.sp) },
                    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = UtColors.TextMuted) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("courses_search_input"),
                )

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    FilterChip(
                        selected = schemeFilter == null,
                        onClick = { schemeFilter = null },
                        label = { Text("Semua (${summaries.size})", fontSize = 11.sp) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = UtColors.SkyContainer,
                            selectedLabelColor = UtColors.Sky,
                        ),
                    )
                    UtScheme.entries.forEach { scheme ->
                        FilterChip(
                            selected = schemeFilter == scheme,
                            onClick = { schemeFilter = if (schemeFilter == scheme) null else scheme },
                            label = { Text(scheme.label, fontSize = 11.sp) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = UtColors.SkyContainer,
                                selectedLabelColor = UtColors.Sky,
                            ),
                        )
                    }
                }
            }
        }

        if (filtered.isEmpty()) {
            item(key = "empty", contentType = "empty") {
                UtCard {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(
                            text = if (summaries.isEmpty()) "Daftar mata kuliah kosong" else "Tidak ada hasil yang cocok",
                            color = UtColors.TextSecondary,
                            fontSize = 13.sp,
                        )
                    }
                }
            }
        } else {
            items(filtered, key = { it.courseId }, contentType = { "course_card" }) { course ->
                UtCard {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onOpenDetail(course.courseId) }
                            .padding(16.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.Top,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "${course.kodeMk} · ${course.sks} SKS · ${course.skema.label}",
                                    color = UtColors.Sky,
                                    fontSize = 11.sp,
                                    fontFamily = UtMonoFontFamily,
                                    fontWeight = FontWeight.Bold,
                                )
                                Spacer(Modifier.height(3.dp))
                                Text(
                                    text = course.namaMk,
                                    color = UtColors.TextPrimary,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = "Tutor: ${course.namaTutor ?: "Belum diisi"} · Sesi 1: ${course.tanggalMulaiSesi1}",
                                    color = UtColors.TextMuted,
                                    fontSize = 11.sp,
                                )
                            }
                            Text(
                                text = course.gradePrediksi,
                                color = gradeColor(course.gradePrediksi),
                                fontSize = 22.sp,
                                fontWeight = FontWeight.ExtraBold,
                                fontFamily = UtMonoFontFamily,
                            )
                        }

                        if (course.totalDeadline > 0) {
                            Spacer(Modifier.height(10.dp))
                            LinearProgressIndicator(
                                progress = { (course.progresPersen / 100.0).toFloat().coerceIn(0f, 1f) },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(5.dp)
                                    .clip(RoundedCornerShape(3.dp)),
                                color = UtColors.Emerald,
                                trackColor = UtColors.TrackDark,
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "${course.totalSelesai}/${course.totalDeadline} selesai · NA ${String.format(Locale.US, "%.1f", course.prediksiNa)}",
                                color = UtColors.TextSecondary,
                                fontSize = 11.sp,
                                fontFamily = UtMonoFontFamily,
                            )
                        }

                        Spacer(Modifier.height(10.dp))
                        HorizontalDivider(color = UtColors.Border)
                        Spacer(Modifier.height(8.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            OutlinedButton(
                                onClick = { onGenerateSchedule(course) },
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                            ) {
                                Icon(Icons.Rounded.DateRange, contentDescription = null, tint = UtColors.Emerald, modifier = Modifier.size(14.dp))
                                Spacer(Modifier.width(4.dp))
                                Text(
                                    text = if (course.isGenerated) "Sinkron" else "Generate",
                                    color = UtColors.Emerald,
                                    fontSize = 11.sp,
                                )
                            }
                            OutlinedButton(
                                onClick = { onOpenDetail(course.courseId) },
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                            ) {
                                Text("Detail", color = UtColors.Sky, fontSize = 11.sp)
                                Spacer(Modifier.width(2.dp))
                                Icon(Icons.AutoMirrored.Rounded.ArrowForward, contentDescription = null, tint = UtColors.Sky, modifier = Modifier.size(13.dp))
                            }
                            Spacer(Modifier.weight(1f))
                            IconButton(onClick = { onEditCourse(course) }) {
                                Icon(Icons.Rounded.Edit, contentDescription = "Edit ${course.kodeMk}", tint = UtColors.TextSecondary, modifier = Modifier.size(18.dp))
                            }
                            IconButton(onClick = { onDeleteCourse(course) }) {
                                Icon(Icons.Rounded.Delete, contentDescription = "Hapus ${course.kodeMk}", tint = UtColors.Rose, modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}
