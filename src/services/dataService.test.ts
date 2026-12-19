import test from 'node:test';
import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizeSupabaseUrl } from '../lib/supabase';
import {
  createDataService,
  normalizeActivityRow,
  normalizeCourseRow,
  normalizeGradeSummaryRow,
} from './dataService';

test('normalizeSupabaseUrl strips mistakenly appended /rest/v1, /auth/v1, slashes, and quotes', () => {
  assert.equal(
    normalizeSupabaseUrl('https://demo.supabase.co/rest/v1'),
    'https://demo.supabase.co',
  );
  assert.equal(
    normalizeSupabaseUrl('https://demo.supabase.co/rest/v1/'),
    'https://demo.supabase.co',
  );
  assert.equal(
    normalizeSupabaseUrl('"https://demo.supabase.co/auth/v1/"'),
    'https://demo.supabase.co',
  );
  assert.equal(
    normalizeSupabaseUrl('https://demo.supabase.co/'),
    'https://demo.supabase.co',
  );
  assert.equal(
    normalizeSupabaseUrl('https://proxy.example.com/sb/rest/v1'),
    'https://proxy.example.com/sb',
  );
  assert.equal(normalizeSupabaseUrl(''), '');
});

interface RecordedCall {
  kind: 'from' | 'rpc' | 'auth';
  target: string;
  op: string;
  args: unknown[];
}

