import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ActivityUpdateInput,
  CalendarSyncLog,
  Course,
  CourseActivity,
  CourseGradeSummary,
  CourseInput,
  Semester,
  UserProfile,
  UserProfileInput,
  UserSession,
} from '../types/database';
import {
  calculateCourseGradeSummary,
  generateActivitiesForCourse,
  normalizeUserProfile,
  validateUserProfileInput,
} from '../utils/utRules';
import { getSupabaseClient } from '../lib/supabase';
import {
  buildInitialDemoStore,
  DEMO_USER_ID,
  type LocalStoreState,
} from './seedData';

const STORAGE_KEY = 'ut_task_grade_os_store_v2';
const PROFILE_STORAGE_KEY = 'ut_task_grade_os_profile_v2';

const DEFAULT_DEMO_PROFILE: UserProfile = {
  full_name: '',
  nim: '',
  prodi: '',
  upbjj: '',
  target_ips: 3.5,
  portal_elearning_url: 'https://elearning.ut.ac.id',
  updated_at: null,
};

function readLocalProfile(): UserProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      return normalizeUserProfile(JSON.parse(raw) as Record<string, unknown>);
    }
  } catch {
    // Fall back to default demo profile
  }
  return { ...DEFAULT_DEMO_PROFILE };
}

function writeLocalProfile(profile: UserProfile): void {
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore restricted storage errors
  }
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function toNumber(value: unknown, fallback = 0): number {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Normalisasi baris PostgreSQL agar kolom NUMERIC/DECIMAL yang dikirim PostgREST
 * sebagai string selalu menjadi tipe `number` yang aman di UI.
 */
export function normalizeCourseRow(row: Record<string, unknown>): Course {
  return {
    ...(row as unknown as Course),
    sks: toNumber(row.sks, 3),
    simulasi_uas: toNumber(row.simulasi_uas, 0),
    is_generated: Boolean(row.is_generated),
  };
}

export function normalizeActivityRow(row: Record<string, unknown>): CourseActivity {
  return {
    ...(row as unknown as CourseActivity),
    sesi_ke: toNumber(row.sesi_ke, 1),
    skor: toNullableNumber(row.skor),
    is_calendar_eligible: Boolean(row.is_calendar_eligible),
  };
}

export function normalizeGradeSummaryRow(row: Record<string, unknown>): CourseGradeSummary {
  return {
    ...(row as unknown as CourseGradeSummary),
    sks: toNumber(row.sks, 3),
    total_deadline: toNumber(row.total_deadline, 0),
    total_selesai: toNumber(row.total_selesai, 0),
    progres_persen: toNumber(row.progres_persen, 0),
    avg_kehadiran: toNumber(row.avg_kehadiran, 0),
    avg_diskusi: toNumber(row.avg_diskusi, 0),
    avg_tugas_praktik: toNumber(row.avg_tugas_praktik, 0),
    avg_tmk: toNumber(row.avg_tmk, 0),
    nilai_tutorial: toNumber(row.nilai_tutorial, 0),
    simulasi_uas: toNumber(row.simulasi_uas, 0),
    is_uas_eligible: Boolean(row.is_uas_eligible),
    prediksi_na: toNumber(row.prediksi_na, 0),
    grade_prediksi: String(row.grade_prediksi ?? 'E'),
  };
}

function formatSupabaseError(
  prefix: string,
  error: { code?: string; message: string; details?: string | null; hint?: string | null },
): Error {
  const detailSuffix = [error.message, error.details, error.hint]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(' — ');

  if (error.code === '23505') {
    return new Error(`${prefix}: Data duplikat terdeteksi (${error.message}).`);
  }
  if (error.code === '42501') {
    return new Error(
      `${prefix}: Akses ditolak oleh kebijakan keamanan (RLS/izin PostgreSQL) — ${detailSuffix}`,
    );
  }
  return new Error(`${prefix}: ${detailSuffix}`);
}

function readLocalStore(): LocalStoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalStoreState;
      if (
        Array.isArray(parsed.semesters) &&
        Array.isArray(parsed.courses) &&
        Array.isArray(parsed.activities)
      ) {
        return {
          semesters: parsed.semesters,
          courses: parsed.courses,
          activities: parsed.activities,
          syncLogs: Array.isArray(parsed.syncLogs) ? parsed.syncLogs : [],
        };
      }
    }
  } catch {
    // Fall through to initial seed
  }
  const seeded = buildInitialDemoStore();
  writeLocalStore(seeded);
  return seeded;
}

