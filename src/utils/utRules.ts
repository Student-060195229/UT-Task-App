import type {
  ActivityCategory,
  Course,
  CourseActivity,
  CourseGradeSummary,
  CourseInput,
  TaskStatus,
  UserProfile,
  UserProfileInput,
  UtScheme,
} from '../types/database';

export const UT_SCHEMES: UtScheme[] = [
  'Tuton',
  'Tuton + Praktikum',
  'Tuweb',
  'TMK',
];

export const TASK_STATUSES: TaskStatus[] = ['Belum', 'Draft', 'Selesai'];

export const TRACKER_CATEGORIES: ActivityCategory[] = [
  'Diskusi',
  'Tugas Wajib',
  'Praktikum',
  'TMK',
  'UAS',
];

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Konversi nilai akhir resmi Universitas Terbuka.
 * >= 80 (A), >= 75 (A-), >= 70 (B+), >= 65 (B), >= 60 (B-),
 * >= 55 (C+), >= 50 (C), >= 40 (D), < 40 (E)
 */
export function convertScoreToGrade(score: number): string {
  if (score >= 80) return 'A';
  if (score >= 75) return 'A-';
  if (score >= 70) return 'B+';
  if (score >= 65) return 'B';
  if (score >= 60) return 'B-';
  if (score >= 55) return 'C+';
  if (score >= 50) return 'C';
  if (score >= 40) return 'D';
  return 'E';
}

export function convertGradeToPoint(grade: string): number {
  switch (grade) {
    case 'A':
      return 4.0;
    case 'A-':
      return 3.75;
    case 'B+':
      return 3.5;
    case 'B':
      return 3.0;
    case 'B-':
      return 2.75;
    case 'C+':
      return 2.5;
    case 'C':
      return 2.0;
    case 'D':
      return 1.0;
    default:
      return 0.0;
  }
}

export function calculateEstimatedIps(summaries: CourseGradeSummary[]): number {
  const totalSks = summaries.reduce((acc, s) => acc + (s.sks || 0), 0);
  if (totalSks === 0) return 0;
  const weightedSum = summaries.reduce(
    (acc, s) => acc + convertGradeToPoint(s.grade_prediksi) * (s.sks || 0),
    0,
  );
  return round2(weightedSum / totalSks);
}

/**
 * Menghitung skor UAS minimum yang dibutuhkan untuk mencapai target Nilai Akhir (misal 80 untuk A).
 * Memperhitungkan aturan kritis UT bahwa UAS minimal 30 agar nilai tutorial berkontribusi.
 */
export function calculateRequiredUasForTarget(
  skema: UtScheme,
  nilaiTutorial: number,
  targetNa: number,
): { requiredUas: number; achievable: boolean } {
  const { tutorialWeight, uasWeight } = getSchemeWeights(skema);
  const rawNeeded = (targetNa - nilaiTutorial * tutorialWeight) / uasWeight;
  const clampedMin = Math.max(30, Math.ceil(rawNeeded));
  if (clampedMin > 100) {
    return { requiredUas: 100, achievable: false };
  }
  return { requiredUas: clampedMin, achievable: true };
}

export function getSchemeWeights(skema: UtScheme): {
  tutorialWeight: number;
  uasWeight: number;
  breakdown: string;
} {
  switch (skema) {
    case 'Tuton':
      return {
        tutorialWeight: 0.3,
        uasWeight: 0.7,
        breakdown: 'Kehadiran 20% + Diskusi 30% + Tugas Wajib 50% (Kontribusi 30% NA)',
      };
    case 'Tuton + Praktikum':
      return {
        tutorialWeight: 0.3,
        uasWeight: 0.7,
        breakdown: 'Kehadiran 20% + Diskusi 30% + Tugas & Praktikum 50% (Kontribusi 30% NA)',
      };
    case 'Tuweb':
      return {
        tutorialWeight: 0.5,
        uasWeight: 0.5,
        breakdown: 'Kehadiran 30% + Tugas Wajib 70% (Kontribusi 50% NA)',
      };
    case 'TMK':
      return {
        tutorialWeight: 0.2,
        uasWeight: 0.8,
        breakdown: 'Rata-rata TMK 1–3 100% (Kontribusi 20% NA)',
      };
  }
}

