import { useState, type FormEvent } from 'react';
import {
  Calculator,
  CalendarClock,
  Eye,
  EyeOff,
  GraduationCap,
  Hash,
  Layers,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { dataService } from '../services/dataService';
import type { UserSession } from '../types/database';
import {
  CAMPUS_EMAIL_DOMAIN,
  resolveAuthEmail,
  sanitizeCampusNimInput,
  type AuthEmailMethod,
} from '../utils/utRules';

interface AuthViewProps {
  onAuthenticated: (session: UserSession) => void;
}

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [emailMethod, setEmailMethod] = useState<AuthEmailMethod>('campus');
  const [nim, setNim] = useState('');
  const [gmail, setGmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleMethodChange = (nextMethod: AuthEmailMethod) => {
    setEmailMethod(nextMethod);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const rawIdentifier = emailMethod === 'campus' ? nim : gmail;
    const resolved = resolveAuthEmail(emailMethod, rawIdentifier);
    if (!resolved.valid) {
      setError(resolved.error ?? 'Masukkan alamat email yang valid.');
      return;
    }

    if (password.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const session = await dataService.signIn(resolved.email, password);
        onAuthenticated(session);
      } else {
        const res = await dataService.signUp(
          resolved.email,
          password,
          resolved.nim ? { nim: resolved.nim } : undefined,
        );
        if (res.needsConfirmation) {
          setNotice(
            `Pendaftaran berhasil untuk ${resolved.email}. Periksa kotak masuk email Anda untuk konfirmasi akun sebelum masuk.`,
          );
          setMode('login');
        } else {
          const session = await dataService.getSession();
          if (session) onAuthenticated(session);
        }
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      if (/invalid login credentials/i.test(rawMsg)) {
        setError(
          emailMethod === 'campus'
            ? 'NIM atau kata sandi salah. Silakan periksa kembali.'
            : 'Email Gmail atau kata sandi salah. Silakan periksa kembali.',
        );
      } else if (/email not confirmed/i.test(rawMsg)) {
        setError('Email belum dikonfirmasi. Cek kotak masuk atau folder spam email Anda.');
      } else if (/user already registered/i.test(rawMsg)) {
        setError('Akun dengan email ini sudah terdaftar. Silakan pindah ke tab Masuk.');
      } else {
        setError(rawMsg || 'Terjadi kesalahan autentikasi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen text-zinc-100 flex items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Editorial Overview (Desktop) */}
        <div className="hidden lg:flex lg:col-span-6 flex-col justify-between space-y-8 pr-4">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2.5 text-sky-400">
              <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
                <GraduationCap className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-sm font-bold tracking-tight text-zinc-100">
                UT Task &amp; Grade OS
              </span>
            </div>

            <h1 className="text-3xl xl:text-4xl font-bold tracking-tight text-zinc-50 leading-[1.15] [text-wrap:balance]">
              Kendali penuh jadwal sesi dan prediksi nilai studi UT Non-SIPAS.
            </h1>

            <p className="text-sm text-zinc-400 leading-relaxed max-w-md">
              Dirancang khusus mengikuti aturan bobot Universitas Terbuka untuk skema Tuton, Tuton + Praktikum, Tuweb, dan TMK—tersinkron langsung ke database pribadi Anda.
            </p>
          </div>

          <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
            <div className="py-4 flex items-start gap-3.5">
              <Layers className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  Generator Jadwal Sesi Otomatis
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                  Buat seluruh aktivitas Kehadiran, Inisiasi, Diskusi, Tugas Wajib, Praktikum, TMK, dan UAS secara atomik tanpa duplikasi.
                </p>
              </div>
            </div>

            <div className="py-4 flex items-start gap-3.5">
              <Calculator className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  Simulator Nilai Akhir &amp; Guard UAS ≥ 30
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                  Proyeksi Nilai Akhir, konversi huruf mutu resmi UT, dan peringatan otomatis bila simulasi UAS di bawah batas minimal 30.
                </p>
              </div>
            </div>

            <div className="py-4 flex items-start gap-3.5">
              <CalendarClock className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  Integrasi Google Calendar &amp; Ekspor .ICS
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                  Ekspor jadwal dengan pengingat bertingkat VALARM sesuai bobot tugas dan tautan satu klik ke Google Calendar.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Auth Form Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto lg:max-w-none">
          <div className="rounded-2xl bg-[#10131B]/90 backdrop-blur-md border border-white/[0.09] p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="lg:hidden w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
                <GraduationCap className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-zinc-50">
                  {mode === 'login' ? 'Masuk ke Ruang Kerja' : 'Buat Akun Mahasiswa'}
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {mode === 'login'
                    ? 'Akses daftar mata kuliah, skor sesi, dan pengingat semester Anda.'
                    : 'Simpan seluruh jadwal dan prediksi nilai UT Anda secara aman.'}
                </p>
              </div>
            </div>

            {/* Login / Register Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-950/90 border border-white/[0.08] mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-zinc-800 text-zinc-50 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-zinc-800 text-zinc-50 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Daftar Akun
              </button>
            </div>

            {/* Email Method Selector: Campus (NIM) vs Gmail */}
            <div className="mb-5">
              <span className="block text-xs font-medium text-zinc-400 mb-2">
                Pilih Jenis Email
              </span>
              <div
                role="radiogroup"
                aria-label="Pilih jenis email"
                className="grid grid-cols-2 gap-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={emailMethod === 'campus'}
                  onClick={() => handleMethodChange('campus')}
                  className={`flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    emailMethod === 'campus'
                      ? 'bg-sky-500/12 border-sky-500/50 text-zinc-50'
                      : 'bg-zinc-950/70 border-white/[0.08] text-zinc-400 hover:text-zinc-200 hover:border-white/15'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <GraduationCap
                      className={`w-3.5 h-3.5 shrink-0 ${
                        emailMethod === 'campus' ? 'text-sky-400' : 'text-zinc-500'
                      }`}
                      aria-hidden="true"
                    />
                    Email Kampus
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 truncate max-w-full">
                    nim@ecampus.ut.ac.id
                  </span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={emailMethod === 'gmail'}
                  onClick={() => handleMethodChange('gmail')}
                  className={`flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    emailMethod === 'gmail'
                      ? 'bg-sky-500/12 border-sky-500/50 text-zinc-50'
                      : 'bg-zinc-950/70 border-white/[0.08] text-zinc-400 hover:text-zinc-200 hover:border-white/15'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <Mail
                      className={`w-3.5 h-3.5 shrink-0 ${
                        emailMethod === 'gmail' ? 'text-sky-400' : 'text-zinc-500'
                      }`}
                      aria-hidden="true"
                    />
                    Email Gmail
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 truncate max-w-full">
                    @gmail.com
                  </span>
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300 leading-relaxed"
              >
                {error}
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-300 leading-relaxed"
              >
                {notice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {emailMethod === 'campus' ? (
                <div>
                  <label
                    htmlFor="auth-nim"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    NIM Mahasiswa UT
                  </label>
                  <div className="flex items-stretch rounded-xl bg-zinc-950/90 border border-white/[0.1] focus-within:border-sky-500 transition-colors overflow-hidden">
                    <div className="relative flex-1 min-w-0">
                      <Hash
                        className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-nim"
                        type="text"
                        inputMode="numeric"
                        value={nim}
                        onChange={(e) => setNim(sanitizeCampusNimInput(e.target.value))}
                        placeholder="048123456"
                        autoComplete="username"
                        className="w-full bg-transparent pl-10 pr-2.5 py-2.5 text-sm font-mono tabular-nums text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                      />
                    </div>
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center px-2.5 sm:px-3 border-l border-white/[0.08] bg-zinc-900/70 text-[11px] sm:text-xs font-mono text-zinc-400 select-none shrink-0"
                    >
                      {CAMPUS_EMAIL_DOMAIN}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-zinc-500">
                    {nim ? (
                      <>
                        Email kampus:{' '}
                        <span className="font-mono text-zinc-300">
                          {nim}
                          {CAMPUS_EMAIL_DOMAIN}
                        </span>
                      </>
                    ) : (
                      'Cukup masukkan 9 digit NIM Anda — domain @ecampus.ut.ac.id ditambahkan otomatis.'
                    )}
                  </p>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    Email Gmail
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-email"
                      type="email"
                      value={gmail}
                      onChange={(e) => setGmail(e.target.value)}
                      placeholder="nama@gmail.com"
                      autoComplete="email"
                      className="w-full rounded-xl bg-zinc-950/90 border border-white/[0.1] pl-10 pr-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500 transition-colors"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-zinc-500">
                    Wajib menggunakan alamat email berakhiran <span className="font-mono text-zinc-400">@gmail.com</span>.
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className="w-full rounded-xl bg-zinc-950/90 border border-white/[0.1] pl-10 pr-10 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-zinc-500 hover:text-zinc-200 rounded-lg transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-[0.99] text-zinc-950 font-semibold text-sm py-2.5 transition-all disabled:opacity-50 mt-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                {mode === 'login' ? 'Masuk ke Workspace' : 'Buat Akun Baru'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
