import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarRange,
  ChevronRight,
  Database,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Plus,
  RotateCcw,
  Settings2,
  UserCog,
} from 'lucide-react';
import type {
  ActivityUpdateInput,
  CalendarSyncLog,
  Course,
  CourseActivity,
  CourseGradeSummary,
  CourseInput,
  Semester,
  TaskStatus,
  UserProfileInput,
  UserSession,
} from './types/database';
import { dataService } from './services/dataService';
import { getDeadlineUrgency, getProfileInitials } from './utils/utRules';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { CoursesView } from './components/CoursesView';
import { CourseDetailView } from './components/CourseDetailView';
import { TrackerView } from './components/TrackerView';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { CourseFormModal } from './components/CourseFormModal';
import { SemesterModal } from './components/SemesterModal';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { ToastContainer, type ToastItem } from './components/ui/ToastContainer';

type NavTab = 'dashboard' | 'courses' | 'tracker' | 'profile';

export default function App() {
  const isSupabaseMode = dataService.isSupabaseMode();

  const [session, setSession] = useState<UserSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [activeSemesterId, setActiveSemesterId] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [activities, setActivities] = useState<CourseActivity[]>([]);
  const [summaries, setSummaries] = useState<CourseGradeSummary[]>([]);
  const [syncLogs, setSyncLogs] = useState<CalendarSyncLog[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [semesterModalOpen, setSemesterModalOpen] = useState(false);
  const [courseToDelete, setCourseToDelete] = useState<Course | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (type: ToastItem['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-1), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Check authentication state on mount
  useEffect(() => {
    let mounted = true;
    dataService
      .getSession()
      .then((sess) => {
        if (!mounted) return;
        setSession(sess);
        setAuthChecked(true);
      })
      .catch(() => {
        if (!mounted) return;
        setAuthChecked(true);
      });

    const unsubscribe = dataService.onAuthStateChange((nextSession) => {
      setSession(nextSession);
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const loadWorkspaceData = useCallback(
    async (preferredSemesterId?: string | null) => {
      setLoading(true);
      setLoadError(null);
      try {
        let fetchedSemesters = await dataService.getSemesters();
        if (fetchedSemesters.length === 0) {
          const defaultSem = await dataService.createSemester(
            '2026/2027 Ganjil (2026.2)',
            true,
            true,
          );
          fetchedSemesters = [defaultSem];
        }
        setSemesters(fetchedSemesters);

        const targetSem =
          (preferredSemesterId &&
            fetchedSemesters.find((s) => s.id === preferredSemesterId)) ||
          fetchedSemesters.find((s) => s.is_active) ||
          fetchedSemesters[0];

        const targetSemId = targetSem.id;
        setActiveSemesterId(targetSemId);

        const [fetchedCourses, fetchedActivities, fetchedSummaries, fetchedLogs] =
          await Promise.all([
            dataService.getCourses(targetSemId),
            dataService.getActivitiesForSemester(targetSemId),
            dataService.getCourseGradeSummaries(targetSemId),
            dataService.getSyncLogs(20),
          ]);

        setCourses(fetchedCourses);
        setActivities(fetchedActivities);
        setSummaries(fetchedSummaries);
        setSyncLogs(fetchedLogs);
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : 'Gagal memuat data workspace semester.',
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (authChecked && session) {
      loadWorkspaceData();
    }
  }, [authChecked, session, loadWorkspaceData]);

  const refreshActiveSemesterData = useCallback(
    async (semId: string) => {
      const [fetchedCourses, fetchedActivities, fetchedSummaries, fetchedLogs] =
        await Promise.all([
          dataService.getCourses(semId),
          dataService.getActivitiesForSemester(semId),
          dataService.getCourseGradeSummaries(semId),
          dataService.getSyncLogs(20),
        ]);
      setCourses(fetchedCourses);
      setActivities(fetchedActivities);
      setSummaries(fetchedSummaries);
      setSyncLogs(fetchedLogs);
    },
    [],
  );

  const activeSemester = useMemo(
    () => semesters.find((s) => s.id === activeSemesterId) ?? null,
    [semesters, activeSemesterId],
  );

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? null,
    [courses, selectedCourseId],
  );

  const selectedCourseActivities = useMemo(
    () => activities.filter((a) => a.course_id === selectedCourseId),
    [activities, selectedCourseId],
  );

  const selectedCourseSummary = useMemo(
    () => summaries.find((s) => s.course_id === selectedCourseId) ?? null,
    [summaries, selectedCourseId],
  );

  const urgentDeadlineCount = useMemo(() => {
    const now = new Date();
    return activities.filter(
      (a) =>
        a.is_calendar_eligible &&
        a.status !== 'Selesai' &&
        getDeadlineUrgency(a.deadline, a.status, now).isUrgent,
    ).length;
  }, [activities]);

  // Handlers
  const handleSelectSemester = async (semId: string) => {
    if (semId === activeSemesterId) return;
    try {
      await dataService.setActiveSemester(semId);
      setSelectedCourseId(null);
      await loadWorkspaceData(semId);
      const chosen = semesters.find((s) => s.id === semId);
      pushToast('info', 'Semester diganti', chosen?.nama_semester);
    } catch (err) {
      pushToast('error', 'Gagal mengganti semester', err instanceof Error ? err.message : undefined);
    }
  };

  const handleCreateSemester = async (nama: string) => {
    const created = await dataService.createSemester(nama, true);
    setSelectedCourseId(null);
    await loadWorkspaceData(created.id);
    pushToast('success', 'Semester baru dibuat', created.nama_semester);
  };

  const handleRenameSemester = async (id: string, nama: string) => {
    await dataService.updateSemester(id, nama);
    const updatedList = await dataService.getSemesters();
    setSemesters(updatedList);
    pushToast('success', 'Nama semester diperbarui', nama);
  };

  const handleDeleteSemester = async (id: string) => {
    await dataService.deleteSemester(id);
    setSelectedCourseId(null);
    await loadWorkspaceData();
    pushToast('info', 'Semester dihapus');
  };

  const handleSaveCourse = async (input: CourseInput, courseId?: string) => {
    if (!activeSemesterId) return;
    if (courseId) {
      const updated = await dataService.updateCourse(courseId, input);
      await refreshActiveSemesterData(activeSemesterId);
      pushToast('success', 'Mata kuliah diperbarui', `${updated.kode_mk} — ${updated.nama_mk}`);
    } else {
      const created = await dataService.createCourse(input);
      await refreshActiveSemesterData(activeSemesterId);
      pushToast(
        'success',
        'Mata kuliah ditambahkan',
        `${created.kode_mk} siap untuk Generate Jadwal Sesi.`,
      );
    }
  };

  const handleConfirmDeleteCourse = async () => {
    if (!courseToDelete || !activeSemesterId) return;
    setDeleteBusy(true);
    try {
      await dataService.deleteCourse(courseToDelete.id);
      if (selectedCourseId === courseToDelete.id) {
        setSelectedCourseId(null);
      }
      await refreshActiveSemesterData(activeSemesterId);
      pushToast('info', 'Mata kuliah dihapus', `${courseToDelete.kode_mk} — ${courseToDelete.nama_mk}`);
      setCourseToDelete(null);
    } catch (err) {
      pushToast('error', 'Gagal menghapus mata kuliah', err instanceof Error ? err.message : undefined);
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleGenerateSchedule = async (course: Course) => {
    if (!activeSemesterId) return;
    try {
      const createdCount = await dataService.generateCourseActivities(course.id);
      await refreshActiveSemesterData(activeSemesterId);
      if (createdCount > 0) {
        pushToast(
          'success',
          'Jadwal sesi berhasil dibuat',
          `${createdCount} aktivitas baru ditambahkan untuk ${course.kode_mk} (${course.skema}).`,
        );
      } else {
        pushToast(
          'info',
          'Jadwal sudah lengkap (0 duplikasi)',
          `Seluruh aktivitas skema ${course.skema} untuk ${course.kode_mk} sudah tersedia.`,
        );
      }
    } catch (err) {
      pushToast('error', 'Gagal generate jadwal', err instanceof Error ? err.message : undefined);
    }
  };

  const handleUpdateSimulasiUas = async (courseId: string, simulasiUas: number) => {
    if (!activeSemesterId) return;
    try {
      await dataService.updateCourse(courseId, { simulasi_uas: simulasiUas });
      await refreshActiveSemesterData(activeSemesterId);
      pushToast('success', 'Simulasi UAS tersimpan', `Target UAS diperbarui ke ${simulasiUas}.`);
    } catch (err) {
      pushToast('error', 'Gagal menyimpan simulasi UAS', err instanceof Error ? err.message : undefined);
    }
  };

  const handleUpdateActivity = async (activityId: string, patch: ActivityUpdateInput) => {
    if (!activeSemesterId) return;
    try {
      await dataService.updateActivity(activityId, patch);
      await refreshActiveSemesterData(activeSemesterId);
      if (patch.status === 'Selesai') {
        pushToast(
          'success',
          'Aktivitas ditandai Selesai',
          'Label kalender berubah ke [SELESAI] dan pengingat dinonaktifkan.',
        );
      } else if (patch.skor !== undefined) {
        pushToast('success', 'Skor diperbarui', 'Prediksi Nilai Akhir telah dihitung ulang.');
      } else if (patch.link_jawaban !== undefined || patch.catatan_tutor !== undefined) {
        pushToast('success', 'Catatan & tautan tersimpan');
      }
    } catch (err) {
      pushToast('error', 'Gagal memperbarui aktivitas', err instanceof Error ? err.message : undefined);
    }
  };

  const handleQuickCompleteActivity = async (activity: CourseActivity) => {
    await handleUpdateActivity(activity.id, { status: 'Selesai' });
  };

  const handleTrackerStatusChange = async (activityId: string, status: TaskStatus) => {
    await handleUpdateActivity(activityId, { status });
  };

  const handleRecordCalendarSync = async (
    activityIds: string[],
    provider: 'google_calendar_link' | 'ics_download',
    action: string,
    message: string,
  ) => {
    if (!activeSemesterId) return;
    try {
      await dataService.recordCalendarSync(activityIds, provider, action, message);
      await refreshActiveSemesterData(activeSemesterId);
      pushToast('success', 'Sinkronisasi kalender tercatat', message);
    } catch (err) {
      pushToast('error', 'Gagal mencatat sinkronisasi', err instanceof Error ? err.message : undefined);
    }
  };

  const handleExportCourseIcs = async (
    course: Course,
    eligibleActivities: CourseActivity[],
  ) => {
    await handleRecordCalendarSync(
      eligibleActivities.map((a) => a.id),
      'ics_download',
      'export_ics_course',
      `Ekspor ${eligibleActivities.length} deadline ${course.kode_mk} ke file .ics.`,
    );
  };

  const handleSaveProfile = async (input: UserProfileInput) => {
    const updatedSession = await dataService.updateProfile(input);
    setSession(updatedSession);
    pushToast(
      'success',
      'Profil berhasil disimpan',
      updatedSession.profile.full_name || updatedSession.email,
    );
  };

  const handleUpdatePassword = async (newPassword: string) => {
    await dataService.updatePassword(newPassword);
    pushToast('success', 'Kata sandi diperbarui', 'Gunakan kata sandi baru saat login berikutnya.');
  };

  const handleSignOut = async () => {
    try {
      await dataService.signOut();
      setSession(null);
      setSelectedCourseId(null);
      setActiveTab('dashboard');
    } catch (err) {
      pushToast('error', 'Gagal keluar', err instanceof Error ? err.message : undefined);
    }
  };

  const handleResetDemo = async () => {
    dataService.resetLocalDemoData();
    setResetConfirmOpen(false);
    setSelectedCourseId(null);
    const refreshedSession = await dataService.getSession();
    setSession(refreshedSession);
    await loadWorkspaceData();
    pushToast('info', 'Data lokal dikosongkan', 'Seluruh mata kuliah, aktivitas, dan profil lokal telah dihapus.');
  };

  // Auth gate (only active in Supabase mode when unauthenticated)
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#09090B] flex items-center justify-center text-zinc-400 text-sm">
        Memuat UT Task &amp; Grade OS...
      </div>
    );
  }

  if (isSupabaseMode && !session) {
    return <AuthView onAuthenticated={(sess) => setSession(sess)} />;
  }

  const openCourseDetail = (courseId: string) => {
    setSelectedCourseId(courseId);
    setActiveTab('courses');
  };

  const openNewCourseModal = () => {
    setEditingCourse(null);
    setCourseModalOpen(true);
  };

  const openEditCourseModal = (course: Course) => {
    setEditingCourse(course);
    setCourseModalOpen(true);
  };

  const navItems: Array<{
    id: NavTab;
    label: string;
    mobileLabel: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Dashboard', icon: LayoutDashboard },
    { id: 'courses', label: 'Mata Kuliah', mobileLabel: 'Kuliah', icon: BookOpen },
    { id: 'tracker', label: 'Tracker & Kalender', mobileLabel: 'Tracker', icon: CalendarRange },
    { id: 'profile', label: 'Setelan Profil', mobileLabel: 'Profil', icon: UserCog },
  ];

  const pageBreadcrumb = selectedCourse
    ? ['Mata Kuliah', selectedCourse.kode_mk]
    : activeTab === 'dashboard'
      ? ['Dashboard Overview']
      : activeTab === 'courses'
        ? ['Master Mata Kuliah']
        : activeTab === 'tracker'
          ? ['Global Task Tracker & Kalender']
          : ['Setelan Profil'];

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-[272px] shrink-0 border-r border-white/10 bg-[#0B0D12] min-h-screen sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-white/10 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
            <GraduationCap className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-bold tracking-tight text-zinc-100 whitespace-nowrap">
            UT Task &amp; Grade OS
          </span>
        </div>

        {/* Semester Switcher */}
        <div className="p-4 border-b border-white/10">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="desktop-semester-select" className="text-xs font-medium text-zinc-400">
              Semester Non-SIPAS
            </label>
            <button
              type="button"
              onClick={() => setSemesterModalOpen(true)}
              aria-label="Kelola daftar semester"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-400 hover:text-sky-300 transition-colors"
            >
              <Settings2 className="w-3 h-3" aria-hidden="true" />
              Kelola
            </button>
          </div>
          <select
            id="desktop-semester-select"
            value={activeSemesterId ?? ''}
            onChange={(e) => handleSelectSemester(e.target.value)}
            className="w-full rounded-lg bg-zinc-900 border border-white/10 px-2.5 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-sky-500"
          >
            {semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama_semester}
              </option>
            ))}
          </select>
        </div>

        {/* Main Navigation */}
        <nav aria-label="Navigasi utama" className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSelectedCourseId(null);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-zinc-800/90 text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'tracker' && urgentDeadlineCount > 0 && (
                  <span className="font-mono text-xs tabular-nums font-semibold text-amber-400">
                    {urgentDeadlineCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick Course Shortcuts */}
        {courses.length > 0 && (
          <div className="px-4 pt-3 pb-4 flex-1 overflow-y-auto">
            <p className="text-xs font-medium text-zinc-500 mb-2">Mata Kuliah Aktif</p>
            <ul className="space-y-1">
              {courses.map((course) => {
                const isSelected = selectedCourseId === course.id;
                return (
                  <li key={course.id}>
                    <button
                      type="button"
                      onClick={() => openCourseDetail(course.id)}
                      className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors ${
                        isSelected
                          ? 'bg-sky-500/15 text-sky-300'
                          : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="block font-mono text-xs font-semibold">
                        {course.kode_mk}
                      </span>
                      <span className="block text-xs truncate opacity-80">{course.nama_mk}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Sidebar Footer */}
        <div className="mt-auto p-4 border-t border-white/10 space-y-2.5">
          {session && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('profile');
                setSelectedCourseId(null);
              }}
              aria-label="Buka setelan profil"
              className={`w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors ${
                activeTab === 'profile'
                  ? 'bg-sky-500/15 border-sky-500/30'
                  : 'bg-zinc-900/60 border-white/[0.08] hover:border-white/20 hover:bg-zinc-900'
              }`}
            >
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-300 text-xs font-bold shrink-0"
              >
                {getProfileInitials(session.profile.full_name, session.email)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-zinc-100 truncate">
                  {session.profile.full_name || 'Setelan Profil'}
                </p>
                <p
                  className="text-[11px] text-zinc-400 truncate"
                  title={
                    session.profile.nim
                      ? `NIM ${session.profile.nim}`
                      : session.email || 'Penyimpanan Lokal'
                  }
                >
                  {session.profile.nim
                    ? `NIM ${session.profile.nim}`
                    : session.email || 'Penyimpanan Lokal'}
                </p>
              </div>
            </button>
          )}
          {isSupabaseMode ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-medium text-zinc-300 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Keluar Akun
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-medium text-zinc-300 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Kosongkan Data Lokal
            </button>
          )}
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 md:pb-0">
        {/* Top Contextual Header */}
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-white/10 bg-[#09090B]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="md:hidden w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
              <GraduationCap className="w-4 h-4" aria-hidden="true" />
            </div>
            <span className="md:hidden text-sm font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0">
              UT Task &amp; Grade OS
            </span>
            <nav
              aria-label="Breadcrumb"
              className="hidden md:flex items-center gap-1.5 text-sm min-w-0"
            >
              {pageBreadcrumb.map((crumb, idx) => (
                <span key={crumb} className="flex items-center gap-1.5 min-w-0">
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" aria-hidden="true" />}
                  <span
                    className={
                      idx === pageBreadcrumb.length - 1
                        ? 'font-semibold text-zinc-100 truncate'
                        : 'text-zinc-400 truncate'
                    }
                  >
                    {crumb}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openNewCourseModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Tambah Mata Kuliah</span>
              <span className="sm:hidden">MK Baru</span>
            </button>
          </div>
        </header>

        {/* Mobile Semester Switcher Bar (Non-sticky so mobile sticky height stays strictly <= 8%) */}
        <div className="md:hidden px-4 py-2.5 border-b border-white/10 bg-[#0B0D12] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <label htmlFor="mobile-semester-select" className="text-xs text-zinc-400 whitespace-nowrap shrink-0">
              Semester:
            </label>
            <select
              id="mobile-semester-select"
              value={activeSemesterId ?? ''}
              onChange={(e) => handleSelectSemester(e.target.value)}
              className="flex-1 min-w-0 truncate rounded-lg bg-zinc-900 border border-white/10 px-2.5 py-1.5 text-xs font-medium text-zinc-100 focus:outline-none focus:border-sky-500"
            >
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama_semester}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setSemesterModalOpen(true)}
            aria-label="Kelola semester"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs font-medium text-zinc-300 whitespace-nowrap shrink-0"
          >
            <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
            Kelola
          </button>
        </div>

        {/* Local Demo Mode Banner (Mandatory AI Studio Fallback Indicator) */}
        {!isSupabaseMode && (
          <div
            role="status"
            data-testid="local-demo-banner"
            className="px-4 sm:px-6 lg:px-8 py-2.5 bg-zinc-900/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-300"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Database className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              <span>
                <strong className="text-zinc-100">Mode Lokal (Offline)</strong> — Tersimpan langsung di perangkat melalui{' '}
                <span className="font-mono text-zinc-200">localStorage</span> tanpa data contoh. Versi native Android (<span className="font-mono text-sky-300">Room SQLite + DataStore</span>) tersedia di folder <span className="font-mono text-zinc-200">android/</span>.
              </span>
            </div>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {loadError ? (
            <div
              role="alert"
              className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-6 text-center max-w-2xl mx-auto"
            >
              <p className="text-sm font-semibold text-rose-300 leading-relaxed">{loadError}</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => loadWorkspaceData(activeSemesterId)}
                  className="px-4 py-2 rounded-lg bg-zinc-900 border border-white/10 text-xs font-semibold text-zinc-100 hover:bg-zinc-800"
                >
                  Muat Ulang Data
                </button>
                {isSupabaseMode && (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="px-4 py-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                  >
                    Keluar &amp; Login Ulang
                  </button>
                )}
              </div>
            </div>
          ) : selectedCourse ? (
            <CourseDetailView
              course={selectedCourse}
              activities={selectedCourseActivities}
              gradeSummary={selectedCourseSummary}
              onBack={() => setSelectedCourseId(null)}
              onEditCourse={openEditCourseModal}
              onUpdateSimulasiUas={handleUpdateSimulasiUas}
              onGenerateSchedule={handleGenerateSchedule}
              onUpdateActivity={handleUpdateActivity}
              onExportCourseIcs={handleExportCourseIcs}
            />
          ) : activeTab === 'dashboard' ? (
            <DashboardView
              loading={loading}
              semesterName={activeSemester?.nama_semester ?? ''}
              userProfile={session?.profile}
              courses={courses}
              activities={activities}
              summaries={summaries}
              onOpenCourseDetail={openCourseDetail}
              onAddCourse={openNewCourseModal}
              onQuickCompleteActivity={handleQuickCompleteActivity}
              onNavigateTracker={() => setActiveTab('tracker')}
            />
          ) : activeTab === 'courses' ? (
            <CoursesView
              loading={loading}
              courses={courses}
              summaries={summaries}
              onAddCourse={openNewCourseModal}
              onEditCourse={openEditCourseModal}
              onRequestDeleteCourse={(c) => setCourseToDelete(c)}
              onGenerateSchedule={handleGenerateSchedule}
              onOpenCourseDetail={openCourseDetail}
            />
          ) : activeTab === 'tracker' ? (
            <TrackerView
              loading={loading}
              courses={courses}
              activities={activities}
              syncLogs={syncLogs}
              onOpenCourseDetail={openCourseDetail}
              onUpdateStatus={handleTrackerStatusChange}
              onRecordSync={handleRecordCalendarSync}
            />
          ) : session ? (
            <ProfileSettingsView
              session={session}
              semesterName={activeSemester?.nama_semester ?? ''}
              courses={courses}
              summaries={summaries}
              onSaveProfile={handleSaveProfile}
              onUpdatePassword={handleUpdatePassword}
              onSignOut={handleSignOut}
              onRequestResetDemo={() => setResetConfirmOpen(true)}
            />
          ) : null}
        </main>
      </div>

      {/* Mobile Bottom Navigation (Compact 64px <= 15% mobile sticky cap) */}
      <nav
        aria-label="Navigasi mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#0B0D12]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-4"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setSelectedCourseId(null);
              }}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-sky-400' : 'text-zinc-400'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="truncate">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Notifications */}
      {activeSemesterId && (
        <CourseFormModal
          open={courseModalOpen}
          semesterId={activeSemesterId}
          editingCourse={editingCourse}
          onClose={() => setCourseModalOpen(false)}
          onSubmit={handleSaveCourse}
        />
      )}

      <SemesterModal
        open={semesterModalOpen}
        semesters={semesters}
        activeSemesterId={activeSemesterId}
        onClose={() => setSemesterModalOpen(false)}
        onCreate={handleCreateSemester}
        onRename={handleRenameSemester}
        onSelect={async (id) => {
          await handleSelectSemester(id);
          setSemesterModalOpen(false);
        }}
        onDelete={handleDeleteSemester}
      />

      <ConfirmDialog
        open={Boolean(courseToDelete)}
        title={`Hapus Mata Kuliah ${courseToDelete?.kode_mk ?? ''}?`}
        description={`Menghapus "${courseToDelete?.nama_mk ?? ''}" akan menghapus seluruh aktivitas sesi, skor, dan riwayat terkait mata kuliah ini secara permanen.`}
        confirmLabel="Ya, Hapus Mata Kuliah"
        busy={deleteBusy}
        onConfirm={handleConfirmDeleteCourse}
        onCancel={() => setCourseToDelete(null)}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Kosongkan Semua Data Lokal?"
        description="Seluruh mata kuliah, aktivitas sesi, log kalender, dan profil yang tersimpan secara lokal akan dihapus."
        confirmLabel="Kosongkan Data"
        destructive={true}
        onConfirm={handleResetDemo}
        onCancel={() => setResetConfirmOpen(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
