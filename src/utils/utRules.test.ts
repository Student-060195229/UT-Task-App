import test from 'node:test';
import assert from 'node:assert/strict';
import type { Course, CourseActivity } from '../types/database';
import {
  calculateCourseGradeSummary,
  calculateEstimatedIps,
  calculateRequiredUasForTarget,
  convertScoreToGrade,
  generateActivitiesForCourse,
  getDeadlineUrgency,
  getProfileInitials,
  normalizeUserProfile,
  resolveAuthEmail,
  sanitizeCampusNimInput,
  validateCourseInput,
  validatePasswordChange,
  validateScoreInput,
  validateUserProfileInput,
} from './utRules';
import {
  buildCalendarEventTitle,
  buildGoogleCalendarUrl,
  generateIcsContent,
  getValarmTriggers,
} from './calendarExport';

function makeCourse(overrides: Partial<Course> = {}): Course {
  return {
    id: 'course-1',
    user_id: 'user-1',
    semester_id: 'sem-1',
    kode_mk: 'MKWU4108',
    nama_mk: 'Bahasa Indonesia',
    sks: 3,
    skema: 'Tuton',
    tanggal_mulai_sesi1: '2026-10-05',
    nama_tutor: 'Dr. Ratna Sari',
    link_elearning: 'https://elearning.ut.ac.id',
    link_drive: 'https://drive.google.com',
    simulasi_uas: 80,
    is_generated: true,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    ...overrides,
  };
}

function makeActivity(overrides: Partial<CourseActivity> = {}): CourseActivity {
  return {
    id: 'act-1',
    user_id: 'user-1',
    course_id: 'course-1',
    activity_code: 'MKWU4108_S1_DISKUSI',
    sesi_ke: 1,
    tahap_label: 'Sesi 1',
    topik_modul: 'Forum Diskusi 1',
    kategori: 'Diskusi',
    deskripsi_checklist: 'Jawab dengan sumber BMP',
    deadline: '2026-10-11T23:59:00+07:00',
    status: 'Belum',
    skor: null,
    link_jawaban: null,
    catatan_tutor: null,
    is_calendar_eligible: true,
    calendar_event_id: null,
    calendar_sync_status: 'not_synced',
    last_synced_at: null,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    ...overrides,
  };
}

test('convertScoreToGrade follows official UT grade boundaries', () => {
  assert.equal(convertScoreToGrade(80), 'A');
  assert.equal(convertScoreToGrade(79.99), 'A-');
  assert.equal(convertScoreToGrade(75), 'A-');
  assert.equal(convertScoreToGrade(70), 'B+');
  assert.equal(convertScoreToGrade(65), 'B');
  assert.equal(convertScoreToGrade(60), 'B-');
  assert.equal(convertScoreToGrade(55), 'C+');
  assert.equal(convertScoreToGrade(50), 'C');
  assert.equal(convertScoreToGrade(40), 'D');
  assert.equal(convertScoreToGrade(39.99), 'E');
  assert.equal(convertScoreToGrade(0), 'E');
});

test('Tuton grade calculation computes 30% tutorial + 70% UAS and enforces UAS < 30 rule', () => {
  const course = makeCourse({ skema: 'Tuton', simulasi_uas: 80 });
  const activities: CourseActivity[] = [
    makeActivity({ id: 'k1', kategori: 'Kehadiran', skor: 100, is_calendar_eligible: false, status: 'Selesai' }),
    makeActivity({ id: 'd1', kategori: 'Diskusi', skor: 90, is_calendar_eligible: true, status: 'Selesai' }),
    makeActivity({ id: 't1', kategori: 'Tugas Wajib', skor: 80, is_calendar_eligible: true, status: 'Selesai' }),
  ];

  // Tutorial = 100*0.2 + 90*0.3 + 80*0.5 = 20 + 27 + 40 = 87
  // NA = 87*0.3 + 80*0.7 = 26.1 + 56 = 82.1 -> Grade A
  const summary = calculateCourseGradeSummary(course, activities);
  assert.equal(summary.nilai_tutorial, 87);
  assert.equal(summary.is_uas_eligible, true);
  assert.equal(summary.prediksi_na, 82.1);
  assert.equal(summary.grade_prediksi, 'A');

  // UAS < 30: tutorial contribution drops to 0, NA = simulasi_uas
  const failedUas = calculateCourseGradeSummary({ ...course, simulasi_uas: 29 }, activities);
  assert.equal(failedUas.is_uas_eligible, false);
  assert.equal(failedUas.prediksi_na, 29);
  assert.equal(failedUas.grade_prediksi, 'E');
});

