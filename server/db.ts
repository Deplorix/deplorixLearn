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
import { javaModules, javaLessons } from './javaCourseLessons.ts';
import { pythonLessons } from './pythonCourseLessons.ts';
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

          for (const key of arrayKeys) {
            if (key === 'users' && Array.isArray(remoteUsers)) continue;
            if (key === 'students' && Array.isArray(remoteStudents)) continue;
            if (key === 'leads' && Array.isArray(remoteLeads)) continue;
            const remoteVal = remote[key];
            if (Array.isArray(remoteVal) && remoteVal.length > 0) {
              (this.data as any)[key] = this.mergeById((this.data[key] as any[]) || [], remoteVal as any[]);
              changed = true;
            }
          }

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
              if (u?.id && !prevUserMap.has(String(u.id))) prevUserMap.set(String(u.id), u);
            }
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
          const snapStudents = (snapshotRes?.payload as any)?.students;
          if (Array.isArray(snapStudents)) {
            for (const s of snapStudents) {
              if (s?.id && !prevStudentMap.has(String(s.id))) prevStudentMap.set(String(s.id), s);
            }
          }
          this.data.students = remoteStudents.map((rs: any) => {
            const existing = prevStudentMap.get(String(rs.id));
            return existing ? { ...existing, ...rs } : rs;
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
    extra?: { status_code?: number; request_id?: string; method?: string; path?: string }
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
    this.save();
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
        avatar: '/src/assets/images/avatar_super_admin_1790700041372.jpg',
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
        avatar: '/src/assets/images/avatar_super_admin_1790700041372.jpg',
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
        avatar: '/src/assets/images/avatar_mentor_lead_1790700055705.jpg',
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
        avatar: '/src/assets/images/avatar_bde_lead_1790700087661.jpg',
        title: 'Lead Business Development Executive',
        bio: 'Spearheading campus outreach, student career counselling, and enterprise admissions partnerships.',
        created_at: '2026-01-15T11:00:00Z',
        updated_at: '2026-01-15T11:00:00Z',
        last_login_at: '2026-09-29T07:50:00Z',
      }
    ];

    // 2. Courses
    const courses: Course[] = [
      {
        id: 'crs_01',
        title: 'Full-Stack Modern Cloud Software Engineering',
        slug: 'fullstack-cloud-engineering',
        description: 'Master enterprise TypeScript, React 19, Node.js microservices, relational databases, cloud architectures, and CI/CD pipelines.',
        duration: '90 Days',
        level: 'Professional Immersion',
        status: 'PUBLISHED',
        modules_count: 5,
        lessons_count: 16,
        total_enrolled: 0,
        fee: 5000,
        thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'crs_02',
        title: 'Java Full-Stack Developer Course',
        slug: 'java-fullstack-developer',
        description: 'Core Java, Spring Boot, Hibernate, Microservices architecture, REST APIs, MySQL, and Docker containerization.',
        duration: '90 Days',
        level: 'Starter / Advanced',
        status: 'PUBLISHED',
        modules_count: 5,
        lessons_count: 60,
        total_enrolled: 0,
        fee: 4200,
        thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
        created_at: '2026-01-10T00:00:00Z',
      },
      {
        id: 'crs_03',
        title: 'Python & Data Science Developer Course',
        slug: 'python-data-science',
        description: 'Python programming, NumPy, Pandas, Scikit-Learn, data visualization, machine learning models, and automated scripting.',
        duration: '90 Days',
        level: 'Starter / Advanced',
        status: 'PUBLISHED',
        modules_count: 5,
        lessons_count: 14,
        total_enrolled: 0,
        fee: 4200,
        thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
        created_at: '2026-01-12T00:00:00Z',
      },
      {
        id: 'crs_04',
        title: 'Digital Marketing & Growth Course',
        slug: 'digital-marketing-growth',
        description: 'Search Engine Optimization (SEO), Performance Marketing, Google Ads, Meta Ads Manager, analytics attribution, and viral copywriting.',
        duration: '90 Days',
        level: 'Basic / Starter',
        status: 'PUBLISHED',
        modules_count: 4,
        lessons_count: 12,
        total_enrolled: 0,
        fee: 3500,
        thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
        created_at: '2026-01-15T00:00:00Z',
      },
      {
        id: 'crs_05',
        title: 'Human Resources & Talent Management Course',
        slug: 'human-resources-management',
        description: 'Talent acquisition, HR analytics, payroll compliance, labor laws, performance management systems, and employee engagement.',
        duration: '90 Days',
        level: 'Basic / Starter',
        status: 'PUBLISHED',
        modules_count: 4,
        lessons_count: 12,
        total_enrolled: 0,
        fee: 3500,
        thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
        created_at: '2026-01-20T00:00:00Z',
      },
      {
        id: 'crs_06',
        title: 'UI/UX Design & Product Experience Course',
        slug: 'ui-ux-product-design',
        description: 'User research, wireframing, high-fidelity Figma design systems, prototyping, micro-interactions, usability heuristics, and design handoff.',
        duration: '90 Days',
        level: 'Starter / Advanced',
        status: 'PUBLISHED',
        modules_count: 4,
        lessons_count: 12,
        total_enrolled: 0,
        fee: 3800,
        thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
        created_at: '2026-01-25T00:00:00Z',
      },
      {
        id: 'crs_07',
        title: 'Cloud Computing & Databases',
        slug: 'cloud-computing-databases',
        description: 'AWS cloud architecture, Docker containerization, CI/CD automation pipelines, PostgreSQL/MySQL tuning, and distributed NoSQL databases.',
        duration: '90 Days',
        level: 'Starter / Advanced',
        status: 'PUBLISHED',
        modules_count: 3,
        lessons_count: 6,
        total_enrolled: 0,
        fee: 4500,
        thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
        created_at: '2026-02-01T00:00:00Z',
      },
      {
        id: 'crs_08',
        title: 'Data Analytics',
        slug: 'data-analytics',
        description: 'Advanced Excel modeling, SQL analytics, Power BI dashboards, Tableau storytelling, KPI design, and executive business insights.',
        duration: '90 Days',
        level: 'Starter / Advanced',
        status: 'PUBLISHED',
        modules_count: 3,
        lessons_count: 6,
        total_enrolled: 0,
        fee: 4000,
        thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
        created_at: '2026-02-05T00:00:00Z',
      },
      {
        id: 'crs_09',
        title: 'Embedded Systems & IoT Development',
        slug: 'embedded-systems-iot',
        description: 'Arduino, ESP32, Raspberry Pi, sensor interfacing, MQTT/HTTP IoT cloud telemetry, and Smart Home automation capstone.',
        duration: '90 Days',
        level: 'Starter / Advanced',
        status: 'PUBLISHED',
        modules_count: 3,
        lessons_count: 6,
        total_enrolled: 0,
        fee: 4500,
        thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
        created_at: '2026-02-10T00:00:00Z',
      },
      {
        id: 'crs_10',
        title: 'Artificial Intelligence & Machine Learning',
        slug: 'artificial-intelligence-machine-learning',
        description: 'Python, NumPy, Pandas, supervised & deep ML models, feature engineering, model deployment, and Sensor Fault Detection capstone.',
        duration: '90 Days',
        level: 'Starter / Advanced',
        status: 'PUBLISHED',
        modules_count: 3,
        lessons_count: 6,
        total_enrolled: 0,
        fee: 4800,
        thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
        created_at: '2026-02-15T00:00:00Z',
      }
    ];

    // 3. Modules for crs_01
    const modules: CourseModule[] = [
      {
        id: 'mod_01',
        course_id: 'crs_01',
        order: 1,
        title: 'Modern TypeScript & Architectural Foundations',
        description: 'Advanced type systems, generics, utility types, functional composition, and clean architecture paradigms.',
        objectives: [
          'Master TypeScript strict compiler semantics and discriminating unions',
          'Implement domain-driven entity models and immutable patterns',
          'Write idiomatic unit tests with mocking and property testing'
        ],
        quiz_id: 'quiz_01',
        has_career_checklist: true,
        lessons_count: 3,
      },
      {
        id: 'mod_02',
        course_id: 'crs_01',
        order: 2,
        title: 'High-Performance React & Design Systems',
        description: 'Component architecture, state containment, custom hooks, memoization, and scalable Tailwind CSS design systems.',
        objectives: [
          'Design resilient component contracts with WCAG AA compliance',
          'Optimize render cycles with granular state primitives and transition hooks',
          'Architect cohesive design token architectures'
        ],
        quiz_id: 'quiz_02',
        has_career_checklist: true,
        lessons_count: 3,
      },
      {
        id: 'mod_03',
        course_id: 'crs_01',
        order: 3,
        title: 'Server Architecture, Express & Relational Storage',
        description: 'RESTful API protocols, middleware pipelines, relational schema modeling, migrations, and atomic database transactions.',
        objectives: [
          'Build layered Node.js/Express controllers and service layers',
          'Design 3NF relational schemas with strict foreign keys and index strategies',
          'Implement secure session management and PBKDF2/Argon2 password hashing'
        ],
        quiz_id: 'quiz_03',
        has_career_checklist: true,
        lessons_count: 4,
      },
      {
        id: 'mod_04',
        course_id: 'crs_01',
        order: 4,
        title: 'Cloud Deployment, Security & Production Reliability',
        description: 'Docker containerization, NGINX reverse proxies, SSL certificates, webhook idempotency, and audit logging pipelines.',
        objectives: [
          'Containerize multi-stage full-stack applications with Docker',
          'Implement HMAC-signed webhook verification and transaction reconciliation',
          'Establish structured structured JSON audit telemetry'
        ],
        quiz_id: 'quiz_04',
        has_career_checklist: true,
        lessons_count: 3,
      },
      {
        id: 'mod_05',
        course_id: 'crs_01',
        order: 5,
        title: 'Capstone Engineering & Production Defense',
        description: 'Autonomous deployment of an enterprise multi-tenant platform with live mentor defense and code review.',
        objectives: [
          'Deliver an end-to-end production SaaS platform with RBAC',
          'Demonstrate zero-downtime database migrations and automated health checks',
          'Defend architectural choices before the academic technical board'
        ],
        quiz_id: 'quiz_05',
        has_career_checklist: true,
        lessons_count: 3,
      },

      // Modules for crs_02 (Java Full-Stack Developer Course) - 5 Modules with 12 Video Classes each
      ...javaModules,

      // Modules for crs_03 (Python & Data Science Developer Course)
      {
        id: 'mod_py_01',
        course_id: 'crs_03',
        order: 1,
        title: 'Python Mastery, Algorithms & OOP',
        description: 'Python 3.12 syntax, generator pipelines, list comprehensions, decorators, and memory profiling.',
        objectives: ['Master Pythonic programming idioms', 'Design modular object-oriented packages', 'Optimize runtime complexity'],
        quiz_id: 'quiz_py_01',
        has_career_checklist: true,
        lessons_count: 3,
      },
      {
        id: 'mod_py_02',
        course_id: 'crs_03',
        order: 2,
        title: 'Data Wrangling with NumPy, Pandas & Vectorization',
        description: 'Matrix manipulation, multidimensional arrays, data cleansing, aggregations, and performance vectorization.',
        objectives: ['Wrangle messy raw datasets', 'Perform time-series transformations', 'Eliminate slow iterative loops with vectorized broadcasting'],
        quiz_id: 'quiz_py_02',
        has_career_checklist: true,
        lessons_count: 3,
      },
      {
        id: 'mod_py_03',
        course_id: 'crs_03',
        order: 3,
        title: 'Machine Learning Pipelines & Predictive AI',
        description: 'Scikit-Learn, regression, classification, random forests, hyperparameter tuning, and cross-validation.',
        objectives: ['Train supervised machine learning models', 'Evaluate confusion matrices and ROC-AUC curves', 'Deploy inference APIs with FastAPI'],
        quiz_id: 'quiz_py_03',
        has_career_checklist: true,
        lessons_count: 3,
      },

      // Modules for crs_04 (Digital Marketing & Growth Course)
      {
        id: 'mod_mkt_01',
        course_id: 'crs_04',
        order: 1,
        title: 'Search Engine Optimization & Organic Growth',
        description: 'Technical SEO, keyword taxonomy, Core Web Vitals, backlink strategies, and search engine crawling algorithms.',
        objectives: ['Conduct comprehensive technical SEO audits', 'Optimize page speed and mobile indexing', 'Build automated keyword monitoring dashboards'],
        quiz_id: 'quiz_mkt_01',
        has_career_checklist: true,
        lessons_count: 3,
      },
      {
        id: 'mod_mkt_02',
        course_id: 'crs_04',
        order: 2,
        title: 'Performance Marketing & Paid Acquisition Channels',
        description: 'Google Search & Display Ads, Meta Ads Manager, ROAS attribution, CAC reduction, and A/B split testing.',
        objectives: ['Launch scalable search and social campaign funnels', 'Optimize cost-per-acquisition (CPA)', 'Perform multivariate landing page experiments'],
        quiz_id: 'quiz_mkt_02',
        has_career_checklist: true,
        lessons_count: 3,
      },

      // Modules for crs_05 (Human Resources & Talent Management Course)
      {
        id: 'mod_hr_01',
        course_id: 'crs_05',
        order: 1,
        title: 'Talent Acquisition & Technical Recruiting Strategy',
        description: 'Strategic headcount planning, candidate persona modeling, technical sourcing, and competency-based interview design.',
        objectives: ['Structure unbiased behavioral interview scorecards', 'Shorten Time-to-Hire metrics', 'Optimize applicant tracking systems (ATS)'],
        quiz_id: 'quiz_hr_01',
        has_career_checklist: true,
        lessons_count: 3,
      },
      {
        id: 'mod_hr_02',
        course_id: 'crs_05',
        order: 2,
        title: 'Labor Laws, Compliance & Strategic People Ops',
        description: 'Statutory compliance, employee grievance arbitration, performance management OKRs, and executive culture design.',
        objectives: ['Enforce labor code compliance and payroll audits', 'Implement objective quarterly performance reviews', 'Drive employee retention initiatives'],
        quiz_id: 'quiz_hr_02',
        has_career_checklist: true,
        lessons_count: 3,
      },

      // Modules for crs_06 (UI/UX Design & Product Experience Course)
      {
        id: 'mod_ux_01',
        course_id: 'crs_06',
        order: 1,
        title: 'User Research, Empathy Mapping & Information Architecture',
        description: 'Qualitative user interviews, problem statement framing, affinity diagrams, user personas, journey maps, and low-fi wireframing in FigJam.',
        objectives: ['Formulate structured user research hypotheses', 'Synthesize user interview findings into actionable personas', 'Construct hierarchical site maps and wireframes'],
        quiz_id: 'quiz_ux_01',
        has_career_checklist: true,
        lessons_count: 3,
      },
      {
        id: 'mod_ux_02',
        course_id: 'crs_06',
        order: 2,
        title: 'Figma Auto-Layout 5.0, Component Sets & Design Systems',
        description: 'Master responsive auto-layout frames, component variants with boolean properties, global design tokens, typography scales, and WCAG AA contrast rules.',
        objectives: ['Build comprehensive Figma design system components', 'Enforce strict 8pt grid token spacing', 'Design fully accessible high-fidelity responsive screens'],
        quiz_id: 'quiz_ux_02',
        has_career_checklist: true,
        lessons_count: 3,
      },
      {
        id: 'mod_ux_03',
        course_id: 'crs_06',
        order: 3,
        title: 'Interactive Prototyping, Motion & Usability Defense',
        description: 'Smart animate transitions, interactive component states, micro-interactions, usability testing rubrics, and developer handoff documentation.',
        objectives: ['Create realistic clickable prototype walkthroughs', 'Document component specs for frontend engineering teams', 'Synthesize remote usability test metrics'],
        quiz_id: 'quiz_ux_03',
        has_career_checklist: true,
        lessons_count: 3,
      },
      // Modules for crs_07 (Cloud Computing & Databases)
      {
        id: 'mod_cloud_01',
        course_id: 'crs_07',
        order: 1,
        title: 'AWS Cloud Core, IAM, VPC & Compute Services',
        description: 'AWS IAM least-privilege policies, VPC networking, EC2, S3, and serverless deployment fundamentals.',
        objectives: ['Architect secure VPC subnets and IAM roles', 'Deploy and scale workloads on AWS EC2 & S3'],
        quiz_id: 'quiz_cloud_01',
        has_career_checklist: true,
        lessons_count: 2,
      },
      {
        id: 'mod_cloud_02',
        course_id: 'crs_07',
        order: 2,
        title: 'Docker Containers & Automated CI/CD Pipelines',
        description: 'Multi-stage Dockerfiles, Docker Compose, GitHub Actions CI/CD, and zero-downtime cloud rollouts.',
        objectives: ['Containerize full-stack services with multi-stage Docker builds', 'Automate build, test, and deployment pipelines'],
        quiz_id: 'quiz_cloud_02',
        has_career_checklist: true,
        lessons_count: 2,
      },
      {
        id: 'mod_cloud_03',
        course_id: 'crs_07',
        order: 3,
        title: 'Relational SQL & Distributed NoSQL Architecture',
        description: 'PostgreSQL indexing, ACID transactions, query optimization, Redis caching, and MongoDB/DynamoDB data modeling.',
        objectives: ['Optimize slow SQL queries using EXPLAIN ANALYZE', 'Design scalable NoSQL partition keys and caching layers'],
        quiz_id: 'quiz_cloud_03',
        has_career_checklist: true,
        lessons_count: 2,
      },
      // Modules for crs_08 (Data Analytics)
      {
        id: 'mod_da_01',
        course_id: 'crs_08',
        order: 1,
        title: 'Excel Analytics & SQL Business Querying',
        description: 'Pivot tables, XLOOKUP, statistical formulas, SQL joins, window functions, and cohort retention queries.',
        objectives: ['Build automated Excel financial & operational models', 'Write analytical SQL window and CTE queries'],
        quiz_id: 'quiz_da_01',
        has_career_checklist: true,
        lessons_count: 2,
      },
      {
        id: 'mod_da_02',
        course_id: 'crs_08',
        order: 2,
        title: 'Power BI DAX Modeling & Interactive Dashboards',
        description: 'Power Query ETL transformations, star-schema data modeling, DAX measures, and executive KPI reporting.',
        objectives: ['Clean and transform multi-source datasets in Power Query', 'Author dynamic DAX time-intelligence measures'],
        quiz_id: 'quiz_da_02',
        has_career_checklist: true,
        lessons_count: 2,
      },
      {
        id: 'mod_da_03',
        course_id: 'crs_08',
        order: 3,
        title: 'Tableau Storytelling & Business Insights',
        description: 'Tableau calculated fields, visual hierarchy, executive storytelling, and stakeholder decision decks.',
        objectives: ['Design interactive Tableau dashboards with drill-down filters', 'Translate raw KPIs into executive recommendations'],
        quiz_id: 'quiz_da_03',
        has_career_checklist: true,
        lessons_count: 2,
      },
      // Modules for crs_09 (Embedded Systems & IoT Development)
      {
        id: 'mod_iot_01',
        course_id: 'crs_09',
        order: 1,
        title: 'Microcontroller Foundations: Arduino & ESP32',
        description: 'Embedded C/C++, GPIO, PWM, ADC/DAC, UART/I2C/SPI protocols, and Wi-Fi telemetry on ESP32.',
        objectives: ['Program Arduino & ESP32 digital/analog I/O interfaces', 'Debug serial communication protocols reliably'],
        quiz_id: 'quiz_iot_01',
        has_career_checklist: true,
        lessons_count: 2,
      },
      {
        id: 'mod_iot_02',
        course_id: 'crs_09',
        order: 2,
        title: 'Raspberry Pi Edge Computing & Sensor Fusion',
        description: 'Linux GPIO control, temperature/motion/relay sensors, edge data filtering, and local event triggers.',
        objectives: ['Interface multi-sensor arrays with Raspberry Pi', 'Implement resilient edge polling and debouncing'],
        quiz_id: 'quiz_iot_02',
        has_career_checklist: true,
        lessons_count: 2,
      },
      {
        id: 'mod_iot_03',
        course_id: 'crs_09',
        order: 3,
        title: 'IoT Cloud Telemetry & Smart Home Capstone',
        description: 'MQTT brokers, REST webhooks, real-time cloud dashboards, and end-to-end Smart Home automation.',
        objectives: ['Stream sensor telemetry securely over MQTT to IoT Cloud', 'Deliver a remotely controllable Smart Home system'],
        quiz_id: 'quiz_iot_03',
        has_career_checklist: true,
        lessons_count: 2,
      },
      // Modules for crs_10 (Artificial Intelligence & Machine Learning)
      {
        id: 'mod_aiml_01',
        course_id: 'crs_10',
        order: 1,
        title: 'Python Scientific Stack: NumPy & Pandas',
        description: 'Vectorized NumPy operations, Pandas data wrangling, exploratory data analysis, and feature scaling.',
        objectives: ['Manipulate high-dimensional tensors with NumPy', 'Clean and engineer features with Pandas pipelines'],
        quiz_id: 'quiz_aiml_01',
        has_career_checklist: true,
        lessons_count: 2,
      },
      {
        id: 'mod_aiml_02',
        course_id: 'crs_10',
        order: 2,
        title: 'Supervised & Unsupervised Machine Learning Models',
        description: 'Regression, classification, ensemble trees (XGBoost/Random Forest), clustering, and cross-validation.',
        objectives: ['Train and tune Scikit-Learn classification & regression models', 'Evaluate precision, recall, F1, and ROC-AUC metrics'],
        quiz_id: 'quiz_aiml_02',
        has_career_checklist: true,
        lessons_count: 2,
      },
      {
        id: 'mod_aiml_03',
        course_id: 'crs_10',
        order: 3,
        title: 'Model Inference & Sensor Fault Detection Capstone',
        description: 'Anomaly detection, neural baselines, FastAPI model serving, and real-time Sensor Fault Detection.',
        objectives: ['Build an anomaly/fault detection ML pipeline', 'Deploy trained ML inference endpoints for production'],
        quiz_id: 'quiz_aiml_03',
        has_career_checklist: true,
        lessons_count: 2,
      }
    ];

    // 4. Lessons for crs_01
    const lessons: Lesson[] = [
      // mod_01
      {
        id: 'les_01_01',
        module_id: 'mod_01',
        course_id: 'crs_01',
        order: 1,
        title: 'Deep Dive into TypeScript Type System & Generics',
        duration: '45 mins',
        type: 'VIDEO',
        content: 'Comprehensive exploration of conditional types, mapped types, keyof index access, and type inference boundaries.',
        video_url: '',
        resources: [
          { title: 'TypeScript 5.x Cheatsheet', url: 'https://www.typescriptlang.org/docs/', type: 'PDF' },
          { title: 'Generics Lab Starter Repository', url: 'https://github.com/deplorix/ts-starter', type: 'GITHUB' }
        ],
        practical_prompt: 'Create a typed generic EventEmitter class with strict event-to-payload map verification.',
      },
      {
        id: 'les_01_02',
        module_id: 'mod_01',
        course_id: 'crs_01',
        order: 2,
        title: 'Clean Architecture & Domain Entity Design',
        duration: '50 mins',
        type: 'PRACTICAL',
        content: 'Separating persistence concerns from business invariants using repository and unit-of-work patterns.',
        practical_prompt: 'Refactor an anemic user registration service into a validated Value-Object domain model.',
      },
      {
        id: 'les_01_03',
        module_id: 'mod_01',
        course_id: 'crs_01',
        order: 3,
        title: 'Testing Strategies: Unit, Integration & Invariant Mocks',
        duration: '40 mins',
        type: 'ASSIGNMENT',
        content: 'Writing robust test suites with high branch coverage without brittleness to UI refactoring.',
      },
      // mod_02
      {
        id: 'les_02_01',
        module_id: 'mod_02',
        course_id: 'crs_01',
        order: 1,
        title: 'React 19 Hooks, Actions & Server Component Mechanics',
        duration: '60 mins',
        type: 'VIDEO',
        content: 'Understanding useActionState, useOptimistic, compiler memoization, and hydration lifecycle.',
      },
      {
        id: 'les_02_02',
        module_id: 'mod_02',
        course_id: 'crs_01',
        order: 2,
        title: 'Enterprise Design Systems with Tailwind CSS',
        duration: '55 mins',
        type: 'PRACTICAL',
        content: 'Constructing token-driven component libraries with accessible keyboard navigability and focus traps.',
      },
      {
        id: 'les_02_03',
        module_id: 'mod_02',
        course_id: 'crs_01',
        order: 3,
        title: 'Client State Management & Data Fetching Caching',
        duration: '45 mins',
        type: 'ASSIGNMENT',
        content: 'Building stale-while-revalidate client caches with optimistic mutations and background refresh.',
      },
      // mod_03
      {
        id: 'les_03_01',
        module_id: 'mod_03',
        course_id: 'crs_01',
        order: 1,
        title: 'Relational Database Schema Design & 3NF Normalization',
        duration: '65 mins',
        type: 'VIDEO',
        content: 'Entity relationship diagrams, foreign key cascading strategies, indexing B-trees, and query plan execution.',
      },
      {
        id: 'les_03_02',
        module_id: 'mod_03',
        course_id: 'crs_01',
        order: 2,
        title: 'Express RESTful Architecture & Middleware Chaining',
        duration: '50 mins',
        type: 'PRACTICAL',
        content: 'Structured request validation, error boundaries, rate limiting, and RBAC authorization interceptors.',
      },
      {
        id: 'les_03_03',
        module_id: 'mod_03',
        course_id: 'crs_01',
        order: 3,
        title: 'Authentication & Session Architecture',
        duration: '45 mins',
        type: 'PRACTICAL',
        content: 'Implementing secure bearer session tokens, password hashing with PBKDF2/Scrypt, and revocation lists.',
      },
      {
        id: 'les_03_04',
        module_id: 'mod_03',
        course_id: 'crs_01',
        order: 4,
        title: 'ACID Transactions & Financial Ledgers',
        duration: '50 mins',
        type: 'ASSIGNMENT',
        content: 'Writing multi-statement transactional updates for payment reconciliation without race conditions.',
      },
      // mod_04 (Enterprise Docker & Microservices)
      {
        id: 'les_04_01',
        module_id: 'mod_04',
        course_id: 'crs_01',
        order: 1,
        title: 'Docker Containerization & Production Build Pipelines',
        duration: '50 mins',
        type: 'VIDEO',
        content: 'Multi-stage Dockerfiles, layer caching, alpine runtimes, and environment configuration injection.',
      },
      {
        id: 'les_04_02',
        module_id: 'mod_04',
        course_id: 'crs_01',
        order: 2,
        title: 'Webhook Verification, Idempotency & Payment Gateways',
        duration: '60 mins',
        type: 'PRACTICAL',
        content: 'Verifying cryptographic HMAC signatures, preventing double-spend replay attacks with unique idempotency keys.',
      },
      {
        id: 'les_04_03',
        module_id: 'mod_04',
        course_id: 'crs_01',
        order: 3,
        title: 'Enterprise Audit Logging & Operational Telemetry',
        duration: '45 mins',
        type: 'ASSIGNMENT',
        content: 'Designing tamper-evident audit logs tracking all administrative actions with actor metadata and timestamps.',
      },
      // mod_05
      {
        id: 'les_05_01',
        module_id: 'mod_05',
        course_id: 'crs_01',
        order: 1,
        title: 'Capstone System Architecture Blueprint',
        duration: '60 mins',
        type: 'ARTICLE',
        content: 'Formulating the high-level architecture diagram and RFC proposal for the final capstone project.',
      },
      {
        id: 'les_05_02',
        module_id: 'mod_05',
        course_id: 'crs_01',
        order: 2,
        title: 'Live Technical Defense & Peer Code Review',
        duration: '90 mins',
        type: 'PRACTICAL',
        content: 'Defending code quality, security posture, and test coverage before the senior mentor committee.',
      },
      {
        id: 'les_05_03',
        module_id: 'mod_05',
        course_id: 'crs_01',
        order: 3,
        title: 'Production Verification & Certificate Issuance',
        duration: '30 mins',
        type: 'ASSIGNMENT',
        content: 'Automated validation of all milestone deliverables leading to verified institutional graduation certificate.',
      },

      // Lessons for crs_02 (Java Full-Stack Developer Course) - 60 Video Classes across 5 Modules
      ...javaLessons,

      // Lessons for crs_03 (Python & Data Science Developer Course) - Day 01 .. Day 12 sequential daily classes
      ...pythonLessons,

      // Lessons for crs_04 (Digital Marketing & Growth Course)
      {
        id: 'les_mkt_01_01',
        module_id: 'mod_mkt_01',
        course_id: 'crs_04',
        order: 1,
        title: 'Technical SEO Audits, Core Web Vitals & Search Crawlers',
        duration: '45 mins',
        type: 'VIDEO',
        content: 'Mastering robots.txt, canonicalization, JSON-LD Schema structured data, crawl budgets, and lighthouse performance optimization.',
        video_url: 'https://www.youtube.com/embed/nU-IIXBWlS4',
      },
      {
        id: 'les_mkt_01_02',
        module_id: 'mod_mkt_01',
        course_id: 'crs_04',
        order: 2,
        title: 'Keyword Intent Mapping & High-Converting Content Funnels',
        duration: '50 mins',
        type: 'PRACTICAL',
        content: 'Analyzing search intent, competitive keyword gap analysis, semantic search clusters, and skyscraper content strategy.',
      },
      {
        id: 'les_mkt_02_01',
        module_id: 'mod_mkt_02',
        course_id: 'crs_04',
        order: 1,
        title: 'Performance Marketing: Google Search & Meta Ads Architecture',
        duration: '60 mins',
        type: 'VIDEO',
        content: 'Campaign hierarchy, custom audience lookalikes, pixel tracking conversion API (CAPI), and bid strategy automation.',
        video_url: 'https://www.youtube.com/embed/mQ_X0L2kL1c',
      },
      {
        id: 'les_mkt_02_02',
        module_id: 'mod_mkt_02',
        course_id: 'crs_04',
        order: 2,
        title: 'ROAS Attribution, CAC Reduction & Multivariate A/B Testing',
        duration: '55 mins',
        type: 'ASSIGNMENT',
        content: 'Conducting live landing page split experiments, calculating blended CAC, and building attribution dashboards.',
      },

      // Lessons for crs_05 (Human Resources & Talent Management Course)
      {
        id: 'les_hr_01_01',
        module_id: 'mod_hr_01',
        course_id: 'crs_05',
        order: 1,
        title: 'Strategic Talent Acquisition & Technical Sourcing Architectures',
        duration: '45 mins',
        type: 'VIDEO',
        content: 'Boolean search strings, LinkedIn Recruiter workflows, candidate persona engineering, and passive candidate engagement.',
        video_url: 'https://www.youtube.com/embed/7V2A_9fD2qM',
      },
      {
        id: 'les_hr_01_02',
        module_id: 'mod_hr_01',
        course_id: 'crs_05',
        order: 2,
        title: 'Competency-Based Interview Scorecards & Offer Negotiation',
        duration: '50 mins',
        type: 'PRACTICAL',
        content: 'Designing structured STAR interview frameworks, calculating candidate conversion ratios, and competitive salary benchmarking.',
      },
      {
        id: 'les_hr_02_01',
        module_id: 'mod_hr_02',
        course_id: 'crs_05',
        order: 1,
        title: 'Indian Labor Laws, Statutory Compliance & Payroll Systems',
        duration: '55 mins',
        type: 'VIDEO',
        content: 'PF, ESI, Gratuity, Bonus calculations, POSH compliance mandates, and automated payroll reconciliation systems.',
        video_url: 'https://www.youtube.com/embed/oZAgZZ_FpP0',
      },
      {
        id: 'les_hr_02_02',
        module_id: 'mod_hr_02',
        course_id: 'crs_05',
        order: 2,
        title: 'Performance Management Systems, OKRs & Retention Culture',
        duration: '50 mins',
        type: 'ASSIGNMENT',
        content: 'Developing quarterly OKR appraisal metrics, 360-degree feedback reviews, and talent retention intervention roadmaps.',
      },

      // Lessons for crs_06 (UI/UX Design & Product Experience Course)
      {
        id: 'les_ux_01_01',
        module_id: 'mod_ux_01',
        course_id: 'crs_06',
        order: 1,
        title: 'User Research Methodologies, User Personas & Empathy Maps',
        duration: '45 mins',
        type: 'VIDEO',
        content: 'Conducting exploratory user interviews, defining target behavioral personas, empathy mapping, and identifying core pain points.',
        video_url: 'https://www.youtube.com/embed/c9Wg6Cb_YlU',
      },
      {
        id: 'les_ux_01_02',
        module_id: 'mod_ux_01',
        course_id: 'crs_06',
        order: 2,
        title: 'Information Architecture & FigJam Wireframe Iteration',
        duration: '50 mins',
        type: 'PRACTICAL',
        content: 'Constructing intuitive sitemaps, card sorting exercises, user navigation flows, and rapid low-fidelity wireframing.',
      },
      {
        id: 'les_ux_02_01',
        module_id: 'mod_ux_02',
        course_id: 'crs_06',
        order: 1,
        title: 'Figma Auto-Layout 5.0, Component Sets & Design Tokens',
        duration: '55 mins',
        type: 'VIDEO',
        content: 'Mastering responsive auto-layout frames, nested component variants, boolean properties, color & typography design tokens.',
        video_url: 'https://www.youtube.com/embed/NrKX46DzkGQ',
      },
      {
        id: 'les_ux_02_02',
        module_id: 'mod_ux_02',
        course_id: 'crs_06',
        order: 2,
        title: 'Building Enterprise Design Systems & WCAG AA Accessibility',
        duration: '50 mins',
        type: 'PRACTICAL',
        content: 'Establishing scalable component libraries, dark/light token themes, touch targets, and accessible contrast compliance.',
      },
      {
        id: 'les_ux_03_01',
        module_id: 'mod_ux_03',
        course_id: 'crs_06',
        order: 1,
        title: 'Interactive Prototyping, Micro-Interactions & Smart Animate',
        duration: '50 mins',
        type: 'VIDEO',
        content: 'Creating high-fidelity interactive state transitions, bottom sheet gestures, tab switches, and delightful micro-interactions.',
        video_url: 'https://www.youtube.com/embed/j6Ule7GXaRs',
      },
      {
        id: 'les_ux_03_02',
        module_id: 'mod_ux_03',
        course_id: 'crs_06',
        order: 2,
        title: 'Remote Usability Testing, Developer Handoff & Behance Portfolio',
        duration: '55 mins',
        type: 'ASSIGNMENT',
        content: 'Conducting unmoderated usability tests on prototypes, generating developer handoff specs, and publishing a placement-ready Behance case study.',
      },
      // Lessons for crs_07 (Cloud Computing & Databases)
      {
        id: 'les_cloud_01_01',
        module_id: 'mod_cloud_01',
        course_id: 'crs_07',
        order: 1,
        title: 'AWS VPC Networking, IAM Least Privilege & EC2 Architecture',
        duration: '50 mins',
        type: 'VIDEO',
        content: 'Designing isolated public/private VPC subnets, security groups, IAM roles, and highly available EC2 compute instances.',
        video_url: 'https://www.youtube.com/embed/SOTamWNgDKc',
      },
      {
        id: 'les_cloud_01_02',
        module_id: 'mod_cloud_01',
        course_id: 'crs_07',
        order: 2,
        title: 'S3 Object Storage, CloudFront CDN & Static Hosting Lab',
        duration: '45 mins',
        type: 'PRACTICAL',
        content: 'Configuring versioned S3 buckets, lifecycle policies, bucket permissions, and global CloudFront distributions.',
      },
      {
        id: 'les_cloud_02_01',
        module_id: 'mod_cloud_02',
        course_id: 'crs_07',
        order: 1,
        title: 'Docker Multi-Stage Builds, Volumes & Container Networking',
        duration: '55 mins',
        type: 'VIDEO',
        content: 'Building lean production Docker images, composing multi-container stacks, and managing persistent volumes.',
        video_url: 'https://www.youtube.com/embed/fqMOX6JJhGo',
      },
      {
        id: 'les_cloud_02_02',
        module_id: 'mod_cloud_02',
        course_id: 'crs_07',
        order: 2,
        title: 'Automated CI/CD Pipelines with GitHub Actions',
        duration: '50 mins',
        type: 'PRACTICAL',
        content: 'Writing declarative CI/CD workflows for automated linting, testing, container registry pushes, and cloud rollout.',
      },
      {
        id: 'les_cloud_03_01',
        module_id: 'mod_cloud_03',
        course_id: 'crs_07',
        order: 1,
        title: 'PostgreSQL Indexing, Transactions & Query Plan Optimization',
        duration: '55 mins',
        type: 'VIDEO',
        content: 'Analyzing B-Tree vs GIN indexes, connection pooling, ACID isolation levels, and EXPLAIN ANALYZE diagnostics.',
        video_url: 'https://www.youtube.com/embed/qw--VYLpxG4',
      },
      {
        id: 'les_cloud_03_02',
        module_id: 'mod_cloud_03',
        course_id: 'crs_07',
        order: 2,
        title: 'NoSQL Data Modeling (MongoDB / DynamoDB) & Redis Caching',
        duration: '50 mins',
        type: 'ASSIGNMENT',
        content: 'Designing single-table NoSQL access patterns and implementing write-through/cache-aside strategies in Redis.',
      },
      // Lessons for crs_08 (Data Analytics)
      {
        id: 'les_da_01_01',
        module_id: 'mod_da_01',
        course_id: 'crs_08',
        order: 1,
        title: 'Advanced Excel: Pivot Tables, XLOOKUP & Dynamic Arrays',
        duration: '45 mins',
        type: 'VIDEO',
        content: 'Automating multi-sheet business reports using XLOOKUP, SUMIFS, Pivot Tables, and dynamic array formulas.',
        video_url: 'https://www.youtube.com/embed/Vl0H-qTclOg',
      },
      {
        id: 'les_da_01_02',
        module_id: 'mod_da_01',
        course_id: 'crs_08',
        order: 2,
        title: 'SQL Analytics: CTEs, Window Functions & Cohort Retention',
        duration: '55 mins',
        type: 'PRACTICAL',
        content: 'Writing RANK(), DENSE_RANK(), LAG/LEAD, and rolling 7-day revenue metrics in SQL.',
      },
      {
        id: 'les_da_02_01',
        module_id: 'mod_da_02',
        course_id: 'crs_08',
        order: 1,
        title: 'Power BI: Power Query ETL & Star-Schema Data Modeling',
        duration: '50 mins',
        type: 'VIDEO',
        content: 'Building clean fact-and-dimension star schemas and automated Power Query transformation steps.',
        video_url: 'https://www.youtube.com/embed/AGrl-H87pRU',
      },
      {
        id: 'les_da_02_02',
        module_id: 'mod_da_02',
        course_id: 'crs_08',
        order: 2,
        title: 'DAX Measures & Executive KPI Dashboard Lab',
        duration: '50 mins',
        type: 'PRACTICAL',
        content: 'Authoring CALCULATE, SAMEPERIODLASTYEAR, and interactive drill-through KPI visuals in Power BI.',
      },
      {
        id: 'les_da_03_01',
        module_id: 'mod_da_03',
        course_id: 'crs_08',
        order: 1,
        title: 'Tableau Visual Analytics & Interactive Storyboards',
        duration: '50 mins',
        type: 'VIDEO',
        content: 'Designing calculated fields, LOD expressions, heatmaps, and executive decision dashboards in Tableau.',
        video_url: 'https://www.youtube.com/embed/aHaOIvR00So',
      },
      {
        id: 'les_da_03_02',
        module_id: 'mod_da_03',
        course_id: 'crs_08',
        order: 2,
        title: 'Business Insights Case Study & Stakeholder Presentation',
        duration: '45 mins',
        type: 'ASSIGNMENT',
        content: 'Synthesizing churn, funnel, and revenue trends into an actionable executive insights deck.',
      },
      // Lessons for crs_09 (Embedded Systems & IoT Development)
      {
        id: 'les_iot_01_01',
        module_id: 'mod_iot_01',
        course_id: 'crs_09',
        order: 1,
        title: 'Embedded C/C++ & Arduino / ESP32 Architecture',
        duration: '50 mins',
        type: 'VIDEO',
        content: 'Understanding microcontroller pinouts, interrupts, PWM motor/LED control, and ADC sensor sampling on ESP32.',
        video_url: 'https://www.youtube.com/embed/nL34zDTPkcs',
      },
      {
        id: 'les_iot_01_02',
        module_id: 'mod_iot_01',
        course_id: 'crs_09',
        order: 2,
        title: 'Serial Protocols: UART, I2C, SPI & Wi-Fi Telemetry Lab',
        duration: '50 mins',
        type: 'PRACTICAL',
        content: 'Connecting OLED displays and digital sensors via I2C/SPI and transmitting JSON payloads over ESP32 Wi-Fi.',
      },
      {
        id: 'les_iot_02_01',
        module_id: 'mod_iot_02',
        course_id: 'crs_09',
        order: 1,
        title: 'Raspberry Pi Edge Gateway & Multi-Sensor Integration',
        duration: '55 mins',
        type: 'VIDEO',
        content: 'Configuring Raspberry Pi OS, Python GPIO pipelines, DHT/ultrasonic/PIR sensors, and relay actuation.',
        video_url: 'https://www.youtube.com/embed/eZ74x6dVYes',
      },
      {
        id: 'les_iot_02_02',
        module_id: 'mod_iot_02',
        course_id: 'crs_09',
        order: 2,
        title: 'Edge Filtering, Watchdogs & Fail-Safe Actuation',
        duration: '45 mins',
        type: 'PRACTICAL',
        content: 'Implementing moving-average noise filtering and hardware watchdog recovery for continuous IoT uptime.',
      },
      {
        id: 'les_iot_03_01',
        module_id: 'mod_iot_03',
        course_id: 'crs_09',
        order: 1,
        title: 'MQTT Brokers, TLS Security & IoT Cloud Dashboards',
        duration: '50 mins',
        type: 'VIDEO',
        content: 'Designing MQTT pub/sub topic hierarchies, QoS levels, and real-time telemetry visualization in the cloud.',
        video_url: 'https://www.youtube.com/embed/EIxdz-2rhug',
      },
      {
        id: 'les_iot_03_02',
        module_id: 'mod_iot_03',
        course_id: 'crs_09',
        order: 2,
        title: 'Smart Home IoT Automation Capstone Build',
        duration: '60 mins',
        type: 'ASSIGNMENT',
        content: 'Integrating environmental sensors, relay controls, and cloud alerts into a complete Smart Home project.',
      },
      // Lessons for crs_10 (Artificial Intelligence & Machine Learning)
      {
        id: 'les_aiml_01_01',
        module_id: 'mod_aiml_01',
        course_id: 'crs_10',
        order: 1,
        title: 'Vectorized Computing with NumPy & Pandas Pipelines',
        duration: '50 mins',
        type: 'VIDEO',
        content: 'Broadcasting, matrix operations, missing-value imputation, and feature encoding for ML datasets.',
        video_url: 'https://www.youtube.com/embed/QUT1VHiLmmI',
      },
      {
        id: 'les_aiml_01_02',
        module_id: 'mod_aiml_01',
        course_id: 'crs_10',
        order: 2,
        title: 'Exploratory Data Analysis & Feature Engineering Lab',
        duration: '50 mins',
        type: 'PRACTICAL',
        content: 'Correlation diagnostics, outlier treatment, and train/validation/test split hygiene without data leakage.',
      },
      {
        id: 'les_aiml_02_01',
        module_id: 'mod_aiml_02',
        course_id: 'crs_10',
        order: 1,
        title: 'Supervised Learning: Linear, Tree Ensembles & XGBoost',
        duration: '55 mins',
        type: 'VIDEO',
        content: 'Bias-variance trade-off, regularization, Random Forests, gradient boosting, and hyperparameter tuning.',
        video_url: 'https://www.youtube.com/embed/7eh4d6sabA0',
      },
      {
        id: 'les_aiml_02_02',
        module_id: 'mod_aiml_02',
        course_id: 'crs_10',
        order: 2,
        title: 'Model Evaluation: Confusion Matrices, ROC-AUC & Cross-Validation',
        duration: '50 mins',
        type: 'PRACTICAL',
        content: 'Evaluating imbalanced classification datasets with stratified K-fold CV and precision-recall curves.',
      },
      {
        id: 'les_aiml_03_01',
        module_id: 'mod_aiml_03',
        course_id: 'crs_10',
        order: 1,
        title: 'Anomaly Detection & FastAPI ML Model Serving',
        duration: '55 mins',
        type: 'VIDEO',
        content: 'Building Isolation Forest / neural anomaly detectors and packaging serialized pipelines behind FastAPI.',
        video_url: 'https://www.youtube.com/embed/aircAruvnKk',
      },
      {
        id: 'les_aiml_03_02',
        module_id: 'mod_aiml_03',
        course_id: 'crs_10',
        order: 2,
        title: 'Sensor Fault Detection Capstone Project',
        duration: '60 mins',
        type: 'ASSIGNMENT',
        content: 'Training and validating an end-to-end Sensor Fault Detection model with reproducible evaluation metrics.',
      }
    ];

    // 5. Quizzes
    const quizzes: Quiz[] = [
      {
        id: 'quiz_java_01',
        module_id: 'mod_java_01',
        course_id: 'crs_02',
        title: 'Core Java 21 & OOP Assessment Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'qj1_1',
            type: 'MCQ',
            question: 'What is the primary difference between Java Virtual Threads (Project Loom) and traditional OS platform threads?',
            options: [
              'Virtual threads execute on GPU cores instead of CPU',
              'Virtual threads are lightweight user-mode threads managed by the JVM rather than 1:1 OS kernel threads',
              'Virtual threads cannot perform network I/O',
              'Virtual threads require manual memory allocation via JNI'
            ],
            correctAnswers: [1],
            explanation: 'Virtual threads are lightweight threads managed entirely by the JVM, allowing millions of concurrent tasks with minimal memory overhead.'
          },
          {
            id: 'qj1_2',
            type: 'TRUE_FALSE',
            question: 'In Java 17+, record classes are inherently final and immutable data carriers.',
            options: ['True', 'False'],
            correctAnswers: [0],
            explanation: 'True. Java records automatically provide private final fields, accessors, equals, hashCode, and toString.'
          }
        ]
      },
      {
        id: 'quiz_java_02',
        module_id: 'mod_java_02',
        course_id: 'crs_02',
        title: 'Spring Boot Microservices Assessment Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'qj2_1',
            type: 'MCQ',
            question: 'What is the purpose of Spring Boot @RestController annotation?',
            options: [
              'It renders JSP templates on the server',
              'It combines @Controller and @ResponseBody, automatically serializing return values directly to JSON',
              'It connects the application directly to the database without a repository',
              'It enables multi-threading in Tomcat'
            ],
            correctAnswers: [1],
            explanation: '@RestController simplifies REST API development by combining @Controller and @ResponseBody.'
          }
        ]
      },
      {
        id: 'quiz_01',
        module_id: 'mod_01',
        course_id: 'crs_01',
        title: 'TypeScript & Architecture Assessment Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q1_1',
            type: 'MCQ',
            question: 'What is the primary benefit of TypeScript discriminating unions?',
            options: [
              'They automatically serialize data into JSON without runtime validation',
              'They allow the compiler to exhaustively narrow polymorphic types based on a shared literal property',
              'They bypass the type checker for legacy external dependencies',
              'They convert async promises into synchronous execution threads'
            ],
            correctAnswers: [1],
            explanation: 'Discriminating unions allow TypeScript to narrow complex union variants reliably using a shared discriminant key.'
          },
          {
            id: 'q1_2',
            type: 'TRUE_FALSE',
            question: 'In TypeScript, the "unknown" type is safer than "any" because operations cannot be executed on it without explicit type narrowing.',
            options: ['True', 'False'],
            correctAnswers: [0],
            explanation: 'Correct! "unknown" forces developers to perform type narrowing or validation before invoking methods or properties.'
          },
          {
            id: 'q1_3',
            type: 'MULTIPLE',
            question: 'Which of the following are valid built-in TypeScript utility types? (Select all that apply)',
            options: [
              'Partial<T>',
              'Omit<T, K>',
              'Cast<T, U>',
              'Record<K, T>'
            ],
            correctAnswers: [0, 1, 3],
            explanation: 'Partial, Omit, and Record are standard TypeScript utility types. Cast is not standard.'
          }
        ]
      },
      {
        id: 'quiz_02',
        module_id: 'mod_02',
        course_id: 'crs_01',
        title: 'React Performance & Design System Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q2_1',
            type: 'MCQ',
            question: 'When should React `useCallback` or `useMemo` be introduced?',
            options: [
              'On every single function and variable unconditionally',
              'When passing callbacks to heavily memoized children or computing computationally expensive operations',
              'Only inside server-side components',
              'To substitute for Redux global store actions'
            ],
            correctAnswers: [1],
            explanation: 'Memoization carries cache lookup overhead and should be targeted at computationally heavy functions or referentially stable child props.'
          },
          {
            id: 'q2_2',
            type: 'TRUE_FALSE',
            question: 'WCAG AA requires a minimum contrast ratio of 4.5:1 for standard body text against its background.',
            options: ['True', 'False'],
            correctAnswers: [0],
            explanation: 'True. 4.5:1 is required for normal text, and 3:1 for large display text.'
          }
        ]
      },
      {
        id: 'quiz_03',
        module_id: 'mod_03',
        course_id: 'crs_01',
        title: 'Backend Systems & Database Transactions Quiz',
        passing_score: 70,
        time_limit_minutes: 20,
        questions: [
          {
            id: 'q3_1',
            type: 'MCQ',
            question: 'What does the "I" in ACID database properties represent?',
            options: [
              'Indexing',
              'Isolation',
              'Idempotency',
              'Integration'
            ],
            correctAnswers: [1],
            explanation: 'Isolation ensures concurrent transactions execute without interfering with one another.'
          },
          {
            id: 'q3_2',
            type: 'MCQ',
            question: 'Why should passwords NEVER be hashed with simple MD5 or SHA-256 without salt and work factors?',
            options: [
              'MD5 hashes produce too many characters to fit in database tables',
              'Fast cryptographic hashes are vulnerable to rainbow table precomputation and high-speed GPU brute force',
              'SHA-256 cannot be reversed during password resets',
              'Database indexes cannot index hashed strings'
            ],
            correctAnswers: [1],
            explanation: 'Password hashing requires adaptive slow key derivation functions like PBKDF2, Scrypt, or Argon2 with unique salts.'
          }
        ]
      },
      {
        id: 'quiz_04',
        module_id: 'mod_04',
        course_id: 'crs_01',
        title: 'Cloud Security & Webhook Idempotency Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q4_1',
            type: 'MCQ',
            question: 'How does an idempotency key protect a payment webhook endpoint?',
            options: [
              'It encrypts the payload using symmetric AES-256',
              'It guarantees that duplicate network delivery of the same payment event cannot cause double-credit or repeated student enrollment',
              'It increases the network download speed of payment receipts',
              'It verifies the student credit card CVV'
            ],
            correctAnswers: [1],
            explanation: 'Idempotency keys ensure repeated or retransmitted HTTP POST events yield identical safe state changes without duplicate processing.'
          },
          {
            id: 'q4_2',
            type: 'TRUE_FALSE',
            question: 'A payment provider webhook should always be verified by validating its cryptographic HMAC signature against the shared secret before processing.',
            options: ['True', 'False'],
            correctAnswers: [0],
            explanation: 'True. Without cryptographic signature validation, any attacker could spoof a payment success webhook.'
          }
        ]
      },
      {
        id: 'quiz_05',
        module_id: 'mod_05',
        course_id: 'crs_01',
        title: 'Capstone Engineering Master Defense Quiz',
        passing_score: 80,
        time_limit_minutes: 25,
        questions: [
          {
            id: 'q5_1',
            type: 'MCQ',
            question: 'In a production multi-tenant architecture, what is the safest role authorization strategy?',
            options: [
              'Checking the user role in the frontend React state component',
              'Enforcing role and permission verification strictly on the backend API server for every incoming request',
              'Storing the role in an unencrypted cookie accessible to JavaScript',
              'Assuming all logged-in users have administrative clearance'
            ],
            correctAnswers: [1],
            explanation: 'Security must be enforced server-side on every request to prevent privilege escalation.'
          }
        ]
      },

      // Quizzes for crs_03 (Python & Data Science Developer Course)
      {
        id: 'quiz_py_01',
        module_id: 'mod_py_01',
        course_id: 'crs_03',
        title: 'Python Core & Generator Pipelines Assessment Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_py_1_1',
            type: 'MCQ',
            question: 'What is the primary advantage of Python generators using the `yield` statement over regular list returns?',
            options: [
              'Generators run on separate CPU threads automatically',
              'Generators evaluate lazily, consuming minimal memory for large streams without holding entire sequences in RAM',
              'Generators convert Python bytecode into C++ at compile time',
              'Generators prevent all exceptions from being thrown'
            ],
            correctAnswers: [1],
            explanation: 'Generators yield items one by one on-demand, enabling memory-efficient processing of massive or infinite datasets.'
          },
          {
            id: 'q_py_1_2',
            type: 'TRUE_FALSE',
            question: 'In Python 3.12+, dictionary insertion order is guaranteed by the language specification.',
            options: ['True', 'False'],
            correctAnswers: [0],
            explanation: 'True. Python dicts officially preserve key insertion order.'
          }
        ]
      },
      {
        id: 'quiz_py_02',
        module_id: 'mod_py_02',
        course_id: 'crs_03',
        title: 'NumPy & Pandas Vectorized Data Wrangling Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_py_2_1',
            type: 'MCQ',
            question: 'Why is vectorized array arithmetic in NumPy substantially faster than iterating with Python for-loops?',
            options: [
              'NumPy uses GPU shaders exclusively',
              'NumPy arrays are stored in contiguous memory blocks with pre-compiled C/Fortran SIMD vector instructions and no per-element type-checking overhead',
              'Python for-loops are limited to 1,000 iterations per second',
              'NumPy automatically deletes unused columns'
            ],
            correctAnswers: [1],
            explanation: 'NumPy leverages C contiguous buffers and SIMD instructions, avoiding dynamic type lookup per loop iteration.'
          }
        ]
      },
      {
        id: 'quiz_py_03',
        module_id: 'mod_py_03',
        course_id: 'crs_03',
        title: 'Machine Learning Pipelines & Evaluation Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_py_3_1',
            type: 'MCQ',
            question: 'When evaluating an imbalanced classification model (e.g., fraud detection), which metric is preferred over accuracy?',
            options: [
              'Raw accuracy score',
              'Precision, Recall, and ROC-AUC (Area Under the Curve)',
              'Training loss alone',
              'Batch size'
            ],
            correctAnswers: [1],
            explanation: 'Accuracy is misleading on skewed datasets; precision, recall, and ROC-AUC reflect real predictive utility for rare positive classes.'
          }
        ]
      },

      // Quizzes for crs_04 (Digital Marketing & Growth Course)
      {
        id: 'quiz_mkt_01',
        module_id: 'mod_mkt_01',
        course_id: 'crs_04',
        title: 'Technical SEO & Core Web Vitals Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_mkt_1_1',
            type: 'MCQ',
            question: 'What is the purpose of a canonical tag (`rel="canonical"`) on a webpage?',
            options: [
              'To encrypt user cookies for HTTPS compliance',
              'To specify the master preferred URL and prevent duplicate content dilution penalties across search engines',
              'To force Google to re-crawl the page within 60 seconds',
              'To enable Facebook Pixel tracking'
            ],
            correctAnswers: [1],
            explanation: 'Canonical tags tell search crawlers which version of a page is the original source, consolidating search authority.'
          }
        ]
      },
      {
        id: 'quiz_mkt_02',
        module_id: 'mod_mkt_02',
        course_id: 'crs_04',
        title: 'Performance Marketing & ROAS Attribution Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_mkt_2_1',
            type: 'MCQ',
            question: 'How is ROAS (Return on Ad Spend) calculated?',
            options: [
              '(Revenue Generated from Ads / Total Ad Spend)',
              '(Ad Spend / Total Website Visitors)',
              '(Cost Per Click * Impressions) / 100',
              'Net Profit / Cost of Goods Sold'
            ],
            correctAnswers: [0],
            explanation: 'ROAS = Revenue generated divided by the total advertising dollars spent on that campaign.'
          }
        ]
      },

      // Quizzes for crs_05 (Human Resources & Talent Management Course)
      {
        id: 'quiz_hr_01',
        module_id: 'mod_hr_01',
        course_id: 'crs_05',
        title: 'Strategic Talent Acquisition Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_hr_1_1',
            type: 'MCQ',
            question: 'What is the primary benefit of structured STAR competency-based interviews over unstructured casual interviews?',
            options: [
              'They reduce interview duration to 5 minutes',
              'They minimize unconscious interviewer bias and provide standardized, predictive scoring benchmarks against role competencies',
              'They eliminate the need for reference checks',
              'They automatically generate salary offers without approval'
            ],
            correctAnswers: [1],
            explanation: 'Structured competency interviews significantly reduce cognitive bias and correlate strongly with on-the-job performance.'
          }
        ]
      },
      {
        id: 'quiz_hr_02',
        module_id: 'mod_hr_02',
        course_id: 'crs_05',
        title: 'Labor Compliance & People Operations Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_hr_2_1',
            type: 'MCQ',
            question: 'Under Indian statutory compliance, when is Employee Provident Fund (EPF) mandatory for an establishment?',
            options: [
              'For establishments employing 20 or more employees with basic salary up to ₹15,000/month',
              'Only for public sector undertakings',
              'Only when company turnover exceeds ₹100 Crores',
              'Optional for all software startups permanently'
            ],
            correctAnswers: [0],
            explanation: 'EPF registration and contribution are statutory requirements for establishments with 20 or more employees.'
          }
        ]
      },

      // Quizzes for crs_06 (UI/UX Design & Product Experience Course)
      {
        id: 'quiz_ux_01',
        module_id: 'mod_ux_01',
        course_id: 'crs_06',
        title: 'User Research & Information Architecture Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_ux_1_1',
            type: 'MCQ',
            question: 'What is the primary goal of Open Card Sorting during Information Architecture design?',
            options: [
              'Measuring server response latency on checkout screens',
              'Understanding how real users naturally group and label concepts in their mental model',
              'Generating CSS grid breakpoints automatically',
              'Validating final color contrast ratios'
            ],
            correctAnswers: [1],
            explanation: 'Open card sorting reveals users natural mental models for grouping and naming navigation categories.'
          }
        ]
      },
      {
        id: 'quiz_ux_02',
        module_id: 'mod_ux_02',
        course_id: 'crs_06',
        title: 'Figma Design Systems & Accessibility Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_ux_2_1',
            type: 'MCQ',
            question: 'What is the minimum WCAG 2.1 AA contrast ratio required for normal body text?',
            options: ['2.5:1', '3.0:1', '4.5:1', '7.0:1'],
            correctAnswers: [2],
            explanation: 'WCAG AA mandates a minimum contrast ratio of 4.5:1 for normal text and 3:1 for large text.'
          }
        ]
      },
      {
        id: 'quiz_ux_03',
        module_id: 'mod_ux_03',
        course_id: 'crs_06',
        title: 'Prototyping & Usability Testing Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_ux_3_1',
            type: 'MCQ',
            question: 'During a moderated usability test, what should a facilitator avoid doing?',
            options: [
              'Asking open-ended follow-up questions',
              'Giving the participant leading hints or telling them which button to click',
              'Recording task completion time and hesitation points',
              'Observing facial cues and think-aloud narration'
            ],
            correctAnswers: [1],
            explanation: 'Leading participants invalidates usability findings by masking genuine discoverability issues.'
          }
        ]
      },
      // Quizzes for crs_07 (Cloud Computing & Databases)
      {
        id: 'quiz_cloud_01',
        module_id: 'mod_cloud_01',
        course_id: 'crs_07',
        title: 'AWS Cloud & VPC Networking Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_cloud_1_1',
            type: 'MCQ',
            question: 'Which AWS security principle grants an IAM role only the exact permissions required to perform its task?',
            options: ['Public Read Access', 'Principle of Least Privilege', 'Root Account Sharing', 'Wildcard Policy Inheritance'],
            correctAnswers: [1],
            explanation: 'Least privilege minimizes blast radius by restricting IAM roles to required actions and resources only.'
          }
        ]
      },
      {
        id: 'quiz_cloud_02',
        module_id: 'mod_cloud_02',
        course_id: 'crs_07',
        title: 'Docker & CI/CD Pipelines Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_cloud_2_1',
            type: 'MCQ',
            question: 'Why are multi-stage Dockerfiles recommended for production microservices?',
            options: [
              'They require root SSH access in production',
              'They strip build tools and compile artifacts into smaller, safer runtime images',
              'They disable container caching completely',
              'They bypass image digest verification'
            ],
            correctAnswers: [1],
            explanation: 'Multi-stage builds keep compilers/devDependencies out of the final runtime image, shrinking size and attack surface.'
          }
        ]
      },
      {
        id: 'quiz_cloud_03',
        module_id: 'mod_cloud_03',
        course_id: 'crs_07',
        title: 'SQL & NoSQL Databases Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_cloud_3_1',
            type: 'MCQ',
            question: 'Which command inspects the actual execution steps and index usage of a PostgreSQL query?',
            options: ['SHOW TABLES', 'EXPLAIN ANALYZE', 'TRUNCATE PLAN', 'VACUUM FULL'],
            correctAnswers: [1],
            explanation: 'EXPLAIN ANALYZE runs the query and prints real node timings, sequential vs index scans, and row estimates.'
          }
        ]
      },
      // Quizzes for crs_08 (Data Analytics)
      {
        id: 'quiz_da_01',
        module_id: 'mod_da_01',
        course_id: 'crs_08',
        title: 'Excel & SQL Analytics Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_da_1_1',
            type: 'MCQ',
            question: 'Which SQL clause defines the partitioning and ordering scope for a window function like ROW_NUMBER()?',
            options: ['GROUP BY', 'OVER (...)', 'HAVING', 'UNION ALL'],
            correctAnswers: [1],
            explanation: 'Window functions compute values across rows defined by the OVER (PARTITION BY ... ORDER BY ...) clause.'
          }
        ]
      },
      {
        id: 'quiz_da_02',
        module_id: 'mod_da_02',
        course_id: 'crs_08',
        title: 'Power BI & DAX Modeling Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_da_2_1',
            type: 'MCQ',
            question: 'What is the recommended analytical schema structure in Power BI for fast DAX calculations?',
            options: ['Single flat unnormalized CSV', 'Star schema with central fact tables and surrounding dimension tables', 'Circular many-to-many joins', 'Deeply nested snowflake JSON'],
            correctAnswers: [1],
            explanation: 'A star schema simplifies filter propagation and makes DAX measures accurate and performant.'
          }
        ]
      },
      {
        id: 'quiz_da_03',
        module_id: 'mod_da_03',
        course_id: 'crs_08',
        title: 'Tableau & Business Insights Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_da_3_1',
            type: 'MCQ',
            question: 'In Tableau, what do Level of Detail (LOD) expressions such as FIXED allow you to do?',
            options: [
              'Export raw CSV logs only',
              'Compute aggregations at a granularity independent of the dimensions in the view',
              'Disable dashboard filters',
              'Encrypt SQL database passwords'
            ],
            correctAnswers: [1],
            explanation: 'FIXED/INCLUDE/EXCLUDE LOD expressions control aggregation granularity regardless of sheet layout.'
          }
        ]
      },
      // Quizzes for crs_09 (Embedded Systems & IoT Development)
      {
        id: 'quiz_iot_01',
        module_id: 'mod_iot_01',
        course_id: 'crs_09',
        title: 'Arduino & ESP32 Embedded Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_iot_1_1',
            type: 'MCQ',
            question: 'Which two-wire synchronous serial protocol uses SDA and SCL lines to connect multiple sensors?',
            options: ['UART', 'I2C', 'PWM', 'Ethernet'],
            correctAnswers: [1],
            explanation: 'I2C uses a shared SDA (data) and SCL (clock) bus with 7-bit/10-bit device addressing.'
          }
        ]
      },
      {
        id: 'quiz_iot_02',
        module_id: 'mod_iot_02',
        course_id: 'crs_09',
        title: 'Raspberry Pi & Sensors Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_iot_2_1',
            type: 'MCQ',
            question: 'Why should mechanical switch or sensor inputs be debounced in embedded firmware?',
            options: [
              'To increase Wi-Fi transmit power',
              'To filter out rapid contact bounce transitions and prevent false multiple triggers',
              'To convert AC voltage to DC',
              'To disable GPIO interrupts'
            ],
            correctAnswers: [1],
            explanation: 'Debouncing ignores transient electrical chatter so one physical press produces one clean state change.'
          }
        ]
      },
      {
        id: 'quiz_iot_03',
        module_id: 'mod_iot_03',
        course_id: 'crs_09',
        title: 'IoT Cloud & MQTT Telemetry Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_iot_3_1',
            type: 'MCQ',
            question: 'Which MQTT QoS level guarantees that a telemetry message is delivered exactly once?',
            options: ['QoS 0', 'QoS 1', 'QoS 2', 'QoS -1'],
            correctAnswers: [2],
            explanation: 'MQTT QoS 2 performs a four-step handshake to guarantee exactly-once delivery.'
          }
        ]
      },
      // Quizzes for crs_10 (Artificial Intelligence & Machine Learning)
      {
        id: 'quiz_aiml_01',
        module_id: 'mod_aiml_01',
        course_id: 'crs_10',
        title: 'NumPy & Pandas Foundations Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_aiml_1_1',
            type: 'MCQ',
            question: 'Why must feature scalers (like StandardScaler) be fit only on the training split?',
            options: [
              'To make Pandas run slower',
              'To prevent validation/test distribution statistics from leaking into training',
              'Because test sets cannot contain numeric values',
              'To double the dataset row count'
            ],
            correctAnswers: [1],
            explanation: 'Fitting scalers on the full dataset causes data leakage and overly optimistic evaluation scores.'
          }
        ]
      },
      {
        id: 'quiz_aiml_02',
        module_id: 'mod_aiml_02',
        course_id: 'crs_10',
        title: 'ML Models & Evaluation Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_aiml_2_1',
            type: 'MCQ',
            question: 'Which metric is most informative when evaluating rare fault detection in a heavily imbalanced dataset?',
            options: ['Raw Accuracy alone', 'Precision-Recall / F1-Score', 'Training Loss epoch 1', 'Alphabetical feature count'],
            correctAnswers: [1],
            explanation: 'Precision, Recall, and F1 reflect minority-class fault detection performance without being masked by majority-class accuracy.'
          }
        ]
      },
      {
        id: 'quiz_aiml_03',
        module_id: 'mod_aiml_03',
        course_id: 'crs_10',
        title: 'Anomaly Detection & ML Deployment Quiz',
        passing_score: 70,
        time_limit_minutes: 15,
        questions: [
          {
            id: 'q_aiml_3_1',
            type: 'MCQ',
            question: 'What is the main advantage of bundling preprocessing and the estimator inside a scikit-learn Pipeline before serving?',
            options: [
              'It removes the need for evaluation metrics',
              'It guarantees identical transformations during training and production inference',
              'It automatically provisions AWS EC2 GPUs',
              'It converts supervised models into SQL views'
            ],
            correctAnswers: [1],
            explanation: 'Pipelines prevent training-serving skew by encapsulating scaling, encoding, and prediction in one artifact.'
          }
        ]
      }
    ];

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
        deadline: '2026-03-15',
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
        deadline: '2026-04-10',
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
        deadline: '2026-05-20',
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
        deadline: '2026-05-30',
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
        deadline: '2026-05-30',
        is_unlocked: true,
      },
      {
        id: 'proj_mkt_01',
        course_id: 'crs_04',
        title: 'Project 01: Full-Funnel Technical SEO Audit & Paid ROAS Growth Blueprint',
        description: 'Deliver a complete growth marketing campaign plan combining Technical SEO fixes, keyword clustering, and Meta/Google Ads ROAS projections.',
        introduction: 'Growth teams balance sustainable organic search authority with measurable paid acquisition economics. You will audit a live SaaS or D2C funnel, resolve crawl & Core Web Vitals bottlenecks, and design a full-funnel paid campaign backed by unit-economics math.',
        objectives: ['Perform technical crawl & Core Web Vitals audit', 'Architect 3-tier Google Search + Meta retargeting funnel', 'Build CAC/LTV/ROAS attribution tracker'],
        tasks: [
          'Task 1: Audit target domain robots.txt, sitemap.xml, canonical tags, Core Web Vitals, and JSON-LD Schema markup.',
          'Task 2: Build a 30-keyword intent-mapped cluster matrix (Informational, Commercial, Transactional).',
          'Task 3: Design Google Search Ad groups + Meta TOFU/MOFU/BOFU retargeting creatives with A/B test hypotheses.',
          'Task 4: Model monthly spend, CTR, CVR, CAC, and 3-month ROAS projections in a clean dashboard.'
        ],
        requirements: ['SEO audit scorecard & Schema JSON-LD', 'Ad creative matrix & audience segmentation', 'Weekly attribution forecasting sheet'],
        deliverables: [
          'Structured growth audit dossier + JSON-LD snippets',
          'Paid media funnel deck and financial ROAS model link'
        ],
        rubric: [
          { criteria: 'Technical SEO Depth & Schema Accuracy', weight: '35%' },
          { criteria: 'Paid Funnel Targeting & Creative Strategy', weight: '35%' },
          { criteria: 'ROAS / CAC Unit Economics Rigor', weight: '30%' }
        ],
        technology: ['Technical SEO', 'GA4', 'Google Ads', 'Meta CAPI', 'CRO'],
        deadline: '2026-05-30',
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
        deadline: '2026-05-30',
        is_unlocked: true,
      },
      {
        id: 'proj_cloud_01',
        course_id: 'crs_07',
        title: 'Project 01: Multi-Tier AWS, Docker & PostgreSQL/Redis Production Stack',
        description: 'Containerize an API + worker stack, automate CI/CD, and deploy with AWS VPC isolation, PostgreSQL indexing, and Redis caching.',
        introduction: 'Design and deploy a production-ready cloud infrastructure combining containerized services, automated CI/CD, and resilient SQL/NoSQL data stores.',
        objectives: ['Build multi-stage Docker & Compose services', 'Configure GitHub Actions CI/CD', 'Benchmark SQL indexes & Redis caching'],
        tasks: ['Write production Dockerfiles', 'Configure CI/CD workflow', 'Document VPC, PostgreSQL & Redis architecture'],
        requirements: ['GitHub repository with Dockerfile & CI workflow', 'Database schema & index tuning notes'],
        deliverables: ['GitHub repository URL', 'Architecture & benchmark summary'],
        rubric: [
          { criteria: 'Cloud & Container Architecture', weight: '40%' },
          { criteria: 'CI/CD Automation', weight: '30%' },
          { criteria: 'SQL & NoSQL Performance', weight: '30%' }
        ],
        technology: ['AWS', 'Docker', 'CI/CD', 'PostgreSQL', 'Redis'],
        deadline: '2026-06-30',
        is_unlocked: true,
      },
      {
        id: 'proj_da_01',
        course_id: 'crs_08',
        title: 'Project 01: Executive Revenue & Cohort Retention BI Suite',
        description: 'Clean raw transactional data in SQL/Power Query and deliver interactive Power BI & Tableau executive dashboards.',
        introduction: 'Build an end-to-end analytics pipeline transforming raw sales and retention logs into executive KPI scorecards.',
        objectives: ['Perform cohort & churn analysis in SQL', 'Build star-schema DAX models in Power BI', 'Publish interactive Tableau insights'],
        tasks: ['Write SQL cohort queries', 'Model star schema in Power BI', 'Create Tableau business insights deck'],
        requirements: ['SQL analysis scripts', 'Power BI / Tableau dashboard screenshots or public link'],
        deliverables: ['SQL scripts & BI workbook link', 'Executive insights PDF summary'],
        rubric: [
          { criteria: 'SQL & Data Cleaning Rigor', weight: '35%' },
          { criteria: 'DAX & BI Modeling', weight: '35%' },
          { criteria: 'Business Storytelling', weight: '30%' }
        ],
        technology: ['Excel', 'SQL', 'Power BI', 'Tableau'],
        deadline: '2026-06-30',
        is_unlocked: true,
      },
      {
        id: 'proj_iot_01',
        course_id: 'crs_09',
        title: 'Project 01: Smart Home Telemetry & Cloud Automation System',
        description: 'Connect ESP32/Raspberry Pi environmental sensors over MQTT to a real-time IoT cloud dashboard with remote relay control.',
        introduction: 'Build a Smart Home automation prototype capturing live sensor telemetry and triggering automated & remote cloud actions.',
        objectives: ['Acquire calibrated sensor readings on ESP32/Pi', 'Stream telemetry over MQTT', 'Implement remote relay automation'],
        tasks: ['Write ESP32/Raspberry Pi firmware', 'Configure MQTT pub/sub topics', 'Document Smart Home wiring & cloud dashboard'],
        requirements: ['Firmware source repository', 'Circuit diagram & live demo screenshots/video'],
        deliverables: ['GitHub firmware repo URL', 'Hardware & MQTT architecture report'],
        rubric: [
          { criteria: 'Embedded Firmware & Sensor Accuracy', weight: '40%' },
          { criteria: 'MQTT & IoT Cloud Telemetry', weight: '35%' },
          { criteria: 'Documentation & Fail-Safe Design', weight: '25%' }
        ],
        technology: ['Arduino', 'ESP32', 'Raspberry Pi', 'MQTT', 'IoT Cloud'],
        deadline: '2026-06-30',
        is_unlocked: true,
      },
      {
        id: 'proj_aiml_01',
        course_id: 'crs_10',
        title: 'Project 01: Predictive Sensor Fault Detection ML Pipeline',
        description: 'Engineer time-series features in Pandas, train anomaly/classification models, and serve real-time fault predictions via FastAPI.',
        introduction: 'Build an end-to-end AI/ML predictive maintenance pipeline capable of detecting sensor anomalies before hardware failure.',
        objectives: ['Clean & engineer time-series sensor features', 'Compare ensemble ML & anomaly models', 'Serve predictions via FastAPI'],
        tasks: ['Run EDA & feature engineering notebook', 'Evaluate F1/ROC-AUC across models', 'Expose /predict endpoint in FastAPI'],
        requirements: ['Reproducible Jupyter notebook + Python package', 'Model evaluation metrics report'],
        deliverables: ['GitHub ML repository URL', 'Model validation & API test summary'],
        rubric: [
          { criteria: 'Feature Engineering & Leakage Hygiene', weight: '35%' },
          { criteria: 'Model Performance & Validation', weight: '35%' },
          { criteria: 'Inference API Readiness', weight: '30%' }
        ],
        technology: ['Python', 'NumPy', 'Pandas', 'Scikit-Learn', 'FastAPI'],
        deadline: '2026-06-30',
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
        deadline: '2026-02-18',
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
        deadline: '2026-03-05',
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
        deadline: '2026-03-25',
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
        deadline: '2026-10-05',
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
        deadline: '2026-05-15',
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
        deadline: '2026-05-15',
        max_score: 100,
      },
      {
        id: 'asg_mkt_01',
        course_id: 'crs_04',
        module_id: 'mod_mkt_01',
        title: 'Assignment 01: Technical SEO & Schema Markup Audit Dossier',
        description: 'Audit a target SaaS landing funnel for canonicalization, Core Web Vitals, and semantic keyword gaps.',
        introduction: 'Before scaling paid ad spend, growth engineers eliminate organic crawl waste and structured-data blind spots across key conversion pages.',
        tasks: [
          'Task 1: Inspect canonical URLs, meta robots directives, H1-H3 hierarchy, and broken internal links.',
          'Task 2: Author valid Organization and FAQPage JSON-LD schema snippets for the target site.',
          'Task 3: Compile a prioritized 10-point technical remediation roadmap with expected traffic impact.'
        ],
        requirements: ['Structured SEO audit scorecard', 'Validated JSON-LD Schema snippets', 'Core Web Vitals analysis'],
        deliverables: ['Audit PDF / Notion link', 'Validated JSON-LD markup snippet'],
        rubric: [
          { criteria: 'Diagnostic Depth & Accuracy', weight: '40%' },
          { criteria: 'Schema JSON-LD Validity', weight: '35%' },
          { criteria: 'Actionable Prioritization', weight: '25%' }
        ],
        deadline: '2026-05-15',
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
        deadline: '2026-05-15',
        max_score: 100,
      },
      {
        id: 'asg_cloud_01',
        course_id: 'crs_07',
        module_id: 'mod_cloud_02',
        title: 'Assignment 01: Multi-Stage Docker Compose & Postgres/Redis Stack',
        description: 'Containerize an API service with PostgreSQL and Redis healthchecks and automated CI build validation.',
        introduction: 'Practice production container hygiene, non-root execution, and deterministic database migrations.',
        tasks: ['Write multi-stage Dockerfile', 'Configure docker-compose healthchecks', 'Verify CI build workflow'],
        requirements: ['Dockerfile & docker-compose.yml', 'CI workflow YAML'],
        deliverables: ['GitHub repository link'],
        rubric: [{ criteria: 'Container & Security Hygiene', weight: '50%' }, { criteria: 'CI/CD Reliability', weight: '50%' }],
        deadline: '2026-06-15',
        max_score: 100,
      },
      {
        id: 'asg_da_01',
        course_id: 'crs_08',
        module_id: 'mod_da_02',
        title: 'Assignment 01: SQL Cohort Query & Power BI KPI Scorecard',
        description: 'Compute monthly cohort retention in SQL and build an interactive Power BI KPI dashboard.',
        introduction: 'Connect SQL retention metrics directly into a clean star-schema BI scorecard.',
        tasks: ['Write cohort retention SQL query', 'Build DAX YoY growth measures', 'Publish dashboard PDF/screenshots'],
        requirements: ['SQL file', 'Power BI visuals summary'],
        deliverables: ['SQL script & dashboard export'],
        rubric: [{ criteria: 'SQL Accuracy', weight: '50%' }, { criteria: 'DAX & Visual Clarity', weight: '50%' }],
        deadline: '2026-06-15',
        max_score: 100,
      },
      {
        id: 'asg_iot_01',
        course_id: 'crs_09',
        module_id: 'mod_iot_02',
        title: 'Assignment 01: ESP32 Sensor Telemetry & MQTT Alerting',
        description: 'Read environmental sensor data, filter noise, and publish JSON alerts over MQTT.',
        introduction: 'Implement reliable embedded telemetry with non-blocking timers and reconnect logic.',
        tasks: ['Implement moving-average filter', 'Publish MQTT JSON payload', 'Verify reconnect handling'],
        requirements: ['Arduino/ESP32 sketch or Python script', 'Serial/MQTT output log'],
        deliverables: ['GitHub firmware link'],
        rubric: [{ criteria: 'Firmware Stability', weight: '50%' }, { criteria: 'Telemetry Structure', weight: '50%' }],
        deadline: '2026-06-15',
        max_score: 100,
      },
      {
        id: 'asg_aiml_01',
        course_id: 'crs_10',
        module_id: 'mod_aiml_02',
        title: 'Assignment 01: Imbalanced Sensor Fault Classification Pipeline',
        description: 'Build a leak-free scikit-learn Pipeline comparing Logistic Regression, Random Forest, and XGBoost.',
        introduction: 'Apply stratified cross-validation and precision-recall optimization to industrial sensor logs.',
        tasks: ['Perform EDA & missing value handling', 'Fit scikit-learn Pipeline with StratifiedKFold', 'Report F1 & ROC-AUC'],
        requirements: ['Python script or notebook', 'Evaluation summary'],
        deliverables: ['GitHub notebook/script link'],
        rubric: [{ criteria: 'Pipeline & Leakage Prevention', weight: '50%' }, { criteria: 'Metric Evaluation', weight: '50%' }],
        deadline: '2026-06-15',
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
        id: 'asm_mkt_01',
        course_id: 'crs_04',
        title: 'Performance Marketing & Analytics Attribution Assessment',
        description: 'CAC/LTV modeling, conversion funnel diagnostics, and technical SEO schema validation.',
        introduction: 'Tests your analytical mastery across Organic Search (Technical SEO) and Paid Acquisition metrics (ROAS, CAC, Funnel Attribution).',
        included_topics: [
          'Technical SEO: Crawlability, Canonicalization, Core Web Vitals & Schema JSON-LD',
          'Google Ads Auction Mechanics, Quality Score & Keyword Match Types',
          'Meta Ads Funnel Architecture, Pixel / CAPI Attribution & Lookalike Audiences',
          'Unit Economics: CAC, LTV, Payback Period & Blended ROAS'
        ],
        tasks: [
          'Diagnose a high-bounce SaaS landing funnel and recommend CRO + speed fixes.',
          'Compute blended CAC and contribution margin given campaign spend data.',
          'Structure retargeting exclusions to prevent wasted paid impressions.'
        ],
        format_breakdown: [
          { section: 'Part A: Technical SEO & CRO Diagnostics', marks: 35, details: 'Crawl & conversion analysis' },
          { section: 'Part B: Paid Media Architecture', marks: 35, details: 'Meta & Google Ads funnel design' },
          { section: 'Part C: Growth Unit Economics Math', marks: 30, details: 'CAC, LTV & ROAS calculations' }
        ],
        preparation_checklist: [
          'Review SEO Technical Audit and Ads Funnel notes',
          'Practice CAC/LTV ratio and ROAS break-even math'
        ],
        duration_minutes: 75,
        total_marks: 100,
        passing_marks: 70,
        status: 'ACTIVE',
        due_date: '2026-08-25',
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
      },
      {
        id: 'asm_cloud_01',
        course_id: 'crs_07',
        title: 'AWS Architecture, Docker & Database Optimization Exam',
        description: 'Evaluates VPC/IAM design, container security, CI/CD pipelines, and SQL/NoSQL tuning.',
        introduction: 'Comprehensive technical assessment covering cloud networking, containerization, and database performance.',
        included_topics: ['AWS IAM & VPC Subnets', 'Multi-Stage Docker & GitHub Actions', 'PostgreSQL Indexing & Redis Caching'],
        tasks: ['Design secure multi-AZ VPC layout', 'Optimize slow SQL query with indexes', 'Troubleshoot CI/CD container build'],
        format_breakdown: [
          { section: 'Part A: Cloud & Networking', marks: 35, details: 'IAM & VPC scenarios' },
          { section: 'Part B: Containers & CI/CD', marks: 30, details: 'Docker & pipeline design' },
          { section: 'Part C: SQL & NoSQL Tuning', marks: 35, details: 'Indexing & partition keys' }
        ],
        preparation_checklist: ['Review AWS IAM/VPC & Docker modules', 'Practice EXPLAIN ANALYZE diagnostics'],
        duration_minutes: 90,
        total_marks: 100,
        passing_marks: 70,
        status: 'ACTIVE',
        due_date: '2026-08-25',
      },
      {
        id: 'asm_da_01',
        course_id: 'crs_08',
        title: 'SQL Analytics, Power BI DAX & Tableau Assessment',
        description: 'Evaluates window functions, star-schema modeling, DAX, and executive KPI storytelling.',
        introduction: 'Validates practical business intelligence and SQL analytical querying skills.',
        included_topics: ['Excel Dynamic Arrays', 'SQL Window Functions & CTEs', 'Power BI Star Schema & DAX', 'Tableau LOD Expressions'],
        tasks: ['Write SQL rolling-average query', 'Fix broken DAX filter context', 'Choose right chart for KPI decision'],
        format_breakdown: [
          { section: 'Part A: SQL & Excel Analytics', marks: 40, details: 'Window functions & cohorts' },
          { section: 'Part B: Power BI & DAX', marks: 35, details: 'Star schema & measures' },
          { section: 'Part C: Tableau & Insights', marks: 25, details: 'LOD & visual design' }
        ],
        preparation_checklist: ['Review SQL CTE/window exercises', 'Practice DAX CALCULATE filter context'],
        duration_minutes: 90,
        total_marks: 100,
        passing_marks: 70,
        status: 'ACTIVE',
        due_date: '2026-08-25',
      },
      {
        id: 'asm_iot_01',
        course_id: 'crs_09',
        title: 'Embedded Protocols, Sensors & IoT Cloud Assessment',
        description: 'Evaluates ESP32/Arduino hardware interfacing, I2C/SPI/UART, Raspberry Pi edge logic, and MQTT.',
        introduction: 'Tests end-to-end embedded firmware and IoT cloud telemetry design.',
        included_topics: ['Arduino/ESP32 GPIO & ADC', 'UART, I2C & SPI Buses', 'Raspberry Pi Edge Processing', 'MQTT QoS & Security'],
        tasks: ['Diagnose I2C bus pull-up issue', 'Write non-blocking sensor loop', 'Design MQTT topic schema'],
        format_breakdown: [
          { section: 'Part A: Microcontrollers & Buses', marks: 40, details: 'ESP32 & I2C/SPI/UART' },
          { section: 'Part B: Edge & Sensors', marks: 30, details: 'Debouncing & filtering' },
          { section: 'Part C: IoT Cloud & MQTT', marks: 30, details: 'Broker QoS & telemetry' }
        ],
        preparation_checklist: ['Review ESP32 & Raspberry Pi labs', 'Verify MQTT QoS 0/1/2 differences'],
        duration_minutes: 90,
        total_marks: 100,
        passing_marks: 70,
        status: 'ACTIVE',
        due_date: '2026-08-25',
      },
      {
        id: 'asm_aiml_01',
        course_id: 'crs_10',
        title: 'AI/ML Pipelines, Evaluation & Fault Detection Assessment',
        description: 'Evaluates NumPy/Pandas wrangling, ML algorithms, cross-validation, and model serving.',
        introduction: 'Validates mathematical intuition and production ML engineering practices.',
        included_topics: ['NumPy & Pandas Vectorization', 'Leak-Free Pipelines', 'Tree Ensembles & Regularization', 'Precision/Recall & Serving'],
        tasks: ['Identify data leakage in preprocessing', 'Select metric for imbalanced faults', 'Diagnose overfitting vs underfitting'],
        format_breakdown: [
          { section: 'Part A: Data & Feature Hygiene', marks: 30, details: 'NumPy, Pandas & splits' },
          { section: 'Part B: ML Algorithms & Tuning', marks: 40, details: 'Ensembles & validation' },
          { section: 'Part C: Deployment & Anomaly Detection', marks: 30, details: 'Fault detection & FastAPI' }
        ],
        preparation_checklist: ['Review scikit-learn Pipeline assignment', 'Practice confusion matrix & ROC-AUC'],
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
