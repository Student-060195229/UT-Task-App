package com.uttask.gradeos

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.List
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.DateRange
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.uttask.gradeos.domain.CalendarExport
import com.uttask.gradeos.domain.CourseGradeSummary
import com.uttask.gradeos.domain.TaskStatus
import com.uttask.gradeos.ui.MainTab
import com.uttask.gradeos.ui.MainViewModel
import com.uttask.gradeos.ui.components.ConfirmDialog
import com.uttask.gradeos.ui.components.CourseFormDialog
import com.uttask.gradeos.ui.components.SemesterManagerDialog
import com.uttask.gradeos.ui.screens.CourseDetailScreen
import com.uttask.gradeos.ui.screens.CoursesScreen
import com.uttask.gradeos.ui.screens.DashboardScreen
import com.uttask.gradeos.ui.screens.ProfileScreen
import com.uttask.gradeos.ui.screens.TrackerScreen
import com.uttask.gradeos.ui.theme.UtColors
import com.uttask.gradeos.ui.theme.UtTaskGradeTheme

class MainActivity : ComponentActivity() {
    private val viewModel: MainViewModel by viewModels {
        MainViewModel.Factory((application as UtTaskApplication).container.repository)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            UtTaskGradeTheme {
                UtTaskAppRoot(viewModel = viewModel)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun UtTaskAppRoot(viewModel: MainViewModel) {
    val context = LocalContext.current
    val snackbarHostState = remember { SnackbarHostState() }

    val selectedTab by viewModel.selectedTab.collectAsStateWithLifecycle()
    val profile by viewModel.profile.collectAsStateWithLifecycle()
    val semesters by viewModel.semesters.collectAsStateWithLifecycle()
    val activeSemester by viewModel.activeSemester.collectAsStateWithLifecycle()
    val courseSummaries by viewModel.courseSummaries.collectAsStateWithLifecycle()
    val dashboardKpi by viewModel.dashboardKpi.collectAsStateWithLifecycle()
    val syncStats by viewModel.syncStats.collectAsStateWithLifecycle()
    val urgentDeadlines by viewModel.urgentDeadlines.collectAsStateWithLifecycle()
    val trackerFilter by viewModel.trackerFilter.collectAsStateWithLifecycle()
    val trackerItems by viewModel.trackerItems.collectAsStateWithLifecycle()
    val syncLogs by viewModel.syncLogs.collectAsStateWithLifecycle()
    val selectedCourse by viewModel.selectedCourse.collectAsStateWithLifecycle()
    val selectedCourseActivities by viewModel.selectedCourseActivities.collectAsStateWithLifecycle()

    var showCourseDialog by remember { mutableStateOf(false) }
    var editingCourse by remember { mutableStateOf<CourseGradeSummary?>(null) }
    var showSemesterDialog by remember { mutableStateOf(false) }
    var courseToDelete by remember { mutableStateOf<CourseGradeSummary?>(null) }
    var showResetConfirm by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        viewModel.toastMessage.collect { message ->
            snackbarHostState.showSnackbar(message)
        }
    }

    val navEntries = remember {
        listOf(
            Triple(MainTab.DASHBOARD, Icons.Rounded.Home, "Dashboard"),
            Triple(MainTab.COURSES, Icons.AutoMirrored.Rounded.List, "Kuliah"),
            Triple(MainTab.TRACKER, Icons.Rounded.DateRange, "Tracker"),
            Triple(MainTab.PROFILE, Icons.Rounded.Person, "Profil"),
        )
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize().background(UtColors.Background)) {
        val useRail = maxWidth >= 840.dp

        Scaffold(
            containerColor = UtColors.Background,
            contentWindowInsets = WindowInsets.safeDrawing,
            snackbarHost = { SnackbarHost(snackbarHostState) },
            topBar = {
                TopAppBar(
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = UtColors.Sidebar,
                        titleContentColor = UtColors.TextPrimary,
                    ),
                    title = {
                        Column {
                            Text(
                                text = stringResource(R.string.app_title_full),
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                            )
                            activeSemester?.let { sem ->
                                Text(
                                    text = sem.namaSemester,
                                    fontSize = 11.sp,
                                    color = UtColors.TextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    },
                    actions = {
                        IconButton(
                            onClick = { showSemesterDialog = true },
                            modifier = Modifier.testTag("manage_semesters_button"),
                        ) {
                            Icon(
                                Icons.Rounded.Settings,
                                contentDescription = stringResource(R.string.cd_manage_semesters),
                                tint = UtColors.TextSecondary,
                            )
                        }
                        IconButton(
                            onClick = {
                                editingCourse = null
                                showCourseDialog = true
                            },
                            modifier = Modifier.testTag("topbar_add_course_button"),
                        ) {
                            Icon(
                                Icons.Rounded.Add,
                                contentDescription = stringResource(R.string.cd_add_course),
                                tint = UtColors.Sky,
                            )
                        }
                    },
                )
            },
            bottomBar = {
                if (!useRail) {
                    NavigationBar(containerColor = UtColors.Sidebar) {
                        navEntries.forEach { (tab, icon, label) ->
                            NavigationBarItem(
                                selected = selectedTab == tab,
                                onClick = { viewModel.selectTab(tab) },
                                modifier = Modifier.testTag("nav_${tab.name.lowercase()}"),
                                icon = { Icon(icon, contentDescription = label, modifier = Modifier.size(22.dp)) },
                                label = { Text(label, fontSize = 11.sp) },
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = UtColors.Sky,
                                    selectedTextColor = UtColors.Sky,
                                    unselectedIconColor = UtColors.TextMuted,
                                    unselectedTextColor = UtColors.TextMuted,
                                    indicatorColor = UtColors.SkyContainer,
                                ),
                            )
                        }
                    }
                }
            },
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
            ) {
                if (useRail) {
                    NavigationRail(
                        containerColor = UtColors.Sidebar,
                        modifier = Modifier.fillMaxHeight(),
                    ) {
                        Spacer(Modifier.height(12.dp))
                        navEntries.forEach { (tab, icon, label) ->
                            NavigationRailItem(
                                selected = selectedTab == tab,
                                onClick = { viewModel.selectTab(tab) },
                                icon = { Icon(icon, contentDescription = label, modifier = Modifier.size(22.dp)) },
                                label = { Text(label, fontSize = 11.sp) },
                                colors = NavigationRailItemDefaults.colors(
                                    selectedIconColor = UtColors.Sky,
                                    selectedTextColor = UtColors.Sky,
                                    unselectedIconColor = UtColors.TextMuted,
                                    unselectedTextColor = UtColors.TextMuted,
                                    indicatorColor = UtColors.SkyContainer,
                                ),
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.TopCenter,
                ) {
                    Box(modifier = Modifier.fillMaxSize().widthIn(max = 1040.dp)) {
                        val activeDetail = selectedCourse
                        if (activeDetail != null) {
                            CourseDetailScreen(
                                course = activeDetail,
                                activities = selectedCourseActivities,
                                onBack = { viewModel.closeCourseDetail() },
                                onEditCourse = {
                                    editingCourse = courseSummaries.firstOrNull { it.courseId == activeDetail.id }
                                    showCourseDialog = true
                                },
                                onUpdateSimulasiUas = { uas -> viewModel.updateSimulasiUas(activeDetail.id, uas) },
                                onGenerateSchedule = { viewModel.generateSchedule(activeDetail.id, activeDetail.kodeMk) },
                                onExportCourseIcs = {
                                    viewModel.prepareCourseIcsExport(activeDetail.id, activeDetail.kodeMk) { payload ->
                                        runCatching {
                                            CalendarExport.shareIcsFile(context, payload.filename, payload.icsContent)
                                        }
                                    }
                                },
                                onUpdateStatus = { id, status -> viewModel.updateActivityStatus(id, status) },
                                onUpdateDetails = { id, deadline, score, link, note ->
                                    viewModel.updateActivityDetails(id, deadline, score, link, note)
                                },
                            )
                        } else {
                            when (selectedTab) {
                                MainTab.DASHBOARD -> DashboardScreen(
                                    semesterName = activeSemester?.namaSemester.orEmpty(),
                                    profile = profile,
                                    kpi = dashboardKpi,
                                    urgentItems = urgentDeadlines,
                                    summaries = courseSummaries,
                                    onOpenCourse = { viewModel.openCourseDetail(it) },
                                    onAddCourse = {
                                        editingCourse = null
                                        showCourseDialog = true
                                    },
                                    onQuickComplete = { id ->
                                        viewModel.updateActivityStatus(id, TaskStatus.SELESAI)
                                    },
                                    onNavigateTracker = { viewModel.selectTab(MainTab.TRACKER) },
                                )

                                MainTab.COURSES -> CoursesScreen(
                                    summaries = courseSummaries,
                                    onAddCourse = {
                                        editingCourse = null
                                        showCourseDialog = true
                                    },
                                    onEditCourse = { course ->
                                        editingCourse = course
                                        showCourseDialog = true
                                    },
                                    onDeleteCourse = { courseToDelete = it },
                                    onGenerateSchedule = { course ->
                                        viewModel.generateSchedule(course.courseId, course.kodeMk)
                                    },
                                    onOpenDetail = { viewModel.openCourseDetail(it) },
                                )

                                MainTab.TRACKER -> TrackerScreen(
                                    courses = courseSummaries,
                                    items = trackerItems,
                                    filter = trackerFilter,
                                    syncStats = syncStats,
                                    syncLogs = syncLogs,
                                    onFilterChange = { viewModel.updateTrackerFilter(it) },
                                    onOpenCourse = { viewModel.openCourseDetail(it) },
                                    onStatusChange = { id, status -> viewModel.updateActivityStatus(id, status) },
                                    onExportBulkIcs = { onlyIncomplete ->
                                        viewModel.prepareBulkIcsExport(onlyIncomplete) { payload ->
                                            runCatching {
                                                CalendarExport.shareIcsFile(context, payload.filename, payload.icsContent)
                                            }
                                        }
                                    },
                                    onSingleCalendarAction = { id, provider, msg ->
                                        viewModel.recordSingleCalendarAction(id, provider, msg)
                                    },
                                )

                                MainTab.PROFILE -> ProfileScreen(
                                    profile = profile,
                                    semesterName = activeSemester?.namaSemester.orEmpty(),
                                    kpi = dashboardKpi,
                                    onSaveProfile = { viewModel.saveProfile(it) },
                                    onRequestResetDemo = { showResetConfirm = true },
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    val semId = activeSemester?.id
    if (showCourseDialog && semId != null) {
        CourseFormDialog(
            semesterId = semId,
            editingCourse = editingCourse,
            onDismiss = { showCourseDialog = false },
            onSubmit = { input, courseId ->
                viewModel.saveCourse(input, courseId) { showCourseDialog = false }
            },
        )
    }

    if (showSemesterDialog) {
        SemesterManagerDialog(
            semesters = semesters,
            activeSemesterId = semId,
            onDismiss = { showSemesterDialog = false },
            onCreate = { name -> viewModel.createSemester(name) { showSemesterDialog = false } },
            onRename = { id, name -> viewModel.renameSemester(id, name) },
            onSelect = { id ->
                viewModel.selectSemester(id)
                showSemesterDialog = false
            },
            onDelete = { id -> viewModel.deleteSemester(id) },
        )
    }

    courseToDelete?.let { target ->
        ConfirmDialog(
            title = "Hapus ${target.kodeMk}?",
            description = "Seluruh aktivitas sesi dan skor untuk ${target.namaMk} akan dihapus permanen dari database lokal.",
            confirmLabel = "Hapus",
            onConfirm = {
                viewModel.deleteCourse(target.courseId)
                courseToDelete = null
            },
            onDismiss = { courseToDelete = null },
        )
    }

    if (showResetConfirm) {
        ConfirmDialog(
            title = "Kosongkan Data Lokal?",
            description = "Seluruh mata kuliah, aktivitas, log kalender, dan profil di perangkat ini akan dihapus.",
            confirmLabel = "Kosongkan",
            isDestructive = true,
            onConfirm = {
                viewModel.resetDemoData()
                showResetConfirm = false
            },
            onDismiss = { showResetConfirm = false },
        )
    }
}
