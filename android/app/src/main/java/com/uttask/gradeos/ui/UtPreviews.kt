package com.uttask.gradeos.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.tooling.preview.Preview
import com.uttask.gradeos.domain.DashboardKpi
import com.uttask.gradeos.domain.UserProfile
import com.uttask.gradeos.ui.screens.CoursesScreen
import com.uttask.gradeos.ui.screens.DashboardScreen
import com.uttask.gradeos.ui.screens.ProfileScreen
import com.uttask.gradeos.ui.screens.TrackerScreen
import com.uttask.gradeos.ui.theme.UtTaskGradeTheme

@Preview(name = "Dashboard (Kosong)", showBackground = true, backgroundColor = 0xFF09090B)
@Composable
private fun DashboardEmptyPreview() {
    UtTaskGradeTheme {
        DashboardScreen(
            semesterName = "2026/2027 Ganjil",
            profile = UserProfile(),
            kpi = DashboardKpi(),
            urgentItems = emptyList(),
            summaries = emptyList(),
            onOpenCourse = {},
            onAddCourse = {},
            onQuickComplete = {},
            onNavigateTracker = {},
        )
    }
}

@Preview(name = "Mata Kuliah (Kosong)", showBackground = true, backgroundColor = 0xFF09090B)
@Composable
private fun CoursesEmptyPreview() {
    UtTaskGradeTheme {
        CoursesScreen(
            summaries = emptyList(),
            onAddCourse = {},
            onEditCourse = {},
            onDeleteCourse = {},
            onGenerateSchedule = {},
            onOpenDetail = {},
        )
    }
}

@Preview(name = "Tracker (Kosong)", showBackground = true, backgroundColor = 0xFF09090B)
@Composable
private fun TrackerEmptyPreview() {
    UtTaskGradeTheme {
        TrackerScreen(
            items = emptyList(),
            filter = TrackerFilterState(),
            syncLogs = emptyList(),
            onFilterChange = {},
            onOpenCourse = {},
            onStatusChange = { _, _ -> },
            onExportBulkIcs = {},
            onSingleCalendarAction = { _, _, _ -> },
        )
    }
}

@Preview(name = "Profil (Kosong)", showBackground = true, backgroundColor = 0xFF09090B)
@Composable
private fun ProfileEmptyPreview() {
    UtTaskGradeTheme {
        ProfileScreen(
            profile = UserProfile(),
            semesterName = "2026/2027 Ganjil",
            kpi = DashboardKpi(),
            onSaveProfile = {},
            onRequestResetDemo = {},
        )
    }
}
