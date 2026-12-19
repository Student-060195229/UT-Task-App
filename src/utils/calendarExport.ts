import type { ActivityCategory, Course, CourseActivity, TaskStatus } from '../types/database';

/**
 * Prefix judul kalender resmi sesuai PRD:
 * - Selesai: ✅ [SELESAI]
 * - Tugas Wajib: 🚨 [TUGAS UT]
 * - Praktikum: 🟣 [PRAKTIKUM UT]
 * - TMK: 🟠 [TMK UT]
 * - UAS: 🎯 [UAS UT]
 * - Diskusi: 📘 [DISKUSI UT]
 */
export function getCalendarTitlePrefix(
  category: ActivityCategory,
  status: TaskStatus,
): string {
  if (status === 'Selesai') {
    return '✅ [SELESAI]';
  }
  switch (category) {
    case 'Tugas Wajib':
      return '🚨 [TUGAS UT]';
    case 'Praktikum':
      return '🟣 [PRAKTIKUM UT]';
    case 'TMK':
      return '🟠 [TMK UT]';
    case 'UAS':
      return '🎯 [UAS UT]';
    case 'Diskusi':
      return '📘 [DISKUSI UT]';
    default:
      return '📌 [UT]';
  }
}

/**
 * Aturan VALARM bertingkat sesuai bobot tugas.
 * Jika status === 'Selesai', reminder dinonaktifkan (array kosong).
 */
export function getValarmTriggers(
  category: ActivityCategory,
  status: TaskStatus,
): string[] {
  if (status === 'Selesai') {
    return [];
  }
  switch (category) {
    case 'Tugas Wajib':
    case 'Praktikum':
      return ['-P3D', '-P1D', '-PT3H'];
    case 'TMK':
      return ['-P4D', '-P2D', '-PT6H'];
    case 'Diskusi':
      return ['-P1D', '-PT4H'];
    case 'UAS':
      return ['-P7D', '-P2D', '-PT2H'];
    default:
      return ['-P1D'];
  }
}

export function buildCalendarEventTitle(activity: CourseActivity, course: Course): string {
  const prefix = getCalendarTitlePrefix(activity.kategori, activity.status);
  return `${prefix} ${course.kode_mk} — ${activity.topik_modul}`;
}

export function buildCalendarEventDescription(
  activity: CourseActivity,
  course: Course,
): string {
  const lines: string[] = [
    `Mata Kuliah: ${course.kode_mk} - ${course.nama_mk} (${course.sks} SKS · ${course.skema})`,
    `Tahap: ${activity.tahap_label} · Kategori: ${activity.kategori}`,
    `Status Saat Ini: ${activity.status}`,
  ];
  if (activity.deskripsi_checklist) {
    lines.push(`Checklist: ${activity.deskripsi_checklist}`);
  }
  if (course.link_elearning) {
    lines.push(`E-Learning UT: ${course.link_elearning}`);
  }
  if (course.link_drive) {
    lines.push(`Folder Drive: ${course.link_drive}`);
  }
  if (activity.status === 'Selesai') {
    lines.push('Catatan: Aktivitas sudah selesai; pengingat otomatis dinonaktifkan.');
  }
  return lines.join('\n');
}

function formatUtcIcsDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Menghasilkan deep link Google Calendar per aktivitas (tanpa OAuth server-side).
 */
export function buildGoogleCalendarUrl(activity: CourseActivity, course: Course): string {
  const title = buildCalendarEventTitle(activity, course);
  const details = buildCalendarEventDescription(activity, course);

  const endDate = activity.deadline ? new Date(activity.deadline) : new Date();
  const validEnd = Number.isNaN(endDate.getTime()) ? new Date() : endDate;
  const startDate = new Date(validEnd.getTime() - 60 * 60 * 1000); // 1-hour slot ending at deadline

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${formatUtcIcsDate(startDate)}/${formatUtcIcsDate(validEnd)}`,
    details,
    ctz: 'Asia/Jakarta',
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Menghasilkan file .ics standar RFC 5545 lengkap dengan VALARM bertingkat.
 */
export function generateIcsContent(
  items: Array<{ activity: CourseActivity; course: Course }>,
  now: Date = new Date(),
): string {
  const dtStamp = formatUtcIcsDate(now);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//UT Task & Grade OS//Universitas Terbuka Non-SIPAS//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:UT Task & Grade OS Deadlines',
    'X-WR-TIMEZONE:Asia/Jakarta',
  ];

  for (const { activity, course } of items) {
    if (!activity.deadline) continue;
    const endDate = new Date(activity.deadline);
    if (Number.isNaN(endDate.getTime())) continue;
    const startDate = new Date(endDate.getTime() - 60 * 60 * 1000);

    const summary = buildCalendarEventTitle(activity, course);
    const description = buildCalendarEventDescription(activity, course);
    const triggers = getValarmTriggers(activity.kategori, activity.status);
    const uid = `${activity.activity_code.toLowerCase()}-${activity.id}@ut-task-grade-os`;

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${escapeIcsText(uid)}`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART:${formatUtcIcsDate(startDate)}`);
    lines.push(`DTEND:${formatUtcIcsDate(endDate)}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
    lines.push(`CATEGORIES:${escapeIcsText(activity.kategori)}`);
    lines.push(`STATUS:${activity.status === 'Selesai' ? 'COMPLETED' : 'CONFIRMED'}`);

    for (const trigger of triggers) {
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(`TRIGGER:${trigger}`);
      lines.push(`DESCRIPTION:${escapeIcsText(`Pengingat tenggat: ${summary}`)}`);
      lines.push('END:VALARM');
    }

    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function downloadIcsFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