function averageScores(activities: CourseActivity[], categories: ActivityCategory[]): number {
  const scored = activities.filter(
    (act) => categories.includes(act.kategori) && act.skor !== null && !Number.isNaN(act.skor),
  );
  if (scored.length === 0) return 0;
  const total = scored.reduce((sum, act) => sum + (act.skor ?? 0), 0);
  return round2(total / scored.length);
}

/**
 * Menghitung ringkasan nilai dan progres mata kuliah sesuai view v_course_grade_summary.
 * Aturan Kritis UAS UT: Jika simulasi_uas < 30, kontribusi nilai tutorial menjadi 0 (NA = simulasi_uas).
 */
export function calculateCourseGradeSummary(
  course: Course,
  activities: CourseActivity[],
): CourseGradeSummary {
  const courseActivities = activities.filter((a) => a.course_id === course.id);
  const eligibleActivities = courseActivities.filter((a) => a.is_calendar_eligible);
  const total_deadline = eligibleActivities.length;
  const total_selesai = eligibleActivities.filter((a) => a.status === 'Selesai').length;
  const progres_persen =
    total_deadline > 0 ? round2((total_selesai / total_deadline) * 100) : 0;

  const avg_kehadiran = averageScores(courseActivities, ['Kehadiran']);
  const avg_diskusi = averageScores(courseActivities, ['Diskusi']);
  const avg_tugas_praktik =
    course.skema === 'Tuton + Praktikum'
      ? averageScores(courseActivities, ['Tugas Wajib', 'Praktikum'])
      : averageScores(courseActivities, ['Tugas Wajib']);
  const avg_tmk = averageScores(courseActivities, ['TMK']);

  let nilai_tutorial = 0;
  switch (course.skema) {
    case 'Tuton':
    case 'Tuton + Praktikum':
      nilai_tutorial = round2(
        avg_kehadiran * 0.2 + avg_diskusi * 0.3 + avg_tugas_praktik * 0.5,
      );
      break;
    case 'Tuweb':
      nilai_tutorial = round2(avg_kehadiran * 0.3 + avg_tugas_praktik * 0.7);
      break;
    case 'TMK':
      nilai_tutorial = round2(avg_tmk);
      break;
  }

  const simulasi_uas = round2(Math.min(100, Math.max(0, Number(course.simulasi_uas) || 0)));
  const is_uas_eligible = simulasi_uas >= 30;
  const { tutorialWeight, uasWeight } = getSchemeWeights(course.skema);

  const prediksi_na = is_uas_eligible
    ? round2(nilai_tutorial * tutorialWeight + simulasi_uas * uasWeight)
    : simulasi_uas;

  const grade_prediksi = convertScoreToGrade(prediksi_na);

  return {
    course_id: course.id,
    user_id: course.user_id,
    semester_id: course.semester_id,
    kode_mk: course.kode_mk,
    nama_mk: course.nama_mk,
    sks: course.sks,
    skema: course.skema,
    total_deadline,
    total_selesai,
    progres_persen,
    avg_kehadiran,
    avg_diskusi,
    avg_tugas_praktik,
    avg_tmk,
    nilai_tutorial,
    simulasi_uas,
    is_uas_eligible,
    prediksi_na,
    grade_prediksi,
  };
}

/**
 * Membuat ISO timestamp dalam zona waktu WIB (+07:00) dari tanggal YYYY-MM-DD + offset hari.
 */
export function buildWibDeadlineIso(
  baseDateYmd: string,
  addDays: number,
  hour: number,
  minute: number,
): string {
  const [y, m, d] = baseDateYmd.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + addDays));
  const year = utcDate.getUTCFullYear();
  const month = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(utcDate.getUTCDate()).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return `${year}-${month}-${day}T${hh}:${mm}:00+07:00`;
}

export type GeneratedActivityDraft = Omit<
  CourseActivity,
  'id' | 'created_at' | 'updated_at'
>;

/**
 * Generator aktivitas sesi resmi UT (identik dengan RPC generate_course_activities).
 * Anti-duplikasi berdasarkan activity_code.
 */