test('Tuton + Praktikum averages Tugas Wajib and Praktikum together for 50% weight', () => {
  const course = makeCourse({ skema: 'Tuton + Praktikum', simulasi_uas: 70 });
  const activities: CourseActivity[] = [
    makeActivity({ id: 'k1', kategori: 'Kehadiran', skor: 100, is_calendar_eligible: false }),
    makeActivity({ id: 'd1', kategori: 'Diskusi', skor: 80, is_calendar_eligible: true }),
    makeActivity({ id: 't1', kategori: 'Tugas Wajib', skor: 90, is_calendar_eligible: true }),
    makeActivity({ id: 'p1', kategori: 'Praktikum', skor: 70, is_calendar_eligible: true }),
  ];

  // avg_tugas_praktik = (90 + 70)/2 = 80
  // tutorial = 100*0.2 + 80*0.3 + 80*0.5 = 20 + 24 + 40 = 84
  // NA = 84*0.3 + 70*0.7 = 25.2 + 49 = 74.2 -> B+
  const summary = calculateCourseGradeSummary(course, activities);
  assert.equal(summary.avg_tugas_praktik, 80);
  assert.equal(summary.nilai_tutorial, 84);
  assert.equal(summary.prediksi_na, 74.2);
  assert.equal(summary.grade_prediksi, 'B+');
});

test('Tuweb (50/50) and TMK (20/80) grade calculations match UT official weights', () => {
  const tuwebCourse = makeCourse({ skema: 'Tuweb', simulasi_uas: 60 });
  const tuwebActs: CourseActivity[] = [
    makeActivity({ id: 'k1', kategori: 'Kehadiran', skor: 100, is_calendar_eligible: false }),
    makeActivity({ id: 't1', kategori: 'Tugas Wajib', skor: 80, is_calendar_eligible: true }),
  ];
  // tutorial = 100*0.3 + 80*0.7 = 30 + 56 = 86; NA = 86*0.5 + 60*0.5 = 73 -> B+
  const tuwebSummary = calculateCourseGradeSummary(tuwebCourse, tuwebActs);
  assert.equal(tuwebSummary.nilai_tutorial, 86);
  assert.equal(tuwebSummary.prediksi_na, 73);
  assert.equal(tuwebSummary.grade_prediksi, 'B+');

  const tmkCourse = makeCourse({ skema: 'TMK', simulasi_uas: 75 });
  const tmkActs: CourseActivity[] = [
    makeActivity({ id: 'm1', kategori: 'TMK', skor: 90, is_calendar_eligible: true }),
    makeActivity({ id: 'm2', kategori: 'TMK', skor: 80, is_calendar_eligible: true }),
    makeActivity({ id: 'm3', kategori: 'TMK', skor: 100, is_calendar_eligible: true }),
  ];
  // avg_tmk = 90; NA = 90*0.2 + 75*0.8 = 18 + 60 = 78 -> A-
  const tmkSummary = calculateCourseGradeSummary(tmkCourse, tmkActs);
  assert.equal(tmkSummary.nilai_tutorial, 90);
  assert.equal(tmkSummary.prediksi_na, 78);
  assert.equal(tmkSummary.grade_prediksi, 'A-');
});

