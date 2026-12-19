import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  FolderOpen,
  Link2,
  MessageSquareText,
  Pencil,
  Save,
  Target,
} from 'lucide-react';
import type {
  ActivityUpdateInput,
  Course,
  CourseActivity,
  CourseGradeSummary,
  TaskStatus,
} from '../types/database';
import {
  calculateCourseGradeSummary,
  calculateRequiredUasForTarget,
  fromWibDateTimeInputValue,
  getSchemeWeights,
  TASK_STATUSES,
  toLocalDateTimeInputValue,
  validateScoreInput,
} from '../utils/utRules';
import { downloadIcsFile, generateIcsContent } from '../utils/calendarExport';
import {
  getCategoryColorClass,
  getGradeTextClass,
  getStatusTextClass,
  SyncStatusLabel,
} from './ui/SemanticIndicators';

interface CourseDetailViewProps {
  course: Course;
  activities: CourseActivity[];
  gradeSummary?: CourseGradeSummary | null;
  onBack: () => void;
  onEditCourse: (course: Course) => void;
  onUpdateSimulasiUas: (courseId: string, simulasiUas: number) => Promise<void>;
  onGenerateSchedule: (course: Course) => Promise<void>;
  onUpdateActivity: (activityId: string, patch: ActivityUpdateInput) => Promise<void>;
  onExportCourseIcs: (course: Course, eligibleActivities: CourseActivity[]) => Promise<void>;
}

interface ActivityRowProps {
  activity: CourseActivity;
  onSave: (activityId: string, patch: ActivityUpdateInput) => Promise<void>;
}

