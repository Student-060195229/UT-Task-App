import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarPlus,
  ExternalLink,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Course, CourseGradeSummary, UtScheme } from '../types/database';
import { getSchemeWeights, UT_SCHEMES } from '../utils/utRules';
import { getGradeTextClass, TableSkeleton } from './ui/SemanticIndicators';

interface CoursesViewProps {
  loading: boolean;
  courses: Course[];
  summaries: CourseGradeSummary[];
  onAddCourse: () => void;
  onEditCourse: (course: Course) => void;
  onRequestDeleteCourse: (course: Course) => void;
  onGenerateSchedule: (course: Course) => Promise<void>;
  onOpenCourseDetail: (courseId: string) => void;
}

export function CoursesView({
  loading,
  courses,
  summaries,
  onAddCourse,
  onEditCourse,
  onRequestDeleteCourse,
  onGenerateSchedule,
  onOpenCourseDetail,
}: CoursesViewProps) {
  const [search, setSearch] = useState('');
  const [schemeFilter, setSchemeFilter] = useState<'ALL' | UtScheme>('ALL');
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const summaryMap = useMemo(() => {
    const map = new Map<string, CourseGradeSummary>();
    for (const s of summaries) map.set(s.course_id, s);
    return map;
  }, [summaries]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (schemeFilter !== 'ALL' && c.skema !== schemeFilter) return false;
      if (!q) return true;
      return (
        c.kode_mk.toLowerCase().includes(q) ||
        c.nama_mk.toLowerCase().includes(q) ||
        (c.nama_tutor ?? '').toLowerCase().includes(q)
      );
    });
  }, [courses, search, schemeFilter]);

  const totalSks = useMemo(
    () => courses.reduce((sum, c) => sum + c.sks, 0),
    [courses],
  );

  const generatedCount = useMemo(
    () => courses.filter((c) => c.is_generated).length,
    [courses],
  );

  const handleGenerate = async (course: Course) => {
    setGeneratingId(course.id);
    try {
      await onGenerateSchedule(course);
    } finally {
      setGeneratingId(null);
    }
  };

  if (loading) {
    return <TableSkeleton rows={4} />;
  }

  return (
    <div className="space-y-6">
      {/* Page Summary & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-50">
            Master Mata Kuliah Non-SIPAS
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
            <span className="font-mono tabular-nums text-zinc-200">{courses.length} Mata Kuliah</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-zinc-200">{totalSks} Total SKS</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-emerald-400">
              {generatedCount}/{courses.length} Jadwal Terbentuk
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onAddCourse}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Mata Kuliah
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode MK, nama mata kuliah, atau tutor..."
            aria-label="Cari mata kuliah"
            className="w-full rounded-xl bg-[#10131B]/85 border border-white/[0.09] pl-10 pr-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-sky-500 transition-colors"
          />
        </div>

        <div
          role="group"
          aria-label="Filter berdasarkan skema"
          className="flex items-center gap-1 p-1 rounded-xl bg-[#10131B]/85 border border-white/[0.09] overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => setSchemeFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              schemeFilter === 'ALL'
                ? 'bg-zinc-800 text-zinc-50'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Semua ({courses.length})
          </button>
          {UT_SCHEMES.map((scheme) => {
            const count = courses.filter((c) => c.skema === scheme).length;
            return (
              <button
                key={scheme}
                type="button"
                onClick={() => setSchemeFilter(scheme)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  schemeFilter === scheme
                    ? 'bg-zinc-800 text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {scheme} {count > 0 ? `(${count})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {courses.length === 0 ? (
        <div className="rounded-2xl bg-[#10131B]/70 border border-dashed border-white/15 px-6 py-14 text-center">
          <BookOpen className="w-10 h-10 text-zinc-500 mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-base font-semibold text-zinc-100">
            Daftar Mata Kuliah Masih Kosong
          </h2>
          <p className="text-sm text-zinc-400 mt-1.5 max-w-md mx-auto leading-relaxed">
            Tambahkan mata kuliah registrasi Non-SIPAS Anda (Tuton, Tuton + Praktikum, Tuweb, atau TMK) lalu buat jadwal sesi otomatis.
          </p>
          <button
            type="button"
            onClick={onAddCourse}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Tambah Mata Kuliah
          </button>
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="rounded-2xl bg-[#10131B]/85 border border-white/[0.08] px-6 py-10 text-center">
          <p className="text-sm text-zinc-300">Tidak ada mata kuliah yang cocok dengan filter.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSchemeFilter('ALL');
            }}
            className="mt-3 text-xs font-semibold text-sky-400 hover:text-sky-300"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="space-y-3.5" data-testid="courses-list">
          {filteredCourses.map((course) => {
            const summary = summaryMap.get(course.id);
            const isGenerating = generatingId === course.id;
            const weights = getSchemeWeights(course.skema);
            const progressPct = summary?.progres_persen ?? 0;

            return (
              <article
                key={course.id}
                className="rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] p-5 sm:p-6 hover:border-white/[0.16] transition-all"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
                      <span className="font-mono font-bold text-sky-400">{course.kode_mk}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{course.sks} SKS</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-zinc-200 font-medium">{course.skema}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Sesi 1: {course.tanggal_mulai_sesi1}
                      </span>
                    </div>

                    <h2 className="mt-1.5 text-lg font-semibold text-zinc-50">
                      {course.nama_mk}
                    </h2>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                      <span>Tutor: {course.nama_tutor || 'Belum diisi'}</span>
                      <span className="hidden sm:inline text-zinc-600" aria-hidden="true">·</span>
                      <span className="text-zinc-500 hidden sm:inline">{weights.breakdown}</span>
                    </div>

                    {summary && summary.total_deadline > 0 && (
                      <div className="mt-3 max-w-md">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-zinc-500">Progres Tugas Wajib</span>
                          <span className="font-mono tabular-nums text-zinc-300">
                            {summary.total_selesai}/{summary.total_deadline} ({progressPct.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-800/90 overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(100, progressPct)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {(course.link_elearning || course.link_drive) && (
                      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                        {course.link_elearning && (
                          <a
                            href={course.link_elearning}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sky-400 hover:text-sky-300 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            E-Learning UT
                          </a>
                        )}
                        {course.link_drive && (
                          <a
                            href={course.link_drive}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-zinc-100 transition-colors"
                          >
                            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                            Folder Drive
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Metrics + Action Buttons */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 lg:gap-6 shrink-0 pt-4 lg:pt-0 border-t lg:border-t-0 border-white/[0.08]">
                    {summary && (
                      <div className="flex items-center gap-5 text-xs">
                        <div>
                          <span className="block text-zinc-500">Tutorial</span>
                          <span className="font-mono font-semibold tabular-nums text-zinc-200">
                            {summary.nilai_tutorial.toFixed(1)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-zinc-500">Prediksi NA</span>
                          <span className="font-mono font-semibold tabular-nums text-zinc-50">
                            {summary.prediksi_na.toFixed(1)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-zinc-500">Grade</span>
                          <span
                            className={`font-mono text-lg font-extrabold ${getGradeTextClass(
                              summary.grade_prediksi,
                            )}`}
                          >
                            {summary.grade_prediksi}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleGenerate(course)}
                        disabled={isGenerating}
                        aria-label={`Generate jadwal sesi untuk ${course.kode_mk}`}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
                          course.is_generated
                            ? 'bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 border border-white/[0.09]'
                            : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35'
                        }`}
                      >
                        <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        {isGenerating
                          ? 'Membuat...'
                          : course.is_generated
                            ? 'Sinkronkan Sesi'
                            : 'Generate Jadwal Sesi'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenCourseDetail(course.id)}
                        aria-label={`Buka detail ${course.kode_mk}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        Detail
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditCourse(course)}
                        aria-label={`Edit ${course.kode_mk}`}
                        className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.09] text-zinc-300 hover:text-zinc-100 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onRequestDeleteCourse(course)}
                        aria-label={`Hapus ${course.kode_mk}`}
                        className="p-2 rounded-lg bg-zinc-900 hover:bg-rose-500/15 border border-white/[0.09] text-zinc-400 hover:text-rose-400 hover:border-rose-500/30 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
