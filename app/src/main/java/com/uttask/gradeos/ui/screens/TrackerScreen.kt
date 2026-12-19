package com.uttask.gradeos.ui.screens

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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Share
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
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uttask.gradeos.data.local.CalendarSyncLogEntity
import com.uttask.gradeos.data.local.JoinedTrackerActivityRow
import com.uttask.gradeos.data.local.SyncStatsRow
import com.uttask.gradeos.domain.ActivityCategory
import com.uttask.gradeos.domain.CalendarExport
import com.uttask.gradeos.domain.CourseGradeSummary
import com.uttask.gradeos.domain.SyncStatus
import com.uttask.gradeos.domain.TaskStatus
import com.uttask.gradeos.domain.UtRules
import com.uttask.gradeos.ui.TrackerFilterState
import com.uttask.gradeos.ui.components.UrgencyChip
import com.uttask.gradeos.ui.components.UtCard
import com.uttask.gradeos.ui.components.categoryColor
import com.uttask.gradeos.ui.components.statusColor
import com.uttask.gradeos.ui.components.syncStatusColor
import com.uttask.gradeos.ui.theme.UtColors
import com.uttask.gradeos.ui.theme.UtMonoFontFamily

@Composable
fun TrackerScreen(
    courses: List<CourseGradeSummary>,
    items: List<JoinedTrackerActivityRow>,
    filter: TrackerFilterState,
    syncStats: SyncStatsRow,
    syncLogs: List<CalendarSyncLogEntity>,
    onFilterChange: ((TrackerFilterState) -> TrackerFilterState) -> Unit,
    onOpenCourse: (String) -> Unit,
    onStatusChange: (String, TaskStatus) -> Unit,
    onExportBulkIcs: (Boolean) -> Unit,
    onSingleCalendarAction: (String, String, String) -> Unit,
) {
    val context = LocalContext.current
    var showLogs by remember { mutableStateOf(false) }
    val nowMs = remember(items) { System.currentTimeMillis() }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Export & Sync Header
        item(key = "tracker_header", contentType = "header") {
            UtCard {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Tracker Tugas & Kalender .ICS", color = UtColors.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                    Text(
                        "Ekspor RFC 5545 .ics dengan pengingat VALARM bertingkat. Tugas Selesai otomatis diberi prefix [SELESAI] tanpa alarm.",
                        color = UtColors.TextMuted,
                        fontSize = 12.sp,
                    )
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            "${syncStats.synced} Synced",
                            color = UtColors.Emerald,
                            fontSize = 11.sp,
                            fontFamily = UtMonoFontFamily,
                            fontWeight = FontWeight.SemiBold,
                        )
                        Text("·", color = UtColors.TextMuted)
                        Text(
                            "${syncStats.needsUpdate} Perlu Update",
                            color = UtColors.Amber,
                            fontSize = 11.sp,
                            fontFamily = UtMonoFontFamily,
                            fontWeight = FontWeight.SemiBold,
                        )
                        Text("·", color = UtColors.TextMuted)
                        Text(
                            "${syncStats.notSynced} Belum Sync",
                            color = UtColors.TextSecondary,
                            fontSize = 11.sp,
                            fontFamily = UtMonoFontFamily,
                        )
                    }
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Button(
                            onClick = { onExportBulkIcs(false) },
                            modifier = Modifier.testTag("tracker_export_all_ics_button"),
                            colors = ButtonDefaults.buttonColors(containerColor = UtColors.Sky, contentColor = UtColors.Background),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                        ) {
                            Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(15.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Export Semua", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                        OutlinedButton(
                            onClick = { onExportBulkIcs(true) },
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                        ) {
                            Text("Belum Selesai", fontSize = 12.sp, color = UtColors.TextPrimary)
                        }
                        TextButton(onClick = { showLogs = !showLogs }) {
                            Text("Log (${syncLogs.size})", fontSize = 11.sp, color = UtColors.Sky)
                        }
                    }

                    if (showLogs && syncLogs.isNotEmpty()) {
                        HorizontalDivider(color = UtColors.Border)
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            syncLogs.take(6).forEach { log ->
                                Text(
                                    text = "• ${log.message ?: log.action}",
                                    color = UtColors.TextSecondary,
                                    fontSize = 11.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                }
            }
        }

        // Push-down SQLite Filters
        item(key = "tracker_filters", contentType = "filters") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = filter.searchQuery,
                    onValueChange = { q -> onFilterChange { it.copy(searchQuery = q) } },
                    placeholder = { Text("Cari topik, sesi, kode MK...", fontSize = 13.sp) },
                    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = UtColors.TextMuted) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("tracker_search_input"),
                )

                if (courses.isNotEmpty()) {
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        FilterChip(
                            selected = filter.courseId == null,
                            onClick = { onFilterChange { it.copy(courseId = null) } },
                            label = { Text("Semua MK", fontSize = 11.sp) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = UtColors.SkyContainer,
                                selectedLabelColor = UtColors.Sky,
                            ),
                        )
                        courses.forEach { course ->
                            FilterChip(
                                selected = filter.courseId == course.courseId,
                                onClick = {
                                    onFilterChange {
                                        it.copy(courseId = if (it.courseId == course.courseId) null else course.courseId)
                                    }
                                },
                                label = { Text(course.kodeMk, fontSize = 11.sp, fontFamily = UtMonoFontFamily) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = UtColors.SkyContainer,
                                    selectedLabelColor = UtColors.Sky,
                                ),
                            )
                        }
                    }
                }

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    listOf("ACTIVE" to "Aktif", "ALL" to "Semua", "Belum" to "Belum", "Draft" to "Draft", "Selesai" to "Selesai")
                        .forEach { (mode, label) ->
                            FilterChip(
                                selected = filter.statusMode == mode,
                                onClick = { onFilterChange { it.copy(statusMode = mode) } },
                                label = { Text(label, fontSize = 11.sp) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = UtColors.SkyContainer,
                                    selectedLabelColor = UtColors.Sky,
                                ),
                            )
                        }
                }

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    FilterChip(
                        selected = filter.category == null,
                        onClick = { onFilterChange { it.copy(category = null) } },
                        label = { Text("Semua Kategori", fontSize = 11.sp) },
                    )
                    ActivityCategory.trackerCategories.forEach { cat ->
                        FilterChip(
                            selected = filter.category == cat,
                            onClick = { onFilterChange { it.copy(category = if (it.category == cat) null else cat) } },
                            label = { Text(cat.label, fontSize = 11.sp) },
                        )
                    }
                }
            }
        }

        if (items.isEmpty()) {
            item(key = "tracker_empty", contentType = "empty") {
                UtCard {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(24.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("Tidak ada deadline sesuai filter saat ini.", color = UtColors.TextMuted, fontSize = 13.sp)
                    }
                }
            }
        } else {
            items(items, key = { it.id }, contentType = { "tracker_row" }) { item ->
                val urgency = UtRules.getDeadlineUrgency(item.deadlineEpochMs, TaskStatus.fromLabel(item.status), nowMs)
                val syncStatus = SyncStatus.fromCode(item.calendarSyncStatus)
                var menuOpen by remember { mutableStateOf(false) }

                UtCard {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                UrgencyChip(urgency)
                                Text(item.kategori, color = categoryColor(item.kategori), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                            }
                            Text(syncStatus.label, color = syncStatusColor(item.calendarSyncStatus), fontSize = 10.sp, fontWeight = FontWeight.Medium)
                        }

                        Column(modifier = Modifier.clickable { onOpenCourse(item.courseId) }) {
                            Text(
                                "${item.kodeMk} · ${item.tahapLabel}",
                                color = UtColors.Sky,
                                fontSize = 11.sp,
                                fontFamily = UtMonoFontFamily,
                                fontWeight = FontWeight.Bold,
                            )
                            Text(item.topikModul, color = UtColors.TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                            Text(
                                UtRules.formatDateTimeWib(item.deadlineEpochMs),
                                color = UtColors.TextMuted,
                                fontSize = 11.sp,
                                fontFamily = UtMonoFontFamily,
                            )
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box {
                                OutlinedButton(
                                    onClick = { menuOpen = true },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                ) {
                                    Text(item.status, color = statusColor(item.status), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                }
                                DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                                    TaskStatus.entries.forEach { st ->
                                        DropdownMenuItem(
                                            text = { Text(st.label, color = statusColor(st.label)) },
                                            onClick = {
                                                menuOpen = false
                                                onStatusChange(item.id, st)
                                            },
                                        )
                                    }
                                }
                            }

                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                OutlinedButton(
                                    onClick = {
                                        val url = CalendarExport.buildGoogleCalendarUrl(item)
                                        runCatching { CalendarExport.openExternalUrl(context, url) }
                                        onSingleCalendarAction(item.id, "gcal_deeplink", "Dibuka di Google Calendar: ${item.kodeMk}")
                                    },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                ) {
                                    Text("GCal", color = UtColors.Sky, fontSize = 11.sp)
                                }
                                OutlinedButton(
                                    onClick = {
                                        val ics = CalendarExport.generateIcsContent(listOf(item))
                                        runCatching { CalendarExport.shareIcsFile(context, "${item.activityCode.lowercase()}.ics", ics) }
                                        onSingleCalendarAction(item.id, "ics_share", "Ekspor .ICS: ${item.kodeMk}")
                                    },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                ) {
                                    Text(".ICS", color = UtColors.TextPrimary, fontSize = 11.sp)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