test('generateActivitiesForCourse creates exact activity counts per scheme and prevents duplicates', () => {
  // Tuton: 8*(Kehadiran+Inisiasi+Diskusi) + 3*Tugas + 1*UAS = 28
  const tutonSet = new Set<string>();
  const tutonDrafts = generateActivitiesForCourse(makeCourse({ skema: 'Tuton' }), tutonSet);
  assert.equal(tutonDrafts.length, 28);
  assert.equal(generateActivitiesForCourse(makeCourse({ skema: 'Tuton' }), tutonSet).length, 0);

  // Tuton + Praktikum: 28 + 3*Praktikum = 31
  const prakSet = new Set<string>();
  const prakDrafts = generateActivitiesForCourse(
    makeCourse({ skema: 'Tuton + Praktikum', kode_mk: 'MSIM4404' }),
    prakSet,
  );
  assert.equal(prakDrafts.length, 31);

  // Tuweb: 8*Kehadiran + 3*Tugas + 1*UAS = 12
  const tuwebSet = new Set<string>();
  const tuwebDrafts = generateActivitiesForCourse(
    makeCourse({ skema: 'Tuweb', kode_mk: 'EKMA4111' }),
    tuwebSet,
  );
  assert.equal(tuwebDrafts.length, 12);

  // TMK: 3*TMK + 1*UAS = 4
  const tmkSet = new Set<string>();
  const tmkDrafts = generateActivitiesForCourse(
    makeCourse({ skema: 'TMK', kode_mk: 'ISIP4130' }),
    tmkSet,
  );
  assert.equal(tmkDrafts.length, 4);
});

test('getDeadlineUrgency flags TERLAMBAT, HARI INI, H-1..H-3 correctly', () => {
  const now = new Date('2026-11-20T10:00:00+07:00');

  assert.equal(getDeadlineUrgency('2026-11-19T23:59:00+07:00', 'Belum', now).label, 'TERLAMBAT');
  assert.equal(getDeadlineUrgency('2026-11-20T23:59:00+07:00', 'Draft', now).label, 'HARI INI');
  assert.equal(getDeadlineUrgency('2026-11-21T23:59:00+07:00', 'Belum', now).label, 'H-1');
  assert.equal(getDeadlineUrgency('2026-11-23T23:59:00+07:00', 'Belum', now).isUrgent, true);
  assert.equal(getDeadlineUrgency('2026-11-24T23:59:00+07:00', 'Belum', now).isUrgent, false);
  assert.equal(getDeadlineUrgency('2026-11-19T23:59:00+07:00', 'Selesai', now).isUrgent, false);
});

test('calendarExport sets prefixes, Google Calendar URL, and VALARM rules (disabled on Selesai)', () => {
  const course = makeCourse();
  const tugas = makeActivity({ kategori: 'Tugas Wajib', topik_modul: 'Tugas Wajib 1', status: 'Belum' });
  const selesai = makeActivity({ kategori: 'Tugas Wajib', topik_modul: 'Tugas Wajib 1', status: 'Selesai' });

  assert.match(buildCalendarEventTitle(tugas, course), /^🚨 \[TUGAS UT\] MKWU4108/);
  assert.match(buildCalendarEventTitle(selesai, course), /^✅ \[SELESAI\] MKWU4108/);

  assert.deepEqual(getValarmTriggers('Tugas Wajib', 'Belum'), ['-P3D', '-P1D', '-PT3H']);
  assert.deepEqual(getValarmTriggers('TMK', 'Draft'), ['-P4D', '-P2D', '-PT6H']);
  assert.deepEqual(getValarmTriggers('Diskusi', 'Belum'), ['-P1D', '-PT4H']);
  assert.deepEqual(getValarmTriggers('UAS', 'Belum'), ['-P7D', '-P2D', '-PT2H']);
  assert.deepEqual(getValarmTriggers('Tugas Wajib', 'Selesai'), []);

  const url = buildGoogleCalendarUrl(tugas, course);
  assert.ok(url.startsWith('https://calendar.google.com/calendar/render?'));
  assert.ok(url.includes('ctz=Asia%2FJakarta'));

  const icsActive = generateIcsContent([{ activity: tugas, course }]);
  assert.ok(icsActive.includes('BEGIN:VCALENDAR'));
  assert.ok(icsActive.includes('TRIGGER:-P3D'));
  assert.ok(icsActive.includes('TRIGGER:-PT3H'));

  const icsDone = generateIcsContent([{ activity: selesai, course }]);
  assert.ok(icsDone.includes('STATUS:COMPLETED'));
  assert.ok(!icsDone.includes('BEGIN:VALARM'));
});