export function generateActivitiesForCourse(
  course: Course,
  existingActivityCodes: Set<string>,
): GeneratedActivityDraft[] {
  const drafts: GeneratedActivityDraft[] = [];
  const prefix = course.kode_mk.trim().toUpperCase().replace(/\s+/g, '');

  const pushIfUnique = (
    item: Omit<
      GeneratedActivityDraft,
      | 'user_id'
      | 'course_id'
      | 'status'
      | 'skor'
      | 'link_jawaban'
      | 'catatan_tutor'
      | 'calendar_event_id'
      | 'calendar_sync_status'
      | 'last_synced_at'
    >,
  ) => {
    if (existingActivityCodes.has(item.activity_code)) return;
    existingActivityCodes.add(item.activity_code);
    drafts.push({
      ...item,
      user_id: course.user_id,
      course_id: course.id,
      status: 'Belum',
      skor: null,
      link_jawaban: null,
      catatan_tutor: null,
      calendar_event_id: null,
      calendar_sync_status: 'not_synced',
      last_synced_at: null,
    });
  };

  if (course.skema === 'Tuton' || course.skema === 'Tuton + Praktikum') {
    let tugasCounter = 0;
    let praktikumCounter = 0;

    for (let sesi = 1; sesi <= 8; sesi++) {
      const sesiEndIso = buildWibDeadlineIso(course.tanggal_mulai_sesi1, sesi * 7 - 1, 23, 59);
      const label = `Sesi ${sesi}`;

      pushIfUnique({
        activity_code: `${prefix}_S${sesi}_KEHADIRAN`,
        sesi_ke: sesi,
        tahap_label: label,
        topik_modul: `Konfirmasi Kehadiran Sesi ${sesi}`,
        kategori: 'Kehadiran',
        deskripsi_checklist: `Klik tombol Hadir pada e-learning UT untuk Sesi ${sesi}.`,
        deadline: sesiEndIso,
        is_calendar_eligible: false,
      });

      pushIfUnique({
        activity_code: `${prefix}_S${sesi}_INISIASI`,
        sesi_ke: sesi,
        tahap_label: label,
        topik_modul: `Materi Inisiasi & Modul Sesi ${sesi}`,
        kategori: 'Inisiasi/Modul',
        deskripsi_checklist: `Pelajari BMP dan materi inisiasi Sesi ${sesi} sebelum menjawab diskusi.`,
        deadline: sesiEndIso,
        is_calendar_eligible: false,
      });

      pushIfUnique({
        activity_code: `${prefix}_S${sesi}_DISKUSI`,
        sesi_ke: sesi,
        tahap_label: label,
        topik_modul: `Forum Diskusi ${sesi}`,
        kategori: 'Diskusi',
        deskripsi_checklist: `Tulis tanggapan orisinal disertai referensi BMP UT untuk Diskusi ${sesi}.`,
        deadline: sesiEndIso,
        is_calendar_eligible: true,
      });

      if (sesi === 3 || sesi === 5 || sesi === 7) {
        tugasCounter += 1;
        pushIfUnique({
          activity_code: `${prefix}_S${sesi}_TUGAS${tugasCounter}`,
          sesi_ke: sesi,
          tahap_label: label,
          topik_modul: `Tugas Wajib ${tugasCounter}`,
          kategori: 'Tugas Wajib',
          deskripsi_checklist: `Kerjakan Tugas Wajib ${tugasCounter}, unggah PDF/DOCX sesuai format, cek plagiarisme.`,
          deadline: buildWibDeadlineIso(course.tanggal_mulai_sesi1, (sesi + 1) * 7 - 1, 23, 59),
          is_calendar_eligible: true,
        });

        if (course.skema === 'Tuton + Praktikum') {
          praktikumCounter += 1;
          pushIfUnique({
            activity_code: `${prefix}_S${sesi}_PRAKTIKUM${praktikumCounter}`,
            sesi_ke: sesi,
            tahap_label: label,
            topik_modul: `Laporan Praktikum ${praktikumCounter}`,
            kategori: 'Praktikum',
            deskripsi_checklist: `Lakukan praktik mandiri, lampirkan bukti tangkapan layar/log, dan unggah Laporan Praktikum ${praktikumCounter}.`,
            deadline: buildWibDeadlineIso(course.tanggal_mulai_sesi1, (sesi + 1) * 7 - 1, 23, 59),
            is_calendar_eligible: true,
          });
        }
      }
    }

    pushIfUnique({
      activity_code: `${prefix}_UAS`,
      sesi_ke: 9,
      tahap_label: 'UAS',
      topik_modul: `Ujian Akhir Semester (${course.kode_mk})`,
      kategori: 'UAS',
      deskripsi_checklist: `Cetak KTPU, review seluruh BMP Modul 1–9, dan pastikan nilai UAS minimal >= 30.`,
      deadline: buildWibDeadlineIso(course.tanggal_mulai_sesi1, 70, 8, 0),
      is_calendar_eligible: true,
    });
  } else if (course.skema === 'Tuweb') {
    let tugasCounter = 0;

    for (let pertemuan = 1; pertemuan <= 8; pertemuan++) {
      const endIso = buildWibDeadlineIso(course.tanggal_mulai_sesi1, pertemuan * 7 - 1, 23, 59);
      const label = `Pertemuan ${pertemuan}`;

      pushIfUnique({
        activity_code: `${prefix}_P${pertemuan}_KEHADIRAN`,
        sesi_ke: pertemuan,
        tahap_label: label,
        topik_modul: `Kehadiran & Partisipasi Pertemuan ${pertemuan}`,
        kategori: 'Kehadiran',
        deskripsi_checklist: `Hadir tepat waktu di sesi Tuweb (Microsoft Teams/Zoom) dan aktif berdiskusi.`,
        deadline: endIso,
        is_calendar_eligible: false,
      });

      if (pertemuan === 3 || pertemuan === 5 || pertemuan === 7) {
        tugasCounter += 1;
        pushIfUnique({
          activity_code: `${prefix}_P${pertemuan}_TUGAS${tugasCounter}`,
          sesi_ke: pertemuan,
          tahap_label: label,
          topik_modul: `Tugas Tutorial ${tugasCounter}`,
          kategori: 'Tugas Wajib',
          deskripsi_checklist: `Selesaikan Tugas Tutorial ${tugasCounter} dan unggah ke Silayar UT sebelum tenggat.`,
          deadline: endIso,
          is_calendar_eligible: true,
        });
      }
    }

    pushIfUnique({
      activity_code: `${prefix}_UAS`,
      sesi_ke: 9,
      tahap_label: 'UAS',
      topik_modul: `Ujian Akhir Semester (${course.kode_mk})`,
      kategori: 'UAS',
      deskripsi_checklist: `Cetak KTPU, review catatan Tuweb & 3 Tugas Tutorial, pastikan nilai UAS >= 30.`,
      deadline: buildWibDeadlineIso(course.tanggal_mulai_sesi1, 70, 8, 0),
      is_calendar_eligible: true,
    });
  } else if (course.skema === 'TMK') {
    for (let tahap = 1; tahap <= 3; tahap++) {
      const endIso = buildWibDeadlineIso(course.tanggal_mulai_sesi1, tahap * 14 - 1, 23, 59);
      pushIfUnique({
        activity_code: `${prefix}_TMK${tahap}`,
        sesi_ke: tahap,
        tahap_label: `TMK ${tahap}`,
        topik_modul: `Tugas Mata Kuliah ${tahap}`,
        kategori: 'TMK',
        deskripsi_checklist: `Unduh naskah soal TMK ${tahap} dari tmk.ut.ac.id, kerjakan pada BJT, dan unggah PDF.`,
        deadline: endIso,
        is_calendar_eligible: true,
      });
    }

    pushIfUnique({
      activity_code: `${prefix}_UAS`,
      sesi_ke: 4,
      tahap_label: 'UAS',
      topik_modul: `Ujian Akhir Semester (${course.kode_mk})`,
      kategori: 'UAS',
      deskripsi_checklist: `Cetak KTPU, review seluruh BMP & latihan TMK 1–3, pastikan nilai UAS >= 30.`,
      deadline: buildWibDeadlineIso(course.tanggal_mulai_sesi1, 56, 8, 0),
      is_calendar_eligible: true,
    });
  }

  return drafts;
}

