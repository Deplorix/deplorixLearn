import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  User,
  StudentProfile,
  Course,
  PaymentRecord,
  Invoice,
  Certificate,
  AuditLog,
  ChatMessage,
  Lead,
  NotificationItem,
  EmailDispatchRecord,
  WhatsAppDispatchRecord,
  SupabaseStatus,
  AutoPilotDayExecution,
  OfferLetter,
  StudentResume,
  StudentPortfolio,
} from './types.ts';

const rawSupabaseUrl = (process.env.SUPABASE_URL || '').trim();
const SUPABASE_URL = rawSupabaseUrl.startsWith('http') && !rawSupabaseUrl.includes('YOUR_PROJECT_ID')
  ? rawSupabaseUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '')
  : '';

function deriveProjectId(explicitId: string | undefined, url: string): string {
  const clean = (explicitId || '').trim();
  if (clean && !clean.includes('YOUR_PROJECT_ID')) return clean;
  if (url) {
    try {
      return new URL(url).hostname.split('.')[0] || '';
    } catch {}
  }
  return '';
}

const SUPABASE_PROJECT_ID = deriveProjectId(process.env.SUPABASE_PROJECT_ID, SUPABASE_URL);
const rawServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const rawAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
const SUPABASE_KEY =
  (rawServiceKey && !rawServiceKey.includes('YOUR_SUPABASE') ? rawServiceKey : '') ||
  (rawAnonKey && !rawAnonKey.includes('YOUR_SUPABASE') ? rawAnonKey : '');

export const REQUIRED_SUPABASE_TABLES = [
  'users',
  'courses',
  'students',
  'leads',
  'payments',
  'invoices',
  'certificates',
  'offer_letters',
  'deplorix_snapshots',
  'notifications',
  'chat_messages',
  'audit_logs',
  'email_logs',
  'whatsapp_logs',
  'social_autopilot_executions',
  'student_progress',
  'resumes',
  'portfolios',
] as const;

export const ZERO_STATE_TRIGGER_TABLES = [
  'student_attendance',
  'student_progress_analytics',
  'student_curriculum_status',
] as const;

let supabaseClient: SupabaseClient | null = null;
let lastSyncError = '';
let lastSuccessfulSyncAt = '';

// In-memory fallback cache for 90-day auto-pilot executions
const memoryExecutions: Map<string, AutoPilotDayExecution[]> = new Map();

export function getLastSupabaseSyncError(): string | undefined {
  return lastSyncError || undefined;
}

function recordSupabaseError(context: string, error: any) {
  const msg = error?.message || error?.code || String(error || 'Unknown error');
  lastSyncError = `[${context}] ${error?.code ? error.code + ': ' : ''}${msg}`;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return null;
  }
  if (!supabaseClient) {
    try {
      supabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      });
    } catch (err) {
      console.warn('[Supabase] Client initialization notice:', err);
      return null;
    }
  }
  return supabaseClient;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY && getSupabaseClient() !== null);
}

export function getSupabaseSchemaSql(): string {
  const candidates = [
    path.resolve(process.cwd(), 'supabase', 'schema.sql'),
    path.resolve(process.cwd(), '..', 'supabase', 'schema.sql'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        return fs.readFileSync(p, 'utf-8');
      }
    } catch {}
  }
  return '';
}

export async function checkSupabaseHealth(): Promise<SupabaseStatus & { last_error?: string }> {
  const activeTables: string[] = [];
  const missingTables: string[] = [];
  let lastErrorMsg = '';

  const status: SupabaseStatus & { last_error?: string } = {
    connected: false,
    project_id: SUPABASE_PROJECT_ID,
    url: SUPABASE_URL,
    has_key: Boolean(SUPABASE_KEY),
    schema_ready: false,
    missing_tables: [],
    buckets: ['materials', 'resumes', 'certificates'],
    active_tables: [],
    last_sync_at: lastSuccessfulSyncAt || new Date().toISOString(),
    last_sync_error: lastSyncError || undefined,
    synced_records_count: 0,
  };

  try {
    const client = getSupabaseClient();
    if (!client) {
      return status;
    }

    const { error: sessionErr } = await client.auth.getSession();
    status.connected = !sessionErr || sessionErr.message.includes('Auth session missing') || Boolean(SUPABASE_KEY);

    const probeTable = async (table: string): Promise<boolean> => {
      try {
        // Use GET .limit(1) rather than HEAD because PostgREST returns empty body on HEAD 404 (hiding PGRST205)
        const col = table === 'student_progress' ? 'student_id' : 'id';
        const { error } = await client.from(table).select(col).limit(1);
        if (error) {
          if (!lastErrorMsg) lastErrorMsg = `${error.code || 'ERR'}: ${error.message}`;
          return false;
        }
        return true;
      } catch (e: any) {
        if (!lastErrorMsg) lastErrorMsg = e?.message || 'Probe failed';
        return false;
      }
    };

    // Probe each required table in parallel
    await Promise.all(
      REQUIRED_SUPABASE_TABLES.map(async (table) => {
        const exists = await probeTable(table);
        if (exists) activeTables.push(table);
        else missingTables.push(table);
      })
    );

    status.active_tables = activeTables;
    status.missing_tables = missingTables;
    status.schema_ready = missingTables.length === 0 && activeTables.length > 0;
    if (lastErrorMsg) status.last_error = lastErrorMsg;

    // Non-fatal check for PostgreSQL zero-state trigger tables
    const triggerActive: string[] = [];
    const triggerMissing: string[] = [];
    await Promise.all(
      ZERO_STATE_TRIGGER_TABLES.map(async (table) => {
        const exists = await probeTable(table);
        if (exists) triggerActive.push(table);
        else triggerMissing.push(table);
      })
    );
    status.zero_state_trigger_tables = {
      active: triggerActive,
      missing: triggerMissing,
      ready: triggerMissing.length === 0,
    };
  } catch (err) {
    console.warn('[Supabase] Health check non-fatal notice:', err);
  }

  let totalSynced = 0;
  for (const list of memoryExecutions.values()) {
    totalSynced += list.length;
  }
  status.synced_records_count = totalSynced;

  return status;
}