test('form validation rejects invalid SKS, score bounds, and empty fields', () => {
  const invalidCourse = validateCourseInput({
    semester_id: 'sem-1',
    kode_mk: '',
    nama_mk: '',
    sks: 9,
    skema: 'Tuton',
    tanggal_mulai_sesi1: '',
    nama_tutor: null,
    link_elearning: 'not-a-url',
    link_drive: null,
    simulasi_uas: 120,
  });
  assert.ok(invalidCourse.kode_mk);
  assert.ok(invalidCourse.nama_mk);
  assert.ok(invalidCourse.sks);
  assert.ok(invalidCourse.tanggal_mulai_sesi1);
  assert.ok(invalidCourse.simulasi_uas);
  assert.ok(invalidCourse.link_elearning);

  assert.equal(validateScoreInput('95').valid, true);
  assert.equal(validateScoreInput('').valid, true);
  assert.equal(validateScoreInput('105').valid, false);
  assert.equal(validateScoreInput('-2').valid, false);
  assert.equal(validateScoreInput('abc').valid, false);
});

test('calculateEstimatedIps and calculateRequiredUasForTarget compute accurate UT projections', () => {
  const s1 = calculateCourseGradeSummary(makeCourse({ sks: 3, simulasi_uas: 85 }), [
    makeActivity({ id: 'k1', kategori: 'Kehadiran', skor: 100, is_calendar_eligible: false }),
    makeActivity({ id: 'd1', kategori: 'Diskusi', skor: 90 }),
    makeActivity({ id: 't1', kategori: 'Tugas Wajib', skor: 90 }),
  ]); // Grade A (4.0)
  const s2 = calculateCourseGradeSummary(makeCourse({ id: 'c2', sks: 3, simulasi_uas: 65 }), [
    makeActivity({ id: 'k2', course_id: 'c2', kategori: 'Kehadiran', skor: 100, is_calendar_eligible: false }),
    makeActivity({ id: 'd2', course_id: 'c2', kategori: 'Diskusi', skor: 70 }),
    makeActivity({ id: 't2', course_id: 'c2', kategori: 'Tugas Wajib', skor: 70 }),
  ]); // Tutorial 76, NA = 76*0.3 + 65*0.7 = 68.3 -> B (3.0)

  assert.equal(calculateEstimatedIps([s1, s2]), 3.5);

  // Tuton tutorial = 90 -> target NA 80 => (80 - 27) / 0.7 = 75.71 -> ceil = 76
  assert.deepEqual(calculateRequiredUasForTarget('Tuton', 90, 80), {
    requiredUas: 76,
    achievable: true,
  });
  // Even with high tutorial, minimum UAS is always 30 due to UT rule
  assert.deepEqual(calculateRequiredUasForTarget('Tuweb', 100, 50), {
    requiredUas: 30,
    achievable: true,
  });
  // Tuton tutorial = 0 -> target NA 80 => 80 / 0.7 = 114.2 -> unachievable
  assert.deepEqual(calculateRequiredUasForTarget('Tuton', 0, 80), {
    requiredUas: 100,
    achievable: false,
  });
});

