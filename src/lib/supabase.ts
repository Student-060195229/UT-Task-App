import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Menormalkan VITE_SUPABASE_URL agar aman meskipun pengguna secara tidak sengaja
 * menyertakan subpath API seperti `/rest/v1`, `/auth/v1`, tanda kutip, atau trailing slash.
 */
export function normalizeSupabaseUrl(rawUrl: string): string {
  const cleaned = rawUrl
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
  if (!cleaned) return '';

  try {
    const parsed = new URL(cleaned);
    const strippedPath = parsed.pathname
      .replace(/\/+(rest|auth|storage|realtime|functions)\/v\d+\/?.*$/i, '')
      .replace(/\/+$/, '');
    return `${parsed.origin}${strippedPath}`;
  } catch {
    return cleaned
      .replace(/\/+(rest|auth|storage|realtime|functions)\/v\d+\/?.*$/i, '')
      .replace(/\/+$/, '');
  }
}

function normalizeEnvValue(raw: string | undefined): string {
  return (raw ?? '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

/**
 * Adapter storage aman untuk environment iframe (AI Studio preview):
 * Menggunakan localStorage jika diizinkan browser, dan otomatis fallback ke memory Map
 * jika third-party storage diblokir agar token JWT Supabase Auth tetap terkirim di setiap query RLS.
 */
function createSafeAuthStorage() {
  const memoryStore = new Map<string, string>();
  const canUseLocalStorage = (() => {
    if (typeof window === 'undefined') return false;
    try {
      const testKey = '__ut_sb_storage_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  })();

  return {
    getItem(key: string): string | null {
      if (canUseLocalStorage) {
        try {
          return window.localStorage.getItem(key);
        } catch {
          return memoryStore.get(key) ?? null;
        }
      }
      return memoryStore.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      memoryStore.set(key, value);
      if (canUseLocalStorage) {
        try {
          window.localStorage.setItem(key, value);
        } catch {
          // Keep in memoryStore so auth header remains active in current tab
        }
      }
    },
    removeItem(key: string): void {
      memoryStore.delete(key);
      if (canUseLocalStorage) {
        try {
          window.localStorage.removeItem(key);
        } catch {
          // Ignore storage access errors
        }
      }
    },
  };
}

const rawSupabaseUrl = import.meta.env?.VITE_SUPABASE_URL;
const supabaseUrl = normalizeSupabaseUrl(rawSupabaseUrl ?? '');
const supabaseAnonKey = normalizeEnvValue(import.meta.env?.VITE_SUPABASE_ANON_KEY);

export const supabaseConfig = {
  url: supabaseUrl,
  anonKey: supabaseAnonKey,
} as const;

export const isSupabaseConfigured: boolean = Boolean(
  supabaseUrl.length > 0 && supabaseAnonKey.length > 0,
);

/**
 * Instance Supabase Client utama (hanya menggunakan public ANON key di sisi client).
 * Bernilai `null` jika env belum dikonfigurasi sehingga aplikasi otomatis masuk Local Demo Mode.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: createSafeAuthStorage(),
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function getSupabaseClient(): SupabaseClient | null {
  return supabase;
}

export function requireSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase belum dikonfigurasi. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY terisi.',
    );
  }
  return supabase;
}
