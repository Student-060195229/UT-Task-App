import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  RotateCcw,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import type {
  Course,
  CourseGradeSummary,
  UserProfileInput,
  UserSession,
} from '../types/database';
import {
  calculateEstimatedIps,
  formatDateTimeWib,
  getProfileInitials,
  UT_UPBJJ_LIST,
  validatePasswordChange,
  validateUserProfileInput,
  type UserProfileValidationErrors,
} from '../utils/utRules';

interface ProfileSettingsViewProps {
  session: UserSession;
  semesterName: string;
  courses: Course[];
  summaries: CourseGradeSummary[];
  onSaveProfile: (input: UserProfileInput) => Promise<void>;
  onUpdatePassword: (newPassword: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onRequestResetDemo: () => void;
}

const TARGET_IPS_PRESETS = [3.0, 3.25, 3.5, 3.75, 4.0];

export function ProfileSettingsView({
  session,
  semesterName,
  courses,
  summaries,
  onSaveProfile,
  onUpdatePassword,
  onSignOut,
  onRequestResetDemo,
}: ProfileSettingsViewProps) {
  const { profile } = session;

  const [fullName, setFullName] = useState(profile.full_name);
  const [nim, setNim] = useState(profile.nim);
  const [prodi, setProdi] = useState(profile.prodi);
  const [upbjj, setUpbjj] = useState(profile.upbjj);
  const [targetIps, setTargetIps] = useState(profile.target_ips.toFixed(2));
  const [portalUrl, setPortalUrl] = useState(profile.portal_elearning_url);

  const [fieldErrors, setFieldErrors] = useState<UserProfileValidationErrors>({});
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    setFullName(profile.full_name);
    setNim(profile.nim);
    setProdi(profile.prodi);
    setUpbjj(profile.upbjj);
    setTargetIps(profile.target_ips.toFixed(2));
    setPortalUrl(profile.portal_elearning_url);
    setFieldErrors({});
    setProfileError(null);
  }, [profile]);

  const parsedTargetIps = Number(targetIps);
  const hasProfileChanges =
    fullName.trim() !== profile.full_name ||
    nim.trim() !== profile.nim ||
    prodi.trim() !== profile.prodi ||
    upbjj.trim() !== profile.upbjj ||
    portalUrl.trim() !== profile.portal_elearning_url ||
    (!Number.isNaN(parsedTargetIps) &&
      Math.abs(parsedTargetIps - profile.target_ips) > 0.001);

  const totalSks = useMemo(
    () => courses.reduce((sum, c) => sum + c.sks, 0),
    [courses],
  );
  const estimatedIps = useMemo(() => calculateEstimatedIps(summaries), [summaries]);
  const ipsGap = Number((profile.target_ips - estimatedIps).toFixed(2));
  const meetsTargetIps = summaries.length > 0 && estimatedIps >= profile.target_ips;
  const initials = getProfileInitials(profile.full_name, session.email);

  const handleResetForm = () => {
    setFullName(profile.full_name);
    setNim(profile.nim);
    setProdi(profile.prodi);
    setUpbjj(profile.upbjj);
    setTargetIps(profile.target_ips.toFixed(2));
    setPortalUrl(profile.portal_elearning_url);
    setFieldErrors({});
    setProfileError(null);
  };

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);

    const payload: UserProfileInput = {
      full_name: fullName.trim(),
      nim: nim.trim(),
      prodi: prodi.trim(),
      upbjj: upbjj.trim(),
      target_ips: Number(targetIps),
      portal_elearning_url: portalUrl.trim(),
    };

    const errors = validateUserProfileInput(payload);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setProfileBusy(true);
    try {
      await onSaveProfile(payload);
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Gagal menyimpan perubahan profil.',
      );
    } finally {
      setProfileBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    const check = validatePasswordChange(newPassword, confirmPassword);
    if (!check.valid) {
      setPasswordError(check.error ?? 'Kata sandi tidak valid.');
      return;
    }

    setPasswordBusy(true);
    try {
      await onUpdatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Kata sandi akun berhasil diperbarui.');
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.',
      );
    } finally {
      setPasswordBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile Identity Hero */}
      <section
        aria-label="Ringkasan identitas mahasiswa"
        className="rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] overflow-hidden"
      >
        <div className="px-5 py-6 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-5 border-b border-white/[0.08]">
          <div className="flex items-center gap-4 min-w-0">
            <div
              aria-hidden="true"
              className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-300 font-bold text-lg tracking-tight shrink-0"
            >
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-sky-400">Setelan Profil Mahasiswa</p>
              <h1 className="mt-0.5 text-xl sm:text-2xl font-bold tracking-tight text-zinc-50 truncate">
                {profile.full_name || 'Lengkapi Nama Mahasiswa'}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                <span className="truncate">{session.email || 'Penyimpanan Lokal (Offline)'}</span>
                {profile.nim && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-zinc-300">
                      NIM {profile.nim}
                    </span>
                  </>
                )}
                {profile.prodi && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-zinc-300">{profile.prodi}</span>
                  </>
                )}
                {profile.upbjj && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{profile.upbjj}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {profile.portal_elearning_url && (
            <a
              href={profile.portal_elearning_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-zinc-200 transition-colors whitespace-nowrap shrink-0"
            >
              Buka Portal E-Learning UT
              <ExternalLink className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            </a>
          )}
        </div>

        {/* Academic Target Snapshot Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-white/[0.07]">
          <div className="px-5 py-4 sm:px-6">
            <p className="text-xs text-zinc-500">Semester Aktif</p>
            <p className="mt-1 text-sm font-semibold text-zinc-100 truncate">
              {semesterName || 'Belum dipilih'}
            </p>
          </div>
          <div className="px-5 py-4 sm:px-6">
            <p className="text-xs text-zinc-500">Beban Studi</p>
            <p className="mt-1 text-sm font-mono font-semibold tabular-nums text-zinc-100">
              {courses.length} MK · {totalSks} SKS
            </p>
          </div>
          <div className="px-5 py-4 sm:px-6">
            <p className="text-xs text-zinc-500">Target IPS</p>
            <p className="mt-1 text-sm font-mono font-semibold tabular-nums text-sky-300">
              {profile.target_ips.toFixed(2)}
            </p>
          </div>
          <div className="px-5 py-4 sm:px-6">
            <p className="text-xs text-zinc-500">Proyeksi Saat Ini</p>
            <p
              className={`mt-1 text-sm font-mono font-semibold tabular-nums ${
                summaries.length === 0
                  ? 'text-zinc-400'
                  : meetsTargetIps
                    ? 'text-emerald-400'
                    : 'text-amber-400'
              }`}
            >
              {summaries.length === 0
                ? '—'
                : `${estimatedIps.toFixed(2)}${
                    meetsTargetIps ? ' (Tercapai)' : ` (-${ipsGap.toFixed(2)})`
                  }`}
            </p>
          </div>
        </div>
      </section>

      {/* Main Settings 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Academic Identity & Preferences Form */}
        <section
          aria-labelledby="profile-identity-heading"
          className="lg:col-span-7 rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/[0.08]">
            <div>
              <h2
                id="profile-identity-heading"
                className="text-base font-semibold text-zinc-50 flex items-center gap-2"
              >
                <User className="w-4 h-4 text-sky-400" aria-hidden="true" />
                Identitas &amp; Target Akademik
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Informasi mahasiswa UT Non-SIPAS yang tersimpan di akun Anda dan tampil di workspace.
              </p>
            </div>
            {profile.updated_at && (
              <span className="hidden sm:inline-block text-[11px] font-mono tabular-nums text-zinc-500 shrink-0">
                Diperbarui {formatDateTimeWib(profile.updated_at)}
              </span>
            )}
          </div>

          <form onSubmit={handleProfileSubmit} className="mt-5 space-y-5" noValidate>
            {profileError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300"
              >
                {profileError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="profile-full-name"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Nama Lengkap
                </label>
                <input
                  id="profile-full-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Nadia Pratiwi"
                  maxLength={80}
                  aria-invalid={Boolean(fieldErrors.full_name)}
                  className="w-full rounded-lg bg-zinc-950/90 border border-white/10 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
                />
                {fieldErrors.full_name && (
                  <p className="mt-1 text-xs text-rose-400">{fieldErrors.full_name}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-nim"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  NIM (Nomor Induk Mahasiswa)
                </label>
                <input
                  id="profile-nim"
                  type="text"
                  inputMode="numeric"
                  value={nim}
                  onChange={(e) => setNim(e.target.value.replace(/[^\d]/g, '').slice(0, 12))}
                  placeholder="Contoh: 048123456"
                  aria-invalid={Boolean(fieldErrors.nim)}
                  className="w-full rounded-lg bg-zinc-950/90 border border-white/10 px-3.5 py-2.5 text-sm font-mono tabular-nums text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
                />
                {fieldErrors.nim ? (
                  <p className="mt-1 text-xs text-rose-400">{fieldErrors.nim}</p>
                ) : (
                  <p className="mt-1 text-[11px] text-zinc-500">Opsional · 9 digit angka NIM UT</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="profile-prodi"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Program Studi
                </label>
                <input
                  id="profile-prodi"
                  type="text"
                  value={prodi}
                  onChange={(e) => setProdi(e.target.value)}
                  placeholder="Contoh: S1 Sistem Informasi"
                  maxLength={80}
                  aria-invalid={Boolean(fieldErrors.prodi)}
                  className="w-full rounded-lg bg-zinc-950/90 border border-white/10 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
                />
                {fieldErrors.prodi && (
                  <p className="mt-1 text-xs text-rose-400">{fieldErrors.prodi}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-upbjj"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  UT Daerah / UPBJJ
                </label>
                <input
                  id="profile-upbjj"
                  type="text"
                  list="ut-upbjj-options"
                  value={upbjj}
                  onChange={(e) => setUpbjj(e.target.value)}
                  placeholder="Pilih atau ketik UT Daerah"
                  maxLength={80}
                  aria-invalid={Boolean(fieldErrors.upbjj)}
                  className="w-full rounded-lg bg-zinc-950/90 border border-white/10 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
                />
                <datalist id="ut-upbjj-options">
                  {UT_UPBJJ_LIST.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
                {fieldErrors.upbjj && (
                  <p className="mt-1 text-xs text-rose-400">{fieldErrors.upbjj}</p>
                )}
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="profile-target-ips"
                  className="text-xs font-medium text-zinc-300"
                >
                  Target IPS Semester (1.00 – 4.00)
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {TARGET_IPS_PRESETS.map((preset) => {
                    const isSelected = Math.abs(parsedTargetIps - preset) < 0.005;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTargetIps(preset.toFixed(2))}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-medium border transition-colors ${
                          isSelected
                            ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                            : 'bg-zinc-900 border-white/10 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {preset.toFixed(2)}
                      </button>
                    );
                  })}
                </div>
              </div>
              <input
                id="profile-target-ips"
                type="number"
                min={1}
                max={4}
                step={0.05}
                value={targetIps}
                onChange={(e) => setTargetIps(e.target.value)}
                aria-invalid={Boolean(fieldErrors.target_ips)}
                className="w-full sm:w-44 rounded-lg bg-zinc-950/90 border border-white/10 px-3.5 py-2.5 text-sm font-mono tabular-nums text-zinc-100 focus:outline-none focus:border-sky-500"
              />
              {fieldErrors.target_ips && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.target_ips}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="profile-portal-url"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Tautan Portal E-Learning UT
              </label>
              <input
                id="profile-portal-url"
                type="url"
                value={portalUrl}
                onChange={(e) => setPortalUrl(e.target.value)}
                placeholder="https://elearning.ut.ac.id"
                aria-invalid={Boolean(fieldErrors.portal_elearning_url)}
                className="w-full rounded-lg bg-zinc-950/90 border border-white/10 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
              />
              {fieldErrors.portal_elearning_url && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.portal_elearning_url}</p>
              )}
            </div>

            <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-500">
                {hasProfileChanges
                  ? 'Ada perubahan yang belum disimpan.'
                  : 'Seluruh perubahan profil telah tersimpan.'}
              </p>
              <div className="flex items-center gap-2.5">
                {hasProfileChanges && (
                  <button
                    type="button"
                    onClick={handleResetForm}
                    disabled={profileBusy}
                    className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-medium text-zinc-300 transition-colors"
                  >
                    Batal
                  </button>
                )}
                <button
                  type="submit"
                  disabled={profileBusy || !hasProfileChanges}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  {profileBusy ? 'Menyimpan...' : 'Simpan Profil'}
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* Right: Security & Session Management */}
        <div className="lg:col-span-5 space-y-6">
          {/* Password Card */}
          <section
            aria-labelledby="profile-security-heading"
            className="rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] p-5 sm:p-6"
          >
            <div className="pb-4 border-b border-white/[0.08]">
              <h2
                id="profile-security-heading"
                className="text-base font-semibold text-zinc-50 flex items-center gap-2"
              >
                <KeyRound className="w-4 h-4 text-sky-400" aria-hidden="true" />
                Keamanan Kata Sandi
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Perbarui kata sandi login untuk menjaga keamanan data akademik Anda.
              </p>
            </div>

            {session.mode === 'supabase' ? (
              <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-4" noValidate>
                {passwordError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300"
                  >
                    {passwordError}
                  </div>
                )}
                {passwordSuccess && (
                  <div
                    role="status"
                    className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-300 flex items-center gap-2"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="profile-new-password"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    Kata Sandi Baru
                  </label>
                  <div className="relative">
                    <input
                      id="profile-new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full rounded-lg bg-zinc-950/90 border border-white/10 pl-3.5 pr-10 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={
                        showNewPassword
                          ? 'Sembunyikan kata sandi baru'
                          : 'Tampilkan kata sandi baru'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-500 hover:text-zinc-200 transition-colors"
                    >
                      {showNewPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-confirm-password"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    Konfirmasi Kata Sandi Baru
                  </label>
                  <div className="relative">
                    <input
                      id="profile-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi kata sandi baru"
                      className="w-full rounded-lg bg-zinc-950/90 border border-white/10 pl-3.5 pr-10 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? 'Sembunyikan konfirmasi kata sandi'
                          : 'Tampilkan konfirmasi kata sandi'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-500 hover:text-zinc-200 transition-colors"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={passwordBusy || (!newPassword && !confirmPassword)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-xs sm:text-sm font-semibold text-zinc-100 transition-colors disabled:opacity-50"
                >
                  {passwordBusy ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
                </button>
              </form>
            ) : (
              <div className="mt-4 rounded-xl bg-zinc-950/80 border border-white/[0.08] p-4 text-xs text-zinc-400 leading-relaxed">
                Anda sedang menggunakan <strong className="text-zinc-200">Mode Lokal (Offline)</strong>.
                Seluruh data akademik dan profil tersimpan langsung di perangkat tanpa autentikasi cloud.
              </div>
            )}
          </section>

          {/* Session & Account Info Card */}
          <section
            aria-labelledby="profile-account-heading"
            className="rounded-2xl bg-[#10131B]/85 backdrop-blur-md border border-white/[0.08] p-5 sm:p-6 space-y-4"
          >
            <div className="pb-4 border-b border-white/[0.08]">
              <h2
                id="profile-account-heading"
                className="text-base font-semibold text-zinc-50 flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                Informasi Akun &amp; Sesi
              </h2>
            </div>

            <dl className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-zinc-500">Email Terdaftar</dt>
                <dd className="font-medium text-zinc-200 truncate">{session.email || '—'}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-zinc-500">Mode Penyimpanan</dt>
                <dd className="font-medium text-zinc-200">
                  {session.mode === 'supabase' ? 'Supabase Cloud (RLS)' : 'Lokal (Offline)'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-zinc-500">ID Pengguna</dt>
                <dd className="font-mono tabular-nums text-zinc-400 truncate max-w-[180px]">
                  {session.id}
                </dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-white/[0.08]">
              {session.mode === 'supabase' ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs sm:text-sm font-semibold text-rose-300 transition-colors"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Keluar dari Akun
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRequestResetDemo}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs sm:text-sm font-semibold text-zinc-200 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Kosongkan Data &amp; Profil Lokal
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
