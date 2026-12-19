import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  Plus,
} from 'lucide-react';
import type {
  Course,
  CourseActivity,
  CourseGradeSummary,
  UserProfile,
} from '../types/database';
import {
  calculateEstimatedIps,
  formatDateTimeWib,
  getDeadlineUrgency,
  round2,
} from '../utils/utRules';
import {
  DashboardSkeleton,
  getCategoryColorClass,
  getGradeTextClass,
  UrgencyBadge,
} from './ui/SemanticIndicators';

interface DashboardViewProps {
  loading: boolean;
  semesterName: string;
  userProfile?: UserProfile;
  courses: Course[];
  activities: CourseActivity[];
  summaries: CourseGradeSummary[];
  onOpenCourseDetail: (courseId: string) => void;
  onAddCourse: () => void;
  onQuickCompleteActivity: (activity: CourseActivity) => Promise<void>;
  onNavigateTracker: () => void;
}

export function DashboardView({
  loading,
  semesterName,
  userProfile,
  courses,
  activities,
  summaries,
  onOpenCourseDetail,
  onAddCourse,
  onQuickCompleteActivity,
  onNavigateTracker,
}: DashboardViewProps) {
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [urgentTab, setUrgentTab] = useState<'all' | 'overdue' | 'upcoming'>('all');

  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) map.set(c.id, c);
    return map;
  }, [courses]);

  const kpi = useMemo(() => {
    const eligible = activities.filter((a) => a.is_calendar_eligible);
    const total = eligible.length;
    const selesai = eligible.filter((a) => a.status === 'Selesai').length;
    const draft = eligible.filter((a) => a.status === 'Draft').length;
    const belum = eligible.filter((a) => a.status === 'Belum').length;
    const progres = total > 0 ? round2((selesai / total) * 100) : 0;
    const totalSks = courses.reduce((sum, c) => sum + c.sks, 0);
    const estimatedIps = calculateEstimatedIps(summaries);
    return { total, selesai, draft, belum, progres, totalSks, estimatedIps };
  }, [activities, courses, summaries]);

  const urgentItems = useMemo(() => {
    const now = new Date();
    return activities
      .filter((a) => a.is_calendar_eligible && a.status !== 'Selesai')
      .map((activity) => ({
        activity,
        course: courseMap.get(activity.course_id),
        urgency: getDeadlineUrgency(activity.deadline, activity.status, now),
      }))
      .filter((item) => item.course && item.urgency.isUrgent)
      .sort((a, b) => {
        const tA = a.activity.deadline
          ? new Date(a.activity.deadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        const tB = b.activity.deadline
          ? new Date(b.activity.deadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        return tA - tB;
      });
  }, [activities, courseMap]);

  const overdueCount = useMemo(
    () => urgentItems.filter((item) => item.urgency.isOverdue).length,
    [urgentItems],
  );

  const visibleUrgentItems = useMemo(() => {
    if (urgentTab === 'overdue') return urgentItems.filter((i) => i.urgency.isOverdue);
    if (urgentTab === 'upcoming') return urgentItems.filter((i) => !i.urgency.isOverdue);
    return urgentItems;
  }, [urgentItems, urgentTab]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const handleQuickDone = async (activity: CourseActivity) => {
    setCompletingId(activity.id);
    try {
      await onQuickCompleteActivity(activity);
    } finally {
      setCompletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Focal Semester Hero & Unified KPI Strip */}
      <section
        aria-label="Ringkasan progres semester"
        className="rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] overflow-hidden"
      >
        <div className="px-5 py-5 sm:px-6 sm:py-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/[0.08]">
          <div>
            <p className="text-xs font-medium text-sky-400">
              {userProfile?.full_name
                ? `${userProfile.full_name}${userProfile.prodi ? ` · ${userProfile.prodi}` : ''}`
                : 'Semester Aktif Non-SIPAS'}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-zinc-50 [text-wrap:balance]">
              {semesterName || 'Ringkasan Studi Semester'}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
              <span className="font-mono tabular-nums text-zinc-200">{courses.length} Mata Kuliah</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-zinc-200">{kpi.totalSks} SKS</span>
              <span aria-hidden="true">·</span>
              <span>
                Proyeksi IPS{' '}
                <strong
                  className={`font-mono tabular-nums ${
                    userProfile && summaries.length > 0 && kpi.estimatedIps < userProfile.target_ips
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {kpi.estimatedIps.toFixed(2)}
                </strong>
                {userProfile && (
                  <span className="text-zinc-500 font-mono tabular-nums">
                    {' '}/ Target {userProfile.target_ips.toFixed(2)}
                  </span>
                )}
              </span>
            </div>
          </div>

          <div className="w-full lg:w-64">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-zinc-400">Penyelesaian Semester</span>
              <span
                data-testid="kpi-progres"
                className="font-mono font-bold tabular-nums text-sky-400"
              >
                {kpi.progres.toFixed(0)}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-zinc-800/90 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, kpi.progres)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Hairline-Divided KPI Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 divide-x divide-white/[0.07]">
          <div className="p-4 sm:px-6 sm:py-5">
            <p className="text-xs font-medium text-zinc-400">Total Deadline Aktif</p>
            <p
              data-testid="kpi-total-deadline"
              className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-zinc-50"
            >
              {kpi.total}
            </p>
            <p className="mt-1 text-xs text-zinc-500">Diskusi, Tugas, TMK, UAS</p>
          </div>

          <div className="p-4 sm:px-6 sm:py-5">
            <p className="text-xs font-medium text-zinc-400">Selesai</p>
            <p
              data-testid="kpi-selesai"
              className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-emerald-400"
            >
              {kpi.selesai}
            </p>
            <p className="mt-1 text-xs text-zinc-500">Terkumpul &amp; tuntas</p>
          </div>

          <div className="p-4 sm:px-6 sm:py-5">
            <p className="text-xs font-medium text-zinc-400">Draft</p>
            <p
              data-testid="kpi-draft"
              className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-amber-400"
            >
              {kpi.draft}
            </p>
            <p className="mt-1 text-xs text-zinc-500">Sedang dikerjakan</p>
          </div>

          <div className="p-4 sm:px-6 sm:py-5">
            <p className="text-xs font-medium text-zinc-400">Belum Dikerjakan</p>
            <p
              data-testid="kpi-belum"
              className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-rose-400"
            >
              {kpi.belum}
            </p>
            <p className="mt-1 text-xs text-zinc-500">Menunggu aksi</p>
          </div>
        </div>
      </section>

      {/* Urgent Deadlines Widget */}
      <section
        aria-labelledby="urgent-deadlines-heading"
        className="rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] overflow-hidden"
      >
        <div className="px-5 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2
              id="urgent-deadlines-heading"
              className="text-base font-semibold text-zinc-50"
            >
              Tenggat Mendesak (≤ 3 Hari &amp; Terlambat)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Prioritas utama berstatus Belum atau Draft yang perlu segera diselesaikan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {urgentItems.length > 0 && overdueCount > 0 && (
              <div
                role="group"
                aria-label="Filter tenggat mendesak"
                className="inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-950/90 border border-white/[0.08]"
              >
                <button
                  type="button"
                  onClick={() => setUrgentTab('all')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    urgentTab === 'all'
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Semua ({urgentItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUrgentTab('overdue')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    urgentTab === 'overdue'
                      ? 'bg-rose-500/20 text-rose-300'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Terlambat ({overdueCount})
                </button>
                <button
                  type="button"
                  onClick={() => setUrgentTab('upcoming')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    urgentTab === 'upcoming'
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  H-0 s.d. H-3 ({urgentItems.length - overdueCount})
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onNavigateTracker}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap"
            >
              Buka Tracker
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {visibleUrgentItems.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <CalendarClock className="w-8 h-8 text-emerald-400/80 mx-auto mb-2.5" aria-hidden="true" />
            <p className="text-sm font-medium text-zinc-200">
              Tidak ada tenggat mendesak pada kategori ini
            </p>
            <p className="text-xs text-zinc-400 mt-1 max-w-md mx-auto">
              Seluruh tugas dekat tenggat sudah tuntas atau berada di luar rentang H-3. Buka Tracker untuk memantau jadwal sesi berikutnya.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.06]" data-testid="urgent-deadlines-list">
            {visibleUrgentItems.map(({ activity, course, urgency }) => {
              if (!course) return null;
              const isBusy = completingId === activity.id;
              return (
                <li
                  key={activity.id}
                  className="px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.025] transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <UrgencyBadge urgency={urgency} />
                      <span className="font-mono text-xs font-semibold text-zinc-200">
                        {course.kode_mk}
                      </span>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                      <span className={`text-xs font-medium ${getCategoryColorClass(activity.kategori)}`}>
                        {activity.kategori}
                      </span>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                      <span className="text-xs text-zinc-400">{activity.status}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenCourseDetail(course.id)}
                      className="mt-1.5 text-left text-sm font-semibold text-zinc-50 hover:text-sky-300 transition-colors block truncate max-w-full"
                    >
                      {activity.topik_modul}
                    </button>

                    <p className="mt-0.5 text-xs text-zinc-400 font-mono tabular-nums">
                      {course.nama_mk} · Tenggat {formatDateTimeWib(activity.deadline)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleQuickDone(activity)}
                      disabled={isBusy}
                      aria-label={`Tandai selesai ${activity.topik_modul}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      {isBusy ? 'Menyimpan...' : 'Tandai Selesai'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Course Progress Grid */}
      <section aria-labelledby="course-progress-heading">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 id="course-progress-heading" className="text-base font-semibold text-zinc-50">
              Progres &amp; Prediksi Nilai Mata Kuliah
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Dihitung otomatis sesuai bobot skema Tuton, Praktikum, Tuweb, dan TMK resmi UT.
            </p>
          </div>
        </div>

        {summaries.length === 0 ? (
          <div className="rounded-2xl bg-[#10131B]/70 border border-dashed border-white/15 px-6 py-14 text-center">
            <BookOpen className="w-9 h-9 text-zinc-500 mx-auto mb-3" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-zinc-100">
              Belum ada mata kuliah pada semester ini
            </h3>
            <p className="text-xs text-zinc-400 mt-1.5 max-w-md mx-auto leading-relaxed">
              Tambahkan mata kuliah Non-SIPAS Anda lalu jalankan generator sesi otomatis untuk mulai melacak diskusi, tugas wajib, dan simulasi nilai akhir UT.
            </p>
            <button
              type="button"
              onClick={onAddCourse}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Mata Kuliah Pertama
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {summaries.map((item) => (
              <article
                key={item.course_id}
                className="group rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] p-5 sm:p-6 hover:border-white/[0.18] transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span className="font-mono font-bold text-sky-400">{item.kode_mk}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-zinc-300">{item.skema}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.sks} SKS</span>
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold text-zinc-50 truncate">
                      {item.nama_mk}
                    </h3>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="block text-[11px] text-zinc-500">Prediksi</span>
                    <span
                      className={`font-mono text-2xl font-extrabold tabular-nums leading-none ${getGradeTextClass(
                        item.grade_prediksi,
                      )}`}
                    >
                      {item.grade_prediksi}
                    </span>
                  </div>
                </div>

                {!item.is_uas_eligible && (
                  <div className="flex items-center gap-2 rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Simulasi UAS &lt; 30: kontribusi nilai tutorial hangus (0%).</span>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-zinc-400">Progres Aktivitas Wajib</span>
                    <span className="font-mono tabular-nums text-zinc-200">
                      {item.total_selesai}/{item.total_deadline} ({item.progres_persen.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-800/90 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, item.progres_persen)}%` }}
                    />
                  </div>
                </div>

                <div className="pt-3.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                  <div className="grid grid-cols-3 gap-4 sm:gap-6 text-xs">
                    <div>
                      <span className="block text-zinc-500">Tutorial</span>
                      <span className="font-mono font-semibold tabular-nums text-zinc-200">
                        {item.nilai_tutorial.toFixed(2)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-zinc-500">Sim. UAS</span>
                      <span className="font-mono font-semibold tabular-nums text-zinc-200">
                        {item.simulasi_uas.toFixed(0)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-zinc-500">Prediksi NA</span>
                      <span className="font-mono font-semibold tabular-nums text-sky-300">
                        {item.prediksi_na.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenCourseDetail(item.course_id)}
                    aria-label={`Buka detail ${item.kode_mk} ${item.nama_mk}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-xs font-semibold text-zinc-100 transition-colors whitespace-nowrap"
                  >
                    Buka Detail
                    <ArrowRight
                      className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