/**
 * Provision / Sign in a user in Supabase Auth so the client receives genuine Supabase JWT tokens
 * for silent session refresh & auto-login on Vercel.
 */
export async function ensureSupabaseAuthSession(params: {
  email: string;
  password: string;
  deplorix_id: string;
  name: string;
  role: string;
  uid?: string;
  course_id?: string;
  college?: string;
  mentor_id?: string;
  valid_until?: string;
  enrollment_date?: string;
}): Promise<{ access_token: string; refresh_token: string; expires_at?: number } | null> {
  if (!isSupabaseConfigured() || !params.email || !params.password) return null;
  try {
    // Dedicated ephemeral client so backend singleton never retains user JWT state
    const authClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const signInRes = await authClient.auth.signInWithPassword({
      email: params.email,
      password: params.password,
    });
    if (!signInRes.error && signInRes.data?.session) {
      return {
        access_token: signInRes.data.session.access_token,
        refresh_token: signInRes.data.session.refresh_token,
        expires_at: signInRes.data.session.expires_at,
      };
    }

    // Attempt transparent sign-up if user does not exist yet in Supabase Auth
    const signUpRes = await authClient.auth.signUp({
      email: params.email,
      password: params.password,
      options: {
        data: {
          uid: params.uid,
          deplorix_id: params.deplorix_id,
          name: params.name,
          role: params.role,
          course_id: params.course_id,
          college: params.college,
          mentor_id: params.mentor_id,
          valid_until: params.valid_until,
          enrollment_date: params.enrollment_date,
        },
      },
    });
    if (!signUpRes.error && signUpRes.data?.session) {
      return {
        access_token: signUpRes.data.session.access_token,
        refresh_token: signUpRes.data.session.refresh_token,
        expires_at: signUpRes.data.session.expires_at,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export interface SupabaseAuthClaims {
  email?: string;
  deplorix_id?: string;
  uid?: string;
  name?: string;
  role?: string;
  course_id?: string;
  college?: string;
  mentor_id?: string;
  valid_until?: string;
  enrollment_date?: string;
}

export async function verifySupabaseAuthJwt(accessToken: string): Promise<SupabaseAuthClaims | null> {
  if (!isSupabaseConfigured() || !accessToken) return null;
  try {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data, error } = await client.auth.getUser(accessToken);
    if (error || !data?.user) return null;
    const meta = (data.user.user_metadata || {}) as Record<string, any>;
    return {
      email: data.user.email,
      deplorix_id: meta.deplorix_id,
      uid: meta.uid,
      name: meta.name,
      role: meta.role,
      course_id: meta.course_id,
      college: meta.college,
      mentor_id: meta.mentor_id,
      valid_until: meta.valid_until,
      enrollment_date: meta.enrollment_date,
    };
  } catch {
    return null;
  }
}

export async function refreshSupabaseAuthToken(refreshToken: string): Promise<{
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  email?: string;
  deplorix_id?: string;
  claims?: SupabaseAuthClaims;
} | null> {
  if (!isSupabaseConfigured() || !refreshToken) return null;
  try {
    const authClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data?.session) return null;
    const meta = (data.user?.user_metadata || {}) as Record<string, any>;
    return {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
      email: data.user?.email,
      deplorix_id: meta.deplorix_id,
      claims: {
        email: data.user?.email,
        deplorix_id: meta.deplorix_id,
        uid: meta.uid,
        name: meta.name,
        role: meta.role,
        course_id: meta.course_id,
        college: meta.college,
        mentor_id: meta.mentor_id,
        valid_until: meta.valid_until,
        enrollment_date: meta.enrollment_date,
      },
    };
  } catch {
    return null;
  }
}

export async function verifySupabasePassword(
  email: string,
  password: string
): Promise<{ verified: boolean; claims?: SupabaseAuthClaims }> {
  if (!isSupabaseConfigured() || !email || !password) return { verified: false };
  try {
    const authClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data?.user) {
      return { verified: false };
    }
    const meta = (data.user.user_metadata || {}) as Record<string, any>;
    return {
      verified: true,
      claims: {
        email: data.user.email,
        deplorix_id: meta.deplorix_id,
        uid: meta.uid,
        name: meta.name,
        role: meta.role,
        course_id: meta.course_id,
        college: meta.college,
        mentor_id: meta.mentor_id,
        valid_until: meta.valid_until,
        enrollment_date: meta.enrollment_date,
      },
    };
  } catch {
    return { verified: false };
  }
}

export async function updateSupabaseAuthPassword(
  email: string | undefined,
  currentPassword: string | undefined,
  newPassword: string
): Promise<boolean> {
  if (!isSupabaseConfigured() || !email || !newPassword) return false;
  try {
    const authClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    if (currentPassword) {
      const signInRes = await authClient.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: currentPassword,
      });
      if (!signInRes.error && signInRes.data?.session) {
        const updateRes = await authClient.auth.updateUser({ password: newPassword });
        return !updateRes.error;
      }
    }
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const adminClient = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const listRes = await adminClient.auth.admin.listUsers();
      const matched = (listRes.data?.users as Array<{ id: string; email?: string }> | undefined)?.find(
        (u) => (u.email || '').toLowerCase() === email.trim().toLowerCase()
      );
      if (matched) {
        const upd = await adminClient.auth.admin.updateUserById(matched.id, { password: newPassword });
        return !upd.error;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export async function syncUserToSupabase(user: User): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client
      .from('users')
      .upsert(
        {
          id: user.id,
          deplorix_id: user.deplorix_id,
          name: user.name,
          email: user.email,
          phone: user.phone || '',
          role: user.role,
          status: user.status,
          first_login: user.first_login ?? true,
          access_expires_at: user.access_expires_at || null,
          password_hash: user.password_hash,
          avatar: user.avatar || null,
          title: user.title || null,
          bio: user.bio || null,
          last_login_at: user.last_login_at || null,
          created_at: user.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
    if (error) {
      recordSupabaseError('users', error);
      return false;
    }
    if (String(user.role || '').toUpperCase() === 'STUDENT') {
      syncStudentZeroStateTablesToSupabase({
        user_id: user.id,
        deplorix_id: user.deplorix_id,
      }).catch(() => {});
    }
    return true;
  } catch (err) {
    recordSupabaseError('users', err);
    return false;
  }
}

export async function fetchUserFromSupabase(query: string): Promise<User | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const client = getSupabaseClient();
    if (!client) return null;
    const clean = (query || '').trim();
    if (!clean) return null;

    // 1. Exact ID or DeploriX ID match (case-insensitive)
    const normalizedDash = clean.replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-');
    const byDeplorixId = await client
      .from('users')
      .select('*')
      .ilike('deplorix_id', normalizedDash)
      .limit(1)
      .maybeSingle();
    if (!byDeplorixId.error && byDeplorixId.data) {
      return byDeplorixId.data as User;
    }

    // 2. Direct user ID lookup
    const byId = await client
      .from('users')
      .select('*')
      .eq('id', clean)
      .limit(1)
      .maybeSingle();
    if (!byId.error && byId.data) {
      return byId.data as User;
    }

    // 3. Exact email match (safe from PostgREST .or filter parsing issues on + or ,)
    if (clean.includes('@')) {
      const byEmail = await client
        .from('users')
        .select('*')
        .ilike('email', clean)
        .limit(1)
        .maybeSingle();
      if (!byEmail.error && byEmail.data) {
        return byEmail.data as User;
      }
    }

    // 4. Phone number match using trailing 10 digits
    const digits = clean.replace(/\D/g, '');
    if (digits.length >= 10) {
      const last10 = digits.slice(-10);
      const byPhone = await client
        .from('users')
        .select('*')
        .ilike('phone', `%${last10}%`)
        .limit(1)
        .maybeSingle();
      if (!byPhone.error && byPhone.data) {
        return byPhone.data as User;
      }
    }

    return null;
  } catch {
    return null;
  }
}