function ActivityInlineRow({ activity, onSave }: ActivityRowProps) {
  const [skorText, setSkorText] = useState(activity.skor === null ? '' : String(activity.skor));
  const [skorError, setSkorError] = useState<string | null>(null);
  const [deadlineVal, setDeadlineVal] = useState(toLocalDateTimeInputValue(activity.deadline));
  const [expanded, setExpanded] = useState(false);
  const [linkJawaban, setLinkJawaban] = useState(activity.link_jawaban ?? '');
  const [catatanTutor, setCatatanTutor] = useState(activity.catatan_tutor ?? '');
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    setSkorText(activity.skor === null ? '' : String(activity.skor));
    setDeadlineVal(toLocalDateTimeInputValue(activity.deadline));
    setLinkJawaban(activity.link_jawaban ?? '');
    setCatatanTutor(activity.catatan_tutor ?? '');
  }, [activity]);

  const handleStatusChange = async (nextStatus: TaskStatus) => {
    const patch: ActivityUpdateInput = { status: nextStatus };
    if (nextStatus === 'Selesai' && activity.kategori === 'Kehadiran' && activity.skor === null) {
      patch.skor = 100;
    }
    await onSave(activity.id, patch);
  };

  const handleScoreBlur = async () => {
    const result = validateScoreInput(skorText);
    if (!result.valid) {
      setSkorError(result.error ?? 'Skor tidak valid');
      return;
    }
    setSkorError(null);
    if (result.value !== activity.skor) {
      await onSave(activity.id, { skor: result.value });
    }
  };

  const handleDeadlineChange = async (rawValue: string) => {
    setDeadlineVal(rawValue);
    const iso = fromWibDateTimeInputValue(rawValue);
    if (iso !== activity.deadline) {
      await onSave(activity.id, { deadline: iso });
    }
  };

  const handleSaveNotes = async () => {
    const trimmedLink = linkJawaban.trim();
    if (trimmedLink && !/^https?:\/\//i.test(trimmedLink)) {
      return;
    }
    setSavingNotes(true);
    try {
      await onSave(activity.id, {
        link_jawaban: trimmedLink || null,
        catatan_tutor: catatanTutor.trim() || null,
      });
    } finally {
      setSavingNotes(false);
    }
  };

  const hasExtraData = Boolean(activity.link_jawaban || activity.catatan_tutor);

  return (
    <div className="border-b border-white/[0.06] last:border-b-0">
      <div className="px-4 py-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center hover:bg-white/[0.025] transition-colors">
        {/* Topik & Kategori */}
        <div className="lg:col-span-4 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`font-semibold ${getCategoryColorClass(activity.kategori)}`}>
              {activity.kategori}
            </span>
            {activity.is_calendar_eligible && (
              <>
                <span className="text-zinc-600" aria-hidden="true">·</span>
                <SyncStatusLabel status={activity.calendar_sync_status} />
              </>
            )}
          </div>
          <p className="text-sm font-medium text-zinc-100 mt-0.5 truncate" title={activity.topik_modul}>
            {activity.topik_modul}
          </p>
          {activity.deskripsi_checklist && (
            <p className="text-xs text-zinc-500 mt-0.5 line-clamp-1">
              {activity.deskripsi_checklist}
            </p>
          )}
        </div>

        {/* Status */}
        <div className="lg:col-span-2">
          <label className="sr-only" htmlFor={`status-${activity.id}`}>
            Status {activity.topik_modul}
          </label>
          <select
            id={`status-${activity.id}`}
            value={activity.status}
            onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
            className={`w-full rounded-lg bg-zinc-950/90 border border-white/[0.1] px-2.5 py-2 text-xs font-semibold focus:outline-none focus:border-sky-500 transition-colors ${getStatusTextClass(
              activity.status,
            )}`}
          >
            {TASK_STATUSES.map((st) => (
              <option key={st} value={st} className="text-zinc-100 bg-zinc-950">
                {st}
              </option>
            ))}
          </select>
        </div>

        {/* Deadline */}
        <div className="lg:col-span-3">
          <label className="sr-only" htmlFor={`deadline-${activity.id}`}>
            Deadline {activity.topik_modul}
          </label>
          <input
            id={`deadline-${activity.id}`}
            type="datetime-local"
            value={deadlineVal}
            onChange={(e) => handleDeadlineChange(e.target.value)}
            className="w-full rounded-lg bg-zinc-950/90 border border-white/[0.1] px-2.5 py-2 text-xs font-mono tabular-nums text-zinc-200 focus:outline-none focus:border-sky-500 transition-colors"
          />
        </div>

        {/* Skor */}
        <div className="lg:col-span-2">
          <label className="sr-only" htmlFor={`skor-${activity.id}`}>
            Skor {activity.topik_modul}
          </label>
          <input
            id={`skor-${activity.id}`}
            type="number"
            min={0}
            max={100}
            step="0.5"
            value={skorText}
            onChange={(e) => {
              setSkorText(e.target.value);
              const check = validateScoreInput(e.target.value);
              setSkorError(check.valid ? null : (check.error ?? null));
            }}
            onBlur={handleScoreBlur}
            placeholder="0–100"
            className={`w-full rounded-lg bg-zinc-950/90 border px-2.5 py-2 text-xs font-mono tabular-nums text-zinc-100 placeholder:text-zinc-600 focus:outline-none transition-colors ${
              skorError
                ? 'border-rose-500 focus:border-rose-400'
                : 'border-white/[0.1] focus:border-sky-500'
            }`}
          />
          {skorError && (
            <p role="alert" className="text-[11px] text-rose-400 mt-1">
              {skorError}
            </p>
          )}
        </div>

        {/* Detail / Link / Notes toggle */}
        <div className="lg:col-span-1 flex justify-end">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            aria-label={`Link jawaban dan catatan tutor untuk ${activity.topik_modul}`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              expanded || hasExtraData
                ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                : 'bg-zinc-950/90 border-white/[0.1] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="lg:hidden">Catatan &amp; Link</span>
          </button>
        </div>
      </div>

      {/* Expandable Answer Link & Tutor Notes */}
      {expanded && (
        <div className="px-4 pb-4 pt-3 bg-zinc-950/70 border-t border-white/[0.06]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor={`link-${activity.id}`}
                className="block text-xs font-medium text-zinc-400 mb-1.5"
              >
                Link Jawaban (Google Docs / Drive / E-Learning)
              </label>
              <div className="flex gap-2">
                <input
                  id={`link-${activity.id}`}
                  type="url"
                  value={linkJawaban}
                  onChange={(e) => setLinkJawaban(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="flex-1 rounded-lg bg-zinc-900 border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
                />
                {linkJawaban.trim().startsWith('http') && (
                  <a
                    href={linkJawaban.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Buka tautan jawaban"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-sky-300 whitespace-nowrap"
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Buka
                  </a>
                )}
              </div>
              {linkJawaban.trim() && !/^https?:\/\//i.test(linkJawaban.trim()) && (
                <p role="alert" className="text-[11px] text-rose-400 mt-1">
                  Tautan harus diawali http:// atau https://
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor={`catatan-${activity.id}`}
                className="block text-xs font-medium text-zinc-400 mb-1.5"
              >
                Catatan Evaluasi Tutor
              </label>
              <input
                id={`catatan-${activity.id}`}
                type="text"
                value={catatanTutor}
                onChange={(e) => setCatatanTutor(e.target.value)}
                placeholder="Ringkasan umpan balik dari tutor UT..."
                className="w-full rounded-lg bg-zinc-900 border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleSaveNotes}
              disabled={savingNotes}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              {savingNotes ? 'Menyimpan...' : 'Simpan Catatan & Link'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const UAS_PRESETS = [
  { label: 'Uji < 30', value: 25 },
  { label: 'Target C', value: 55 },
  { label: 'Target B', value: 70 },
  { label: 'Target A', value: 85 },
];

export function CourseDetailView({
  course,
  activities,
  gradeSummary,
  onBack,
  onEditCourse,
  onUpdateSimulasiUas,
  onGenerateSchedule,
  onUpdateActivity,
  onExportCourseIcs,
}: CourseDetailViewProps) {
  const [simulasiUas, setSimulasiUas] = useState<number>(course.simulasi_uas);
  const [savingUas, setSavingUas] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [collapsedSessions, setCollapsedSessions] = useState<Record<number, boolean>>({});
  const [activityFilter, setActivityFilter] = useState<'all' | 'deadline' | 'pending'>('all');

  useEffect(() => {
    setSimulasiUas(course.simulasi_uas);
  }, [course.id, course.simulasi_uas]);

  const liveCourse = useMemo(
    () => ({ ...course, simulasi_uas: simulasiUas }),
    [course, simulasiUas],
  );

  const summary = useMemo(() => {
    if (gradeSummary && simulasiUas === course.simulasi_uas) {
      return gradeSummary;
    }
    return calculateCourseGradeSummary(liveCourse, activities);
  }, [gradeSummary, simulasiUas, course.simulasi_uas, liveCourse, activities]);

  const targetA = useMemo(
    () => calculateRequiredUasForTarget(course.skema, summary.nilai_tutorial, 80),
    [course.skema, summary.nilai_tutorial],
  );

  const targetB = useMemo(
    () => calculateRequiredUasForTarget(course.skema, summary.nilai_tutorial, 65),
    [course.skema, summary.nilai_tutorial],
  );

  const weights = getSchemeWeights(course.skema);

  const filteredActivities = useMemo(() => {
    if (activityFilter === 'deadline') {
      return activities.filter((a) => a.is_calendar_eligible);
    }
    if (activityFilter === 'pending') {
      return activities.filter((a) => a.status !== 'Selesai');
    }
    return activities;
  }, [activities, activityFilter]);

  const groupedSessions = useMemo(() => {
    const groups = new Map<number, { sesi: number; label: string; items: CourseActivity[] }>();
    const sorted = [...filteredActivities].sort((a, b) => {
      if (a.sesi_ke !== b.sesi_ke) return a.sesi_ke - b.sesi_ke;
      return a.activity_code.localeCompare(b.activity_code);
    });
    for (const act of sorted) {
      const existing = groups.get(act.sesi_ke);
      if (existing) {
        existing.items.push(act);
      } else {
        groups.set(act.sesi_ke, {
          sesi: act.sesi_ke,
          label: act.tahap_label,
          items: [act],
        });
      }
    }
    return Array.from(groups.values()).sort((a, b) => a.sesi - b.sesi);
  }, [filteredActivities]);

  const allCollapsed =
    groupedSessions.length > 0 && groupedSessions.every((g) => collapsedSessions[g.sesi]);

  const toggleCollapseAll = () => {
    const nextState: Record<number, boolean> = {};
    for (const g of groupedSessions) {
      nextState[g.sesi] = !allCollapsed;
    }
    setCollapsedSessions(nextState);
  };

  const persistUas = async (val: number) => {
    const clamped = Math.min(100, Math.max(0, Math.round(val)));
    setSimulasiUas(clamped);
    if (clamped === course.simulasi_uas) return;
    setSavingUas(true);
    try {
      await onUpdateSimulasiUas(course.id, clamped);
    } finally {
      setSavingUas(false);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await onGenerateSchedule(course);
    } finally {
      setGenerating(false);
    }
  };

  const handleExportCourse = async () => {
    const eligible = activities.filter((a) => a.is_calendar_eligible && a.deadline);
    if (eligible.length === 0) return;
    const ics = generateIcsContent(eligible.map((activity) => ({ activity, course })));
    downloadIcsFile(ics, `${course.kode_mk.toLowerCase()}-ut-deadlines.ics`);
    await onExportCourseIcs(course, eligible);
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Links */}
      <section className="rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Kembali ke Daftar Mata Kuliah
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCourse}
              disabled={activities.filter((a) => a.is_calendar_eligible).length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 transition-colors whitespace-nowrap disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export .ICS MK
            </button>
            <button
              type="button"
              onClick={() => onEditCourse(course)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 transition-colors whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Edit Info MK
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span className="font-mono font-bold text-sky-400">{course.kode_mk}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{course.sks} SKS</span>
              <span aria-hidden="true">·</span>
              <span className="text-zinc-200 font-medium">{course.skema}</span>
              <span aria-hidden="true">·</span>
              <span>Tutor: {course.nama_tutor || 'Belum diisi'}</span>
            </div>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-zinc-50 [text-wrap:balance]">
              {course.nama_mk}
            </h1>
            <p className="mt-1.5 text-xs text-zinc-400">{weights.breakdown}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {course.link_elearning && (
              <a
                href={course.link_elearning}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-xs font-semibold text-sky-300 transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Buka E-Learning UT
              </a>
            )}
            {course.link_drive && (
              <a
                href={course.link_drive}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 border border-white/[0.09] text-xs font-semibold text-zinc-200 transition-colors whitespace-nowrap"
              >
                <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Folder Google Drive
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Interactive Grade Simulator */}
      <section
        aria-labelledby="grade-simulator-heading"
        className="rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 id="grade-simulator-heading" className="text-base font-semibold text-zinc-50">
              Simulator Prediksi Nilai Akhir Resmi UT
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Geser target nilai UAS atau pilih preset untuk melihat proyeksi Nilai Akhir dan huruf mutu secara real-time.
            </p>
          </div>
          {savingUas && <span className="text-xs text-sky-400">Menyimpan target UAS...</span>}
        </div>

        {/* Critical UAS < 30 Alert */}
        {!summary.is_uas_eligible && (
          <div
            role="alert"
            data-testid="uas-ineligible-warning"
            className="mb-5 flex items-start gap-3 rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3.5 text-rose-200"
          >
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs sm:text-sm leading-relaxed">
              <p className="font-semibold text-rose-300">
                Peringatan Kritis Aturan UAS Universitas Terbuka (Nilai UAS &lt; 30)
              </p>
              <p className="mt-0.5 text-rose-200/90">
                Karena Simulasi UAS ({summary.simulasi_uas}) berada di bawah 30, kontribusi nilai tutorial ({summary.nilai_tutorial.toFixed(2)}) otomatis menjadi <strong>0</strong>. Nilai Akhir langsung mengikuti nilai UAS ({summary.prediksi_na.toFixed(2)}).
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Slider + Numeric Input + Presets */}
          <div className="lg:col-span-6 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="simulasi-uas-input"
                className="text-sm font-semibold text-zinc-100"
              >
                Simulasi Skor UAS (0–100)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="simulasi-uas-input"
                  type="number"
                  min={0}
                  max={100}
                  value={simulasiUas}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    if (!Number.isNaN(num)) {
                      setSimulasiUas(Math.min(100, Math.max(0, num)));
                    }
                  }}
                  onBlur={() => persistUas(simulasiUas)}
                  className="w-20 rounded-lg bg-zinc-950 border border-white/15 px-3 py-1.5 text-right font-mono text-base font-bold tabular-nums text-zinc-50 focus:outline-none focus:border-sky-500"
                />
                <button
                  type="button"
                  onClick={() => persistUas(simulasiUas)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-100 transition-colors whitespace-nowrap"
                >
                  Simpan
                </button>
              </div>
            </div>

            <input
              type="range"
              aria-label="Slider Simulasi Skor UAS"
              min={0}
              max={100}
              step={1}
              value={simulasiUas}
              onChange={(e) => setSimulasiUas(Number(e.target.value))}
              onMouseUp={(e) => persistUas(Number((e.target as HTMLInputElement).value))}
              onTouchEnd={(e) => persistUas(Number((e.target as HTMLInputElement).value))}
              onKeyUp={(e) => persistUas(Number((e.target as HTMLInputElement).value))}
              className="ut-slider w-full"
            />

            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 tabular-nums">
              <span>0</span>
              <span className="text-rose-400 font-semibold">Batas Minimum UAS: 30</span>
              <span>65</span>
              <span>100</span>
            </div>

            {/* Quick Simulation Presets */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-zinc-500 mr-1">Preset:</span>
              {UAS_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => persistUas(preset.value)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap ${
                    simulasiUas === preset.value
                      ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                      : 'bg-zinc-950/80 border-white/[0.08] text-zinc-400 hover:text-zinc-100 hover:border-white/20'
                  }`}
                >
                  {preset.label} ({preset.value})
                </button>
              ))}
            </div>
          </div>

          {/* Calculated Outputs */}
          <div className="lg:col-span-6 grid grid-cols-3 divide-x divide-white/[0.08] rounded-xl bg-zinc-950/70 border border-white/[0.08] overflow-hidden">
            <div className="p-4">
              <p className="text-xs text-zinc-400">Nilai Tutorial</p>
              <p
                data-testid="sim-nilai-tutorial"
                className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-zinc-100"
              >
                {summary.nilai_tutorial.toFixed(2)}
              </p>
              <p className="mt-1 text-[11px] text-zinc-500 font-mono tabular-nums">
                Bobot {summary.is_uas_eligible ? `${Math.round(weights.tutorialWeight * 100)}%` : '0%'}
              </p>
            </div>

            <div className="p-4">
              <p className="text-xs text-zinc-400">Prediksi NA</p>
              <p
                data-testid="sim-prediksi-na"
                className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-sky-400"
              >
                {summary.prediksi_na.toFixed(2)}
              </p>
              <p className="mt-1 text-[11px] text-zinc-500 font-mono tabular-nums">
                UAS {summary.is_uas_eligible ? `${Math.round(weights.uasWeight * 100)}%` : '100%'}
              </p>
            </div>

            <div className="p-4">
              <p className="text-xs text-zinc-400">Grade Mutu</p>
              <p
                data-testid="sim-grade-prediksi"
                className={`mt-1.5 text-2xl sm:text-3xl font-extrabold font-mono leading-none ${getGradeTextClass(
                  summary.grade_prediksi,
                )}`}
              >
                {summary.grade_prediksi}
              </p>
              <p className="mt-1.5 text-[11px] text-zinc-500">
                {summary.is_uas_eligible ? 'Eligibel UT' : 'Tidak Eligibel'}
              </p>
            </div>
          </div>
        </div>

        {/* Component Score Breakdown & Required UAS Target Insight */}
        <div className="mt-5 pt-4 border-t border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs text-zinc-400">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            {course.skema !== 'TMK' && (
              <span>
                Kehadiran:{' '}
                <strong className="font-mono tabular-nums text-zinc-200">
                  {summary.avg_kehadiran.toFixed(1)}
                </strong>
              </span>
            )}
            {(course.skema === 'Tuton' || course.skema === 'Tuton + Praktikum') && (
              <span>
                Diskusi:{' '}
                <strong className="font-mono tabular-nums text-sky-300">
                  {summary.avg_diskusi.toFixed(1)}
                </strong>
              </span>
            )}
            {course.skema !== 'TMK' && (
              <span>
                {course.skema === 'Tuton + Praktikum' ? 'Tugas & Praktikum:' : 'Tugas Wajib:'}{' '}
                <strong className="font-mono tabular-nums text-rose-300">
                  {summary.avg_tugas_praktik.toFixed(1)}
                </strong>
              </span>
            )}
            {course.skema === 'TMK' && (
              <span>
                Rata-rata TMK 1–3:{' '}
                <strong className="font-mono tabular-nums text-amber-300">
                  {summary.avg_tmk.toFixed(1)}
                </strong>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              Target A:{' '}
              <strong className="font-mono tabular-nums text-emerald-400">
                {targetA.achievable ? `UAS ≥ ${targetA.requiredUas}` : 'Tingkatkan Tutorial'}
              </strong>
            </span>
            <span>
              Target B:{' '}
              <strong className="font-mono tabular-nums text-sky-300">
                {targetB.achievable ? `UAS ≥ ${targetB.requiredUas}` : 'Tingkatkan Tutorial'}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Session Activity Table */}
      <section aria-labelledby="session-table-heading" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 id="session-table-heading" className="text-base font-semibold text-zinc-50">
              Aktivitas Sesi &amp; Input Skor ({activities.length} Item)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Perubahan status, deadline (WIB), dan skor tersimpan otomatis serta memperbarui prediksi nilai.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter tampilan aktivitas sesi"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#10131B]/85 border border-white/[0.08]"
            >
              <button
                type="button"
                onClick={() => setActivityFilter('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  activityFilter === 'all'
                    ? 'bg-zinc-800 text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setActivityFilter('deadline')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  activityFilter === 'deadline'
                    ? 'bg-zinc-800 text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Deadline Wajib
              </button>
              <button
                type="button"
                onClick={() => setActivityFilter('pending')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  activityFilter === 'pending'
                    ? 'bg-zinc-800 text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Belum Selesai
              </button>
            </div>

            {groupedSessions.length > 0 && (
              <button
                type="button"
                onClick={toggleCollapseAll}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-medium text-zinc-300 transition-colors whitespace-nowrap"
              >
                {allCollapsed ? 'Buka Semua Sesi' : 'Tutup Semua'}
              </button>
            )}

            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-100 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
              {generating ? 'Membuat...' : 'Lengkapi Sesi'}
            </button>
          </div>
        </div>

        {activities.length === 0 ? (
          <div className="rounded-2xl bg-[#10131B]/70 border border-dashed border-white/15 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-zinc-100">
              Jadwal sesi belum dibuat untuk mata kuliah ini
            </p>
            <p className="text-xs text-zinc-400 mt-1 max-w-md mx-auto">
              Klik tombol di bawah untuk membuat seluruh aktivitas resmi skema {course.skema} secara atomik tanpa duplikasi.
            </p>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 text-sm font-semibold transition-colors"
            >
              <CalendarPlus className="w-4 h-4" aria-hidden="true" />
              {generating ? 'Membuat Jadwal...' : 'Generate Jadwal Sesi Sekarang'}
            </button>
          </div>
        ) : groupedSessions.length === 0 ? (
          <div className="rounded-2xl bg-[#10131B]/85 border border-white/[0.08] px-6 py-10 text-center">
            <p className="text-sm text-zinc-300">
              Seluruh aktivitas pada filter ini sudah tuntas.
            </p>
            <button
              type="button"
              onClick={() => setActivityFilter('all')}
              className="mt-2.5 text-xs font-semibold text-sky-400 hover:text-sky-300"
            >
              Tampilkan Semua Aktivitas
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {groupedSessions.map((group) => {
              const doneCount = group.items.filter((i) => i.status === 'Selesai').length;
              const isCollapsed = Boolean(collapsedSessions[group.sesi]);

              return (
                <div
                  key={group.sesi}
                  className="rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedSessions((prev) => ({
                        ...prev,
                        [group.sesi]: !prev[group.sesi],
                      }))
                    }
                    aria-expanded={!isCollapsed}
                    className="w-full px-4 py-3.5 bg-zinc-900/75 border-b border-white/[0.08] flex items-center justify-between gap-3 text-left hover:bg-zinc-800/60 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                      )}
                      <span className="text-sm font-semibold text-zinc-50">{group.label}</span>
                      <span className="text-xs text-zinc-500">
                        {group.items.length} aktivitas
                      </span>
                    </div>
                    <span
                      className={`font-mono text-xs tabular-nums font-medium ${
                        doneCount === group.items.length ? 'text-emerald-400' : 'text-zinc-400'
                      }`}
                    >
                      {doneCount}/{group.items.length} Selesai
                    </span>
                  </button>

                  {!isCollapsed && (
                    <div>
                      <div className="hidden lg:grid lg:grid-cols-12 gap-3 px-4 py-2.5 bg-zinc-950/60 border-b border-white/[0.06] text-[11px] font-medium text-zinc-500">
                        <div className="col-span-4">Aktivitas &amp; Kategori</div>
                        <div className="col-span-2">Status</div>
                        <div className="col-span-3">Tenggat (WIB)</div>
                        <div className="col-span-2">Skor (0–100)</div>
                        <div className="col-span-1 text-right">Catatan</div>
                      </div>
                      {group.items.map((act) => (
                        <ActivityInlineRow
                          key={act.id}
                          activity={act}
                          onSave={onUpdateActivity}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
