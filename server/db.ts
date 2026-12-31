import crypto from 'crypto';
import type {
  User,
  StudentProfile,
  MentorProfile,
  BDEProfile,
  Course,
  CourseModule,
  Lesson,
  Quiz,
  QuizAttempt,
  CareerChecklist,
  Assignment,
  AssignmentSubmission,
  Assessment,
  AssessmentAttempt,
  Project,
  ProjectSubmission,
  Batch,
  ScheduledClass,
  AttendanceRecord,
  Lead,
  PaymentRecord,
  Invoice,
  Certificate,
  ChatMessage,
  Meeting,
  StudentResume,
  StudentPortfolio,
  NotificationItem,
  AuditLog,
  SystemSettings,
  Role,
  AttendanceSession,
  AttendanceRequest,
  StudentDailyGoal,
  SocialMonitorProfile,
  BDEWhatsAppMessage,
  Expense,
  ActivityItem,
  CourseMaterial,
  LeetCodeReviewRequest,
  OfferLetter,
  AdmissionRequest,
  RazorpayPaymentLinkRecord,
  NotificationLogRecord,
  AutoPilotSettings,
  EmailDispatchRecord,
  CareerPathSelectionRecord,
  SimulatedLinkedInPostRecord,
  SocialOptimizerProfileRecord,
  LeetCodeUserProgressRecord,
  WhatsAppDispatchRecord,
  JobPosting,
  JobDailySyncMeta,
  InterviewSession,
} from './types.ts';
import { plannedCourses, plannedModules, plannedLessons, plannedQuizzes, PLANNED_COURSE_IDS } from './plannedCourses.ts';
import {
  isSupabaseConfigured,
  syncSnapshotToSupabase,
  fetchSnapshotFromSupabase,
  fetchAllUsersFromSupabase,
  fetchAllStudentsFromSupabase,
  fetchAllResumesFromSupabase,
  fetchAllPortfoliosFromSupabase,
  fetchAllLeadsFromSupabase,
  fetchAllInvoicesFromSupabase,
  fetchAllPaymentsFromSupabase,
  fetchAllOfferLettersFromSupabase,
} from './supabase.ts';
import { broadcastRealtimeEvent } from './realtimeBus.ts';
import {
  bindStudentToStudyPlanAndBatch,
  createSeedStudyPlanBatches,
  ensureStudentBioPortfolio,
  FIRST_BATCH_START_DATE,
  FIRST_BATCH_END_DATE,
} from './mentorBindingService.ts';

