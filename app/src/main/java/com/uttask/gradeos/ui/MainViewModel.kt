package com.uttask.gradeos.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.uttask.gradeos.data.local.CalendarSyncLogEntity
import com.uttask.gradeos.data.local.CourseActivityEntity
import com.uttask.gradeos.data.local.CourseEntity
import com.uttask.gradeos.data.local.JoinedTrackerActivityRow
import com.uttask.gradeos.data.local.SemesterEntity
import com.uttask.gradeos.data.local.SyncStatsRow
import com.uttask.gradeos.data.repository.UtTaskRepository
import com.uttask.gradeos.domain.ActivityCategory
import com.uttask.gradeos.domain.CalendarExport
import com.uttask.gradeos.domain.CourseGradeSummary
import com.uttask.gradeos.domain.CourseInput
import com.uttask.gradeos.domain.DashboardKpi
import com.uttask.gradeos.domain.TaskStatus
import com.uttask.gradeos.domain.UserProfile
import com.uttask.gradeos.domain.UtRules
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

enum class MainTab(val label: String) {
    DASHBOARD("Dashboard"),
    COURSES("Kuliah"),
    TRACKER("Tracker"),
    PROFILE("Profil"),
}

data class TrackerFilterState(
    val courseId: String? = null,
    val category: ActivityCategory? = null,
    val statusMode: String = "ACTIVE", // ACTIVE, ALL, Belum, Draft, Selesai
    val searchQuery: String = "",
)

data class ExportPayload(
    val filename: String,
    val icsContent: String,
    val activityIds: List<String>,
    val message: String,
)