test('profile helpers normalize metadata, generate initials, and validate inputs', () => {
  const normalized = normalizeUserProfile({
    full_name: '  Nadia Pratiwi  ',
    nim: '048123456',
    prodi: 'S1 Sistem Informasi',
    upbjj: 'UT Jakarta',
    target_ips: '3.75',
    portal_elearning_url: 'https://elearning.ut.ac.id',
  });
  assert.equal(normalized.full_name, 'Nadia Pratiwi');
  assert.equal(normalized.target_ips, 3.75);

  const fallback = normalizeUserProfile({ target_ips: 9.9 });
  assert.equal(fallback.target_ips, 3.5);
  assert.equal(fallback.portal_elearning_url, 'https://elearning.ut.ac.id');

  assert.equal(getProfileInitials('Nadia Pratiwi', 'nadia@ut.ac.id'), 'NP');
  assert.equal(getProfileInitials('Budi', 'budi@ut.ac.id'), 'BU');
  assert.equal(getProfileInitials('', 'akang.munggiz@gmail.com'), 'AK');

  const invalidProfile = validateUserProfileInput({
    full_name: 'Nadia',
    nim: '1234',
    prodi: 'S1 Manajemen',
    upbjj: 'UT Bandung',
    target_ips: 4.5,
    portal_elearning_url: 'ftp://invalid',
  });
  assert.ok(invalidProfile.nim);
  assert.ok(invalidProfile.target_ips);
  assert.ok(invalidProfile.portal_elearning_url);

  const validProfile = validateUserProfileInput({
    full_name: 'Nadia Pratiwi',
    nim: '048123456',
    prodi: 'S1 Sistem Informasi',
    upbjj: 'UT Jakarta',
    target_ips: 3.65,
    portal_elearning_url: 'https://elearning.ut.ac.id',
  });
  assert.deepEqual(validProfile, {});

  assert.equal(validatePasswordChange('12345', '12345').valid, false);
  assert.equal(validatePasswordChange('secret123', 'secret456').valid, false);
  assert.equal(validatePasswordChange('secret123', 'secret123').valid, true);
});

test('resolveAuthEmail enforces @ecampus.ut.ac.id from NIM and strict @gmail.com for personal email', () => {
  assert.equal(sanitizeCampusNimInput('048123456@ecampus.ut.ac.id'), '048123456');
  assert.equal(sanitizeCampusNimInput(' 048-123-456 '), '048123456');

  const campusOk = resolveAuthEmail('campus', '048123456');
  assert.equal(campusOk.valid, true);
  assert.equal(campusOk.email, '048123456@ecampus.ut.ac.id');
  assert.equal(campusOk.nim, '048123456');

  const campusPasted = resolveAuthEmail('campus', '048123456@ecampus.ut.ac.id');
  assert.equal(campusPasted.valid, true);
  assert.equal(campusPasted.email, '048123456@ecampus.ut.ac.id');

  assert.equal(resolveAuthEmail('campus', '').valid, false);
  assert.equal(resolveAuthEmail('campus', '1234').valid, false);
  assert.equal(resolveAuthEmail('campus', 'budi12345').valid, false);

  const gmailOk = resolveAuthEmail('gmail', 'Mahasiswa.UT@GMAIL.COM');
  assert.equal(gmailOk.valid, true);
  assert.equal(gmailOk.email, 'mahasiswa.ut@gmail.com');

  assert.equal(resolveAuthEmail('gmail', '').valid, false);
  assert.equal(resolveAuthEmail('gmail', 'user@yahoo.com').valid, false);
  assert.equal(resolveAuthEmail('gmail', '048123456@ecampus.ut.ac.id').valid, false);
  assert.equal(resolveAuthEmail('gmail', '.bad@gmail.com').valid, false);
  assert.equal(resolveAuthEmail('gmail', 'bad..dot@gmail.com').valid, false);
});