export interface DatabaseSchema {
  users: User[];
  students: StudentProfile[];
  mentors: MentorProfile[];
  bdes: BDEProfile[];
  activities: ActivityItem[];
  courses: Course[];
  modules: CourseModule[];
  lessons: Lesson[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  careerChecklists: CareerChecklist[];
  assignments: Assignment[];
  assignmentSubmissions: AssignmentSubmission[];
  assessments: Assessment[];
  assessmentAttempts: AssessmentAttempt[];
  projects: Project[];
  projectSubmissions: ProjectSubmission[];
  batches: Batch[];
  classes: ScheduledClass[];
  attendanceRecords: AttendanceRecord[];
  attendanceSessions: AttendanceSession[];
  attendanceRequests: AttendanceRequest[];
  studentDailyGoals: StudentDailyGoal[];
  socialMonitors: SocialMonitorProfile[];
  leads: Lead[];
  bdeWhatsAppMessages: BDEWhatsAppMessage[];
  admissionRequests: AdmissionRequest[];
  paymentLinks: RazorpayPaymentLinkRecord[];
  notificationLogs: NotificationLogRecord[];
  payments: PaymentRecord[];
  invoices: Invoice[];
  expenses: Expense[];
  certificates: Certificate[];
  messages: ChatMessage[];
  meetings: Meeting[];
  resumes: StudentResume[];
  portfolios: StudentPortfolio[];
  notifications: NotificationItem[];
  materials: CourseMaterial[];
  leetcodeReviews: LeetCodeReviewRequest[];
  offerLetters: OfferLetter[];
  auditLogs: AuditLog[];
  settings: SystemSettings;
  permissions: Record<Role, string[]>;
  careerPathSelections: Record<string, CareerPathSelectionRecord>;
  linkedInPosts: SimulatedLinkedInPostRecord[];
  socialOptimizerProfiles: Record<string, SocialOptimizerProfileRecord>;
  roadmapStates: Record<string, number[]>;
  autoPilotSettings: Record<string, AutoPilotSettings>;
  leetcodeProgress: Record<string, LeetCodeUserProgressRecord>;
  emailLogs: EmailDispatchRecord[];
  whatsappLogs: WhatsAppDispatchRecord[];
  jobs: JobPosting[];
  jobDailyMeta?: JobDailySyncMeta;
  interviewSessions?: InterviewSession[];
}

const isVercelServerless =
  !!process.env.VERCEL ||
  !!process.env.VERCEL_ENV ||
  !!process.env.NOW_REGION ||
  !!process.env.AWS_LAMBDA_FUNCTION_NAME;

export interface StoredCredentialEntry {
  id: string;
  deplorix_id: string;
  email: string;
  phone?: string;
  password_hash: string;
  role: Role;
  first_login?: boolean;
  updated_at: string;
}

// In-memory credential cache (persistent source of truth is Supabase public.users)
const memoryCredentialVault: Record<string, StoredCredentialEntry> = {};

function readCredentialVault(): Record<string, StoredCredentialEntry> {
  return memoryCredentialVault;
}

function writeCredentialVault(vault: Record<string, StoredCredentialEntry>) {
  if (vault === memoryCredentialVault) return;
  for (const key of Object.keys(memoryCredentialVault)) {
    delete memoryCredentialVault[key];
  }
  Object.assign(memoryCredentialVault, vault);
}

export function persistUserCredentialHash(user: Partial<User> | null | undefined): void {
  if (!user || !user.id || !user.password_hash || typeof user.password_hash !== 'string') return;
  const vault = readCredentialVault();
  vault[user.id] = {
    id: user.id,
    deplorix_id: normalizeIdStr(user.deplorix_id),
    email: String(user.email || '').trim().toLowerCase(),
    phone: String(user.phone || '').trim(),
    password_hash: user.password_hash,
    role: (user.role || 'STUDENT') as Role,
    first_login: user.first_login,
    updated_at: user.updated_at || new Date().toISOString(),
  };
  writeCredentialVault(vault);
}

export function findStoredCredentialHash(userId?: string | null, deplorixId?: string | null, email?: string | null): string {
  const vault = readCredentialVault();
  if (userId && vault[userId]?.password_hash) {
    return vault[userId].password_hash;
  }
  const normDid = normalizeIdStr(deplorixId).toUpperCase();
  const cleanEmail = String(email || '').trim().toLowerCase();
  for (const entry of Object.values(vault)) {
    if (!entry?.password_hash) continue;
    if (normDid && normalizeIdStr(entry.deplorix_id).toUpperCase() === normDid) {
      return entry.password_hash;
    }
    if (cleanEmail && (entry.email || '').toLowerCase() === cleanEmail) {
      return entry.password_hash;
    }
  }
  return '';
}

export function removeUserCredentialHash(userId?: string | null, deplorixId?: string | null): void {
  const vault = readCredentialVault();
  let changed = false;
  if (userId && vault[userId]) {
    delete vault[userId];
    changed = true;
  }
  const normDid = normalizeIdStr(deplorixId).toUpperCase();
  if (normDid) {
    for (const [k, entry] of Object.entries(vault)) {
      if (entry && normalizeIdStr(entry.deplorix_id).toUpperCase() === normDid) {
        delete vault[k];
        changed = true;
      }
    }
  }
  if (changed) writeCredentialVault(vault);
}

// Password hashing utility using built-in PBKDF2
export function hashPassword(password: string): string {
  const salt = 'dlx_salt_secure_2026';
  return crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
}

export function verifyPassword(password: string, hash: string): boolean {
  if (!password || !hash || typeof password !== 'string' || typeof hash !== 'string') return false;
  try {
    return hashPassword(password) === hash;
  } catch {
    return false;
  }
}

// Secret key for stateless HMAC-signed session tokens
const SESSION_SECRET = process.env.SESSION_SECRET || 'deplorix_secure_session_key_2026_vercel_prod';

// Global active sessions cache: token -> User
export const sessions = new Map<string, { user: User; expiresAt: number }>();
// Explicitly revoked session tokens (stored by sha256 digest until expiry) so logged-out stateless tokens are rejected
const revokedSessions = new Map<string, number>();

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function isTokenRevoked(token: string): boolean {
  const digest = hashSessionToken(token);
  const exp = revokedSessions.get(digest);
  if (!exp) return false;
  if (Date.now() > exp) {
    revokedSessions.delete(digest);
    return false;
  }
  return true;
}

export interface SessionStudentClaims {
  cid?: string;
  ecids?: string[];
  col?: string;
  mid?: string;
  vu?: string;
  enr?: string;
  pp?: number;
}

export function normalizeIdStr(val?: string | null): string {
  return String(val || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-');
}

export function ensureSessionEntitiesInDb(user: User, claims?: SessionStudentClaims): User {
  const normDid = normalizeIdStr(user.deplorix_id).toUpperCase();
  const cleanEmail = String(user.email || '').trim().toLowerCase();
  const users = db.get('users') || [];
  let dbUser = users.find(
    (u) =>
      u &&
      (u.id === user.id ||
        (normDid && normalizeIdStr(u.deplorix_id).toUpperCase() === normDid) ||
        (cleanEmail && (u.email || '').trim().toLowerCase() === cleanEmail))
  );

  const resolveRecoverableHash = (target: Partial<User>): string => {
    const stored = findStoredCredentialHash(target.id, target.deplorix_id, target.email);
    if (stored) return stored;
    const tDid = normalizeIdStr(target.deplorix_id).toUpperCase();
    const tEmail = String(target.email || '').trim().toLowerCase();
    const matchedLead = (db.get('leads') || []).find((l) => {
      if (!l) return false;
      const wkId = normalizeIdStr(l.welcome_kit?.deplorix_id || l.booking_details?.generated_student_id).toUpperCase();
      return (tDid && wkId === tDid) || (tEmail && (l.email || '').trim().toLowerCase() === tEmail);
    });
    const tempPw = matchedLead?.welcome_kit?.temp_password || matchedLead?.booking_details?.generated_temp_password;
    return tempPw ? hashPassword(String(tempPw).replace(/[\u200B-\u200D\uFEFF]/g, '').trim()) : '';
  };

  let dbMutated = false;

  if (!dbUser) {
    const candidateHash = user.password_hash || resolveRecoverableHash(user);
    const clonedUser: User = {
      ...user,
      password_hash: candidateHash || '',
    };
    users.push(clonedUser);
    dbUser = clonedUser;
    if (clonedUser.password_hash) {
      persistUserCredentialHash(clonedUser);
    }
    dbMutated = true;
  } else {
    if (!dbUser.password_hash) {
      const recovered = user.password_hash || resolveRecoverableHash(dbUser);
      if (recovered) {
        dbUser.password_hash = recovered;
        persistUserCredentialHash(dbUser);
        dbMutated = true;
      }
    } else if (user.password_hash && user.password_hash !== dbUser.password_hash) {
      // Keep authoritative non-empty hash in dbUser unless caller explicitly provided a newer updated_at
      const callerTime = user.updated_at ? new Date(user.updated_at).getTime() : 0;
      const dbTime = dbUser.updated_at ? new Date(dbUser.updated_at).getTime() : 0;
      if (callerTime > dbTime) {
        dbUser.password_hash = user.password_hash;
        persistUserCredentialHash(dbUser);
        dbMutated = true;
      }
    }
  }

  if (dbMutated) {
    try {
      db.save();
    } catch {}
  }

  if (dbUser.role === 'STUDENT') {
    const students = db.get('students') || [];
    const leads = db.get('leads') || [];
    let existingStudent = students.find(
      (s) =>
        s &&
        (s.user_id === dbUser!.id ||
          (normDid && normalizeIdStr(s.deplorix_id).toUpperCase() === normDid))
    );

    if (!existingStudent) {
      const matchedLead = leads.find(
        (l) =>
          l &&
          ((l.welcome_kit?.deplorix_id && normalizeIdStr(l.welcome_kit.deplorix_id).toUpperCase() === normDid) ||
            (l.booking_details?.generated_student_id && normalizeIdStr(l.booking_details.generated_student_id).toUpperCase() === normDid) ||
            (dbUser!.email && l.email && l.email.toLowerCase() === dbUser!.email.toLowerCase()))
      );
      const targetCourseId = claims?.cid || matchedLead?.booking_details?.course_id || matchedLead?.course_id || 'crs_02';
      const enrolledIds =
        claims?.ecids && claims.ecids.length > 0
          ? claims.ecids
          : [targetCourseId];
      const courseModules = (db.get('modules') || [])
        .filter((m) => m && m.course_id === targetCourseId)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      const enrollmentDate =
        claims?.enr ||
        (dbUser.created_at ? dbUser.created_at.split('T')[0] : new Date().toISOString().split('T')[0]);
      const enrBaseMs = Date.parse(`${String(enrollmentDate).slice(0, 10)}T00:00:00.000Z`) || Date.now();
      const validUntilISO =
        dbUser.access_expires_at ||
        claims?.vu ||
        new Date(enrBaseMs + 90 * 24 * 3600 * 1000).toISOString();

      existingStudent = {
        id: 'stu_prof_' + dbUser.id.replace(/^usr_/, ''),
        user_id: dbUser.id,
        deplorix_id: dbUser.deplorix_id,
        name: dbUser.name,
        email: dbUser.email,
        phone: dbUser.phone || '',
        college: claims?.col || matchedLead?.college || 'DeploriX Academy',
        degree: matchedLead?.qualification || 'B.Tech / B.E',
        year: matchedLead?.year || '2026',
        career_goal: 'Software Engineer',
        course_id: targetCourseId,
        enrolled_course_ids: enrolledIds,
        batch_id: matchedLead?.booking_details?.batch_id || '',
        mentor_id: claims?.mid || matchedLead?.booking_details?.mentor_id || (db.get('mentors') || [])[0]?.user_id || 'usr_mnt_01',
        enrollment_date: enrollmentDate,
        validity_days: 90,
        valid_until: validUntilISO.includes('T') ? validUntilISO.split('T')[0] : validUntilISO,
        price_paid: claims?.pp ?? matchedLead?.booking_details?.final_amount ?? matchedLead?.budget ?? 0,
        course_progress: 0,
        attendance_percentage: 0,
        career_readiness_score: 0,
        status: 'ACTIVE',
        completed_module_ids: [],
        unlocked_module_ids: courseModules.length > 0 ? [courseModules[0].id] : [],
        completed_lesson_ids: [],
        xp: 0,
        streak: 0,
        badges: [],
      };
      students.push(existingStudent);
      bindStudentToStudyPlanAndBatch(existingStudent, {
        course_id: targetCourseId,
        batch_id: matchedLead?.booking_details?.batch_id,
        mentor_id: claims?.mid || matchedLead?.booking_details?.mentor_id,
      });
      ensureStudentBioPortfolio(existingStudent, dbUser);
      try {
        db.save();
      } catch {}
    } else if (!existingStudent.batch_id || !existingStudent.mentor_id || !existingStudent.portfolio_url) {
      if (!existingStudent.batch_id || !existingStudent.mentor_id) {
        bindStudentToStudyPlanAndBatch(existingStudent, {
          course_id: existingStudent.course_id || claims?.cid || 'crs_02',
          batch_id: existingStudent.batch_id || undefined,
          mentor_id: existingStudent.mentor_id || claims?.mid || undefined,
        });
      }
      if (!existingStudent.portfolio_url || existingStudent.portfolio_url.includes('deployer.deplorix.app')) {
        ensureStudentBioPortfolio(existingStudent, dbUser);
      }
    }
  }

  return dbUser;
}

export function createSession(user: User, studentMeta?: Partial<StudentProfile> | null): string {
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000 * 7; // 7 days
  let stu = studentMeta;
  if (!stu && user.role === 'STUDENT') {
    const normDid = normalizeIdStr(user.deplorix_id).toUpperCase();
    stu = (db.get('students') || []).find(
      (s) => s && (s.user_id === user.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normDid)
    ) || null;
  }

  const payloadObj: Record<string, any> = {
    uid: user.id,
    did: user.deplorix_id,
    role: user.role,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    status: user.status || 'ACTIVE',
    first_login: Boolean(user.first_login),
    access_expires_at: user.access_expires_at || undefined,
    exp: expiresAt,
  };
  if (stu) {
    if (stu.course_id) payloadObj.cid = stu.course_id;
    if (stu.enrolled_course_ids?.length) payloadObj.ecids = stu.enrolled_course_ids;
    if (stu.college) payloadObj.col = stu.college;
    if (stu.mentor_id) payloadObj.mid = stu.mentor_id;
    if (stu.valid_until) payloadObj.vu = stu.valid_until;
    if (stu.enrollment_date) payloadObj.enr = stu.enrollment_date;
    if (typeof stu.price_paid === 'number') payloadObj.pp = stu.price_paid;
  }

  const b64Payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(b64Payload)
    .digest('base64url');

  const token = `dlx_${b64Payload}.${signature}`;
  sessions.set(token, { user, expiresAt });
  return token;
}

export function getSession(token: string): User | null {
  if (!token || typeof token !== 'string') return null;
  if (isTokenRevoked(token)) return null;

  // 1. Fast in-memory hit (always resolve live User record from DB when present)
  const cached = sessions.get(token);
  if (cached) {
    if (Date.now() > cached.expiresAt) {
      sessions.delete(token);
      return null;
    }
    const normDid = normalizeIdStr(cached.user.deplorix_id).toUpperCase();
    const freshUser = db.get('users').find(
      (u) => u && (u.id === cached.user.id || normalizeIdStr(u.deplorix_id).toUpperCase() === normDid)
    );
    if (freshUser) {
      cached.user = freshUser;
      ensureSessionEntitiesInDb(freshUser);
      return freshUser;
    }
    const hydrated = ensureSessionEntitiesInDb(cached.user);
    cached.user = hydrated;
    return hydrated;
  }

  // 2. Stateless HMAC token verification for multi-lambda serverless deployments (Vercel)
  try {
    if (token.startsWith('dlx_') && token.includes('.')) {
      const tokenBody = token.slice(4);
      const dotIndex = tokenBody.indexOf('.');
      if (dotIndex === -1) return null;

      const b64Payload = tokenBody.substring(0, dotIndex);
      const signature = tokenBody.substring(dotIndex + 1);

      const expectedSig = crypto
        .createHmac('sha256', SESSION_SECRET)
        .update(b64Payload)
        .digest('base64url');

      if (signature !== expectedSig) {
        return null;
      }

      const payload = JSON.parse(Buffer.from(b64Payload, 'base64url').toString('utf-8'));
      if (!payload.uid || !payload.exp || Date.now() > payload.exp) {
        return null;
      }

      const normDid = normalizeIdStr(payload.did).toUpperCase();
      // Look up user from local DB first
      const localUser = db.get('users').find(
        (u) => u && (u.id === payload.uid || (normDid && normalizeIdStr(u.deplorix_id).toUpperCase() === normDid))
      );
      if (localUser) {
        ensureSessionEntitiesInDb(localUser, {
          cid: payload.cid,
          ecids: payload.ecids,
          col: payload.col,
          mid: payload.mid,
          vu: payload.vu,
          enr: payload.enr,
          pp: payload.pp,
        });
        sessions.set(token, { user: localUser, expiresAt: payload.exp });
        return localUser;
      }

      // Reconstruct verified session user from HMAC-signed claims when request lands on another Vercel Lambda
      if (payload.role && payload.did) {
        const storedHash = findStoredCredentialHash(payload.uid, payload.did, payload.email);
        const statelessUser: User = {
          id: payload.uid,
          deplorix_id: payload.did,
          role: payload.role,
          name: payload.name || payload.did,
          email: payload.email || '',
          phone: payload.phone || '',
          password_hash: storedHash,
          status: payload.status || 'ACTIVE',
          first_login: Boolean(payload.first_login),
          avatar: payload.avatar || '',
          access_expires_at: payload.access_expires_at,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        const persisted = ensureSessionEntitiesInDb(statelessUser, {
          cid: payload.cid,
          ecids: payload.ecids,
          col: payload.col,
          mid: payload.mid,
          vu: payload.vu,
          enr: payload.enr,
          pp: payload.pp,
        });
        sessions.set(token, { user: persisted, expiresAt: payload.exp });
        return persisted;
      }
    }
  } catch {
    // Ignore parse error and return null
  }

  return null;
}

export function syncSessionUser(updatedUser: User): void {
  for (const [, entry] of sessions.entries()) {
    if (entry.user.id === updatedUser.id) {
      entry.user = updatedUser;
    }
  }
}

export function deleteSession(token: string): void {
  const existing = sessions.get(token);
  const exp = existing?.expiresAt || (Date.now() + 7 * 24 * 60 * 60 * 1000);
  if (token) {
    revokedSessions.set(hashSessionToken(token), exp);
  }
  sessions.delete(token);
}

export function deleteUserSessions(userId: string): void {
  for (const [token, entry] of sessions.entries()) {
    if (entry.user.id === userId) {
      revokedSessions.set(hashSessionToken(token), entry.expiresAt);
      sessions.delete(token);
    }
  }
}

class DeplorixDatabase {
  private data: DatabaseSchema;
  private lastHydratedAt = 0;
  private hydrationPromise: Promise<boolean> | null = null;
  private pendingSnapshotTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.data = this.loadOrSeed();
  }

  private loadOrSeed(): DatabaseSchema {
    // All persistent state is stored in Supabase; start in memory from structural seed
    // and hydrate live records via hydrateFromSupabase().
    return this.generateSeedData();
  }

  public save() {
    // Persist directly to Supabase snapshot mirror (no local JSON file storage)
    if (isSupabaseConfigured()) {
      if (isVercelServerless) {
        syncSnapshotToSupabase(this.data).catch(() => {});
      } else {
        if (this.pendingSnapshotTimer) clearTimeout(this.pendingSnapshotTimer);
        this.pendingSnapshotTimer = setTimeout(() => {
          syncSnapshotToSupabase(this.data).catch(() => {});
        }, 250);
      }
    }
  }

  public async saveAndFlush(): Promise<{ ok: boolean; error?: string }> {
    this.lastHydratedAt = Date.now();
    if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase not configured' };
    try {
      return await syncSnapshotToSupabase(this.data);
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Snapshot flush failed' };
    }
  }

  public async flushToSupabase(): Promise<boolean> {
    const res = await this.saveAndFlush();
    return res.ok;
  }

  public getFullSnapshot(): DatabaseSchema {
    return this.data;
  }

  private mergeById<T extends Record<string, any>>(localArr: T[], remoteArr: T[], idKey = 'id'): T[] {
    if (!Array.isArray(remoteArr) || remoteArr.length === 0) return localArr;
    const map = new Map<string, T>();
    for (const item of localArr) {
      if (item && item[idKey]) map.set(String(item[idKey]), item);
    }
    for (const rItem of remoteArr) {
      if (rItem && rItem[idKey]) {
        const key = String(rItem[idKey]);
        const existing = map.get(key);
        if (!existing) {
          map.set(key, rItem);
        } else {
          // Prefer whichever has a newer updated_at timestamp, never wiping non-empty password_hash
          const rTime = rItem.updated_at ? new Date(rItem.updated_at).getTime() : 0;
          const lTime = existing.updated_at ? new Date(existing.updated_at).getTime() : 0;
          if (rTime >= lTime) {
            const combined = { ...existing, ...rItem };
            if (!rItem.password_hash && existing.password_hash) {
              (combined as any).password_hash = existing.password_hash;
            }
            map.set(key, combined);
          } else {
            const kept = { ...existing };
            if (!existing.password_hash && rItem.password_hash) {
              (kept as any).password_hash = rItem.password_hash;
            }
            map.set(key, kept);
          }
        }
      }
    }
    return Array.from(map.values());
  }

  /**
   * Lightweight auth hydration for POST /api/auth/login:
   * Fetches only public.users and public.students (~11 KB) instead of the full 9-table + 419 KB snapshot,
   * preventing Vercel FUNCTION_INVOCATION_TIMEOUT on cold starts.
   */
  public async hydrateAuthFromSupabase(): Promise<boolean> {
    if (!isSupabaseConfigured()) return false;
    try {
      const [remoteUsers, remoteStudents] = await Promise.all([
        fetchAllUsersFromSupabase().catch(() => null),
        fetchAllStudentsFromSupabase().catch(() => null),
      ]);
      let changed = false;
      if (Array.isArray(remoteUsers)) {
        const prevUserMap = new Map<string, any>();
        for (const u of this.data.users || []) {
          if (u?.id) prevUserMap.set(String(u.id), u);
        }
        this.data.users = remoteUsers.map((ru: any) => {
          const existing = prevUserMap.get(String(ru.id));
          if (!existing) return ru;
          const combined = { ...existing, ...ru };
          if (!ru.password_hash && existing.password_hash) {
            combined.password_hash = existing.password_hash;
          }
          return combined;
        });
        changed = true;
      }
      if (Array.isArray(remoteStudents)) {
        const prevStudentMap = new Map<string, any>();
        for (const s of this.data.students || []) {
          if (s?.id) prevStudentMap.set(String(s.id), s);
        }
        this.data.students = remoteStudents.map((rs: any) => {
          const existing = prevStudentMap.get(String(rs.id));
          return existing ? { ...existing, ...rs } : rs;
        });
        changed = true;
      }
      return changed;
    } catch {
      return false;
    }
  }

  public async hydrateFromSupabase(force = false): Promise<boolean> {
    if (!isSupabaseConfigured()) return false;
    const ttlMs = isVercelServerless ? 2500 : 15000;
    if (!force && Date.now() - this.lastHydratedAt < ttlMs) {
      return true;
    }
    if (this.hydrationPromise) {
      return this.hydrationPromise;
    }

    this.hydrationPromise = (async () => {
      try {
        const beforeSnapshot = JSON.stringify(this.data);
        const [
          snapshotRes,
          remoteUsers,
          remoteStudents,
          remoteResumes,
          remotePortfolios,
          remoteLeads,
          remoteInvoices,
          remotePayments,
          remoteOfferLetters,
        ] = await Promise.all([
          fetchSnapshotFromSupabase().catch(() => null),
          fetchAllUsersFromSupabase().catch(() => null),
          fetchAllStudentsFromSupabase().catch(() => null),
          fetchAllResumesFromSupabase().catch(() => []),
          fetchAllPortfoliosFromSupabase().catch(() => []),
          fetchAllLeadsFromSupabase().catch(() => null),
          fetchAllInvoicesFromSupabase().catch(() => []),
          fetchAllPaymentsFromSupabase().catch(() => []),
          fetchAllOfferLettersFromSupabase().catch(() => []),
        ]);

        let changed = false;

        if (snapshotRes?.payload && typeof snapshotRes.payload === 'object') {
          const remote = snapshotRes.payload as Partial<DatabaseSchema>;
          const arrayKeys: Array<keyof DatabaseSchema> = [
            'users',
            'students',
            'mentors',
            'bdes',
            'batches',
            'courses',
            'modules',
            'lessons',
            'quizzes',
            'quizAttempts',
            'careerChecklists',
            'assignments',
            'assignmentSubmissions',
            'assessments',
            'assessmentAttempts',
            'projects',
            'projectSubmissions',
            'classes',
            'attendanceRecords',
            'attendanceSessions',
            'attendanceRequests',
            'studentDailyGoals',
            'socialMonitors',
            'leads',
            'bdeWhatsAppMessages',
            'admissionRequests',
            'notificationLogs',
            'payments',
            'invoices',
            'expenses',
            'certificates',
            'messages',
            'meetings',
            'resumes',
            'portfolios',
            'notifications',
            'materials',
            'jobs',
            'leetcodeReviews',
            'offerLetters',
            'emailLogs',
            'whatsappLogs',
          ];

          const RETIRED_COURSE_IDS = new Set(['crs_04', 'crs_05', 'crs_07', 'crs_08', 'crs_09', 'crs_10']);
          const isAllowedCourseItem = (item: any) => {
            if (!item) return false;
            const cid = item.course_id || item.id;
            return !RETIRED_COURSE_IDS.has(String(cid));
          };
          for (const key of arrayKeys) {
            if (key === 'users' && Array.isArray(remoteUsers)) continue;
            if (key === 'students' && Array.isArray(remoteStudents)) continue;
            if (key === 'leads' && Array.isArray(remoteLeads)) continue;
            const remoteVal = remote[key];
            if (Array.isArray(remoteVal) && remoteVal.length > 0) {
              if (key === 'courses' || key === 'modules' || key === 'lessons' || key === 'quizzes') {
                // Keep exact planned catalog synced with Supabase without resurrecting retired courses/lessons
                (this.data as any)[key] = (remoteVal as any[]).filter(isAllowedCourseItem);
              } else {
                const filtered =
                  key === 'projects' || key === 'assignments' || key === 'assessments'
                    ? (remoteVal as any[]).filter(isAllowedCourseItem)
                    : (remoteVal as any[]);
                (this.data as any)[key] = this.mergeById((this.data[key] as any[]) || [], filtered);
              }
              changed = true;
            }
          }
          // Guarantee retired courses never remain in memory even from older snapshots
          this.data.courses = (this.data.courses || []).filter((c) => PLANNED_COURSE_IDS.has(c.id) || !RETIRED_COURSE_IDS.has(c.id));

          // Keep the 4 first-batch cohorts aligned strictly to Mon Jan 4 – Wed Mar 31, 2027 (Mon–Fri)
          const FIRST_BATCH_CODES: Record<string, string> = {
            bat_crs_01: 'DLX-PYFS-2027',
            bat_crs_02: 'DLX-JAVA-2027',
            bat_crs_03: 'DLX-PYDS-2027',
            bat_crs_06: 'DLX-UIUX-2027',
          };
          this.data.batches = (this.data.batches || [])
            .filter((b) => b && !RETIRED_COURSE_IDS.has(String(b.course_id)))
            .map((b) => {
              if (FIRST_BATCH_CODES[b.id]) {
                return {
                  ...b,
                  code: FIRST_BATCH_CODES[b.id],
                  start_date: FIRST_BATCH_START_DATE,
                  end_date: FIRST_BATCH_END_DATE,
                  schedule_timing: 'Mon - Fri · 10:00 AM IST',
                };
              }
              return b;
            });

          if (remote.jobDailyMeta && typeof remote.jobDailyMeta === 'object') {
            this.data.jobDailyMeta = remote.jobDailyMeta;
            changed = true;
          }

          const recordKeys: Array<keyof DatabaseSchema> = [
            'careerPathSelections',
            'socialOptimizerProfiles',
            'roadmapStates',
            'autoPilotSettings',
            'leetcodeProgress',
          ];
          for (const rKey of recordKeys) {
            const remoteObj = remote[rKey];
            if (remoteObj && typeof remoteObj === 'object') {
              (this.data as any)[rKey] = { ...((this.data[rKey] as any) || {}), ...(remoteObj as any) };
              changed = true;
            }
          }
          if (remote.settings) {
            this.data.settings = { ...this.data.settings, ...remote.settings };
            changed = true;
          }
        }

        // public.users and public.students are authoritative when fetched cleanly:
        // rows deleted directly in Supabase must NOT be resurrected from the snapshot.
        if (Array.isArray(remoteUsers)) {
          const prevUserMap = new Map<string, any>();
          for (const u of this.data.users || []) {
            if (u?.id) prevUserMap.set(String(u.id), u);
          }
          const snapUsers = (snapshotRes?.payload as any)?.users;
          if (Array.isArray(snapUsers)) {
            for (const u of snapUsers) {
              if (!u?.id) continue;
              const existing = prevUserMap.get(String(u.id));
              if (!existing) {
                prevUserMap.set(String(u.id), u);
              } else if (u.last_active_at) {
                const snapTs = Date.parse(u.last_active_at);
                const prevTs = existing.last_active_at ? Date.parse(existing.last_active_at) : 0;
                if (Number.isFinite(snapTs) && snapTs >= (Number.isFinite(prevTs) ? prevTs : 0)) {
                  existing.last_active_at = u.last_active_at;
                  existing.is_online = u.is_online;
                }
              }
            }
          }
          this.data.users = remoteUsers.map((ru: any) => {
            const existing = prevUserMap.get(String(ru.id));
            if (!existing) return ru;
            const combined = { ...existing, ...ru };
            if (!ru.password_hash && existing.password_hash) {
              combined.password_hash = existing.password_hash;
            }
            if (ru.last_active_at == null && existing.last_active_at) {
              combined.last_active_at = existing.last_active_at;
            }
            if (ru.is_online == null && existing.is_online !== undefined) {
              combined.is_online = existing.is_online;
            }
            return combined;
          });
          changed = true;
        }
        if (Array.isArray(remoteStudents)) {
          const prevStudentMap = new Map<string, any>();
          for (const s of this.data.students || []) {
            if (s?.id) prevStudentMap.set(String(s.id), s);
          }
          const snapStudents = (snapshotRes?.payload as any)?.students;
          if (Array.isArray(snapStudents)) {
            for (const s of snapStudents) {
              if (!s?.id) continue;
              const existing = prevStudentMap.get(String(s.id));
              if (!existing) {
                prevStudentMap.set(String(s.id), s);
              } else {
                const snapDate = s.last_lesson_streak_date ? String(s.last_lesson_streak_date).slice(0, 10) : '';
                const prevDate = existing.last_lesson_streak_date ? String(existing.last_lesson_streak_date).slice(0, 10) : '';
                if (snapDate && (!prevDate || snapDate >= prevDate)) {
                  existing.last_lesson_streak_date = snapDate;
                  if (snapDate > prevDate && typeof s.streak === 'number') {
                    existing.streak = s.streak;
                  }
                }
                existing.longest_streak = Math.max(existing.longest_streak || 0, s.longest_streak || 0);
              }
            }
          }
          this.data.students = remoteStudents.map((rs: any) => {
            const existing = prevStudentMap.get(String(rs.id));
            if (!existing) return rs;
            const combined = { ...existing, ...rs };
            if (rs.last_lesson_streak_date == null && existing.last_lesson_streak_date) {
              combined.last_lesson_streak_date = existing.last_lesson_streak_date;
            }
            if (rs.longest_streak == null && existing.longest_streak != null) {
              combined.longest_streak = Math.max(existing.longest_streak || 0, combined.streak || 0);
            }
            return combined;
          });
          changed = true;
        }
        if (Array.isArray(remoteResumes) && remoteResumes.length > 0) {
          this.data.resumes = this.mergeById(this.data.resumes || [], remoteResumes);
          changed = true;
        }
        if (Array.isArray(remotePortfolios) && remotePortfolios.length > 0) {
          this.data.portfolios = this.mergeById(this.data.portfolios || [], remotePortfolios);
          changed = true;
        }
        if (Array.isArray(remoteLeads)) {
          const prevLeadMap = new Map<string, any>();
          for (const l of this.data.leads || []) {
            if (l?.id) prevLeadMap.set(String(l.id), l);
          }
          const snapLeads = (snapshotRes?.payload as any)?.leads;
          if (Array.isArray(snapLeads)) {
            for (const l of snapLeads) {
              if (l?.id && !prevLeadMap.has(String(l.id))) prevLeadMap.set(String(l.id), l);
            }
          }
          this.data.leads = remoteLeads.map((rl: any) => {
            const existing = prevLeadMap.get(String(rl.id));
            return existing ? { ...existing, ...rl } : rl;
          });
          changed = true;
        }
        if (Array.isArray(remoteInvoices) && remoteInvoices.length > 0) {
          this.data.invoices = this.mergeById(this.data.invoices || [], remoteInvoices);
          changed = true;
        }
        if (Array.isArray(remotePayments) && remotePayments.length > 0) {
          this.data.payments = this.mergeById(this.data.payments || [], remotePayments);
          changed = true;
        }
        if (Array.isArray(remoteOfferLetters) && remoteOfferLetters.length > 0) {
          this.data.offerLetters = this.mergeById(this.data.offerLetters || [], remoteOfferLetters);
          changed = true;
        }

        const hasActualDiff = changed && JSON.stringify(this.data) !== beforeSnapshot;
        this.lastHydratedAt = Date.now();
        return hasActualDiff;
      } catch {
        return false;
      } finally {
        this.hydrationPromise = null;
      }
    })();

    return this.hydrationPromise;
  }

  public resetToSeed() {
    this.data = this.generateSeedData();
    this.save();
    return this.data;
  }

  public get<K extends keyof DatabaseSchema>(table: K): DatabaseSchema[K] {
    return this.data[table];
  }

  public set<K extends keyof DatabaseSchema>(table: K, value: DatabaseSchema[K]) {
    this.data[table] = value;
    this.save();
  }

  public logAudit(
    actor: { id: string; deplorix_id: string; name: string; role: Role },
    action: string,
    entity: string,
    details: string,
    entity_id?: string,
    ip = '127.0.0.1',
    extra?: { status_code?: number; request_id?: string; method?: string; path?: string },
    skipSnapshot = false
  ) {
    const now = new Date().toISOString();
    const log: AuditLog = {
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      user_id: actor.id,
      deplorix_id: actor.deplorix_id,
      user_name: actor.name,
      role: actor.role,
      actor_name: actor.name,
      actor_role: actor.role,
      timestamp: now,
      action,
      entity,
      entity_id,
      details,
      ip_address: ip,
      created_at: now,
      status_code: extra?.status_code,
      request_id: extra?.request_id,
      method: extra?.method,
      path: extra?.path,
    };
    this.data.auditLogs.unshift(log);
    if (this.data.auditLogs.length > 500) {
      this.data.auditLogs = this.data.auditLogs.slice(0, 500);
    }
    if (!skipSnapshot) {
      this.save();
    }
    return log;
  }

  public addNotification(
    user_id: string,
    title: string,
    message: string,
    type = 'SYSTEM',
    link?: string,
    meta?: { priority?: 'NORMAL' | 'HIGH' | 'URGENT'; sender_name?: string; metadata?: any }
  ) {
    const notif: NotificationItem = {
      id: 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      user_id,
      type,
      title,
      message,
      is_read: false,
      link,
      priority: meta?.priority || 'NORMAL',
      sender_name: meta?.sender_name || 'DeploriX Learn',
      metadata: meta?.metadata,
      created_at: new Date().toISOString(),
    };
    this.data.notifications.unshift(notif);
    this.save();
    broadcastRealtimeEvent({
      event: 'notification_created',
      entity: 'NOTIFICATION',
      action: 'CREATED',
      target_user_id: user_id === 'ALL' ? undefined : user_id,
      data: notif,
    });
    return notif;
  }

  public addActivity(activity: Omit<ActivityItem, 'id' | 'timestamp'> & { timestamp?: string }) {
    const act: ActivityItem = {
      id: 'act_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      timestamp: activity.timestamp || new Date().toISOString(),
      ...activity,
    };
    if (!this.data.activities) {
      this.data.activities = [];
    }
    this.data.activities.unshift(act);
    if (this.data.activities.length > 200) {
      this.data.activities = this.data.activities.slice(0, 200);
    }
    this.save();
    return act;
  }

  private generateSeedData(): DatabaseSchema {
    const defaultPasswordHash = hashPassword('Password@123');

    // 1. Users
    const users: User[] = [
      {
        id: 'usr_sad_01',
        deplorix_id: 'DLX-SAD-000001',
        role: 'SUPER_ADMIN',
        name: 'Kiran Shetty',
        email: 'kiran.roomadda@gmail.com',
        phone: '+91 98450 11223',
        password_hash: defaultPasswordHash,
        status: 'ACTIVE',
        first_login: false,
        avatar: '/assets/images/avatar_super_admin_1790700041372.jpg',
        title: 'Executive Platform Director',
        bio: 'Super Administrator overseeing DeploriX Learn ecosystem operations, academic quality, and institutional growth.',
        created_at: '2026-01-01T08:00:00Z',
        updated_at: '2026-01-01T08:00:00Z',
        last_login_at: '2026-09-29T09:30:00Z',
      },
      {
        id: 'usr_adm_01',
        deplorix_id: 'DLX-ADM-000001',
        role: 'ADMIN',
        name: 'Rajesh Sharma',
        email: 'rajesh.admin@deplorix.com',
        phone: '+91 98220 44556',
        password_hash: defaultPasswordHash,
        status: 'ACTIVE',
        first_login: false,
        avatar: '/assets/images/avatar_super_admin_1790700041372.jpg',
        title: 'Academic Dean & Operations Manager',
        bio: 'Managing student admissions, faculty batch allocation, and course curriculum standards.',
        created_at: '2026-01-05T09:00:00Z',
        updated_at: '2026-01-05T09:00:00Z',
        last_login_at: '2026-09-29T08:45:00Z',
      },
      {
        id: 'usr_mnt_01',
        deplorix_id: 'DLX-MNT-000001',
        role: 'MENTOR',
        name: 'Vikram Malhotra',
        email: 'vikram.malhotra@deplorix.com',
        phone: '+91 97110 33445',
        password_hash: defaultPasswordHash,
        status: 'ACTIVE',
        first_login: false,
        avatar: '/assets/images/avatar_mentor_lead_1790700055705.jpg',
        title: 'Principal Full-Stack Architect & Senior Mentor',
        bio: '12+ years in cloud-native full-stack systems (TypeScript, React, Node.js, distributed databases). Individual student mentor.',
        created_at: '2026-01-10T10:00:00Z',
        updated_at: '2026-01-10T10:00:00Z',
        last_login_at: '2026-09-29T09:15:00Z',
      },
      {
        id: 'usr_bde_01',
        deplorix_id: 'DLX-BDE-000001',
        role: 'BDE',
        name: 'Arjun Verma',
        email: 'arjun.verma@deplorix.com',
        phone: '+91 99880 77665',
        password_hash: defaultPasswordHash,
        status: 'ACTIVE',
        first_login: false,
        avatar: '/assets/images/avatar_bde_lead_1790700087661.jpg',
        title: 'Lead Business Development Executive',
        bio: 'Spearheading campus outreach, student career counselling, and enterprise admissions partnerships.',
        created_at: '2026-01-15T11:00:00Z',
        updated_at: '2026-01-15T11:00:00Z',
        last_login_at: '2026-09-29T07:50:00Z',
      }
    ];

    // 2-5. Exact planned courses, Day 1->N curriculum modules, 497 Google Drive / YT video lessons & quizzes
    const courses: Course[] = plannedCourses.map((c) => ({ ...c }));
    const modules: CourseModule[] = plannedModules.map((m) => ({ ...m }));
    const lessons: Lesson[] = plannedLessons.map((l) => ({ ...l }));
    const quizzes: Quiz[] = plannedQuizzes.map((q) => ({ ...q }));

    // 7. Student Profiles (Zero starting state — created only upon Super Admin issuance)
    const students: StudentProfile[] = [];

    // 8. Mentor Profile
    const mentors: MentorProfile[] = [
      {
        id: 'mnt_prof_01',
        user_id: 'usr_mnt_01',
        deplorix_id: 'DLX-MNT-000001',
        name: 'Vikram Malhotra',
        email: 'vikram.malhotra@deplorix.com',
        phone: '+91 97110 33445',
        expertise: ['TypeScript & Node.js', 'React & Next.js', 'Java & Spring Boot', 'Python & Data Science', 'System Design', 'UI/UX & Growth'],
        experience: '12+ Years (Ex-Amazon, Razorpay Staff Engineer)',
        assigned_batch_ids: [],
        availability: 'Mon - Fri · 06:00 PM - 10:00 PM IST',
        rating: 4.9,
        classes_taken: 0,
        projects_reviewed: 0,
        linkedin_url: 'https://linkedin.com/in/vikram-malhotra-architect',
        github_url: 'https://github.com/vikram-malhotra-cloud',
        portfolio_url: 'https://vikrammalhotra.dev',
        bio: 'Distinguished Enterprise Architect with 12+ years building distributed services, providing individual 1-on-1 mentorship.',
      }
    ];

    // 6. Study-Plan Cohort Batches (Zero starting student_ids — auto-bound on enrollment)
    const batches: Batch[] = createSeedStudyPlanBatches(mentors, courses);
    mentors[0].assigned_batch_ids = batches.filter((b) => b.mentor_id === mentors[0].user_id).map((b) => b.id);

    // 9. BDE Profiles (Zeroed production metrics)
    const bdes: BDEProfile[] = [
      {
        id: 'bde_prof_01',
        user_id: 'usr_bde_01',
        deplorix_id: 'DLX-BDE-000001',
        name: 'Arjun Verma',
        monthly_target: 60000,
        current_revenue: 0,
        conversions_count: 0,
        active_leads_count: 0,
        commission_rate: 10,
        active_hours_today: 0,
        last_active_at: new Date().toISOString(),
        status: 'ACTIVE',
        target_bookings: 15,
        total_commission_earned: 0,
      }
    ];

    // 10. Projects
    const projects: Project[] = [
      {
        id: 'proj_01',
        course_id: 'crs_01',
        title: 'Project 01: Multi-Tenant Task & Workflow Engine',
        description: 'Build an end-to-end task collaboration system with role-based workspace permissions, optimistic updates, and activity feeds.',
        introduction: 'Modern SaaS teams rely on isolated multi-tenant workspaces where concurrent users update workflows in real time without overwriting each other’s data. In this capstone, you will architect a full-stack task orchestration platform demonstrating relational tenancy isolation, clean API contracts, and responsive Kanban interactions.',
        objectives: [
          'Implement relational data models with workspace isolation',
          'Build drag-and-drop Kanban boards with optimistic state',
          'Deploy on cloud infrastructure with automated CI/CD checks'
        ],
        tasks: [
          'Task 1: Design PostgreSQL schema with organizations, workspace_members, projects, tasks, and activity_logs tables.',
          'Task 2: Build authenticated Express/TypeScript REST endpoints enforcing tenant-level RBAC middleware.',
          'Task 3: Create React 19 Kanban workspace board with column transitions, priority filters, and optimistic UI rollback.',
          'Task 4: Implement live workspace activity stream and CSV/JSON sprint export.',
          'Task 5: Deploy frontend + backend, verify health endpoints, and write comprehensive README + architecture diagram.'
        ],
        requirements: [
          'Clean TypeScript on frontend and backend',
          'Relational database integration with migrations',
          'Working authentication with session tokens',
          'Responsive UI matching high-fidelity design standards'
        ],
        deliverables: [
          'Public GitHub repository with clean commit history and setup guide',
          'Live deployed application URL with working demo credentials',
          'Architectural notes covering database indexing and RBAC enforcement'
        ],
        rubric: [
          { criteria: 'Multi-Tenant Data Modeling & Security', weight: '30%' },
          { criteria: 'API Reliability & Error Handling', weight: '25%' },
          { criteria: 'Frontend UX & Optimistic State Sync', weight: '25%' },
          { criteria: 'Documentation & Live Deployment', weight: '20%' }
        ],
        technology: ['React 19', 'TypeScript', 'Node.js', 'PostgreSQL / Relational DB', 'Tailwind CSS'],
        deadline: '2027-02-26',
        is_unlocked: true,
      },
      {
        id: 'proj_02',
        course_id: 'crs_01',
        title: 'Project 02: High-Volume E-Commerce Checkout & Payment Engine',
        description: 'Architect a resilient payment checkout system with atomic stock deduction, cart reservation locks, and verified webhook idempotency.',
        introduction: 'High-concurrency commerce checkouts fail catastrophically when duplicate webhook retries double-credit orders or race conditions oversell limited inventory. You will engineer a production-grade checkout & ledger system backed by atomic transactions and idempotent webhook handlers.',
        objectives: [
          'Design ACID transaction wrappers preventing overselling',
          'Handle payment provider webhooks with cryptographic HMAC checks',
          'Generate downloadable PDF tax invoices and email receipts'
        ],
        tasks: [
          'Task 1: Build inventory reservation service with row-level locks and 10-minute TTL expiry.',
          'Task 2: Implement idempotency-key middleware and double-entry payment_ledger entries.',
          'Task 3: Create signed webhook ingestion endpoint verifying HMAC-SHA256 signatures before state transitions.',
          'Task 4: Build checkout UI with cart locking countdown, payment confirmation, and PDF invoice download.',
          'Task 5: Write Jest integration tests simulating 20 concurrent checkout requests on 5 stock items.'
        ],
        requirements: [
          'Idempotent webhook ingestion pipeline',
          'Double-entry balance ledger in database',
          'Comprehensive error handling and retry exponential backoff'
        ],
        deliverables: [
          'GitHub repo containing transactional service + concurrency test suite',
          'Live checkout sandbox deployment URL',
          'Load/concurrency test output screenshot or markdown log'
        ],
        rubric: [
          { criteria: 'ACID Concurrency & Stock Safety', weight: '35%' },
          { criteria: 'Webhook HMAC Security & Idempotency', weight: '30%' },
          { criteria: 'Checkout UI & PDF Invoice Output', weight: '20%' },
          { criteria: 'Automated Test Coverage', weight: '15%' }
        ],
        technology: ['TypeScript', 'Express', 'Payment Gateway Integration', 'Docker', 'Jest'],
        deadline: '2027-03-19',
        prerequisite_assessment_id: 'asm_01',
        prerequisite_assessment_title: 'Mid-Term Engineering Technical Assessment',
      },
      {
        id: 'proj_03',
        course_id: 'crs_01',
        title: 'Project 03: Distributed Real-Time Telemetry & Log Aggregator',
        description: 'Construct a microservice monitoring pipeline processing high-frequency streaming events with audit trail verification.',
        introduction: 'Observability platforms ingest thousands of telemetry events per second across distributed services. This capstone builds an end-to-end event streaming pipeline with Server-Sent Events (SSE), severity indexing, and tamper-evident audit exports.',
        objectives: [
          'Stream real-time log lines with low-latency WebSocket / SSE push',
          'Implement filtering, full-text search, and time-window aggregations',
          'Enforce strict role-based audit export compliance'
        ],
        tasks: [
          'Task 1: Create ingestion endpoint accepting batched JSON telemetry events with schema validation.',
          'Task 2: Implement SSE / WebSocket fan-out hub pushing filtered live events under 100ms.',
          'Task 3: Build anomaly window aggregator computing p95 latency and error rates per service.',
          'Task 4: Implement tamper-evident SHA-256 hash chaining on exported compliance reports.'
        ],
        requirements: [
          'Sub-100ms UI latency for live log ingestion',
          'Tamper-resistant cryptographic audit chaining',
          'Export to CSV / JSON / PDF with audited download logs'
        ],
        deliverables: [
          'Full-stack Dockerized repository',
          'Live observability console deployment',
          'Architecture defense document'
        ],
        rubric: [
          { criteria: 'Real-Time Streaming Performance', weight: '35%' },
          { criteria: 'Search, Filtering & Aggregations', weight: '30%' },
          { criteria: 'Audit Chaining & Security', weight: '20%' },
          { criteria: 'Containerization & Docs', weight: '15%' }
        ],
        technology: ['Node.js', 'TypeScript', 'WebSockets', 'Tailwind CSS', 'Docker'],
        deadline: '2027-03-31',
        prerequisite_assessment_id: 'asm_02',
        prerequisite_assessment_title: 'Cloud Security & System Design Assessment',
      },
      {
        id: 'proj_java_01',
        course_id: 'crs_02',
        title: 'Project 01: Spring Boot 3 Enterprise Order & Inventory Microservice',
        description: 'Architect a high-throughput Java 21 + Spring Boot 3 service with MySQL/Hibernate ACID locking, JWT security, and Docker orchestration.',
        introduction: 'Enterprise Java backends power high-scale banking, retail, and logistics systems. In this flagship Java 21 project, you will build a layered Spring Boot 3 microservice handling product catalogs, optimistic-locked inventory, order workflows, and stateless JWT authentication.',
        objectives: ['Design REST controllers & Spring Data JPA repositories', 'Implement JWT auth and role-based endpoints', 'Containerize with multi-stage Dockerfile'],
        tasks: [
          'Task 1: Initialize Spring Boot 3 (Java 21) Maven/Gradle project with Web, Data JPA, Security, Validation, and MySQL drivers.',
          'Task 2: Model Product, CustomerOrder, OrderItem, and PaymentAudit entities with optimistic @Version locking.',
          'Task 3: Implement JWT authentication filter + @PreAuthorize RBAC rules for ADMIN vs CUSTOMER routes.',
          'Task 4: Build transactional OrderService ensuring atomic stock deduction & structured GlobalExceptionHandler (@RestControllerAdvice).',
          'Task 5: Document all endpoints via OpenAPI/Swagger, write JUnit 5 + MockMvc tests, and package via multi-stage Dockerfile.'
        ],
        requirements: ['Java 21 + Spring Boot 3', 'OpenAPI/Swagger documentation', 'Unit & integration tests with JUnit 5'],
        deliverables: [
          'GitHub repo with src/main/java, src/test/java, pom.xml, and Dockerfile',
          'Live Swagger UI / deployed API endpoint URL',
          'Postman collection or curl verification transcript in README'
        ],
        rubric: [
          { criteria: 'Layered Spring Boot Architecture & JPA Design', weight: '35%' },
          { criteria: 'JWT Security & Transactional Correctness', weight: '30%' },
          { criteria: 'JUnit 5 Test Coverage & Exception Handling', weight: '20%' },
          { criteria: 'Docker Packaging & Swagger Documentation', weight: '15%' }
        ],
        technology: ['Java 21', 'Spring Boot 3', 'Hibernate', 'MySQL', 'Docker'],
        deadline: '2027-03-31',
        is_unlocked: true,
      },
      {
        id: 'proj_py_01',
        course_id: 'crs_03',
        title: 'Project 01: End-to-End ML Churn Prediction & FastAPI Inference Engine',
        description: 'Clean real customer datasets using Pandas/NumPy, train calibrated Scikit-Learn pipelines, and expose live predictions via FastAPI.',
        introduction: 'Production Data Science extends beyond Jupyter notebooks—organizations need clean, leakage-free Scikit-Learn pipelines deployed behind typed APIs. In this Python capstone, you will transform raw subscription telemetry into calibrated customer churn predictions served live through FastAPI.',
        objectives: ['Vectorized feature engineering with Pandas & NumPy', 'Cross-validated model selection & ROC-AUC benchmarking', 'Serve predictions via FastAPI & Pydantic'],
        tasks: [
          'Task 1: Perform Exploratory Data Analysis (EDA) in Python—handle missing values, IQR outliers, and class imbalance.',
          'Task 2: Build a reproducible Scikit-Learn ColumnTransformer + Pipeline comparing LogisticRegression, RandomForest, and GradientBoosting.',
          'Task 3: Run 5-fold stratified cross-validation, compute ROC-AUC & F1 scores, and serialize the winning model artifact.',
          'Task 4: Create a FastAPI microservice exposing GET /health and POST /predict with Pydantic v2 input validation.',
          'Task 5: Add pytest endpoint tests + Dockerfile and deploy your live Swagger inference URL.'
        ],
        requirements: ['Reproducible Jupyter notebook + modular Python package', 'FastAPI /predict REST endpoint', 'Model evaluation metrics report'],
        deliverables: [
          'GitHub repository containing notebooks/, app/main.py, requirements.txt, and tests/',
          'Live FastAPI /docs endpoint URL',
          'Model comparison metrics summary (ROC-AUC, Precision, Recall, F1)'
        ],
        rubric: [
          { criteria: 'Data Cleaning & Leakage-Free Pipeline', weight: '30%' },
          { criteria: 'Model Benchmarking & Calibration', weight: '30%' },
          { criteria: 'FastAPI Schema Validation & Deployment', weight: '25%' },
          { criteria: 'Pytest Suite & Clarity of Report', weight: '15%' }
        ],
        technology: ['Python 3.12', 'Pandas', 'NumPy', 'Scikit-Learn', 'FastAPI'],
        deadline: '2027-03-31',
        is_unlocked: true,
      },
      {
        id: 'proj_ux_01',
        course_id: 'crs_06',
        title: 'Project 01: Design System & High-Fidelity SaaS Prototype Case Study',
        description: 'Research user pain points, craft information architecture, build a tokenized Figma Auto-Layout 5.0 design system, and run usability tests.',
        introduction: 'Great product designers bridge user empathy with scalable engineering-ready component systems. In this capstone, you will conduct user discovery, map core task flows, establish WCAG AA tokenized Figma components, and validate your clickable prototype.',
        objectives: ['Synthesize user interviews & empathy maps', 'Publish WCAG AA tokenized Figma component library', 'Conduct 5 moderated prototype usability tests'],
        tasks: [
          'Task 1: Document problem statement, user personas, empathy maps, and primary user flow in FigJam/Figma.',
          'Task 2: Establish color, typography, spacing (8pt grid), and elevation design tokens with WCAG AA contrast checks.',
          'Task 3: Build Auto-Layout 5.0 responsive components (buttons, forms, tables, modals) with interactive variants.',
          'Task 4: Connect an end-to-end Smart-Animate prototype and record findings from 5 usability walkthroughs.'
        ],
        requirements: ['Figma component library link', 'Interactive Smart-Animate prototype', 'Structured UX case study documentation'],
        deliverables: [
          'Public Figma view/prototype URL',
          'UX Case Study PDF or Portfolio URL documenting before/after iterations'
        ],
        rubric: [
          { criteria: 'User Research & Information Architecture', weight: '30%' },
          { criteria: 'Figma Design System & Token Hygiene', weight: '35%' },
          { criteria: 'Usability Testing & Visual Craft', weight: '35%' }
        ],
        technology: ['Figma', 'Auto-Layout 5.0', 'Design Tokens', 'WCAG AA', 'Usability Testing'],
        deadline: '2027-03-31',
        is_unlocked: true,
      }
    ];

    const projectSubmissions: ProjectSubmission[] = [];

    // 12. Assignments
    const assignments: Assignment[] = [
      {
        id: 'asg_01',
        course_id: 'crs_01',
        module_id: 'mod_01',
        title: 'Assignment 01: Generic Type-Safe Event Bus Implementation',
        description: 'Construct a decoupled TypeScript event dispatcher with strict payload mapping, wildcard listeners, and async error isolation.',
        introduction: 'Enterprise frontend and Node.js applications rely on strongly typed pub/sub event buses to decouple domain modules without sacrificing compile-time safety.',
        tasks: [
          'Task 1: Define a generic EventMap interface mapping event names to typed payload tuples.',
          'Task 2: Implement on(), off(), once(), and emit() methods with zero any escapes.',
          'Task 3: Add wildcard ("*") channel observation and per-listener try/catch error isolation.',
          'Task 4: Write unit tests verifying compile-time type safety and async listener resolution.'
        ],
        requirements: ['Strict TypeScript 5.x (strict: true)', 'Zero runtime external dependencies', '100% unit test pass rate'],
        deliverables: ['src/eventBus.ts implementation', 'tests/eventBus.test.ts suite', 'README documenting usage examples'],
        rubric: [
          { criteria: 'TypeScript Generics & Inference', weight: '40%' },
          { criteria: 'Error Isolation & Unsubscribe Cleanup', weight: '35%' },
          { criteria: 'Unit Test Coverage', weight: '25%' }
        ],
        deadline: '2027-01-29',
        max_score: 100,
        prerequisite_project_id: 'proj_01',
        prerequisite_project_title: 'Project 01: Multi-Tenant Task & Workflow Engine',
      },
      {
        id: 'asg_02',
        course_id: 'crs_01',
        module_id: 'mod_02',
        title: 'Assignment 02: Resilient Virtualized Data Grid Component',
        description: 'Implement a zero-dependency windowed virtualized list handling 50,000 items with accessible keyboard navigation.',
        introduction: 'Rendering tens of thousands of records naively freezes the browser DOM. You will build a lightweight windowed list rendering only visible rows plus an overscan buffer.',
        tasks: [
          'Task 1: Calculate visible row slice indices dynamically from scrollTop, containerHeight, and rowHeight.',
          'Task 2: Position rendered rows cleanly without layout thrashing and support smooth 60 FPS scrolling.',
          'Task 3: Add ArrowUp/ArrowDown/Home/End keyboard navigation with ARIA grid roles.'
        ],
        requirements: ['React 19 + TypeScript', 'Handles 50,000+ records smoothly', 'Accessible ARIA keyboard support'],
        deliverables: ['VirtualizedGrid.tsx component', 'Performance profile screenshot', 'GitHub repository URL'],
        rubric: [
          { criteria: 'Windowed Math & 60 FPS Scrolling', weight: '45%' },
          { criteria: 'Keyboard & ARIA Accessibility', weight: '30%' },
          { criteria: 'Clean Component API', weight: '25%' }
        ],
        deadline: '2027-02-12',
        max_score: 100,
        prerequisite_project_id: 'proj_01',
        prerequisite_project_title: 'Project 01: Multi-Tenant Task & Workflow Engine',
      },
      {
        id: 'asg_03',
        course_id: 'crs_01',
        module_id: 'mod_03',
        title: 'Assignment 03: Atomic Database Transaction Benchmarking',
        description: 'Demonstrate concurrency isolation with 100 simultaneous balance transfer operations without lost updates.',
        introduction: 'Financial ledgers fail catastrophically under race conditions when balance reads and updates lack proper isolation or atomic row locking.',
        tasks: [
          'Task 1: Reproduce a lost-update race condition using unprotected Promise.all transfers.',
          'Task 2: Fix the race using PostgreSQL SELECT ... FOR UPDATE or serializable transactions.',
          'Task 3: Verify total invariant sum remains unchanged across 100 concurrent transfer workers.'
        ],
        requirements: ['PostgreSQL transactional SQL', 'Concurrency stress harness', 'Before/After invariant verification'],
        deliverables: ['transferBenchmark.ts script', 'SQL schema & lock trace notes'],
        rubric: [
          { criteria: 'Zero Lost Updates Under Contention', weight: '50%' },
          { criteria: 'Deadlock Avoidance Ordering', weight: '30%' },
          { criteria: 'Benchmark Documentation', weight: '20%' }
        ],
        deadline: '2027-02-26',
        max_score: 100,
        prerequisite_project_id: 'proj_02',
        prerequisite_project_title: 'Project 02: High-Volume E-Commerce Checkout & Payment Engine',
      },
      {
        id: 'asg_04',
        course_id: 'crs_01',
        module_id: 'mod_04',
        title: 'Assignment 04: Production Docker Multi-Stage Image Hardening',
        description: 'Craft a minimal unprivileged non-root alpine container under 85MB with vulnerability scanning and health checks.',
        introduction: 'Shipping bloated root containers exposes production workloads to unnecessary CVEs. You will harden a Node/TypeScript service into a compact non-root Alpine image.',
        tasks: [
          'Task 1: Split Dockerfile into builder and production stages copying only compiled artifacts.',
          'Task 2: Create a dedicated non-root system user and drop unnecessary write permissions.',
          'Task 3: Add a HEALTHCHECK instruction and document final compressed image size.'
        ],
        requirements: ['Multi-stage Dockerfile', 'Non-root USER enforcement', 'Final image < 85MB'],
        deliverables: ['Hardened Dockerfile & .dockerignore', 'docker images size & scan log'],
        rubric: [
          { criteria: 'Multi-Stage Optimization & Image Size', weight: '40%' },
          { criteria: 'Non-Root Security & Healthcheck', weight: '40%' },
          { criteria: 'Reproducibility Notes', weight: '20%' }
        ],
        deadline: '2027-03-19',
        max_score: 100,
        prerequisite_project_id: 'proj_02',
        prerequisite_project_title: 'Project 02: High-Volume E-Commerce Checkout & Payment Engine',
      },
      {
        id: 'asg_java_01',
        course_id: 'crs_02',
        module_id: 'mod_java_01',
        title: 'Assignment 01: Java Virtual Threads & Concurrent Rate Limiter',
        description: 'Build a thread-safe token bucket rate limiter in Java 21 benchmarked under 10,000 virtual threads.',
        introduction: 'Java 21 Virtual Threads dramatically reduce concurrency overhead for I/O-heavy services. You will engineer a thread-safe token bucket rate limiter and stress-test it safely.',
        tasks: [
          'Task 1: Design a TokenBucketRateLimiter supporting configurable burst capacity and refill rate.',
          'Task 2: Guarantee thread safety across 10,000 Virtual Threads without synchronized pinning.',
          'Task 3: Add JUnit 5 concurrency assertions measuring allowed vs throttled request counts.'
        ],
        requirements: ['Java 21 LTS (Executors.newVirtualThreadPerTaskExecutor)', 'ReentrantLock / Atomic classes', 'JUnit 5 verification'],
        deliverables: ['RateLimiter.java & benchmark main class', 'JUnit 5 test report in GitHub repo'],
        rubric: [
          { criteria: 'Concurrency Correctness & Pinning Avoidance', weight: '45%' },
          { criteria: 'Token Refill Precision', weight: '30%' },
          { criteria: 'Test Harness Quality', weight: '25%' }
        ],
        deadline: '2027-02-19',
        max_score: 100,
      },
      {
        id: 'asg_py_01',
        course_id: 'crs_03',
        title: 'Assignment 01: Pandas Time-Series Cohort & Vectorized Pipeline',
        module_id: 'mod_py_02',
        description: 'Process 1M synthetic transaction rows with zero Python loops using vectorized Pandas/NumPy operations.',
        introduction: 'Writing Python for-loops over DataFrames bottlenecks analytics jobs by 50x–100x. In this assignment, you will vectorize cohort retention and revenue rollups over 1 million rows cleanly.',
        tasks: [
          'Task 1: Generate or load 1,000,000 synthetic order records with customer_id, order_date, and amount.',
          'Task 2: Compute cohort signup month and month-over-month retention using vectorized Pandas groupby/assign.',
          'Task 3: Benchmark execution time and memory footprint using category and float32 dtypes.'
        ],
        requirements: ['Python 3.12 + Pandas + NumPy', 'Zero row-by-row iterrows() or Python for-loops', 'Execution time < 3 seconds'],
        deliverables: ['cohort_pipeline.py script & Jupyter walkthrough', 'Runtime & memory benchmark log'],
        rubric: [
          { criteria: 'Pure Vectorized Pandas / NumPy Usage', weight: '40%' },
          { criteria: 'Cohort Retention Accuracy', weight: '35%' },
          { criteria: 'Memory Optimization & Clean Code', weight: '25%' }
        ],
        deadline: '2027-02-19',
        max_score: 100,
      },
      {
        id: 'asg_ux_01',
        course_id: 'crs_06',
        module_id: 'mod_ux_02',
        title: 'Assignment 01: Responsive Figma Auto-Layout Token System',
        description: 'Create semantic color/spacing tokens and multi-state button/input variants passing WCAG AA contrast.',
        introduction: 'Scalable UI teams organize Figma libraries around semantic design tokens so dark mode, responsive breakpoints, and engineering handoff stay effortless.',
        tasks: [
          'Task 1: Define primitive and semantic Figma Variables for surfaces, text, borders, and brand states.',
          'Task 2: Construct Auto-Layout 5.0 Button and Input components with Default, Hover, Focus, and Error variants.',
          'Task 3: Audit every text-on-surface pair for WCAG AA contrast compliance (>= 4.5:1).'
        ],
        requirements: ['Figma Variables token hierarchy', 'Auto-Layout 5.0 responsive frames', 'WCAG AA contrast verification'],
        deliverables: ['Public Figma file link', 'Contrast audit summary frame'],
        rubric: [
          { criteria: 'Design Token Architecture', weight: '35%' },
          { criteria: 'Auto-Layout Variant Craft', weight: '35%' },
          { criteria: 'WCAG AA Accessibility Compliance', weight: '30%' }
        ],
        deadline: '2027-02-19',
        max_score: 100,
      }
    ];

    const assignmentSubmissions: AssignmentSubmission[] = [];

    // 14. Assessments
    const assessments: Assessment[] = [
      {
        id: 'asm_01',
        course_id: 'crs_01',
        title: 'Mid-Term Engineering Technical Assessment',
        description: 'Comprehensive 120-minute examination covering TypeScript generics, React reconciliation, and SQL transaction isolation.',
        introduction: 'This mid-term technical examination validates your foundational full-stack engineering readiness before advancing to payment/checkout microservice architecture.',
        included_topics: [
          'TypeScript Advanced Types (Generics, Conditional Types, Discriminated Unions)',
          'React 19 Rendering Lifecycle, Hooks Purity, Memoization & Virtualization',
          'REST API Security, Session Tokens & Input Validation',
          'PostgreSQL ACID Properties, Isolation Levels & Concurrency Locks'
        ],
        tasks: [
          'Explain concurrency anomalies (Dirty Reads, Non-Repeatable Reads, Phantom Reads) and select matching SQL isolation guarantees.',
          'Debug a type-unsafe generic event handler and refactor using strict TypeScript constraints.',
          'Design an optimistic-lock database update preventing ghost writes under concurrent load.'
        ],
        format_breakdown: [
          { section: 'Part A: Architecture & Concurrency Scenarios', marks: 40, details: 'Short & scenario-based written answers' },
          { section: 'Part B: TypeScript & React Refactoring', marks: 35, details: 'Code analysis and pattern correction' },
          { section: 'Part C: SQL & Transaction Isolation', marks: 25, details: 'Query design & lock strategy justification' }
        ],
        preparation_checklist: [
          'Review Modules 1 & 2 lesson code notepads and GitHub commits',
          'Practice READ COMMITTED vs REPEATABLE READ vs SERIALIZABLE trade-offs',
          'Ensure Assignments 01 & 02 submissions are completed cleanly'
        ],
        duration_minutes: 120,
        total_marks: 100,
        passing_marks: 70,
        status: 'ACTIVE',
        due_date: '2026-06-20',
        prerequisite_assignment_id: 'asg_02',
        prerequisite_assignment_title: 'Assignment 02: Resilient Virtualized Data Grid Component',
      },
      {
        id: 'asm_02',
        course_id: 'crs_01',
        title: 'Cloud Security & System Design Assessment',
        description: 'Architecting resilient multi-region architectures, disaster recovery plans, and zero-trust authentication.',
        introduction: 'This senior-level system design assessment tests your ability to architect secure, observable, horizontally scalable cloud services under real production failure modes.',
        included_topics: [
          'Horizontal Scaling, Load Balancing, Caching & Invalidation Strategies',
          'Multi-Stage Docker Hardening & Least-Privilege Container Security',
          'Zero-Trust JWT / RBAC Authorization & Secret Management',
          'Rate Limiting, Circuit Breakers & Graceful Degradation'
        ],
        tasks: [
          'Design a multi-tier distributed architecture diagram with failover boundaries.',
          'Audit an insecure Dockerfile and API gateway configuration for privilege escalation risks.',
          'Specify exponential backoff, dead-letter queue, and idempotency guarantees.'
        ],
        format_breakdown: [
          { section: 'Part A: Distributed System Blueprint', marks: 45, details: 'Architecture design & trade-off justification' },
          { section: 'Part B: Cloud & Container Security Audit', marks: 30, details: 'Vulnerability remediation steps' },
          { section: 'Part C: Reliability & SLO Defense', marks: 25, details: 'Latency & recovery calculations' }
        ],
        preparation_checklist: [
          'Complete Docker hardening assignment cleanly',
          'Review caching invalidation and idempotent webhook retry notes'
        ],
        duration_minutes: 90,
        total_marks: 100,
        passing_marks: 70,
        status: 'ACTIVE',
        due_date: '2026-10-12',
        prerequisite_assignment_id: 'asg_04',
        prerequisite_assignment_title: 'Assignment 04: Production Docker Multi-Stage Image Hardening',
      },
      {
        id: 'asm_java_01',
        course_id: 'crs_02',
        title: 'Core Java 21, OOP & Collections Assessment',
        description: 'Evaluate mastery of JVM memory model, Generics, Stream pipelines, and Exception handling.',
        introduction: 'This technical evaluation verifies core Java 21 proficiency required to engineer enterprise Spring Boot microservices reliably.',
        included_topics: [
          'JVM Heap vs Stack, Garbage Collection & Classloading',
          'SOLID OOP Principles, Records, Sealed Classes & Pattern Matching',
          'Java Collections Framework Internals (HashMap, ConcurrentHashMap, TreeMap)',
          'Java Streams API, Optionals, Virtual Threads & Concurrency'
        ],
        tasks: [
          'Analyze HashMap collision behavior and thread-safety guarantees in ConcurrentHashMap.',
          'Write clean Java Stream transformations grouping objects without mutating shared state.',
          'Diagnose checked vs unchecked exception hierarchy design and Virtual Thread pinning.'
        ],
        format_breakdown: [
          { section: 'Part A: JVM & Collections Deep Dive', marks: 40, details: 'Conceptual & complexity analysis' },
          { section: 'Part B: Java 21 Concurrency & Streams', marks: 35, details: 'Code-level implementation questions' },
          { section: 'Part C: OOP & Exception Architecture', marks: 25, details: 'Clean design evaluation' }
        ],
        preparation_checklist: [
          'Review Core Java Module 1 video lectures and code notepads',
          'Practice equals()/hashCode() contracts and Stream Collectors'
        ],
        duration_minutes: 90,
        total_marks: 100,
        passing_marks: 70,
        status: 'ACTIVE',
        due_date: '2026-08-15',
      },
      {
        id: 'asm_java_02',
        course_id: 'crs_02',
        title: 'Spring Boot 3 & Microservices Architecture Exam',
        description: 'Transactional boundaries, Spring Security JWT filter chains, and REST API design evaluation.',
        introduction: 'Evaluates your readiness to deploy production-grade Spring Boot 3 services with Spring Data JPA, Hibernate optimization, and stateless security.',
        included_topics: [
          'Spring IoC Container, Bean Scopes & Dependency Injection',
          'Spring Data JPA, Entity Relationships & Solving N+1 Query Issues',
          '@Transactional Propagation, Rollback Rules & Optimistic Locking',
          'Spring Security 6 Filter Chains, Stateless JWT & RBAC'
        ],
        tasks: [
          'Diagnose and eliminate Hibernate N+1 queries using JOIN FETCH / @EntityGraph.',
          'Design a stateless OncePerRequestFilter JWT verification flow.',
          'Configure @Transactional boundaries for atomic order and payment commits.'
        ],
        format_breakdown: [
          { section: 'Part A: Spring Core & JPA Performance', marks: 40, details: 'Query tuning and entity mapping' },
          { section: 'Part B: Transactions & Concurrency', marks: 30, details: 'ACID & lock isolation scenarios' },
          { section: 'Part C: Spring Security 6 & REST Contracts', marks: 30, details: 'Auth filter & validation architecture' }
        ],
        preparation_checklist: [
          'Complete Assignment 01: Java Virtual Threads & Rate Limiter',
          'Review Spring Boot & Hibernate module exercises'
        ],
        duration_minutes: 120,
        total_marks: 100,
        passing_marks: 70,
        status: 'ACTIVE',
        due_date: '2026-10-12',
        prerequisite_assignment_id: 'asg_java_01',
        prerequisite_assignment_title: 'Assignment 01: Java Virtual Threads & Concurrent Rate Limiter',
      },
      {
        id: 'asm_py_01',
        course_id: 'crs_03',
        title: 'Python Data Structures, Pandas & ML Foundations Exam',
        description: 'Vectorized data transformations, feature scaling, and model validation metrics.',
        introduction: 'Validates your core Python engineering skills, vectorized Pandas/NumPy data wrangling, and sound machine learning evaluation methodology.',
        included_topics: [
          'Python Comprehensions, Generators, Dataclasses & Context Managers',
          'NumPy Broadcasting, Array Indexing & Vectorized Computations',
          'Pandas Missing Data Imputation, GroupBy Aggregations & Merges',
          'Train/Test Leakage Prevention, Precision/Recall/F1 & Cross-Validation'
        ],
        tasks: [
          'Refactor nested Python loops into fast vectorized NumPy/Pandas transformations.',
          'Detect and prevent data leakage inside preprocessing + Scikit-Learn Pipelines.',
          'Select appropriate classification evaluation metrics for imbalanced datasets.'
        ],
        format_breakdown: [
          { section: 'Part A: Idiomatic Python & Generators', marks: 30, details: 'Language semantics & memory safety' },
          { section: 'Part B: NumPy & Pandas Analytics', marks: 35, details: 'Data transformation scenarios' },
          { section: 'Part C: ML Evaluation & FastAPI Readiness', marks: 35, details: 'Validation metrics & pipeline architecture' }
        ],
        preparation_checklist: [
          'Complete Days 01–09 Python video lectures and practical labs',
          'Review precision/recall/F1 confusion matrix formulas'
        ],
        duration_minutes: 90,
        total_marks: 100,
        passing_marks: 70,
        status: 'ACTIVE',
        due_date: '2026-08-20',
      },
      {
        id: 'asm_ux_01',
        course_id: 'crs_06',
        title: 'Design Systems, IA & WCAG Accessibility Evaluation',
        description: 'Component token architecture, heuristic usability audit, and interactive prototyping exam.',
        introduction: 'Evaluates your ability to architect accessible, developer-ready Figma design systems and diagnose usability friction using Nielsen heuristics.',
        included_topics: [
          'Qualitative User Research, Personas & Information Architecture',
          'Figma Auto-Layout 5.0, Variant Properties & Semantic Design Tokens',
          'WCAG 2.1 AA Contrast, Keyboard Focus Order & Screen Reader Clarity',
          'Nielsen’s 10 Usability Heuristics & Moderated Testing Metrics'
        ],
        tasks: [
          'Conduct a heuristic critique on a checkout flow identifying 4 concrete friction points.',
          'Structure semantic design tokens for light/dark themes and accessible focus states.',
          'Define quantitative success metrics for an unmoderated prototype usability test.'
        ],
        format_breakdown: [
          { section: 'Part A: Research & Information Architecture', marks: 30, details: 'User flow & card-sorting scenarios' },
          { section: 'Part B: Design System & Token Structure', marks: 40, details: 'Auto-Layout & handoff accuracy' },
          { section: 'Part C: WCAG AA & Usability Heuristics', marks: 30, details: 'Accessibility & critique evaluation' }
        ],
        preparation_checklist: [
          'Review Auto-Layout 5.0 token system assignment',
          'Verify WCAG AA 4.5:1 text contrast guidelines'
        ],
        duration_minutes: 90,
        total_marks: 100,
        passing_marks: 70,
        status: 'ACTIVE',
        due_date: '2026-08-25',
      }
    ];

    const assessmentAttempts: AssessmentAttempt[] = [];
    const classes: ScheduledClass[] = [];
    const attendanceRecords: AttendanceRecord[] = [];
    const leads: Lead[] = [];
    const payments: PaymentRecord[] = [];
    const invoices: Invoice[] = [];
    const expenses: Expense[] = [];
    const certificates: Certificate[] = [];
    const messages: ChatMessage[] = [];
    const meetings: Meeting[] = [];
    const resumes: StudentResume[] = [];
    const portfolios: StudentPortfolio[] = [];
    const notifications: NotificationItem[] = [];

    // 25b. Course Materials Repository (Populated explicitly by Admin / Faculty per course)
    const materials: CourseMaterial[] = [];

    // 26. Audit Logs (Clean start)
    const auditLogs: AuditLog[] = [];

    // 27. Settings
    const settings: SystemSettings = {
      branding: {
        app_name: 'DeploriX Learn',
        tagline: 'Unified Enterprise Learning Operating System & Academy Platform',
        primary_color: '#7C3AED',
        logo_text: 'DeploriX Learn',
      },
      integrations: {
        razorpay_configured: true,
        stripe_configured: false,
        smtp_email_configured: true,
        whatsapp_configured: true,
        google_meet_configured: true,
        github_app_configured: true,
        linkedin_app_configured: true,
        gemini_ai_configured: true,
      },
      academic: {
        minimum_quiz_pass_percentage: 70,
        require_career_checklist_for_unlock: true,
        allow_self_enrollment: false,
      }
    };

    // 28. RBAC Permissions Matrix
    const permissions: Record<Role, string[]> = {
      SUPER_ADMIN: [
        'users.view', 'users.create', 'users.edit', 'users.suspend', 'users.delete',
        'roles.manage', 'permissions.manage',
        'students.view', 'students.create', 'students.edit', 'students.suspend',
        'mentors.view', 'mentors.create', 'mentors.edit', 'mentors.suspend',
        'courses.view', 'courses.create', 'courses.edit', 'courses.publish',
        'batches.view', 'batches.create', 'batches.edit',
        'crm.view', 'crm.manage', 'crm.reassign',
        'payments.view', 'payments.create', 'payments.refund',
        'finance.view', 'finance.export',
        'projects.review', 'certificates.issue', 'certificates.revoke',
        'reports.view', 'reports.export',
        'audit.view', 'settings.manage'
      ],
      ADMIN: [
        'students.view', 'students.create', 'students.edit', 'students.suspend',
        'mentors.view', 'mentors.create', 'mentors.edit', 'mentors.suspend',
        'courses.view', 'courses.create', 'courses.edit', 'courses.publish',
        'batches.view', 'batches.create', 'batches.edit',
        'classes.schedule', 'attendance.view',
        'projects.view', 'certificates.issue',
        'payments.view', 'reports.view', 'reports.export'
      ],
      MENTOR: [
        'students.assigned_view', 'classes.view', 'classes.create', 'classes.start',
        'attendance.mark', 'assignments.review', 'assessments.review',
        'projects.review', 'messages.send', 'meetings.schedule'
      ],
      BDE: [
        'crm.leads_view', 'crm.claim', 'crm.create', 'crm.update',
        'counselling.log', 'payments.create_link', 'payments.view_own'
      ],
      STUDENT: [
        'courses.view_enrolled', 'modules.view', 'lessons.complete',
        'quizzes.attempt', 'assignments.submit', 'assessments.attempt',
        'projects.submit', 'attendance.view_own', 'career.manage_resume',
        'career.manage_portfolio', 'certificates.view_own',
        'messages.send_mentor', 'meetings.attend', 'ai.learn'
      ]
    };

    const bdeWhatsAppMessages: BDEWhatsAppMessage[] = [];

    return {
      users,
      students,
      mentors,
      bdes,
      courses,
      modules,
      lessons,
      quizzes,
      quizAttempts: [],
      careerChecklists: [],
      attendanceSessions: [],
      attendanceRequests: [],
      studentDailyGoals: [],
      socialMonitors: [],
      assignments,
      assignmentSubmissions,
      assessments,
      assessmentAttempts,
      projects,
      projectSubmissions,
      batches,
      classes,
      attendanceRecords,
      leads,
      bdeWhatsAppMessages,
      payments,
      invoices,
      expenses,
      certificates,
      messages,
      meetings,
      resumes,
      portfolios,
      notifications,
      activities: [],
      leetcodeReviews: [],
      auditLogs,
      materials,
      offerLetters: [],
      admissionRequests: [],
      paymentLinks: [],
      notificationLogs: [],
      settings,
      permissions,
      careerPathSelections: {},
      linkedInPosts: [],
      socialOptimizerProfiles: {},
      roadmapStates: {},
      autoPilotSettings: {},
      leetcodeProgress: {},
      emailLogs: [],
      whatsappLogs: [],
      jobs: [],
      interviewSessions: [],
    };
  }
}

export const db = new DeplorixDatabase();
