import type {
  CalendarSyncLog,
  Course,
  CourseActivity,
  Semester,
} from '../types/database';

export interface LocalStoreState {
  semesters: Semester[];
  courses: Course[];
  activities: CourseActivity[];
  syncLogs: CalendarSyncLog[];
}

export const DEMO_USER_ID = '00000000-0000-0000-0000-000000000001';

/**
 * Menghasilkan state awal lokal yang bersih tanpa data contoh mata kuliah, tugas, atau log.
 */
export function buildInitialDemoStore(now: Date = new Date()): LocalStoreState {
  const nowIso = now.toISOString();
  const semId = 'sem-default-2026-2';

  const semesters: Semester[] = [
    {
      id: semId,
      user_id: DEMO_USER_ID,
      nama_semester: '2026/2027 Ganjil (2026.2)',
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  return {
    semesters,
    courses: [],
    activities: [],
    syncLogs: [],
  };
}