export async function syncStudentToSupabase(student: StudentProfile): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const basePayload = {
      id: student.id,
      user_id: student.user_id,
      deplorix_id: student.deplorix_id,
      college: student.college || '',
      degree: student.degree || '',
      year: student.year || '',
      career_goal: student.career_goal || '',
      course_id: student.course_id,
      enrolled_course_ids: student.enrolled_course_ids || [student.course_id],
      mentor_id: student.mentor_id || 'usr_mnt_01',
      enrollment_date: student.enrollment_date || new Date().toISOString().split('T')[0],
      validity_days: student.validity_days ?? 90,
      valid_until: student.valid_until || null,
      price_paid: student.price_paid ?? 0,
      course_progress: student.course_progress ?? 0,
      attendance_percentage: student.attendance_percentage ?? 0,
      career_readiness_score: student.career_readiness_score ?? 0,
      status: student.status || 'ACTIVE',
      completed_module_ids: student.completed_module_ids || [],
      unlocked_module_ids: student.unlocked_module_ids || [],
      completed_lesson_ids: student.completed_lesson_ids || [],
      xp: student.xp ?? 0,
      streak: student.streak ?? 0,
      badges: student.badges || [],
      updated_at: new Date().toISOString(),
    };

    const extendedPayload = {
      ...basePayload,
      name: student.name || '',
      email: student.email || '',
      phone: student.phone || '',
      course_title: student.course_title || '',
      eesp_score: student.eesp_score ?? 0,
      bio: student.bio || '',
      skills: student.skills || [],
      linkedin_url: student.linkedin_url || '',
      github_url: student.github_url || '',
      leetcode_url: student.leetcode_url || '',
      portfolio_url: student.portfolio_url || '',
    };

    let { error } = await client.from('students').upsert(extendedPayload, { onConflict: 'id' });
    if (error && (error.code === 'PGRST204' || error.message?.includes('column'))) {
      // Retry with base columns in case remote table has not yet run latest ALTER TABLE
      recordSupabaseError('students:extended', error);
      const retry = await client.from('students').upsert(basePayload, { onConflict: 'id' });
      error = retry.error;
    }
    if (error && error.code === '23503') {
      // Foreign-key parent row in public.users may still be committing; retry briefly once
      await new Promise((r) => setTimeout(r, 250));
      const fkRetry = await client.from('students').upsert(extendedPayload, { onConflict: 'id' });
      error = fkRetry.error;
      if (error && (error.code === 'PGRST204' || error.message?.includes('column'))) {
        const baseRetry = await client.from('students').upsert(basePayload, { onConflict: 'id' });
        error = baseRetry.error;
      }
    }

    if (error) {
      recordSupabaseError('students', error);
      return false;
    }

    lastSuccessfulSyncAt = new Date().toISOString();
    syncStudentZeroStateTablesToSupabase({
      user_id: student.user_id,
      deplorix_id: student.deplorix_id,
      student,
    }).catch(() => {});
    return true;
  } catch (err) {
    recordSupabaseError('students', err);
    return false;
  }
}