function createMockSupabase(handlers: {
  from?: (table: string) => unknown;
  rpc?: (fn: string, params: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
  userId?: string;
}) {
  const calls: RecordedCall[] = [];
  const userId = handlers.userId ?? 'user-supabase-123';

  const makeChain = (table: string, response: { data: unknown; error: unknown }) => {
    const chain: Record<string, unknown> = {};
    const methods = ['select', 'insert', 'update', 'delete', 'eq', 'in', 'order', 'limit'];
    for (const m of methods) {
      chain[m] = (...args: unknown[]) => {
        calls.push({ kind: 'from', target: table, op: m, args });
        return chain;
      };
    }
    chain.single = async () => {
      calls.push({ kind: 'from', target: table, op: 'single', args: [] });
      return response;
    };
    chain.then = (resolve: (val: unknown) => unknown, reject?: (err: unknown) => unknown) =>
      Promise.resolve(response).then(resolve, reject);
    return chain;
  };

  const mockClient = {
    auth: {
      async getSession() {
        calls.push({ kind: 'auth', target: 'auth', op: 'getSession', args: [] });
        return {
          data: {
            session: {
              user: { id: userId, email: 'mahasiswa@ecampus.ut.ac.id' },
            },
          },
          error: null,
        };
      },
      async getUser() {
        calls.push({ kind: 'auth', target: 'auth', op: 'getUser', args: [] });
        return {
          data: { user: { id: userId, email: 'mahasiswa@ecampus.ut.ac.id' } },
          error: null,
        };
      },
      async signInWithPassword(creds: { email: string; password: string }) {
        calls.push({ kind: 'auth', target: 'auth', op: 'signInWithPassword', args: [creds] });
        return {
          data: { user: { id: userId, email: creds.email } },
          error: null,
        };
      },
      async signUp(creds: { email: string; password: string }) {
        calls.push({ kind: 'auth', target: 'auth', op: 'signUp', args: [creds] });
        return { data: { session: null, user: { id: userId, email: creds.email } }, error: null };
      },
      async signOut() {
        calls.push({ kind: 'auth', target: 'auth', op: 'signOut', args: [] });
        return { error: null };
      },
      async updateUser(attrs: { data?: Record<string, unknown>; password?: string }) {
        calls.push({ kind: 'auth', target: 'auth', op: 'updateUser', args: [attrs] });
        return {
          data: {
            user: {
              id: userId,
              email: 'mahasiswa@ecampus.ut.ac.id',
              user_metadata: attrs.data ?? {},
            },
          },
          error: null,
        };
      },
      onAuthStateChange() {
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
    from(table: string) {
      if (handlers.from) {
        return handlers.from(table);
      }
      return makeChain(table, { data: [], error: null });
    },
    async rpc(fn: string, params: Record<string, unknown>) {
      calls.push({ kind: 'rpc', target: fn, op: 'rpc', args: [params] });
      if (handlers.rpc) {
        return handlers.rpc(fn, params);
      }
      return { data: 28, error: null };
    },
  };

  return {
    client: mockClient as unknown as SupabaseClient,
    calls,
    makeChain,
  };
}

test('normalizers coerce PostgreSQL numeric strings safely to JS numbers', () => {
  const course = normalizeCourseRow({
    id: 'c1',
    user_id: 'u1',
    semester_id: 's1',
    kode_mk: 'MKWU4108',
    nama_mk: 'Bahasa Indonesia',
    sks: '3',
    skema: 'Tuton',
    tanggal_mulai_sesi1: '2026-10-05',
    nama_tutor: null,
    link_elearning: null,
    link_drive: null,
    simulasi_uas: '78.50',
    is_generated: true,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
  });
  assert.equal(course.sks, 3);
  assert.equal(course.simulasi_uas, 78.5);

  const act = normalizeActivityRow({
    id: 'a1',
    user_id: 'u1',
    course_id: 'c1',
    activity_code: 'MKWU4108_S1_DISKUSI',
    sesi_ke: '1',
    tahap_label: 'Sesi 1',
    topik_modul: 'Diskusi 1',
    kategori: 'Diskusi',
    deskripsi_checklist: null,
    deadline: '2026-10-11T23:59:00+07:00',
    status: 'Selesai',
    skor: '92.50',
    link_jawaban: null,
    catatan_tutor: null,
    is_calendar_eligible: true,
    calendar_event_id: null,
    calendar_sync_status: 'synced',
    last_synced_at: null,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
  });
  assert.equal(act.sesi_ke, 1);
  assert.equal(act.skor, 92.5);

  const summary = normalizeGradeSummaryRow({
    course_id: 'c1',
    user_id: 'u1',
    semester_id: 's1',
    kode_mk: 'MKWU4108',
    nama_mk: 'Bahasa Indonesia',
    sks: '3',
    skema: 'Tuton',
    total_deadline: '12',
    total_selesai: '6',
    progres_persen: '50.00',
    avg_kehadiran: '100.00',
    avg_diskusi: '88.50',
    avg_tugas_praktik: '85.00',
    avg_tmk: '0',
    nilai_tutorial: '89.05',
    simulasi_uas: '80.00',
    is_uas_eligible: true,
    prediksi_na: '82.72',
    grade_prediksi: 'A',
  });
  assert.equal(summary.nilai_tutorial, 89.05);
  assert.equal(summary.prediksi_na, 82.72);
  assert.equal(summary.progres_persen, 50);
  assert.equal(summary.is_uas_eligible, true);
  assert.equal(summary.grade_prediksi, 'A');
});

test('dataService calls Supabase RPC generate_course_activities with p_course_id', async () => {
  const mock = createMockSupabase({
    rpc: async (fn, params) => {
      assert.equal(fn, 'generate_course_activities');
      assert.deepEqual(params, { p_course_id: 'course-uuid-1' });
      return { data: 31, error: null };
    },
  });

  const svc = createDataService(() => mock.client);
  assert.equal(svc.isSupabaseMode(), true);
  const count = await svc.generateCourseActivities('course-uuid-1');
  assert.equal(count, 31);
  assert.ok(mock.calls.some((c) => c.kind === 'rpc' && c.target === 'generate_course_activities'));
});

test('dataService queries v_course_grade_summary scoped by auth user_id and semester_id', async () => {
  const mock = createMockSupabase({
    from(table) {
      assert.equal(table, 'v_course_grade_summary');
      return mock.makeChain(table, {
        data: [
          {
            course_id: 'c-1',
            user_id: 'user-supabase-123',
            semester_id: 'sem-1',
            kode_mk: 'MSIM4404',
            nama_mk: 'Keamanan Jaringan',
            sks: '3',
            skema: 'Tuton + Praktikum',
            total_deadline: '15',
            total_selesai: '9',
            progres_persen: '60.00',
            avg_kehadiran: '100',
            avg_diskusi: '90',
            avg_tugas_praktik: '88',
            avg_tmk: '0',
            nilai_tutorial: '91.00',
            simulasi_uas: '82',
            is_uas_eligible: true,
            prediksi_na: '84.70',
            grade_prediksi: 'A',
          },
        ],
        error: null,
      });
    },
  });

  const svc = createDataService(() => mock.client);
  const summaries = await svc.getCourseGradeSummaries('sem-1');

  assert.equal(summaries.length, 1);
  assert.equal(summaries[0].kode_mk, 'MSIM4404');
  assert.equal(summaries[0].prediksi_na, 84.7);
  assert.equal(summaries[0].nilai_tutorial, 91);
  assert.ok(
    mock.calls.some(
      (c) =>
        c.kind === 'from' &&
        c.target === 'v_course_grade_summary' &&
        c.op === 'eq' &&
        c.args[0] === 'user_id' &&
        c.args[1] === 'user-supabase-123',
    ),
  );
  assert.ok(
    mock.calls.some(
      (c) =>
        c.kind === 'from' &&
        c.target === 'v_course_grade_summary' &&
        c.op === 'eq' &&
        c.args[0] === 'semester_id' &&
        c.args[1] === 'sem-1',
    ),
  );
});

test('dataService Supabase Auth and CRUD operations bind user_id and log calendar sync', async () => {
  const mock = createMockSupabase({
    from(table) {
      if (table === 'courses') {
        return mock.makeChain(table, {
          data: {
            id: 'course-new',
            user_id: 'user-supabase-123',
            semester_id: 'sem-1',
            kode_mk: 'MSIM4301',
            nama_mk: 'Sistem Informasi Manajemen',
            sks: 3,
            skema: 'Tuweb',
            tanggal_mulai_sesi1: '2026-10-05',
            nama_tutor: 'Dr. Budi',
            link_elearning: null,
            link_drive: null,
            simulasi_uas: 80,
            is_generated: false,
            created_at: '2026-10-01T00:00:00Z',
            updated_at: '2026-10-01T00:00:00Z',
          },
          error: null,
        });
      }
      return mock.makeChain(table, { data: [], error: null });
    },
  });

  const svc = createDataService(() => mock.client);
  const sess = await svc.signIn('mahasiswa@ecampus.ut.ac.id', 'secret123');
  assert.equal(sess.mode, 'supabase');
  assert.equal(sess.id, 'user-supabase-123');

  const created = await svc.createCourse({
    semester_id: 'sem-1',
    kode_mk: 'msim4301',
    nama_mk: 'Sistem Informasi Manajemen',
    sks: 3,
    skema: 'Tuweb',
    tanggal_mulai_sesi1: '2026-10-05',
    nama_tutor: 'Dr. Budi',
    link_elearning: null,
    link_drive: null,
    simulasi_uas: 80,
  });
  assert.equal(created.kode_mk, 'MSIM4301');

  await svc.recordCalendarSync(
    ['act-1', 'act-2'],
    'ics_download',
    'export_ics_all',
    'Ekspor 2 aktivitas',
  );
  assert.ok(mock.calls.some((c) => c.target === 'course_activities' && c.op === 'update'));
  assert.ok(mock.calls.some((c) => c.target === 'calendar_sync_logs' && c.op === 'insert'));

  await svc.signUp('baru@ecampus.ut.ac.id', 'secret123');
  assert.ok(mock.calls.some((c) => c.kind === 'auth' && c.op === 'signUp'));

  await svc.signOut();
  assert.ok(mock.calls.some((c) => c.kind === 'auth' && c.op === 'signOut'));
});

test('dataService updates Supabase user profile metadata and password via auth.updateUser', async () => {
  const mock = createMockSupabase({});
  const svc = createDataService(() => mock.client);

  const updated = await svc.updateProfile({
    full_name: 'Nadia Pratiwi',
    nim: '048123456',
    prodi: 'S1 Sistem Informasi',
    upbjj: 'UT Jakarta',
    target_ips: 3.75,
    portal_elearning_url: 'https://elearning.ut.ac.id',
  });

  assert.equal(updated.profile.full_name, 'Nadia Pratiwi');
  assert.equal(updated.profile.nim, '048123456');
  assert.equal(updated.profile.target_ips, 3.75);
  assert.ok(
    mock.calls.some(
      (c) =>
        c.kind === 'auth' &&
        c.op === 'updateUser' &&
        Boolean((c.args[0] as { data?: Record<string, unknown> })?.data?.full_name === 'Nadia Pratiwi'),
    ),
  );

  await svc.updatePassword('newpassword123');
  assert.ok(
    mock.calls.some(
      (c) =>
        c.kind === 'auth' &&
        c.op === 'updateUser' &&
        (c.args[0] as { password?: string })?.password === 'newpassword123',
    ),
  );

  await assert.rejects(() => svc.updatePassword('123'), /minimal 6 karakter/i);

  await svc.signUp('048123456@ecampus.ut.ac.id', 'secret123', { nim: '048123456' });
  assert.ok(
    mock.calls.some(
      (c) =>
        c.kind === 'auth' &&
        c.op === 'signUp' &&
        (c.args[0] as { email?: string; options?: { data?: { nim?: string } } })?.options?.data
          ?.nim === '048123456',
    ),
  );
});