@OptIn(ExperimentalCoroutinesApi::class)
class MainViewModel(
    private val repository: UtTaskRepository,
) : ViewModel() {

    private val _selectedTab = MutableStateFlow(MainTab.DASHBOARD)
    val selectedTab: StateFlow<MainTab> = _selectedTab.asStateFlow()

    private val _selectedCourseId = MutableStateFlow<String?>(null)
    val selectedCourseId: StateFlow<String?> = _selectedCourseId.asStateFlow()

    private val _trackerFilter = MutableStateFlow(TrackerFilterState())
    val trackerFilter: StateFlow<TrackerFilterState> = _trackerFilter.asStateFlow()

    private val _toastMessage = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val toastMessage: SharedFlow<String> = _toastMessage.asSharedFlow()

    val profile: StateFlow<UserProfile> = repository.profileFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), UserProfile())

    val semesters: StateFlow<List<SemesterEntity>> = repository.semestersFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val activeSemester: StateFlow<SemesterEntity?> = semesters
        .map { list -> list.firstOrNull { it.isActive } ?: list.firstOrNull() }
        .distinctUntilChanged()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    private val activeSemesterIdFlow = activeSemester
        .map { it?.id }
        .filterNotNull()
        .distinctUntilChanged()

    val courseSummaries: StateFlow<List<CourseGradeSummary>> = activeSemesterIdFlow
        .flatMapLatest { semId -> repository.observeCourseSummaries(semId) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val dashboardKpi: StateFlow<DashboardKpi> = combine(
        courseSummaries,
        activeSemesterIdFlow.flatMapLatest { semId -> repository.observeSemesterKpi(semId) },
    ) { summaries, kpiRow ->
        val progress = if (kpiRow.totalDeadline > 0) {
            UtRules.round2((kpiRow.selesai.toDouble() / kpiRow.totalDeadline.toDouble()) * 100.0)
        } else {
            0.0
        }
        DashboardKpi(
            totalCourses = summaries.size,
            totalSks = summaries.sumOf { it.sks },
            totalDeadline = kpiRow.totalDeadline,
            selesai = kpiRow.selesai,
            draft = kpiRow.draft,
            belum = kpiRow.belum,
            progresPersen = progress,
            estimatedIps = UtRules.calculateEstimatedIps(summaries),
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), DashboardKpi())

    val syncStats: StateFlow<SyncStatsRow> = activeSemesterIdFlow
        .flatMapLatest { semId -> repository.observeSyncStats(semId) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), SyncStatsRow())

    val urgentDeadlines: StateFlow<List<JoinedTrackerActivityRow>> = activeSemesterIdFlow
        .flatMapLatest { semId -> repository.observeUrgentDeadlines(semId) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val trackerItems: StateFlow<List<JoinedTrackerActivityRow>> = combine(
        activeSemesterIdFlow,
        _trackerFilter,
    ) { semId, filter -> semId to filter }
        .flatMapLatest { (semId, filter) ->
            repository.observeFilteredTracker(
                semesterId = semId,
                courseId = filter.courseId,
                kategori = filter.category?.label,
                statusMode = filter.statusMode,
                searchQuery = filter.searchQuery,
            )
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val syncLogs: StateFlow<List<CalendarSyncLogEntity>> = repository.observeSyncLogs(12)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val selectedCourse: StateFlow<CourseEntity?> = _selectedCourseId
        .flatMapLatest { courseId ->
            if (courseId == null) flowOf(null) else repository.observeCourseById(courseId)
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val selectedCourseActivities: StateFlow<List<CourseActivityEntity>> = _selectedCourseId
        .flatMapLatest { courseId ->
            if (courseId == null) flowOf(emptyList()) else repository.observeActivitiesForCourse(courseId)
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    init {
        viewModelScope.launch {
            repository.ensureSeeded()
        }
    }

    fun selectTab(tab: MainTab) {
        _selectedTab.value = tab
        _selectedCourseId.value = null
    }

    fun openCourseDetail(courseId: String) {
        _selectedCourseId.value = courseId
        _selectedTab.value = MainTab.COURSES
    }

    fun closeCourseDetail() {
        _selectedCourseId.value = null
    }

    fun updateTrackerFilter(transform: (TrackerFilterState) -> TrackerFilterState) {
        _trackerFilter.value = transform(_trackerFilter.value)
    }

    // Semester Actions
    fun selectSemester(semesterId: String) = launchSafe("Semester aktif diganti") {
        _selectedCourseId.value = null
        _trackerFilter.value = TrackerFilterState()
        repository.setActiveSemester(semesterId)
    }

    fun createSemester(name: String, onDone: () -> Unit) = viewModelScope.launch {
        runCatching { repository.createSemester(name) }
            .onSuccess {
                _selectedCourseId.value = null
                _trackerFilter.value = TrackerFilterState()
                _toastMessage.tryEmit("Semester baru dibuat: ${it.namaSemester}")
                onDone()
            }
            .onFailure { _toastMessage.tryEmit(it.message ?: "Gagal membuat semester.") }
    }

    fun renameSemester(id: String, name: String) = launchSafe("Nama semester diperbarui") {
        repository.renameSemester(id, name)
    }

    fun deleteSemester(id: String) = launchSafe("Semester dihapus") {
        _selectedCourseId.value = null
        _trackerFilter.value = TrackerFilterState()
        repository.deleteSemester(id)
    }

    // Course Actions
    fun saveCourse(input: CourseInput, editingCourseId: String?, onDone: () -> Unit) =
        viewModelScope.launch {
            runCatching {
                if (editingCourseId == null) {
                    repository.createCourse(input)
                } else {
                    repository.updateCourse(editingCourseId, input)
                }
            }.onSuccess { course ->
                val msg = if (editingCourseId == null) {
                    "${course.kodeMk} ditambahkan. Siap untuk Generate Jadwal Sesi."
                } else {
                    "${course.kodeMk} berhasil diperbarui."
                }
                _toastMessage.tryEmit(msg)
                onDone()
            }.onFailure {
                _toastMessage.tryEmit(it.message ?: "Gagal menyimpan mata kuliah.")
            }
        }

    fun deleteCourse(courseId: String) = launchSafe("Mata kuliah dihapus") {
        if (_selectedCourseId.value == courseId) {
            _selectedCourseId.value = null
        }
        if (_trackerFilter.value.courseId == courseId) {
            _trackerFilter.value = _trackerFilter.value.copy(courseId = null)
        }
        repository.deleteCourse(courseId)
    }

    fun generateSchedule(courseId: String, kodeMk: String) = viewModelScope.launch {
        runCatching { repository.generateCourseActivities(courseId) }
            .onSuccess { count ->
                if (count > 0) {
                    _toastMessage.tryEmit("$count aktivitas baru dibuat untuk $kodeMk.")
                } else {
                    _toastMessage.tryEmit("Jadwal $kodeMk sudah lengkap (0 duplikasi).")
                }
            }
            .onFailure { _toastMessage.tryEmit(it.message ?: "Gagal generate jadwal sesi.") }
    }

    fun updateSimulasiUas(courseId: String, simulasiUas: Double) = launchSafe(null) {
        repository.updateSimulasiUas(courseId, simulasiUas)
    }

    // Activity Actions
    fun updateActivityStatus(activityId: String, status: TaskStatus) = viewModelScope.launch {
        runCatching { repository.updateActivityStatus(activityId, status) }
            .onSuccess {
                if (status == TaskStatus.SELESAI) {
                    _toastMessage.tryEmit("Ditandai Selesai — alarm kalender nonaktif.")
                }
            }
            .onFailure { _toastMessage.tryEmit(it.message ?: "Gagal memperbarui status.") }
    }

    fun updateActivityDetails(
        activityId: String,
        deadlineEpochMs: Long?,
        score: Double?,
        linkJawaban: String?,
        catatanTutor: String?,
    ) = launchSafe("Detail aktivitas tersimpan & prediksi nilai diperbarui.") {
        repository.updateActivityDetails(activityId, deadlineEpochMs, score, linkJawaban, catatanTutor)
    }

    // Calendar Export
    fun prepareBulkIcsExport(onlyIncomplete: Boolean, onReady: (ExportPayload) -> Unit) =
        viewModelScope.launch {
            val semId = activeSemester.value?.id ?: return@launch
            runCatching { repository.getExportableActivities(semId, onlyIncomplete) }
                .onSuccess { items ->
                    if (items.isEmpty()) {
                        _toastMessage.tryEmit("Tidak ada deadline yang bisa diekspor.")
                        return@onSuccess
                    }
                    val filename = if (onlyIncomplete) {
                        "ut-deadlines-belum-selesai.ics"
                    } else {
                        "ut-deadlines-semua-aktif.ics"
                    }
                    val ics = CalendarExport.generateIcsContent(items)
                    val msg = "Ekspor ${items.size} deadline ke $filename."
                    repository.recordCalendarSync(
                        activityIds = items.map { it.id },
                        provider = "ics_share",
                        action = if (onlyIncomplete) "export_ics_incomplete" else "export_ics_all",
                        message = msg,
                    )
                    onReady(ExportPayload(filename, ics, items.map { it.id }, msg))
                }
                .onFailure { _toastMessage.tryEmit(it.message ?: "Gagal membuat file .ics.") }
        }

    fun prepareCourseIcsExport(courseId: String, kodeMk: String, onReady: (ExportPayload) -> Unit) =
        viewModelScope.launch {
            runCatching { repository.getExportableActivitiesForCourse(courseId) }
                .onSuccess { items ->
                    if (items.isEmpty()) {
                        _toastMessage.tryEmit("Belum ada deadline untuk diekspor pada $kodeMk.")
                        return@onSuccess
                    }
                    val filename = "ut-${kodeMk.lowercase()}-deadlines.ics"
                    val ics = CalendarExport.generateIcsContent(items)
                    val msg = "Ekspor ${items.size} deadline $kodeMk ke $filename."
                    repository.recordCalendarSync(
                        activityIds = items.map { it.id },
                        provider = "ics_share",
                        action = "export_ics_course",
                        message = msg,
                    )
                    onReady(ExportPayload(filename, ics, items.map { it.id }, msg))
                }
                .onFailure { _toastMessage.tryEmit(it.message ?: "Gagal mengekspor .ics mata kuliah.") }
        }

    fun recordSingleCalendarAction(activityId: String, provider: String, message: String) =
        launchSafe(message) {
            repository.recordCalendarSync(listOf(activityId), provider, provider, message)
        }

    // Profile & Reset
    fun saveProfile(profile: UserProfile) = launchSafe("Profil lokal tersimpan di perangkat.") {
        repository.saveProfile(profile)
    }

    fun resetDemoData() = launchSafe("Semua data lokal telah dikosongkan.") {
        _selectedCourseId.value = null
        _trackerFilter.value = TrackerFilterState()
        repository.resetDemoData()
    }

    private fun launchSafe(successToast: String?, block: suspend () -> Unit) {
        viewModelScope.launch {
            runCatching { block() }
                .onSuccess { if (successToast != null) _toastMessage.tryEmit(successToast) }
                .onFailure { _toastMessage.tryEmit(it.message ?: "Terjadi kesalahan.") }
        }
    }

    class Factory(private val repository: UtTaskRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            MainViewModel(repository) as T
    }
}
