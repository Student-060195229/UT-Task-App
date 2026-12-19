export type UtScheme = 'Tuton' | 'Tuton + Praktikum' | 'Tuweb' | 'TMK';

export type ActivityCategory =
  | 'Kehadiran'
  | 'Inisiasi/Modul'
  | 'Diskusi'
  | 'Tugas Wajib'
  | 'Praktikum'
  | 'TMK'
  | 'Kuis'
  | 'UAS';

export type TaskStatus = 'Belum' | 'Draft' | 'Selesai';

export type SyncStatus = 'not_synced' | 'synced' | 'needs_update' | 'failed';

export interface Semester {
  id: string;
  user_id: string;
  nama_semester: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: string;
  user_id: string;
  semester_id: string;
  kode_mk: string;
  nama_mk: string;
  sks: number;
  skema: UtScheme;
  tanggal_mulai_sesi1: string; // YYYY-MM-DD
  nama_tutor: string | null;
  link_elearning: string | null;
  link_drive: string | null;
  simulasi_uas: number;
  is_generated: boolean;
  created_at: string;
  updated_at: string;
}

export interface CourseActivity {
  id: string;
  user_id: string;
  course_id: string;
  activity_code: string;
  sesi_ke: number;
  tahap_label: string;
  topik_modul: string;
  kategori: ActivityCategory;
  deskripsi_checklist: string | null;
  deadline: string | null; // ISO timestamp
  status: TaskStatus;
  skor: number | null;
  link_jawaban: string | null;
  catatan_tutor: string | null;
  is_calendar_eligible: boolean;
  calendar_event_id: string | null;
  calendar_sync_status: SyncStatus;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CalendarSyncLog {
  id: string;
  user_id: string;
  activity_id: string;
  action: string;
  provider: string;
  status_code: number;
  message: string | null;
  created_at: string;
}

export interface CourseGradeSummary {
  course_id: string;
  user_id: string;
  semester_id: string;
  kode_mk: string;
  nama_mk: string;
  sks: number;
  skema: UtScheme;
  total_deadline: number;
  total_selesai: number;
  progres_persen: number;
  avg_kehadiran: number;
  avg_diskusi: number;
  avg_tugas_praktik: number;
  avg_tmk: number;
  nilai_tutorial: number;
  simulasi_uas: number;
  is_uas_eligible: boolean;
  prediksi_na: number;
  grade_prediksi: string;
}

export interface CourseInput {
  semester_id: string;
  kode_mk: string;
  nama_mk: string;
  sks: number;
  skema: UtScheme;
  tanggal_mulai_sesi1: string;
  nama_tutor: string | null;
  link_elearning: string | null;
  link_drive: string | null;
  simulasi_uas: number;
}

export interface ActivityUpdateInput {
  topik_modul?: string;
  deskripsi_checklist?: string | null;
  deadline?: string | null;
  status?: TaskStatus;
  skor?: number | null;
  link_jawaban?: string | null;
  catatan_tutor?: string | null;
  calendar_sync_status?: SyncStatus;
  calendar_event_id?: string | null;
  last_synced_at?: string | null;
}

export interface UserProfile {
  full_name: string;
  nim: string;
  prodi: string;
  upbjj: string;
  target_ips: number;
  portal_elearning_url: string;
  updated_at: string | null;
}

export type UserProfileInput = Omit<UserProfile, 'updated_at'>;

export interface UserSession {
  id: string;
  email: string;
  mode: 'supabase' | 'local';
  profile: UserProfile;
}