export interface DeadlineUrgency {
  diffDays: number;
  label: string;
  isUrgent: boolean;
  isOverdue: boolean;
  tone: 'overdue' | 'today' | 'soon' | 'normal' | 'done';
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function formatWibYmd(date: Date): string {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const d = String(wib.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addWibDaysYmd(base: Date, days: number): string {
  const shifted = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  return formatWibYmd(shifted);
}

function getWibDayIndex(date: Date): number {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  return Math.floor(
    Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate()) /
      (1000 * 60 * 60 * 24),
  );
}

/**
 * Menghitung urgensi deadline berdasarkan perbandingan hari kalender WIB (+07:00)
 * agar badge TERLAMBAT / HARI INI / H-1..H-3 selalu konsisten dengan tampilan tanggal WIB.
 */
export function getDeadlineUrgency(
  deadlineIso: string | null,
  status: TaskStatus,
  now: Date = new Date(),
): DeadlineUrgency {
  if (status === 'Selesai') {
    return { diffDays: 999, label: 'SELESAI', isUrgent: false, isOverdue: false, tone: 'done' };
  }
  if (!deadlineIso) {
    return { diffDays: 999, label: 'Tanpa Tenggat', isUrgent: false, isOverdue: false, tone: 'normal' };
  }

  const target = new Date(deadlineIso);
  if (Number.isNaN(target.getTime())) {
    return { diffDays: 999, label: 'Tanggal Invalid', isUrgent: false, isOverdue: false, tone: 'normal' };
  }

  const diffDays = getWibDayIndex(target) - getWibDayIndex(now);

  if (diffDays < 0 || (diffDays === 0 && target.getTime() < now.getTime())) {
    return {
      diffDays: diffDays < 0 ? diffDays : -1,
      label: 'TERLAMBAT',
      isUrgent: true,
      isOverdue: true,
      tone: 'overdue',
    };
  }
  if (diffDays === 0) {
    return { diffDays: 0, label: 'HARI INI', isUrgent: true, isOverdue: false, tone: 'today' };
  }
  if (diffDays <= 3) {
    return {
      diffDays,
      label: `H-${diffDays}`,
      isUrgent: true,
      isOverdue: false,
      tone: 'soon',
    };
  }
  return {
    diffDays,
    label: `H-${diffDays}`,
    isUrgent: false,
    isOverdue: false,
    tone: 'normal',
  };
}

export interface CourseValidationErrors {
  kode_mk?: string;
  nama_mk?: string;
  sks?: string;
  tanggal_mulai_sesi1?: string;
  simulasi_uas?: string;
  link_elearning?: string;
  link_drive?: string;
}

function isValidOptionalUrl(value: string | null | undefined): boolean {
  if (!value || !value.trim()) return true;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateCourseInput(input: CourseInput): CourseValidationErrors {
  const errors: CourseValidationErrors = {};

  if (!input.kode_mk.trim()) {
    errors.kode_mk = 'Kode MK wajib diisi (contoh: MKWU4108).';
  } else if (input.kode_mk.trim().length < 4) {
    errors.kode_mk = 'Kode MK minimal 4 karakter.';
  }

  if (!input.nama_mk.trim()) {
    errors.nama_mk = 'Nama mata kuliah wajib diisi.';
  }

  if (!Number.isInteger(input.sks) || input.sks < 1 || input.sks > 6) {
    errors.sks = 'SKS harus bilangan bulat antara 1 sampai 6.';
  }

  if (!input.tanggal_mulai_sesi1 || !/^\d{4}-\d{2}-\d{2}$/.test(input.tanggal_mulai_sesi1)) {
    errors.tanggal_mulai_sesi1 = 'Tanggal mulai Sesi 1 wajib diisi dengan format YYYY-MM-DD.';
  }

  if (Number.isNaN(input.simulasi_uas) || input.simulasi_uas < 0 || input.simulasi_uas > 100) {
    errors.simulasi_uas = 'Target/Simulasi UAS harus berada di rentang 0–100.';
  }

  if (!isValidOptionalUrl(input.link_elearning)) {
    errors.link_elearning = 'URL E-Learning harus diawali http:// atau https://.';
  }

  if (!isValidOptionalUrl(input.link_drive)) {
    errors.link_drive = 'URL Google Drive harus diawali http:// atau https://.';
  }

  return errors;
}

export function validateScoreInput(raw: string): {
  valid: boolean;
  value: number | null;
  error?: string;
} {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { valid: true, value: null };
  }
  const num = Number(trimmed);
  if (Number.isNaN(num)) {
    return { valid: false, value: null, error: 'Skor harus berupa angka.' };
  }
  if (num < 0 || num > 100) {
    return { valid: false, value: null, error: 'Skor wajib antara 0 sampai 100.' };
  }
  return { valid: true, value: round2(num) };
}

export function formatDateTimeWib(iso: string | null): string {
  if (!iso) return 'Belum diatur';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Format invalid';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
      hour12: false,
    }).format(date) + ' WIB';
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ') + ' WIB';
  }
}

