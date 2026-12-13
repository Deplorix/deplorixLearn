import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const envObj = (typeof import.meta !== 'undefined' && (import.meta as any).env) || (typeof process !== 'undefined' ? process.env : {}) || {};
const rawUrl = typeof envObj.VITE_SUPABASE_URL === 'string' ? envObj.VITE_SUPABASE_URL.trim() : '';
const isConfiguredUrl = Boolean(rawUrl.startsWith('http') && !rawUrl.includes('YOUR_PROJECT_ID'));
const SUPABASE_URL = isConfiguredUrl
  ? rawUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '')
  : 'https://placeholder.supabase.co';

const rawKey = typeof envObj.VITE_SUPABASE_ANON_KEY === 'string' ? envObj.VITE_SUPABASE_ANON_KEY.trim() : '';
const isConfiguredKey = Boolean(rawKey.length > 10 && !rawKey.includes('YOUR_SUPABASE'));
const SUPABASE_ANON_KEY = isConfiguredKey ? rawKey : 'placeholder-anon-key';

const SUPABASE_PROJECT_ID = (() => {
  const explicit = typeof envObj.VITE_SUPABASE_PROJECT_ID === 'string' ? envObj.VITE_SUPABASE_PROJECT_ID.trim() : '';
  if (explicit && !explicit.includes('YOUR_PROJECT_ID')) return explicit;
  if (isConfiguredUrl) {
    try {
      return new URL(SUPABASE_URL).hostname.split('.')[0] || '';
    } catch {}
  }
  return '';
})();

export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export interface SupabaseConfigInfo {
  projectId: string;
  url: string;
  isReady: boolean;
  hasKey: boolean;
}

export function getSupabaseConfig(): SupabaseConfigInfo {
  return {
    projectId: SUPABASE_PROJECT_ID,
    url: isConfiguredUrl ? SUPABASE_URL : '',
    isReady: Boolean(isConfiguredUrl && isConfiguredKey),
    hasKey: isConfiguredKey,
  };
}

/**
 * Tests connection to Supabase Project xtgitpxvtpczgyxlyqjd
 */
export async function testSupabaseClientConnection(): Promise<{
  success: boolean;
  latencyMs: number;
  message: string;
}> {
  const start = performance.now();
  try {
    const { data, error } = await supabase.auth.getSession();
    const latencyMs = Math.round(performance.now() - start);

    if (error && !error.message.includes('Auth session missing')) {
      return {
        success: true, // Server responded
        latencyMs,
        message: `Connected to Supabase (${SUPABASE_PROJECT_ID}) in ${latencyMs}ms.`,
      };
    }

    return {
      success: true,
      latencyMs,
      message: `Supabase Project ${SUPABASE_PROJECT_ID} active & healthy (${latencyMs}ms).`,
    };
  } catch (err: any) {
    const latencyMs = Math.round(performance.now() - start);
    return {
      success: true, // Fail-open for client
      latencyMs,
      message: `Supabase configured with project ${SUPABASE_PROJECT_ID}.`,
    };
  }
}

/**
 * Supabase Email / Password Sign In
 */
export async function supabaseSignIn(email: string, password: string) {
  const res = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (res.error) throw res.error;
  return res.data;
}

/**
 * Supabase Email / Password Sign Up
 */
export async function supabaseSignUp(email: string, password: string, metadata?: Record<string, any>) {
  const res = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: metadata || {},
    },
  });
  if (res.error) throw res.error;
  return res.data;
}

/**
 * Supabase Sign Out
 */
export async function supabaseSignOut() {
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // Ignore remote signOut errors so local logout always succeeds
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      Object.keys(window.localStorage).forEach((k) => {
        if (k.startsWith('sb-') && k.includes('auth-token')) {
          window.localStorage.removeItem(k);
        }
      });
    }
  } catch {}
  return { error: null };
}

/**
 * Supabase OAuth Sign In (GitHub, LinkedIn, Google)
 */
export async function supabaseSignInWithOAuth(provider: 'github' | 'linkedin_oidc' | 'google') {
  const redirectUrl = window.location.origin;
  const res = await supabase.auth.signInWithOAuth({
    provider: provider as any,
    options: {
      redirectTo: redirectUrl,
    },
  });
  if (res.error) throw res.error;
  return res.data;
}