/**
 * Syncs the parent User row first so public.students.user_id FK never fails on concurrent upserts.
 */
export async function syncUserAndStudentToSupabase(
  user?: User | null,
  student?: StudentProfile | null
): Promise<{ userOk: boolean; studentOk: boolean }> {
  const userOk = user ? await syncUserToSupabase(user) : false;
  const studentOk = student ? await syncStudentToSupabase(student) : false;
  return { userOk, studentOk };
}

export async function syncStudentZeroStateTablesToSupabase(params: {
  user_id: string;
  deplorix_id: string;
  student?: StudentProfile;
}): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const nowIso = new Date().toISOString();
    const stu = params.student;
    const enrollmentDate = stu?.enrollment_date || nowIso;
    const tenureDay = stu?.enrollment_date
      ? Math.max(1, Math.min(90, Math.floor((Date.now() - new Date(enrollmentDate).getTime()) / 86400000) + 1))
      : 1;

    await Promise.all([
      client.from('student_attendance').upsert(
        {
          id: `att_${params.user_id}`,
          user_id: params.user_id,
          deplorix_id: params.deplorix_id,
          attendance_percentage: stu?.attendance_percentage ?? 0,
          current_streak: stu?.streak ?? 0,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' }
      ),
      client.from('student_progress_analytics').upsert(
        {
          id: `pa_${params.user_id}`,
          user_id: params.user_id,
          deplorix_id: params.deplorix_id,
          overall_progress: stu?.course_progress ?? 0,
          xp: stu?.xp ?? 0,
          streak: stu?.streak ?? 0,
          eesp_score: (stu as any)?.eesp_score ?? 0,
          career_readiness_score: stu?.career_readiness_score ?? 0,
          tenure_day: tenureDay,
          badges: stu?.badges || [],
          updated_at: nowIso,
        },
        { onConflict: 'user_id' }
      ),
      client.from('student_curriculum_status').upsert(
        {
          id: `cur_${params.user_id}`,
          user_id: params.user_id,
          deplorix_id: params.deplorix_id,
          course_id: stu?.course_id || '',
          status: (stu?.course_progress ?? 0) >= 100 ? 'COMPLETED' : (stu?.course_progress ?? 0) > 0 ? 'IN_PROGRESS' : 'NOT_STARTED',
          completed_modules_count: stu?.completed_module_ids?.length ?? 0,
          completed_lessons_count: stu?.completed_lesson_ids?.length ?? 0,
          completed_module_ids: stu?.completed_module_ids || [],
          unlocked_module_ids: stu?.unlocked_module_ids || [],
          completed_lesson_ids: stu?.completed_lesson_ids || [],
          completion_percentage: stu?.course_progress ?? 0,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' }
      ),
    ]);
    return true;
  } catch {
    return false;
  }
}