export function toLocalDateTimeInputValue(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  // Format in Asia/Jakarta (+07:00) for datetime-local input consistency
  const wibMs = date.getTime() + 7 * 60 * 60 * 1000;
  const wibDate = new Date(wibMs);
  const y = wibDate.getUTCFullYear();
  const m = String(wibDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(wibDate.getUTCDate()).padStart(2, '0');
  const hh = String(wibDate.getUTCHours()).padStart(2, '0');
  const mm = String(wibDate.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function fromWibDateTimeInputValue(value: string): string | null {
  if (!value.trim()) return null;
  // Interpret entered datetime-local string as WIB (+07:00)
  return `${value.length === 16 ? `${value}:00` : value}+07:00`;
}

export const UT_UPBJJ_LIST: string[] = [
  'UT Jakarta',
  'UT Bogor',
  'UT Bandung',
  'UT Serang',
  'UT Purwokerto',
  'UT Semarang',
  'UT Surakarta',
  'UT Yogyakarta',
  'UT Surabaya',
  'UT Malang',
  'UT Jember',
  'UT Denpasar',
  'UT Medan',
  'UT Padang',
  'UT Pekanbaru',
  'UT Palembang',
  'UT Bandar Lampung',
  'UT Pontianak',
  'UT Banjarmasin',
  'UT Samarinda',
  'UT Makassar',
  'UT Manado',
  'UT Jayapura',
  'UT Layanan Luar Negeri',
];

export const DEFAULT_USER_PROFILE: UserProfile = {
  full_name: '',
  nim: '',
  prodi: '',
  upbjj: '',
  target_ips: 3.5,
  portal_elearning_url: 'https://elearning.ut.ac.id',
  updated_at: null,
};

export function normalizeUserProfile(raw?: Record<string, unknown> | null): UserProfile {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_USER_PROFILE };
  }
  const asString = (val: unknown, fallback = ''): string =>
    typeof val === 'string' ? val.trim() : fallback;

  const rawTargetIps = Number(raw.target_ips);
  const target_ips =
    !Number.isNaN(rawTargetIps) && rawTargetIps >= 1 && rawTargetIps <= 4
      ? round2(rawTargetIps)
      : DEFAULT_USER_PROFILE.target_ips;

  return {
    full_name: asString(raw.full_name),
    nim: asString(raw.nim),
    prodi: asString(raw.prodi),
    upbjj: asString(raw.upbjj),
    target_ips,
    portal_elearning_url:
      asString(raw.portal_elearning_url) || DEFAULT_USER_PROFILE.portal_elearning_url,
    updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : null,
  };
}

export function getProfileInitials(fullName: string, email: string): string {
  const cleanedName = fullName.trim();
  if (cleanedName) {
    const parts = cleanedName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return cleanedName.slice(0, 2).toUpperCase();
  }
  const localPart = email.split('@')[0]?.replace(/[^a-zA-Z0-9]/g, '') ?? '';
  if (localPart) {
    return localPart.slice(0, 2).toUpperCase();
  }
  return 'UT';
}

export interface UserProfileValidationErrors {
  full_name?: string;
  nim?: string;
  prodi?: string;
  upbjj?: string;
  target_ips?: string;
  portal_elearning_url?: string;
}

export function validateUserProfileInput(
  input: UserProfileInput,
): UserProfileValidationErrors {
  const errors: UserProfileValidationErrors = {};

  if (input.full_name.trim().length > 80) {
    errors.full_name = 'Nama lengkap maksimal 80 karakter.';
  }

  const trimmedNim = input.nim.trim();
  if (trimmedNim && !/^\d{8,12}$/.test(trimmedNim)) {
    errors.nim = 'NIM UT harus berupa 8–12 digit angka (contoh: 048123456).';
  }

  if (input.prodi.trim().length > 80) {
    errors.prodi = 'Nama Program Studi maksimal 80 karakter.';
  }

  if (input.upbjj.trim().length > 80) {
    errors.upbjj = 'Nama UT Daerah / UPBJJ maksimal 80 karakter.';
  }

  if (Number.isNaN(input.target_ips) || input.target_ips < 1 || input.target_ips > 4) {
    errors.target_ips = 'Target IPS harus berada di rentang 1.00 sampai 4.00.';
  }

  if (!isValidOptionalUrl(input.portal_elearning_url)) {
    errors.portal_elearning_url = 'URL Portal E-Learning harus diawali http:// atau https://.';
  }

  return errors;
}

export function validatePasswordChange(
  newPassword: string,
  confirmPassword: string,
): { valid: boolean; error?: string } {
  if (!newPassword || newPassword.length < 6) {
    return { valid: false, error: 'Kata sandi baru minimal 6 karakter.' };
  }
  if (newPassword.length > 128) {
    return { valid: false, error: 'Kata sandi maksimal 128 karakter.' };
  }
  if (newPassword !== confirmPassword) {
    return { valid: false, error: 'Konfirmasi kata sandi tidak cocok.' };
  }
  return { valid: true };
}

export type AuthEmailMethod = 'campus' | 'gmail';

export const CAMPUS_EMAIL_DOMAIN = '@ecampus.ut.ac.id';
export const GMAIL_EMAIL_DOMAIN = '@gmail.com';

export function sanitizeCampusNimInput(raw: string): string {
  const withoutDomain = raw.trim().replace(/@ecampus\.ut\.ac\.id$/i, '');
  return withoutDomain.replace(/[^\d]/g, '').slice(0, 12);
}

/**
 * Memvalidasi input autentikasi sesuai metode yang dipilih:
 * - 'campus': input NIM (8–12 digit) -> dirangkai otomatis menjadi `<nim>@ecampus.ut.ac.id`
 * - 'gmail': input alamat email pribadi yang wajib berdomain `@gmail.com`
 */
export function resolveAuthEmail(
  method: AuthEmailMethod,
  rawValue: string,
): { valid: boolean; email: string; nim?: string; error?: string } {
  const trimmed = rawValue.trim();

  if (method === 'campus') {
    const withoutDomain = trimmed.replace(/@ecampus\.ut\.ac\.id$/i, '');
    if (!withoutDomain) {
      return {
        valid: false,
        email: '',
        error: 'Masukkan NIM mahasiswa Anda (contoh: 048123456).',
      };
    }
    if (!/^\d{8,12}$/.test(withoutDomain)) {
      return {
        valid: false,
        email: '',
        error:
          'NIM harus berupa 8–12 digit angka (format email kampus: nim@ecampus.ut.ac.id).',
      };
    }
    return {
      valid: true,
      email: `${withoutDomain}${CAMPUS_EMAIL_DOMAIN}`,
      nim: withoutDomain,
    };
  }

  const normalized = trimmed.toLowerCase();
  if (!normalized) {
    return {
      valid: false,
      email: '',
      error: 'Masukkan alamat email @gmail.com Anda.',
    };
  }
  if (normalized.endsWith(CAMPUS_EMAIL_DOMAIN)) {
    return {
      valid: false,
      email: '',
      error: 'Untuk email @ecampus.ut.ac.id, pilih metode Email Kampus (NIM).',
    };
  }

  const atIndex = normalized.indexOf('@');
  const localPart = atIndex > 0 ? normalized.slice(0, atIndex) : '';
  const isValidGmail =
    normalized.endsWith(GMAIL_EMAIL_DOMAIN) &&
    /^[a-z0-9._%+-]+@gmail\.com$/.test(normalized) &&
    !localPart.startsWith('.') &&
    !localPart.endsWith('.') &&
    !localPart.includes('..');

  if (!isValidGmail) {
    return {
      valid: false,
      email: '',
      error: 'Email pribadi wajib menggunakan domain @gmail.com (contoh: nama@gmail.com).',
    };
  }

  return {
    valid: true,
    email: normalized,
  };
}
