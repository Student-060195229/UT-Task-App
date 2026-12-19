import { useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  ExternalLink,
  History,
  Search,
} from 'lucide-react';
import type {
  ActivityCategory,
  CalendarSyncLog,
  Course,
  CourseActivity,
  TaskStatus,
} from '../types/database';
import {
  formatDateTimeWib,
  getDeadlineUrgency,
  TASK_STATUSES,
  TRACKER_CATEGORIES,
} from '../utils/utRules';
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  generateIcsContent,
} from '../utils/calendarExport';
import {
  getCategoryColorClass,
  getStatusTextClass,
  SyncStatusLabel,
  TableSkeleton,
  UrgencyBadge,
} from './ui/SemanticIndicators';

interface TrackerViewProps {
  loading: boolean;
  courses: Course[];
  activities: CourseActivity[];
  syncLogs: CalendarSyncLog[];
  onOpenCourseDetail: (courseId: string) => void;
  onUpdateStatus: (activityId: string, status: TaskStatus) => Promise<void>;
  onRecordSync: (
    activityIds: string[],
    provider: 'google_calendar_link' | 'ics_download',
    action: string,
    message: string,
  ) => Promise<void>;
}

export function TrackerView({
  loading,
  courses,
  activities,
  syncLogs,
  onOpenCourseDetail,
  onUpdateStatus,
  onRecordSync,
}: TrackerViewProps) {
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ActivityCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'ALL' | TaskStatus>('ACTIVE');
  const [search, setSearch] = useState('');
  const [showSyncLogs, setShowSyncLogs] = useState(false);

  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) map.set(c.id, c);
    return map;
  }, [courses]);

  const eligibleActivities = useMemo(() => {
    return activities
      .filter((a) => a.is_calendar_eligible && courseMap.has(a.course_id))
      .sort((a, b) => {
        const tA = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        const tB = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        return tA - tB;
      });
  }, [activities, courseMap]);

  const syncStats = useMemo(() => {
    let synced = 0;
    let needsUpdate = 0;
    let notSynced = 0;
    for (const a of eligibleActivities) {
      if (a.calendar_sync_status === 'synced') synced++;
      else if (a.calendar_sync_status === 'needs_update') needsUpdate++;
      else notSynced++;
    }
    return { synced, needsUpdate, notSynced };
  }, [eligibleActivities]);

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return eligibleActivities.filter((act) => {
      if (courseFilter !== 'ALL' && act.course_id !== courseFilter) return false;
      if (categoryFilter !== 'ALL' && act.kategori !== categoryFilter) return false;
      if (statusFilter === 'ACTIVE' && act.status === 'Selesai') return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'ACTIVE' && act.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const course = courseMap.get(act.course_id);
      return (
        act.topik_modul.toLowerCase().includes(q) ||
        act.tahap_label.toLowerCase().includes(q) ||
        (course?.kode_mk.toLowerCase().includes(q) ?? false) ||
        (course?.nama_mk.toLowerCase().includes(q) ?? false)
      );
    });
  }, [eligibleActivities, courseFilter, categoryFilter, statusFilter, search, courseMap]);

  const handleBulkExportIcs = async (onlyIncomplete: boolean) => {
    const targetList = eligibleActivities.filter((act) =>
      onlyIncomplete ? act.status !== 'Selesai' : true,
    );
    const items = targetList
      .map((activity) => {
        const course = courseMap.get(activity.course_id);
        return course ? { activity, course } : null;
      })
      .filter((x): x is { activity: CourseActivity; course: Course } => x !== null);

    if (items.length === 0) return;

    const ics = generateIcsContent(items);
    const filename = onlyIncomplete
      ? 'ut-deadlines-belum-selesai.ics'
      : 'ut-deadlines-semua-aktif.ics';
    downloadIcsFile(ics, filename);

    await onRecordSync(
      items.map((i) => i.activity.id),
      'ics_download',
      onlyIncomplete ? 'export_ics_incomplete' : 'export_ics_all',
      `Ekspor file ${filename} (${items.length} aktivitas dengan VALARM bertingkat).`,
    );
  };

  const handleSingleIcs = async (activity: CourseActivity, course: Course) => {
    const ics = generateIcsContent([{ activity, course }]);
    downloadIcsFile(ics, `${activity.activity_code.toLowerCase()}.ics`);
    await onRecordSync(
      [activity.id],
      'ics_download',
      'export_ics_single',
      `Unduh .ICS untuk ${course.kode_mk} - ${activity.topik_modul}.`,
    );
  };

  const handleGoogleCalendarClick = async (activity: CourseActivity, course: Course) => {
    await onRecordSync(
      [activity.id],
      'google_calendar_link',
      'google_calendar_deeplink',
      `Buka Google Calendar untuk ${course.kode_mk} - ${activity.topik_modul}.`,
    );
  };

  if (loading) {
    return <TableSkeleton rows={6} />;
  }

  const now = new Date();

  return (
    <div className="space-y-6">
      {/* Calendar Export & VALARM Info Header */}
      <section className="rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-50">
              Global Task Tracker &amp; Sinkronisasi Kalender
            </h1>
            <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
              Ekspor <span className="font-mono text-zinc-200">.ics</span> (RFC 5545) lengkap dengan pengingat <span className="font-mono text-zinc-200">VALARM</span> bertingkat sesuai bobot tugas UT. Status <strong className="text-emerald-400">Selesai</strong> otomatis menambahkan prefix <span className="font-mono">[SELESAI]</span> dan menonaktifkan alarm.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
              <span className="font-mono tabular-nums text-emerald-400">
                {syncStats.synced} Synced
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-amber-400">
                {syncStats.needsUpdate} Needs Update
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-zinc-400">
                {syncStats.notSynced} Not Synced
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleBulkExportIcs(false)}
              disabled={eligibleActivities.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export .ICS (Semua Deadline Aktif)
            </button>

            <button
              type="button"
              onClick={() => handleBulkExportIcs(true)}
              disabled={eligibleActivities.filter((a) => a.status !== 'Selesai').length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 border border-white/[0.09] text-zinc-100 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-40"
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              Export .ICS (Belum Selesai Saja)
            </button>

            <button
              type="button"
              onClick={() => setShowSyncLogs((prev) => !prev)}
              aria-expanded={showSyncLogs}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-zinc-950/80 hover:bg-zinc-800 border border-white/[0.09] text-zinc-300 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              Riwayat ({syncLogs.length})
            </button>
          </div>
        </div>

        {showSyncLogs && (
          <div className="mt-4 pt-4 border-t border-white/[0.08]">
            <h2 className="text-xs font-semibold text-zinc-300 mb-2">
              Riwayat Sinkronisasi Kalender Terbaru
            </h2>
            {syncLogs.length === 0 ? (
              <p className="text-xs text-zinc-500">Belum ada aktivitas sinkronisasi tercatat.</p>
            ) : (
              <ul className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
                {syncLogs.slice(0, 8).map((log) => (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-zinc-400"
                  >
                    <span className="truncate">{log.message || log.action}</span>
                    <span className="font-mono text-[11px] text-zinc-500 shrink-0">
                      {formatDateTimeWib(log.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Filters Toolbar */}
      <section aria-label="Filter daftar tugas" className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari topik, sesi, kode MK..."
              aria-label="Cari aktivitas tugas"
              className="w-full rounded-xl bg-[#10131B]/85 border border-white/[0.09] pl-10 pr-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-sky-500 transition-colors"
            />
          </div>

          <div>
            <label className="sr-only" htmlFor="filter-course">
              Filter Mata Kuliah
            </label>
            <select
              id="filter-course"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="w-full rounded-xl bg-[#10131B]/85 border border-white/[0.09] px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-sky-500"
            >
              <option value="ALL">Semua Mata Kuliah ({courses.length})</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.kode_mk} — {c.nama_mk}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="sr-only" htmlFor="filter-category">
              Filter Kategori
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | ActivityCategory)}
              className="w-full rounded-xl bg-[#10131B]/85 border border-white/[0.09] px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-sky-500"
            >
              <option value="ALL">Semua Kategori</option>
              {TRACKER_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="sr-only" htmlFor="filter-status">
              Filter Status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ACTIVE' | 'ALL' | TaskStatus)
              }
              className="w-full rounded-xl bg-[#10131B]/85 border border-white/[0.09] px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-sky-500"
            >
              <option value="ACTIVE">Aktif (Belum &amp; Draft)</option>
              <option value="ALL">Semua Status ({eligibleActivities.length})</option>
              {TASK_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* One-Click Interactive Category Tabs */}
        <div
          role="group"
          aria-label="Filter cepat kategori tugas"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              categoryFilter === 'ALL'
                ? 'bg-zinc-800 border-white/15 text-zinc-50'
                : 'bg-[#10131B]/60 border-white/[0.07] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Semua Kategori
          </button>
          {TRACKER_CATEGORIES.map((cat) => {
            const count = eligibleActivities.filter((a) => {
              if (statusFilter === 'ACTIVE' && a.status === 'Selesai') return false;
              return a.kategori === cat;
            }).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-zinc-800 border-white/15 text-zinc-50'
                    : 'bg-[#10131B]/60 border-white/[0.07] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <span className={categoryFilter === cat ? getCategoryColorClass(cat) : ''}>
                  {cat}
                </span>{' '}
                <span className="font-mono text-[11px] opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tracker Content: Mobile Cards (< md) & Desktop High-Density Table (>= md) */}
      <section className="rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] overflow-hidden">
        {filteredActivities.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-zinc-300">
              Tidak ada deadline tugas yang sesuai dengan filter saat ini.
            </p>
            {(courseFilter !== 'ALL' ||
              categoryFilter !== 'ALL' ||
              statusFilter !== 'ALL' ||
              search.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setCourseFilter('ALL');
                  setCategoryFilter('ALL');
                  setStatusFilter('ALL');
                  setSearch('');
                }}
                className="mt-3 text-xs font-semibold text-sky-400 hover:text-sky-300"
              >
                Tampilkan Semua Tugas
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards (Zero horizontal scroll on 390px) */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {filteredActivities.map((act) => {
                const course = courseMap.get(act.course_id);
                if (!course) return null;
                const urgency = getDeadlineUrgency(act.deadline, act.status, now);
                const gcalUrl = buildGoogleCalendarUrl(act, course);

                return (
                  <article
                    key={act.id}
                    className={`p-4 space-y-3 ${act.status === 'Selesai' ? 'opacity-65' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <UrgencyBadge urgency={urgency} />
                        <span className={`text-xs font-semibold ${getCategoryColorClass(act.kategori)}`}>
                          {act.kategori}
                        </span>
                      </div>
                      <SyncStatusLabel status={act.calendar_sync_status} />
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenCourseDetail(course.id)}
                        className="text-left"
                      >
                        <span className="block font-mono text-xs font-semibold text-sky-400">
                          {course.kode_mk} · {act.tahap_label}
                        </span>
                        <span className="block text-sm font-semibold text-zinc-100 mt-0.5">
                          {act.topik_modul}
                        </span>
                      </button>
                      <p className="mt-1 font-mono text-xs tabular-nums text-zinc-400">
                        {formatDateTimeWib(act.deadline)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <select
                        aria-label={`Status ${act.topik_modul}`}
                        value={act.status}
                        onChange={(e) => onUpdateStatus(act.id, e.target.value as TaskStatus)}
                        className={`rounded-lg bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-sky-500 ${getStatusTextClass(
                          act.status,
                        )}`}
                      >
                        {TASK_STATUSES.map((st) => (
                          <option key={st} value={st} className="bg-zinc-950 text-zinc-100">
                            {st}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-1.5">
                        <a
                          href={gcalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleGoogleCalendarClick(act, course)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-xs font-medium text-zinc-100 whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                          GCal
                        </a>
                        <button
                          type="button"
                          onClick={() => handleSingleIcs(act, course)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-white/10 text-xs font-medium text-zinc-300 whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          .ICS
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop High-Density Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse" data-testid="tracker-table">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-zinc-950/70 text-xs font-medium text-zinc-400">
                    <th className="py-3.5 px-4 whitespace-nowrap">Tenggat (WIB)</th>
                    <th className="py-3.5 px-4">Mata Kuliah &amp; Aktivitas</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Kategori</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Sinkronisasi</th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">Aksi Kalender</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {filteredActivities.map((act) => {
                    const course = courseMap.get(act.course_id);
                    if (!course) return null;
                    const urgency = getDeadlineUrgency(act.deadline, act.status, now);
                    const gcalUrl = buildGoogleCalendarUrl(act, course);

                    return (
                      <tr
                        key={act.id}
                        className={`hover:bg-white/[0.025] transition-colors align-middle ${
                          act.status === 'Selesai' ? 'opacity-65' : ''
                        }`}
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <UrgencyBadge urgency={urgency} />
                            <span className="font-mono text-xs tabular-nums text-zinc-400">
                              {formatDateTimeWib(act.deadline)}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 min-w-[220px]">
                          <div className="flex items-center gap-2 text-xs text-zinc-400">
                            <button
                              type="button"
                              onClick={() => onOpenCourseDetail(course.id)}
                              className="font-mono font-semibold text-sky-400 hover:text-sky-300"
                            >
                              {course.kode_mk}
                            </button>
                            <span aria-hidden="true">·</span>
                            <span>{act.tahap_label}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenCourseDetail(course.id)}
                            className="mt-0.5 text-left text-sm font-medium text-zinc-100 hover:text-sky-300 transition-colors"
                          >
                            {act.topik_modul}
                          </button>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`text-xs font-semibold ${getCategoryColorClass(act.kategori)}`}>
                            {act.kategori}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <label className="sr-only" htmlFor={`tracker-status-${act.id}`}>
                            Status {act.topik_modul}
                          </label>
                          <select
                            id={`tracker-status-${act.id}`}
                            value={act.status}
                            onChange={(e) => onUpdateStatus(act.id, e.target.value as TaskStatus)}
                            className={`rounded-lg bg-zinc-950/90 border border-white/[0.1] px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-sky-500 ${getStatusTextClass(
                              act.status,
                            )}`}
                          >
                            {TASK_STATUSES.map((st) => (
                              <option key={st} value={st} className="bg-zinc-950 text-zinc-100">
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <SyncStatusLabel status={act.calendar_sync_status} />
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <a
                              href={gcalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => handleGoogleCalendarClick(act, course)}
                              aria-label={`Tambah ke Google Calendar: ${act.topik_modul}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 border border-white/[0.09] text-xs font-medium text-zinc-100 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                              Google Calendar
                            </a>
                            <button
                              type="button"
                              onClick={() => handleSingleIcs(act, course)}
                              aria-label={`Download .ICS untuk ${act.topik_modul}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-950/90 hover:bg-zinc-800 border border-white/[0.09] text-xs font-medium text-zinc-300 transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              .ICS
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