export async function fetchStudentFromSupabase(query: string): Promise<StudentProfile | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const client = getSupabaseClient();
    if (!client) return null;
    const clean = (query || '').trim();
    if (!clean) return null;

    const byUserId = await client
      .from('students')
      .select('*')
      .eq('user_id', clean)
      .limit(1)
      .maybeSingle();
    if (!byUserId.error && byUserId.data) {
      return byUserId.data as StudentProfile;
    }

    const byDeplorixId = await client
      .from('students')
      .select('*')
      .ilike('deplorix_id', clean)
      .limit(1)
      .maybeSingle();
    if (!byDeplorixId.error && byDeplorixId.data) {
      return byDeplorixId.data as StudentProfile;
    }

    const byId = await client
      .from('students')
      .select('*')
      .eq('id', clean)
      .limit(1)
      .maybeSingle();
    if (!byId.error && byId.data) {
      return byId.data as StudentProfile;
    }

    return null;
  } catch {
    return null;
  }
}

export async function syncCourseToSupabase(course: Course): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('courses').upsert(
      {
        id: course.id,
        title: course.title,
        slug: course.slug,
        description: course.description,
        duration: course.duration,
        level: course.level,
        status: course.status,
        modules_count: course.modules_count,
        lessons_count: course.lessons_count,
        total_enrolled: course.total_enrolled,
        fee: course.fee,
        thumbnail: course.thumbnail || null,
        created_at: course.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncPaymentToSupabase(payment: PaymentRecord): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('payments').upsert(
      {
        id: payment.id,
        admission_id: payment.admission_id || null,
        lead_id: payment.lead_id || null,
        student_id: payment.student_id || null,
        deplorix_id: payment.deplorix_id || null,
        student_name: payment.student_name,
        student_phone: payment.student_phone || '',
        student_email: payment.student_email || '',
        course_id: payment.course_id || null,
        course_title: payment.course_title || null,
        bde_id: payment.bde_id || null,
        bde_name: payment.bde_name || null,
        amount: payment.amount ?? 0,
        discount: payment.discount ?? 0,
        final_amount: payment.final_amount ?? 0,
        paid_amount: payment.paid_amount ?? 0,
        balance_amount: payment.balance_amount ?? 0,
        status: payment.status || 'PAID',
        provider: payment.provider || 'DIRECT_SUPER_ADMIN',
        transaction_id: payment.transaction_id || null,
        activation_status: payment.activation_status || 'ACTIVATED',
        created_at: payment.created_at || new Date().toISOString(),
        paid_at: payment.paid_at || null,
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncInvoiceToSupabase(invoice: Invoice): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('invoices').upsert(
      {
        id: invoice.id,
        invoice_number: invoice.invoice_number,
        payment_id: invoice.payment_id || null,
        student_name: invoice.student_name,
        deplorix_id: invoice.deplorix_id,
        course_title: invoice.course_title || '',
        amount: invoice.amount ?? 0,
        tax: invoice.tax ?? 0,
        total: invoice.total ?? 0,
        status: invoice.status || 'PAID',
        college: invoice.college || '',
        student_email: invoice.student_email || '',
        student_phone: invoice.student_phone || '',
        issued_at: invoice.issued_at || new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncCertificateToSupabase(cert: Certificate): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('certificates').upsert(
      {
        id: cert.id,
        certificate_id: cert.certificate_id,
        student_id: cert.student_id,
        student_name: cert.student_name,
        deplorix_id: cert.deplorix_id,
        course_id: cert.course_id || null,
        course_title: cert.course_name || (cert as any).course_title || '',
        issue_date: cert.issue_date || null,
        status: cert.status || 'ISSUED',
        verification_hash: (cert as any).verification_hash || cert.qr_data || null,
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncNotificationToSupabase(notif: NotificationItem): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('notifications').upsert(
      {
        id: notif.id,
        user_id: notif.user_id,
        type: notif.type || 'SYSTEM',
        title: notif.title,
        message: notif.message,
        is_read: Boolean(notif.is_read),
        link: notif.link || null,
        priority: (notif as any).priority || 'NORMAL',
        created_at: notif.created_at || new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncEmailLogToSupabase(emailLog: EmailDispatchRecord): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('email_logs').upsert(
      {
        id: emailLog.id,
        to_email: emailLog.to,
        sender_email: emailLog.sender_email || process.env.COMPANY_EMAIL || 'deplorixtechnologies@gmail.com',
        recipient_name: emailLog.recipient_name,
        subject: emailLog.subject,
        template: emailLog.template,
        status: emailLog.status,
        metadata: emailLog.metadata || {},
        dispatched_at: emailLog.dispatched_at || new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncWhatsAppLogToSupabase(waLog: WhatsAppDispatchRecord): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('whatsapp_logs').upsert(
      {
        id: waLog.id,
        to_phone: waLog.to_phone,
        sender_phone: waLog.sender_phone || '+91 9945831090',
        to_name: waLog.to_name,
        template_type: waLog.template_type,
        message: waLog.message,
        status: waLog.status,
        actor_name: waLog.actor_name,
        dispatched_at: waLog.dispatched_at || new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncStudentProgressToSupabase(studentId: string, payload: Record<string, any>): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('student_progress').upsert(
      {
        student_id: studentId,
        leetcode_progress: payload.leetcode_progress || {},
        roadmap_states: payload.roadmap_states || [],
        autopilot_settings: payload.autopilot_settings || {},
        portfolio_data: payload.portfolio_data || {},
        resume_data: payload.resume_data || {},
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function uploadFileToSupabaseStorage(
  bucket: 'materials' | 'resumes' | 'certificates',
  filePath: string,
  buffer: Buffer | Uint8Array | string,
  contentType = 'application/octet-stream'
): Promise<{ path: string; publicUrl?: string } | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const client = getSupabaseClient();
    if (!client) return null;
    const { error } = await client.storage.from(bucket).upload(filePath, buffer, {
      contentType,
      upsert: true,
    });
    if (error) return null;
    const { data } = client.storage.from(bucket).getPublicUrl(filePath);
    return { path: filePath, publicUrl: data?.publicUrl };
  } catch {
    return null;
  }
}

export async function record90DayDailyEvent(studentId: string, event: AutoPilotDayExecution): Promise<boolean> {
  const existing = memoryExecutions.get(studentId) || [];
  const filtered = existing.filter((e) => e.day !== event.day);
  filtered.push(event);
  filtered.sort((a, b) => a.day - b.day);
  memoryExecutions.set(studentId, filtered);

  if (!isSupabaseConfigured()) return true;

  try {
    const client = getSupabaseClient();
    if (!client) return true;
    const { error } = await client
      .from('social_autopilot_executions')
      .upsert(
        {
          id: event.id,
          student_id: event.student_id,
          day: event.day,
          date: event.date,
          phase: event.phase,
          phase_name: event.phase_name,
          linkedin_status: event.linkedin_status,
          linkedin_post_text: event.linkedin_post_text,
          linkedin_hook: event.linkedin_hook,
          linkedin_image_url: event.linkedin_image_url,
          github_status: event.github_status,
          github_commit_hash: event.github_commit_hash,
          github_commit_message: event.github_commit_message,
          github_repo: event.github_repo,
          executed_at: event.executed_at,
          created_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

    if (!error) {
      event.synced_to_supabase = true;
    }
    return true;
  } catch {
    return true;
  }
}

export async function get90DayDailyEvents(studentId: string): Promise<AutoPilotDayExecution[]> {
  const localList = memoryExecutions.get(studentId) || [];
  if (!isSupabaseConfigured()) return localList;

  try {
    const client = getSupabaseClient();
    if (!client) return localList;
    const { data, error } = await client
      .from('social_autopilot_executions')
      .select('*')
      .eq('student_id', studentId)
      .order('day', { ascending: true });

    if (!error && data && data.length > 0) {
      const mergedMap = new Map<number, AutoPilotDayExecution>();
      localList.forEach((item) => mergedMap.set(item.day, item));
      data.forEach((row: any) => {
        mergedMap.set(row.day, {
          id: row.id,
          student_id: row.student_id,
          day: row.day,
          date: row.date,
          phase: row.phase,
          phase_name: row.phase_name,
          linkedin_status: row.linkedin_status,
          linkedin_post_text: row.linkedin_post_text,
          linkedin_hook: row.linkedin_hook,
          linkedin_hashtags: row.linkedin_hashtags || ['#DeploriX', '#100DaysOfCode'],
          linkedin_image_url: row.linkedin_image_url,
          github_status: row.github_status,
          github_commit_hash: row.github_commit_hash,
          github_commit_message: row.github_commit_message,
          github_repo: row.github_repo,
          github_branch: 'main',
          github_files_changed: ['src/core/feature.ts'],
          synced_to_supabase: true,
          executed_at: row.executed_at,
        });
      });
      return Array.from(mergedMap.values()).sort((a, b) => a.day - b.day);
    }
  } catch {}
  return localList;
}

export async function syncAuditToSupabase(audit: AuditLog): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('audit_logs').upsert(
      {
        id: audit.id,
        user_id: audit.user_id,
        deplorix_id: audit.deplorix_id,
        action: audit.action,
        entity: audit.entity,
        details: audit.details,
        ip_address: audit.ip_address,
        created_at: audit.created_at,
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncChatMessageToSupabase(message: ChatMessage): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('chat_messages').upsert(
      {
        id: message.id,
        sender_id: message.sender_id,
        sender_name: message.sender_name,
        sender_role: message.sender_role,
        receiver_id: message.receiver_id,
        content: message.content,
        code_snippet: message.code_snippet || null,
        is_read: Boolean(message.is_read),
        created_at: message.created_at,
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncLeadToSupabase(lead: Lead): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('leads').upsert(
      {
        id: lead.id,
        name: lead.name,
        email: lead.email || '',
        phone: lead.phone || '',
        whatsapp_number: lead.whatsapp_number || lead.phone || '',
        college: lead.college || '',
        course_id: lead.course_id || null,
        course_interest: lead.course_interest || '',
        budget: lead.budget ?? 0,
        status: lead.status || 'NEW',
        source: lead.source || 'DIRECT',
        assigned_bde_id: lead.assigned_bde_id || null,
        assigned_bde_name: lead.assigned_bde_name || null,
        booking_details: lead.booking_details || {},
        welcome_kit: lead.welcome_kit || {},
        created_at: lead.created_at || new Date().toISOString(),
        updated_at: lead.updated_at || new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncOfferLetterToSupabase(offer: OfferLetter): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('offer_letters').upsert(
      {
        id: offer.id,
        offer_number: offer.offer_number,
        student_id: offer.student_id || null,
        student_name: offer.student_name,
        deplorix_id: offer.deplorix_id || null,
        student_email: offer.student_email,
        student_phone: offer.student_phone || '',
        college: offer.college || '',
        degree: offer.degree || 'Web Development Intern',
        course_id: offer.course_id || null,
        course_title: offer.course_title || '',
        issue_date: offer.issue_date || null,
        commencement_date: offer.commencement_date || null,
        duration: offer.duration || '3 Months',
        mode: offer.mode || 'On-site / Offline',
        status: offer.status || 'ISSUED',
        issued_by_name: offer.issued_by_name || 'HR Team',
        authorized_signatory_name: offer.authorized_signatory_name || 'Kiran Shetty',
        terms_and_conditions: offer.terms_and_conditions || [],
        learning_outcomes: offer.learning_outcomes || [],
        sent_email_count: offer.sent_email_count ?? 0,
        sent_whatsapp_count: offer.sent_whatsapp_count ?? 0,
        last_sent_at: offer.last_sent_at || null,
        created_at: offer.created_at || new Date().toISOString(),
        updated_at: offer.updated_at || new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteOfferLetterFromSupabase(id: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('offer_letters').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function syncResumeToSupabase(resume: StudentResume): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('resumes').upsert(
      {
        id: resume.id,
        student_id: resume.student_id,
        template_id: resume.template_id || 'MODERN_ATS',
        course_id: resume.course_id || '',
        course_title: resume.course_title || '',
        section_order: resume.section_order || [],
        personal: resume.personal || {},
        education: resume.education || [],
        skills: resume.skills || [],
        skills_sections: resume.skills_sections || {},
        projects: resume.projects || [],
        raw_projects: resume.raw_projects || [],
        experience: resume.experience || [],
        raw_experiences: resume.raw_experiences || [],
        coursework: resume.coursework || [],
        certifications: resume.certifications || [],
        jd_tailoring: resume.jd_tailoring || {},
        include_contact: resume.include_contact || {},
        is_published: resume.is_published ?? true,
        created_at: resume.created_at || new Date().toISOString(),
        updated_at: resume.updated_at || new Date().toISOString(),
      },
      { onConflict: 'student_id' }
    );
    if (error) {
      recordSupabaseError('resumes', error);
      return false;
    }
    lastSuccessfulSyncAt = new Date().toISOString();
    return true;
  } catch (err) {
    recordSupabaseError('resumes', err);
    return false;
  }
}

export async function syncPortfolioToSupabase(portfolio: StudentPortfolio): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('portfolios').upsert(
      {
        id: portfolio.id,
        student_id: portfolio.student_id,
        student_name: portfolio.student_name || '',
        public_slug: portfolio.public_slug,
        is_published: portfolio.is_published ?? true,
        headline: portfolio.headline || '',
        bio: portfolio.bio || '',
        skills: portfolio.skills || [],
        featured_projects: portfolio.featured_projects || [],
        contact_email: portfolio.contact_email || '',
        socials: portfolio.socials || {},
        theme: portfolio.theme || 'modern_lavender',
        updated_at: portfolio.updated_at || new Date().toISOString(),
      },
      { onConflict: 'student_id' }
    );
    if (error) {
      recordSupabaseError('portfolios', error);
      return false;
    }
    lastSuccessfulSyncAt = new Date().toISOString();
    return true;
  } catch (err) {
    recordSupabaseError('portfolios', err);
    return false;
  }
}

export async function deleteStudentFromSupabase(studentOrUserId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !studentOrUserId) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    await client.from('students').delete().or(`id.eq.${studentOrUserId},user_id.eq.${studentOrUserId},deplorix_id.eq.${studentOrUserId}`);
    await client.from('users').delete().or(`id.eq.${studentOrUserId},deplorix_id.eq.${studentOrUserId}`);
    return true;
  } catch (err) {
    recordSupabaseError('students:delete', err);
    return false;
  }
}

export async function deleteLeadFromSupabase(leadId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !leadId) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('leads').delete().eq('id', leadId);
    if (error) {
      recordSupabaseError('leads:delete', error);
      return false;
    }
    return true;
  } catch (err) {
    recordSupabaseError('leads:delete', err);
    return false;
  }
}

export async function deleteInvoiceFromSupabase(invoiceId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !invoiceId) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('invoices').delete().eq('id', invoiceId);
    return !error;
  } catch {
    return false;
  }
}

export async function deletePaymentFromSupabase(paymentId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !paymentId) return false;
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    const { error } = await client.from('payments').delete().eq('id', paymentId);
    return !error;
  } catch {
    return false;
  }
}

export async function syncSnapshotToSupabase(payload: Record<string, any>): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase not configured' };
  try {
    const client = getSupabaseClient();
    if (!client) return { ok: false, error: 'No client' };
    const { error } = await client.from('deplorix_snapshots').upsert(
      {
        id: 'primary',
        payload,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (error) {
      recordSupabaseError('deplorix_snapshots', error);
      return { ok: false, error: `${error.code || 'ERR'}: ${error.message}` };
    }
    lastSuccessfulSyncAt = new Date().toISOString();
    lastSyncError = '';
    return { ok: true };
  } catch (err: any) {
    recordSupabaseError('deplorix_snapshots', err);
    return { ok: false, error: err?.message || 'Snapshot sync exception' };
  }
}

export async function fetchSnapshotFromSupabase(): Promise<{ payload: any; updated_at: string } | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data, error } = await client
      .from('deplorix_snapshots')
      .select('payload, updated_at')
      .eq('id', 'primary')
      .limit(1)
      .maybeSingle();
    if (error || !data?.payload) return null;
    return { payload: data.payload, updated_at: data.updated_at };
  } catch {
    return null;
  }
}

async function fetchTableRows<T>(table: string): Promise<T[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const client = getSupabaseClient();
    if (!client) return [];
    const { data, error } = await client.from(table).select('*');
    if (error || !Array.isArray(data)) return [];
    return data as T[];
  } catch {
    return [];
  }
}

export const fetchAllUsersFromSupabase = () => fetchTableRows<User>('users');
export const fetchAllStudentsFromSupabase = () => fetchTableRows<StudentProfile>('students');
export const fetchAllResumesFromSupabase = () => fetchTableRows<StudentResume>('resumes');
export const fetchAllPortfoliosFromSupabase = () => fetchTableRows<StudentPortfolio>('portfolios');
export const fetchAllLeadsFromSupabase = () => fetchTableRows<Lead>('leads');
export const fetchAllInvoicesFromSupabase = () => fetchTableRows<Invoice>('invoices');
export const fetchAllPaymentsFromSupabase = () => fetchTableRows<PaymentRecord>('payments');
export const fetchAllOfferLettersFromSupabase = () => fetchTableRows<OfferLetter>('offer_letters');

export async function syncAllDatabaseToSupabase(snapshot: {
  users?: User[];
  courses?: Course[];
  students?: StudentProfile[];
  leads?: Lead[];
  payments?: PaymentRecord[];
  invoices?: Invoice[];
  certificates?: Certificate[];
  offerLetters?: OfferLetter[];
  resumes?: StudentResume[];
  portfolios?: StudentPortfolio[];
  notifications?: NotificationItem[];
  emailLogs?: EmailDispatchRecord[];
  whatsappLogs?: WhatsAppDispatchRecord[];
  fullSnapshot?: Record<string, any>;
}) {
  const counts = {
    users: 0,
    courses: 0,
    students: 0,
    leads: 0,
    payments: 0,
    invoices: 0,
    certificates: 0,
    offerLetters: 0,
    resumes: 0,
    portfolios: 0,
    emailLogs: 0,
    whatsappLogs: 0,
    snapshotSynced: false,
  };

  for (const u of snapshot.users || []) {
    if (await syncUserToSupabase(u)) counts.users++;
  }
  for (const c of snapshot.courses || []) {
    if (await syncCourseToSupabase(c)) counts.courses++;
  }
  for (const s of snapshot.students || []) {
    if (await syncStudentToSupabase(s)) counts.students++;
  }
  for (const l of snapshot.leads || []) {
    if (await syncLeadToSupabase(l)) counts.leads++;
  }
  for (const p of snapshot.payments || []) {
    if (await syncPaymentToSupabase(p)) counts.payments++;
  }
  for (const i of snapshot.invoices || []) {
    if (await syncInvoiceToSupabase(i)) counts.invoices++;
  }
  for (const cert of snapshot.certificates || []) {
    if (await syncCertificateToSupabase(cert)) counts.certificates++;
  }
  for (const ol of snapshot.offerLetters || []) {
    if (await syncOfferLetterToSupabase(ol)) counts.offerLetters++;
  }
  for (const r of snapshot.resumes || []) {
    if (await syncResumeToSupabase(r)) counts.resumes++;
  }
  for (const pf of snapshot.portfolios || []) {
    if (await syncPortfolioToSupabase(pf)) counts.portfolios++;
  }
  for (const e of (snapshot.emailLogs || []).slice(0, 50)) {
    if (await syncEmailLogToSupabase(e)) counts.emailLogs++;
  }
  for (const w of (snapshot.whatsappLogs || []).slice(0, 50)) {
    if (await syncWhatsAppLogToSupabase(w)) counts.whatsappLogs++;
  }
  if (snapshot.fullSnapshot) {
    const snapRes = await syncSnapshotToSupabase(snapshot.fullSnapshot);
    counts.snapshotSynced = snapRes.ok;
  }

  return counts;
}

