import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Course, CourseInput, UtScheme } from '../types/database';
import {
  getSchemeWeights,
  UT_SCHEMES,
  validateCourseInput,
  type CourseValidationErrors,
} from '../utils/utRules';

interface CourseFormModalProps {
  open: boolean;
  semesterId: string;
  editingCourse: Course | null;
  onClose: () => void;
  onSubmit: (input: CourseInput, courseId?: string) => Promise<void>;
}

function getTodayYmd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function CourseFormModal({
  open,
  semesterId,
  editingCourse,
  onClose,
  onSubmit,
}: CourseFormModalProps) {
  const [kodeMk, setKodeMk] = useState('');
  const [namaMk, setNamaMk] = useState('');
  const [sks, setSks] = useState('3');
  const [skema, setSkema] = useState<UtScheme>('Tuton');
  const [tanggalMulai, setTanggalMulai] = useState(getTodayYmd());
  const [namaTutor, setNamaTutor] = useState('');
  const [linkElearning, setLinkElearning] = useState('');
  const [linkDrive, setLinkDrive] = useState('');
  const [simulasiUas, setSimulasiUas] = useState('75');
  const [errors, setErrors] = useState<CourseValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingCourse) {
      setKodeMk(editingCourse.kode_mk);
      setNamaMk(editingCourse.nama_mk);
      setSks(String(editingCourse.sks));
      setSkema(editingCourse.skema);
      setTanggalMulai(editingCourse.tanggal_mulai_sesi1);
      setNamaTutor(editingCourse.nama_tutor ?? '');
      setLinkElearning(editingCourse.link_elearning ?? '');
      setLinkDrive(editingCourse.link_drive ?? '');
      setSimulasiUas(String(editingCourse.simulasi_uas));
    } else {
      setKodeMk('');
      setNamaMk('');
      setSks('3');
      setSkema('Tuton');
      setTanggalMulai(getTodayYmd());
      setNamaTutor('');
      setLinkElearning('');
      setLinkDrive('');
      setSimulasiUas('75');
    }
    setErrors({});
    setSubmitError(null);
  }, [open, editingCourse]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const schemeInfo = getSchemeWeights(skema);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const payload: CourseInput = {
      semester_id: semesterId,
      kode_mk: kodeMk.trim().toUpperCase(),
      nama_mk: namaMk.trim(),
      sks: Number(sks),
      skema,
      tanggal_mulai_sesi1: tanggalMulai,
      nama_tutor: namaTutor.trim() || null,
      link_elearning: linkElearning.trim() || null,
      link_drive: linkDrive.trim() || null,
      simulasi_uas: Number(simulasiUas),
    };

    const validationErrors = validateCourseInput(payload);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setBusy(true);
    try {
      await onSubmit(payload, editingCourse?.id);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan mata kuliah.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-xl bg-zinc-950 border border-white/10 p-6 shadow-2xl my-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2 id="course-form-title" className="text-base font-semibold text-zinc-100">
              {editingCourse ? `Edit Mata Kuliah · ${editingCourse.kode_mk}` : 'Tambah Mata Kuliah Non-SIPAS'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Lengkapi informasi resmi UT untuk perhitungan bobot nilai dan generator sesi otomatis.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup form mata kuliah"
            className="p-1.5 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitError && (
          <div
            role="alert"
            className="mt-4 rounded-lg bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300"
          >
            {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="course-kode" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Kode MK <span className="text-rose-400">*</span>
              </label>
              <input
                id="course-kode"
                type="text"
                value={kodeMk}
                onChange={(e) => setKodeMk(e.target.value.toUpperCase())}
                placeholder="MSIM4301"
                className="w-full rounded-lg bg-zinc-900 border border-white/10 px-3 py-2 text-sm font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
              />
              {errors.kode_mk && (
                <p role="alert" className="text-xs text-rose-400 mt-1">
                  {errors.kode_mk}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="course-nama" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Nama Mata Kuliah <span className="text-rose-400">*</span>
              </label>
              <input
                id="course-nama"
                type="text"
                value={namaMk}
                onChange={(e) => setNamaMk(e.target.value)}
                placeholder="Sistem Informasi Manajemen"
                className="w-full rounded-lg bg-zinc-900 border border-white/10 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
              />
              {errors.nama_mk && (
                <p role="alert" className="text-xs text-rose-400 mt-1">
                  {errors.nama_mk}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="course-sks" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Bobot SKS (1–6) <span className="text-rose-400">*</span>
              </label>
              <input
                id="course-sks"
                type="number"
                min={1}
                max={6}
                step={1}
                value={sks}
                onChange={(e) => setSks(e.target.value)}
                className="w-full rounded-lg bg-zinc-900 border border-white/10 px-3 py-2 text-sm font-mono tabular-nums text-zinc-100 focus:outline-none focus:border-sky-500"
              />
              {errors.sks && (
                <p role="alert" className="text-xs text-rose-400 mt-1">
                  {errors.sks}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="course-skema" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Skema Tutorial <span className="text-rose-400">*</span>
              </label>
              <select
                id="course-skema"
                value={skema}
                onChange={(e) => setSkema(e.target.value as UtScheme)}
                className="w-full rounded-lg bg-zinc-900 border border-white/10 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-sky-500"
              >
                {UT_SCHEMES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="course-start-date"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Mulai Sesi 1 <span className="text-rose-400">*</span>
              </label>
              <input
                id="course-start-date"
                type="date"
                value={tanggalMulai}
                onChange={(e) => setTanggalMulai(e.target.value)}
                className="w-full rounded-lg bg-zinc-900 border border-white/10 px-3 py-2 text-sm font-mono text-zinc-100 focus:outline-none focus:border-sky-500"
              />
              {errors.tanggal_mulai_sesi1 && (
                <p role="alert" className="text-xs text-rose-400 mt-1">
                  {errors.tanggal_mulai_sesi1}
                </p>
              )}
            </div>
          </div>

          <div className="rounded-lg bg-zinc-900/70 border border-white/10 px-3.5 py-2.5 text-xs text-zinc-300">
            <span className="font-semibold text-sky-400">Aturan Bobot {skema}:</span>{' '}
            {schemeInfo.breakdown}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="course-tutor" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Nama Tutor (Opsional)
              </label>
              <input
                id="course-tutor"
                type="text"
                value={namaTutor}
                onChange={(e) => setNamaTutor(e.target.value)}
                placeholder="Dr. Ahmad Fauzi, M.Si."
                className="w-full rounded-lg bg-zinc-900 border border-white/10 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label
                htmlFor="course-simulasi-uas"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Target / Simulasi UAS (0–100)
              </label>
              <input
                id="course-simulasi-uas"
                type="number"
                min={0}
                max={100}
                step={1}
                value={simulasiUas}
                onChange={(e) => setSimulasiUas(e.target.value)}
                className="w-full rounded-lg bg-zinc-900 border border-white/10 px-3 py-2 text-sm font-mono tabular-nums text-zinc-100 focus:outline-none focus:border-sky-500"
              />
              {errors.simulasi_uas && (
                <p role="alert" className="text-xs text-rose-400 mt-1">
                  {errors.simulasi_uas}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="course-elearning"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Link E-Learning UT (Opsional)
              </label>
              <input
                id="course-elearning"
                type="url"
                value={linkElearning}
                onChange={(e) => setLinkElearning(e.target.value)}
                placeholder="https://elearning.ut.ac.id/..."
                className="w-full rounded-lg bg-zinc-900 border border-white/10 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
              />
              {errors.link_elearning && (
                <p role="alert" className="text-xs text-rose-400 mt-1">
                  {errors.link_elearning}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="course-drive" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Link Folder Google Drive (Opsional)
              </label>
              <input
                id="course-drive"
                type="url"
                value={linkDrive}
                onChange={(e) => setLinkDrive(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full rounded-lg bg-zinc-900 border border-white/10 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
              />
              {errors.link_drive && (
                <p role="alert" className="text-xs text-rose-400 mt-1">
                  {errors.link_drive}
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-zinc-300 bg-zinc-900 border border-white/10 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-semibold text-zinc-950 bg-sky-500 hover:bg-sky-400 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {busy
                ? 'Menyimpan...'
                : editingCourse
                  ? 'Simpan Perubahan'
                  : 'Simpan Mata Kuliah'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