function writeLocalStore(state: LocalStoreState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or restricted iframe errors
  }
}

export function createDataService(resolveClient: () => SupabaseClient | null) {
  async function getAuthenticatedUserId(): Promise<string> {
    const client = resolveClient();
    if (!client) return DEMO_USER_ID;

    const { data: sessionData } = await client.auth.getSession();
    if (sessionData.session?.user?.id) {
      return sessionData.session.user.id;
    }

    const { data, error } = await client.auth.getUser();
    if (error || !data.user) {
      throw new Error('Sesi autentikasi berakhir. Silakan login kembali.');
    }
    return data.user.id;
  }

  return {
    isSupabaseMode(): boolean {
      return resolveClient() !== null;
    },

    // =========================================================================
    // AUTHENTICATION & PROFILE (Supabase Auth)
    // =========================================================================
    async getSession(): Promise<UserSession | null> {
      const client = resolveClient();
      if (!client) {
        return {
          id: DEMO_USER_ID,
          email: '',
          mode: 'local',
          profile: readLocalProfile(),
        };
      }
      const { data, error } = await client.auth.getSession();
      if (error || !data.session?.user) return null;
      return {
        id: data.session.user.id,
        email: data.session.user.email || '',
        mode: 'supabase',
        profile: normalizeUserProfile(
          data.session.user.user_metadata as Record<string, unknown> | undefined,
        ),
      };
    },

    onAuthStateChange(callback: (session: UserSession | null) => void): () => void {
      const client = resolveClient();
      if (!client) {
        return () => {};
      }
      const {
        data: { subscription },
      } = client.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          callback({
            id: session.user.id,
            email: session.user.email || '',
            mode: 'supabase',
            profile: normalizeUserProfile(
              session.user.user_metadata as Record<string, unknown> | undefined,
            ),
          });
        } else {
          callback(null);
        }
      });
      return () => subscription.unsubscribe();
    },

    async signIn(email: string, password: string): Promise<UserSession> {
      const client = resolveClient();
      if (!client) {
        return {
          id: DEMO_USER_ID,
          email,
          mode: 'local',
          profile: readLocalProfile(),
        };
      }
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        throw new Error(error?.message || 'Gagal masuk. Periksa email dan kata sandi Anda.');
      }
      return {
        id: data.user.id,
        email: data.user.email || email,
        mode: 'supabase',
        profile: normalizeUserProfile(
          data.user.user_metadata as Record<string, unknown> | undefined,
        ),
      };
    },

    async signUp(
      email: string,
      password: string,
      initialMetadata?: { nim?: string },
    ): Promise<{ needsConfirmation: boolean }> {
      const client = resolveClient();
      if (!client) return { needsConfirmation: false };
      const redirectOrigin =
        typeof window !== 'undefined' && window.location?.origin
          ? window.location.origin
          : undefined;
      const options: {
        emailRedirectTo?: string;
        data?: Record<string, unknown>;
      } = {};
      if (redirectOrigin) {
        options.emailRedirectTo = redirectOrigin;
      }
      if (initialMetadata?.nim) {
        options.data = { nim: initialMetadata.nim };
      }
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: Object.keys(options).length > 0 ? options : undefined,
      });
      if (error) {
        throw new Error(error.message || 'Gagal mendaftar akun baru.');
      }
      return { needsConfirmation: !data.session };
    },

    async updateProfile(input: UserProfileInput): Promise<UserSession> {
      const validationErrors = validateUserProfileInput(input);
      const firstErr = Object.values(validationErrors)[0];
      if (firstErr) {
        throw new Error(firstErr);
      }

      const nowIso = new Date().toISOString();
      const nextProfile: UserProfile = normalizeUserProfile({
        full_name: input.full_name,
        nim: input.nim,
        prodi: input.prodi,
        upbjj: input.upbjj,
        target_ips: input.target_ips,
        portal_elearning_url: input.portal_elearning_url,
        updated_at: nowIso,
      });

      const client = resolveClient();
      if (!client) {
        writeLocalProfile(nextProfile);
        return {
          id: DEMO_USER_ID,
          email: '',
          mode: 'local',
          profile: nextProfile,
        };
      }

      const { data, error } = await client.auth.updateUser({
        data: {
          full_name: nextProfile.full_name,
          nim: nextProfile.nim,
          prodi: nextProfile.prodi,
          upbjj: nextProfile.upbjj,
          target_ips: nextProfile.target_ips,
          portal_elearning_url: nextProfile.portal_elearning_url,
          updated_at: nowIso,
        },
      });
      if (error || !data.user) {
        throw new Error(error?.message || 'Gagal menyimpan pembaruan profil.');
      }
      return {
        id: data.user.id,
        email: data.user.email || '',
        mode: 'supabase',
        profile: normalizeUserProfile(
          (data.user.user_metadata as Record<string, unknown> | undefined) ??
            (nextProfile as unknown as Record<string, unknown>),
        ),
      };
    },

    async updatePassword(newPassword: string): Promise<void> {
      if (!newPassword || newPassword.length < 6) {
        throw new Error('Kata sandi baru minimal 6 karakter.');
      }
      const client = resolveClient();
      if (!client) {
        throw new Error('Pembaruan kata sandi hanya tersedia saat terhubung ke Supabase Auth.');
      }
      const { error } = await client.auth.updateUser({ password: newPassword });
      if (error) {
        throw new Error(error.message || 'Gagal memperbarui kata sandi.');
      }
    },

    async signOut(): Promise<void> {
      const client = resolveClient();
      if (!client) return;
      const { error } = await client.auth.signOut();
      if (error) throw new Error(error.message);
    },

    // =========================================================================
    // SEMESTERS CRUD (`semesters`)
    // =========================================================================
    async getSemesters(): Promise<Semester[]> {
      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        return [...store.semesters].sort((a, b) => b.created_at.localeCompare(a.created_at));
      }
      const userId = await getAuthenticatedUserId();
      const { data, error } = await client
        .from('semesters')
        .select('*')
        .eq('user_id', userId)
        .order('is_active', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw formatSupabaseError('Gagal memuat semester', error);
      return (data ?? []) as Semester[];
    },

    async createSemester(
      nama_semester: string,
      setActive = true,
      skipResetOthers = false,
    ): Promise<Semester> {
      const trimmed = nama_semester.trim();
      if (!trimmed) throw new Error('Nama semester tidak boleh kosong.');

      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        const nowIso = new Date().toISOString();
        if (setActive && !skipResetOthers) {
          store.semesters = store.semesters.map((s) => ({ ...s, is_active: false }));
        }
        const created: Semester = {
          id: generateId('sem'),
          user_id: DEMO_USER_ID,
          nama_semester: trimmed,
          is_active: setActive,
          created_at: nowIso,
          updated_at: nowIso,
        };
        store.semesters.unshift(created);
        writeLocalStore(store);
        return created;
      }

      const userId = await getAuthenticatedUserId();
      if (setActive && !skipResetOthers) {
        const { error: resetErr } = await client
          .from('semesters')
          .update({ is_active: false })
          .eq('user_id', userId);
        if (resetErr) throw formatSupabaseError('Gagal menonaktifkan semester sebelumnya', resetErr);
      }
      const { data, error } = await client
        .from('semesters')
        .insert({ user_id: userId, nama_semester: trimmed, is_active: setActive })
        .select('*')
        .single();
      if (error) throw formatSupabaseError('Gagal membuat semester', error);
      return data as Semester;
    },

    async updateSemester(id: string, nama_semester: string): Promise<Semester> {
      const trimmed = nama_semester.trim();
      if (!trimmed) throw new Error('Nama semester tidak boleh kosong.');

      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        const idx = store.semesters.findIndex((s) => s.id === id);
        if (idx === -1) throw new Error('Semester tidak ditemukan.');
        store.semesters[idx] = {
          ...store.semesters[idx],
          nama_semester: trimmed,
          updated_at: new Date().toISOString(),
        };
        writeLocalStore(store);
        return store.semesters[idx];
      }

      const userId = await getAuthenticatedUserId();
      const { data, error } = await client
        .from('semesters')
        .update({ nama_semester: trimmed, updated_at: new Date().toISOString() })
        .eq('id', id)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw formatSupabaseError('Gagal memperbarui semester', error);
      return data as Semester;
    },

    async setActiveSemester(id: string): Promise<void> {
      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        store.semesters = store.semesters.map((s) => ({
          ...s,
          is_active: s.id === id,
          updated_at: new Date().toISOString(),
        }));
        writeLocalStore(store);
        return;
      }

      const userId = await getAuthenticatedUserId();
      const { error: clearErr } = await client
        .from('semesters')
        .update({ is_active: false })
        .eq('user_id', userId);
      if (clearErr) throw formatSupabaseError('Gagal mengatur ulang status semester', clearErr);

      const { error } = await client
        .from('semesters')
        .update({ is_active: true, updated_at: new Date().toISOString() })
        .eq('id', id)
        .eq('user_id', userId);
      if (error) throw formatSupabaseError('Gagal mengganti semester aktif', error);
    },

    async deleteSemester(id: string): Promise<void> {
      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        const courseIds = new Set(
          store.courses.filter((c) => c.semester_id === id).map((c) => c.id),
        );
        store.semesters = store.semesters.filter((s) => s.id !== id);
        store.courses = store.courses.filter((c) => c.semester_id !== id);
        store.activities = store.activities.filter((a) => !courseIds.has(a.course_id));
        if (store.semesters.length > 0 && !store.semesters.some((s) => s.is_active)) {
          store.semesters[0].is_active = true;
        }
        writeLocalStore(store);
        return;
      }

      const userId = await getAuthenticatedUserId();
      const { error } = await client
        .from('semesters')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);
      if (error) throw formatSupabaseError('Gagal menghapus semester', error);

      // Pastikan tetap ada semester aktif jika masih tersedia semester lain
      const remaining = await this.getSemesters();
      if (remaining.length > 0 && !remaining.some((s) => s.is_active)) {
        await this.setActiveSemester(remaining[0].id);
      }
    },

    // =========================================================================
    // COURSES CRUD (`courses`) & GRADE SUMMARY VIEW (`v_course_grade_summary`)
    // =========================================================================
    async getCourses(semesterId: string): Promise<Course[]> {
      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        return store.courses
          .filter((c) => c.semester_id === semesterId)
          .sort((a, b) => a.kode_mk.localeCompare(b.kode_mk));
      }

      const userId = await getAuthenticatedUserId();
      const { data, error } = await client
        .from('courses')
        .select('*')
        .eq('user_id', userId)
        .eq('semester_id', semesterId)
        .order('kode_mk', { ascending: true });
      if (error) throw formatSupabaseError('Gagal memuat mata kuliah', error);
      return ((data ?? []) as Record<string, unknown>[]).map(normalizeCourseRow);
    },

    async getCourseGradeSummaries(semesterId: string): Promise<CourseGradeSummary[]> {
      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        const courses = store.courses
          .filter((c) => c.semester_id === semesterId)
          .sort((a, b) => a.kode_mk.localeCompare(b.kode_mk));
        return courses.map((course) => calculateCourseGradeSummary(course, store.activities));
      }

      const userId = await getAuthenticatedUserId();
      const { data, error } = await client
        .from('v_course_grade_summary')
        .select('*')
        .eq('user_id', userId)
        .eq('semester_id', semesterId)
        .order('kode_mk', { ascending: true });
      if (error) throw formatSupabaseError('Gagal memuat ringkasan nilai (v_course_grade_summary)', error);
      return ((data ?? []) as Record<string, unknown>[]).map(normalizeGradeSummaryRow);
    },

    async createCourse(input: CourseInput): Promise<Course> {
      const client = resolveClient();
      const normalizedCode = input.kode_mk.trim().toUpperCase();

      if (!client) {
        const store = readLocalStore();
        const duplicate = store.courses.some(
          (c) =>
            c.semester_id === input.semester_id && c.kode_mk.toUpperCase() === normalizedCode,
        );
        if (duplicate) {
          throw new Error(`Kode MK ${normalizedCode} sudah terdaftar pada semester ini.`);
        }
        const nowIso = new Date().toISOString();
        const created: Course = {
          id: generateId('course'),
          user_id: DEMO_USER_ID,
          semester_id: input.semester_id,
          kode_mk: normalizedCode,
          nama_mk: input.nama_mk.trim(),
          sks: input.sks,
          skema: input.skema,
          tanggal_mulai_sesi1: input.tanggal_mulai_sesi1,
          nama_tutor: input.nama_tutor?.trim() || null,
          link_elearning: input.link_elearning?.trim() || null,
          link_drive: input.link_drive?.trim() || null,
          simulasi_uas: input.simulasi_uas,
          is_generated: false,
          created_at: nowIso,
          updated_at: nowIso,
        };
        store.courses.push(created);
        writeLocalStore(store);
        return created;
      }

      const userId = await getAuthenticatedUserId();
      const { data, error } = await client
        .from('courses')
        .insert({
          user_id: userId,
          semester_id: input.semester_id,
          kode_mk: normalizedCode,
          nama_mk: input.nama_mk.trim(),
          sks: input.sks,
          skema: input.skema,
          tanggal_mulai_sesi1: input.tanggal_mulai_sesi1,
          nama_tutor: input.nama_tutor?.trim() || null,
          link_elearning: input.link_elearning?.trim() || null,
          link_drive: input.link_drive?.trim() || null,
          simulasi_uas: input.simulasi_uas,
          is_generated: false,
        })
        .select('*')
        .single();
      if (error) {
        if (error.code === '23505') {
          throw new Error(`Kode MK ${normalizedCode} sudah terdaftar pada semester ini.`);
        }
        throw formatSupabaseError('Gagal menambahkan mata kuliah', error);
      }
      return normalizeCourseRow(data as Record<string, unknown>);
    },

    async updateCourse(id: string, patch: Partial<CourseInput>): Promise<Course> {
      const client = resolveClient();
      const cleanPatch: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (patch.kode_mk !== undefined) cleanPatch.kode_mk = patch.kode_mk.trim().toUpperCase();
      if (patch.nama_mk !== undefined) cleanPatch.nama_mk = patch.nama_mk.trim();
      if (patch.sks !== undefined) cleanPatch.sks = patch.sks;
      if (patch.skema !== undefined) cleanPatch.skema = patch.skema;
      if (patch.tanggal_mulai_sesi1 !== undefined) {
        cleanPatch.tanggal_mulai_sesi1 = patch.tanggal_mulai_sesi1;
      }
      if (patch.nama_tutor !== undefined) cleanPatch.nama_tutor = patch.nama_tutor?.trim() || null;
      if (patch.link_elearning !== undefined) {
        cleanPatch.link_elearning = patch.link_elearning?.trim() || null;
      }
      if (patch.link_drive !== undefined) cleanPatch.link_drive = patch.link_drive?.trim() || null;
      if (patch.simulasi_uas !== undefined) cleanPatch.simulasi_uas = patch.simulasi_uas;

      if (!client) {
        const store = readLocalStore();
        const idx = store.courses.findIndex((c) => c.id === id);
        if (idx === -1) throw new Error('Mata kuliah tidak ditemukan.');
        store.courses[idx] = { ...store.courses[idx], ...cleanPatch } as Course;
        writeLocalStore(store);
        return store.courses[idx];
      }

      const userId = await getAuthenticatedUserId();
      const { data, error } = await client
        .from('courses')
        .update(cleanPatch)
        .eq('id', id)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw formatSupabaseError('Gagal memperbarui mata kuliah', error);
      return normalizeCourseRow(data as Record<string, unknown>);
    },

    async deleteCourse(id: string): Promise<void> {
      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        store.courses = store.courses.filter((c) => c.id !== id);
        store.activities = store.activities.filter((a) => a.course_id !== id);
        writeLocalStore(store);
        return;
      }

      const userId = await getAuthenticatedUserId();
      const { error } = await client
        .from('courses')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);
      if (error) throw formatSupabaseError('Gagal menghapus mata kuliah', error);
    },

    /**
     * Memanggil RPC PostgreSQL `generate_course_activities(p_course_id)` pada mode Supabase
     * atau generator lokal yang identik dan anti-duplikasi pada Mode Lokal.
     */
    async generateCourseActivities(courseId: string): Promise<number> {
      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        const courseIdx = store.courses.findIndex((c) => c.id === courseId);
        if (courseIdx === -1) throw new Error('Mata kuliah tidak ditemukan.');
        const course = store.courses[courseIdx];

        const existingCodes = new Set(
          store.activities
            .filter((a) => a.course_id === courseId)
            .map((a) => a.activity_code),
        );
        const drafts = generateActivitiesForCourse(course, existingCodes);
        const nowIso = new Date().toISOString();

        for (const draft of drafts) {
          store.activities.push({
            ...draft,
            id: generateId('act'),
            created_at: nowIso,
            updated_at: nowIso,
          });
        }

        store.courses[courseIdx] = {
          ...course,
          is_generated: true,
          updated_at: nowIso,
        };
        writeLocalStore(store);
        return drafts.length;
      }

      // Pastikan sesi terautentikasi sebelum memanggil RPC yang dilindungi RLS / auth.uid()
      await getAuthenticatedUserId();

      const { data, error } = await client.rpc('generate_course_activities', {
        p_course_id: courseId,
      });
      if (error) {
        throw formatSupabaseError('Gagal memanggil RPC generate_course_activities', error);
      }

      if (typeof data === 'number') return data;
      if (typeof data === 'string') return toNumber(data, 0);
      if (Array.isArray(data) && data.length > 0) {
        const first = data[0] as Record<string, unknown>;
        const val = first.generate_course_activities ?? Object.values(first)[0];
        return toNumber(val, 0);
      }
      return 0;
    },

    // =========================================================================
    // COURSE ACTIVITIES CRUD (`course_activities`) & SYNC LOGS (`calendar_sync_logs`)
    // =========================================================================
    async getActivitiesForSemester(semesterId: string): Promise<CourseActivity[]> {
      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        const courseIds = new Set(
          store.courses.filter((c) => c.semester_id === semesterId).map((c) => c.id),
        );
        return store.activities.filter((a) => courseIds.has(a.course_id));
      }

      const userId = await getAuthenticatedUserId();
      const courses = await this.getCourses(semesterId);
      const courseIds = courses.map((c) => c.id);
      if (courseIds.length === 0) return [];

      const { data, error } = await client
        .from('course_activities')
        .select('*')
        .eq('user_id', userId)
        .in('course_id', courseIds)
        .order('sesi_ke', { ascending: true })
        .order('deadline', { ascending: true });
      if (error) throw formatSupabaseError('Gagal memuat aktivitas mata kuliah', error);
      return ((data ?? []) as Record<string, unknown>[]).map(normalizeActivityRow);
    },

    async getActivitiesForCourse(courseId: string): Promise<CourseActivity[]> {
      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        return store.activities
          .filter((a) => a.course_id === courseId)
          .sort((a, b) => a.sesi_ke - b.sesi_ke);
      }

      const userId = await getAuthenticatedUserId();
      const { data, error } = await client
        .from('course_activities')
        .select('*')
        .eq('user_id', userId)
        .eq('course_id', courseId)
        .order('sesi_ke', { ascending: true })
        .order('activity_code', { ascending: true });
      if (error) throw formatSupabaseError('Gagal memuat aktivitas sesi mata kuliah', error);
      return ((data ?? []) as Record<string, unknown>[]).map(normalizeActivityRow);
    },

    async updateActivity(
      activityId: string,
      patch: ActivityUpdateInput,
    ): Promise<CourseActivity> {
      const client = resolveClient();
      const nowIso = new Date().toISOString();

      if (!client) {
        const store = readLocalStore();
        const idx = store.activities.findIndex((a) => a.id === activityId);
        if (idx === -1) throw new Error('Aktivitas tidak ditemukan.');
        const prev = store.activities[idx];

        let nextSyncStatus = patch.calendar_sync_status ?? prev.calendar_sync_status;
        if (
          patch.calendar_sync_status === undefined &&
          prev.calendar_sync_status === 'synced' &&
          ((patch.deadline !== undefined && patch.deadline !== prev.deadline) ||
            (patch.status !== undefined && patch.status !== prev.status) ||
            (patch.topik_modul !== undefined && patch.topik_modul !== prev.topik_modul))
        ) {
          nextSyncStatus = 'needs_update';
        }

        const updated: CourseActivity = {
          ...prev,
          ...patch,
          calendar_sync_status: nextSyncStatus,
          updated_at: nowIso,
        };
        store.activities[idx] = updated;

        if (patch.status === 'Selesai' && prev.status !== 'Selesai' && prev.is_calendar_eligible) {
          store.syncLogs.unshift({
            id: generateId('log'),
            user_id: DEMO_USER_ID,
            activity_id: activityId,
            action: 'mark_completed_disable_alarm',
            provider: 'calendar_status',
            status_code: 200,
            message:
              'Status berubah ke Selesai — label kalender diperbarui ke [SELESAI] dan VALARM dinonaktifkan.',
            created_at: nowIso,
          });
        }

        writeLocalStore(store);
        return updated;
      }

      const userId = await getAuthenticatedUserId();
      const { data: prevData } = await client
        .from('course_activities')
        .select('calendar_sync_status, deadline, status, topik_modul, is_calendar_eligible')
        .eq('id', activityId)
        .eq('user_id', userId)
        .single();

      const updatePayload: Record<string, unknown> = {
        ...patch,
        updated_at: nowIso,
      };

      if (
        prevData &&
        patch.calendar_sync_status === undefined &&
        prevData.calendar_sync_status === 'synced' &&
        ((patch.deadline !== undefined && patch.deadline !== prevData.deadline) ||
          (patch.status !== undefined && patch.status !== prevData.status) ||
          (patch.topik_modul !== undefined && patch.topik_modul !== prevData.topik_modul))
      ) {
        updatePayload.calendar_sync_status = 'needs_update';
      }

      const { data, error } = await client
        .from('course_activities')
        .update(updatePayload)
        .eq('id', activityId)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw formatSupabaseError('Gagal memperbarui aktivitas', error);

      if (
        prevData &&
        patch.status === 'Selesai' &&
        prevData.status !== 'Selesai' &&
        prevData.is_calendar_eligible
      ) {
        await client.from('calendar_sync_logs').insert({
          user_id: userId,
          activity_id: activityId,
          action: 'mark_completed_disable_alarm',
          provider: 'calendar_status',
          status_code: 200,
          message: 'Status Selesai — prefix [SELESAI] aktif dan reminder dinonaktifkan.',
        });
      }

      return normalizeActivityRow(data as Record<string, unknown>);
    },

    async deleteActivity(activityId: string): Promise<void> {
      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        store.activities = store.activities.filter((a) => a.id !== activityId);
        writeLocalStore(store);
        return;
      }

      const userId = await getAuthenticatedUserId();
      const { error } = await client
        .from('course_activities')
        .delete()
        .eq('id', activityId)
        .eq('user_id', userId);
      if (error) throw formatSupabaseError('Gagal menghapus aktivitas', error);
    },

    async recordCalendarSync(
      activityIds: string[],
      provider: 'google_calendar_link' | 'ics_download',
      action: string,
      message: string,
    ): Promise<void> {
      if (activityIds.length === 0) return;
      const nowIso = new Date().toISOString();
      const client = resolveClient();

      if (!client) {
        const store = readLocalStore();
        const idSet = new Set(activityIds);
        store.activities = store.activities.map((a) =>
          idSet.has(a.id)
            ? {
                ...a,
                calendar_sync_status: 'synced',
                last_synced_at: nowIso,
                updated_at: nowIso,
              }
            : a,
        );
        for (const activityId of activityIds) {
          store.syncLogs.unshift({
            id: generateId('log'),
            user_id: DEMO_USER_ID,
            activity_id: activityId,
            action,
            provider,
            status_code: 200,
            message,
            created_at: nowIso,
          });
        }
        store.syncLogs = store.syncLogs.slice(0, 100);
        writeLocalStore(store);
        return;
      }

      const userId = await getAuthenticatedUserId();
      const { error: updateErr } = await client
        .from('course_activities')
        .update({
          calendar_sync_status: 'synced',
          last_synced_at: nowIso,
          updated_at: nowIso,
        })
        .in('id', activityIds)
        .eq('user_id', userId);
      if (updateErr) throw formatSupabaseError('Gagal memperbarui status sinkronisasi', updateErr);

      const logRows = activityIds.map((activity_id) => ({
        user_id: userId,
        activity_id,
        action,
        provider,
        status_code: 200,
        message,
      }));
      const { error: logErr } = await client.from('calendar_sync_logs').insert(logRows);
      if (logErr) throw formatSupabaseError('Gagal mencatat log kalender', logErr);
    },

    async getSyncLogs(limit = 20): Promise<CalendarSyncLog[]> {
      const client = resolveClient();
      if (!client) {
        const store = readLocalStore();
        return store.syncLogs.slice(0, limit);
      }

      const userId = await getAuthenticatedUserId();
      const { data, error } = await client
        .from('calendar_sync_logs')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw formatSupabaseError('Gagal memuat riwayat sinkronisasi', error);
      return (data ?? []) as CalendarSyncLog[];
    },

    resetLocalDemoData(): void {
      const fresh = buildInitialDemoStore();
      writeLocalStore(fresh);
      try {
        window.localStorage.removeItem(PROFILE_STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
    },
  };
}

export const dataService = createDataService(getSupabaseClient);
