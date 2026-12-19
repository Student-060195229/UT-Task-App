import { useEffect, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Semester } from '../types/database';

interface SemesterModalProps {
  open: boolean;
  semesters: Semester[];
  activeSemesterId: string | null;
  onClose: () => void;
  onCreate: (nama: string) => Promise<void>;
  onRename: (id: string, nama: string) => Promise<void>;
  onSelect: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function SemesterModal({
  open,
  semesters,
  activeSemesterId,
  onClose,
  onCreate,
  onRename,
  onSelect,
  onDelete,
}: SemesterModalProps) {
  const [newName, setNewName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setFormError('Nama semester wajib diisi (misal: 2026/2027 Genap (2027.1)).');
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      await onCreate(trimmed);
      setNewName('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal membuat semester.');
    } finally {
      setBusy(false);
    }
  };

  const handleRenameSubmit = async (id: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      setFormError('Nama semester tidak boleh kosong.');
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      await onRename(id, trimmed);
      setEditingId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal memperbarui semester.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="semester-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg rounded-xl bg-zinc-950 border border-white/10 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2 id="semester-modal-title" className="text-base font-semibold text-zinc-100">
              Kelola Semester Non-SIPAS
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Tambahkan, ubah nama, atau ganti semester aktif masa registrasi UT.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kelola semester"
            className="p-1.5 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="mt-5" noValidate>
          <label
            htmlFor="new-semester-name"
            className="block text-xs font-medium text-zinc-300 mb-1.5"
          >
            Tambah Semester Baru
          </label>
          <div className="flex gap-2">
            <input
              id="new-semester-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Contoh: 2026/2027 Genap (2027.1)"
              className="flex-1 rounded-lg bg-zinc-900 border border-white/10 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah
            </button>
          </div>
          {formError && (
            <p role="alert" className="text-xs text-rose-400 mt-1.5">
              {formError}
            </p>
          )}
        </form>

        <div className="mt-6">
          <h3 className="text-xs font-medium text-zinc-400 mb-2.5">Daftar Semester Tersimpan</h3>
          {semesters.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4 text-center border border-dashed border-white/10 rounded-lg">
              Belum ada semester. Tambahkan semester pertama di atas.
            </p>
          ) : (
            <ul className="divide-y divide-white/5 border border-white/10 rounded-lg overflow-hidden">
              {semesters.map((sem) => {
                const isActive = sem.id === activeSemesterId;
                const isEditing = editingId === sem.id;
                return (
                  <li
                    key={sem.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-zinc-900/40"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          aria-label="Edit nama semester"
                          className="flex-1 rounded bg-zinc-950 border border-sky-500/60 px-2.5 py-1 text-sm text-zinc-100 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSubmit(sem.id)}
                          disabled={busy}
                          aria-label="Simpan nama semester"
                          className="p-1.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Batal edit nama semester"
                          className="p-1.5 rounded bg-zinc-800 text-zinc-400 hover:text-zinc-200"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onSelect(sem.id)}
                          className="text-left flex-1 min-w-0 group"
                        >
                          <span className="block text-sm font-medium text-zinc-100 truncate group-hover:text-sky-300 transition-colors">
                            {sem.nama_semester}
                          </span>
                          <span className="text-xs text-zinc-500">
                            {isActive ? 'Semester aktif saat ini' : 'Klik untuk mengaktifkan'}
                          </span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(sem.id);
                              setEditingName(sem.nama_semester);
                            }}
                            aria-label={`Ubah nama ${sem.nama_semester}`}
                            className="p-1.5 text-zinc-400 hover:text-zinc-100 rounded hover:bg-white/5 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {semesters.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDelete(sem.id)}
                              disabled={busy}
                              aria-label={`Hapus ${sem.nama_semester}`}
                              className="p-1.5 text-zinc-400 hover:text-rose-400 rounded hover:bg-rose-500/10 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
