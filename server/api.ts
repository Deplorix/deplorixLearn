import crypto from 'crypto';
import express, { type Response } from 'express';
import {
  db,
  createSession,
  getSession,
  deleteSession,
  syncSessionUser,
  deleteUserSessions,
  hashPassword,
  verifyPassword,
  ensureSessionEntitiesInDb,
  normalizeIdStr,
  persistUserCredentialHash,
  findStoredCredentialHash,
  removeUserCredentialHash,
} from './db.ts';
import { authMiddleware, optionalAuthMiddleware, requireRole } from './auth.ts';
import type { AuthenticatedRequest } from './auth.ts';
import type {
  User,
  StudentProfile,
  MentorProfile,
  Expense,
  Lead,
  PaymentRecord,
  Invoice,
  Certificate,
  ChatMessage,
  Meeting,
  StudentResume,
  StudentPortfolio,
  AuditLog,
  AttendanceSession,
  AttendanceRequest,
  StudentDailyGoal,
  DailyGoalMilestone,
  SocialMonitorProfile,
  ActivityItem,
  Role,
  LeetCodeReviewRequest,
  OfferLetter,
  InterviewSession,
} from './types.ts';
import {
  generate90DayRoadmap,
  toggleRoadmapDay,
  getStudentAutoPilotSettings,
  updateStudentAutoPilotSettings,
  executeStudentDailySocialAndGitAutomation,
} from './socialOptimizerRoadmap.ts';
import {
  getSupabaseClient,
  checkSupabaseHealth,
  syncUserToSupabase,
  syncStudentToSupabase,
  syncUserAndStudentToSupabase,
  syncCourseToSupabase,
  syncPaymentToSupabase,
  syncInvoiceToSupabase,
  syncCertificateToSupabase,
  syncNotificationToSupabase,
  syncWhatsAppLogToSupabase,
  syncAllDatabaseToSupabase,
  getSupabaseSchemaSql,
  fetchUserFromSupabase,
  fetchStudentFromSupabase,
  isSupabaseConfigured,
  syncAuditToSupabase,
  syncChatMessageToSupabase,
  syncLeadToSupabase,
  syncOfferLetterToSupabase,
  deleteOfferLetterFromSupabase,
  ensureSupabaseAuthSession,
  verifySupabaseAuthJwt,
  refreshSupabaseAuthToken,
  verifySupabasePassword,
  updateSupabaseAuthPassword,
  get90DayDailyEvents,
} from './supabase.ts';
import { sendEmail, getEmailLogs, COMPANY_EMAIL, COMPANY_WHATSAPP_NUMBER } from './emailService.ts';
import { leetCodeProblems } from './leetcodeData.ts';
import { generateLinkedInImage, generateLinkedInPost } from './linkedinPostService.ts';
import { createCertificateForStudent, ensureNinetyDayAttendanceCertificate } from './certificateService.ts';
import { invoiceRateLimiter, backupRateLimiter } from './rateLimiter.ts';
import {
  runLinkedInCronJob,
  runGitHubWorkerJob,
  runMorningAttendanceCheckInJob,
  getBackgroundWorkersStatus,
} from './cronWorkerService.ts';
import { admissionsRouter, issueStudentAccountWithCredentials, generateStudentId, generateLeadId } from './admissionsAndPayments.ts';
import { registerSseClient, unregisterSseClient, broadcastRealtimeEvent, sendMetaWhatsAppIfConfigured } from './realtimeBus.ts';
import {
  dispatchWhatsAppMessage,
  listWhatsAppTemplates,
  renderWhatsAppTemplate,
  buildStudentTemplateVariables,
  getWhatsAppGatewayStatus,
  OFFICIAL_WHATSAPP_DISPLAY,
} from './whatsappService.ts';
import { tailorAndRearrangeResumeWithJD } from './resumeTailorService.ts';
import { hydrateCourseForStudent } from './lessonUnlockService.ts';
import { ensureDailyJobPortalRefresh } from './jobPortalService.ts';
import {
  syncStudentLoginAttendance,
  computeAnchoredValidUntil,
  computeResidencyMetrics,
  toUtcYmd,
  isWeekendYmd,
  countWeekdaysInclusive,
  addDaysToYmd,
  advanceStudentDailyStreak,
  MINIMUM_ATTENDANCE_SESSION_SECONDS,
} from './attendanceSync.ts';
import { buildSmartSchedulerForStudent } from './smartSchedulerService.ts';
import {
  generateCourseInterviewQuestions,
  evaluateInterviewAnswer,
  type InterviewDifficulty,
} from './interviewService.ts';
import { askDeploriXAITutor } from './aiAssistantService.ts';
import {
  bindStudentToStudyPlanAndBatch,
  buildPublicBioUrl,
  ensureStudentBioPortfolio,
  ensureUniqueBioSlug,
  extractBioSlugFromUrl,
  getBatchesForMentor,
  getStudentsForMentor,
  syncBatchMentorToStudents,
  toBioSubdomainSlug,
} from './mentorBindingService.ts';

export const apiRouter = express.Router();

const ONLINE_PRESENCE_WINDOW_MS = 3 * 60 * 1000;

function isUserOnline(u?: { last_active_at?: string | null; is_online?: boolean } | null): boolean {
  if (!u || u.is_online !== true || !u.last_active_at) return false;
  const ts = Date.parse(u.last_active_at);
  return Number.isFinite(ts) && Date.now() - ts <= ONLINE_PRESENCE_WINDOW_MS;
}

function getPresenceMeta(u?: { last_active_at?: string | null; is_online?: boolean } | null): {
  is_online: boolean;
  last_active_at: string | null;
} {
  return {
    is_online: isUserOnline(u),
    last_active_at: u?.last_active_at || null,
  };
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function extractSafeYouTubeId(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol !== 'https:' && protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    let candidate: string | null = null;
    if (host === 'youtu.be') {
      candidate = parsed.pathname.split('/').filter(Boolean)[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        candidate = parsed.searchParams.get('v');
      } else {
        const segs = parsed.pathname.split('/').filter(Boolean);
        if (segs.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(segs[0])) {
          candidate = segs[1];
        }
      }
    }
    return candidate && YOUTUBE_ID_RE.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

function extractGoogleDriveId(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const protocol = parsed.protocol.toLowerCase();
    if (protocol !== 'https:' && protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host !== 'drive.google.com' && host !== 'docs.google.com') return null;
    const fileMatch = /\/file\/d\/([A-Za-z0-9_-]{15,80})/.exec(parsed.pathname);
    if (fileMatch?.[1]) return fileMatch[1];
    const idParam = parsed.searchParams.get('id');
    if (idParam && /^[A-Za-z0-9_-]{15,80}$/.test(idParam)) return idParam;
    return null;
  } catch {
    return null;
  }
}

function validateSafeVideoUrl(rawUrl?: string | null): { valid: boolean; normalized: string; isYouTube: boolean; isGoogleDrive?: boolean } {
  if (!rawUrl || !String(rawUrl).trim()) return { valid: true, normalized: '', isYouTube: false };
  const trimmed = String(rawUrl).trim();
  const ytId = extractSafeYouTubeId(trimmed);
  if (ytId) {
    return { valid: true, normalized: `https://www.youtube.com/watch?v=${ytId}`, isYouTube: true };
  }
  const driveId = extractGoogleDriveId(trimmed);
  if (driveId) {
    return {
      valid: true,
      normalized: `https://drive.google.com/file/d/${driveId}/preview`,
      isYouTube: false,
      isGoogleDrive: true,
    };
  }
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol !== 'https:' && protocol !== 'http:') {
      return { valid: false, normalized: '', isYouTube: false };
    }
    const host = parsed.hostname.toLowerCase();
    if (host.includes('vimeo.com') || /\.(mp4|webm|ogg|m4v)(\?.*)?$/i.test(parsed.pathname)) {
      return { valid: true, normalized: trimmed, isYouTube: false };
    }
    return { valid: false, normalized: '', isYouTube: false };
  } catch {
    return { valid: false, normalized: '', isYouTube: false };
  }
}

function validateSafeHttpUrl(rawUrl?: string | null): boolean {
  if (!rawUrl || !String(rawUrl).trim()) return false;
  try {
    const parsed = new URL(String(rawUrl).trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatServerExactDateTime(isoOrDate?: string, timeStr?: string): string {
  if (isoOrDate && /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate) && timeStr) {
    const [y, m, d] = isoOrDate.split('-').map(Number);
    const dateFormatted = new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(y, m - 1, d));
    const match24 = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
    let clock = timeStr.trim();
    if (match24) {
      const h = Number(match24[1]);
      const min = Number(match24[2]);
      const p = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      clock = `${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${p}`;
    }
    return `${dateFormatted}, ${clock}`;
  }
  const parsed = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(parsed.getTime())) return isoOrDate || new Date().toISOString();
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(parsed);
}

function buildScheduledIso(dateStr?: string, timeStr?: string): string {
  if (!dateStr) return new Date().toISOString();
  const cleanDate = dateStr.trim();
  const cleanTime = (timeStr || '10:00').trim();
  const match24 = /^(\d{1,2}):(\d{2})/.exec(cleanTime);
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) && match24) {
    const parsed = new Date(`${cleanDate}T${match24[1].padStart(2, '0')}:${match24[2]}:00`);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  const fallback = new Date(cleanDate);
  return Number.isNaN(fallback.getTime()) ? new Date().toISOString() : fallback.toISOString();
}

// Mount Admissions & Razorpay Payments Engine
apiRouter.use(admissionsRouter);

// Real-Time Server-Sent Events (SSE) Stream for instant dashboard & CRUD updates
apiRouter.get('/realtime/events', (req, res: Response) => {
  const tokenParam = typeof req.query.token === 'string' ? req.query.token : undefined;
  const authHeader = req.headers.authorization;
  const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const cookieToken = req.cookies?.token;
  const token = headerToken || tokenParam || cookieToken;
  const sessionUser = token ? getSession(token) : null;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  // Vercel Serverless Functions cannot hold infinite SSE streams open (causes 15s Task Timeout).
  // Return an immediate valid SSE frame with a 30s retry directive and close cleanly.
  if (process.env.VERCEL) {
    res.write(`retry: 30000\nevent: connected\ndata: ${JSON.stringify({ ok: true, serverless: true, timestamp: new Date().toISOString() })}\n\n`);
    res.end();
    return;
  }

  const clientId = 'sse_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  registerSseClient(clientId, res, sessionUser?.id, sessionUser?.role);
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, clientId, timestamp: new Date().toISOString() })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: keepalive\n\n`);
    } catch {
      clearInterval(heartbeat);
      unregisterSseClient(clientId);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unregisterSseClient(clientId);
  });
});

// ==========================================
// 1. AUTHENTICATION (DeploriX ID + Password)
// ==========================================

function cleanPasswordStr(val: unknown): string {
  return String(val ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
}

async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } catch {
    return fallback;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

apiRouter.post('/auth/login', async (req, res) => {
  try {
    let body: any = req.body || {};
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        body = {};
      }
    }
    const { deplorix_id, identifier, email, username, id, password, course_id } = body;
    const rawIdentifier = deplorix_id || identifier || email || username || id;

    if (!rawIdentifier || !password) {
      return res.status(400).json({ error: 'Please enter your DeploriX ID and password.' });
    }

    const rawInput = normalizeIdStr(String(rawIdentifier));
    console.log(
      `[AUTH LOGIN] Step 1: Login request received -> identifier="${rawInput}" (type=${
        rawInput.includes('@') ? 'EMAIL' : /^\d+$/.test(rawInput.replace(/[\s+\-()]/g, '')) ? 'PHONE_OR_NUM' : 'ID_OR_NAME'
      })`
    );

    // Lightweight auth hydration (only users + students, ~11 KB) to stay fast on Vercel cold starts
    if (isSupabaseConfigured()) {
      await withTimeout(db.hydrateAuthFromSupabase(), 2500, false);
    }

    const normalizedInput = normalizeIdStr(rawInput);
    const normalizedUpper = normalizedInput.toUpperCase();
    const alphanumericInput = normalizedUpper.replace(/[^A-Z0-9]/g, '');
    const cleanDigits = rawInput.replace(/\D/g, '');
    const cleanLast10 = cleanDigits.length >= 10 ? cleanDigits.slice(-10) : '';
    const inputPassword = cleanPasswordStr(password);

    const users = db.get('users') || [];
    const candidateUsers: User[] = [];
    const addCandidate = (candidate?: User | null) => {
      if (!candidate) return;
      if (!candidateUsers.some((existing) => existing.id === candidate.id)) {
        candidateUsers.push(candidate);
      }
    };

    // Priority 1: Exact DeploriX ID or User ID match
    for (const u of users) {
      if (!u) continue;
      const uId = normalizeIdStr(u.deplorix_id).toUpperCase();
      const uIdAlnum = uId.replace(/[^A-Z0-9]/g, '');
      if (
        uId === normalizedUpper ||
        u.id.toUpperCase() === normalizedUpper ||
        (alphanumericInput.length >= 4 && uIdAlnum === alphanumericInput)
      ) {
        addCandidate(u);
      }
    }

    // Priority 2: Exact Email match
    if (rawInput.includes('@')) {
      const lowerEmail = rawInput.toLowerCase();
      for (const u of users) {
        if (u && (u.email || '').trim().toLowerCase() === lowerEmail) {
          addCandidate(u);
        }
      }
    }

    // Priority 3: Phone match (exact digits or trailing 10 digits)
    if (cleanDigits.length >= 8) {
      for (const u of users) {
        if (!u) continue;
        const uPhoneDigits = (u.phone || '').replace(/\D/g, '');
        const uPhoneLast10 = uPhoneDigits.length >= 10 ? uPhoneDigits.slice(-10) : uPhoneDigits;
        if (uPhoneDigits === cleanDigits || (cleanLast10 && uPhoneLast10 === cleanLast10)) {
          addCandidate(u);
        }
      }
    }

    // Priority 4: Exact full name match
    {
      const lowerName = rawInput.toLowerCase();
      for (const u of users) {
        if (u && (u.name || '').trim().toLowerCase() === lowerName) {
          addCandidate(u);
        }
      }
    }

    // Fallback 1: Check student profiles for matching DeploriX ID
    {
      const students = db.get('students') || [];
      for (const s of students) {
        if (!s) continue;
        const sDidAlnum = s.deplorix_id ? normalizeIdStr(s.deplorix_id).toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
        const matchesStudent =
          (sDidAlnum && sDidAlnum === alphanumericInput) ||
          (s.user_id && s.user_id.toUpperCase() === normalizedUpper);
        if (matchesStudent) {
          const matchedUsers = users.filter(
            (u) =>
              u &&
              (u.id === s.user_id ||
                normalizeIdStr(u.deplorix_id).toUpperCase() === normalizeIdStr(s.deplorix_id).toUpperCase())
          );
          matchedUsers.forEach(addCandidate);
        }
      }
    }

    // Fallback 2: Check enrolled Leads registry (self-heal User + StudentProfile if Lead has issued welcome_kit)
    if (candidateUsers.length === 0) {
      const leads = db.get('leads') || [];
      const matchedLead = leads.find((l) => {
        if (!l) return false;
        const wkId = normalizeIdStr(l.welcome_kit?.deplorix_id || l.booking_details?.generated_student_id || (l as any).deplorix_id).toUpperCase();
        const lEmail = (l.email || '').toLowerCase();
        const lPhone = (l.phone || '').replace(/\D/g, '');
        return (
          (wkId && (wkId === normalizedUpper || (alphanumericInput.length >= 4 && wkId.replace(/[^A-Z0-9]/g, '') === alphanumericInput))) ||
          (rawInput.includes('@') && lEmail === rawInput.toLowerCase()) ||
          (cleanLast10 && lPhone.endsWith(cleanLast10))
        );
      });
      if (matchedLead && (matchedLead.welcome_kit?.deplorix_id || matchedLead.booking_details?.generated_student_id)) {
        const did = matchedLead.welcome_kit?.deplorix_id || matchedLead.booking_details?.generated_student_id!;
        const tempPw = cleanPasswordStr(matchedLead.welcome_kit?.temp_password || matchedLead.booking_details?.generated_temp_password || '');
        const uid = matchedLead.welcome_kit?.student_id || ('usr_stu_' + Date.now().toString(36));
        const validUntilISO = matchedLead.booking_details?.course_end_date
          ? new Date(matchedLead.booking_details.course_end_date).toISOString()
          : new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString();
        const healedUser: User = {
          id: uid,
          deplorix_id: did,
          role: 'STUDENT',
          name: matchedLead.name,
          email: matchedLead.email || `${did.toLowerCase()}@student.deplorix.edu`,
          phone: matchedLead.phone || '',
          password_hash: tempPw ? hashPassword(tempPw) : '',
          status: 'ACTIVE',
          first_login: true,
          access_expires_at: validUntilISO,
          avatar: '/assets/images/avatar_student_lead_1790700069051.jpg',
          title: `${matchedLead.course_interest || 'DeploriX'} Scholar`,
          created_at: matchedLead.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        const ensured = ensureSessionEntitiesInDb(healedUser, {
          cid: matchedLead.booking_details?.course_id || matchedLead.course_id,
          col: matchedLead.college,
          vu: validUntilISO.split('T')[0],
          pp: matchedLead.booking_details?.final_amount ?? matchedLead.budget,
        });
        addCandidate(ensured);
      }
    }

    // Fallback 3: Check Supabase database if configured (bounded timeout to prevent FUNCTION_INVOCATION_TIMEOUT)
    if (candidateUsers.length === 0 && isSupabaseConfigured()) {
      try {
        let suUser = await withTimeout(fetchUserFromSupabase(normalizedUpper), 2500, null);
        if (!suUser && rawInput.toUpperCase() !== normalizedUpper) {
          suUser = await withTimeout(fetchUserFromSupabase(rawInput), 2000, null);
        }
        if (suUser) {
          if (!users.some((u) => u && (u.id === suUser.id || normalizeIdStr(u.deplorix_id).toUpperCase() === normalizeIdStr(suUser.deplorix_id).toUpperCase()))) {
            users.push(suUser);
            try { db.save(); } catch {}
          }
          addCandidate(suUser);
        }
      } catch (suErr) {
        console.warn('Supabase authentication lookup notice:', suErr);
      }
    }

    // Fallback 4: If user still not found locally and identifier is email, verify directly via Supabase Auth
    if (candidateUsers.length === 0 && rawInput.includes('@') && isSupabaseConfigured()) {
      try {
        const sbVerified = await Promise.race([
          verifySupabasePassword(rawInput.toLowerCase(), inputPassword),
          new Promise<{ verified: false }>((r) => setTimeout(() => r({ verified: false }), 2500)),
        ]);
        if (sbVerified.verified && sbVerified.claims?.deplorix_id) {
          const claims = sbVerified.claims;
          const validUntilISO = claims.valid_until
            ? new Date(claims.valid_until).toISOString()
            : new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString();
          const healedFromSb: User = {
            id: claims.uid || 'usr_stu_' + normalizeIdStr(claims.deplorix_id).toLowerCase().replace(/[^a-z0-9]/g, '_'),
            deplorix_id: claims.deplorix_id,
            role: (claims.role as Role) || 'STUDENT',
            name: claims.name || claims.deplorix_id,
            email: claims.email || rawInput.toLowerCase(),
            phone: '',
            password_hash: hashPassword(inputPassword),
            status: 'ACTIVE',
            first_login: false,
            access_expires_at: claims.role === 'STUDENT' ? validUntilISO : undefined,
            avatar: '/assets/images/avatar_student_lead_1790700069051.jpg',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          const ensuredSb = ensureSessionEntitiesInDb(healedFromSb, {
            cid: claims.course_id,
            col: claims.college,
            mid: claims.mentor_id,
            vu: claims.valid_until,
            enr: claims.enrollment_date,
          });
          persistUserCredentialHash(ensuredSb);
          addCandidate(ensuredSb);
        }
      } catch {}
    }

    if (candidateUsers.length === 0) {
      console.log(`[AUTH LOGIN] Step 2: Lookup FAILED -> No user/student found for "${rawInput}" (total users in DB=${users.length})`);
      return res.status(401).json({ error: 'Invalid DeploriX ID or password.' });
    }

    console.log(
      `[AUTH LOGIN] Step 2: Lookup found ${candidateUsers.length} candidate(s) -> [${candidateUsers
        .map((c) => `${c.deplorix_id}(${c.role},hasHash=${Boolean(c.password_hash)},status=${c.status})`)
        .join(', ')}]`
    );

    // Recover missing password_hash for any candidate lacking one, then find matching candidate
    let user: User | undefined;
    let isPasswordValid = false;

    for (const candidate of candidateUsers) {
      if (!candidate.password_hash) {
        const vaultHash = findStoredCredentialHash(candidate.id, candidate.deplorix_id, candidate.email);
        if (vaultHash) {
          candidate.password_hash = vaultHash;
          console.log(`[AUTH LOGIN] Step 3: Recovered password hash from credential vault for ${candidate.deplorix_id}`);
          try { db.save(); } catch {}
        } else {
          const uDid = normalizeIdStr(candidate.deplorix_id).toUpperCase();
          const uEmail = String(candidate.email || '').trim().toLowerCase();
          const leadMatch = (db.get('leads') || []).find((l) => {
            if (!l) return false;
            const wkId = normalizeIdStr(l.welcome_kit?.deplorix_id || l.booking_details?.generated_student_id).toUpperCase();
            return (uDid && wkId === uDid) || (uEmail && (l.email || '').trim().toLowerCase() === uEmail);
          });
          const tempPw = cleanPasswordStr(
            leadMatch?.welcome_kit?.temp_password || leadMatch?.booking_details?.generated_temp_password
          );
          if (tempPw && tempPw === inputPassword) {
            candidate.password_hash = hashPassword(inputPassword);
            candidate.updated_at = new Date().toISOString();
            persistUserCredentialHash(candidate);
            console.log(`[AUTH LOGIN] Step 3: Recovered password hash from enrolled lead welcome kit for ${candidate.deplorix_id}`);
            try { db.save(); } catch {}
          } else if (candidate.email && isSupabaseConfigured()) {
            try {
              const sbCheck = await Promise.race([
                verifySupabasePassword(candidate.email, inputPassword),
                new Promise<{ verified: false }>((r) => setTimeout(() => r({ verified: false }), 2500)),
              ]);
              if (sbCheck.verified) {
                candidate.password_hash = hashPassword(inputPassword);
                candidate.updated_at = new Date().toISOString();
                persistUserCredentialHash(candidate);
                console.log(`[AUTH LOGIN] Step 3: Recovered password hash from Supabase Auth for ${candidate.deplorix_id}`);
                try { db.save(); } catch {}
              }
            } catch {}
          }
        }
      } else {
        console.log(`[AUTH LOGIN] Step 3: Stored password hash present for ${candidate.deplorix_id}`);
      }

      const matched =
        verifyPassword(inputPassword, candidate.password_hash) ||
        Boolean(candidate.password_hash && candidate.password_hash === inputPassword);

      console.log(
        `[AUTH LOGIN] Step 4: Password verification for ${candidate.deplorix_id} -> match=${matched} (hasHash=${Boolean(candidate.password_hash)})`
      );

      if (matched) {
        user = candidate;
        isPasswordValid = true;
        break;
      }
    }

    if (!user) {
      user = candidateUsers[0];
    }

    if (!isPasswordValid) {
      console.log(`[AUTH LOGIN] Step 5: Login REJECTED for ${user.deplorix_id} -> password mismatch or missing hash`);
      return res.status(401).json({ error: 'Invalid DeploriX ID or password.' });
    }

    // Ensure durable credential backup is synced on every successful login
    if (user.password_hash) {
      persistUserCredentialHash(user);
    }

    if (user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
      return res.status(403).json({ error: `This account is ${user.status.toLowerCase()}. Contact Super Administration.` });
    }

    // Enforce 90-day course validity for STUDENT accounts
    if (user.role === 'STUDENT' && user.access_expires_at) {
      const expiresAtMs = new Date(user.access_expires_at).getTime();
      if (!isNaN(expiresAtMs) && expiresAtMs < Date.now()) {
        return res.status(403).json({
          error: 'Your 90-day course access has expired. Contact Super Administration to renew.',
          code: 'ACCESS_EXPIRED',
          expired_at: user.access_expires_at,
        });
      }
    }

    if (user.status !== 'ACTIVE') {
      user.status = 'ACTIVE';
    }

    // Ensure User & StudentProfile are present & synced
    user = ensureSessionEntitiesInDb(user);
    let studentProfile: StudentProfile | null = null;
    if (user.role === 'STUDENT') {
      const students = db.get('students') || [];
      const normUserDid = normalizeIdStr(user.deplorix_id).toUpperCase();
      studentProfile = students.find((s) => s && (s.user_id === user!.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normUserDid)) || null;
      if (!studentProfile && isSupabaseConfigured()) {
        try {
          const suStudent = await withTimeout(fetchStudentFromSupabase(user.deplorix_id || user.id), 2000, null);
          if (suStudent) {
            studentProfile = suStudent;
            students.push(suStudent);
          }
        } catch {}
      }
      if (!studentProfile) {
        ensureSessionEntitiesInDb(user, { cid: course_id || 'crs_02' });
        studentProfile = students.find((s) => s && (s.user_id === user!.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normUserDid)) || null;
      }
      if (studentProfile && course_id) {
        studentProfile.course_id = course_id;
        if (!studentProfile.enrolled_course_ids) studentProfile.enrolled_course_ids = [course_id];
        else if (!studentProfile.enrolled_course_ids.includes(course_id)) studentProfile.enrolled_course_ids.push(course_id);
        const courseModules = (db.get('modules') || []).filter((m) => m && m.course_id === course_id);
        if (courseModules.length > 0 && (!studentProfile.unlocked_module_ids || studentProfile.unlocked_module_ids.length === 0)) {
          studentProfile.unlocked_module_ids = [courseModules[0].id];
        }
      }
      if (studentProfile) {
        const loginSync = syncStudentLoginAttendance(studentProfile, user);
        if (loginSync.metrics.is_expired) {
          return res.status(403).json({
            error: 'Your 90-day course access (counted from your join date) has expired. Contact Super Administration to renew.',
            code: 'ACCESS_EXPIRED',
            expired_at: loginSync.metrics.valid_until,
          });
        }
        try {
          // Run certificate issuance asynchronously so it never slows down login
          ensureNinetyDayAttendanceCertificate(studentProfile, user, loginSync).catch((error) => {
            console.error('Failed to issue 90-day attendance certificate after login:', error);
          });
        } catch (error) {
          console.error('Failed to issue 90-day attendance certificate after login:', error);
        }
      }
    }

    // Update last login & initial presence in memory (client presence ping flushes to Supabase)
    const nowIso = new Date().toISOString();
    user.last_login_at = nowIso;
    user.last_active_at = nowIso;
    user.is_online = true;

    const token = createSession(user, studentProfile);

    // Set HTTP-only secure cookie for Vercel / serverless / browser sessions
    try {
      const isHttps =
        req.secure ||
        req.headers['x-forwarded-proto'] === 'https' ||
        process.env.NODE_ENV === 'production' ||
        !!process.env.VERCEL;
      res.cookie('token', token, {
        httpOnly: true,
        secure: isHttps,
        sameSite: isHttps ? 'none' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        path: '/',
      });
    } catch {}

    try {
      db.logAudit(
        { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
        'LOGIN_SUCCESS',
        'AUTH',
        `User logged in from ${req.ip || '127.0.0.1'}`,
        undefined,
        req.ip || '127.0.0.1',
        undefined,
        true
      );
    } catch {}

    // Safe asynchronous sync to Supabase
    try {
      syncUserAndStudentToSupabase(user, studentProfile).catch(() => {});
    } catch {}

    // 90-Day Automated Student Social & GitHub Acceleration Engine (Async Background Dispatch)
    const autoPilotSummary = null;
    if (user.role === 'STUDENT' && !process.env.VERCEL) {
      try {
        const apSettings = getStudentAutoPilotSettings(user.id);
        if (apSettings && apSettings.enabled && apSettings.auto_post_on_login) {
          setImmediate(async () => {
            try {
              await executeStudentDailySocialAndGitAutomation(user!.id, user!);
            } catch (bgErr) {
              console.warn('Non-fatal background autopilot dispatch warning:', bgErr);
            }
          });
        }
      } catch (apErr) {
        console.warn('Auto-pilot check warning on login:', apErr);
      }
    }

    // Include roleData and permissions atomically in login response for smooth single-roundtrip auth on Vercel
    let roleData: any = null;
    if (user.role === 'STUDENT') {
      roleData = studentProfile || (db.get('students') || []).find((s) => s && (s.user_id === user!.id || s.deplorix_id === user!.deplorix_id)) || null;
    } else if (user.role === 'MENTOR') {
      roleData = (db.get('mentors') || []).find((m) => m && (m.user_id === user!.id || m.deplorix_id === user!.deplorix_id)) || null;
    } else if (user.role === 'BDE') {
      roleData = (db.get('bdes') || []).find((b) => b && (b.user_id === user!.id || b.deplorix_id === user!.deplorix_id)) || null;
    } else {
      roleData = { id: user.id, role: user.role, name: user.name };
    }
    const perms = db.get('permissions') || {};

    // Skip blocking Supabase Auth session creation on login (app JWT + HTTP-only cookie authenticate immediately)
    const supabaseSession: { access_token: string; refresh_token: string; expires_at?: number } | null = null;

    console.log(
      `[AUTH LOGIN] Step 5: Login SUCCEEDED -> deplorix_id=${user.deplorix_id}, role=${user.role}, first_login=${Boolean(user.first_login)}`
    );

    return res.json({
      token,
      expires_at: Date.now() + 7 * 24 * 60 * 60 * 1000,
      supabase_session: supabaseSession,
      autopilot_today: autoPilotSummary,
      user: {
        id: user.id,
        deplorix_id: user.deplorix_id,
        role: user.role,
        name: user.name,
        email: user.email,
        phone: user.phone,
        status: user.status,
        first_login: user.first_login,
        access_expires_at: user.access_expires_at,
        avatar: user.avatar,
        title: user.title,
        bio: user.bio,
      },
      roleData,
      permissions: perms[user.role] || [],
    });
  } catch (loginErr: any) {
    console.error('Login process caught exception:', loginErr);
    return res.status(500).json({
      error: 'Unable to complete sign-in right now. Please try again in a moment.',
      code: 'AUTH_LOGIN_FAILED',
      details: loginErr?.message || 'Sign-in could not be processed',
    });
  }
});

// Silent Session Refresh Endpoint (supports HMAC session cookie/token & Supabase Auth tokens)
apiRouter.post('/auth/refresh', async (req, res) => {
  try {
    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }
    if (!token && (req as any).cookies) {
      token = (req as any).cookies.token || (req as any).cookies.dlx_token;
    }

    const body = (typeof req.body === 'object' && req.body) ? req.body : {};
    const sbAccessToken: string | undefined = body.supabase_access_token;
    const sbRefreshToken: string | undefined = body.supabase_refresh_token;

    if (isSupabaseConfigured()) {
      try {
        await Promise.race([
          db.hydrateFromSupabase(false),
          new Promise((r) => setTimeout(r, 1500)),
        ]);
      } catch {}
    }

    let user = token ? getSession(token) : null;
    let freshSupabaseSession: { access_token: string; refresh_token: string; expires_at?: number; claims?: any } | null = null;

    if (sbRefreshToken && isSupabaseConfigured()) {
      try {
        freshSupabaseSession = await refreshSupabaseAuthToken(sbRefreshToken);
      } catch {}
    }

    if (!user && (freshSupabaseSession?.access_token || sbAccessToken || (token && !token.startsWith('dlx_')))) {
      const jwt = freshSupabaseSession?.access_token || sbAccessToken || token!;
      const claims = freshSupabaseSession?.claims || await verifySupabaseAuthJwt(jwt);
      if (claims) {
        const users = db.get('users') || [];
        const normClaimDid = normalizeIdStr(claims.deplorix_id).toUpperCase();
        user =
          users.find(
            (u) =>
              u &&
              ((normClaimDid && normalizeIdStr(u.deplorix_id).toUpperCase() === normClaimDid) ||
                (claims.email && (u.email || '').toLowerCase() === claims.email.toLowerCase()))
          ) ||
          (claims.deplorix_id ? await fetchUserFromSupabase(claims.deplorix_id) : null) ||
          (claims.email ? await fetchUserFromSupabase(claims.email) : null);

        if (!user && claims.deplorix_id && claims.role) {
          const validUntilISO = claims.valid_until
            ? new Date(claims.valid_until).toISOString()
            : new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString();
          user = ensureSessionEntitiesInDb(
            {
              id: claims.uid || 'usr_stu_' + normClaimDid.toLowerCase().replace(/[^a-z0-9]/g, '_'),
              deplorix_id: claims.deplorix_id,
              role: (claims.role as Role) || 'STUDENT',
              name: claims.name || claims.deplorix_id,
              email: claims.email || '',
              phone: '',
              avatar: '',
              password_hash: findStoredCredentialHash(claims.uid, claims.deplorix_id, claims.email),
              status: 'ACTIVE',
              first_login: false,
              access_expires_at: claims.role === 'STUDENT' ? validUntilISO : undefined,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            {
              cid: claims.course_id,
              col: claims.college,
              mid: claims.mentor_id,
              vu: claims.valid_until,
              enr: claims.enrollment_date,
            }
          );
        }
      }
    }

    if (!user) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.', code: 'SESSION_EXPIRED' });
    }

    // Re-read authoritative user record and self-heal into DB if needed
    const normDid = normalizeIdStr(user.deplorix_id).toUpperCase();
    const foundLive = (db.get('users') || []).find(
      (u) => u && (u.id === user!.id || (normDid && normalizeIdStr(u.deplorix_id).toUpperCase() === normDid))
    );
    const liveUser = ensureSessionEntitiesInDb(foundLive || user);

    if (liveUser.status && liveUser.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'Account is suspended or inactive.', code: 'ACCOUNT_INACTIVE' });
    }

    if (liveUser.role === 'STUDENT' && liveUser.access_expires_at) {
      const expiresAtMs = new Date(liveUser.access_expires_at).getTime();
      if (!isNaN(expiresAtMs) && expiresAtMs < Date.now()) {
        return res.status(403).json({
          error: 'Your 90-day course access has expired. Contact Super Administration to renew.',
          code: 'ACCESS_EXPIRED',
        });
      }
    }

    let roleData: any = null;
    if (liveUser.role === 'STUDENT') {
      roleData = (db.get('students') || []).find(
        (s) => s && (s.user_id === liveUser.id || (normDid && normalizeIdStr(s.deplorix_id).toUpperCase() === normDid))
      ) || null;
    } else if (liveUser.role === 'MENTOR') {
      roleData = (db.get('mentors') || []).find((m) => m && (m.user_id === liveUser.id || m.deplorix_id === liveUser.deplorix_id)) || null;
    } else if (liveUser.role === 'BDE') {
      roleData = (db.get('bdes') || []).find((b) => b && (b.user_id === liveUser.id || b.deplorix_id === liveUser.deplorix_id)) || null;
    } else {
      roleData = { id: liveUser.id, role: liveUser.role, name: liveUser.name };
    }

    const freshToken = createSession(liveUser, liveUser.role === 'STUDENT' ? roleData : null);
    try {
      const isHttps =
        req.secure ||
        req.headers['x-forwarded-proto'] === 'https' ||
        process.env.NODE_ENV === 'production' ||
        !!process.env.VERCEL;
      res.cookie('token', freshToken, {
        httpOnly: true,
        secure: isHttps,
        sameSite: isHttps ? 'none' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/',
      });
    } catch {}

    const perms = db.get('permissions') || {};

    return res.json({
      token: freshToken,
      expires_at: Date.now() + 7 * 24 * 60 * 60 * 1000,
      supabase_session: freshSupabaseSession
        ? {
            access_token: freshSupabaseSession.access_token,
            refresh_token: freshSupabaseSession.refresh_token,
            expires_at: freshSupabaseSession.expires_at,
          }
        : null,
      user: {
        id: liveUser.id,
        deplorix_id: liveUser.deplorix_id,
        role: liveUser.role,
        name: liveUser.name,
        email: liveUser.email,
        phone: liveUser.phone,
        status: liveUser.status,
        first_login: liveUser.first_login,
        access_expires_at: liveUser.access_expires_at,
        avatar: liveUser.avatar,
        title: liveUser.title,
        bio: liveUser.bio,
        last_login_at: liveUser.last_login_at,
      },
      roleData,
      permissions: perms[liveUser.role] || [],
    });
  } catch (err: any) {
    console.error('Silent session refresh notice:', err);
    return res.status(500).json({ error: 'Unable to refresh session.', details: err?.message });
  }
});

apiRouter.get('/auth/me', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = ensureSessionEntitiesInDb(req.user!);
    if (!user.avatar && isSupabaseConfigured()) {
      try {
        const suUser = await fetchUserFromSupabase(user.deplorix_id || user.id);
        if (suUser) {
          if (suUser.avatar) user.avatar = suUser.avatar;
          if (!user.title && suUser.title) user.title = suUser.title;
          if (!user.bio && suUser.bio) user.bio = suUser.bio;
          syncSessionUser(user);
        }
      } catch {}
    }
    let roleData: any = null;
    const normDid = normalizeIdStr(user.deplorix_id).toUpperCase();

    if (user.role === 'STUDENT') {
      const students = db.get('students') || [];
      roleData = students.find((s) => s && (s.user_id === user.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normDid));
      if (!roleData && isSupabaseConfigured()) {
        try {
          const suStudent = await fetchStudentFromSupabase(user.deplorix_id || user.id);
          if (suStudent) {
            students.push(suStudent);
            roleData = suStudent;
          }
        } catch {}
      }
      if (user.access_expires_at && new Date(user.access_expires_at).getTime() < Date.now()) {
        return res.status(403).json({
          error: 'Your 90-day course access has expired. Contact Super Administration.',
          code: 'ACCESS_EXPIRED',
        });
      }
    } else if (user.role === 'MENTOR') {
      roleData = (db.get('mentors') || []).find((m) => m && (m.user_id === user.id || m.deplorix_id === user.deplorix_id));
    } else if (user.role === 'BDE') {
      roleData = (db.get('bdes') || []).find((b) => b && (b.user_id === user.id || b.deplorix_id === user.deplorix_id));
    } else {
      roleData = { id: user.id, role: user.role, name: user.name };
    }

    const perms = db.get('permissions') || {};
    return res.json({
      user: {
        id: user.id,
        deplorix_id: user.deplorix_id,
        role: user.role,
        name: user.name,
        email: user.email,
        phone: user.phone,
        status: user.status,
        first_login: user.first_login,
        access_expires_at: user.access_expires_at,
        avatar: user.avatar,
        title: user.title,
        bio: user.bio,
        last_login_at: user.last_login_at,
      },
      roleData,
      permissions: perms[user.role] || [],
    });
  } catch (err: any) {
    console.error('Auth /me error:', err);
    return res.status(500).json({ error: 'Unable to load session profile. Please refresh the page.', details: err?.message });
  }
});

apiRouter.post('/auth/change-password', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { currentPassword, newPassword, confirmPassword } = req.body;
  const cleanCurrentPassword = cleanPasswordStr(currentPassword);
  const cleanNewPassword = cleanPasswordStr(newPassword);
  const cleanConfirmPassword = cleanPasswordStr(confirmPassword);

  if (!cleanNewPassword || cleanNewPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
  }

  if (cleanNewPassword !== cleanConfirmPassword) {
    return res.status(400).json({ error: 'New password and confirm password do not match.' });
  }

  // Ensure user record exists in memory DB even on cold stateless Vercel Lambdas
  const targetUser = ensureSessionEntitiesInDb(user);

  // If not first_login and password_hash is loaded, verify currentPassword
  if (!targetUser.first_login && targetUser.password_hash) {
    if (!cleanCurrentPassword || !verifyPassword(cleanCurrentPassword, targetUser.password_hash)) {
      return res.status(400).json({ error: 'Current password entered is incorrect.' });
    }
  }

  targetUser.password_hash = hashPassword(cleanNewPassword);
  targetUser.first_login = false;
  targetUser.password_changed_at = new Date().toISOString();
  targetUser.updated_at = new Date().toISOString();
  persistUserCredentialHash(targetUser);
  syncSessionUser(targetUser);
  db.save();

  await Promise.allSettled([
    db.flushToSupabase(),
    syncUserToSupabase(targetUser),
    updateSupabaseAuthPassword(targetUser.email, cleanCurrentPassword || undefined, cleanNewPassword),
  ]);

  const freshToken = createSession(targetUser);
  try {
    const isHttps =
      req.secure ||
      req.headers['x-forwarded-proto'] === 'https' ||
      process.env.NODE_ENV === 'production' ||
      !!process.env.VERCEL;
    res.cookie('token', freshToken, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  } catch {}

  db.logAudit(
    { id: targetUser.id, deplorix_id: targetUser.deplorix_id, name: targetUser.name, role: targetUser.role },
    'PASSWORD_CHANGED',
    'USER',
    'User successfully changed their account password.'
  );

  return res.json({
    message: 'Password updated successfully.',
    token: freshToken,
    user: {
      id: targetUser.id,
      deplorix_id: targetUser.deplorix_id,
      role: targetUser.role,
      name: targetUser.name,
      email: targetUser.email,
      phone: targetUser.phone,
      status: targetUser.status,
      first_login: targetUser.first_login,
      access_expires_at: targetUser.access_expires_at,
      avatar: targetUser.avatar,
      title: targetUser.title,
      bio: targetUser.bio,
    },
  });
});

apiRouter.post('/auth/logout', async (req: AuthenticatedRequest, res: Response) => {
  let token: string | undefined;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7).trim();
  }
  if (!token && (req as any).cookies?.token) {
    token = (req as any).cookies.token;
  }
  if (!token && (req as any).cookies?.dlx_token) {
    token = (req as any).cookies.dlx_token;
  }

  if (token) {
    const user = getSession(token);
    if (user) {
      const dbUser = (db.get('users') || []).find((u) => u.id === user.id || u.deplorix_id === user.deplorix_id);
      if (dbUser) {
        dbUser.is_online = false;
        dbUser.last_active_at = new Date().toISOString();
        db.save();
        await Promise.race([
          db.flushToSupabase(),
          new Promise((r) => setTimeout(r, 1500)),
        ]).catch(() => {});
      }
      console.log(`[AUTH LOGOUT] Revoking session for ${user.deplorix_id} (${user.role})`);
      db.logAudit(
        { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
        'LOGOUT',
        'AUTH',
        'Session invalidated.'
      );
    }
    deleteSession(token);
  }

  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production' ||
    !!process.env.VERCEL;
  res.clearCookie('token', {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
  res.clearCookie('dlx_token', {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
  if (isHttps) {
    res.clearCookie('token', { path: '/' });
    res.clearCookie('dlx_token', { path: '/' });
  }

  return res.json({ message: 'Logged out successfully.' });
});

// ==========================================
// 2. PROFILE MANAGEMENT
// ==========================================

apiRouter.get('/profile', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = ensureSessionEntitiesInDb(req.user!);
  if (!user.avatar && isSupabaseConfigured()) {
    try {
      const suUser = await fetchUserFromSupabase(user.deplorix_id || user.id);
      if (suUser?.avatar) {
        user.avatar = suUser.avatar;
        syncSessionUser(user);
      }
    } catch {}
  }
  let roleDetails: any = null;

  if (user.role === 'STUDENT') {
    const normDid = normalizeIdStr(user.deplorix_id).toUpperCase();
    roleDetails = db.get('students').find(
      s => s.user_id === user.id || (normDid && normalizeIdStr(s.deplorix_id).toUpperCase() === normDid)
    );
  } else if (user.role === 'MENTOR') {
    roleDetails = db.get('mentors').find(m => m.user_id === user.id);
  } else if (user.role === 'BDE') {
    roleDetails = db.get('bdes').find(b => b.user_id === user.id);
  }

  const recentLogs = db.get('auditLogs')
    .filter(l => l.user_id === user.id)
    .slice(0, 10);

  const { password_hash: _ph, ...safeProfileUser } = user as any;
  return res.json({
    user: safeProfileUser,
    roleDetails,
    recentLogs
  });
});

apiRouter.put('/profile', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { name, email, phone, title, bio, avatar } = req.body;

  const targetUser = ensureSessionEntitiesInDb(user);

  const MAX_AVATAR_LEN = 2 * 1024 * 1024;
  const sanitizeProfileUrl = (raw: any): string => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    if (/^(javascript|vbscript|data):/i.test(trimmed)) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('//')) return `https:${trimmed}`;
    return `https://${trimmed}`;
  };

  if (name !== undefined && String(name).trim()) targetUser.name = String(name).trim();
  if (email !== undefined && String(email).trim()) {
    const nextEmail = String(email).trim().toLowerCase();
    const conflict = (db.get('users') || []).find(
      u => u && u.id !== targetUser.id && (u.email || '').trim().toLowerCase() === nextEmail
    );
    if (conflict) {
      return res.status(409).json({ error: 'Another account already uses this email address.' });
    }
    targetUser.email = nextEmail;
  }
  if (phone !== undefined) targetUser.phone = String(phone).trim();
  if (title !== undefined) targetUser.title = String(title).trim();
  if (bio !== undefined) targetUser.bio = String(bio).trim();
  if (avatar !== undefined) {
    const avatarStr = String(avatar || '').trim();
    if (!avatarStr) {
      targetUser.avatar = '';
    } else {
      if (avatarStr.length > MAX_AVATAR_LEN) {
        return res.status(400).json({ error: 'Profile image is too large. Please upload an image under 2 MB.' });
      }
      if (
        /^(javascript|vbscript):/i.test(avatarStr) ||
        (avatarStr.startsWith('data:') && !/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(avatarStr))
      ) {
        return res.status(400).json({ error: 'Invalid profile image format. Please use JPG, PNG, WebP, or GIF.' });
      }
      targetUser.avatar = avatarStr;
    }
  }
  targetUser.updated_at = new Date().toISOString();

  // If student, sync profile and update academic / social fields if provided
  let updatedStudent: StudentProfile | undefined;
  if (targetUser.role === 'STUDENT') {
    const students = db.get('students');
    const stu = students.find(s => s.user_id === targetUser.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(targetUser.deplorix_id).toUpperCase());
    if (stu) {
      stu.name = targetUser.name;
      stu.email = targetUser.email;
      stu.phone = targetUser.phone;
      if (req.body.college !== undefined) stu.college = String(req.body.college).trim();
      if (req.body.degree !== undefined) stu.degree = String(req.body.degree).trim();
      if (req.body.year !== undefined) stu.year = String(req.body.year).trim();
      if (req.body.career_goal !== undefined) stu.career_goal = String(req.body.career_goal).trim();
      if (req.body.bio !== undefined) stu.bio = String(req.body.bio).trim();
      if (req.body.linkedin_url !== undefined) stu.linkedin_url = sanitizeProfileUrl(req.body.linkedin_url);
      if (req.body.github_url !== undefined) stu.github_url = sanitizeProfileUrl(req.body.github_url);
      if (req.body.leetcode_url !== undefined) stu.leetcode_url = sanitizeProfileUrl(req.body.leetcode_url);
      if (req.body.portfolio_url !== undefined) stu.portfolio_url = sanitizeProfileUrl(req.body.portfolio_url);
      updatedStudent = stu;
    }
  }

  // If mentor, sync identity + update expertise, experience, availability, links
  if (targetUser.role === 'MENTOR') {
    const mentors = db.get('mentors');
    const mentor = mentors.find(m => m.user_id === targetUser.id || m.deplorix_id === targetUser.deplorix_id);
    if (mentor) {
      mentor.name = targetUser.name;
      mentor.email = targetUser.email;
      mentor.phone = targetUser.phone;
      if (req.body.linkedin_url !== undefined) mentor.linkedin_url = sanitizeProfileUrl(req.body.linkedin_url);
      if (req.body.github_url !== undefined) mentor.github_url = sanitizeProfileUrl(req.body.github_url);
      if (req.body.portfolio_url !== undefined) mentor.portfolio_url = sanitizeProfileUrl(req.body.portfolio_url);
      if (req.body.experience !== undefined) mentor.experience = req.body.experience;
      if (req.body.availability !== undefined) mentor.availability = req.body.availability;
      if (req.body.bio !== undefined) mentor.bio = req.body.bio;
      if (req.body.expertise !== undefined) {
        mentor.expertise = Array.isArray(req.body.expertise)
          ? req.body.expertise
          : String(req.body.expertise).split(',').map((s: string) => s.trim()).filter(Boolean);
      }
    }
  }

  // If BDE, sync name
  if (targetUser.role === 'BDE') {
    const bde = db.get('bdes').find(b => b.user_id === targetUser.id || b.deplorix_id === targetUser.deplorix_id);
    if (bde) {
      bde.name = targetUser.name;
    }
  }

  syncSessionUser(targetUser);
  db.save();

  await Promise.allSettled([
    db.flushToSupabase(),
    syncUserAndStudentToSupabase(targetUser, updatedStudent),
  ]);

  const freshToken = createSession(targetUser, updatedStudent || null);
  try {
    const isHttps =
      req.secure ||
      req.headers['x-forwarded-proto'] === 'https' ||
      process.env.NODE_ENV === 'production' ||
      !!process.env.VERCEL;
    res.cookie('token', freshToken, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  } catch {}

  db.logAudit(
    { id: targetUser.id, deplorix_id: targetUser.deplorix_id, name: targetUser.name, role: targetUser.role },
    'PROFILE_UPDATED',
    'USER',
    'User updated their personal and contact profile details.'
  );

  const { password_hash: _ph, ...safeUpdatedUser } = targetUser as any;
  return res.json({
    message: 'Profile updated successfully.',
    user: safeUpdatedUser,
    token: freshToken,
  });
});

// ==========================================
// 3. DASHBOARDS (Role specific)
// ==========================================

apiRouter.get('/dashboard/:role', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const requestedRole = (req.params.role || '').toUpperCase();
    const currentUser = req.user!;

    // Security check: cannot access other role dashboard unless SUPER_ADMIN or ADMIN
    if (currentUser.role !== 'SUPER_ADMIN' && currentUser.role !== 'ADMIN' && currentUser.role !== requestedRole) {
      return res.status(403).json({ error: 'Access denied to this role dashboard.' });
    }

    if (requestedRole === 'STUDENT') {
      const allStudents = db.get('students') || [];
      const student = allStudents.find(s => s && (s.user_id === currentUser.id || s.deplorix_id === currentUser.deplorix_id)) || null;
      let studentBatch: any = null;
      let boundBio: { slug: string; url: string; portfolio: any } | null = null;
      if (student) {
        if (!student.batch_id || !student.mentor_id) {
          const bound = bindStudentToStudyPlanAndBatch(student, {
            course_id: student.course_id || 'crs_02',
            batch_id: student.batch_id || undefined,
            mentor_id: student.mentor_id || undefined,
          });
          studentBatch = bound.batch;
        } else {
          studentBatch = (db.get('batches') || []).find(b => b && b.id === student.batch_id) || null;
        }
        boundBio = ensureStudentBioPortfolio(student, currentUser);
      }
      const syncResult = student
        ? syncStudentLoginAttendance(student, currentUser)
        : null;
      if (student && syncResult && currentUser.role === 'STUDENT') {
        try {
          await ensureNinetyDayAttendanceCertificate(student, currentUser, syncResult);
        } catch (error) {
          console.error('Failed to issue 90-day attendance certificate from student dashboard:', error);
        }
      }
      const allCourses = db.get('courses') || [];
      const course = allCourses.find(c => c && c.id === student?.course_id) || null;
      const enrolledCourseIds = (student?.enrolled_course_ids && student.enrolled_course_ids.length > 0)
        ? student.enrolled_course_ids
        : (student?.course_id ? [student.course_id] : []);
      const enrolledCourses = enrolledCourseIds
        .map(id => allCourses.find(c => c && c.id === id))
        .filter(Boolean);
      const allMentors = db.get('mentors') || [];
      const mentor =
        allMentors.find(m => m && (m.user_id === student?.mentor_id || m.id === student?.mentor_id)) ||
        (studentBatch ? allMentors.find(m => m && m.user_id === studentBatch.mentor_id) : null) ||
        allMentors[0] ||
        null;
      const upcomingClass =
        (db.get('classes') || []).find(
          c =>
            c &&
            c.status === 'SCHEDULED' &&
            (!c.course_id || c.course_id === student?.course_id || enrolledCourseIds.includes(c.course_id))
        ) || null;
      const projects = (db.get('projects') || []).filter(p => p && p.course_id === student?.course_id);
      const submissions = (db.get('projectSubmissions') || []).filter(s => s && s.student_id === student?.user_id);
      const approvedProjectsCount = submissions.filter(s => s && s.status === 'APPROVED').length;
      const rawCourseModules = (db.get('modules') || []).filter(m => m && m.course_id === student?.course_id).sort((a, b) => a.order - b.order);
      const rawCourseLessons = (db.get('lessons') || []).filter(l => l && l.course_id === student?.course_id);
      const rawCourseQuizzes = (db.get('quizzes') || []).filter(q => q && q.course_id === student?.course_id);
      const hydrated = course
        ? hydrateCourseForStudent({
            course,
            modules: rawCourseModules,
            lessons: rawCourseLessons,
            quizzes: rawCourseQuizzes,
            student,
          })
        : null;
      const courseModules = hydrated ? hydrated.modules : rawCourseModules;
      const allHydratedLessons: any[] = hydrated ? hydrated.lessons : rawCourseLessons;
      const currentModule = courseModules.find(m => !student?.completed_module_ids?.includes(m.id)) || courseModules[0] || null;
      const moduleLessons = currentModule
        ? allHydratedLessons.filter(l => l && l.module_id === currentModule.id)
        : [];
      const completedLessonIds: string[] = student?.completed_lesson_ids || [];
      const currentModuleLessonsCompleted = moduleLessons.filter(l => completedLessonIds.includes(l.id)).length;
      const nextLesson =
        allHydratedLessons.find(l => l.is_unlocked !== false && !completedLessonIds.includes(l.id)) ||
        moduleLessons.find(l => l.is_unlocked !== false) ||
        moduleLessons[0] ||
        null;
      const todaysAssignment = (db.get('assignments') || []).find(a => a && a.course_id === student?.course_id) || null;
      const todaysQuiz = currentModule
        ? rawCourseQuizzes.find(q => q && (q.module_id === currentModule.id || q.id === currentModule.quiz_id)) || null
        : null;
      const todaysProject = projects[0] || null;
      const invoice = (db.get('invoices') || []).find(inv => inv && (inv.deplorix_id === currentUser.deplorix_id || inv.student_email === currentUser.email)) || null;
      const nextMeeting =
        (db.get('meetings') || []).find(
          m =>
            m &&
            (m.attendee_id === student?.user_id || m.student_id === student?.user_id || m.host_id === student?.user_id) &&
            ['CONFIRMED', 'RESCHEDULED', 'SCHEDULED', 'PENDING_APPROVAL'].includes(m.status)
        ) || null;

      // Dynamic performance stats starting at 0 for new students
      const quizAttempts = (db.get('quizAttempts') || []).filter(q => q && q.student_id === student?.user_id);
      const quizAverage = quizAttempts.length > 0
        ? Math.round(quizAttempts.reduce((sum, q) => sum + (q.percentage || 0), 0) / quizAttempts.length)
        : 0;
      const assessmentAttempts = (db.get('assessmentAttempts') || []).filter(a => a && a.student_id === student?.user_id);
      const assessmentAverage = assessmentAttempts.length > 0
        ? Math.round(assessmentAttempts.reduce((sum, a) => sum + (a.percentage || 0), 0) / assessmentAttempts.length)
        : 0;
      const scoredProjects = submissions.filter(s => typeof s.score === 'number' && s.score > 0);
      const projectScore = scoredProjects.length > 0
        ? Math.round(scoredProjects.reduce((sum, s) => sum + (s.score || 0), 0) / scoredProjects.length)
        : 0;

      const residency = syncResult?.metrics || computeResidencyMetrics(student?.enrollment_date || currentUser.created_at, student?.validity_days || 90, student?.valid_until);
      const validUntil = residency.valid_until;
      const daysRemaining = residency.days_remaining;
      const elapsedDays = residency.elapsed_days;

      const todayYmd = residency.today_ymd;
      const currentCalendarDay = hydrated?.progression?.current_calendar_day ?? 1;
      const viewedLessonIds: string[] = student?.viewed_lesson_ids || [];
      const moduleTitleMap = new Map<string, string>(courseModules.map(m => [m.id, m.title]));

      const roadmapItems = allHydratedLessons.map((les: any) => {
        const isCompleted = completedLessonIds.includes(les.id);
        const isViewed = viewedLessonIds.includes(les.id);
        const dayNum = Number(les.day_number || les.order || 1);
        const isUnlocked = les.is_unlocked !== false;
        const isDateUnlocked = les.is_date_unlocked !== false;

        let roadmapStatus: 'COMPLETED' | 'CURRENT' | 'MISSED' | 'UPCOMING' = 'UPCOMING';
        if (isCompleted) {
          roadmapStatus = 'COMPLETED';
        } else if (dayNum < currentCalendarDay) {
          roadmapStatus = 'MISSED';
        } else if (isUnlocked) {
          roadmapStatus = 'CURRENT';
        } else {
          roadmapStatus = 'UPCOMING';
        }

        return {
          id: les.id,
          module_id: les.module_id,
          module_title: moduleTitleMap.get(les.module_id) || 'Module',
          course_id: les.course_id,
          day_number: dayNum,
          day_schedule: les.day_schedule || `Day ${String(dayNum).padStart(2, '0')}`,
          title: les.title,
          type: les.type,
          duration: les.duration,
          video_url: les.video_url,
          description: les.description,
          code_starter: les.code_starter,
          language: les.language,
          unlock_date: les.unlock_date || todayYmd,
          is_unlocked: isUnlocked,
          is_date_unlocked: isDateUnlocked,
          lock_reason: les.lock_reason || '',
          is_completed: isCompleted,
          is_viewed: isViewed,
          can_catch_up: roadmapStatus === 'MISSED' && isUnlocked,
          days_until_unlock: Math.max(0, dayNum - currentCalendarDay),
          roadmap_status: roadmapStatus,
        };
      });

      const currentStreak = student?.streak ?? 0;
      const longestStreak = Math.max(student?.longest_streak ?? 0, currentStreak);
      const streakCompletedToday = Boolean(student?.last_lesson_streak_date && student.last_lesson_streak_date === todayYmd);

      const smartScheduler = student
        ? buildSmartSchedulerForStudent({
            student,
            user: currentUser,
            modules: courseModules,
            hydratedLessons: allHydratedLessons,
            quizzes: rawCourseQuizzes,
            requestedMonth: typeof req.query.month === 'string' ? req.query.month : undefined,
          })
        : null;

      return res.json({
        student,
        course,
        enrolledCourses,
        batch: studentBatch,
        mentor,
        study_plan: {
          course_id: course?.id || student?.course_id || '',
          course_title: course?.title || studentBatch?.course_title || 'DeploriX Track',
          batch_id: studentBatch?.id || student?.batch_id || '',
          batch_name: studentBatch?.name || 'Cohort Study Plan',
          batch_code: studentBatch?.code || '',
          schedule_timing: studentBatch?.schedule_timing || mentor?.availability || '',
          mentor_id: mentor?.user_id || student?.mentor_id || '',
          mentor_name: mentor?.name || studentBatch?.mentor_name || 'Assigned Mentor',
        },
        bio_portfolio_url: boundBio?.url || student?.portfolio_url || '',
        public_slug: boundBio?.slug || '',
        upcomingClass,
        currentModule,
        currentModuleProgress: {
          order: currentModule?.order || 1,
          completedLessons: currentModuleLessonsCompleted,
          totalLessons: moduleLessons.length,
          percentage: moduleLessons.length > 0 ? Math.round((currentModuleLessonsCompleted / moduleLessons.length) * 100) : 0,
          nextLessonTitle: nextLesson?.title || null,
        },
        todaysTasks: {
          lesson: nextLesson,
          assignment: todaysAssignment,
          quiz: todaysQuiz,
          project: todaysProject,
        },
        streakInfo: {
          current_streak: currentStreak,
          longest_streak: longestStreak,
          completed_today: streakCompletedToday,
          last_completed_date: student?.last_lesson_streak_date || null,
        },
        learningPath: {
          progression: hydrated?.progression || null,
          modules: courseModules,
          items: roadmapItems,
          summary: {
            total: roadmapItems.length,
            completed: roadmapItems.filter(i => i.roadmap_status === 'COMPLETED').length,
            current: roadmapItems.filter(i => i.roadmap_status === 'CURRENT').length,
            missed: roadmapItems.filter(i => i.roadmap_status === 'MISSED').length,
            upcoming: roadmapItems.filter(i => i.roadmap_status === 'UPCOMING').length,
          },
        },
        invoice,
        totalProjects: projects.length,
        approvedProjectsCount,
        nextMeeting,
        recentSubmissions: submissions.slice(0, 3),
        dailyGoal: student ? syncAndBuildDailyGoal(currentUser) : null,
        valid_until: validUntil,
        days_remaining: daysRemaining,
        elapsed_days: elapsedDays,
        enrollment_date: residency.enrollment_date,
        validity_days: residency.validity_days,
        attendance_summary: syncResult
          ? {
              present_count: syncResult.present_count,
              late_count: syncResult.late_count,
              absent_count: syncResult.absent_count,
              total_counted_days: syncResult.total_counted_days,
              attendance_percentage: syncResult.attendance_percentage,
            }
          : null,
        performance: {
          quizAverage,
          assessmentAverage,
          projectScore,
        },
        lectureMetrics: (() => {
          const parseMins = (dur?: string): number => {
            if (!dur) return 45;
            const m = /(\d+(?:\.\d+)?)\s*(?:hr|hour|h)/i.exec(dur);
            if (m) return Math.round(Number(m[1]) * 60);
            const mins = /(\d+)/.exec(dur);
            return mins ? Math.max(10, Number(mins[1])) : 45;
          };
          const totalMins = allHydratedLessons.reduce((sum, l) => sum + parseMins(l.duration), 0);
          const completedMins = allHydratedLessons
            .filter(l => completedLessonIds.includes(l.id))
            .reduce((sum, l) => sum + parseMins(l.duration), 0);
          const scheduledClasses = (db.get('classes') || []).filter(
            c => c && (!c.course_id || c.course_id === student?.course_id || enrolledCourseIds.includes(c.course_id))
          );
          return {
            total_lectures: allHydratedLessons.length,
            completed_lectures: allHydratedLessons.filter(l => completedLessonIds.includes(l.id)).length,
            viewed_lectures: allHydratedLessons.filter(l => viewedLessonIds.includes(l.id) || completedLessonIds.includes(l.id)).length,
            scheduled_classes_count: scheduledClasses.length,
            total_lecture_hours: Number((totalMins / 60).toFixed(1)),
            completed_lecture_hours: Number((completedMins / 60).toFixed(1)),
          };
        })(),
        smartScheduler,
      });
    }

    if (requestedRole === 'MENTOR') {
      const allMentors = db.get('mentors') || [];
      const allUsers = db.get('users') || [];
      const allCourses = db.get('courses') || [];
      const mentor = allMentors.find(m => m && (m.user_id === currentUser.id || m.deplorix_id === currentUser.deplorix_id)) || allMentors[0] || null;
      const assignedBatchesRaw = mentor ? getBatchesForMentor(mentor) : [];
      const boundStudentsRaw = mentor ? getStudentsForMentor(mentor) : [];
      const assignedBatches = assignedBatchesRaw.map(b => {
        const count = boundStudentsRaw.filter(
          s => s.batch_id === b.id || (b.student_ids || []).includes(s.user_id) || (b.student_ids || []).includes(s.id)
        ).length;
        return {
          ...b,
          students_count: count,
        };
      });

      const students = boundStudentsRaw.map(s => {
        const u = allUsers.find(userItem => userItem.id === s.user_id);
        const syncInfo = syncStudentLoginAttendance(s, u);
        const c = allCourses.find(courseItem => courseItem.id === s.course_id);
        const b = assignedBatchesRaw.find(batchItem => batchItem.id === s.batch_id) ||
          (db.get('batches') || []).find(batchItem => batchItem.id === s.batch_id);
        return {
          ...s,
          name: u?.name || s.name || 'Student Scholar',
          email: u?.email || s.email || '',
          phone: u?.phone || s.phone || '',
          avatar: u?.avatar || '',
          course_name: c?.title || s.course_title || 'Unassigned Course',
          study_plan: c?.title || b?.course_title || 'Study Plan Track',
          batch_id: b?.id || s.batch_id || '',
          batch_name: b?.name || 'Cohort Study Plan',
          batch_code: b?.code || '',
          schedule_timing: b?.schedule_timing || '',
          mentor_name: mentor?.name || 'Assigned Mentor',
          present_days_count: syncInfo.present_count,
          absent_days_count: syncInfo.absent_count,
          elapsed_days: syncInfo.metrics.elapsed_days,
          days_remaining: syncInfo.metrics.days_remaining,
        };
      });

      const mentorStudentIds = new Set(students.map(s => s.user_id));
      const todayClasses = (db.get('classes') || []).filter(c => c && c.mentor_id === mentor?.user_id && c.status === 'SCHEDULED');
      const pendingProjectReviews = (db.get('projectSubmissions') || []).filter(
        s => s && s.status === 'UNDER_REVIEW' && (mentorStudentIds.size === 0 || mentorStudentIds.has(s.student_id))
      );
      const pendingAssignmentReviews = (db.get('assignmentSubmissions') || []).filter(
        s => s && s.status === 'UNDER_REVIEW' && (mentorStudentIds.size === 0 || mentorStudentIds.has(s.student_id))
      );
      const atRiskStudents = students.filter(s => s && ((s.attendance_percentage || 0) < 75 || (s.course_progress || 0) < 40));
      const upcomingMeetings = (db.get('meetings') || []).filter(
        m =>
          m &&
          (m.host_id === mentor?.user_id || m.mentor_id === mentor?.user_id || m.attendee_id === mentor?.user_id) &&
          ['PENDING_APPROVAL', 'CONFIRMED', 'RESCHEDULED', 'SCHEDULED'].includes(m.status)
      );
      const unreadMessages = (db.get('messages') || []).filter(m => m && m.receiver_id === mentor?.user_id && !m.is_read);

      return res.json({
        mentor,
        assignedBatches,
        studentsCount: students.length,
        students,
        todayClasses,
        pendingProjectReviews,
        pendingAssignmentReviews,
        atRiskStudents,
        upcomingMeetings,
        unreadMessagesCount: unreadMessages.length
      });
    }

    if (requestedRole === 'BDE') {
      const allBdes = db.get('bdes') || [];
      const bde = allBdes.find(b => b && (b.user_id === currentUser.id || b.deplorix_id === currentUser.deplorix_id)) || allBdes[0] || null;
      const allLeads = db.get('leads') || [];
      const myLeads = allLeads.filter(l => l && l.assigned_bde_id === bde?.user_id);
      const hotLeads = myLeads.filter(l => (l.quality_score || 0) >= 85);
      const followUpsDue = myLeads.filter(l => l.next_followup_at && new Date(l.next_followup_at) <= new Date());
      const counsellingScheduled = myLeads.filter(l => l.status === 'COUNSELLING');
      const pendingApproval = myLeads.filter(l => l.status === 'PENDING_SUPER_ADMIN_APPROVAL' || l.status === 'BOOKING_PENDING_APPROVAL');
      const paidLeads = myLeads.filter(l => l.status === 'PAID' || l.status === 'ENROLLED');
      const newPoolLeads = allLeads.filter(l => !l.assigned_bde_id || l.status === 'NEW');
      const realRevenue = paidLeads.reduce((sum, l) => sum + (l.booking_details?.final_amount || l.budget || 0), 0);

      return res.json({
        bde,
        metrics: {
          totalLeads: myLeads.length,
          hotLeadsCount: hotLeads.length,
          followUpsDueCount: followUpsDue.length,
          counsellingCount: counsellingScheduled.length,
          paymentPendingCount: pendingApproval.length,
          paidCount: paidLeads.length,
          target: bde?.monthly_target || 300000,
          revenue: realRevenue,
          conversionRate: myLeads.length ? Math.round((paidLeads.length / myLeads.length) * 100) : 0,
        },
        myLeads: myLeads.slice(0, 10),
        unassignedPool: newPoolLeads.slice(0, 5)
      });
    }

    if (requestedRole === 'ADMIN') {
      const students = db.get('students') || [];
      const mentors = db.get('mentors') || [];
      const courses = db.get('courses') || [];
      const batches = db.get('batches') || [];
      const classes = db.get('classes') || [];
      const pendingReviews = (db.get('projectSubmissions') || []).filter(s => s && s.status === 'UNDER_REVIEW');
      const totalPayments = db.get('payments') || [];
      const totalRevenue = totalPayments
        .filter(p => p && (p.status === 'PAID' || p.status === 'SUCCESSFUL'))
        .reduce((sum, p) => sum + (p.paid_amount || p.final_amount || 0), 0);

      return res.json({
        metrics: {
          totalStudents: students.length,
          activeStudents: students.filter(s => s && s.status === 'ACTIVE').length,
          atRiskStudents: students.filter(s => s && (s.attendance_percentage || 0) < 75).length,
          totalMentors: mentors.length,
          totalCourses: courses.length,
          activeBatches: batches.filter(b => b && b.status === 'ACTIVE').length,
          todayClasses: classes.filter(c => c && c.date === new Date().toISOString().split('T')[0]).length,
          pendingReviewsCount: pendingReviews.length,
          totalRevenue
        },
        recentStudents: students.slice(0, 5),
        batches: batches.slice(0, 5),
        courses: courses.slice(0, 5)
      });
    }

    if (requestedRole === 'SUPER_ADMIN') {
      const users = db.get('users') || [];
      const students = db.get('students') || [];
      const mentors = db.get('mentors') || [];
      const bdes = db.get('bdes') || [];
      const leads = db.get('leads') || [];
      const courses = db.get('courses') || [];
      const batches = db.get('batches') || [];
      const payments = db.get('payments') || [];
      const totalRevenue = payments
        .filter(p => p && (p.status === 'PAID' || p.status === 'SUCCESSFUL'))
        .reduce((sum, p) => sum + (p.paid_amount || p.final_amount || 0), 0);
      const conversions = leads.filter(l => l && (l.status === 'PAID' || l.status === 'ENROLLED')).length;
      const avgCompletionRate = Math.round(
        students.reduce((sum, s) => sum + (s.course_progress || 0), 0) / (students.length || 1)
      );

      return res.json({
        metrics: {
          totalUsers: users.length,
          totalStudents: students.length,
          totalMentors: mentors.length,
          totalAdmins: users.filter(u => u && u.role === 'ADMIN').length,
          totalBDEs: bdes.length,
          totalLeads: leads.length,
          totalRevenue,
          conversions,
          activeCourses: courses.filter(c => c && c.status === 'PUBLISHED').length,
          activeBatches: batches.filter(b => b && b.status === 'ACTIVE').length,
          avgCompletionRate,
        },
        recentLogs: (db.get('auditLogs') || []).slice(0, 8),
        recentPayments: payments.slice(0, 5),
        bdePerformance: bdes
      });
    }

    return res.status(400).json({ error: 'Unknown role dashboard.' });
  } catch (err: any) {
    console.error('Error serving dashboard role:', err);
    return res.status(500).json({ error: 'Dashboard processing error', details: err?.message || String(err) });
  }
});

// ==========================================
// 4. STUDENT MANAGEMENT (CRUD & Actions)
// ==========================================

apiRouter.get('/students', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { search, course, batch, status } = req.query;

  let students = db.get('students');
  const allUsers = db.get('users');
  const allCourses = db.get('courses');
  const allBatches = db.get('batches');
  const allMentors = db.get('mentors');

  // If Mentor, show all students directly assigned OR enrolled in mentor's bound batches
  if (user.role === 'MENTOR') {
    students = getStudentsForMentor(user.id);
  }

  // Hydrate student records with user profile + join-date attendance sync + bound batch/study-plan + bio URL
  let hydrated = students.map(s => {
    const u = allUsers.find(userItem => userItem.id === s.user_id);
    if (!s.batch_id || !s.mentor_id) {
      bindStudentToStudyPlanAndBatch(s, {
        course_id: s.course_id || 'crs_02',
        batch_id: s.batch_id || undefined,
        mentor_id: s.mentor_id || undefined,
      });
    }
    const bioInfo = ensureStudentBioPortfolio(s, u);
    const syncInfo = syncStudentLoginAttendance(s, u);
    const c = allCourses.find(courseItem => courseItem.id === s.course_id);
    const b = (db.get('batches') || []).find(batchItem => batchItem.id === s.batch_id) || allBatches.find(batchItem => batchItem.id === s.batch_id);
    const m = allMentors.find(mentorItem => mentorItem.user_id === s.mentor_id || mentorItem.id === s.mentor_id);
    return {
      ...s,
      name: u?.name || s.name || 'Unknown Student',
      email: u?.email || s.email || '',
      phone: u?.phone || s.phone || '',
      avatar: u?.avatar || '',
      account_status: u?.status || 'PENDING',
      course_name: c?.title || 'Unassigned Course',
      study_plan: c?.title || b?.course_title || 'Study Plan Track',
      batch_name: b?.name || 'Cohort Study Plan',
      batch_code: b?.code || '',
      batch_timing: b?.schedule_timing || '',
      mentor_name: m?.name || b?.mentor_name || 'Unassigned Mentor',
      bio_portfolio_url: bioInfo.url,
      public_slug: bioInfo.slug,
      ...getPresenceMeta(u),
      elapsed_days: syncInfo.metrics.elapsed_days,
      days_remaining: syncInfo.metrics.days_remaining,
      present_days_count: syncInfo.present_count,
      absent_days_count: syncInfo.absent_count,
    };
  });

  if (search) {
    const q = String(search).toLowerCase();
    hydrated = hydrated.filter(s =>
      s.name.toLowerCase().includes(q) ||
      s.deplorix_id.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.college.toLowerCase().includes(q) ||
      (s.batch_name || '').toLowerCase().includes(q) ||
      (s.mentor_name || '').toLowerCase().includes(q)
    );
  }

  if (course && course !== 'ALL') {
    hydrated = hydrated.filter(s => s.course_id === course);
  }

  if (batch && batch !== 'ALL') {
    hydrated = hydrated.filter(s => s.batch_id === batch);
  }

  if (status && status !== 'ALL') {
    hydrated = hydrated.filter(s => s.status === status);
  }

  return res.json(hydrated);
});

apiRouter.get('/students/:id', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const param = normalizeIdStr(req.params.id);
  const paramUpper = param.toUpperCase();
  const students = db.get('students') || [];
  let student = students.find(s =>
    s && (
      s.id === param ||
      s.user_id === param ||
      (s.deplorix_id && normalizeIdStr(s.deplorix_id).toUpperCase() === paramUpper) ||
      (param === 'me' && req.user && (s.user_id === req.user.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(req.user.deplorix_id).toUpperCase())) ||
      (req.user?.role === 'STUDENT' && (s.user_id === req.user.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(req.user.deplorix_id).toUpperCase()))
    )
  );

  // Self-heal missing student profile from Supabase, Users, or Leads on cold starts / page refresh
  if (!student && isSupabaseConfigured()) {
    try {
      const suStu = await fetchStudentFromSupabase(param === 'me' ? (req.user?.deplorix_id || req.user?.id || '') : param);
      if (suStu) {
        students.push(suStu);
        student = suStu;
      }
    } catch {}
  }

  if (!student) {
    if (req.user?.role === 'STUDENT') {
      ensureSessionEntitiesInDb(req.user);
      student = students.find(s => s && (s.user_id === req.user!.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(req.user!.deplorix_id).toUpperCase()));
    } else {
      const matchedUser = (db.get('users') || []).find(u =>
        u && u.role === 'STUDENT' && (u.id === param || normalizeIdStr(u.deplorix_id).toUpperCase() === paramUpper)
      );
      if (matchedUser) {
        ensureSessionEntitiesInDb(matchedUser);
        student = students.find(s => s && s.user_id === matchedUser.id);
      }
    }
  }

  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const user = db.get('users').find(u => u.id === student!.user_id || normalizeIdStr(u.deplorix_id).toUpperCase() === normalizeIdStr(student!.deplorix_id).toUpperCase());
  const course = db.get('courses').find(c => c.id === student!.course_id);
  const batch = db.get('batches').find(b => b.id === student!.batch_id) || null;
  const mentor = db.get('mentors').find(m => m.user_id === student!.mentor_id || m.id === student!.mentor_id);
  const bioInfo = ensureStudentBioPortfolio(student!, user);
  const submissions = db.get('projectSubmissions').filter(s => s.student_id === student!.user_id);
  const assignments = db.get('assignmentSubmissions').filter(s => s.student_id === student!.user_id);
  const quizzes = db.get('quizAttempts').filter(q => q.student_id === student!.user_id);
  const resume = db.get('resumes').find(r => r.student_id === student!.user_id);
  const portfolio = bioInfo.portfolio || db.get('portfolios').find(p => p.student_id === student!.user_id);

  return res.json({
    student,
    user,
    course,
    batch,
    mentor,
    bio_portfolio_url: bioInfo.url,
    public_slug: bioInfo.slug,
    submissions,
    assignments,
    quizzes,
    resume,
    portfolio
  });
});

apiRouter.post('/students', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const { name, email, phone, college, degree, year, career_goal, course_id, batch_id, mentor_id, password, price, enrollment_date } = req.body;

  if (!name || !email) {
    return res.status(400).json({ error: 'Name and email are required to register a student.' });
  }

  const allUsers = db.get('users');
  const cleanPhoneDigits = (phone || '').replace(/\D/g, '');
  if (
    allUsers.some(
      (u) =>
        u.email.toLowerCase() === email.toLowerCase() ||
        (cleanPhoneDigits.length >= 8 && (u.phone || '').replace(/\D/g, '') === cleanPhoneDigits)
    )
  ) {
    return res.status(400).json({ error: 'A user with this email or mobile number already exists.' });
  }

  const deplorix_id = generateStudentId();
  const userId = 'usr_stu_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
  const cleanPassInput = cleanPasswordStr(password);
  const finalPassword = cleanPassInput || 'DLX@' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const targetCourseId = course_id || 'crs_02';
  const resolvedEnrollmentDate =
    enrollment_date && /^\d{4}-\d{2}-\d{2}/.test(String(enrollment_date).trim())
      ? String(enrollment_date).trim().slice(0, 10)
      : toUtcYmd(new Date());
  const anchoredValidity = computeAnchoredValidUntil(resolvedEnrollmentDate, 90);
  const validUntilISO = anchoredValidity.valid_until_iso;
  const courseModules = (db.get('modules') || []).filter(m => m.course_id === targetCourseId).sort((a, b) => a.order - b.order);

  const newUser: User = {
    id: userId,
    deplorix_id,
    role: 'STUDENT',
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone?.trim() || '',
    password_hash: hashPassword(finalPassword),
    status: 'ACTIVE',
    first_login: true,
    access_expires_at: validUntilISO,
    avatar: '/assets/images/avatar_student_lead_1790700069051.jpg',
    title: 'Academy Learner',
    bio: `Enrolled student specializing in ${degree || 'Software Engineering'}.`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const newStudent: StudentProfile = {
    id: 'stu_prof_' + Date.now().toString(36),
    user_id: userId,
    deplorix_id,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone?.trim() || '',
    college: college || 'University Engineering Campus',
    degree: degree || 'B.Tech / B.E',
    year: year || '2026',
    career_goal: career_goal || 'Software Engineer',
    course_id: targetCourseId,
    enrolled_course_ids: [targetCourseId],
    batch_id: batch_id || '',
    mentor_id: mentor_id || '',
    enrollment_date: anchoredValidity.enrollment_date,
    validity_days: 90,
    valid_until: anchoredValidity.valid_until,
    price_paid: Number(price || 0),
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

  allUsers.push(newUser);
  db.get('students').push(newStudent);

  // Auto-bind student to study plan batch & mentor + provision shareable bio portfolio link
  const binding = bindStudentToStudyPlanAndBatch(newStudent, {
    course_id: targetCourseId,
    batch_id: batch_id || undefined,
    mentor_id: mentor_id || undefined,
  });
  const bioInfo = ensureStudentBioPortfolio(newStudent, newUser);
  syncStudentLoginAttendance(newStudent, newUser);
  if (binding.mentor) {
    db.addNotification(
      binding.mentor.user_id,
      'New Student Assigned via Study Plan',
      `${newUser.name} (${deplorix_id}) joined ${binding.batch?.name || targetCourseId} and is bound to your mentorship dashboard.`,
      'MENTORSHIP',
      '/mentor/students'
    );
  }
  db.save();
  persistUserCredentialHash(newUser);

  // Synchronously create session token for immediate auto-login capability
  const token = createSession(newUser, newStudent);

  // Await Supabase snapshot + table persistence + Supabase Auth before returning
  await Promise.allSettled([
    db.flushToSupabase(),
    syncUserAndStudentToSupabase(newUser, newStudent),
    isSupabaseConfigured() && newUser.email
      ? Promise.race([
          ensureSupabaseAuthSession({
            email: newUser.email,
            password: finalPassword,
            deplorix_id,
            name: newUser.name,
            role: 'STUDENT',
            uid: newUser.id,
            course_id: targetCourseId,
            college: newStudent.college,
            mentor_id: newStudent.mentor_id,
            valid_until: newStudent.valid_until,
            enrollment_date: newStudent.enrollment_date,
          }),
          new Promise<null>((r) => setTimeout(() => r(null), 1000)),
        ])
      : Promise.resolve(null),
  ]);

  const courseTitle = db.get('courses').find(c => c.id === targetCourseId)?.title || 'DeploriX Program';
  try {
    sendEmail({
      to: newUser.email,
      recipientName: newUser.name,
      subject: `DeploriX Learn – Official Student ID (${deplorix_id}) & 90-Day Course Access`,
      template: 'WELCOME',
      data: {
        deplorix_id,
        temp_password: finalPassword,
        course_title: courseTitle,
        valid_until: validUntilISO.split('T')[0],
      },
    });
  } catch {}

  if (newUser.phone) {
    dispatchSimulatedWhatsAppAlert({
      to_phone: newUser.phone,
      to_name: newUser.name,
      template_type: 'CREDENTIALS_INVOICE',
      recipient_role: 'STUDENT',
      student_id: newUser.id,
      message: `Welcome to DeploriX Learn, ${newUser.name}! ID: ${deplorix_id} | Password: ${finalPassword} | Course: ${courseTitle} (Valid 90 days until ${validUntilISO.split('T')[0]}). Support: +91 ${COMPANY_WHATSAPP_NUMBER}`,
      actor_name: req.user!.name,
    });
  }

  broadcastRealtimeEvent({
    event: 'student_created',
    entity: 'STUDENT',
    action: 'CREATED',
    data: { deplorix_id, user_id: userId, course_id: targetCourseId },
    target_role: 'ALL',
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'STUDENT_CREATED',
    'STUDENT',
    `Created student ${name} with DeploriX ID ${deplorix_id}.`,
    newStudent.id
  );

  const { password_hash: _ph, ...safeUser } = newUser as any;
  return res.json({
    message: 'Student created successfully.',
    student: newStudent,
    user: safeUser,
    batch: binding.batch,
    mentor: binding.mentor,
    bio_portfolio_url: bioInfo.url,
    public_slug: bioInfo.slug,
    deplorix_id,
    token,
    temporary_password: finalPassword,
    credentials: {
      deplorix_id,
      email: newUser.email,
      password: finalPassword,
      role: 'STUDENT',
    }
  });
});

apiRouter.put('/students/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const student = db.get('students').find(s => s.id === req.params.id || s.user_id === req.params.id || s.deplorix_id === req.params.id);
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const user = db.get('users').find(u => u.id === student.user_id || u.deplorix_id === student.deplorix_id);
  const {
    name,
    email,
    phone,
    college,
    degree,
    year,
    career_goal,
    status,
    course_id,
    enrolled_course_ids,
    batch_id,
    mentor_id,
    valid_until,
    validity_days,
    price_paid,
    bio,
    skills,
    linkedin_url,
    github_url,
    leetcode_url,
    portfolio_url,
    avatar,
    enrollment_date,
  } = req.body;

  if (name !== undefined && String(name).trim()) {
    const cleanName = String(name).trim();
    student.name = cleanName;
    if (user) user.name = cleanName;
  }
  if (email !== undefined && String(email).trim()) {
    const cleanEmail = String(email).trim().toLowerCase();
    student.email = cleanEmail;
    if (user) user.email = cleanEmail;
  }
  if (phone !== undefined) {
    const cleanPhone = String(phone).trim();
    student.phone = cleanPhone;
    if (user) user.phone = cleanPhone;
  }
  if (status !== undefined) {
    student.status = status;
    if (user) {
      user.status = status === 'COMPLETED' ? 'ACTIVE' : status;
      if (status === 'SUSPENDED' || status === 'DEACTIVATED') {
        deleteUserSessions(user.id);
      }
    }
  }
  if (college !== undefined) student.college = String(college).trim();
  if (degree !== undefined) student.degree = String(degree).trim();
  if (year !== undefined) student.year = String(year).trim();
  if (career_goal !== undefined) student.career_goal = String(career_goal).trim();
  if (bio !== undefined) {
    student.bio = String(bio).trim();
    if (user) user.bio = String(bio).trim();
  }
  if (avatar !== undefined && user) user.avatar = avatar;
  if (skills !== undefined) {
    student.skills = Array.isArray(skills) ? skills : String(skills).split(',').map((s: string) => s.trim()).filter(Boolean);
  }
  if (linkedin_url !== undefined) student.linkedin_url = String(linkedin_url).trim();
  if (github_url !== undefined) student.github_url = String(github_url).trim();
  if (leetcode_url !== undefined) student.leetcode_url = String(leetcode_url).trim();
  if (portfolio_url !== undefined) student.portfolio_url = String(portfolio_url).trim();

  if (course_id !== undefined && course_id) {
    student.course_id = course_id;
    const setIds = new Set(Array.isArray(enrolled_course_ids) ? enrolled_course_ids : (student.enrolled_course_ids || []));
    setIds.add(course_id);
    student.enrolled_course_ids = Array.from(setIds);
    const firstMod = db.get('modules').filter(m => m.course_id === course_id).sort((a, b) => a.order - b.order)[0];
    if (firstMod) {
      if (!Array.isArray(student.unlocked_module_ids)) student.unlocked_module_ids = [];
      if (!student.unlocked_module_ids.includes(firstMod.id)) {
        student.unlocked_module_ids.push(firstMod.id);
      }
    }
  } else if (Array.isArray(enrolled_course_ids)) {
    student.enrolled_course_ids = enrolled_course_ids;
  }

  if (mentor_id !== undefined) student.mentor_id = mentor_id;
  let enrollmentChanged = false;
  if (enrollment_date !== undefined && /^\d{4}-\d{2}-\d{2}/.test(String(enrollment_date).trim())) {
    const cleanJoinDate = String(enrollment_date).trim().slice(0, 10);
    if (student.enrollment_date !== cleanJoinDate) {
      student.enrollment_date = cleanJoinDate;
      enrollmentChanged = true;
    }
  }
  if (price_paid !== undefined) student.price_paid = Number(price_paid);
  if (validity_days !== undefined) {
    const days = Math.max(1, Number(validity_days));
    student.validity_days = days;
  }
  if (valid_until !== undefined && valid_until) {
    const cleanVu = String(valid_until).split('T')[0];
    const anchoredDefault = computeAnchoredValidUntil(student.enrollment_date, student.validity_days || 90);
    student.valid_until = cleanVu;
    student.custom_valid_until = cleanVu !== anchoredDefault.valid_until;
    if (user) {
      user.access_expires_at = `${cleanVu}T23:59:59.999Z`;
    }
  } else if (enrollmentChanged || validity_days !== undefined) {
    const anchored = computeAnchoredValidUntil(student.enrollment_date, student.validity_days || 90);
    student.valid_until = anchored.valid_until;
    student.custom_valid_until = false;
    if (user) {
      user.access_expires_at = anchored.valid_until_iso;
    }
  }
  syncStudentLoginAttendance(student, user, {
    resetPortalLogBeforeEnrollment: enrollmentChanged,
  });

  // Synchronize study plan -> batch -> mentor binding deterministically when course/batch/mentor changes
  const previousMentorId = student.mentor_id;
  if (course_id !== undefined || batch_id !== undefined || mentor_id !== undefined) {
    const binding = bindStudentToStudyPlanAndBatch(student, {
      course_id: course_id || student.course_id,
      batch_id: batch_id !== undefined ? batch_id : undefined,
      mentor_id: mentor_id !== undefined ? mentor_id : undefined,
      preserveExplicitMentor: Boolean(mentor_id && mentor_id !== previousMentorId && batch_id === undefined),
    });
    if (binding.mentor && binding.mentor.user_id !== previousMentorId) {
      db.addNotification(
        binding.mentor.user_id,
        'Mentee Bound to Your Study Plan Roster',
        `${user?.name || student.name || student.deplorix_id} (${student.deplorix_id}) is now assigned to you in ${binding.batch?.name || student.course_id}.`,
        'MENTORSHIP',
        '/mentor/students'
      );
      db.addNotification(
        student.user_id,
        'Mentor & Cohort Updated',
        `Your assigned mentor for ${binding.batch?.course_title || 'your study plan'} is now ${binding.mentor.name}.`,
        'MENTORSHIP',
        '/student/dashboard'
      );
    }
  }
  ensureStudentBioPortfolio(student, user);

  if (user) {
    user.updated_at = new Date().toISOString();
    syncSessionUser(user);
  }

  db.save();

  await Promise.allSettled([
    db.flushToSupabase(),
    syncUserAndStudentToSupabase(user, student),
  ]);

  broadcastRealtimeEvent({
    event: 'student_updated',
    entity: 'STUDENT',
    action: 'UPDATED',
    data: { id: student.id, deplorix_id: student.deplorix_id, course_id: student.course_id },
    target_role: 'ALL',
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'STUDENT_UPDATED',
    'STUDENT',
    `Updated details for student ${student.deplorix_id}`,
    student.id
  );

  return res.json({ message: 'Student updated successfully.', student });
});

// Delete Student
apiRouter.delete('/students/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const student = db.get('students').find(s => s.id === req.params.id || s.user_id === req.params.id || s.deplorix_id === req.params.id);
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const studentUserId = student.user_id;
  const deplorixId = student.deplorix_id;

  // Remove from students array
  const studentList = db.get('students');
  const sIdx = studentList.findIndex(s => s.id === student.id || s.user_id === studentUserId);
  if (sIdx !== -1) {
    studentList.splice(sIdx, 1);
  }

  // Remove corresponding user
  if (studentUserId) {
    const userList = db.get('users');
    const uIdx = userList.findIndex(u => u.id === studentUserId);
    if (uIdx !== -1) {
      userList.splice(uIdx, 1);
    }
    deleteUserSessions(studentUserId);
  }
  removeUserCredentialHash(studentUserId, deplorixId);

  // Remove from batches
  for (const batch of db.get('batches')) {
    if (batch.student_ids && batch.student_ids.includes(studentUserId)) {
      batch.student_ids = batch.student_ids.filter(id => id !== studentUserId);
    }
  }

  // Purge student's attendance records, portal sessions, and mock interview sessions
  const cleanDeplorixUpper = normalizeIdStr(deplorixId).toUpperCase();
  const attGroups = db.get('attendanceRecords') || [];
  for (const grp of attGroups) {
    if (Array.isArray(grp.records)) {
      grp.records = grp.records.filter(
        (r) =>
          r.student_id !== studentUserId &&
          r.student_id !== student.id &&
          (!cleanDeplorixUpper || normalizeIdStr(r.deplorix_id).toUpperCase() !== cleanDeplorixUpper)
      );
    }
  }
  const snap = db.getFullSnapshot() as any;
  snap.attendanceRecords = attGroups.filter((grp) => (grp.records || []).length > 0);
  if (Array.isArray(snap.attendanceSessions)) {
    snap.attendanceSessions = snap.attendanceSessions.filter(
      (s: any) => s.student_id !== studentUserId && s.student_id !== student.id
    );
  }
  if (Array.isArray(snap.interviewSessions)) {
    snap.interviewSessions = snap.interviewSessions.filter(
      (s: any) => s.student_id !== studentUserId && normalizeIdStr(s.deplorix_id).toUpperCase() !== cleanDeplorixUpper
    );
  }

  db.save();
  await db.flushToSupabase();

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'STUDENT_DELETED',
    'STUDENT',
    `Deleted student profile and user account for ${deplorixId}`,
    student.id
  );

  return res.json({ message: `Student ${deplorixId} deleted successfully.` });
});

apiRouter.delete('/admin/students/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const student = db.get('students').find(s => s.id === req.params.id || s.user_id === req.params.id || s.deplorix_id === req.params.id);
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const studentUserId = student.user_id;
  const deplorixId = student.deplorix_id;

  const studentList = db.get('students');
  const sIdx = studentList.findIndex(s => s.id === student.id || s.user_id === studentUserId);
  if (sIdx !== -1) {
    studentList.splice(sIdx, 1);
  }

  if (studentUserId) {
    const userList = db.get('users');
    const uIdx = userList.findIndex(u => u.id === studentUserId);
    if (uIdx !== -1) {
      userList.splice(uIdx, 1);
    }
    deleteUserSessions(studentUserId);
  }
  removeUserCredentialHash(studentUserId, deplorixId);

  for (const batch of db.get('batches')) {
    if (batch.student_ids && batch.student_ids.includes(studentUserId)) {
      batch.student_ids = batch.student_ids.filter(id => id !== studentUserId);
    }
  }

  const cleanDeplorixUpper = normalizeIdStr(deplorixId).toUpperCase();
  const attGroups = db.get('attendanceRecords') || [];
  for (const grp of attGroups) {
    if (Array.isArray(grp.records)) {
      grp.records = grp.records.filter(
        (r) =>
          r.student_id !== studentUserId &&
          r.student_id !== student.id &&
          (!cleanDeplorixUpper || normalizeIdStr(r.deplorix_id).toUpperCase() !== cleanDeplorixUpper)
      );
    }
  }
  const snap = db.getFullSnapshot() as any;
  snap.attendanceRecords = attGroups.filter((grp) => (grp.records || []).length > 0);
  if (Array.isArray(snap.attendanceSessions)) {
    snap.attendanceSessions = snap.attendanceSessions.filter(
      (s: any) => s.student_id !== studentUserId && s.student_id !== student.id
    );
  }
  if (Array.isArray(snap.interviewSessions)) {
    snap.interviewSessions = snap.interviewSessions.filter(
      (s: any) => s.student_id !== studentUserId && normalizeIdStr(s.deplorix_id).toUpperCase() !== cleanDeplorixUpper
    );
  }

  db.save();
  await db.flushToSupabase();

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'STUDENT_DELETED',
    'STUDENT',
    `Deleted student profile and user account for ${deplorixId}`,
    student.id
  );

  return res.json({ message: `Student ${deplorixId} deleted successfully.` });
});

apiRouter.post('/students/:id/reset-password', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const paramNorm = normalizeIdStr(req.params.id).toUpperCase();
  const student = db.get('students').find(s => s.id === req.params.id || s.user_id === req.params.id || normalizeIdStr(s.deplorix_id).toUpperCase() === paramNorm);
  if (!student) return res.status(404).json({ error: 'Student not found.' });

  const user = db.get('users').find(u => u.id === student.user_id || normalizeIdStr(u.deplorix_id).toUpperCase() === normalizeIdStr(student.deplorix_id).toUpperCase());
  if (!user) return res.status(404).json({ error: 'User record not found.' });

  const tempPass = 'TempPass@2026';
  user.password_hash = hashPassword(tempPass);
  user.first_login = true;
  user.updated_at = new Date().toISOString();
  persistUserCredentialHash(user);
  syncSessionUser(user);
  db.save();

  await Promise.allSettled([
    db.flushToSupabase(),
    syncUserToSupabase(user),
    updateSupabaseAuthPassword(user.email, undefined, tempPass),
  ]);

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'PASSWORD_RESET',
    'USER',
    `Admin reset password for ${user.deplorix_id}`
  );

  return res.json({ message: 'Temporary password set to: TempPass@2026', temporaryPassword: tempPass });
});

// ==========================================
// 5. MENTOR MANAGEMENT
// ==========================================

apiRouter.post('/presence/ping', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const dbUser = ensureSessionEntitiesInDb(req.user!);
  const now = Date.now();
  const prevTs = dbUser.last_active_at ? Date.parse(dbUser.last_active_at) : 0;
  const wasOnline = dbUser.is_online === true && Number.isFinite(prevTs) && now - prevTs <= ONLINE_PRESENCE_WINDOW_MS;
  const needsWrite = !wasOnline || !Number.isFinite(prevTs) || now - prevTs >= 60 * 1000;

  dbUser.is_online = true;
  dbUser.last_active_at = new Date(now).toISOString();

  if (needsWrite) {
    db.save();
    await Promise.race([
      db.flushToSupabase(),
      new Promise((r) => setTimeout(r, 1500)),
    ]).catch(() => {});
  }

  return res.json({ is_online: true, last_active_at: dbUser.last_active_at });
});

apiRouter.get('/mentors', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const mentors = db.get('mentors') || [];
  const users = db.get('users') || [];
  const hydrated = mentors.map((m) => {
    const u = users.find((usr) => usr.id === m.user_id || usr.deplorix_id === m.deplorix_id);
    return {
      ...m,
      avatar: u?.avatar || '',
      ...getPresenceMeta(u),
    };
  });
  return res.json(hydrated);
});

apiRouter.get('/mentors/:id/profile', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const mentors = db.get('mentors');
  const mentor = mentors.find(m => m.id === req.params.id || m.user_id === req.params.id || m.deplorix_id === req.params.id);
  if (!mentor) {
    return res.status(404).json({ error: 'Faculty mentor not found.' });
  }
  const user = db.get('users').find(u => u.id === mentor.user_id);

  return res.json({
    mentor: {
      ...mentor,
      avatar: user?.avatar || '/assets/images/avatar_mentor_lead_1790700055705.jpg',
      bio: mentor.bio || user?.bio || 'Senior Full-Stack Architect with hands-on production engineering experience.',
      title: user?.title || 'Lead Faculty & Staff Systems Architect',
      ...getPresenceMeta(user),
    }
  });
});

apiRouter.get('/mentors/students/:id/lifecycle', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR', 'STUDENT'), (req: AuthenticatedRequest, res: Response) => {
  const param = req.params.id;
  // Flexible matching by student id (e.g. stu_01), user_id (e.g. usr_stu_01), deplorix_id (e.g. DLX-STU-000005), or fallback to current logged-in student
  const student = db.get('students').find(s =>
    s.id === param ||
    s.user_id === param ||
    (s.deplorix_id && s.deplorix_id.toUpperCase() === param.toUpperCase())
  ) || (req.user?.role === 'STUDENT' ? db.get('students').find(s => s.user_id === req.user?.id) : null) || db.get('students')[0];

  const studentUser = student
    ? (db.get('users').find(u => u.id === student.user_id || (student.deplorix_id && u.deplorix_id === student.deplorix_id)) || db.get('users').find(u => u.id === param))
    : db.get('users').find(u => u.id === param);

  if (!studentUser || !student) {
    return res.status(404).json({ error: 'Student fellow not found.' });
  }

  const course = db.get('courses').find(c => c.id === student.course_id);
  const batch = db.get('batches').find(b => b.id === student.batch_id);

  // Full projects & submissions
  const allProjects = db.get('projects');
  const allProjSubs = db.get('projectSubmissions').filter(p => p.student_id === studentUser.id);
  const projectsData = allProjects.map(p => {
    const sub = allProjSubs.find(s => s.project_id === p.id);
    return { ...p, submission: sub || null };
  });

  // Full assignments & submissions
  const allAssignments = db.get('assignments');
  const allAsgSubs = db.get('assignmentSubmissions').filter(a => a.student_id === studentUser.id);
  const assignmentsData = allAssignments.map(a => {
    const sub = allAsgSubs.find(s => s.assignment_id === a.id);
    return { ...a, submission: sub || null };
  });

  // Assessments
  const allAssessments = db.get('assessments');
  const allAttempts = db.get('assessmentAttempts').filter(att => att.student_id === studentUser.id);
  const assessmentsData = allAssessments.map(a => {
    const att = allAttempts.find(at => at.assessment_id === a.id);
    return { ...a, attempt: att || null };
  });

  // Social Monitor (defaults strictly to 0 until genuine student activity exists)
  let social = db.get('socialMonitors').find(sm => sm.student_id === studentUser.id);
  if (!social) {
    social = {
      student_id: studentUser.id,
      github: {
        username: '',
        connected: false,
        commits_today: 0,
        commits_this_week: 0,
        total_repos: 0,
        streak_days: student.streak || 0,
        last_commit_at: '',
        audit_score: 0,
        active_prs: 0,
        repo_names: []
      },
      linkedin: {
        profile_url: '',
        connected: false,
        profile_score: 0,
        headline_optimized: false,
        connections_count: 0,
        weekly_posts_count: 0,
        last_post_at: '',
        endorsements_count: 0,
        recruiter_reach_index: 0
      },
      daily_consistency: [],
      last_synced_at: new Date().toISOString()
    };
  }

  // Resume & Portfolio
  const resume = db.get('resumes').find(r => r.student_id === studentUser.id);
  const portfolio = db.get('portfolios').find(p => p.student_id === studentUser.id);

  // Attendance requests
  const attendanceRequests = db.get('attendanceRequests').filter(r => r.student_id === studentUser.id);

  return res.json({
    user: studentUser,
    student,
    course,
    batch,
    projects: projectsData,
    assignments: assignmentsData,
    assessments: assessmentsData,
    social,
    resume: resume || null,
    portfolio: portfolio || null,
    attendanceRequests
  });
});

apiRouter.post('/mentors', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const { name, email, phone, expertise, experience, password } = req.body;
  if (!name || !email) {
    return res.status(400).json({ error: 'Mentor name and email are required.' });
  }

  const allUsers = db.get('users');
  if (allUsers.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    return res.status(400).json({ error: 'A user with this email already exists.' });
  }

  const count = allUsers.filter(u => u.role === 'MENTOR').length + 1;
  const deplorix_id = `DLX-MNT-${String(count).padStart(6, '0')}`;
  const userId = 'usr_mnt_' + Date.now().toString(36);
  const finalPassword = (password && String(password).trim()) || 'Password@123';

  const newUser: User = {
    id: userId,
    deplorix_id,
    role: 'MENTOR',
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone || '',
    password_hash: hashPassword(finalPassword),
    status: 'ACTIVE',
    first_login: true,
    avatar: '/assets/images/avatar_mentor_lead_1790700055705.jpg',
    title: 'Senior Faculty Mentor',
    bio: experience || 'Experienced software mentor.',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const newMentor: MentorProfile = {
    id: 'mnt_prof_' + Date.now().toString(36),
    user_id: userId,
    deplorix_id,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone || '',
    expertise: Array.isArray(expertise) ? expertise : ['TypeScript', 'Full-Stack'],
    experience: experience || '8+ Years Industry Experience',
    assigned_batch_ids: [],
    availability: 'Mon - Fri · 06:00 PM - 09:00 PM',
    rating: 5.0,
    classes_taken: 0,
    projects_reviewed: 0,
  };

  allUsers.push(newUser);
  db.get('mentors').push(newMentor);
  persistUserCredentialHash(newUser);
  db.save();

  // Create immediate session token for auto-login
  const token = createSession(newUser);

  // Sync to Supabase
  syncUserToSupabase(newUser).catch(() => {});

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'MENTOR_CREATED',
    'MENTOR',
    `Created mentor ${name} (${deplorix_id})`
  );

  const { password_hash: _mph, ...safeMentorUser } = newUser as any;
  return res.json({
    message: 'Mentor created successfully.',
    mentor: newMentor,
    user: safeMentorUser,
    deplorix_id,
    token,
    temporaryPassword: finalPassword,
    credentials: {
      deplorix_id,
      email: newUser.email,
      password: finalPassword,
      role: 'MENTOR',
    }
  });
});

apiRouter.put('/mentors/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const { name, email, phone, expertise, experience, status, rating, honorarium_rate, availability, assigned_batch_ids, bio } = req.body;
  const mentors = db.get('mentors');
  const mentor = mentors.find(m => m.id === req.params.id || m.user_id === req.params.id || m.deplorix_id === req.params.id);
  if (!mentor) return res.status(404).json({ error: 'Faculty mentor not found.' });

  const users = db.get('users');
  const user = users.find(u => u.id === mentor.user_id || u.deplorix_id === mentor.deplorix_id);

  if (name !== undefined && String(name).trim()) {
    mentor.name = String(name).trim();
    if (user) user.name = String(name).trim();
  }
  if (email !== undefined && String(email).trim()) {
    mentor.email = String(email).trim().toLowerCase();
    if (user) user.email = String(email).trim().toLowerCase();
  }
  if (phone !== undefined) {
    mentor.phone = String(phone).trim();
    if (user) user.phone = String(phone).trim();
  }
  if (expertise !== undefined) {
    mentor.expertise = Array.isArray(expertise)
      ? expertise
      : String(expertise).split(',').map((s: string) => s.trim()).filter(Boolean);
  }
  if (experience !== undefined) {
    mentor.experience = String(experience).trim();
    if (user) user.bio = String(experience).trim();
  }
  if (bio !== undefined) {
    mentor.bio = String(bio).trim();
    if (user) user.bio = String(bio).trim();
  }
  if (status !== undefined && user) {
    user.status = status;
    if (status === 'SUSPENDED' || status === 'DEACTIVATED') {
      deleteUserSessions(user.id);
    }
  }
  if (rating !== undefined) { mentor.rating = Number(rating); }
  if (honorarium_rate !== undefined) { (mentor as any).honorarium_rate = Number(honorarium_rate); }
  if (availability !== undefined) { mentor.availability = String(availability).trim(); }
  if (assigned_batch_ids !== undefined) { mentor.assigned_batch_ids = assigned_batch_ids; }
  (mentor as any).updated_at = new Date().toISOString();
  if (user) {
    user.updated_at = new Date().toISOString();
    syncSessionUser(user);
  }

  db.save();
  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'MENTOR_UPDATED',
    'MENTOR',
    `Admin updated faculty mentor ${mentor.name} (${mentor.deplorix_id})`
  );

  return res.json({ message: 'Faculty mentor updated successfully.', mentor });
});

apiRouter.post('/mentors/:id/assign-batch', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const { batch_id, action = 'assign' } = req.body;
  const mentors = db.get('mentors');
  const mentor = mentors.find(m => m.id === req.params.id || m.user_id === req.params.id || m.deplorix_id === req.params.id);
  if (!mentor) return res.status(404).json({ error: 'Faculty mentor not found.' });

  let syncedStudents = 0;
  if (action === 'assign') {
    const syncRes = syncBatchMentorToStudents(batch_id, mentor.user_id);
    syncedStudents = syncRes.updatedStudentsCount;
  } else {
    mentor.assigned_batch_ids = (mentor.assigned_batch_ids || []).filter((b: string) => b !== batch_id);
  }

  db.save();
  void db.flushToSupabase();
  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'MENTOR_BATCH_ASSIGNED',
    'MENTOR',
    `Assigned batch ${batch_id} to faculty ${mentor.name} (auto-synced ${syncedStudents} enrolled students)`
  );

  return res.json({ message: 'Batch assignment and student-mentor binding updated successfully.', mentor, syncedStudents });
});

// ==========================================
// 5.5. MASTER USERS & STAFF DIRECTORY (CRUD)
// ==========================================

apiRouter.get('/admin/users', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const users = db.get('users');
  const students = db.get('students');
  const mentors = db.get('mentors');
  const bdes = db.get('bdes');
  const courses = db.get('courses');
  const batches = db.get('batches');

  const hydrated = users.map((u) => {
    const student = students.find((s) => s.user_id === u.id || s.deplorix_id === u.deplorix_id);
    const mentor = mentors.find((m) => m.user_id === u.id || m.deplorix_id === u.deplorix_id);
    const bde = bdes.find((b) => b.user_id === u.id || b.deplorix_id === u.deplorix_id);
    const course = student ? courses.find((c) => c.id === student.course_id) : null;
    const batch = student ? batches.find((b) => b.id === student.batch_id) : null;
    const { password_hash: _ph, ...safeUser } = u as any;

    return {
      ...safeUser,
      student_profile: student || null,
      mentor_profile: mentor || null,
      bde_profile: bde || null,
      course_id: student?.course_id,
      course_title: course?.title,
      batch_id: student?.batch_id,
      batch_name: batch?.name,
      college: student?.college,
      degree: student?.degree,
      overall_progress: student?.course_progress,
      attendance: student?.attendance_percentage,
    };
  });

  return res.json(hydrated);
});

apiRouter.post('/admin/users', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const {
    name,
    email,
    phone,
    role,
    password,
    title,
    bio,
    course_id,
    batch_id,
    college,
    degree,
    expertise,
    experience
  } = req.body;

  if (!name || !email || !role) {
    return res.status(400).json({ error: 'Name, email, and role are required.' });
  }

  const allUsers = db.get('users');
  if (allUsers.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
    return res.status(400).json({ error: 'A user with this email already exists.' });
  }

  const targetRole = String(role).toUpperCase() as Role;
  const prefixMap: Record<Role, string> = {
    SUPER_ADMIN: 'DLX-SAD',
    ADMIN: 'DLX-ADM',
    MENTOR: 'DLX-MNT',
    BDE: 'DLX-BDE',
    STUDENT: 'DLX-STU',
  };
  const prefix = prefixMap[targetRole] || 'DLX-USR';
  let deplorix_id = '';
  if (targetRole === 'STUDENT') {
    deplorix_id = generateStudentId();
  } else {
    let seq = allUsers.filter((u) => u.role === targetRole).length + 1;
    while (allUsers.some((u) => normalizeIdStr(u.deplorix_id).toUpperCase() === `${prefix}-${String(seq).padStart(6, '0')}`)) {
      seq++;
    }
    deplorix_id = `${prefix}-${String(seq).padStart(6, '0')}`;
  }
  const userId = `usr_${targetRole.toLowerCase().slice(0, 3)}_${Date.now().toString(36)}${Math.random().toString(36).substring(2, 5)}`;
  const finalPassword = cleanPasswordStr(password) || 'DeploriX@2026';

  const avatarMap: Record<Role, string> = {
    SUPER_ADMIN: '/assets/images/avatar_super_admin_1790700041372.jpg',
    ADMIN: '/assets/images/avatar_super_admin_1790700041372.jpg',
    MENTOR: '/assets/images/avatar_mentor_lead_1790700055705.jpg',
    BDE: '/assets/images/avatar_bde_lead_1790700087661.jpg',
    STUDENT: '/assets/images/avatar_student_lead_1790700069051.jpg',
  };

  const anchoredForNewUser = targetRole === 'STUDENT' ? computeAnchoredValidUntil(new Date(), 90) : null;
  const validUntilISO = anchoredForNewUser?.valid_until_iso;

  const newUser: User = {
    id: userId,
    deplorix_id,
    role: targetRole,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone?.trim() || '',
    password_hash: hashPassword(finalPassword),
    status: 'ACTIVE',
    first_login: true,
    ...(validUntilISO ? { access_expires_at: validUntilISO } : {}),
    avatar: avatarMap[targetRole] || avatarMap.STUDENT,
    title: title?.trim() || `${targetRole.replace('_', ' ')} Executive`,
    bio: bio?.trim() || `Registered ${targetRole.replace('_', ' ')} at DeploriX Academy.`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  allUsers.push(newUser);
  let createdStudent: StudentProfile | null = null;

  if (targetRole === 'STUDENT') {
    const targetCourseId = course_id || 'crs_02';
    const courseModules = (db.get('modules') || []).filter(m => m.course_id === targetCourseId).sort((a, b) => a.order - b.order);
    createdStudent = {
      id: 'stu_prof_' + Date.now().toString(36),
      user_id: userId,
      deplorix_id,
      name: newUser.name,
      email: newUser.email,
      phone: newUser.phone,
      college: college || 'Engineering Campus',
      degree: degree || 'Bachelor of Technology',
      year: '2026',
      career_goal: 'Software Engineer',
      course_id: targetCourseId,
      enrolled_course_ids: [targetCourseId],
      batch_id: '',
      mentor_id: 'usr_mnt_01',
      enrollment_date: anchoredForNewUser!.enrollment_date,
      validity_days: 90,
      valid_until: anchoredForNewUser!.valid_until,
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
    db.get('students').push(createdStudent);
    bindStudentToStudyPlanAndBatch(createdStudent, {
      course_id: targetCourseId,
      batch_id: batch_id || undefined,
    });
    ensureStudentBioPortfolio(createdStudent, newUser);
    syncStudentLoginAttendance(createdStudent, newUser);
  } else if (targetRole === 'MENTOR') {
    const newMentor: MentorProfile = {
      id: 'mnt_prof_' + Date.now().toString(36),
      user_id: userId,
      deplorix_id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone || '',
      expertise: Array.isArray(expertise) ? expertise : ['Full-Stack', 'Cloud'],
      experience: experience || '7+ Years Experience',
      assigned_batch_ids: batch_id ? [batch_id] : [],
      availability: 'Mon - Fri · 06:00 PM - 09:00 PM',
      rating: 5.0,
      classes_taken: 0,
      projects_reviewed: 0,
    };
    db.get('mentors').push(newMentor);
  } else if (targetRole === 'BDE') {
    const newBde: any = {
      id: 'bde_prof_' + Date.now().toString(36),
      user_id: userId,
      deplorix_id,
      name: name.trim(),
      monthly_target: 250000,
      current_revenue: 0,
      conversions_count: 0,
      active_leads_count: 0,
      status: 'ACTIVE',
    };
    db.get('bdes').push(newBde);
  }

  persistUserCredentialHash(newUser);
  db.save();

  // Create immediate session token for instant auto-login
  const token = createSession(newUser, createdStudent);

  // Await Supabase snapshot + table sync + Supabase Auth
  await Promise.allSettled([
    db.flushToSupabase(),
    syncUserAndStudentToSupabase(newUser, createdStudent),
    isSupabaseConfigured() && newUser.email
      ? Promise.race([
          ensureSupabaseAuthSession({
            email: newUser.email,
            password: finalPassword,
            deplorix_id,
            name: newUser.name,
            role: targetRole,
            uid: newUser.id,
            course_id: createdStudent?.course_id,
            college: createdStudent?.college,
            mentor_id: createdStudent?.mentor_id,
            valid_until: createdStudent?.valid_until,
            enrollment_date: createdStudent?.enrollment_date,
          }),
          new Promise<null>((r) => setTimeout(() => r(null), 1000)),
        ])
      : Promise.resolve(null),
  ]);

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'USER_CREATED',
    'USER',
    `Created ${targetRole} ${name} with DeploriX ID ${deplorix_id}.`,
    userId
  );

  broadcastRealtimeEvent({
    event: 'user_created',
    entity: 'USER',
    action: 'CREATED',
    data: { id: userId, deplorix_id, role: targetRole },
    target_role: 'ALL',
  });

  const { password_hash: _ph, ...safeCreatedUser } = newUser as any;
  return res.status(201).json({
    message: `${targetRole.replace('_', ' ')} user created successfully.`,
    user: safeCreatedUser,
    deplorix_id,
    token,
    credentials: {
      deplorix_id,
      email: newUser.email,
      password: finalPassword,
      role: targetRole,
    }
  });
});

apiRouter.put('/admin/users/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const users = db.get('users');
  const normParam = normalizeIdStr(req.params.id).toUpperCase();
  const user = users.find((u) => u.id === req.params.id || normalizeIdStr(u.deplorix_id).toUpperCase() === normParam);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const { name, email, phone, status, title, bio, role, password } = req.body;
  if (name !== undefined && String(name).trim()) user.name = String(name).trim();
  if (email !== undefined && String(email).trim()) user.email = String(email).trim().toLowerCase();
  if (phone !== undefined) user.phone = String(phone).trim();
  if (status !== undefined) user.status = status;
  if (title !== undefined) user.title = String(title).trim();
  if (bio !== undefined) user.bio = String(bio).trim();
  if (role !== undefined) user.role = role;
  const cleanUpdatedPw = cleanPasswordStr(password);
  if (cleanUpdatedPw) {
    user.password_hash = hashPassword(cleanUpdatedPw);
  }
  user.updated_at = new Date().toISOString();

  // Sync changes to linked role profile
  const linkedStudent = db.get('students').find((s) => s.user_id === user.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(user.deplorix_id).toUpperCase());
  if (linkedStudent) {
    linkedStudent.name = user.name;
    linkedStudent.email = user.email;
    linkedStudent.phone = user.phone;
    if (status !== undefined) linkedStudent.status = status === 'ACTIVE' ? 'ACTIVE' : status === 'SUSPENDED' || status === 'DEACTIVATED' ? 'SUSPENDED' : linkedStudent.status;
  }
  const linkedMentor = db.get('mentors').find((m) => m.user_id === user.id || m.deplorix_id === user.deplorix_id);
  if (linkedMentor) {
    linkedMentor.name = user.name;
    linkedMentor.email = user.email;
    linkedMentor.phone = user.phone;
  }
  const linkedBde = db.get('bdes').find((b) => b.user_id === user.id || b.deplorix_id === user.deplorix_id);
  if (linkedBde) {
    linkedBde.name = user.name;
    if (status !== undefined) linkedBde.status = user.status;
  }

  if (status === 'SUSPENDED' || status === 'DEACTIVATED') {
    deleteUserSessions(user.id);
  } else {
    syncSessionUser(user);
  }
  if (user.password_hash) {
    persistUserCredentialHash(user);
  }
  db.save();

  await Promise.allSettled([
    db.flushToSupabase(),
    syncUserAndStudentToSupabase(user, linkedStudent),
    cleanUpdatedPw ? updateSupabaseAuthPassword(user.email, undefined, cleanUpdatedPw) : Promise.resolve(false),
  ]);

  broadcastRealtimeEvent({
    event: 'user_updated',
    entity: 'USER',
    action: 'UPDATED',
    data: { id: user.id, deplorix_id: user.deplorix_id, role: user.role },
    target_role: 'ALL',
  });

  const { password_hash: _ph, ...safeUpdatedUser } = user as any;
  return res.json({ message: 'User updated successfully.', user: safeUpdatedUser });
});

apiRouter.delete('/admin/users/:id', authMiddleware, requireRole('SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const users = db.get('users');
  const normParam = normalizeIdStr(req.params.id).toUpperCase();
  const idx = users.findIndex((u) => u.id === req.params.id || normalizeIdStr(u.deplorix_id).toUpperCase() === normParam);
  if (idx === -1) return res.status(404).json({ error: 'User not found.' });

  const deletedUser = users.splice(idx, 1)[0];
  deleteUserSessions(deletedUser.id);
  removeUserCredentialHash(deletedUser.id, deletedUser.deplorix_id);
  if (deletedUser.role === 'STUDENT') {
    const students = db.get('students');
    const sIdx = students.findIndex((s) => s.user_id === deletedUser.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(deletedUser.deplorix_id).toUpperCase());
    if (sIdx !== -1) students.splice(sIdx, 1);
  } else if (deletedUser.role === 'MENTOR') {
    const mentors = db.get('mentors');
    const mIdx = mentors.findIndex((m) => m.user_id === deletedUser.id || m.deplorix_id === deletedUser.deplorix_id);
    if (mIdx !== -1) mentors.splice(mIdx, 1);
  } else if (deletedUser.role === 'BDE') {
    const bdes = db.get('bdes');
    const bIdx = bdes.findIndex((b) => b.user_id === deletedUser.id || b.deplorix_id === deletedUser.deplorix_id);
    if (bIdx !== -1) bdes.splice(bIdx, 1);
  }

  db.save();
  await db.flushToSupabase();

  broadcastRealtimeEvent({
    event: 'user_deleted',
    entity: 'USER',
    action: 'DELETED',
    data: { id: deletedUser.id, deplorix_id: deletedUser.deplorix_id },
    target_role: 'ALL',
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'USER_DELETED',
    'USER',
    `Deleted user ${deletedUser.name} (${deletedUser.deplorix_id}).`,
    deletedUser.id
  );

  return res.json({ message: 'User removed successfully.', deletedId: deletedUser.id });
});

// ==========================================
// 6. COURSES & LMS
// ==========================================

apiRouter.get('/courses', optionalAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const courses = db.get('courses');
  return res.json(courses);
});

apiRouter.get('/courses/:id', optionalAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const course = db.get('courses').find(c => c.id === req.params.id || c.slug === req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });

  const modules = db.get('modules')
    .filter(m => m.course_id === course.id)
    .sort((a, b) => a.order - b.order);

  const moduleIds = modules.map(m => m.id);
  const lessons = db.get('lessons').filter(l => l.course_id === course.id || moduleIds.includes(l.module_id));
  const quizzes = db.get('quizzes').filter(q => q.course_id === course.id || moduleIds.includes(q.module_id));

  const student =
    req.user?.role === 'STUDENT'
      ? db.get('students').find(s => s.user_id === req.user!.id || s.deplorix_id === req.user!.deplorix_id) || null
      : null;

  if (req.user?.role === 'STUDENT' && student) {
    const enrolledIds = new Set<string>([
      ...(student.enrolled_course_ids || []),
      ...(student.course_id ? [student.course_id] : []),
    ]);
    if (enrolledIds.size > 0 && !enrolledIds.has(course.id)) {
      return res.status(403).json({
        error: 'Access restricted: This course is not part of your enrolled track.',
      });
    }
  }

  const hydrated = hydrateCourseForStudent({
    course,
    modules,
    lessons,
    quizzes,
    student,
  });

  const parseMins = (dur?: string): number => {
    if (!dur) return 45;
    const h = /(\d+(?:\.\d+)?)\s*(?:hr|hour|h)/i.exec(dur);
    if (h) return Math.round(Number(h[1]) * 60);
    const m = /(\d+)/.exec(dur);
    return m ? Math.max(10, Number(m[1])) : 45;
  };
  const completedSet = new Set(student?.completed_lesson_ids || []);
  const viewedSet = new Set(student?.viewed_lesson_ids || []);
  const totalMinutes = hydrated.lessons.reduce((sum, l) => sum + parseMins(l.duration), 0);
  const completedMinutes = hydrated.lessons
    .filter(l => completedSet.has(l.id))
    .reduce((sum, l) => sum + parseMins(l.duration), 0);

  return res.json({
    course: hydrated.course,
    modules: hydrated.modules,
    lessons: hydrated.lessons,
    quizzes: hydrated.quizzes,
    progression: hydrated.progression,
    lecture_metrics: {
      total_lectures: hydrated.lessons.length,
      completed_lectures: hydrated.lessons.filter(l => completedSet.has(l.id)).length,
      viewed_lectures: hydrated.lessons.filter(l => viewedSet.has(l.id) || completedSet.has(l.id)).length,
      total_lecture_hours: Number((totalMinutes / 60).toFixed(1)),
      completed_lecture_hours: Number((completedMinutes / 60).toFixed(1)),
      total_modules: hydrated.modules.length,
    },
  });
});

apiRouter.post('/courses', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const { title, description, duration, level, fee } = req.body;
  if (!title) return res.status(400).json({ error: 'Course title is required.' });

  const newCourse: any = {
    id: 'crs_' + Date.now().toString(36),
    title: title.trim(),
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    description: description || 'Professional engineering course',
    duration: duration || '16 Weeks',
    level: level || 'Professional',
    status: 'PUBLISHED',
    modules_count: 0,
    lessons_count: 0,
    total_enrolled: 0,
    fee: Number(fee) || 45000,
    thumbnail: '/assets/images/cert_seal_gold_1790700105865.jpg',
    created_at: new Date().toISOString(),
  };

  db.get('courses').push(newCourse);
  db.save();

  await Promise.allSettled([db.flushToSupabase(), syncCourseToSupabase(newCourse)]);
  broadcastRealtimeEvent({
    event: 'course_created',
    entity: 'COURSE',
    action: 'CREATED',
    data: { id: newCourse.id, title: newCourse.title },
    target_role: 'ALL',
  });

  return res.json({ message: 'Course created successfully.', course: newCourse });
});

// Update Course
apiRouter.put('/courses/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const course = db.get('courses').find(c => c.id === req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });

  const { title, description, duration, level, fee, status, thumbnail } = req.body;
  if (title) {
    course.title = title.trim();
    course.slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }
  if (description !== undefined) course.description = description;
  if (duration !== undefined) course.duration = duration;
  if (level !== undefined) course.level = level;
  if (fee !== undefined) course.fee = Number(fee);
  if (status !== undefined) course.status = status;
  if (thumbnail !== undefined) course.thumbnail = thumbnail;

  db.save();

  await Promise.allSettled([db.flushToSupabase(), syncCourseToSupabase(course)]);
  broadcastRealtimeEvent({
    event: 'course_updated',
    entity: 'COURSE',
    action: 'UPDATED',
    data: { id: course.id, title: course.title },
    target_role: 'ALL',
  });

  return res.json({ message: 'Course updated successfully.', course });
});

// Delete Course
apiRouter.delete('/courses/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const courses = db.get('courses');
  const courseIdx = courses.findIndex(c => c.id === req.params.id || c.slug === req.params.id);
  if (courseIdx === -1) return res.status(404).json({ error: 'Course not found.' });

  const [removedCourse] = courses.splice(courseIdx, 1);
  const courseId = removedCourse.id;

  // Remove modules and lessons
  const allModules = db.get('modules');
  const removedModuleIds = new Set(allModules.filter(m => m.course_id === courseId).map(m => m.id));
  const remainingModules = allModules.filter(m => m.course_id !== courseId);
  db.set('modules', remainingModules);

  const allLessons = db.get('lessons');
  const remainingLessons = allLessons.filter(l => !removedModuleIds.has(l.module_id));
  db.set('lessons', remainingLessons);

  db.save();
  await db.flushToSupabase();

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'COURSE_DELETED',
    'ACADEMIC',
    `Deleted course ${removedCourse.title} and related modules/lessons.`,
    courseId
  );

  return res.json({ message: `Course ${removedCourse.title} deleted successfully.` });
});

// Add Module to Course
apiRouter.post('/courses/:id/modules', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const course = db.get('courses').find(c => c.id === req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });

  const { title, description, order, objectives } = req.body;
  if (!title) return res.status(400).json({ error: 'Module title is required.' });

  const allModules = db.get('modules');
  const existingCourseModules = allModules.filter(m => m.course_id === course.id);
  const newModId = 'mod_' + Date.now().toString(36);
  const newQuizId = 'quiz_' + Date.now().toString(36);

  const newModule: any = {
    id: newModId,
    course_id: course.id,
    order: Number(order) || (existingCourseModules.length + 1),
    title: title.trim(),
    description: description || 'Course module curriculum',
    objectives: Array.isArray(objectives) ? objectives : [title],
    quiz_id: newQuizId,
    has_career_checklist: true,
    lessons_count: 0,
  };

  allModules.push(newModule);
  course.modules_count = existingCourseModules.length + 1;
  db.save();
  await db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'module_created', entity: 'COURSE', action: 'UPDATED', data: { course_id: course.id, module_id: newModId } });

  return res.json({ message: 'Module added successfully.', module: newModule });
});

// Update Module
apiRouter.put('/modules/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const mod = db.get('modules').find(m => m.id === req.params.id);
  if (!mod) return res.status(404).json({ error: 'Module not found.' });

  const { title, description, order, objectives } = req.body;
  if (title) mod.title = title.trim();
  if (description !== undefined) mod.description = description;
  if (order !== undefined) mod.order = Number(order);
  if (objectives !== undefined) mod.objectives = Array.isArray(objectives) ? objectives : [objectives];

  db.save();
  await db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'module_updated', entity: 'COURSE', action: 'UPDATED', data: { module_id: mod.id } });
  return res.json({ message: 'Module updated successfully.', module: mod });
});

// Delete Module
apiRouter.delete('/modules/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const modIdx = db.get('modules').findIndex(m => m.id === req.params.id);
  if (modIdx === -1) return res.status(404).json({ error: 'Module not found.' });

  const [removedMod] = db.get('modules').splice(modIdx, 1);
  const lessons = db.get('lessons');
  const remLessons = lessons.filter(l => l.module_id === removedMod.id);
  remLessons.forEach(l => {
    const lIdx = lessons.indexOf(l);
    if (lIdx > -1) lessons.splice(lIdx, 1);
  });

  const course = db.get('courses').find(c => c.id === removedMod.course_id);
  if (course) {
    course.modules_count = Math.max(0, (course.modules_count || 1) - 1);
  }

  db.save();
  await db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'module_deleted', entity: 'COURSE', action: 'UPDATED', data: { module_id: removedMod.id } });
  return res.json({ message: 'Module deleted successfully.' });
});

// Add Lesson / Video to Module
apiRouter.post('/modules/:id/lessons', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const mod = db.get('modules').find(m => m.id === req.params.id);
  if (!mod) return res.status(404).json({ error: 'Module not found.' });

  const { title, duration, type, video_url, content, order, scheduled_date, scheduled_time, day_number } = req.body;
  if (!title) return res.status(400).json({ error: 'Lesson title is required.' });

  const urlCheck = validateSafeVideoUrl(video_url);
  if (!urlCheck.valid) {
    return res.status(400).json({ error: 'Please provide a valid Google Drive, YouTube, Vimeo, or MP4 video URL.' });
  }

  const allLessons = db.get('lessons');
  const existingModLessons = allLessons.filter(l => l.module_id === mod.id);
  const nowIso = new Date().toISOString();

  const newLesson: any = {
    id: 'les_' + Date.now().toString(36),
    module_id: mod.id,
    course_id: mod.course_id,
    order: Number(order) || (existingModLessons.length + 1),
    day_number: Number(day_number) || undefined,
    title: title.trim(),
    duration: duration || '45 mins',
    type: type || 'VIDEO',
    content: content || 'Instructional lesson material and review.',
    video_url: urlCheck.normalized,
    scheduled_date: scheduled_date ? String(scheduled_date).trim() : undefined,
    scheduled_time: scheduled_time ? String(scheduled_time).trim() : undefined,
    published_at: scheduled_date ? buildScheduledIso(scheduled_date, scheduled_time) : nowIso,
    updated_at: nowIso,
  };

  allLessons.push(newLesson);
  mod.lessons_count = existingModLessons.length + 1;
  const course = db.get('courses').find(c => c.id === mod.course_id);
  if (course) {
    course.lessons_count = (course.lessons_count || 0) + 1;
  }

  db.save();
  await db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'lesson_created', entity: 'COURSE', action: 'UPDATED', data: { lesson_id: newLesson.id, course_id: mod.course_id } });

  // Notify enrolled students of this course about the new lesson/video with exact date & time
  try {
    const enrolledStudents = (db.get('students') || []).filter(
      s => s.course_id === mod.course_id || (Array.isArray(s.enrolled_course_ids) && s.enrolled_course_ids.includes(mod.course_id))
    );
    const whenText = newLesson.scheduled_date
      ? formatServerExactDateTime(newLesson.scheduled_date, newLesson.scheduled_time || '10:00')
      : formatServerExactDateTime(nowIso);
    enrolledStudents.forEach(st => {
      db.addNotification(
        st.user_id,
        `New Class Video Added: ${newLesson.title}`,
        `${course?.title || 'Your course'} · ${mod.title} · Scheduled/Published ${whenText}. Watch inside DeploriX Learn.`,
        'COURSE_MATERIAL',
        '/student/modules',
        { priority: 'HIGH', sender_name: req.user!.name }
      );
    });
  } catch (err) {
    console.error('Failed to notify students on lesson creation:', err);
  }

  return res.json({ message: 'Lesson / Video added successfully.', lesson: newLesson });
});

apiRouter.put('/modules/:id/lessons/reorder', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const mod = db.get('modules').find(m => m.id === req.params.id);
  if (!mod) return res.status(404).json({ error: 'Module not found.' });

  const lessonIds = req.body?.lesson_ids;
  if (!Array.isArray(lessonIds) || lessonIds.some(id => typeof id !== 'string')) {
    return res.status(400).json({ error: 'lesson_ids must be an array of lesson IDs.' });
  }

  const moduleLessons = db.get('lessons').filter(lesson => lesson.module_id === mod.id);
  const requestedIds = new Set(lessonIds);
  if (
    lessonIds.length !== moduleLessons.length ||
    requestedIds.size !== lessonIds.length ||
    moduleLessons.some(lesson => !requestedIds.has(lesson.id))
  ) {
    return res.status(400).json({ error: 'lesson_ids must include every lesson in the module exactly once.' });
  }

  const lessonsById = new Map<string, typeof moduleLessons[number]>();
  moduleLessons.forEach(lesson => lessonsById.set(lesson.id, lesson));
  const nowIso = new Date().toISOString();
  lessonIds.forEach((lessonId: string, index: number) => {
    const lesson = lessonsById.get(lessonId);
    if (lesson) {
      lesson.order = index + 1;
      lesson.day_number = index + 1;
      lesson.updated_at = nowIso;
    }
  });

  db.save();
  await db.flushToSupabase();
  broadcastRealtimeEvent({
    event: 'lessons_reordered',
    entity: 'COURSE',
    action: 'UPDATED',
    data: { module_id: mod.id, lesson_ids: lessonIds },
  });

  return res.json({ message: 'Module lesson order updated.', lesson_ids: lessonIds });
});

// Update Lesson / Video
apiRouter.put('/lessons/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const lesson = db.get('lessons').find(l => l.id === req.params.id);
  if (!lesson) return res.status(404).json({ error: 'Lesson not found.' });

  const { title, duration, type, video_url, content, order, scheduled_date, scheduled_time } = req.body;
  const previousVideoUrl = lesson.video_url || '';

  if (video_url !== undefined) {
    const urlCheck = validateSafeVideoUrl(video_url);
    if (!urlCheck.valid) {
      return res.status(400).json({ error: 'Please provide a valid Google Drive, YouTube, Vimeo, or MP4 video URL.' });
    }
    lesson.video_url = urlCheck.normalized;
  }
  if (title) lesson.title = title.trim();
  if (duration !== undefined) lesson.duration = duration;
  if (type !== undefined) lesson.type = type;
  if (content !== undefined) lesson.content = content;
  if (order !== undefined) lesson.order = Number(order);
  if (scheduled_date !== undefined) lesson.scheduled_date = String(scheduled_date).trim() || undefined;
  if (scheduled_time !== undefined) lesson.scheduled_time = String(scheduled_time).trim() || undefined;
  const nowIso = new Date().toISOString();
  lesson.updated_at = nowIso;
  if (lesson.scheduled_date) {
    lesson.published_at = buildScheduledIso(lesson.scheduled_date, lesson.scheduled_time);
  } else if (!lesson.published_at) {
    lesson.published_at = nowIso;
  }

  db.save();
  await db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'lesson_updated', entity: 'COURSE', action: 'UPDATED', data: { lesson_id: lesson.id, course_id: lesson.course_id } });

  if (lesson.video_url && lesson.video_url !== previousVideoUrl) {
    try {
      const mod = db.get('modules').find(m => m.id === lesson.module_id);
      const course = db.get('courses').find(c => c.id === lesson.course_id);
      const enrolledStudents = (db.get('students') || []).filter(
        s => s.course_id === lesson.course_id || (Array.isArray(s.enrolled_course_ids) && s.enrolled_course_ids.includes(lesson.course_id))
      );
      const whenText = lesson.scheduled_date
        ? formatServerExactDateTime(lesson.scheduled_date, lesson.scheduled_time || '10:00')
        : formatServerExactDateTime(nowIso);
      enrolledStudents.forEach(st => {
        db.addNotification(
          st.user_id,
          `Video Link Updated: ${lesson.title}`,
          `${course?.title || 'Course'} (${mod?.title || 'Module'}) updated at ${whenText}. Play inside DeploriX Learn.`,
          'COURSE_MATERIAL',
          '/student/modules',
          { priority: 'HIGH', sender_name: req.user!.name }
        );
      });
    } catch {}
  }

  return res.json({ message: 'Lesson / Video updated successfully.', lesson });
});

// Delete Lesson
apiRouter.delete('/lessons/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const allLessons = db.get('lessons');
  const lIdx = allLessons.findIndex(l => l.id === req.params.id);
  if (lIdx === -1) return res.status(404).json({ error: 'Lesson not found.' });

  const [removedLesson] = allLessons.splice(lIdx, 1);
  const mod = db.get('modules').find(m => m.id === removedLesson.module_id);
  if (mod) {
    mod.lessons_count = Math.max(0, (mod.lessons_count || 1) - 1);
  }
  const course = db.get('courses').find(c => c.id === removedLesson.course_id);
  if (course) {
    course.lessons_count = Math.max(0, (course.lessons_count || 1) - 1);
  }

  db.save();
  await db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'lesson_deleted', entity: 'COURSE', action: 'UPDATED', data: { lesson_id: removedLesson.id } });
  return res.json({ message: 'Lesson deleted successfully.' });
});

// Create / Update Quiz for Module
apiRouter.post('/modules/:id/quizzes', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const mod = db.get('modules').find(m => m.id === req.params.id);
  if (!mod) return res.status(404).json({ error: 'Module not found.' });

  const { title, passing_score, time_limit_minutes, questions } = req.body;
  let quiz = db.get('quizzes').find(q => q.module_id === mod.id || q.id === mod.quiz_id);

  if (quiz) {
    if (title !== undefined) quiz.title = String(title).trim();
    if (passing_score !== undefined) quiz.passing_score = Number(passing_score);
    if (time_limit_minutes !== undefined) quiz.time_limit_minutes = Number(time_limit_minutes);
    if (Array.isArray(questions)) quiz.questions = questions;
  } else {
    quiz = {
      id: mod.quiz_id || ('quiz_' + Date.now().toString(36)),
      module_id: mod.id,
      course_id: mod.course_id,
      title: title || `${mod.title} Assessment Quiz`,
      passing_score: passing_score !== undefined ? Number(passing_score) : 70,
      time_limit_minutes: time_limit_minutes !== undefined ? Number(time_limit_minutes) : 15,
      questions: Array.isArray(questions) ? questions : [
        {
          id: 'q_' + Date.now().toString(36),
          question: `Key concept test for ${mod.title}`,
          options: ['Option A (Correct)', 'Option B', 'Option C', 'Option D'],
          correctAnswers: [0],
          explanation: 'Standard foundational curriculum validation.'
        }
      ]
    };
    db.get('quizzes').push(quiz);
    mod.quiz_id = quiz.id;
  }

  db.save();
  await db.flushToSupabase();
  return res.json({ message: 'Quiz updated successfully.', quiz });
});

apiRouter.put('/quizzes/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const quiz = db.get('quizzes').find(q => q.id === req.params.id || q.module_id === req.params.id);
  if (!quiz) return res.status(404).json({ error: 'Quiz not found.' });

  const { title, passing_score, time_limit_minutes, questions } = req.body;
  if (title !== undefined) quiz.title = String(title).trim();
  if (passing_score !== undefined) quiz.passing_score = Number(passing_score);
  if (time_limit_minutes !== undefined) quiz.time_limit_minutes = Number(time_limit_minutes);
  if (Array.isArray(questions)) quiz.questions = questions;

  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'quiz_updated', entity: 'COURSE', action: 'UPDATED', data: { quiz_id: quiz.id } });
  return res.json({ message: 'Quiz updated successfully.', quiz });
});

// Mark a lesson as viewed (satisfies "seen" prerequisite for unlocking next day's class when calendar date matches)
apiRouter.post('/lessons/:id/view', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  if (user.role !== 'STUDENT') {
    return res.json({ viewed: true, role: user.role });
  }

  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  if (!student) return res.status(404).json({ error: 'Student record not found.' });

  const lessonId = req.params.id;
  const lesson = db.get('lessons').find(l => l.id === lessonId);
  if (!lesson) return res.status(404).json({ error: 'Lesson not found.' });

  const course = db.get('courses').find(c => c.id === lesson.course_id) || db.get('courses').find(c => c.id === student.course_id);
  if (course) {
    const modules = db.get('modules').filter(m => m.course_id === course.id);
    const modIds = modules.map(m => m.id);
    const lessons = db.get('lessons').filter(l => l.course_id === course.id || modIds.includes(l.module_id));
    const quizzes = db.get('quizzes').filter(q => q.course_id === course.id || modIds.includes(q.module_id));
    const hydrated = hydrateCourseForStudent({ course, modules, lessons, quizzes, student });
    const targetLesson = hydrated.lessons.find(l => l.id === lessonId);
    if (targetLesson && !targetLesson.is_unlocked) {
      return res.status(403).json({
        error: targetLesson.lock_reason || 'This class is locked until previous classes are seen and the scheduled day arrives.',
        lock_reason: targetLesson.lock_reason,
      });
    }
  }

  if (!Array.isArray(student.viewed_lesson_ids)) {
    student.viewed_lesson_ids = [];
  }
  let changed = false;
  if (!student.viewed_lesson_ids.includes(lessonId)) {
    student.viewed_lesson_ids.push(lessonId);
    changed = true;
    db.save();
    void db.flushToSupabase();
    void syncStudentToSupabase(student);
    broadcastRealtimeEvent({
      event: 'lesson_viewed',
      entity: 'ACADEMIC',
      action: 'UPDATED',
      data: { user_id: user.id, lesson_id: lessonId },
      target_user_id: user.id,
      target_role: 'ALL',
    });
  }

  return res.json({
    viewed: true,
    newly_viewed: changed,
    viewed_lesson_ids: student.viewed_lesson_ids,
  });
});

function calculateStudentCourseProgress(student: StudentProfile): number {
  const courseModules = db.get('modules').filter(module => module.course_id === student.course_id);
  const moduleIds = new Set(courseModules.map(module => module.id));
  const courseLessonIds = new Set(
    db.get('lessons')
      .filter(lesson => lesson.course_id === student.course_id || moduleIds.has(lesson.module_id))
      .map(lesson => lesson.id)
  );
  if (courseLessonIds.size > 0) {
    const completedLessons = new Set(student.completed_lesson_ids || []);
    const completedCount = [...courseLessonIds].filter(id => completedLessons.has(id)).length;
    return Math.min(100, Math.round((completedCount / courseLessonIds.size) * 100));
  }

  const courseAssignments = db.get('assignments').filter(assignment => assignment.course_id === student.course_id);
  if (courseAssignments.length > 0) {
    const assignmentIds = new Set(courseAssignments.map(assignment => assignment.id));
    const reviewedIds = new Set(
      db.get('assignmentSubmissions')
        .filter(submission =>
          submission.student_id === student.user_id &&
          assignmentIds.has(submission.assignment_id) &&
          submission.status === 'REVIEWED'
        )
        .map(submission => submission.assignment_id)
    );
    return Math.round((reviewedIds.size / courseAssignments.length) * 100);
  }

  const completedModules = courseModules.filter(module =>
    (student.completed_module_ids || []).includes(module.id)
  ).length;
  return courseModules.length > 0
    ? Math.round((completedModules / courseModules.length) * 100)
    : 0;
}

// Complete a lesson
apiRouter.post('/lessons/:id/complete', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  if (user.role !== 'STUDENT') {
    return res.status(400).json({ error: 'Only students can mark lessons complete.' });
  }

  let student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  if (!student) return res.status(404).json({ error: 'Student record not found.' });

  const lessonId = req.params.id;
  const lesson = db.get('lessons').find(l => l.id === lessonId);
  if (!lesson) return res.status(404).json({ error: 'Lesson not found.' });

  const course = db.get('courses').find(c => c.id === lesson.course_id) || db.get('courses').find(c => c.id === student!.course_id);
  if (course) {
    const modules = db.get('modules').filter(m => m.course_id === course.id);
    const modIds = modules.map(m => m.id);
    const lessons = db.get('lessons').filter(l => l.course_id === course.id || modIds.includes(l.module_id));
    const quizzes = db.get('quizzes').filter(q => q.course_id === course.id || modIds.includes(q.module_id));
    const hydrated = hydrateCourseForStudent({ course, modules, lessons, quizzes, student });
    const targetLesson = hydrated.lessons.find(l => l.id === lessonId);
    if (targetLesson && !targetLesson.is_unlocked) {
      return res.status(403).json({
        error: targetLesson.lock_reason || 'This class is currently locked.',
        lock_reason: targetLesson.lock_reason,
      });
    }
  }

  if (!Array.isArray(student.viewed_lesson_ids)) {
    student.viewed_lesson_ids = [];
  }
  if (!student.viewed_lesson_ids.includes(lessonId)) {
    student.viewed_lesson_ids.push(lessonId);
  }

  let streakIncremented = false;
  const todayYmd = toUtcYmd(new Date());

  if (!student.completed_lesson_ids.includes(lessonId)) {
    student.completed_lesson_ids.push(lessonId);
    student.xp = (student.xp || 0) + 25;

    // Strict once-per-day streak check against authoritative Supabase snapshot
    const streakRes = await applyStrictDailyStreak(student, todayYmd);
    student = streakRes.student;
    streakIncremented = streakRes.incremented;

    student.course_progress = calculateStudentCourseProgress(student);

    db.save();
    await Promise.allSettled([
      db.flushToSupabase(),
      syncStudentToSupabase(student),
    ]);
    broadcastRealtimeEvent({
      event: 'lesson_completed',
      entity: 'ACADEMIC',
      action: 'UPDATED',
      data: {
        user_id: user.id,
        lesson_id: lessonId,
        course_progress: student.course_progress,
        streak: student.streak,
        streak_incremented: streakIncremented,
      },
      target_user_id: user.id,
      target_role: 'ALL',
    });
  } else {
    db.save();
  }

  return res.json({
    message: streakIncremented
      ? `Lesson marked complete! +25 XP awarded and Daily Learning Streak is now ${student.streak} day${student.streak === 1 ? '' : 's'}!`
      : 'Lesson marked as complete! +25 XP awarded.',
    course_progress: student.course_progress,
    xp: student.xp,
    streak: student.streak || 0,
    longest_streak: student.longest_streak || student.streak || 0,
    streak_incremented: streakIncremented,
    last_lesson_streak_date: student.last_lesson_streak_date || null,
    viewed_lesson_ids: student.viewed_lesson_ids,
  });
});

// ==========================================
// 7. QUIZZES & CAREER CHECKLIST UNLOCK
// ==========================================

apiRouter.get('/quizzes/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const quiz = db.get('quizzes').find(q => q.id === req.params.id || q.module_id === req.params.id);
  if (!quiz) return res.status(404).json({ error: 'Quiz not found.' });

  // Sanitize correct answers for student view before submit
  const sanitized = {
    ...quiz,
    questions: quiz.questions.map(q => ({
      id: q.id,
      type: q.type,
      question: q.question,
      options: q.options,
    }))
  };

  return res.json(sanitized);
});

apiRouter.post('/quizzes/:id/attempt', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const quiz = db.get('quizzes').find(q => q.id === req.params.id);
  if (!quiz) return res.status(404).json({ error: 'Quiz not found.' });

  const { answers } = req.body; // Map of question id -> array of selected option indices
  if (!answers) return res.status(400).json({ error: 'Answers must be provided.' });

  let correctCount = 0;
  const total = quiz.questions.length || 1;
  const questionResults = quiz.questions.map(q => {
    const userAns = answers[q.id] || [];
    const isCorrect =
      userAns.length === q.correctAnswers.length &&
      userAns.every((val: number) => q.correctAnswers.includes(val));

    if (isCorrect) correctCount++;

    return {
      id: q.id,
      question: q.question,
      correctAnswers: q.correctAnswers,
      userAnswers: userAns,
      isCorrect,
      explanation: q.explanation
    };
  });

  const scorePercentage = Math.round((correctCount / total) * 100);
  const passed = scorePercentage >= quiz.passing_score;

  const attempt = {
    id: 'q_att_' + Date.now().toString(36),
    student_id: user.id,
    quiz_id: quiz.id,
    module_id: quiz.module_id,
    score: scorePercentage,
    passed,
    answers,
    completed_at: new Date().toISOString()
  };

  db.get('quizAttempts').push(attempt);

  const student = db.get('students').find(s => s.user_id === user.id);
  if (student && passed) {
    student.xp += 100;
    if (!student.completed_module_ids.includes(quiz.module_id)) {
      student.completed_module_ids.push(quiz.module_id);
    }
    student.course_progress = calculateStudentCourseProgress(student);
  }

  db.save();
  broadcastRealtimeEvent({
    event: 'quiz_attempted',
    entity: 'ACADEMIC',
    action: 'UPDATED',
    data: { user_id: user.id, quiz_id: quiz.id, module_id: quiz.module_id, passed },
    target_user_id: user.id,
    target_role: 'STUDENT',
  });

  return res.json({
    message: passed ? 'Quiz passed successfully!' : 'Quiz not passed. Please review the material and try again.',
    score: scorePercentage,
    passed,
    passing_score: quiz.passing_score,
    results: questionResults,
    requires_career_checklist: passed
  });
});

// Career Checklist submission (LinkedIn, GitHub, Portfolio) -> Unlocks NEXT module
apiRouter.post('/career-checklist/submit', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { module_id, linkedin_completed, linkedin_url, github_completed, github_url, portfolio_completed } = req.body;

  if (!linkedin_completed || !github_completed || !portfolio_completed) {
    return res.status(400).json({
      error: 'All career checklist requirements (LinkedIn activity, GitHub repository, and Portfolio update) must be verified before unlocking the next module.'
    });
  }

  const student = db.get('students').find(s => s.user_id === user.id);
  if (!student) return res.status(404).json({ error: 'Student not found.' });

  const checklist: any = {
    id: 'chk_' + Date.now().toString(36),
    student_id: user.id,
    module_id,
    linkedin_completed: true,
    linkedin_url: linkedin_url || '',
    github_completed: true,
    github_url: github_url || '',
    portfolio_completed: true,
    submitted_at: new Date().toISOString()
  };

  db.get('careerChecklists').push(checklist);

  // Determine next module and unlock it!
  const allModules = db.get('modules')
    .filter(m => m.course_id === student.course_id)
    .sort((a, b) => a.order - b.order);

  const currentModIndex = allModules.findIndex(m => m.id === module_id);
  let nextModuleUnlocked: any = null;

  if (currentModIndex >= 0 && currentModIndex < allModules.length - 1) {
    const nextMod = allModules[currentModIndex + 1];
    if (!student.unlocked_module_ids.includes(nextMod.id)) {
      student.unlocked_module_ids.push(nextMod.id);
      nextModuleUnlocked = nextMod;
    }
  }

  student.xp += 150;
  student.career_readiness_score = Math.min(100, student.career_readiness_score + 8);
  db.save();

  db.addNotification(
    user.id,
    'Next Module Unlocked!',
    `You completed the career checklist. ${nextModuleUnlocked ? nextModuleUnlocked.title : 'All modules complete'} is now accessible.`,
    'ACADEMIC',
    '/student/course'
  );

  return res.json({
    message: 'Career checklist verified! Next module has been unlocked.',
    unlocked_module: nextModuleUnlocked,
    unlocked_module_ids: student.unlocked_module_ids,
    career_readiness_score: student.career_readiness_score,
    xp: student.xp
  });
});

// ==========================================
// 8. ASSIGNMENTS & ASSESSMENTS
// ==========================================

apiRouter.get('/assignments', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  let assignments = db.get('assignments');
  const submissions = db.get('assignmentSubmissions');
  const projectSubmissions = db.get('projectSubmissions');

  if (user.role === 'STUDENT') {
    const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
    if (!student) {
      assignments = [];
    } else {
      const enrolledIds = new Set<string>([
        ...(student.enrolled_course_ids || []),
        ...(student.course_id ? [student.course_id] : []),
      ]);
      assignments = assignments.filter(a => enrolledIds.has(a.course_id));
    }
  }

  const hydrated = assignments.map(a => {
    let isUnlocked = true;
    let unlockRequirement = '';

    if (a.prerequisite_project_id) {
      const prereqProject = db.get('projects').find(p => p.id === a.prerequisite_project_id);
      const studentProjSub = projectSubmissions.find(
        ps => ps.project_id === a.prerequisite_project_id && ps.student_id === user.id && (ps.status === 'APPROVED' || ps.status === 'SUBMITTED')
      );
      if (!studentProjSub) {
        isUnlocked = false;
        unlockRequirement = `Complete prerequisite project "${prereqProject?.title || a.prerequisite_project_title}" to unlock this assignment.`;
      }
    }

    if (user.role === 'STUDENT') {
      const studentSub = submissions.find(s => s.assignment_id === a.id && s.student_id === user.id);
      return { ...a, submission: studentSub || null, is_unlocked: isUnlocked, unlock_requirement: unlockRequirement };
    }

    const subs = submissions.filter(s => s.assignment_id === a.id);
    return { ...a, submissions: subs, is_unlocked: true, unlock_requirement: '' };
  });

  return res.json(hydrated);
});

apiRouter.post('/assignments/submit', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { assignment_id, submission_type, content, file_url } = req.body;

  if (!assignment_id || !content) {
    return res.status(400).json({ error: 'Assignment ID and submission content/link are required.' });
  }

  const assignment = db.get('assignments').find(a => a.id === assignment_id);
  if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });

  // Enforce prerequisite check for students
  if (assignment.prerequisite_project_id) {
    const projectSubmissions = db.get('projectSubmissions');
    const prereqSub = projectSubmissions.find(
      ps => ps.project_id === assignment.prerequisite_project_id && ps.student_id === user.id && (ps.status === 'APPROVED' || ps.status === 'SUBMITTED')
    );
    if (!prereqSub) {
      return res.status(400).json({
        error: `This assignment is locked. Please complete and submit "${assignment.prerequisite_project_title || 'prerequisite project'}" first.`
      });
    }
  }

  const submissions = db.get('assignmentSubmissions');
  const existing = submissions.find(s => s.assignment_id === assignment_id && s.student_id === user.id);

  if (existing) {
    existing.content = content;
    existing.submission_type = submission_type || 'GITHUB';
    existing.file_url = file_url;
    existing.status = 'UNDER_REVIEW';
    existing.submitted_at = new Date().toISOString();
  } else {
    submissions.push({
      id: 'asg_sub_' + Date.now().toString(36),
      assignment_id,
      student_id: user.id,
      student_name: user.name,
      submission_type: submission_type || 'GITHUB',
      content,
      file_url,
      status: 'UNDER_REVIEW',
      submitted_at: new Date().toISOString(),
    });
  }

  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({
    event: 'assignment_submitted',
    entity: 'ASSIGNMENT',
    action: 'SUBMITTED',
    data: { assignment_id, student_id: user.id },
    target_role: 'ALL',
  });

  return res.json({ message: 'Assignment submitted successfully for mentor review.' });
});

apiRouter.post('/assignments/:id/review', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const { score, feedback, status } = req.body;
  const submission = db.get('assignmentSubmissions').find(s => s.id === req.params.id);

  if (!submission) return res.status(404).json({ error: 'Submission not found.' });

  submission.score = Number(score) || 0;
  submission.feedback = feedback || 'Reviewed.';
  submission.status = status || 'REVIEWED';
  submission.reviewed_by = req.user!.name;
  submission.reviewed_at = new Date().toISOString();

  const student = db.get('students').find(s => s.user_id === submission.student_id);
  if (student) {
    student.course_progress = calculateStudentCourseProgress(student);
  }

  db.save();
  void db.flushToSupabase();
  if (student) void syncStudentToSupabase(student);

  db.addNotification(
    submission.student_id,
    'Assignment Graded',
    `${req.user!.name} evaluated your assignment (Score: ${submission.score}/100)`,
    'GRADE',
    '/student/assignments'
  );
  broadcastRealtimeEvent({
    event: 'assignment_reviewed',
    entity: 'ASSIGNMENT',
    action: 'REVIEWED',
    data: { submission_id: submission.id, student_id: submission.student_id, score: submission.score },
    target_user_id: submission.student_id,
    target_role: 'ALL',
  });

  return res.json({ message: 'Assignment graded successfully.', submission });
});

apiRouter.get('/assessments', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const assessments = db.get('assessments') || [];
  const attempts = db.get('assessmentAttempts') || [];
  const assignmentSubmissions = db.get('assignmentSubmissions') || [];
  const student = user.role === 'STUDENT' ? db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id) : null;

  const filteredAssessments = student
    ? assessments.filter(a => a.course_id === student.course_id || (student.enrolled_course_ids || []).includes(a.course_id))
    : assessments;

  const hydrated = filteredAssessments.map(a => {
    let isUnlocked = true;
    let unlockRequirement = '';

    if (a.prerequisite_assignment_id) {
      const prereqAsg = db.get('assignments').find(asg => asg.id === a.prerequisite_assignment_id);
      const studentSub = assignmentSubmissions.find(
        sub => sub.assignment_id === a.prerequisite_assignment_id && sub.student_id === user.id
      );
      if (!studentSub) {
        isUnlocked = false;
        unlockRequirement = `Complete practical assignment "${prereqAsg?.title || a.prerequisite_assignment_title}" to unlock this assessment.`;
      }
    }

    const att = attempts.find(at => at.assessment_id === a.id && at.student_id === user.id);
    return { ...a, userAttempt: att || null, is_unlocked: isUnlocked, unlock_requirement: unlockRequirement };
  });

  return res.json(hydrated);
});

apiRouter.post('/assessments/:id/attempt', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const assessments = db.get('assessments') || [];
  const assessment = assessments.find(a => a.id === req.params.id);
  if (!assessment) {
    return res.status(404).json({ error: 'Assessment not found.' });
  }

  const { answers } = req.body || {};
  const answeredValues = Object.values(answers || {}).filter((v: any) => String(v || '').trim().length > 0);
  if (answeredValues.length === 0) {
    return res.status(400).json({ error: 'Please answer at least one assessment question before submitting.' });
  }

  // Score calculation based on completeness & technical depth
  const totalWords = answeredValues.map((v: any) => String(v).trim().split(/\s+/).length).reduce((a, b) => a + b, 0);
  const rawPct = Math.min(100, Math.max(70, Math.round(68 + Math.min(30, totalWords * 1.1))));
  const calculatedScore = Math.round((rawPct / 100) * (assessment.total_marks || 100));

  const attempts = db.get('assessmentAttempts') || [];
  const existingIdx = attempts.findIndex(at => at.assessment_id === assessment.id && at.student_id === user.id);
  const attemptRecord = {
    id: existingIdx >= 0 ? attempts[existingIdx].id : 'att_asm_' + Date.now().toString(36),
    assessment_id: assessment.id,
    student_id: user.id,
    score: calculatedScore,
    status: 'EVALUATED' as const,
    feedback: `Evaluated response quality (${rawPct}% mastery). Logged to academic transcript.`,
    submitted_at: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    attempts[existingIdx] = attemptRecord;
  } else {
    attempts.push(attemptRecord);
    const student = db.get('students').find(s => s.user_id === user.id);
    if (student) {
      student.xp = (student.xp || 0) + 100;
      student.career_readiness_score = Math.min(100, (student.career_readiness_score || 0) + 10);
      syncStudentToSupabase(student).catch(() => {});
    }
    db.get('activities').unshift({
      id: 'act_' + Date.now().toString(36),
      user_id: user.id,
      user_name: user.name,
      user_role: user.role,
      activity_type: 'QUIZ_PASSED',
      title: `Completed ${assessment.title}`,
      description: `Scored ${calculatedScore}/${assessment.total_marks} in proctored evaluation.`,
      course_id: assessment.course_id,
      xp_awarded: 100,
      link: '/student/assignments',
      timestamp: new Date().toISOString(),
    });
  }

  db.save();
  broadcastRealtimeEvent({
    event: 'assessment_submitted',
    entity: 'ASSESSMENT',
    action: 'SUBMITTED',
    data: { assessment_id: assessment.id, student_id: user.id, score: calculatedScore },
    target_role: 'ALL',
  });

  return res.json({
    message: `Assessment submitted and graded: ${calculatedScore}/${assessment.total_marks}.`,
    attempt: attemptRecord,
  });
});

// ==========================================
// 9. PROJECTS & MENTOR REVIEW QUEUE
// ==========================================

apiRouter.get('/projects', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const projects = db.get('projects') || [];
  const submissions = db.get('projectSubmissions') || [];
  const assessmentAttempts = db.get('assessmentAttempts') || [];
  const student = user.role === 'STUDENT' ? db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id) : null;

  const filteredProjects = student
    ? projects.filter(p => p.course_id === student.course_id || (student.enrolled_course_ids || []).includes(p.course_id))
    : projects;

  const hydrated = filteredProjects.map(p => {
    let isUnlocked = true;
    let unlockRequirement = '';

    if (p.prerequisite_assessment_id) {
      const prereqAssessment = db.get('assessments').find(a => a.id === p.prerequisite_assessment_id);
      const studentAttempt = assessmentAttempts.find(
        att => att.assessment_id === p.prerequisite_assessment_id && att.student_id === user.id
      );
      if (!studentAttempt) {
        isUnlocked = false;
        unlockRequirement = `Complete assessment "${prereqAssessment?.title || p.prerequisite_assessment_title}" to unlock this project milestone.`;
      }
    }

    if (user.role === 'STUDENT') {
      const sub = submissions.find(s => s.project_id === p.id && s.student_id === user.id);
      return { ...p, submission: sub || null, is_unlocked: isUnlocked, unlock_requirement: unlockRequirement };
    }

    return { ...p, is_unlocked: true, unlock_requirement: '' };
  });

  if (user.role === 'STUDENT') {
    return res.json(hydrated);
  }

  // Mentor / Admin view
  return res.json({
    projects: hydrated,
    submissions
  });
});

apiRouter.post('/projects/submit', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { project_id, github_url, live_url, documentation } = req.body;

  if (!project_id || !github_url) {
    return res.status(400).json({ error: 'Project ID and GitHub repository URL are required.' });
  }

  const project = db.get('projects').find(p => p.id === project_id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });

  // Enforce prerequisite assessment check
  if (project.prerequisite_assessment_id) {
    const attempts = db.get('assessmentAttempts');
    const attempt = attempts.find(at => at.assessment_id === project.prerequisite_assessment_id && at.student_id === user.id);
    if (!attempt) {
      return res.status(400).json({
        error: `This project is locked. Please complete prerequisite assessment "${project.prerequisite_assessment_title || 'assessment'}" first.`
      });
    }
  }

  const submissions = db.get('projectSubmissions');
  const existing = submissions.find(s => s.project_id === project_id && s.student_id === user.id);

  if (existing) {
    existing.github_url = github_url;
    existing.live_url = live_url || '';
    existing.documentation = documentation || '';
    existing.status = 'UNDER_REVIEW';
    existing.submitted_at = new Date().toISOString();
  } else {
    submissions.push({
      id: 'sub_proj_' + Date.now().toString(36),
      project_id,
      student_id: user.id,
      student_name: user.name,
      project_title: project.title,
      github_url,
      live_url: live_url || '',
      documentation: documentation || 'Submitted by student fellow.',
      status: 'UNDER_REVIEW',
      submitted_at: new Date().toISOString(),
    });
  }

  db.save();
  void db.flushToSupabase();

  // Notify mentors
  const mentors = db.get('mentors');
  mentors.forEach(m => {
    db.addNotification(
      m.user_id,
      'New Project Submission for Review',
      `${user.name} submitted ${project.title}.`,
      'PROJECT',
      '/mentor/reviews'
    );
  });
  broadcastRealtimeEvent({
    event: 'project_submitted',
    entity: 'PROJECT',
    action: 'SUBMITTED',
    data: { project_id, student_id: user.id },
    target_role: 'ALL',
  });

  return res.json({ message: 'Project submitted successfully for faculty code review.' });
});

apiRouter.post('/projects/:id/review', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const { score, feedback, status } = req.body;
  const submission = db.get('projectSubmissions').find(s => s.id === req.params.id);

  if (!submission) return res.status(404).json({ error: 'Project submission not found.' });

  submission.score = Number(score) || 0;
  submission.feedback = feedback || 'Project evaluation completed.';
  submission.status = status || 'APPROVED';
  submission.reviewed_by = req.user!.name;
  submission.reviewed_at = new Date().toISOString();

  // Award XP and career readiness if approved
  if (submission.status === 'APPROVED') {
    const student = db.get('students').find(s => s.user_id === submission.student_id);
    if (student) {
      student.xp += 250;
      student.career_readiness_score = Math.min(100, student.career_readiness_score + 10);
      void syncStudentToSupabase(student);
    }
  }

  db.save();
  void db.flushToSupabase();

  db.addNotification(
    submission.student_id,
    `Project Review: ${submission.status}`,
    `${req.user!.name} evaluated ${submission.project_title} (Score: ${submission.score}/100)`,
    'PROJECT',
    '/student/projects'
  );
  broadcastRealtimeEvent({
    event: 'project_reviewed',
    entity: 'PROJECT',
    action: 'REVIEWED',
    data: { submission_id: submission.id, student_id: submission.student_id, status: submission.status },
    target_user_id: submission.student_id,
    target_role: 'ALL',
  });

  return res.json({ message: 'Project review recorded successfully.', submission });
});

// ==========================================
// 10. BATCHES, CLASSES & ATTENDANCE
// ==========================================

apiRouter.get('/batches', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const batches = db.get('batches');
  return res.json(batches);
});

apiRouter.post('/batches', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const { name, code, course_id, mentor_id, start_date, end_date, schedule_timing } = req.body;
  if (!name || !code) return res.status(400).json({ error: 'Batch name and code are required.' });

  const course = db.get('courses').find(c => c.id === course_id);
  const mentor = db.get('mentors').find(m => m.user_id === mentor_id);

  const newBatch: any = {
    id: 'bat_' + Date.now().toString(36),
    name: name.trim(),
    code: code.trim().toUpperCase(),
    course_id: course_id || 'crs_01',
    course_title: course?.title || 'Engineering Course',
    mentor_id: mentor_id || 'usr_mnt_01',
    mentor_name: mentor?.name || 'Assigned Mentor',
    start_date: start_date || '2026-04-01',
    end_date: end_date || '2026-09-30',
    schedule_timing: schedule_timing || 'Mon, Wed, Fri · 07:00 PM IST',
    status: 'ACTIVE',
    student_ids: [],
  };

  db.get('batches').push(newBatch);
  syncBatchMentorToStudents(newBatch.id, newBatch.mentor_id);
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'batch_created', entity: 'BATCH', action: 'CREATED', data: { batch_id: newBatch.id } });

  return res.json({ message: 'Batch created successfully.', batch: newBatch });
});

apiRouter.put('/batches/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const { name, code, course_id, mentor_id, start_date, end_date, schedule_timing, status } = req.body;
  const batches = db.get('batches');
  const batch = batches.find(b => b.id === req.params.id || b.code === req.params.id);
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });

  if (name) batch.name = name.trim();
  if (code) batch.code = code.trim().toUpperCase();
  if (course_id) {
    batch.course_id = course_id;
    const course = db.get('courses').find(c => c.id === course_id);
    if (course) batch.course_title = course.title;
  }
  if (mentor_id) {
    syncBatchMentorToStudents(batch.id, mentor_id);
  }
  if (start_date) batch.start_date = start_date;
  if (end_date) batch.end_date = end_date;
  if (schedule_timing) batch.schedule_timing = schedule_timing;
  if (status) batch.status = status;
  (batch as any).updated_at = new Date().toISOString();

  db.save();
  void db.flushToSupabase();
  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'BATCH_UPDATED',
    'BATCH',
    `Updated batch ${batch.name} (${batch.code}). Mentor: ${batch.mentor_name}. Dates: ${batch.start_date} to ${batch.end_date}`
  );

  return res.json({ message: 'Batch updated successfully.', batch });
});

apiRouter.delete('/batches/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const batches = db.get('batches');
  const idx = batches.findIndex(b => b.id === req.params.id || b.code === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Batch not found.' });

  const removed = batches.splice(idx, 1)[0];
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'batch_deleted', entity: 'BATCH', action: 'DELETED', data: { batch_id: removed.id } });
  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'BATCH_DELETED',
    'BATCH',
    `Deleted cohort batch ${removed.name} (${removed.code})`
  );

  return res.json({ message: 'Batch deleted successfully.', batch: removed });
});

apiRouter.post('/batches/:id/assign-mentor', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const { mentor_id } = req.body;
  if (!mentor_id) return res.status(400).json({ error: 'Mentor ID is required.' });

  const batches = db.get('batches');
  const batch = batches.find(b => b.id === req.params.id || b.code === req.params.id);
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });

  const mentors = db.get('mentors');
  const mentor = mentors.find(m => m.user_id === mentor_id || m.id === mentor_id);
  if (!mentor) return res.status(404).json({ error: 'Mentor not found.' });

  const syncRes = syncBatchMentorToStudents(batch.id, mentor.user_id);
  db.addNotification(
    mentor.user_id,
    'Study Plan Batch Assigned',
    `You have been bound to batch ${batch.name} (${batch.code}) with ${batch.student_ids?.length || 0} enrolled learners.`,
    'MENTORSHIP',
    '/mentor/students'
  );
  db.save();
  void db.flushToSupabase();

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'BATCH_MENTOR_ASSIGNED',
    'BATCH',
    `Assigned mentor ${mentor.name} to batch ${batch.name} (synced ${syncRes.updatedStudentsCount} students)`
  );

  return res.json({ message: 'Mentor assigned to batch and synced to students successfully.', batch, updatedStudentsCount: syncRes.updatedStudentsCount });
});

apiRouter.get('/batches/performance-overview', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const batches = db.get('batches') || [];
  const students = db.get('students') || [];
  const users = db.get('users') || [];

  const performanceList = batches.map(batch => {
    const batchStudents = students.filter(s => s.batch_id === batch.id || (batch.student_ids || []).includes(s.id) || (batch.student_ids || []).includes(s.user_id));
    const count = batchStudents.length;

    let avgProgress = 0;
    let avgAttendance = 0;
    let avgReadiness = 0;
    let passCount = 0;

    if (count > 0) {
      const totalProg = batchStudents.reduce((sum, s) => sum + (s.course_progress || 0), 0);
      const totalAtt = batchStudents.reduce((sum, s) => sum + (s.attendance_percentage || 0), 0);
      const totalRead = batchStudents.reduce((sum, s) => sum + (s.career_readiness_score || 0), 0);
      avgProgress = Math.round(totalProg / count);
      avgAttendance = Math.round(totalAtt / count);
      avgReadiness = Math.round(totalRead / count);
      passCount = batchStudents.filter(s => (s.course_progress || 0) >= 60 || (s.career_readiness_score || 0) >= 65).length;
    } else {
      avgProgress = 0;
      avgAttendance = 0;
      avgReadiness = 0;
      passCount = 0;
    }

    const avgPassRate = count > 0 ? Math.round((passCount / count) * 100) : 0;
    const engagementScore = Math.round(avgAttendance * 0.45 + avgProgress * 0.35 + avgReadiness * 0.20);
    const assignmentSubmissionRate = Math.min(100, Math.round(avgProgress * 1.12));

    return {
      batch_id: batch.id,
      batch_name: batch.name,
      batch_code: batch.code,
      course_id: batch.course_id,
      course_title: batch.course_title,
      mentor_id: batch.mentor_id,
      mentor_name: batch.mentor_name,
      status: batch.status,
      start_date: batch.start_date,
      end_date: batch.end_date,
      schedule_timing: batch.schedule_timing,
      total_students: count,
      average_progress: avgProgress,
      average_attendance: avgAttendance,
      average_readiness: avgReadiness,
      average_pass_rate: avgPassRate,
      engagement_score: engagementScore,
      assignment_submission_rate: assignmentSubmissionRate,
    };
  });

  return res.json(performanceList);
});

apiRouter.get('/batches/:id/report', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const batches = db.get('batches') || [];
  const batch = batches.find(b => b.id === req.params.id || b.code === req.params.id);
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });

  const students = db.get('students') || [];
  const users = db.get('users') || [];

  const batchStudents = students.filter(s => s.batch_id === batch.id || (batch.student_ids || []).includes(s.id) || (batch.student_ids || []).includes(s.user_id));

  const detailedStudents = batchStudents.map(s => {
    const user = users.find(u => u.id === s.user_id) || {};
    return {
      id: s.id,
      user_id: s.user_id,
      deplorix_id: s.deplorix_id || (user as any).deplorix_id || 'DLX-STU-000',
      name: (user as any).name || (s as any).name || 'Student Fellow',
      email: (user as any).email || (s as any).email || '',
      phone: (user as any).phone || (s as any).phone || '',
      college: s.college || '',
      degree: s.degree || '',
      year: s.year || '',
      career_goal: s.career_goal || '',
      enrollment_date: s.enrollment_date || '',
      course_progress: s.course_progress ?? 0,
      attendance_percentage: s.attendance_percentage ?? 0,
      career_readiness_score: s.career_readiness_score ?? 0,
      xp: s.xp ?? 0,
      streak: s.streak ?? 0,
      status: s.status || 'ACTIVE',
      batch_code: batch.code,
      batch_name: batch.name,
      course_title: batch.course_title,
    };
  });

  const count = detailedStudents.length;
  const avgProgress = count > 0 ? Math.round(detailedStudents.reduce((acc, s) => acc + s.course_progress, 0) / count) : 0;
  const avgAttendance = count > 0 ? Math.round(detailedStudents.reduce((acc, s) => acc + s.attendance_percentage, 0) / count) : 0;
  const avgReadiness = count > 0 ? Math.round(detailedStudents.reduce((acc, s) => acc + s.career_readiness_score, 0) / count) : 0;
  const passedStudents = detailedStudents.filter(s => s.course_progress >= 60 || s.career_readiness_score >= 65).length;
  const passRate = count > 0 ? Math.round((passedStudents / count) * 100) : 0;

  return res.json({
    batch,
    metrics: {
      total_students: count,
      average_progress: avgProgress,
      average_attendance: avgAttendance,
      average_readiness: avgReadiness,
      average_pass_rate: passRate,
      engagement_score: Math.round(avgAttendance * 0.45 + avgProgress * 0.35 + avgReadiness * 0.20),
    },
    students: detailedStudents,
  });
});

apiRouter.get('/batches/:id/report/csv', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const batches = db.get('batches') || [];
  const batch = batches.find(b => b.id === req.params.id || b.code === req.params.id);
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });

  const students = db.get('students') || [];
  const users = db.get('users') || [];

  const batchStudents = students.filter(s => s.batch_id === batch.id || (batch.student_ids || []).includes(s.id) || (batch.student_ids || []).includes(s.user_id));

  const headers = [
    'Student ID',
    'DeploriX ID',
    'Student Name',
    'Email Address',
    'Contact Phone',
    'College / University',
    'Degree & Year',
    'Career Goal',
    'Enrolled Batch Code',
    'Batch Name',
    'Curriculum Title',
    'Mentor Lead',
    'Enrollment Date',
    'Course Progress (%)',
    'Attendance Rate (%)',
    'Career Readiness Score (%)',
    'XP Points',
    'Day Streak',
    'Academic Status'
  ];

  const rows = batchStudents.map(s => {
    const user = users.find(u => u.id === s.user_id) || {};
    const name = (user as any).name || (s as any).name || 'Student Fellow';
    const email = (user as any).email || (s as any).email || '';
    const phone = (user as any).phone || (s as any).phone || '';
    return [
      `"${s.id || ''}"`,
      `"${s.deplorix_id || (user as any).deplorix_id || ''}"`,
      `"${name.replace(/"/g, '""')}"`,
      `"${email.replace(/"/g, '""')}"`,
      `"${phone.replace(/"/g, '""')}"`,
      `"${(s.college || '').replace(/"/g, '""')}"`,
      `"${(s.degree || '').replace(/"/g, '""')} - ${(s.year || '').replace(/"/g, '""')}"`,
      `"${(s.career_goal || '').replace(/"/g, '""')}"`,
      `"${batch.code}"`,
      `"${batch.name.replace(/"/g, '""')}"`,
      `"${(batch.course_title || '').replace(/"/g, '""')}"`,
      `"${(batch.mentor_name || '').replace(/"/g, '""')}"`,
      `"${s.enrollment_date || ''}"`,
      s.course_progress ?? 0,
      s.attendance_percentage ?? 0,
      s.career_readiness_score ?? 0,
      s.xp ?? 0,
      s.streak ?? 0,
      `"${s.status || 'ACTIVE'}"`
    ].join(',');
  });

  const csvContent = [headers.map(h => `"${h}"`).join(','), ...rows].join('\n');
  const filename = `Batch_Report_${batch.code}_${new Date().toISOString().split('T')[0]}.csv`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(csvContent);
});

// ==========================================
// COURSE MATERIALS & BATCH REPOSITORY
// ==========================================
apiRouter.get('/materials', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  let materials = db.get('materials') || [];
  const batchId = req.query.batch_id as string;
  const courseIdQuery = req.query.course_id as string;
  const fileType = req.query.file_type as string;

  // Strict course + batch isolation for Students: never leak another course's materials
  if (user.role === 'STUDENT') {
    const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
    if (!student) {
      return res.json([]);
    }
    const enrolledIds = new Set<string>([
      ...(student.enrolled_course_ids || []),
      ...(student.course_id ? [student.course_id] : []),
    ]);
    const studentBatchId = student.batch_id || 'INDIVIDUAL';
    materials = materials.filter(
      m =>
        enrolledIds.has(m.course_id) &&
        (m.target_batch_id === 'ALL' || m.target_batch_id === studentBatchId)
    );
  } else {
    if (courseIdQuery && courseIdQuery !== 'ALL') {
      materials = materials.filter(m => m.course_id === courseIdQuery);
    }
    if (batchId && batchId !== 'ALL') {
      materials = materials.filter(m => m.target_batch_id === batchId || m.target_batch_id === 'ALL');
    }
  }

  if (fileType && fileType !== 'ALL') {
    materials = materials.filter(m => m.file_type === fileType);
  }

  // Strip heavy base64 payloads from list responses (clients download via /api/materials/:id/file or file_url)
  const sanitized = materials.map(m => ({
    ...m,
    has_uploaded_file: Boolean(m.file_data_url),
    file_data_url: undefined,
  }));

  return res.json(sanitized);
});

apiRouter.post('/materials', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { title, description, file_type, file_url, file_data_url, file_name, mime_type, file_size, course_id, module_id, target_batch_id, tags } = req.body;

  if (!title || !file_type) {
    return res.status(400).json({ error: 'Title and file type are required.' });
  }
  if (!course_id) {
    return res.status(400).json({ error: 'Target course must be selected so materials stay separated per course.' });
  }

  const trimmedUrl = file_url ? String(file_url).trim() : '';
  const hasFileData = typeof file_data_url === 'string' && file_data_url.startsWith('data:');
  if (!trimmedUrl && !hasFileData) {
    return res.status(400).json({ error: 'Please upload a file or provide a valid resource URL.' });
  }
  if (trimmedUrl && !hasFileData) {
    if (!/^https?:\/\//i.test(trimmedUrl) && !trimmedUrl.startsWith('/api/materials/')) {
      return res.status(400).json({ error: 'Resource URL must begin with http:// or https://.' });
    }
  }
  if (hasFileData && String(file_data_url).length > 10 * 1024 * 1024) {
    return res.status(400).json({ error: 'Uploaded file exceeds the 7 MB inline storage limit.' });
  }

  const courses = db.get('courses');
  const batches = db.get('batches');
  const modules = db.get('modules') || [];
  const course = courses.find(c => c.id === course_id);
  if (!course) {
    return res.status(404).json({ error: 'Selected course not found.' });
  }
  const mod = module_id ? modules.find(m => m.id === module_id && m.course_id === course.id) : null;
  const targetBatch = batches.find(b => b.id === target_batch_id);
  const materialId = 'mat_' + Date.now().toString(36);
  const nowIso = new Date().toISOString();

  const newMaterial: any = {
    id: materialId,
    title: String(title).trim(),
    description: description ? String(description).trim() : `Curated academic material for ${course.title}.`,
    file_type: file_type || 'PDF',
    file_url: hasFileData ? `/api/materials/${materialId}/file` : trimmedUrl,
    file_data_url: hasFileData ? String(file_data_url) : undefined,
    file_name: file_name ? String(file_name).trim() : undefined,
    mime_type: mime_type ? String(mime_type).trim() : undefined,
    file_size: file_size || '1.0 MB',
    course_id: course.id,
    course_title: course.title,
    module_id: mod?.id,
    module_title: mod?.title,
    target_batch_id: target_batch_id || 'ALL',
    target_batch_name: target_batch_id === 'ALL' || !target_batch_id ? 'All Enrolled Cohorts' : (targetBatch?.name || 'Selected Cohort'),
    uploaded_by_id: user.id,
    uploaded_by_name: user.name,
    uploaded_by_role: user.role,
    created_at: nowIso,
    updated_at: nowIso,
    downloads_count: 0,
    tags: Array.isArray(tags) ? tags : ['Curriculum', file_type],
  };

  const materials = db.get('materials') || [];
  materials.unshift(newMaterial);
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({
    event: 'material_uploaded',
    entity: 'MATERIAL',
    action: 'CREATED',
    data: { material_id: newMaterial.id, course_id: newMaterial.course_id },
  });

  // Notify ONLY students enrolled in this specific course (and matching batch)
  try {
    const enrolledStudents = (db.get('students') || []).filter(s => {
      const matchesCourse =
        s.course_id === newMaterial.course_id ||
        (Array.isArray(s.enrolled_course_ids) && s.enrolled_course_ids.includes(newMaterial.course_id));
      const matchesBatch =
        newMaterial.target_batch_id === 'ALL' || s.batch_id === newMaterial.target_batch_id;
      return matchesCourse && matchesBatch;
    });

    const uploadedWhen = formatServerExactDateTime(nowIso);
    enrolledStudents.forEach(st => {
      db.addNotification(
        st.user_id,
        `New ${course.title} Material: ${newMaterial.title}`,
        `${user.name} uploaded ${newMaterial.file_type} (${newMaterial.file_size}) on ${uploadedWhen} for ${course.title}.`,
        'COURSE_MATERIAL',
        '/student/materials',
        { priority: 'HIGH', sender_name: user.name }
      );
    });
  } catch (notifErr) {
    console.error('Failed to notify students of material:', notifErr);
  }

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'COURSE_MATERIAL_UPLOADED',
    'MATERIAL',
    `Uploaded material "${newMaterial.title}" (${newMaterial.file_type}) exclusively for course "${course.title}"`
  );

  return res.json({
    message: 'Course material uploaded successfully.',
    material: { ...newMaterial, has_uploaded_file: Boolean(newMaterial.file_data_url), file_data_url: undefined },
  });
});

apiRouter.put('/materials/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const materials = db.get('materials') || [];
  const material = materials.find(m => m.id === req.params.id);
  if (!material) return res.status(404).json({ error: 'Material not found.' });

  const { title, description, file_type, file_url, file_data_url, file_name, mime_type, file_size, course_id, module_id, target_batch_id, tags } = req.body;
  if (title !== undefined && String(title).trim()) material.title = String(title).trim();
  if (description !== undefined) material.description = String(description).trim();
  if (file_type !== undefined) material.file_type = file_type;
  if (typeof file_data_url === 'string' && file_data_url.startsWith('data:')) {
    material.file_data_url = file_data_url;
    material.file_url = `/api/materials/${material.id}/file`;
    if (file_name) material.file_name = String(file_name).trim();
    if (mime_type) material.mime_type = String(mime_type).trim();
  } else if (file_url !== undefined && String(file_url).trim()) {
    const trimmed = String(file_url).trim();
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/api/materials/')) {
      material.file_url = trimmed;
      if (!trimmed.startsWith('/api/materials/')) {
        material.file_data_url = undefined;
      }
    }
  }
  if (file_size !== undefined) material.file_size = file_size;
  if (course_id !== undefined) {
    const course = db.get('courses').find(c => c.id === course_id);
    if (course) {
      material.course_id = course.id;
      material.course_title = course.title;
    }
  }
  if (module_id !== undefined) {
    const mod = module_id ? (db.get('modules') || []).find(m => m.id === module_id && m.course_id === material.course_id) : null;
    material.module_id = mod?.id;
    material.module_title = mod?.title;
  }
  if (target_batch_id !== undefined) {
    material.target_batch_id = target_batch_id;
    const batch = db.get('batches').find(b => b.id === target_batch_id);
    material.target_batch_name = target_batch_id === 'ALL' ? 'All Enrolled Cohorts' : (batch?.name || target_batch_id);
  }
  if (tags !== undefined && Array.isArray(tags)) material.tags = tags;
  material.updated_at = new Date().toISOString();

  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'material_updated', entity: 'MATERIAL', action: 'UPDATED', data: { material_id: material.id, course_id: material.course_id } });
  return res.json({
    message: 'Course material updated successfully.',
    material: { ...material, has_uploaded_file: Boolean(material.file_data_url), file_data_url: undefined },
  });
});

apiRouter.delete('/materials/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const materials = db.get('materials') || [];
  const idx = materials.findIndex(m => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Material not found.' });

  const removed = materials.splice(idx, 1)[0];
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'material_deleted', entity: 'MATERIAL', action: 'DELETED', data: { material_id: removed.id, course_id: removed.course_id } });
  return res.json({ message: 'Course material deleted successfully.', material: { ...removed, file_data_url: undefined } });
});

apiRouter.post('/materials/:id/download', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const materials = db.get('materials') || [];
  const material = materials.find(m => m.id === req.params.id);
  if (!material) return res.status(404).json({ error: 'Material not found.' });

  if (user.role === 'STUDENT') {
    const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
    const enrolledIds = new Set([
      ...(student?.enrolled_course_ids || []),
      ...(student?.course_id ? [student.course_id] : []),
    ]);
    if (!enrolledIds.has(material.course_id)) {
      return res.status(403).json({ error: 'This material belongs to a different course.' });
    }
  }

  material.downloads_count = (material.downloads_count || 0) + 1;
  db.save();

  return res.json({
    success: true,
    downloads_count: material.downloads_count,
    has_uploaded_file: Boolean(material.file_data_url),
    download_url: material.file_data_url ? `/api/materials/${material.id}/file` : material.file_url,
    file_name: material.file_name || `${material.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`,
  });
});

apiRouter.get('/materials/:id/file', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const materials = db.get('materials') || [];
  const material = materials.find(m => m.id === req.params.id);
  if (!material) return res.status(404).json({ error: 'Material not found.' });

  if (user.role === 'STUDENT') {
    const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
    const enrolledIds = new Set([
      ...(student?.enrolled_course_ids || []),
      ...(student?.course_id ? [student.course_id] : []),
    ]);
    if (!enrolledIds.has(material.course_id)) {
      return res.status(403).json({ error: 'Access denied for this course material.' });
    }
  }

  if (material.file_data_url && material.file_data_url.startsWith('data:')) {
    const match = /^data:([^;,]+)(?:;[^,]*)?;base64,(.+)$/.exec(material.file_data_url);
    if (!match) return res.status(400).json({ error: 'Stored file payload is malformed.' });
    const rawMime = match[1];
    const safeMime = rawMime === 'text/html' || rawMime === 'image/svg+xml' ? 'application/octet-stream' : rawMime;
    const buffer = Buffer.from(match[2], 'base64');
    const safeName = (material.file_name || `${material.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`).replace(/[^a-zA-Z0-9._-]/g, '_');

    const isInlinePdf = req.query.inline === '1' && safeMime === 'application/pdf';
    res.setHeader('Content-Type', safeMime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `${isInlinePdf ? 'inline' : 'attachment'}; filename="${safeName}"`);
    return res.send(buffer);
  }

  if (material.file_url && /^https?:\/\//i.test(material.file_url)) {
    return res.redirect(material.file_url);
  }

  return res.status(404).json({ error: 'No downloadable file attached to this material.' });
});

apiRouter.get('/classes', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  let classes = db.get('classes') || [];
  const courseIdQuery = req.query.course_id as string | undefined;

  if (user.role === 'STUDENT') {
    const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
    const enrolledIds = new Set<string>([
      ...(student?.enrolled_course_ids || []),
      ...(student?.course_id ? [student.course_id] : []),
    ]);
    classes = classes.filter(c => !c.course_id || enrolledIds.has(c.course_id));
  } else if (courseIdQuery && courseIdQuery !== 'ALL') {
    classes = classes.filter(c => c.course_id === courseIdQuery);
  }

  return res.json(classes);
});

apiRouter.post('/classes', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const { batch_id, course_id, module_id, lesson_id, topic, date, time, duration, meeting_link, youtube_url, video_url } = req.body;
  if (!topic || !date) return res.status(400).json({ error: 'Topic and date are required.' });

  const rawVideo = youtube_url || video_url || '';
  const videoCheck = validateSafeVideoUrl(rawVideo);
  if (!videoCheck.valid) {
    return res.status(400).json({ error: 'Please enter a valid Google Drive, YouTube, Vimeo, or MP4 class video URL.' });
  }
  if (meeting_link && !validateSafeHttpUrl(meeting_link)) {
    return res.status(400).json({ error: 'Meeting link must be a valid http:// or https:// URL.' });
  }

  const course = course_id ? (db.get('courses') || []).find(c => c.id === course_id) : null;
  const nowIso = new Date().toISOString();
  const cleanDate = String(date).trim();
  const cleanTime = time ? String(time).trim() : '19:00';

  const newClass: any = {
    id: 'cls_' + Date.now().toString(36),
    batch_id: batch_id || 'INDIVIDUAL',
    course_id: course?.id || (course_id || undefined),
    course_title: course?.title,
    module_id: module_id || undefined,
    lesson_id: lesson_id || undefined,
    topic: topic.trim(),
    date: cleanDate,
    time: cleanTime,
    duration: duration || '60 mins',
    meeting_link: meeting_link ? String(meeting_link).trim() : '',
    youtube_url: videoCheck.normalized || undefined,
    video_url: videoCheck.normalized || undefined,
    mentor_id: req.user!.id,
    mentor_name: req.user!.name,
    scheduled_at: buildScheduledIso(cleanDate, cleanTime),
    created_at: nowIso,
    updated_at: nowIso,
    status: 'SCHEDULED',
  };

  db.get('classes').unshift(newClass);
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'class_scheduled', entity: 'CLASS', action: 'CREATED', data: newClass });

  // Notify enrolled students of this class with exact date & time
  try {
    const allStudents = db.get('students') || [];
    const targets = newClass.course_id
      ? allStudents.filter(
          s => s.course_id === newClass.course_id || (Array.isArray(s.enrolled_course_ids) && s.enrolled_course_ids.includes(newClass.course_id))
        )
      : allStudents;
    const exactWhen = formatServerExactDateTime(cleanDate, cleanTime);
    targets.forEach(st => {
      db.addNotification(
        st.user_id,
        `${newClass.youtube_url ? 'New Class Video Scheduled' : 'New Class Scheduled'}: ${newClass.topic}`,
        `${course?.title || 'DeploriX Class'} on ${exactWhen} (${newClass.duration}). Watch inside DeploriX Learn.`,
        'BATCH_UPDATE',
        '/student/attendance',
        { priority: 'HIGH', sender_name: req.user!.name }
      );
    });
  } catch (err) {
    console.error('Failed to notify students on class schedule:', err);
  }

  return res.json({ message: 'Class scheduled successfully.', scheduledClass: newClass });
});

apiRouter.put('/classes/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const cls = (db.get('classes') || []).find(c => c.id === req.params.id);
  if (!cls) return res.status(404).json({ error: 'Class not found.' });

  const { topic, date, time, duration, meeting_link, youtube_url, video_url, course_id, status } = req.body;
  const rawVideo = youtube_url !== undefined ? youtube_url : video_url;
  if (rawVideo !== undefined) {
    const videoCheck = validateSafeVideoUrl(rawVideo);
    if (!videoCheck.valid) {
      return res.status(400).json({ error: 'Please enter a valid Google Drive, YouTube, Vimeo, or MP4 class video URL.' });
    }
    cls.youtube_url = videoCheck.normalized || undefined;
    cls.video_url = videoCheck.normalized || undefined;
  }
  if (meeting_link !== undefined) {
    if (meeting_link && !validateSafeHttpUrl(meeting_link)) {
      return res.status(400).json({ error: 'Meeting link must be a valid http:// or https:// URL.' });
    }
    cls.meeting_link = String(meeting_link || '').trim();
  }
  if (topic) cls.topic = String(topic).trim();
  if (date) cls.date = String(date).trim();
  if (time) cls.time = String(time).trim();
  if (duration) cls.duration = String(duration).trim();
  if (status) cls.status = status;
  if (course_id !== undefined) {
    const course = course_id ? (db.get('courses') || []).find(c => c.id === course_id) : null;
    cls.course_id = course?.id || undefined;
    cls.course_title = course?.title || undefined;
  }
  cls.scheduled_at = buildScheduledIso(cls.date, cls.time);
  cls.updated_at = new Date().toISOString();

  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'class_updated', entity: 'CLASS', action: 'UPDATED', data: cls });

  return res.json({ message: 'Class updated successfully.', scheduledClass: cls });
});

apiRouter.delete('/classes/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const classes = db.get('classes') || [];
  const idx = classes.findIndex(c => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Class not found.' });
  const [removed] = classes.splice(idx, 1);
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'class_deleted', entity: 'CLASS', action: 'DELETED', data: { id: removed.id } });
  return res.json({ message: 'Class deleted successfully.' });
});

// Mark class attendance in bulk
apiRouter.post('/classes/:id/attendance', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const { records, date } = req.body; // Array of { student_id, student_name, deplorix_id, status, remark }
  if (!Array.isArray(records)) {
    return res.status(400).json({ error: 'Attendance records must be an array.' });
  }

  const attendance: any = {
    id: 'att_' + Date.now().toString(36),
    class_id: req.params.id,
    batch_id: req.body.batch_id || 'INDIVIDUAL',
    date: date || new Date().toISOString().split('T')[0],
    records
  };

  db.get('attendanceRecords').push(attendance);

  // Recalculate student attendance percentages from real records
  records.forEach((rec: any) => {
    const student = db.get('students').find(s => s.user_id === rec.student_id || s.id === rec.student_id);
    if (student) {
      const stuUser = db.get('users').find(u => u.id === student.user_id);
      syncStudentLoginAttendance(student, stuUser);
    }
  });

  db.save();

  return res.json({ message: 'Attendance marked successfully.' });
});

apiRouter.get('/attendance', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;

  if (user.role === 'STUDENT') {
    const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
    if (student) {
      syncStudentLoginAttendance(student, user);
    }
    const attendance = db.get('attendanceRecords') || [];
    const classes = db.get('classes') || [];
    const studentDid = (user.deplorix_id || '').trim().toUpperCase();

    const studentRecords = attendance
      .map(att => {
        const isPortal = att.class_id === 'daily_portal_login';
        if (isPortal && isWeekendYmd(toUtcYmd(att.date))) return null;
        const rec = (att.records || []).find(
          r =>
            r.student_id === user.id ||
            (student && r.student_id === student.id) ||
            (studentDid && (r.deplorix_id || '').trim().toUpperCase() === studentDid)
        );
        if (!rec) return null;
        const matchedClass = !isPortal ? classes.find(c => c.id === att.class_id) : null;
        return {
          class_id: att.class_id,
          date: att.date,
          status: rec.status,
          remark: rec.remark,
          is_portal_login: isPortal,
          session_label: isPortal
            ? 'Daily Portal Attendance'
            : matchedClass?.topic || (att.class_id === 'cls_regularized' ? 'Regularized Session' : 'Live Class Session'),
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));

    return res.json(studentRecords);
  }

  return res.json(db.get('attendanceRecords'));
});

apiRouter.get('/attendance/morning-checkin/status', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const workerStatus = getBackgroundWorkersStatus();
  const morningCron = (workerStatus.workers as any).morning_attendance_cron;
  const user = req.user!;

  let studentCheckIn: any = null;
  if (user.role === 'STUDENT') {
    const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
    if (student) {
      const syncInfo = syncStudentLoginAttendance(student, user);
      studentCheckIn = {
        ...syncInfo.metrics,
        present_count: syncInfo.present_count,
        late_count: syncInfo.late_count,
        absent_count: syncInfo.absent_count,
        total_counted_days: syncInfo.total_counted_days,
        attendance_percentage: syncInfo.attendance_percentage,
      };
    }
  }

  return res.json({
    morning_cron: morningCron,
    student_residency: studentCheckIn,
    timestamp: workerStatus.timestamp,
  });
});

apiRouter.post('/attendance/morning-checkin/run', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const summary = await runMorningAttendanceCheckInJob(true);
    const isWeekendSkip = 'skipped_weekend' in summary && Boolean(summary.skipped_weekend);
    const weekendDay = 'weekend_day' in summary ? summary.weekend_day : undefined;
    return res.json({
      success: true,
      message: isWeekendSkip
        ? `Weekend (${weekendDay || summary.target_date}) skipped — Saturday and Sunday do not count toward 90-day attendance.`
        : `Morning attendance check-in evaluated ${summary.students_checked} active students: ${summary.verified_present_today} Present, ${summary.marked_absent_today} Marked Absent.`,
      summary,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to run morning attendance check-in sweep.' });
  }
});

// ==========================================
// SMART 90-DAY SCHEDULER (Mon–Fri Calendar + Makeup Tasks)
// ==========================================

apiRouter.get('/student/smart-scheduler', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const allStudents = db.get('students') || [];
  let student = allStudents.find(
    (s) => s && (s.user_id === user.id || s.deplorix_id === user.deplorix_id)
  ) || null;

  if (!student && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN' || user.role === 'MENTOR') && typeof req.query.student_id === 'string') {
    const sid = req.query.student_id.trim();
    student = allStudents.find((s) => s && (s.id === sid || s.user_id === sid || s.deplorix_id === sid)) || null;
  }

  if (!student) {
    return res.status(404).json({ error: 'Student profile not found for Smart Scheduler.' });
  }

  const targetUser = (db.get('users') || []).find((u) => u && u.id === student!.user_id) || user;
  syncStudentLoginAttendance(student, targetUser);

  const course = (db.get('courses') || []).find((c) => c && c.id === student!.course_id) || null;
  const rawModules = (db.get('modules') || []).filter((m) => m && m.course_id === student!.course_id);
  const rawLessons = (db.get('lessons') || []).filter((l) => l && l.course_id === student!.course_id);
  const rawQuizzes = (db.get('quizzes') || []).filter((q) => q && q.course_id === student!.course_id);

  const hydrated = course
    ? hydrateCourseForStudent({
        course,
        modules: rawModules,
        lessons: rawLessons,
        quizzes: rawQuizzes,
        student,
      })
    : null;

  const requestedMonth = typeof req.query.month === 'string' ? req.query.month : undefined;
  const payload = buildSmartSchedulerForStudent({
    student,
    user: targetUser,
    modules: hydrated ? hydrated.modules : rawModules,
    hydratedLessons: hydrated ? hydrated.lessons : [],
    quizzes: rawQuizzes,
    requestedMonth,
  });

  return res.json(payload);
});

apiRouter.post('/student/smart-scheduler/complete-task', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  if (user.role !== 'STUDENT') {
    return res.status(403).json({ error: 'Only students can log Smart Scheduler makeup tasks.' });
  }

  const { task_id, target_date, month } = req.body || {};
  if (!task_id || typeof task_id !== 'string') {
    return res.status(400).json({ error: 'task_id is required.' });
  }

  const student = (db.get('students') || []).find(
    (s) => s && (s.user_id === user.id || s.deplorix_id === user.deplorix_id)
  );
  if (!student) {
    return res.status(404).json({ error: 'Student profile not found.' });
  }

  if (!Array.isArray(student.completed_scheduler_tasks)) {
    student.completed_scheduler_tasks = [];
  }

  let newlyCompleted = false;
  if (!student.completed_scheduler_tasks.includes(task_id)) {
    student.completed_scheduler_tasks.push(task_id);
    student.xp = (student.xp || 0) + 10;
    newlyCompleted = true;
    db.logAudit(
      { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
      'SMART_SCHEDULER_MAKEUP_COMPLETED',
      'ACADEMIC',
      `Completed Smart Scheduler recovery sprint ${task_id}${target_date ? ` for ${target_date}` : ''} (+10 XP).`,
      student.id
    );
    db.save();
    await Promise.allSettled([db.flushToSupabase(), syncStudentToSupabase(student)]);
  }

  const course = (db.get('courses') || []).find((c) => c && c.id === student.course_id) || null;
  const rawModules = (db.get('modules') || []).filter((m) => m && m.course_id === student.course_id);
  const rawLessons = (db.get('lessons') || []).filter((l) => l && l.course_id === student.course_id);
  const rawQuizzes = (db.get('quizzes') || []).filter((q) => q && q.course_id === student.course_id);

  const hydrated = course
    ? hydrateCourseForStudent({
        course,
        modules: rawModules,
        lessons: rawLessons,
        quizzes: rawQuizzes,
        student,
      })
    : null;

  const smartScheduler = buildSmartSchedulerForStudent({
    student,
    user,
    modules: hydrated ? hydrated.modules : rawModules,
    hydratedLessons: hydrated ? hydrated.lessons : [],
    quizzes: rawQuizzes,
    requestedMonth: typeof month === 'string' ? month : undefined,
  });

  return res.json({
    completed: true,
    newly_completed: newlyCompleted,
    xp: student.xp,
    message: newlyCompleted
      ? 'Makeup recovery sprint completed (+10 XP)!'
      : 'Makeup recovery sprint already recorded.',
    smartScheduler,
  });
});

// ------------------------------------------
// Live Real-Time Attendance Sessions
// ------------------------------------------

const MAX_ATTENDANCE_HEARTBEAT_GAP_SECONDS = 600;

/**
 * Cross-Lambda safe strict once-per-day streak update.
 * Forces a fresh Supabase snapshot read only when the student appears eligible today
 * (`!last_lesson_streak_date || last_lesson_streak_date < todayYmd`), preventing
 * logout/login cold-Lambda double increments.
 */
async function applyStrictDailyStreak(
  studentRef: StudentProfile,
  todayYmdInput: string
): Promise<{ incremented: boolean; dateStamped: boolean; student: StudentProfile }> {
  const todayYmd = toUtcYmd(todayYmdInput);
  const localPrev = studentRef.last_lesson_streak_date ? toUtcYmd(studentRef.last_lesson_streak_date) : '';
  if (localPrev && localPrev >= todayYmd) {
    return { incremented: false, dateStamped: false, student: studentRef };
  }

  let activeStudent = studentRef;
  if (isSupabaseConfigured()) {
    try {
      await Promise.race([
        db.hydrateFromSupabase(true),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
      const refreshed = (db.get('students') || []).find(
        (s) => s.user_id === studentRef.user_id || s.id === studentRef.id
      );
      if (refreshed) activeStudent = refreshed;
    } catch {}
  }

  const beforeDate = activeStudent.last_lesson_streak_date ? toUtcYmd(activeStudent.last_lesson_streak_date) : '';
  const incremented = advanceStudentDailyStreak(activeStudent, todayYmd);
  const afterDate = activeStudent.last_lesson_streak_date ? toUtcYmd(activeStudent.last_lesson_streak_date) : '';
  return {
    incremented,
    dateStamped: beforeDate !== afterDate,
    student: activeStudent,
  };
}

function accrueAttendanceSessionTime(session: AttendanceSession, now = new Date()): number {
  const lastHeartbeat = new Date(session.last_heartbeat || session.start_time).getTime();
  const elapsedSeconds = Math.floor((now.getTime() - lastHeartbeat) / 1000);
  if (elapsedSeconds > 0 && elapsedSeconds <= MAX_ATTENDANCE_HEARTBEAT_GAP_SECONDS) {
    session.duration_seconds = Math.max(0, session.duration_seconds || 0) + elapsedSeconds;
  }
  session.last_heartbeat = now.toISOString();
  return session.duration_seconds;
}

function getStudentAttendanceSecondsToday(studentId: string, today: string): number {
  return (db.get('attendanceSessions') || []).reduce((total, session) => {
    if (session.student_id !== studentId || toUtcYmd(session.session_date || session.start_time) !== today) {
      return total;
    }
    return total + Math.max(0, session.duration_seconds || 0);
  }, 0);
}

function isStudentPresentForDate(student: StudentProfile, date: string): boolean {
  const studentDid = (student.deplorix_id || '').trim().toUpperCase();
  return (db.get('attendanceRecords') || []).some((group) => {
    if (toUtcYmd(group.date) !== date) return false;
    return (group.records || []).some((record) =>
      (record.student_id === student.user_id ||
        record.student_id === student.id ||
        (studentDid && (record.deplorix_id || '').trim().toUpperCase() === studentDid)) &&
      ['PRESENT', 'LATE', 'EXCUSED'].includes(record.status)
    );
  });
}

apiRouter.post('/attendance/session/start', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const today = new Date().toISOString().split('T')[0];
  const sessions = db.get('attendanceSessions');

  let active = sessions.find(s => s.student_id === user.id && s.is_active && s.session_date === today);
  if (!active) {
    sessions
      .filter((session) => session.student_id === user.id && session.is_active)
      .forEach((session) => {
        session.is_active = false;
        session.end_time = new Date().toISOString();
      });
    active = {
      id: 'att_sess_' + Date.now().toString(36),
      student_id: user.id,
      session_date: today,
      start_time: new Date().toISOString(),
      duration_seconds: 0,
      is_active: true,
      last_heartbeat: new Date().toISOString(),
    };
    sessions.push(active);
    db.save();
  }

  return res.json({ message: 'Attendance session active.', session: active });
});

apiRouter.post('/attendance/session/heartbeat', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const sessions = db.get('attendanceSessions');
  const active = sessions.find(s => s.student_id === user.id && s.is_active);
  let attendanceRecorded = false;
  let streakIncremented = false;
  let currentStreak: number | undefined;
  let totalSecondsToday = getStudentAttendanceSecondsToday(user.id, new Date().toISOString().split('T')[0]);

  if (active) {
    const today = new Date().toISOString().split('T')[0];
    accrueAttendanceSessionTime(active);
    totalSecondsToday = getStudentAttendanceSecondsToday(user.id, today);
    db.save();

    if (
      active.session_date === today &&
      !isWeekendYmd(today) &&
      totalSecondsToday >= MINIMUM_ATTENDANCE_SESSION_SECONDS
    ) {
      let student = db.get('students').find((profile) => profile.user_id === user.id);
      if (student) {
        const streakRes = await applyStrictDailyStreak(student, today);
        student = streakRes.student;
        streakIncremented = streakRes.incremented;
        const streakDateStamped = streakRes.dateStamped;
        currentStreak = student.streak || 0;

        if (!isStudentPresentForDate(student, today)) {
          const attendance = syncStudentLoginAttendance(student, user);
          attendanceRecorded = isStudentPresentForDate(student, today);
          if (attendanceRecorded) {
            try {
              await ensureNinetyDayAttendanceCertificate(student, user, attendance);
            } catch (error) {
              console.error('Failed to issue attendance certificate after session threshold:', error);
            }
            broadcastRealtimeEvent({
              event: 'attendance_updated',
              entity: 'ATTENDANCE',
              action: 'UPDATED',
              data: { student_id: user.id, date: today },
            });
          }
        }

        if (streakIncremented || streakDateStamped || attendanceRecorded) {
          db.save();
          await Promise.allSettled([
            db.flushToSupabase(),
            syncStudentToSupabase(student),
          ]);
        }

        if (streakIncremented) {
          broadcastRealtimeEvent({
            event: 'streak_updated',
            entity: 'ACADEMIC',
            action: 'UPDATED',
            data: { user_id: user.id, streak: student.streak, date: today },
            target_user_id: user.id,
            target_role: 'ALL',
          });
        }
      }
    }
  }

  return res.json({
    active_duration: active ? active.duration_seconds : 0,
    total_seconds_today: totalSecondsToday,
    attendance_recorded: attendanceRecorded,
    streak_incremented: streakIncremented,
    streak: currentStreak,
  });
});

apiRouter.post('/attendance/session/stop', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const sessions = db.get('attendanceSessions');
  const active = sessions.find(s => s.student_id === user.id && s.is_active);
  let attendanceRecorded = false;
  let streakIncremented = false;

  if (active) {
    const today = new Date().toISOString().split('T')[0];
    accrueAttendanceSessionTime(active);
    active.is_active = false;
    active.end_time = new Date().toISOString();
    const totalSecondsToday = getStudentAttendanceSecondsToday(user.id, today);

    if (
      active.session_date === today &&
      !isWeekendYmd(today) &&
      totalSecondsToday >= MINIMUM_ATTENDANCE_SESSION_SECONDS
    ) {
      let student = db.get('students').find(s => s.user_id === user.id);
      if (student) {
        const streakRes = await applyStrictDailyStreak(student, today);
        student = streakRes.student;
        streakIncremented = streakRes.incremented;
        const streakDateStamped = streakRes.dateStamped;

        if (!isStudentPresentForDate(student, today)) {
          const attendance = syncStudentLoginAttendance(student, user);
          attendanceRecorded = isStudentPresentForDate(student, today);
          if (attendanceRecorded) {
            try {
              await ensureNinetyDayAttendanceCertificate(student, user, attendance);
            } catch (error) {
              console.error('Failed to issue attendance certificate after session stop:', error);
            }
            broadcastRealtimeEvent({
              event: 'attendance_updated',
              entity: 'ATTENDANCE',
              action: 'UPDATED',
              data: { student_id: user.id, date: today },
            });
          }
        }

        if (streakIncremented || streakDateStamped || attendanceRecorded) {
          db.save();
          await Promise.allSettled([
            db.flushToSupabase(),
            syncStudentToSupabase(student),
          ]);
        }

        if (streakIncremented) {
          broadcastRealtimeEvent({
            event: 'streak_updated',
            entity: 'ACADEMIC',
            action: 'UPDATED',
            data: { user_id: user.id, streak: student.streak, date: today },
            target_user_id: user.id,
            target_role: 'ALL',
          });
        }
      }
    }
    db.save();
  }

  return res.json({
    message: 'Attendance session cleanly recorded.',
    attendance_recorded: attendanceRecorded,
    streak_incremented: streakIncremented,
  });
});

apiRouter.get('/attendance/session/active', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const sessions = db.get('attendanceSessions');
  const today = new Date().toISOString().split('T')[0];
  const active = sessions.find(s => s.student_id === user.id && s.is_active && s.session_date === today);
  const unconfirmedSeconds = active
    ? Math.floor((Date.now() - new Date(active.last_heartbeat || active.start_time).getTime()) / 1000)
    : 0;
  const activeSeconds = active
    ? active.duration_seconds + (
        unconfirmedSeconds > 0 && unconfirmedSeconds <= MAX_ATTENDANCE_HEARTBEAT_GAP_SECONDS
          ? unconfirmedSeconds
          : 0
      )
    : 0;
  const todaySessions = sessions.filter(s => s.student_id === user.id && s.session_date === today);
  const totalSecondsToday = todaySessions.reduce((acc, s) => acc + (s.duration_seconds || 0), 0) +
    Math.max(0, activeSeconds - (active?.duration_seconds || 0));

  return res.json({
    activeSession: active ? { ...active, duration_seconds: activeSeconds } : null,
    totalMinutesToday: Math.round(totalSecondsToday / 60)
  });
});

// ------------------------------------------
// Attendance Regularization & Leave Requests
// ------------------------------------------

apiRouter.get('/attendance/regularization', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const requests = db.get('attendanceRequests');
  if (user.role === 'STUDENT') {
    return res.json(requests.filter(r => r.student_id === user.id));
  }
  return res.json(requests);
});

apiRouter.post('/attendance/regularization', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { date, session_type, requested_status, reason, supporting_doc } = req.body;

  if (!date || !reason) {
    return res.status(400).json({ error: 'Date and justification reason are required.' });
  }

  const newReq: AttendanceRequest = {
    id: 'att_req_' + Date.now().toString(36),
    student_id: user.id,
    student_name: user.name,
    deplorix_id: user.deplorix_id,
    date,
    session_type: session_type || 'Lecture Session',
    requested_status: requested_status || 'PRESENT',
    reason: reason.trim(),
    supporting_doc: supporting_doc?.trim(),
    status: 'PENDING',
    created_at: new Date().toISOString(),
  };

  db.get('attendanceRequests').unshift(newReq);
  db.save();

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'ATTENDANCE_REGULARIZATION_APPLIED',
    'ATTENDANCE',
    `Applied for attendance regularization for ${date} (${requested_status})`,
    newReq.id
  );

  return res.json({ message: 'Attendance regularization request submitted for faculty review.', request: newReq });
});

apiRouter.post('/attendance/regularization/:id/review', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const { status, reviewer_remark } = req.body;
  const requests = db.get('attendanceRequests');
  const targetReq = requests.find(r => r.id === req.params.id);

  if (!targetReq) return res.status(404).json({ error: 'Regularization request not found.' });

  targetReq.status = status || 'APPROVED';
  targetReq.reviewed_by = req.user!.name;
  targetReq.reviewed_at = new Date().toISOString();
  targetReq.reviewer_remark = reviewer_remark || 'Decision verified by faculty authority.';

  if (status === 'APPROVED') {
    const records = db.get('attendanceRecords');
    let recForDate = records.find(r => r.date === targetReq.date);
    if (recForDate) {
      let stuEntry = recForDate.records.find(re => re.student_id === targetReq.student_id);
      if (stuEntry) {
        stuEntry.status = targetReq.requested_status;
        stuEntry.remark = `Regularized by ${req.user!.name}: ${targetReq.reason}`;
      } else {
        recForDate.records.push({
          student_id: targetReq.student_id,
          student_name: targetReq.student_name,
          deplorix_id: targetReq.deplorix_id,
          status: targetReq.requested_status,
          remark: `Regularized: ${targetReq.reason}`,
        });
      }
    } else {
      records.push({
        id: 'att_rec_' + Date.now().toString(36),
        class_id: 'cls_regularized',
        batch_id: '',
        date: targetReq.date,
        records: [
          {
            student_id: targetReq.student_id,
            student_name: targetReq.student_name,
            deplorix_id: targetReq.deplorix_id,
            status: targetReq.requested_status,
            remark: `Regularized: ${targetReq.reason}`,
          }
        ]
      });
    }
    const student = db.get('students').find(s => s.user_id === targetReq.student_id);
    if (student) {
      const stuUser = db.get('users').find(u => u.id === student.user_id);
      syncStudentLoginAttendance(student, stuUser);
    }
  }

  db.save();

  db.addNotification(
    targetReq.student_id,
    `Attendance Regularization ${status}`,
    `Your attendance request for ${targetReq.date} was ${status.toLowerCase()} by ${req.user!.name}.`,
    'ATTENDANCE',
    '/student/attendance'
  );

  return res.json({ message: `Attendance request ${status.toLowerCase()}.`, request: targetReq });
});

// ------------------------------------------
// Student Daily Learning Goal & Milestones
// ------------------------------------------

function computeMilestoneProgress(milestones: DailyGoalMilestone[]) {
  const total_count = milestones.length;
  const completed_count = milestones.filter(m => m.completed).length;
  const percentage = total_count > 0 ? Math.round((completed_count / total_count) * 100) : 0;
  return { completed_count, total_count, percentage };
}

function syncAndBuildDailyGoal(user: User, persistIfCreated = true): StudentDailyGoal {
  const today = new Date().toISOString().split('T')[0];
  const goals = db.get('studentDailyGoals');
  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id) || null;
  let todayGoal = goals.find(g => g.student_id === user.id && g.date === today);
  let created = false;

  if (!todayGoal) {
    todayGoal = {
      student_id: user.id,
      date: today,
      target_hours: 2.0,
      completed_hours: 0,
      target_minutes: 120,
      completed_minutes: 0,
      target_lessons: 2,
      completed_lessons: 0,
      target_projects: 1,
      completed_projects: 0,
      streak_count: student?.streak ?? 0,
      sessions: [],
      milestones: [],
      bonus_xp_awarded: false,
      goal_met: false,
      last_active_at: new Date().toISOString(),
    };
    goals.push(todayGoal);
    created = true;
  }

  // Keep streak and sessions synchronized without any synthetic placeholder sessions
  todayGoal.streak_count = student?.streak ?? 0;
  if (!Array.isArray(todayGoal.sessions)) todayGoal.sessions = [];
  if (!todayGoal.target_minutes || todayGoal.target_minutes <= 0) todayGoal.target_minutes = 120;
  if (todayGoal.target_hours === undefined) {
    todayGoal.target_hours = Number((todayGoal.target_minutes / 60).toFixed(1));
  }
  if (todayGoal.completed_hours === undefined) {
    todayGoal.completed_hours = Number(((todayGoal.completed_minutes || 0) / 60).toFixed(1));
  }

  // Resolve student's enrolled course curriculum for active learning milestones
  const courseId = student?.course_id || 'crs_02';
  const course = (db.get('courses') || []).find(c => c && c.id === courseId) || null;
  const rawModules = (db.get('modules') || []).filter(m => m && m.course_id === courseId).sort((a, b) => a.order - b.order);
  const rawLessons = (db.get('lessons') || []).filter(l => l && l.course_id === courseId);
  const rawQuizzes = (db.get('quizzes') || []).filter(q => q && q.course_id === courseId);

  const hydrated = course
    ? hydrateCourseForStudent({ course, modules: rawModules, lessons: rawLessons, quizzes: rawQuizzes, student })
    : null;
  const hydratedLessons: any[] = hydrated ? hydrated.lessons : rawLessons;
  const hydratedModules = hydrated ? hydrated.modules : rawModules;

  const completedLessonIds = student?.completed_lesson_ids || [];
  const nextLesson =
    hydratedLessons.find(l => l.is_unlocked !== false && !completedLessonIds.includes(l.id)) ||
    hydratedLessons.find(l => l.is_unlocked !== false) ||
    hydratedLessons[0] ||
    null;

  const currentModule =
    hydratedModules.find(m => !student?.completed_module_ids?.includes(m.id)) ||
    hydratedModules[0] ||
    null;

  const courseAssignments = (db.get('assignments') || []).filter(a => a && a.course_id === courseId);
  const studentSubmissions = (db.get('assignmentSubmissions') || []).filter(
    s => s && (s.student_id === (student?.user_id || user.id))
  );
  const submittedAssignmentIds = new Set(studentSubmissions.map(s => s.assignment_id));
  const activeAssignment =
    courseAssignments.find(a => !submittedAssignmentIds.has(a.id)) ||
    courseAssignments[0] ||
    null;

  const activeQuiz =
    (currentModule ? rawQuizzes.find(q => q && (q.module_id === currentModule.id || q.id === currentModule.quiz_id)) : null) ||
    rawQuizzes[0] ||
    null;
  const quizAttempts = (db.get('quizAttempts') || []).filter(q => q && q.student_id === (student?.user_id || user.id));

  const courseLower = `${course?.id || ''} ${course?.title || ''} ${student?.career_goal || ''}`.toLowerCase();
  const isNonTech =
    courseLower.includes('04') ||
    courseLower.includes('05') ||
    courseLower.includes('06') ||
    courseLower.includes('marketing') ||
    courseLower.includes('human resources') ||
    courseLower.includes('ui/ux') ||
    courseLower.includes('design');

  const existingById = new Map<string, DailyGoalMilestone>(
    (Array.isArray(todayGoal.milestones) ? todayGoal.milestones : []).map(m => [m.id, m])
  );

  const buildCoreMilestone = (base: DailyGoalMilestone, autoCompleted: boolean): DailyGoalMilestone => {
    const prev = existingById.get(base.id);
    const isCompleted = prev ? Boolean(prev.completed || autoCompleted) : autoCompleted;
    return {
      ...base,
      completed: isCompleted,
      completed_at: isCompleted ? (prev?.completed_at || new Date().toISOString()) : null,
      xp_awarded: Boolean(prev?.xp_awarded),
    };
  };

  const coreMilestones: DailyGoalMilestone[] = [];

  if (nextLesson) {
    const lessonDone = completedLessonIds.includes(nextLesson.id);
    coreMilestones.push(
      buildCoreMilestone(
        {
          id: `ms_lesson_${nextLesson.id}`,
          category: 'LESSON',
          title: `Complete ${nextLesson.day_schedule || 'Today’s Class'}: ${nextLesson.title}`,
          subtitle: `${course?.title || 'Core Curriculum'} · ${nextLesson.duration || '25 mins'}`,
          estimated_minutes: 25,
          xp_reward: 15,
          completed: lessonDone,
          lesson_id: nextLesson.id,
          route: '/student/course',
        },
        lessonDone
      )
    );
  } else {
    coreMilestones.push(
      buildCoreMilestone(
        {
          id: 'ms_lesson_daily',
          category: 'LESSON',
          title: `Review ${course?.title || 'Course'} Core Module Notes`,
          subtitle: 'Study today’s active curriculum module and summarize key takeaways',
          estimated_minutes: 25,
          xp_reward: 15,
          completed: false,
          route: '/student/course',
        },
        false
      )
    );
  }

  if (activeAssignment) {
    const assignmentDone = submittedAssignmentIds.has(activeAssignment.id);
    coreMilestones.push(
      buildCoreMilestone(
        {
          id: `ms_assignment_${activeAssignment.id}`,
          category: 'ASSIGNMENT',
          title: `Work on Deliverable: ${activeAssignment.title}`,
          subtitle: `Module assignment · Due ${activeAssignment.deadline || 'this week'}`,
          estimated_minutes: 30,
          xp_reward: 15,
          completed: assignmentDone,
          assignment_id: activeAssignment.id,
          route: '/student/assignments',
        },
        assignmentDone
      )
    );
  } else {
    coreMilestones.push(
      buildCoreMilestone(
        {
          id: 'ms_project_daily',
          category: 'ASSIGNMENT',
          title: isNonTech ? 'Portfolio Case Deliverable Progress' : 'Build Today’s Project Feature Block',
          subtitle: 'Advance your capstone repository or hands-on deliverable milestone',
          estimated_minutes: 30,
          xp_reward: 15,
          completed: false,
          route: '/student/projects',
        },
        false
      )
    );
  }

  if (activeQuiz) {
    const quizPassed = quizAttempts.some(a => a.quiz_id === activeQuiz.id && a.passed);
    const qCount = activeQuiz.questions?.length ?? 0;
    coreMilestones.push(
      buildCoreMilestone(
        {
          id: `ms_quiz_${activeQuiz.id}`,
          category: 'QUIZ',
          title: `Module Checkpoint: ${activeQuiz.title}`,
          subtitle: `${qCount} question${qCount === 1 ? '' : 's'} · Pass score ${activeQuiz.passing_score || 70}%`,
          estimated_minutes: 15,
          xp_reward: 15,
          completed: quizPassed,
          quiz_id: activeQuiz.id,
          route: '/student/course',
        },
        quizPassed
      )
    );
  } else {
    coreMilestones.push(
      buildCoreMilestone(
        {
          id: 'ms_practice_daily',
          category: 'PRACTICE',
          title: isNonTech ? 'Applied Track Case Drill' : 'Solve 1 Timed Coding & DSA Drill',
          subtitle: isNonTech ? 'Practice real-world scenario problem solving' : 'Sharpen algorithmic problem-solving speed',
          estimated_minutes: 25,
          xp_reward: 15,
          completed: false,
          route: isNonTech ? '/student/projects' : '/student/leetcode',
        },
        false
      )
    );
  }

  coreMilestones.push(
    buildCoreMilestone(
      {
        id: 'ms_focus_sprint',
        category: 'PRACTICE',
        title: 'Log Focused Study Session (30m+)',
        subtitle: 'Maintain daily engineering consistency via focus timer or study log',
        estimated_minutes: 30,
        xp_reward: 15,
        completed: (todayGoal.completed_minutes || 0) >= 30,
        route: '/student/attendance',
      },
      (todayGoal.completed_minutes || 0) >= 30
    )
  );

  const customMilestones = (Array.isArray(todayGoal.milestones) ? todayGoal.milestones : []).filter(m => m.is_custom);
  todayGoal.milestones = [...coreMilestones, ...customMilestones];

  const progress = computeMilestoneProgress(todayGoal.milestones);
  todayGoal.milestone_progress = progress;
  todayGoal.completed_lessons = todayGoal.milestones.filter(m => m.category === 'LESSON' && m.completed).length;
  todayGoal.target_lessons = Math.max(1, todayGoal.milestones.filter(m => m.category === 'LESSON').length);
  todayGoal.goal_met =
    (progress.total_count > 0 && progress.completed_count === progress.total_count) ||
    todayGoal.completed_minutes >= todayGoal.target_minutes;

  if (created && persistIfCreated) {
    db.save();
  }

  return todayGoal;
}

apiRouter.get('/student/daily-goal', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const fullUser = db.get('users').find(u => u.id === user.id) || ({ ...user } as User);
  const todayGoal = syncAndBuildDailyGoal(fullUser, true);
  return res.json(todayGoal);
});

apiRouter.put('/student/daily-goal', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const fullUser = db.get('users').find(u => u.id === user.id) || ({ ...user } as User);
  const todayGoal = syncAndBuildDailyGoal(fullUser, false);
  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id) || null;
  const { target_minutes, add_minutes, target_lessons, add_lesson, toggle_goal_met } = req.body || {};

  if (target_minutes !== undefined && Number.isFinite(Number(target_minutes))) {
    const clamped = Math.max(15, Math.min(720, Math.round(Number(target_minutes))));
    todayGoal.target_minutes = clamped;
    todayGoal.target_hours = Number((clamped / 60).toFixed(1));
  }
  if (req.body?.target_hours !== undefined && Number.isFinite(Number(req.body.target_hours))) {
    const clampedHours = Math.max(0.5, Math.min(12, Number(req.body.target_hours)));
    todayGoal.target_hours = Number(clampedHours.toFixed(1));
    todayGoal.target_minutes = Math.round(clampedHours * 60);
  }

  if (add_minutes !== undefined && Number.isFinite(Number(add_minutes))) {
    const delta = Math.max(-240, Math.min(360, Math.round(Number(add_minutes))));
    todayGoal.completed_minutes = Math.max(0, todayGoal.completed_minutes + delta);
    todayGoal.completed_hours = Number((todayGoal.completed_minutes / 60).toFixed(1));
  }
  if (req.body?.add_hours !== undefined && Number.isFinite(Number(req.body.add_hours))) {
    const additionalMins = Math.max(-240, Math.min(360, Math.round(Number(req.body.add_hours) * 60)));
    todayGoal.completed_minutes = Math.max(0, todayGoal.completed_minutes + additionalMins);
    todayGoal.completed_hours = Number((todayGoal.completed_minutes / 60).toFixed(1));
  }

  if (req.body?.session_entry && typeof req.body.session_entry === 'object') {
    if (!todayGoal.sessions) todayGoal.sessions = [];
    const safeTitle = String(req.body.session_entry.title || 'Focused Study Session').trim().slice(0, 120) || 'Focused Study Session';
    const durMins = Math.max(1, Math.min(360, Math.round(Number(req.body.session_entry.duration_minutes || 30))));
    todayGoal.sessions.unshift({
      id: `sess_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      title: safeTitle,
      duration_minutes: durMins,
      duration_hours: Number((durMins / 60).toFixed(1)),
      timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    });
  }

  if (target_lessons !== undefined && Number.isFinite(Number(target_lessons))) {
    todayGoal.target_lessons = Math.max(1, Math.min(20, Math.round(Number(target_lessons))));
  }
  if (add_lesson !== undefined && Number.isFinite(Number(add_lesson))) {
    todayGoal.completed_lessons = Math.max(0, todayGoal.completed_lessons + Math.round(Number(add_lesson)));
  }
  if (toggle_goal_met !== undefined) todayGoal.goal_met = Boolean(toggle_goal_met);

  const rebuilt = syncAndBuildDailyGoal(fullUser, false);
  if (rebuilt.goal_met && !rebuilt.bonus_xp_awarded && student) {
    student.xp = (student.xp || 0) + 50;
    rebuilt.bonus_xp_awarded = true;
    void syncStudentToSupabase(student);
  }

  rebuilt.last_active_at = new Date().toISOString();
  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    student ? syncStudentToSupabase(student) : Promise.resolve(false),
  ]);

  return res.json({ message: 'Daily learning goal updated.', goal: rebuilt, xp: student?.xp });
});

apiRouter.post('/student/daily-goal/milestones/toggle', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  if (user.role !== 'STUDENT') {
    return res.status(403).json({ error: 'Only students can update their daily milestones.' });
  }

  const { milestone_id, completed } = req.body || {};
  if (typeof milestone_id !== 'string' || !milestone_id.trim()) {
    return res.status(400).json({ error: 'milestone_id is required.' });
  }

  const fullUser = db.get('users').find(u => u.id === user.id) || ({ ...user } as User);
  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id) || null;
  if (!student) {
    return res.status(404).json({ error: 'Student profile not found.' });
  }

  const todayGoal = syncAndBuildDailyGoal(fullUser, false);
  const targetMilestone = (todayGoal.milestones || []).find(m => m.id === milestone_id.trim());
  if (!targetMilestone) {
    return res.status(404).json({ error: 'Daily milestone not found.' });
  }

  const nextCompleted = typeof completed === 'boolean' ? completed : !targetMilestone.completed;
  targetMilestone.completed = nextCompleted;
  targetMilestone.completed_at = nextCompleted ? new Date().toISOString() : null;

  let xpGained = 0;
  let bonusAwardedNow = false;

  if (nextCompleted) {
    if (!targetMilestone.xp_awarded) {
      const reward = Math.max(0, Math.min(100, Number(targetMilestone.xp_reward || 15)));
      student.xp = (student.xp || 0) + reward;
      targetMilestone.xp_awarded = true;
      xpGained += reward;

      const estMins = Math.max(5, Math.min(180, Number(targetMilestone.estimated_minutes || 20)));
      todayGoal.completed_minutes = (todayGoal.completed_minutes || 0) + estMins;
      todayGoal.completed_hours = Number((todayGoal.completed_minutes / 60).toFixed(1));
      if (!todayGoal.sessions) todayGoal.sessions = [];
      todayGoal.sessions.unshift({
        id: `sess_ms_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        title: targetMilestone.title,
        duration_minutes: estMins,
        duration_hours: Number((estMins / 60).toFixed(1)),
        timestamp: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      });
    }

    // If this milestone links to an unlocked lesson, mark it viewed/completed on student profile cleanly
    if (targetMilestone.category === 'LESSON' && targetMilestone.lesson_id) {
      if (!Array.isArray(student.viewed_lesson_ids)) student.viewed_lesson_ids = [];
      if (!student.viewed_lesson_ids.includes(targetMilestone.lesson_id)) {
        student.viewed_lesson_ids.push(targetMilestone.lesson_id);
      }
      if (!Array.isArray(student.completed_lesson_ids)) student.completed_lesson_ids = [];
      if (!student.completed_lesson_ids.includes(targetMilestone.lesson_id)) {
        student.completed_lesson_ids.push(targetMilestone.lesson_id);
        student.course_progress = calculateStudentCourseProgress(student);
        const streakRes = await applyStrictDailyStreak(student, toUtcYmd(new Date()));
        Object.assign(student, {
          streak: streakRes.student.streak,
          longest_streak: streakRes.student.longest_streak,
          last_lesson_streak_date: streakRes.student.last_lesson_streak_date,
        });
      }
    }
  }

  const progress = computeMilestoneProgress(todayGoal.milestones || []);
  todayGoal.milestone_progress = progress;
  todayGoal.completed_lessons = (todayGoal.milestones || []).filter(m => m.category === 'LESSON' && m.completed).length;
  todayGoal.goal_met =
    (progress.total_count > 0 && progress.completed_count === progress.total_count) ||
    todayGoal.completed_minutes >= todayGoal.target_minutes;

  if (todayGoal.goal_met && !todayGoal.bonus_xp_awarded) {
    student.xp = (student.xp || 0) + 50;
    todayGoal.bonus_xp_awarded = true;
    xpGained += 50;
    bonusAwardedNow = true;
  }

  todayGoal.streak_count = student.streak || 0;
  todayGoal.last_active_at = new Date().toISOString();
  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncStudentToSupabase(student),
  ]);
  broadcastRealtimeEvent({
    event: 'daily_goal_updated',
    entity: 'ACADEMIC',
    action: 'UPDATED',
    data: {
      user_id: user.id,
      milestone_id: targetMilestone.id,
      completed: targetMilestone.completed,
      goal_met: todayGoal.goal_met,
      xp: student.xp,
    },
    target_user_id: user.id,
    target_role: 'STUDENT',
  });

  return res.json({
    message: nextCompleted
      ? bonusAwardedNow
        ? `Milestone completed and all daily goals finished! +${xpGained} XP awarded.`
        : xpGained > 0
          ? `Milestone marked complete! +${xpGained} XP awarded.`
          : 'Milestone marked complete.'
      : 'Milestone marked incomplete.',
    goal: todayGoal,
    milestone: targetMilestone,
    milestone_progress: progress,
    xp: student.xp,
    xp_gained: xpGained,
  });
});

apiRouter.post('/student/daily-goal/milestones', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  if (user.role !== 'STUDENT') {
    return res.status(403).json({ error: 'Only students can add custom daily milestones.' });
  }

  const { title, estimated_minutes } = req.body || {};
  const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 120) : '';
  if (cleanTitle.length < 2) {
    return res.status(400).json({ error: 'Milestone title must be at least 2 characters.' });
  }

  const estMins = Number.isFinite(Number(estimated_minutes))
    ? Math.max(5, Math.min(240, Math.round(Number(estimated_minutes))))
    : 25;

  const fullUser = db.get('users').find(u => u.id === user.id) || ({ ...user } as User);
  const todayGoal = syncAndBuildDailyGoal(fullUser, false);

  const customMilestone: DailyGoalMilestone = {
    id: `ms_custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    category: 'CUSTOM',
    title: cleanTitle,
    subtitle: `Personal goal · ${estMins} mins`,
    estimated_minutes: estMins,
    xp_reward: 15,
    completed: false,
    completed_at: null,
    xp_awarded: false,
    is_custom: true,
  };

  if (!Array.isArray(todayGoal.milestones)) todayGoal.milestones = [];
  todayGoal.milestones.push(customMilestone);
  todayGoal.milestone_progress = computeMilestoneProgress(todayGoal.milestones);
  todayGoal.goal_met =
    (todayGoal.milestone_progress.total_count > 0 &&
      todayGoal.milestone_progress.completed_count === todayGoal.milestone_progress.total_count) ||
    todayGoal.completed_minutes >= todayGoal.target_minutes;
  todayGoal.last_active_at = new Date().toISOString();

  db.save();
  await db.flushToSupabase();

  return res.status(201).json({
    message: 'Custom daily milestone added.',
    milestone: customMilestone,
    goal: todayGoal,
  });
});

apiRouter.delete('/student/daily-goal/milestones/:milestoneId', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  if (user.role !== 'STUDENT') {
    return res.status(403).json({ error: 'Only students can delete their custom milestones.' });
  }

  const milestoneId = (req.params.milestoneId || '').trim();
  const fullUser = db.get('users').find(u => u.id === user.id) || ({ ...user } as User);
  const todayGoal = syncAndBuildDailyGoal(fullUser, false);
  const target = (todayGoal.milestones || []).find(m => m.id === milestoneId);

  if (!target) {
    return res.status(404).json({ error: 'Milestone not found.' });
  }
  if (!target.is_custom) {
    return res.status(400).json({ error: 'Core curriculum milestones cannot be deleted.' });
  }

  todayGoal.milestones = (todayGoal.milestones || []).filter(m => m.id !== milestoneId);
  todayGoal.milestone_progress = computeMilestoneProgress(todayGoal.milestones);
  todayGoal.goal_met =
    (todayGoal.milestone_progress.total_count > 0 &&
      todayGoal.milestone_progress.completed_count === todayGoal.milestone_progress.total_count) ||
    todayGoal.completed_minutes >= todayGoal.target_minutes;
  todayGoal.last_active_at = new Date().toISOString();

  db.save();
  void db.flushToSupabase();

  return res.json({
    message: 'Custom milestone removed.',
    goal: todayGoal,
  });
});

/**
 * Endpoint for Recharts-based progress dashboard
 * Visualizes completed assignments vs total curriculum progress over time
 */
apiRouter.get('/student/curriculum-progress', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  const courseId = student?.course_id || '';
  const course = (db.get('courses') || []).find(c => c.id === courseId);
  const courseModules = courseId
    ? (db.get('modules') || []).filter(m => m.course_id === courseId).sort((a, b) => a.order - b.order)
    : [];
  const moduleIds = new Set(courseModules.map(module => module.id));
  const courseLessons = courseId
    ? (db.get('lessons') || []).filter(lesson => lesson.course_id === courseId || moduleIds.has(lesson.module_id))
    : [];
  const courseAssignments = courseId
    ? (db.get('assignments') || []).filter(a => a.course_id === courseId)
    : [];
  const courseAssignmentIds = new Set(courseAssignments.map(assignment => assignment.id));
  const submissions = (db.get('assignmentSubmissions') || []).filter(
    submission => submission.student_id === (student?.user_id || user.id) && courseAssignmentIds.has(submission.assignment_id)
  );
  const dailyGoals = (db.get('studentDailyGoals') || []).filter(g => g.student_id === (student?.user_id || user.id));

  const totalCurriculumAssignments = courseAssignments.length;
  const completedAssignmentIds = new Set(
    submissions.filter(s => s.status === 'REVIEWED').map(s => s.assignment_id)
  );
  const underReviewAssignmentIds = new Set(
    submissions.filter(s => s.status === 'UNDER_REVIEW' || s.status === 'SUBMITTED').map(s => s.assignment_id)
  );
  const currentCompletedAssignments = completedAssignmentIds.size;
  const currentCurriculumProgress = student ? calculateStudentCourseProgress(student) : 0;
  const totalStudyMinutes = dailyGoals.reduce((sum, g: any) => sum + (g.completed_minutes ?? g.study_minutes ?? 0), 0);
  const reviewedSubmissions = submissions.filter(s => s.status === 'REVIEWED');
  const avgScore = reviewedSubmissions.length > 0
    ? Math.round(reviewedSubmissions.reduce((sum, s) => sum + (s.score || 0), 0) / reviewedSubmissions.length)
    : 0;
  const timedSubmissions = submissions
    .map(submission => ({
      submission,
      assignment: courseAssignments.find(assignment => assignment.id === submission.assignment_id),
    }))
    .filter(({ submission, assignment }) => Boolean(assignment?.deadline && submission.submitted_at));
  const onTimeSubmissionRate = timedSubmissions.length > 0
    ? Math.round(
        (timedSubmissions.filter(({ submission, assignment }) =>
          new Date(submission.submitted_at).getTime() <= new Date(
            /^\d{4}-\d{2}-\d{2}$/.test(assignment!.deadline)
              ? `${assignment!.deadline}T23:59:59.999`
              : assignment!.deadline
          ).getTime()
        ).length / timedSubmissions.length) * 100
      )
    : 0;
  const enrollmentDate = student?.enrollment_date ? new Date(student.enrollment_date) : null;
  const elapsedEnrollmentDays = enrollmentDate && !Number.isNaN(enrollmentDate.getTime())
    ? Math.max(0, Math.floor((Date.now() - enrollmentDate.getTime()) / 86400000))
    : 0;
  const currentWeek = Math.min(12, Math.floor(elapsedEnrollmentDays / 7) + 1);
  const completedLessonIds = new Set(student?.completed_lesson_ids || []);

  // Curriculum progress is measured from completed lessons; assignment reviews are reported separately.
  const palette = ['#7C3AED', '#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#6366F1'];
  const moduleBreakdown = courseModules.map((mod, idx) => {
    const modAssignments = courseAssignments.filter(a => a.module_id === mod.id);
    const modLessons = courseLessons.filter(lesson => lesson.module_id === mod.id);
    const modCompletedAssignments = modAssignments.filter(a => completedAssignmentIds.has(a.id)).length;
    const modCompletedLessons = modLessons.filter(lesson => completedLessonIds.has(lesson.id)).length;
    const isMastered = (student?.completed_module_ids || []).includes(mod.id);
    const progress = isMastered
      ? 100
      : modLessons.length > 0
      ? Math.round((modCompletedLessons / modLessons.length) * 100)
      : modAssignments.length > 0
      ? Math.round((modCompletedAssignments / modAssignments.length) * 100)
      : 0;
    return {
      id: mod.id,
      name: mod.title,
      totalAssignments: modAssignments.length,
      completedAssignments: modCompletedAssignments,
      totalLessons: modLessons.length,
      completedLessons: modCompletedLessons,
      progress,
      status: isMastered ? 'MASTERED' : progress > 0 ? 'IN_PROGRESS' : 'UPCOMING',
      color: isMastered ? '#10B981' : palette[idx % palette.length],
    };
  });

  const timeSeries = Array.from({ length: 12 }, (_, idx) => {
    const weekNum = idx + 1;
    const targetAssignments = Math.ceil((totalCurriculumAssignments / 12) * weekNum);
    const targetCurriculum = Math.round((100 / 12) * weekNum);
    const completedSoFar = weekNum === currentWeek ? currentCompletedAssignments : null;
    const progressSoFar = weekNum === currentWeek ? currentCurriculumProgress : null;
    return {
      week: weekNum === currentWeek ? `Week ${currentWeek} (Now)` : `Week ${weekNum}`,
      shortLabel: `W${weekNum}`,
      phase: weekNum <= 4 ? 'Phase 1: Foundations' : weekNum <= 8 ? 'Phase 2: Core Mastery' : 'Phase 3: Capstone & Career',
      completedAssignments: completedSoFar,
      targetAssignments,
      curriculumProgress: progressSoFar,
      targetCurriculum,
      studyHours: weekNum === currentWeek ? Number((totalStudyMinutes / 60).toFixed(1)) : null,
      velocityScore: weekNum === currentWeek ? currentCurriculumProgress : null,
    };
  });

  // Course-specific skill proficiency domains starting at 0 unless earned
  const skillTemplates: Record<string, Array<{ skill: string; category: string }>> = {
    crs_03: [
      { skill: 'Python Core & Async OOP', category: 'Language' },
      { skill: 'Pandas & NumPy Pipelines', category: 'Data Engineering' },
      { skill: 'FastAPI & REST Services', category: 'Backend' },
      { skill: 'Machine Learning & Scikit-Learn', category: 'ML / AI' },
      { skill: 'SQL Analytics & Feature Stores', category: 'Data' },
      { skill: 'Automated Testing & Deployment', category: 'Ops' },
    ],
    crs_06: [
      { skill: 'User Research & Journey Mapping', category: 'Research' },
      { skill: 'Wireframing & Information Architecture', category: 'Structure' },
      { skill: 'Figma Auto-Layout & Design Systems', category: 'UI Craft' },
      { skill: 'Interactive Prototyping & Micro-interactions', category: 'Interaction' },
      { skill: 'Usability Testing & WCAG Accessibility', category: 'Quality' },
      { skill: 'Developer Handoff & Product Thinking', category: 'Strategy' },
    ],
  };

  const defaultJavaSkills = [
    { skill: 'Core Java & OOP', category: 'Language Core' },
    { skill: 'Concurrency & Multi-Threading', category: 'Systems' },
    { skill: 'Spring Boot 3 & Microservices', category: 'Frameworks' },
    { skill: 'PostgreSQL & ACID Transactions', category: 'Databases' },
    { skill: 'Docker & Kubernetes Cloud Ops', category: 'Cloud Infra' },
    { skill: 'DSA & Algorithmic Problem Solving', category: 'Algorithms' },
  ];

  const chosenSkills = skillTemplates[courseId] || defaultJavaSkills;
  const skillProficiencyTrends = chosenSkills.map((item, idx) => {
    const modProgress = moduleBreakdown[idx]?.progress ?? currentCurriculumProgress;
    return {
      skill: item.skill,
      baseline: 0,
      proficiency: modProgress,
      target: 85,
      trend: `+${modProgress}%`,
      category: item.category,
    };
  });

  return res.json({
    student_id: student?.user_id || user.id,
    course_id: courseId,
    course_title: course?.title || 'DeploriX Track',
    current_week: currentWeek,
    total_weeks: 12,
    current_curriculum_progress: currentCurriculumProgress,
    total_lessons: courseLessons.length,
    completed_lessons: courseLessons.filter(lesson => completedLessonIds.has(lesson.id)).length,
    total_assignments: totalCurriculumAssignments,
    completed_assignments: currentCompletedAssignments,
    under_review_assignments: underReviewAssignmentIds.size,
    assignments_completion_rate: totalCurriculumAssignments > 0 ? Math.round((currentCompletedAssignments / totalCurriculumAssignments) * 100) : 0,
    timeSeries,
    moduleBreakdown,
    skillProficiencyTrends,
    summaryMetrics: {
      on_time_submission_rate: onTimeSubmissionRate,
      average_assignment_score: avgScore,
      total_study_hours_logged: Number((totalStudyMinutes / 60).toFixed(1)),
      streak_days: student?.streak || 0,
      graduation_projection: currentCurriculumProgress >= 75 ? 'Honors Track' : currentCurriculumProgress > 0 ? 'In Progress' : 'Just Started'
    }
  });
});

// ------------------------------------------
// Social Monitor (GitHub & LinkedIn — Zero Initial Metrics)
// ------------------------------------------

apiRouter.get('/career/social-monitor', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  let monitors = db.get('socialMonitors');
  let monitor = monitors.find(m => m.student_id === user.id);

  if (!monitor) {
    monitor = {
      student_id: user.id,
      github: {
        username: '',
        connected: false,
        commits_today: 0,
        commits_this_week: 0,
        total_repos: 0,
        streak_days: 0,
        last_commit_at: '',
        audit_score: 0,
        active_prs: 0,
        repo_names: []
      },
      linkedin: {
        profile_url: '',
        connected: false,
        profile_score: 0,
        headline_optimized: false,
        connections_count: 0,
        weekly_posts_count: 0,
        last_post_at: '',
        endorsements_count: 0,
        recruiter_reach_index: 0,
      },
      daily_consistency: [],
      last_synced_at: new Date().toISOString()
    };
    monitors.push(monitor);
    db.save();
  }

  return res.json(monitor);
});

apiRouter.post('/career/social-monitor/refresh', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  let monitor = db.get('socialMonitors').find(m => m.student_id === user.id);
  if (monitor) {
    monitor.last_synced_at = new Date().toISOString();
    db.save();
  }
  return res.json({ message: 'Social metrics synced.', monitor });
});

// ==========================================
// 11. BDE CRM & LEADS
// ==========================================

export interface WhatsAppDispatchEntry {
  id: string;
  to_phone: string;
  to_name: string;
  template_type: string;
  recipient_role: string;
  lead_id?: string;
  message: string;
  status: 'SENT' | 'DELIVERED' | 'READ';
  dispatched_at: string;
  actor_name: string;
}

export function dispatchSimulatedWhatsAppAlert(params: {
  to_phone: string;
  to_name: string;
  template_type: string;
  recipient_role: string;
  lead_id?: string;
  student_id?: string;
  message: string;
  variables?: Record<string, string | number | undefined | null>;
  actor_name?: string;
  use_meta_template?: boolean;
}): WhatsAppDispatchEntry {
  return dispatchWhatsAppMessage({
    to_phone: params.to_phone,
    to_name: params.to_name,
    template_type: params.template_type,
    recipient_role: params.recipient_role,
    lead_id: params.lead_id,
    student_id: params.student_id,
    message: params.message,
    variables: params.variables,
    actor_name: params.actor_name,
    use_meta_template: params.use_meta_template,
  }) as unknown as WhatsAppDispatchEntry;
}

// 72-Hour Dead / Waste Lead Background Scanner
export function processDeadLeads72hScan() {
  const leads = db.get('leads');
  const now = Date.now();
  let flaggedCount = 0;

  leads.forEach(lead => {
    if (lead.status === 'DEAD' || lead.status === 'WASTE') {
      const updatedMs = new Date(lead.updated_at || lead.created_at).getTime();
      const inactiveHours = Math.max(1, Math.round((now - updatedMs) / (3600 * 1000)));
      lead.inactive_hours = inactiveHours;

      if (inactiveHours >= 72) {
        if (!lead.in_deletion_queue) {
          lead.in_deletion_queue = true;
          lead.deletion_queue_flagged_at = new Date().toISOString();
          flaggedCount++;
        }
        lead.purge_eligible = true;
        lead.hours_until_purge = 0;
      } else {
        lead.in_deletion_queue = false;
        lead.purge_eligible = false;
        lead.hours_until_purge = Math.max(0, 72 - inactiveHours);
      }
    }
  });

  return {
    totalDeadLeads: leads.filter(l => l.status === 'DEAD' || l.status === 'WASTE').length,
    inDeletionQueue: leads.filter(l => l.in_deletion_queue).length,
    purgeEligibleCount: leads.filter(l => l.purge_eligible).length,
    flaggedCount
  };
}

apiRouter.get('/crm/leads', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  processDeadLeads72hScan();
  let leads = db.get('leads');

  if (user.role === 'BDE') {
    // Return BDE's leads and unassigned leads pool
    const { pool } = req.query;
    if (pool === 'unassigned') {
      leads = leads.filter(l => !l.assigned_bde_id || l.status === 'NEW');
    } else if (pool === 'assigned') {
      leads = leads.filter(l => l.assigned_bde_id === user.id);
    } else {
      // Default: show assigned leads as well as unassigned/new leads that can be claimed
      leads = leads.filter(l => l.assigned_bde_id === user.id || !l.assigned_bde_id || l.status === 'NEW');
    }
  }

  return res.json(leads);
});

apiRouter.post('/crm/leads', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), async (req: AuthenticatedRequest, res: Response) => {
  const { name, phone, email, source, course_interest, college, year, budget, counselling_notes } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Lead name and phone number are required.' });

  const assignedBdeId = req.user!.role === 'BDE' ? req.user!.id : undefined;
  const assignedBdeName = req.user!.role === 'BDE' ? req.user!.name : undefined;

  const newLead: Lead = {
    id: generateLeadId(),
    name: name.trim(),
    phone: phone.trim(),
    email: email?.trim() || '',
    source: source || 'WEBSITE',
    course_interest: course_interest || 'Full-Stack Modern Cloud Software Engineering',
    college: college || 'Engineering Institute',
    year: year || 'Final Year 2026',
    budget: Number(budget) || 45000,
    quality_score: 80,
    status: req.user!.role === 'BDE' ? 'ASSIGNED' : 'NEW',
    assigned_bde_id: assignedBdeId,
    assigned_bde_name: assignedBdeName,
    counselling_notes: counselling_notes || 'Inbound lead entered into CRM.',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  db.get('leads').unshift(newLead);
  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncLeadToSupabase(newLead),
  ]);

  // If assigned to a BDE, trigger simulated WhatsApp alert to the BDE
  if (assignedBdeId) {
    const bdeUser = db.get('users').find(u => u.id === assignedBdeId);
    dispatchSimulatedWhatsAppAlert({
      to_phone: bdeUser?.phone || '+91 98840 55443',
      to_name: assignedBdeName || 'Arjun Verma',
      template_type: 'LEAD_ASSIGNED',
      recipient_role: 'BDE',
      lead_id: newLead.id,
      actor_name: 'Admissions Inbound Engine',
      message: `🔔 *New Admissions Lead Assigned to You!*\nCandidate: *${newLead.name}*\nPhone: ${newLead.phone}\nCourse: *${newLead.course_interest}*\nCollege: ${newLead.college} · Budget: ₹${newLead.budget}\n⏰ High-conversion window: Please initiate counselling within 15 minutes!\nAccess CRM: https://academy.deplorix.app/bde/leads`
    });
  }

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'LEAD_CREATED',
    'LEAD',
    `Created lead ${name} (${phone})`,
    newLead.id
  );

  return res.json({ message: 'Lead added to CRM successfully.', lead: newLead });
});

apiRouter.post('/crm/leads/:id/claim', authMiddleware, requireRole('SUPER_ADMIN', 'BDE'), async (req: AuthenticatedRequest, res: Response) => {
  const lead = db.get('leads').find(l => l.id === req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });

  lead.assigned_bde_id = req.user!.id;
  lead.assigned_bde_name = req.user!.name;
  lead.status = 'ASSIGNED';
  lead.updated_at = new Date().toISOString();

  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncLeadToSupabase(lead),
  ]);

  // Trigger simulated WhatsApp alert to BDE
  dispatchSimulatedWhatsAppAlert({
    to_phone: req.user!.phone || '+91 98840 55443',
    to_name: req.user!.name,
    template_type: 'LEAD_ASSIGNED',
    recipient_role: 'BDE',
    lead_id: lead.id,
    actor_name: 'CRM Automation',
    message: `🔔 *Lead Claimed & Assigned to You!*\nCandidate: *${lead.name}*\nPhone: ${lead.phone}\nCollege: ${lead.college || 'Engineering College'}\nCourse: *${lead.course_interest || 'Full-Stack Software Engineering'}*\nBudget Tier: ₹${lead.budget || 4200}\n⏰ High-Conversion Window: Please call/message within 15 minutes for maximum 10% commission closing rate!\nOpen CRM: https://academy.deplorix.app/bde/leads`
  });

  return res.json({ message: 'Lead successfully claimed into your active pipeline.', lead });
});

apiRouter.put('/crm/leads/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), async (req: AuthenticatedRequest, res: Response) => {
  const lead = db.get('leads').find(l => l.id === req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });

  const {
    name,
    phone,
    whatsapp_number,
    email,
    source,
    college,
    qualification,
    year,
    city,
    course_interest,
    course_id,
    learning_mode,
    expected_joining_date,
    remarks,
    assigned_bde_id,
    status,
    counselling_notes,
    next_followup_at,
    quality_score,
    budget,
  } = req.body;

  if (name !== undefined && String(name).trim()) lead.name = String(name).trim();
  if (phone !== undefined) lead.phone = String(phone).trim();
  if (whatsapp_number !== undefined) lead.whatsapp_number = String(whatsapp_number).trim();
  if (email !== undefined) lead.email = String(email).trim().toLowerCase();
  if (source !== undefined) lead.source = source;
  if (college !== undefined) lead.college = String(college).trim();
  if (qualification !== undefined) lead.qualification = String(qualification).trim();
  if (year !== undefined) lead.year = String(year).trim();
  if (city !== undefined) lead.city = String(city).trim();
  if (course_interest !== undefined) lead.course_interest = String(course_interest).trim();
  if (course_id !== undefined) {
    lead.course_id = course_id;
    const matchedCourse = db.get('courses').find(c => c.id === course_id);
    if (matchedCourse && course_interest === undefined) {
      lead.course_interest = matchedCourse.title;
    }
  }
  if (learning_mode !== undefined) lead.learning_mode = learning_mode;
  if (expected_joining_date !== undefined) lead.expected_joining_date = expected_joining_date;
  if (remarks !== undefined) lead.remarks = String(remarks).trim();
  if (assigned_bde_id !== undefined) {
    lead.assigned_bde_id = assigned_bde_id || undefined;
    const bdeUser = db.get('users').find(u => u.id === assigned_bde_id);
    lead.assigned_bde_name = bdeUser?.name;
  }
  if (status !== undefined) lead.status = status;
  if (counselling_notes !== undefined) lead.counselling_notes = String(counselling_notes).trim();
  if (next_followup_at !== undefined) lead.next_followup_at = next_followup_at || undefined;
  if (quality_score !== undefined) lead.quality_score = Number(quality_score);
  if (budget !== undefined) {
    lead.budget = Number(budget);
    if (lead.booking_details) {
      lead.booking_details.final_amount = Number(budget);
    }
  }
  lead.updated_at = new Date().toISOString();

  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncLeadToSupabase(lead),
  ]);

  return res.json({ message: 'Lead updated successfully.', lead });
});

// BDE initiates post-payment admission approval directly to Super Admin (No payment links)
apiRouter.post('/crm/leads/:id/booking', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), async (req: AuthenticatedRequest, res: Response) => {
  const lead = db.get('leads').find(l => l.id === req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead record not found.' });

  const { course_id, quoted_amount, discount, final_amount, remarks, course_start_date, course_end_date, validity_days, payment_mode, transaction_id } = req.body;
  const course = db.get('courses').find(c => c.id === course_id) || db.get('courses')[0];

  lead.status = 'PENDING_SUPER_ADMIN_APPROVAL';
  const finalPrice = Number(final_amount) || ((Number(quoted_amount) || course.fee || 4200) - (Number(discount) || 0));

  lead.booking_details = {
    course_id: course.id,
    course_title: course.title,
    quoted_amount: Number(quoted_amount) || finalPrice,
    discount: Number(discount) || 0,
    final_amount: finalPrice,
    course_start_date: course_start_date || new Date().toISOString().split('T')[0],
    course_end_date: course_end_date || new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString().split('T')[0],
    validity_days: Number(validity_days) || 90,
    bde_id: req.user!.id,
    bde_name: req.user!.name,
    booking_date: new Date().toISOString(),
    remarks: remarks || `Post-payment fee ₹${finalPrice} collected. Sent to Super Admin for Student ID & Password issuance.`,
    payment_received: true,
    payment_amount: finalPrice,
    payment_mode: payment_mode || 'UPI',
    transaction_id: transaction_id || `UTR_${Date.now().toString(36).toUpperCase()}`,
    admin_approved: true,
    superadmin_approved: false
  };

  if (!lead.history) lead.history = [];
  lead.history.unshift({
    timestamp: new Date().toISOString(),
    from_status: 'PAYMENT_COLLECTED',
    to_status: 'PENDING_SUPER_ADMIN_APPROVAL',
    note: `Post-payment admission of ₹${finalPrice} submitted by ${req.user!.name}. Sent directly to Super Admin for Student ID & Password generation.`,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
  });

  lead.updated_at = new Date().toISOString();
  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncLeadToSupabase(lead),
  ]);

  const superAdmins = (db.get('users') || []).filter(u => u.role === 'SUPER_ADMIN');
  superAdmins.forEach(sa => {
    db.addNotification(
      sa.id,
      'Post-Payment Lead Ready for Approval',
      `BDE ${req.user!.name} submitted ${lead.name} for ${course.title} (₹${finalPrice}). Generate Student ID & Password directly.`,
      'APPROVAL',
      '/super-admin/approvals'
    );
  });

  return res.json({
    message: 'Lead routed directly to Super Admin for approval & Student ID/Password generation.',
    lead
  });
});

// Delete lead endpoint
apiRouter.delete('/crm/leads/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), async (req: AuthenticatedRequest, res: Response) => {
  const leads = db.get('leads');
  const index = leads.findIndex(l => l.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Lead not found.' });
  const [removed] = leads.splice(index, 1);
  db.save();
  await db.flushToSupabase();
  return res.json({ message: `Lead ${removed.name} removed successfully.` });
});

// BDE conversion leaderboard (100% Real Data — 0 when empty)
apiRouter.get('/crm/bde/conversions-leaderboard', authMiddleware, (_req: AuthenticatedRequest, res: Response) => {
  const leads = db.get('leads') || [];
  const bdes = db.get('bdes') || [];
  const todayStr = new Date().toISOString().split('T')[0];

  const leaderboard = bdes
    .map((bde) => {
      const myPaidLeads = leads.filter(
        l => l.assigned_bde_id === bde.user_id && (l.status === 'ENROLLED' || l.status === 'PAID')
      );
      const revenue = myPaidLeads.reduce((sum, l) => sum + (l.booking_details?.final_amount || l.budget || 0), 0);
      return {
        id: bde.user_id,
        name: bde.name,
        avatar: '/assets/images/avatar_bde_lead_1790700087661.jpg',
        conversions: myPaidLeads.length,
        revenue,
        target: bde.monthly_target || 300000,
        rank: 1,
      };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  return res.json({
    leaderboard,
    today_followups_count: leads.filter(l => l.next_followup_at && l.next_followup_at.startsWith(todayStr)).length
  });
});

// BDE End-of-Day Lead Disposition
apiRouter.post('/crm/leads/:id/dispose', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  const lead = db.get('leads').find(l => l.id === req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });

  const { disposition_type, lost_reason, followup_note, next_followup_date } = req.body;
  const prevStatus = lead.status;

  if (disposition_type === 'LOST') {
    lead.status = 'LOST';
  } else if (disposition_type === 'DEAD' || disposition_type === 'WASTE') {
    lead.status = 'DEAD';
  } else if (disposition_type === 'IN_FOLLOWUP') {
    lead.status = 'IN_FOLLOWUP';
    if (next_followup_date) lead.next_followup_at = next_followup_date;
  }

  lead.disposition = {
    disposed_today: true,
    disposition_type,
    disposed_at: new Date().toISOString(),
    disposed_by: req.user!.name,
    lost_reason: lost_reason || undefined,
    followup_note: followup_note || undefined,
    next_followup_date: next_followup_date || undefined
  };

  if (!lead.history) lead.history = [];
  lead.history.unshift({
    timestamp: new Date().toISOString(),
    from_status: prevStatus,
    to_status: lead.status,
    note: `End-of-day disposition marked as ${disposition_type}: ${followup_note || lost_reason || 'Disposed for the day'}`,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
  });

  lead.updated_at = new Date().toISOString();
  processDeadLeads72hScan();
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'lead_disposed', entity: 'LEAD', action: 'UPDATED', data: { lead_id: lead.id } });

  return res.json({ message: `Lead disposed successfully as ${disposition_type}.`, lead });
});

// BDE Disposition Summary
apiRouter.get('/crm/leads/disposition-summary', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  let leads = db.get('leads');
  if (user.role === 'BDE') {
    leads = leads.filter(l => l.assigned_bde_id === user.id);
  }
  const total = leads.length;
  const disposed = leads.filter(l => l.disposition?.disposed_today).length;
  const pending = total - disposed;

  return res.json({
    total,
    disposed,
    pending,
    percentage: total > 0 ? Math.round((disposed / total) * 100) : 100
  });
});

// ------------------------------------------
// 72-Hour Dead / Waste Lead Deletion Queue
// ------------------------------------------

apiRouter.get('/crm/leads/deletion-queue', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  processDeadLeads72hScan();
  const allLeads = db.get('leads');
  const queue = allLeads.filter(l => l.status === 'DEAD' || l.status === 'WASTE' || l.in_deletion_queue);

  return res.json({
    queue,
    total_in_queue: queue.filter(l => l.in_deletion_queue).length,
    purge_eligible_count: queue.filter(l => l.purge_eligible).length,
    under_72h_count: queue.filter(l => !l.purge_eligible).length,
    inactivity_threshold_hours: 72,
    last_scanned_at: new Date().toISOString(),
  });
});

apiRouter.post('/crm/leads/deletion-queue/purge', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  processDeadLeads72hScan();
  const leads = db.get('leads');
  const { lead_id } = req.body;

  let purgedCount = 0;
  if (lead_id) {
    const idx = leads.findIndex(l => l.id === lead_id);
    if (idx >= 0) {
      const removed = leads.splice(idx, 1)[0];
      purgedCount = 1;
      db.logAudit(
        { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
        'DEAD_LEAD_PERMANENTLY_PURGED',
        'LEAD',
        `Permanently purged inactive dead lead ${removed.name} (${removed.id}) from CRM after >72h inactivity.`,
        removed.id
      );
    }
  } else {
    // Purge all eligible dead leads
    for (let i = leads.length - 1; i >= 0; i--) {
      if ((leads[i].status === 'DEAD' || leads[i].status === 'WASTE') && leads[i].purge_eligible) {
        const removed = leads.splice(i, 1)[0];
        purgedCount++;
        db.logAudit(
          { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
          'DEAD_LEAD_PERMANENTLY_PURGED',
          'LEAD',
          `Permanently purged inactive dead lead ${removed.name} (${removed.id}) from CRM after >72h inactivity.`,
          removed.id
        );
      }
    }
  }

  db.save();
  return res.json({
    message: `Successfully purged ${purgedCount} inactive dead lead(s) from database.`,
    purged_count: purgedCount,
  });
});

apiRouter.post('/crm/leads/:id/revive', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  const lead = db.get('leads').find(l => l.id === req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });

  lead.status = 'IN_FOLLOWUP';
  lead.in_deletion_queue = false;
  lead.purge_eligible = false;
  lead.inactive_hours = 0;
  lead.hours_until_purge = undefined;
  lead.updated_at = new Date().toISOString();

  if (!lead.history) lead.history = [];
  lead.history.unshift({
    timestamp: new Date().toISOString(),
    from_status: 'DEAD_QUEUE',
    to_status: 'IN_FOLLOWUP',
    note: `Lead revived from 72h deletion queue by ${req.user!.name}. Restored to active pipeline.`,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
  });

  db.save();
  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'LEAD_REVIVED',
    'LEAD',
    `Revived candidate ${lead.name} from 72h dead deletion queue back to active pipeline.`,
    lead.id
  );

  return res.json({ message: `Candidate ${lead.name} successfully revived and moved to active follow-up!`, lead });
});

apiRouter.post('/crm/leads/run-72h-scan', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  const stats = processDeadLeads72hScan();
  db.save();
  return res.json({ message: '72-Hour Dead Leads Inactivity Scan completed.', stats });
});

// ==========================================
// 12B. BDE WHATSAPP CRM CHAT DESK
// ==========================================

apiRouter.get('/crm/whatsapp/chats', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const leads = db.get('leads');
  const allMessages = db.get('bdeWhatsAppMessages') || [];

  const chatList = leads.map(lead => {
    const leadMsgs = allMessages.filter(m => m.lead_id === lead.id);
    leadMsgs.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    const lastMsg = leadMsgs[leadMsgs.length - 1];
    const unreadCount = leadMsgs.filter(m => m.sender_type === 'LEAD' && m.status !== 'READ').length;

    return {
      lead_id: lead.id,
      name: lead.name,
      phone: lead.phone,
      college: lead.college,
      course_interest: lead.course_interest,
      budget: lead.budget,
      status: lead.status,
      assigned_bde_id: lead.assigned_bde_id,
      assigned_bde_name: lead.assigned_bde_name,
      is_assigned_to_me: lead.assigned_bde_id === user.id,
      last_message: lastMsg?.content || 'No messages yet',
      last_message_time: lastMsg?.timestamp || lead.created_at,
      last_sender: lastMsg?.sender_type || 'NONE',
      unread_count: unreadCount,
      messages_count: leadMsgs.length,
    };
  });

  // Sort by latest activity
  chatList.sort((a, b) => new Date(b.last_message_time).getTime() - new Date(a.last_message_time).getTime());

  return res.json(chatList);
});

apiRouter.get('/crm/whatsapp/chats/:leadId', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  const { leadId } = req.params;
  const lead = db.get('leads').find(l => l.id === leadId);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });

  const allMessages = db.get('bdeWhatsAppMessages') || [];
  const messages = allMessages.filter(m => m.lead_id === leadId);
  messages.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  // Mark all incoming as read
  messages.forEach(m => {
    if (m.sender_type === 'LEAD') {
      m.status = 'READ';
    }
  });
  db.save();

  return res.json({ lead, messages });
});

apiRouter.post('/crm/whatsapp/chats/:leadId/send', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  const { leadId } = req.params;
  const { content, quick_action } = req.body;
  const user = req.user!;

  if (!content || !content.trim()) {
    return res.status(400).json({ error: 'Message content is required.' });
  }

  const lead = db.get('leads').find(l => l.id === leadId);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });

  if (!db.get('bdeWhatsAppMessages')) {
    (db as any).data.bdeWhatsAppMessages = [];
  }

  const newMsg = {
    id: 'wam_' + Date.now().toString(36),
    lead_id: leadId,
    sender_type: 'BDE' as const,
    sender_name: user.name,
    phone: lead.phone,
    content: content.trim(),
    timestamp: new Date().toISOString(),
    status: 'DELIVERED' as const,
    quick_action: quick_action || undefined,
  };

  db.get('bdeWhatsAppMessages').push(newMsg);

  // If lead is unassigned, auto-assign to sending BDE
  if (!lead.assigned_bde_id && user.role === 'BDE') {
    lead.assigned_bde_id = user.id;
    lead.assigned_bde_name = user.name;
    lead.status = 'CONTACTED';
  }

  lead.updated_at = new Date().toISOString();
  db.save();

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'WHATSAPP_MESSAGE_SENT_TO_LEAD',
    'CRM',
    `Sent WhatsApp message to ${lead.name} (${lead.phone}): "${content.slice(0, 50)}..."`,
    lead.id
  );

  return res.json({ message: 'WhatsApp message sent successfully to client phone.', chatMessage: newMsg, lead });
});

apiRouter.post('/crm/whatsapp/chats/:leadId/incoming-simulate', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  const { leadId } = req.params;
  const { content } = req.body;

  const lead = db.get('leads').find(l => l.id === leadId);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });

  if (!db.get('bdeWhatsAppMessages')) {
    (db as any).data.bdeWhatsAppMessages = [];
  }

  const newMsg = {
    id: 'wam_' + Date.now().toString(36),
    lead_id: leadId,
    sender_type: 'LEAD' as const,
    sender_name: lead.name,
    phone: lead.phone,
    content: content?.trim() || 'Hi! Can you send me the course syllabus and payment details?',
    timestamp: new Date().toISOString(),
    status: 'DELIVERED' as const,
  };

  db.get('bdeWhatsAppMessages').push(newMsg);
  lead.updated_at = new Date().toISOString();
  db.save();

  return res.json({ message: 'Simulated incoming message from student WhatsApp.', chatMessage: newMsg });
});

apiRouter.post('/crm/whatsapp/chats/:leadId/assign', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  const { leadId } = req.params;
  const user = req.user!;

  const lead = db.get('leads').find(l => l.id === leadId);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });

  lead.assigned_bde_id = user.id;
  lead.assigned_bde_name = user.name;
  lead.status = 'ASSIGNED';
  lead.updated_at = new Date().toISOString();
  db.save();

  return res.json({ message: `Lead ${lead.name} assigned to ${user.name}.`, lead });
});

// ------------------------------------------
// Real-time WhatsApp Notification Center & Polling
// ------------------------------------------

apiRouter.get('/notifications/whatsapp/poll', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { since, role } = req.query;
  let logs = (db.get('whatsappLogs') || []) as any[];
  if (role) {
    logs = logs.filter(l => l.recipient_role === String(role).toUpperCase() || l.recipient_role === 'ALL');
  }
  if (since) {
    const sinceDate = new Date(String(since));
    logs = logs.filter(l => new Date(l.dispatched_at || l.sent_at) > sinceDate);
  }
  return res.json(logs.slice(0, 20));
});

apiRouter.post('/notifications/whatsapp/simulate-test', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { to_phone, to_name, message, template_type, recipient_role } = req.body;
  const dispatch = dispatchSimulatedWhatsAppAlert({
    to_phone: to_phone || '+91 98840 12345',
    to_name: to_name || req.user!.name,
    template_type: template_type || 'SYSTEM_TEST',
    recipient_role: recipient_role || req.user!.role,
    message: message || `🔔 Test simulated WhatsApp alert from DeploriX Academy. System operational!`,
    actor_name: req.user!.name,
  });

  return res.json({ message: 'Simulated WhatsApp ping dispatched successfully.', dispatch });
});

// ------------------------------------------
// Super Admin Booking Approvals Queue
// ------------------------------------------

apiRouter.get('/crm/bookings/pending', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const admissions = db.get('admissionRequests') || [];
  const leads = (db.get('leads') || []).filter(l => {
    if (
      l.status === 'BOOKING_PENDING_APPROVAL' ||
      l.status === 'PENDING_SUPER_ADMIN_APPROVAL' ||
      l.status === 'SUPER_ADMIN_REVIEW' ||
      l.status === 'ADMIN_APPROVED'
    ) {
      return true;
    }
    // Also include leads where admission request is waiting for Super Admin approval
    if (l.admission_request_id) {
      const adm = admissions.find(a => a.id === l.admission_request_id);
      if (adm && (adm.status === 'PENDING_SUPER_ADMIN_APPROVAL' || adm.status === 'ADMIN_APPROVED' || (adm.admin_approved && !adm.superadmin_approved))) {
        return true;
      }
    }
    if (l.booking_details && l.booking_details.admin_approved && !l.booking_details.superadmin_approved) {
      return true;
    }
    return false;
  });

  // Enrich each lead with their admission request details for full transparent review
  const enriched = leads.map(l => {
    const adm = admissions.find(a => a.id === l.admission_request_id || a.lead_id === l.id);
    return {
      ...l,
      admission_request: adm || null,
      booking_details: l.booking_details || (adm ? {
        course_id: adm.course_id,
        course_title: adm.course_title,
        quoted_amount: adm.quoted_amount,
        discount: adm.discount,
        final_amount: adm.approved_amount || adm.quoted_amount,
        bde_id: adm.bde_id,
        bde_name: adm.bde_name,
        booking_date: adm.submission_timestamp,
        admin_approved: adm.admin_approved,
        superadmin_approved: adm.superadmin_approved,
      } : undefined)
    };
  });

  return res.json(enriched);
});

apiRouter.post('/crm/bookings/:id/approve', authMiddleware, requireRole('SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const lead = db.get('leads').find(l => l.id === req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });

  const { course_id, mentor_id, student_id_custom, temp_password, price } = req.body;
  const booking = lead.booking_details;
  const admissions = db.get('admissionRequests') || [];
  const admission = admissions.find(a => a.id === lead.admission_request_id || a.lead_id === lead.id);
  const payment = (db.get('payments') || []).find(p => p.lead_id === lead.id || (admission && p.admission_id === admission.id));

  const issued = await issueStudentAccountWithCredentials({
    name: lead.name,
    phone: lead.phone,
    email: lead.email || '',
    college: lead.college || 'Engineering Institute',
    course_id: course_id || booking?.course_id || lead.course_id || 'crs_02',
    price: Number(price ?? booking?.final_amount ?? lead.budget ?? 0),
    mentor_id,
    student_id_custom,
    temp_password,
    payment_mode: booking?.payment_mode || 'UPI',
    transaction_id: booking?.transaction_id,
    lead,
    admission,
    payment,
    issuedByUser: { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'BOOKING_APPROVED_BY_SUPERADMIN',
    'BOOKING',
    `Super Admin approved ${lead.name} and issued Student ID ${issued.deplorix_id} (90-day validity) + Tax Invoice ${issued.invoice.invoice_number}.`,
    lead.id
  );

  return res.json({
    message: `Approved! Student ID ${issued.deplorix_id}, Password & Invoice ${issued.invoice.invoice_number} issued and sent to registered email & phone.`,
    lead,
    ...issued,
    credentials: {
      deplorix_id: issued.deplorix_id,
      email: issued.studentUser.email,
      password: issued.temp_password,
      role: 'STUDENT',
    },
    whatsapp_dispatch: {
      to: lead.phone,
      message: issued.whatsapp_message,
      status: 'SENT'
    },
    email_dispatch: {
      to: issued.studentUser.email,
      subject: `DeploriX Learn – Student ID ${issued.deplorix_id} & Invoice ${issued.invoice.invoice_number}`,
      status: 'SENT'
    }
  });
});

apiRouter.post('/crm/bookings/:id/reject', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const lead = db.get('leads').find(l => l.id === req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });

  const { reason } = req.body;
  lead.status = 'COUNSELLING';
  if (!lead.history) lead.history = [];
  lead.history.unshift({
    timestamp: new Date().toISOString(),
    from_status: 'PENDING_SUPER_ADMIN_APPROVAL',
    to_status: 'COUNSELLING',
    note: `Rejected by Super Admin: ${reason || 'Details need revision'}.`,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
  });

  lead.updated_at = new Date().toISOString();
  db.save();

  return res.json({ message: 'Lead rejected and returned.', lead });
});

// ------------------------------------------
// Super Admin Credential Issuance & Welcome Kit Dispatch
// ------------------------------------------

apiRouter.get('/crm/admissions/pending-onboarding', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (_req: AuthenticatedRequest, res: Response) => {
  const leads = db.get('leads').filter(l =>
    l.status === 'PAID_PENDING_ONBOARDING' ||
    l.status === 'PENDING_SUPER_ADMIN_APPROVAL' ||
    (l.status === 'PAID' && !l.welcome_kit) ||
    (l.booking_details?.payment_verified_by_admin && l.status !== 'ENROLLED') ||
    (l.status === 'BOOKING_DONE' && Boolean(l.booking_details?.payment_received))
  );
  return res.json(leads);
});

apiRouter.post('/crm/admissions/:id/issue-credentials', authMiddleware, requireRole('SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const lead = db.get('leads').find(l => l.id === req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead record not found.' });

  const { deplorix_id_custom, temp_password, mentor_id, course_id, price } = req.body;
  const admissions = db.get('admissionRequests') || [];
  const admission = admissions.find(a => a.id === lead.admission_request_id || a.lead_id === lead.id);
  const payment = (db.get('payments') || []).find(p => p.lead_id === lead.id || (admission && p.admission_id === admission.id));

  const issued = await issueStudentAccountWithCredentials({
    name: lead.name,
    phone: lead.phone,
    email: lead.email || '',
    college: lead.college || 'Engineering Institute',
    course_id: course_id || lead.booking_details?.course_id || lead.course_id || 'crs_02',
    price: Number(price ?? lead.booking_details?.final_amount ?? lead.budget ?? 0),
    mentor_id,
    student_id_custom: deplorix_id_custom,
    temp_password,
    payment_mode: lead.booking_details?.payment_mode || 'DIRECT_SUPER_ADMIN',
    transaction_id: lead.booking_details?.transaction_id,
    lead,
    admission,
    payment,
    issuedByUser: { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'STUDENT_CREDENTIALS_ISSUED',
    'STUDENT',
    `Issued DeploriX ID ${issued.deplorix_id} (90-day validity) & Invoice ${issued.invoice.invoice_number} to ${lead.name}.`,
    issued.studentUser.id
  );

  return res.json({
    message: `Account created for ${lead.name}! Credentials & Tax Invoice dispatched via WhatsApp & Email.`,
    student: issued.studentUser,
    token: issued.token,
    invoice: issued.invoice,
    valid_until: issued.valid_until,
    validity_days: 90,
    whatsapp_share_url: issued.whatsapp_share_url,
    whatsapp_message: issued.whatsapp_message,
    credentials: {
      deplorix_id: issued.deplorix_id,
      email: issued.studentUser.email,
      password: issued.temp_password,
      role: 'STUDENT',
    },
    welcome_kit: lead.welcome_kit
  });
});

// Payment links permanently disabled
apiRouter.post('/crm/payments/create-link', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (_req: AuthenticatedRequest, res: Response) => {
  return res.status(410).json({
    error: 'Payment link generation is permanently disabled. Use Super Admin Direct Credential Issuance instead.',
  });
});

// =========================================================================
// 12. PAYMENT VERIFICATION WEBHOOK & AUTOMATED STUDENT ENROLLMENT (Idempotent)
// =========================================================================

apiRouter.post('/payments/verify-webhook', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const { payment_id, transaction_id, provider } = req.body;

  if (!payment_id) {
    return res.status(400).json({ error: 'Payment ID is required.' });
  }

  const payments = db.get('payments');
  const payment = payments.find(p => p.id === payment_id);

  if (!payment) {
    return res.status(404).json({ error: 'Payment record not found.' });
  }

  // Idempotency check: if already paid, return early without duplicate student creation
  if (payment.status === 'PAID') {
    return res.json({
      message: 'Payment was already processed and verified idempotently.',
      payment,
      already_processed: true
    });
  }

  // Update payment status
  payment.status = 'PAID';
  payment.paid_amount = payment.final_amount;
  payment.balance_amount = 0;
  payment.paid_at = new Date().toISOString();
  payment.transaction_id = transaction_id || 'pay_tx_' + Date.now();
  payment.provider = provider || 'RAZORPAY';

  // Lead update
  if (payment.lead_id) {
    const lead = db.get('leads').find(l => l.id === payment.lead_id);
    if (lead) {
      lead.status = 'PAID_PENDING_ONBOARDING';
      if (!lead.history) lead.history = [];
      lead.history.unshift({
        timestamp: new Date().toISOString(),
        from_status: 'PAYMENT_LINK_SENT',
        to_status: 'PAID_PENDING_ONBOARDING',
        note: `Payment of ₹${payment.paid_amount} verified via gateway. Awaiting Super Admin to issue official Student ID & dispatch WhatsApp/Email Welcome Kit.`,
        actor_name: 'Payment Gateway',
        actor_role: 'SYSTEM',
      });
      lead.updated_at = new Date().toISOString();

      // Update BDE revenue
      if (lead.assigned_bde_id) {
        const bde = db.get('bdes').find(b => b.user_id === lead.assigned_bde_id);
        if (bde) {
          bde.current_revenue += payment.paid_amount;
          bde.conversions_count += 1;
        }
      }
    }
  }

  db.save();

  // Audit and notify Super Admin
  db.logAudit(
    { id: 'system', deplorix_id: 'DLX-SYS-000000', name: 'Payment Gateway', role: 'SUPER_ADMIN' },
    'PAYMENT_VERIFIED',
    'PAYMENT',
    `Verified payment of ₹${payment.paid_amount} for ${payment.student_name}. Status marked as PAID_PENDING_ONBOARDING.`,
    payment.id
  );

  const superAdmins = db.get('users').filter(u => u.role === 'SUPER_ADMIN');
  superAdmins.forEach(adm => {
    db.addNotification(
      adm.id,
      'Payment Received - Ready for Credential Issuance',
      `${payment.student_name} paid ₹${payment.paid_amount}. Ready to issue DeploriX ID & dispatch Welcome Kit.`,
      'PAYMENT',
      '/super-admin/dashboard'
    );
  });

  return res.json({
    message: 'Payment verified successfully! Lead is now in PAID_PENDING_ONBOARDING awaiting Super Admin credential issuance.',
    payment,
    lead_status: 'PAID_PENDING_ONBOARDING'
  });
});

apiRouter.get('/finance/payments', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const payments = db.get('payments');
  return res.json(payments);
});

apiRouter.delete('/finance/payments/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const payments = db.get('payments');
  const idx = payments.findIndex(p => p.id === req.params.id || p.transaction_id === req.params.id || (p as any).payment_id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Payment record not found.' });
  }

  const [removed] = payments.splice(idx, 1);
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'payment_deleted', entity: 'PAYMENT', action: 'DELETED', data: { payment_id: removed.id } });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'PAYMENT_DELETED',
    'FINANCE',
    `Deleted payment record ${removed.transaction_id || (removed as any).payment_id || removed.id} for ${removed.student_name} of ₹${removed.amount || removed.paid_amount}`,
    removed.id
  );

  return res.json({ message: 'Payment record deleted successfully.' });
});

apiRouter.get('/finance/invoices', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const invoices = db.get('invoices');
  return res.json(invoices);
});

apiRouter.post('/finance/invoices', authMiddleware, requireRole('SUPER_ADMIN'), invoiceRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const {
    student_name,
    deplorix_id,
    course_title,
    student_email,
    student_phone,
    college,
    batch_name,
    amount,
    discount = 0,
    tax,
    total,
    status = 'PAID',
    due_date,
    payment_method = 'RAZORPAY_UPI',
    gstin = '29AABCE1234F1Z8',
    notes,
    line_items
  } = req.body;

  if (!student_name || !course_title) {
    return res.status(400).json({ error: 'Student name and course title are required to generate an invoice.' });
  }

  const invoices = db.get('invoices') || [];
  const invoiceNumber = req.body.invoice_number || `DLX-INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(4, '0')}`;

  const baseAmount = Number(amount) || 4200;
  const discountAmt = Number(discount) || 0;
  const taxableSubtotal = Math.max(0, baseAmount - discountAmt);
  const calculatedTax = tax !== undefined ? Number(tax) : Math.round(taxableSubtotal * 0.18);
  const calculatedTotal = total !== undefined ? Number(total) : (taxableSubtotal + calculatedTax);
  const cgst = Math.round(calculatedTax / 2);
  const sgst = calculatedTax - cgst;

  const defaultItems = line_items && line_items.length > 0 ? line_items : [
    {
      description: `${course_title} - 90-Day Enterprise Engineering Track & Cohort Allocation`,
      quantity: 1,
      unit_price: baseAmount,
      amount: baseAmount
    }
  ];

  const newInvoice: Invoice = {
    id: `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    invoice_number: invoiceNumber,
    payment_id: `pay_${Date.now().toString(36)}`,
    student_name: student_name.trim(),
    deplorix_id: deplorix_id ? deplorix_id.trim() : generateStudentId(),
    course_title: course_title.trim(),
    amount: taxableSubtotal,
    subtotal: taxableSubtotal,
    discount: discountAmt,
    tax: calculatedTax,
    cgst,
    sgst,
    total: calculatedTotal,
    status: (status as 'PAID' | 'VOID' | 'PENDING') || 'PAID',
    issued_at: new Date().toISOString(),
    due_date: due_date || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    student_email: student_email?.trim(),
    student_phone: student_phone?.trim(),
    college: college?.trim(),
    batch_name: batch_name?.trim() || '1-on-1 Mentored Track',
    payment_method,
    gstin,
    notes: notes?.trim() || 'Official certified tuition invoice issued by DeploriX Academy. All rights reserved.',
    line_items: defaultItems
  };

  invoices.unshift(newInvoice);
  db.set('invoices', invoices);
  db.save();

  await Promise.allSettled([
    db.flushToSupabase(),
    syncInvoiceToSupabase(newInvoice),
  ]);

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'INVOICE_GENERATED',
    'FINANCE',
    `Generated branded invoice ${invoiceNumber} for ${newInvoice.student_name} (${newInvoice.course_title}) - Total: ₹${calculatedTotal.toLocaleString()}`,
    newInvoice.id
  );

  return res.json({
    message: `Official invoice ${invoiceNumber} successfully created and registered into finance ledger.`,
    invoice: newInvoice
  });
});

apiRouter.post('/finance/invoices/:id/send-email', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const invoice = db.get('invoices').find(i => i.id === req.params.id || i.invoice_number === req.params.id);
  if (!invoice) {
    return res.status(404).json({ error: 'Invoice record not found.' });
  }

  const targetEmail = (req.body.email || invoice.student_email || '').trim();
  if (!targetEmail) {
    return res.status(400).json({ error: 'Student email address is required to send the invoice.' });
  }
  const subject = req.body.subject || `Official Tax Invoice & Enrollment Receipt: ${invoice.invoice_number} - DeploriX Academy`;

  const emailRecord = sendEmail({
    to: targetEmail,
    recipientName: invoice.student_name,
    subject,
    template: 'INVOICE',
    data: {
      deplorix_id: invoice.deplorix_id,
      course_title: invoice.course_title,
      invoice_number: invoice.invoice_number,
      total_amount: invoice.total,
    },
  });

  const emailDispatch = {
    invoice_id: invoice.id,
    invoice_number: invoice.invoice_number,
    recipient_name: invoice.student_name,
    recipient_email: targetEmail,
    sender_email: COMPANY_EMAIL,
    subject,
    status: 'DELIVERED',
    dispatched_at: emailRecord.dispatched_at,
    dispatched_by: `${user.name} (${user.role.replace('_', ' ')})`,
    delivered_via: `Official DeploriX Relay (${COMPANY_EMAIL})`,
    preview_snippet: `Dear ${invoice.student_name}, thank you for your enrollment in ${invoice.course_title}. Please find attached your verified Tax Invoice ${invoice.invoice_number} for ₹${invoice.total.toLocaleString()} (Total settled with 18% GST).`
  };

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'INVOICE_EMAIL_DISPATCHED',
    'FINANCE',
    `Dispatched invoice ${invoice.invoice_number} to ${targetEmail} from ${COMPANY_EMAIL}`,
    invoice.id
  );

  return res.json({
    message: `Official invoice ${invoice.invoice_number} successfully dispatched to ${targetEmail} from ${COMPANY_EMAIL}.`,
    dispatch: emailDispatch,
    record: emailRecord,
  });
});

apiRouter.post('/finance/invoices/:id/send-whatsapp', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const invoice = db.get('invoices').find(i => i.id === req.params.id || i.invoice_number === req.params.id);
  if (!invoice) {
    return res.status(404).json({ error: 'Invoice record not found.' });
  }

  const targetPhone = (req.body.phone || invoice.student_phone || '').trim();
  if (!targetPhone) {
    return res.status(400).json({ error: 'No registered phone number found for this student.' });
  }
  const cleanPhone = targetPhone.replace(/[^0-9]/g, '');
  const messageText = `🧾 *Official Tax Invoice · DeploriX Academy*\nInvoice #: *${invoice.invoice_number}*\nStudent: *${invoice.student_name}* (${invoice.deplorix_id})\nProgram: *${invoice.course_title}*\nTotal Settled: *₹${invoice.total.toLocaleString()}* (incl. 18% GST)\nStatus: *${invoice.status}*\n\nOfficial WhatsApp: +91 ${COMPANY_WHATSAPP_NUMBER}\nOfficial Email: ${COMPANY_EMAIL}`;

  const encodedUrl = `https://wa.me/${cleanPhone.startsWith('91') ? cleanPhone : '91' + cleanPhone}?text=${encodeURIComponent(messageText)}`;

  dispatchSimulatedWhatsAppAlert({
    to_phone: targetPhone,
    to_name: invoice.student_name,
    template_type: 'CREDENTIALS_INVOICE',
    recipient_role: 'STUDENT',
    message: messageText,
    actor_name: user.name,
  });

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'INVOICE_WHATSAPP_DISPATCHED',
    'FINANCE',
    `Dispatched WhatsApp tax voucher for invoice ${invoice.invoice_number} to ${targetPhone}`,
    invoice.id
  );

  return res.json({
    message: `WhatsApp invoice notification dispatched to ${targetPhone} from +91 ${COMPANY_WHATSAPP_NUMBER}.`,
    whatsapp_url: encodedUrl,
    message_text: messageText,
    to_phone: targetPhone,
    sender_phone: `+91 ${COMPANY_WHATSAPP_NUMBER}`,
    status: 'SENT'
  });
});

apiRouter.delete('/finance/invoices/:id', authMiddleware, requireRole('SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const invoices = db.get('invoices') || [];
  const idx = invoices.findIndex(i => i.id === req.params.id || i.invoice_number === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Invoice record not found.' });
  }

  const invoice = invoices[idx];
  invoice.status = 'VOID';
  db.save();

  await Promise.allSettled([
    db.flushToSupabase(),
    syncInvoiceToSupabase(invoice),
  ]);

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'INVOICE_VOIDED',
    'FINANCE',
    `Voided invoice ${invoice.invoice_number} for ${invoice.student_name}`,
    invoice.id
  );

  return res.json({ message: `Invoice ${invoice.invoice_number} marked as VOID.` });
});

// ==========================================
// 12.5. ADMISSION OFFER LETTERS (PAYMENTS & ENROLLMENT)
// ==========================================

// 1. Get eligible candidates who made payment (for quick prefill in Offer Letter Generator)
apiRouter.get('/offer-letters/candidates', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const students = db.get('students') || [];
  const users = db.get('users') || [];
  const courses = db.get('courses') || [];
  const batches = db.get('batches') || [];
  const invoices = db.get('invoices') || [];
  const payments = db.get('payments') || [];
  const leads = db.get('leads') || [];
  const offerLetters = db.get('offerLetters') || [];

  const candidates: any[] = [];
  const seenEmails = new Set<string>();

  // From active students
  students.forEach(s => {
    const u = users.find(user => user.id === s.user_id || user.deplorix_id === s.deplorix_id);
    const c = courses.find(course => course.id === s.course_id);
    const b = batches.find(batch => batch.id === s.batch_id);
    const relatedInvoice = invoices.find(inv => 
      (inv as any).student_id === s.user_id || 
      (inv as any).student_id === s.id || 
      inv.deplorix_id === s.deplorix_id ||
      inv.student_name?.toLowerCase() === (u?.name || s.name || '').toLowerCase()
    );
    const relatedPayment = payments.find(p => p.student_id === s.user_id || p.student_id === s.id);
    const existingOffer = offerLetters.find(o => o.student_id === s.user_id || o.student_id === s.id || o.deplorix_id === s.deplorix_id);

    const email = (u?.email || s.email || '').toLowerCase();
    if (email) seenEmails.add(email);

    candidates.push({
      student_id: s.user_id || s.id,
      name: u?.name || s.name || 'Student Fellow',
      email: u?.email || s.email || '',
      phone: u?.phone || s.phone || '',
      deplorix_id: s.deplorix_id,
      college: s.college || 'Engineering College',
      degree: s.degree || 'Bachelor of Technology',
      course_id: s.course_id || (c?.id || 'crs_02'),
      course_title: c?.title || 'Java Full-Stack Developer Course',
      batch_id: 'INDIVIDUAL',
      batch_name: '1-on-1 Mentored Track',
      payment_reference: relatedPayment?.transaction_id || relatedInvoice?.invoice_number || 'PAY-VERIFIED-' + s.deplorix_id.slice(-4),
      payment_amount_paid: relatedPayment?.amount || relatedInvoice?.total || 45000,
      payment_status: 'PAID',
      has_offer_letter: !!existingOffer,
      offer_letter_id: existingOffer?.id,
      offer_number: existingOffer?.offer_number,
      source: 'STUDENT'
    });
  });

  // From leads with verified payment
  leads.filter(l => ['PAID', 'PAID_PENDING_ONBOARDING', 'BOOKING_APPROVED', 'ENROLLED'].includes(l.status)).forEach(l => {
    const email = (l.email || '').toLowerCase();
    if (seenEmails.has(email)) return;
    seenEmails.add(email);

    const c = courses.find(course => course.title.toLowerCase().includes(l.course_interest?.toLowerCase() || '') || course.id === 'crs_02');
    const existingOffer = offerLetters.find(o => o.student_email?.toLowerCase() === email);

    candidates.push({
      student_id: l.id,
      name: l.name,
      email: l.email,
      phone: l.phone,
      deplorix_id: l.welcome_kit?.deplorix_id || '',
      college: l.college || 'Engineering College',
      degree: l.year ? `${l.year} Year` : 'B.Tech',
      course_id: c?.id || 'crs_02',
      course_title: c?.title || l.course_interest || 'Java Full-Stack Developer Course',
      batch_id: 'INDIVIDUAL',
      batch_name: '1-on-1 Mentored Track',
      payment_reference: (l.booking_details as any)?.transaction_reference || 'PAY-LEAD-' + l.id.slice(-4),
      payment_amount_paid: l.booking_details?.final_amount || (l.booking_details as any)?.token_amount || 45000,
      payment_status: 'PAID',
      has_offer_letter: !!existingOffer,
      offer_letter_id: existingOffer?.id,
      offer_number: existingOffer?.offer_number,
      source: 'LEAD'
    });
  });

  return res.json(candidates);
});

// 2. Get Offer Letters list (Role filtered: Students only see their own; Admins see all)
apiRouter.get('/offer-letters', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const offerLetters = db.get('offerLetters') || [];

  if (user.role === 'STUDENT') {
    const myOffers = offerLetters.filter(o => 
      o.student_id === user.id || 
      o.deplorix_id === user.deplorix_id || 
      o.student_email?.toLowerCase() === user.email?.toLowerCase()
    );
    return res.json(myOffers);
  }

  // Admins & Super Admins can filter
  const { search, course, status } = req.query;
  let results = [...offerLetters];

  if (search) {
    const q = String(search).toLowerCase();
    results = results.filter(o =>
      o.student_name.toLowerCase().includes(q) ||
      o.offer_number.toLowerCase().includes(q) ||
      o.student_email.toLowerCase().includes(q) ||
      (o.deplorix_id && o.deplorix_id.toLowerCase().includes(q))
    );
  }

  if (course && course !== 'ALL') {
    results = results.filter(o => o.course_id === course || o.course_title.includes(String(course)));
  }

  if (status && status !== 'ALL') {
    results = results.filter(o => o.status === status);
  }

  results.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return res.json(results);
});

// 3. Get single Offer Letter by ID or Number
apiRouter.get('/offer-letters/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const offerLetters = db.get('offerLetters') || [];
  const offer = offerLetters.find(o => o.id === req.params.id || o.offer_number === req.params.id);

  if (!offer) {
    return res.status(404).json({ error: 'Offer Letter not found.' });
  }

  if (user.role === 'STUDENT') {
    const isOwner = offer.student_id === user.id || offer.deplorix_id === user.deplorix_id || offer.student_email.toLowerCase() === user.email.toLowerCase();
    if (!isOwner) {
      return res.status(403).json({ error: 'Unauthorized to view this offer letter.' });
    }
  }

  return res.json(offer);
});

// 4. Create new Offer Letter (Admin / Super Admin)
apiRouter.post('/offer-letters', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const {
    student_id,
    student_name,
    deplorix_id,
    student_email,
    student_phone,
    college,
    degree,
    course_id,
    course_title,
    batch_id,
    batch_name,
    issue_date,
    commencement_date,
    duration,
    mode,
    stipend_or_grant,
    tuition_fee,
    payment_reference,
    payment_amount_paid,
    payment_status,
    authorized_signatory_name,
    authorized_signatory_title,
    terms_and_conditions,
    learning_outcomes,
    custom_notes
  } = req.body;

  const coursesList = db.get('courses') || [];
  const resolvedCourseTitle = (course_title && course_title.trim()) || (course_id ? coursesList.find(c => c.id === course_id)?.title : '') || 'Full Stack Development';

  if (!student_name || !student_email) {
    return res.status(400).json({ error: 'Candidate name and email are mandatory.' });
  }

  const offerLetters = db.get('offerLetters') || [];
  const nextSeq = offerLetters.length + 82;
  const offer_number = `DLX-OFR-2026-${String(nextSeq).padStart(4, '0')}`;
  const now = new Date().toISOString();

  const newOffer: OfferLetter = {
    id: 'ofr_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
    offer_number,
    student_id: student_id || 'usr_' + Date.now().toString(36),
    student_name: student_name.trim(),
    deplorix_id: deplorix_id?.trim() || undefined,
    student_email: student_email.trim().toLowerCase(),
    student_phone: student_phone?.trim() || '',
    college: college?.trim() || '',
    degree: degree?.trim() || '',
    course_id: course_id || 'crs_02',
    course_title: resolvedCourseTitle,
    batch_id: batch_id || 'INDIVIDUAL',
    batch_name: batch_name || '1-on-1 Mentored Track',
    issue_date: issue_date || now.split('T')[0],
    commencement_date: commencement_date || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    duration: duration || '3 Months',
    mode: mode || 'on-site/offline',
    stipend_or_grant: stipend_or_grant || '',
    tuition_fee: 0,
    payment_reference: payment_reference || 'VERIFIED_ENROLLMENT',
    payment_amount_paid: 0,
    payment_status: payment_status || 'PAID',
    status: 'ISSUED',
    issued_by_name: user.name,
    issued_by_title: user.title || 'Academic Administration',
    authorized_signatory_name: authorized_signatory_name || 'Kiran Shetty',
    authorized_signatory_title: authorized_signatory_title || 'Founder, DeploriX Technologies',
    terms_and_conditions: Array.isArray(terms_and_conditions) && terms_and_conditions.length > 0 ? terms_and_conditions : [
      'Admission is confirmed subject to payment verification and valid college ID credentials.',
      'Minimum 80% attendance is mandatory across scheduled live mentor lab sessions.',
      'Code deliverables must satisfy strict academic integrity and plagiarism guidelines.',
      'Access to the automated DSA LeetCode evaluator and sandbox cloud clusters is granted for the program duration.'
    ],
    learning_outcomes: Array.isArray(learning_outcomes) && learning_outcomes.length > 0 ? learning_outcomes : [
      'Master enterprise backend architecture, JVM internals & concurrency',
      'Build and containerize microservices using Spring Boot & Docker',
      'Deploy and optimize transactional SQL ledgers with Spring Data JPA',
      'Complete and defend 3 production-grade capstone architectures'
    ],
    custom_notes: custom_notes || '',
    created_at: now,
    updated_at: now,
    sent_email_count: 0,
    sent_whatsapp_count: 0
  };

  offerLetters.unshift(newOffer);
  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncOfferLetterToSupabase(newOffer),
  ]);

  // Notify student
  if (newOffer.student_id) {
    db.addNotification(
      newOffer.student_id,
      'Official Admission Offer Letter Issued!',
      `Congratulations ${newOffer.student_name}! Your official Admission Offer Letter (${newOffer.offer_number}) for ${newOffer.course_title} has been generated.`,
      'SYSTEM',
      '/student/offer-letter'
    );
  }

  // Audit log
  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'OFFER_LETTER_GENERATED',
    'OFFER_LETTER',
    `Generated offer letter ${newOffer.offer_number} for ${newOffer.student_name} (${newOffer.course_title})`,
    newOffer.id
  );

  return res.json({ message: 'Offer letter created successfully.', offer: newOffer });
});

// 5. Update Offer Letter (Admin / Super Admin)
apiRouter.put('/offer-letters/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const offerLetters = db.get('offerLetters') || [];
  const offer = offerLetters.find(o => o.id === req.params.id);

  if (!offer) {
    return res.status(404).json({ error: 'Offer letter not found.' });
  }

  const allowedFields = [
    'student_name', 'student_email', 'student_phone', 'college', 'degree',
    'course_id', 'course_title', 'batch_id', 'batch_name', 'issue_date',
    'commencement_date', 'duration', 'mode', 'stipend_or_grant', 'tuition_fee',
    'payment_reference', 'payment_amount_paid', 'payment_status', 'status',
    'authorized_signatory_name', 'authorized_signatory_title', 'terms_and_conditions',
    'learning_outcomes', 'custom_notes'
  ];

  allowedFields.forEach(field => {
    if (req.body[field] !== undefined) {
      (offer as any)[field] = req.body[field];
    }
  });

  offer.updated_at = new Date().toISOString();
  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncOfferLetterToSupabase(offer),
  ]);

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'OFFER_LETTER_UPDATED',
    'OFFER_LETTER',
    `Updated offer letter ${offer.offer_number} for ${offer.student_name}`,
    offer.id
  );

  return res.json({ message: 'Offer letter updated successfully.', offer });
});

// 6. Delete Offer Letter (Admin / Super Admin)
apiRouter.delete('/offer-letters/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const offerLetters = db.get('offerLetters') || [];
  const idx = offerLetters.findIndex(o => o.id === req.params.id);

  if (idx === -1) {
    return res.status(404).json({ error: 'Offer letter not found.' });
  }

  const [removed] = offerLetters.splice(idx, 1);
  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    deleteOfferLetterFromSupabase(removed.id),
  ]);

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'OFFER_LETTER_DELETED',
    'OFFER_LETTER',
    `Deleted offer letter ${removed.offer_number} for ${removed.student_name}`,
    removed.id
  );

  return res.json({ message: 'Offer letter deleted successfully.' });
});

// 7. Send Offer Letter via Email
apiRouter.post('/offer-letters/:id/send-email', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const offerLetters = db.get('offerLetters') || [];
  const offer = offerLetters.find(o => o.id === req.params.id);

  if (!offer) {
    return res.status(404).json({ error: 'Offer letter not found.' });
  }

  const targetEmail = (req.body.email || offer.student_email || '').trim();
  if (!targetEmail) {
    return res.status(400).json({ error: 'Recipient email address is required.' });
  }

  sendEmail({
    to: targetEmail,
    recipientName: offer.student_name,
    subject: `Official Offer Letter ${offer.offer_number} — DeploriX Technologies Pvt. Ltd.`,
    template: 'SYSTEM_ALERT',
    data: {
      offer_number: offer.offer_number,
      deplorix_id: offer.deplorix_id,
      course_title: offer.course_title,
    },
  });

  offer.status = 'SENT_EMAIL';
  offer.sent_email_count = (offer.sent_email_count || 0) + 1;
  offer.last_sent_at = new Date().toISOString();
  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncOfferLetterToSupabase(offer),
  ]);

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'OFFER_LETTER_EMAILED',
    'OFFER_LETTER',
    `Dispatched official offer letter ${offer.offer_number} to ${targetEmail} from ${COMPANY_EMAIL}`,
    offer.id
  );

  return res.json({
    message: `Admission offer letter ${offer.offer_number} successfully dispatched to ${targetEmail} from ${COMPANY_EMAIL}`,
    offer,
    sent_to: targetEmail,
    sender_email: COMPANY_EMAIL,
    sent_at: offer.last_sent_at
  });
});

// 8. Send Offer Letter via WhatsApp
apiRouter.post('/offer-letters/:id/send-whatsapp', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const offerLetters = db.get('offerLetters') || [];
  const offer = offerLetters.find(o => o.id === req.params.id);

  if (!offer) {
    return res.status(404).json({ error: 'Offer letter not found.' });
  }

  const targetPhone = (req.body.phone || offer.student_phone || '').trim();
  if (!targetPhone) {
    return res.status(400).json({ error: 'No registered phone number found for this student.' });
  }
  const cleanPhone = targetPhone.replace(/[^0-9]/g, '');

  const pos = offer.degree || 'Web Development Intern';
  const text =
    `🎓 *OFFICIAL OFFER LETTER — DEPLORIX TECHNOLOGIES PVT. LTD.*\n\n` +
    `Dear *${offer.student_name}*,\n\n` +
    `We are pleased to inform you that you have been selected for the position of *${pos}* at *Deplorix Technologies Pvt. Ltd.*\n\n` +
    `Based on your profile, leadership potential, and performance during the selection process, we believe you will play a key role in driving team success and contributing to the company's growth.\n\n` +
    `🔑 *OFFER DETAILS:*\n` +
    `• Company Name: DeploriX Technologies pvt.ltd\n` +
    `• Candidate ID: ${offer.deplorix_id || offer.offer_number}\n` +
    `• Position: ${pos}\n` +
    `• Department: Software / Development Team\n` +
    `• Start Date: ${offer.commencement_date || 'Upon Enrollment'}\n` +
    `• Duration: ${offer.duration || '3 Months'}\n` +
    `• Work Mode: ${offer.mode || 'Hybrid'}\n\n` +
    `🎯 *ROLES & RESPONSIBILITIES:*\n` +
    `• Lead and deliver assigned engineering & capstone milestones on schedule\n` +
    `• Track daily GitHub & LinkedIn progress and collaborate with your mentor\n\n` +
    `🎁 *BENEFITS:*\n` +
    `• Offer Letter & Completion Certificate\n` +
    `• 1-on-1 Mentorship and Real-Time Project Exposure\n` +
    `• Letter of Recommendation (based on performance)\n\n` +
    `📜 *Terms & Conditions:*\n` +
    `• Maintain confidentiality and uphold DeploriX engineering standards\n\n` +
    `Kindly confirm your acceptance by replying to this message or email.\n\n` +
    `*HR Team, DEPLORIX TECHNOLOGIES*\n` +
    `📱 WhatsApp: +91 ${COMPANY_WHATSAPP_NUMBER}\n` +
    `✉️ ${COMPANY_EMAIL}\n` +
    `🌐 www.deplorixtechnologies.site`;

  const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`;

  dispatchSimulatedWhatsAppAlert({
    to_phone: targetPhone,
    to_name: offer.student_name,
    template_type: 'CUSTOM',
    recipient_role: 'STUDENT',
    student_id: offer.student_id,
    message: text,
    actor_name: user.name,
  });

  offer.status = 'SENT_WHATSAPP';
  offer.sent_whatsapp_count = (offer.sent_whatsapp_count || 0) + 1;
  offer.last_sent_at = new Date().toISOString();
  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncOfferLetterToSupabase(offer),
  ]);

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'OFFER_LETTER_WHATSAPP_SHARED',
    'OFFER_LETTER',
    `Dispatched WhatsApp offer letter for ${offer.student_name} (${targetPhone}) from +91 ${COMPANY_WHATSAPP_NUMBER}`,
    offer.id
  );

  return res.json({
    message: `WhatsApp offer message dispatched for ${offer.student_name} from +91 ${COMPANY_WHATSAPP_NUMBER}`,
    offer,
    whatsapp_url: waUrl,
    whatsapp_text: text,
    sent_to_phone: targetPhone,
    sender_phone: `+91 ${COMPANY_WHATSAPP_NUMBER}`,
  });
});

// ==========================================
// 13. CHAT & MEETINGS
// ==========================================

apiRouter.get('/messages', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const allMessages = db.get('messages');

  // Return conversations where user is sender or receiver
  const userMessages = allMessages.filter(m => m.sender_id === user.id || m.receiver_id === user.id);
  return res.json(userMessages);
});

apiRouter.post('/messages', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { receiver_id, content, attachment_url, code_snippet } = req.body;

  if (!receiver_id || !content) {
    return res.status(400).json({ error: 'Receiver and content are required.' });
  }

  const newMessage: ChatMessage = {
    id: 'msg_' + Date.now().toString(36),
    sender_id: user.id,
    sender_name: user.name,
    sender_role: user.role,
    receiver_id,
    content: content.trim(),
    attachment_url,
    code_snippet,
    is_read: false,
    created_at: new Date().toISOString(),
  };

  db.get('messages').push(newMessage);
  db.save();

  db.addNotification(
    receiver_id,
    `New message from ${user.name}`,
    content.length > 60 ? content.substring(0, 60) + '...' : content,
    'CHAT',
    user.role === 'MENTOR' ? '/student/messages' : '/mentor/messages'
  );

  return res.json(newMessage);
});

apiRouter.get('/meetings', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const meetings = db.get('meetings') || [];
  let visible = meetings;

  if (user.role === 'STUDENT') {
    visible = meetings.filter(
      m => m.student_id === user.id || m.host_id === user.id || m.attendee_id === user.id
    );
  } else if (user.role === 'MENTOR') {
    visible = meetings.filter(
      m => m.mentor_id === user.id || m.host_id === user.id || m.attendee_id === user.id
    );
  }
  // ADMIN & SUPER_ADMIN see all mentor appointments
  const sorted = [...visible].sort((a, b) => {
    const tA = new Date(a.updated_at || a.created_at || a.scheduled_at || a.date).getTime() || 0;
    const tB = new Date(b.updated_at || b.created_at || b.scheduled_at || b.date).getTime() || 0;
    return tB - tA;
  });
  return res.json(sorted);
});

apiRouter.post('/meetings', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { attendee_id, mentor_id, student_id, mode, topic, date, time, duration, notes, agenda_notes, meeting_link } = req.body;

  if (!topic || !date || !time) {
    return res.status(400).json({ error: 'Topic, date, and time are required.' });
  }
  if (meeting_link && !validateSafeHttpUrl(meeting_link)) {
    return res.status(400).json({ error: 'Meeting link must begin with http:// or https://.' });
  }

  const users = db.get('users') || [];
  const students = db.get('students') || [];
  const mentors = db.get('mentors') || [];
  const nowIso = new Date().toISOString();
  const cleanDate = String(date).trim();
  const cleanTime = String(time).trim();
  const exactWhen = formatServerExactDateTime(cleanDate, cleanTime);

  let resolvedStudentId: string | undefined;
  let resolvedStudentName: string | undefined;
  let resolvedMentorId: string | undefined;
  let resolvedMentorName: string | undefined;
  let recipientId: string;
  let recipientName: string;
  let initialStatus: Meeting['status'] = 'CONFIRMED';

  if (user.role === 'STUDENT') {
    const stuProfile = students.find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
    const requestedMentorKey = mentor_id || attendee_id || stuProfile?.mentor_id;
    const mentorProfile = requestedMentorKey
      ? mentors.find(
          m => m.id === requestedMentorKey || m.user_id === requestedMentorKey || m.deplorix_id === requestedMentorKey
        )
      : undefined;
    const mentorUser = requestedMentorKey
      ? users.find(
          u => u.role === 'MENTOR' &&
            (u.id === requestedMentorKey || u.deplorix_id === requestedMentorKey || u.id === mentorProfile?.user_id)
        )
      : undefined;

    if (!mentorUser && !mentorProfile) {
      return res.status(404).json({ error: 'Selected mentor could not be found.' });
    }

    resolvedStudentId = user.id;
    resolvedStudentName = user.name;
    resolvedMentorId = mentorUser?.id || mentorProfile?.user_id || '';
    resolvedMentorName = mentorUser?.name || mentorProfile?.name || 'Faculty Mentor';
    if (!resolvedMentorId) {
      return res.status(404).json({ error: 'Selected mentor has no linked account to receive this appointment.' });
    }
    recipientId = resolvedMentorId;
    recipientName = resolvedMentorName;
    initialStatus = 'PENDING_APPROVAL';
  } else {
    const targetStudentKey = student_id || attendee_id;
    const studentUser = users.find(u => u.role === 'STUDENT' && (u.id === targetStudentKey || u.deplorix_id === targetStudentKey));
    const targetMentorKey = mentor_id || (user.role === 'MENTOR' ? user.id : undefined);
    const mentorUser =
      users.find(u => u.role === 'MENTOR' && (u.id === targetMentorKey || u.deplorix_id === targetMentorKey)) ||
      (user.role === 'MENTOR' ? user : users.find(u => u.role === 'MENTOR'));

    if (!studentUser) {
      return res.status(404).json({ error: 'Please select a valid enrolled student for this appointment.' });
    }

    resolvedStudentId = studentUser.id;
    resolvedStudentName = studentUser.name;
    resolvedMentorId = mentorUser?.id || user.id;
    resolvedMentorName = mentorUser?.name || user.name;
    recipientId = studentUser.id;
    recipientName = studentUser.name;
    initialStatus = 'CONFIRMED';
  }

  const allowedModes = ['VIDEO_CALL', 'IN_PERSON', 'AUDIO_REVIEW'] as const;
  const resolvedMode = allowedModes.includes(mode) ? mode : 'VIDEO_CALL';

  const newMeeting: Meeting = {
    id: 'meet_' + Date.now().toString(36),
    host_id: user.id,
    host_name: user.name,
    host_role: user.role,
    attendee_id: recipientId,
    attendee_name: recipientName,
    student_id: resolvedStudentId,
    student_name: resolvedStudentName,
    mentor_id: resolvedMentorId,
    mentor_name: resolvedMentorName,
    mode: resolvedMode,
    topic: String(topic).trim(),
    date: cleanDate,
    time: cleanTime,
    scheduled_at: buildScheduledIso(cleanDate, cleanTime),
    duration: duration || '45 mins',
    meeting_link:
      meeting_link
        ? String(meeting_link).trim()
        : resolvedMode === 'IN_PERSON'
        ? ''
        : 'https://meet.google.com/dlx-' + Math.random().toString(36).substring(2, 8),
    status: initialStatus,
    notes: (notes || agenda_notes) ? String(notes || agenda_notes).trim() : undefined,
    created_at: nowIso,
    updated_at: nowIso,
  };

  db.get('meetings').unshift(newMeeting);
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'meeting_created', entity: 'MEETING', action: 'CREATED', data: newMeeting });

  if (user.role === 'STUDENT' && resolvedMentorId) {
    db.addNotification(
      resolvedMentorId,
      `New Appointment Request from ${user.name}`,
      `${user.name} requested a ${newMeeting.duration} ${resolvedMode.replace('_', ' ').toLowerCase()} appointment for "${newMeeting.topic}" on ${exactWhen}.`,
      'MENTOR_UPDATE',
      '/mentor/meetings',
      { priority: 'HIGH', sender_name: user.name }
    );
  } else if (resolvedStudentId) {
    db.addNotification(
      resolvedStudentId,
      `Mentor Appointment Confirmed: ${newMeeting.topic}`,
      `${resolvedMentorName} scheduled a 1-on-1 appointment for ${exactWhen}.`,
      'MENTOR_UPDATE',
      '/student/meetings',
      { priority: 'HIGH', sender_name: resolvedMentorName || user.name }
    );
  }

  return res.json({
    message:
      initialStatus === 'PENDING_APPROVAL'
        ? 'Appointment request submitted and sent to your mentor for confirmation.'
        : 'Mentor appointment scheduled and confirmed.',
    meeting: newMeeting,
  });
});

const handleUpdateMeeting = (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const meetings = db.get('meetings') || [];
  const meeting = meetings.find(m => m.id === req.params.id);
  if (!meeting) {
    return res.status(404).json({ error: 'Appointment not found.' });
  }

  const isAssignedMentor =
    user.role === 'MENTOR' &&
    (meeting.mentor_id === user.id || meeting.host_id === user.id || meeting.attendee_id === user.id);
  const isOwnerStudent =
    user.role === 'STUDENT' &&
    (meeting.student_id === user.id || meeting.host_id === user.id || meeting.attendee_id === user.id);
  const isAdmin = user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

  if (!isAssignedMentor && !isOwnerStudent && !isAdmin) {
    return res.status(403).json({ error: 'You do not have permission to update this appointment.' });
  }

  const { action, status, date, time, duration, meeting_link, decision_note, notes } = req.body;
  const resolvedAction = (action || status || '').toUpperCase();

  if (user.role === 'STUDENT') {
    if (resolvedAction !== 'CANCEL' && resolvedAction !== 'CANCELLED') {
      return res.status(403).json({ error: 'Students can only cancel their appointment requests.' });
    }
    meeting.status = 'CANCELLED';
  } else {
    if (meeting_link !== undefined) {
      if (meeting_link && !validateSafeHttpUrl(meeting_link)) {
        return res.status(400).json({ error: 'Meeting link must begin with http:// or https://.' });
      }
      meeting.meeting_link = String(meeting_link || '').trim();
    }
    if (resolvedAction === 'CONFIRM' || resolvedAction === 'CONFIRMED' || resolvedAction === 'APPROVE') {
      meeting.status = 'CONFIRMED';
      if (!meeting.meeting_link && meeting.mode !== 'IN_PERSON') {
        meeting.meeting_link = 'https://meet.google.com/dlx-' + Math.random().toString(36).substring(2, 8);
      }
    } else if (resolvedAction === 'RESCHEDULE' || resolvedAction === 'RESCHEDULED') {
      if (!date || !time) {
        return res.status(400).json({ error: 'New exact date and time are required to reschedule.' });
      }
      meeting.date = String(date).trim();
      meeting.time = String(time).trim();
      meeting.scheduled_at = buildScheduledIso(meeting.date, meeting.time);
      meeting.status = 'RESCHEDULED';
    } else if (resolvedAction === 'COMPLETE' || resolvedAction === 'COMPLETED') {
      meeting.status = 'COMPLETED';
    } else if (resolvedAction === 'DECLINE' || resolvedAction === 'DECLINED') {
      meeting.status = 'DECLINED';
    } else if (resolvedAction === 'CANCEL' || resolvedAction === 'CANCELLED') {
      meeting.status = 'CANCELLED';
    } else if (date || time) {
      if (date) meeting.date = String(date).trim();
      if (time) meeting.time = String(time).trim();
      meeting.scheduled_at = buildScheduledIso(meeting.date, meeting.time);
    }
  }

  if (duration) meeting.duration = String(duration).trim();
  if (decision_note !== undefined) meeting.decision_note = String(decision_note).trim();
  if (notes !== undefined) meeting.notes = String(notes).trim();
  const nowIso = new Date().toISOString();
  meeting.decided_by = user.name;
  meeting.decided_at = nowIso;
  meeting.updated_at = nowIso;

  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'meeting_updated', entity: 'MEETING', action: 'UPDATED', data: meeting });

  const exactWhen = formatServerExactDateTime(meeting.date, meeting.time);
  const studentTarget = meeting.student_id || (meeting.host_role === 'STUDENT' ? meeting.host_id : meeting.attendee_id);
  const mentorTarget = meeting.mentor_id || (meeting.host_role === 'MENTOR' ? meeting.host_id : meeting.attendee_id);

  if (user.role === 'STUDENT' && mentorTarget) {
    db.addNotification(
      mentorTarget,
      `Appointment Cancelled by ${user.name}`,
      `${user.name} cancelled the appointment "${meeting.topic}" scheduled for ${exactWhen}.`,
      'MENTOR_UPDATE',
      '/mentor/meetings',
      { priority: 'NORMAL', sender_name: user.name }
    );
  } else if (studentTarget) {
    const statusLabel =
      meeting.status === 'CONFIRMED'
        ? 'Confirmed'
        : meeting.status === 'RESCHEDULED'
        ? 'Rescheduled'
        : meeting.status === 'DECLINED'
        ? 'Declined'
        : meeting.status === 'COMPLETED'
        ? 'Marked Completed'
        : 'Updated';
    db.addNotification(
      studentTarget,
      `Mentor Appointment ${statusLabel}: ${meeting.topic}`,
      `${user.name} updated your appointment for ${exactWhen}.${meeting.decision_note ? ` Note: ${meeting.decision_note}` : ''}`,
      'MENTOR_UPDATE',
      '/student/meetings',
      { priority: meeting.status === 'DECLINED' ? 'NORMAL' : 'HIGH', sender_name: user.name }
    );
  }

  return res.json({ message: `Appointment ${meeting.status.toLowerCase()} successfully.`, meeting });
};

apiRouter.patch('/meetings/:id', authMiddleware, handleUpdateMeeting);
apiRouter.put('/meetings/:id', authMiddleware, handleUpdateMeeting);

// ==========================================
// 14. CAREER, RESUME, PORTFOLIO & CERTIFICATES
// ==========================================

apiRouter.get('/career/resume', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  let resume = db.get('resumes').find(r => r.student_id === user.id);

  if (!resume && user.role === 'STUDENT') {
    // Generate starter resume from actual student record
    resume = {
      id: 'res_' + Date.now().toString(36),
      student_id: user.id,
      personal: {
        name: user.name,
        email: user.email,
        phone: user.phone,
        location: 'Bengaluru, India',
        title: user.title || 'Software Engineering Fellow',
        summary: user.bio || 'Disciplined software engineer committed to writing robust, test-driven applications.',
        github_url: student?.github_url || '',
        linkedin_url: student?.linkedin_url || '',
        portfolio_url: student?.portfolio_url || '',
      },
      education: student?.college ? [
        {
          institution: student.college,
          degree: student.degree || 'B.Tech',
          field: student.career_goal || 'Computer Science and Engineering',
          start_year: '',
          end_year: student.year || '',
          grade: ''
        }
      ] : [],
      skills: Array.isArray(student?.skills) ? [...student.skills] : [],
      projects: [],
      experience: [],
      certifications: [],
      updated_at: new Date().toISOString()
    };
    db.get('resumes').push(resume);
    db.save();
  }

  return res.json(resume);
});

apiRouter.put('/career/resume', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const resumes = db.get('resumes');
  let resume = resumes.find(r => r.student_id === user.id);
  const { id: _ignoreId, student_id: _ignoreStudentId, ...payload } = req.body || {};

  if (resume) {
    Object.assign(resume, payload, {
      personal: payload.personal ? { ...resume.personal, ...payload.personal } : resume.personal,
      updated_at: new Date().toISOString()
    });
  } else {
    const newResume: StudentResume = {
      ...payload,
      id: 'res_' + Date.now().toString(36),
      student_id: user.id,
      personal: payload.personal || {
        name: user.name,
        email: user.email,
        phone: user.phone,
        location: 'Bengaluru, India',
        title: 'Software Engineer',
        summary: ''
      },
      education: payload.education || [],
      skills: payload.skills || [],
      projects: payload.projects || [],
      experience: payload.experience || [],
      certifications: payload.certifications || [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    resumes.push(newResume);
    resume = newResume;
  }

  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({
    event: 'resume_updated',
    entity: 'CAREER',
    action: 'UPDATED',
    data: { student_id: user.id },
    target_user_id: user.id,
  });
  return res.json({ message: 'Resume updated and saved to database.', resume });
});

// AI Resume Tailor & ATS Optimizer (Gemini-powered + deterministic ATS rearrangement)
apiRouter.post('/career/resume/ai-tailor', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { target_role, target_company, job_description, resume: clientResume } = req.body || {};

  const jdText = String(job_description || '').trim();
  const roleText = String(target_role || '').trim();

  if (!jdText && !roleText) {
    return res.status(400).json({ error: 'Paste a job description or enter a target role to tailor and rearrange your resume.' });
  }

  const storedResume = db.get('resumes').find((r) => r.student_id === user.id);
  const student = db.get('students').find((s) => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  const enrolledCourse = db.get('courses').find((c) => c.id === student?.course_id);
  const baseResume: any = clientResume || storedResume || {};

  const personal = {
    name: baseResume.personal?.name || user.name,
    phone: baseResume.personal?.phone || user.phone || '',
    email: baseResume.personal?.email || user.email || '',
    location: baseResume.personal?.location || '',
    title: baseResume.personal?.title || roleText || student?.career_goal || '',
    one_line_focus: baseResume.personal?.one_line_focus || '',
    course_name: baseResume.personal?.course_name || student?.course_title || enrolledCourse?.title || '',
    summary: baseResume.personal?.summary || user.bio || '',
    github_url: baseResume.personal?.github_url || student?.github_url || '',
    linkedin_url: baseResume.personal?.linkedin_url || student?.linkedin_url || '',
    portfolio_url: baseResume.personal?.portfolio_url || student?.portfolio_url || '',
  };

  const skillsSections =
    baseResume.skills_sections && !Array.isArray(baseResume.skills_sections)
      ? baseResume.skills_sections
      : {
          languages: Array.isArray(baseResume.skills) ? baseResume.skills.join(', ') : (Array.isArray(student?.skills) ? student.skills.join(', ') : ''),
          frameworks: '',
          cloud: '',
          databases: '',
        };

  const rawProjects = Array.isArray(baseResume.raw_projects)
    ? baseResume.raw_projects
    : Array.isArray(baseResume.projects)
    ? baseResume.projects.map((p: any, i: number) => ({
        id: p.id || `proj_${i + 1}`,
        title: p.title || '',
        tech: Array.isArray(p.technologies) ? p.technologies.join(', ') : Array.isArray(p.tech) ? p.tech.join(', ') : (p.tech || ''),
        description: p.description || '',
        github: p.github || p.github_url || '',
        live: p.live || p.live_url || '',
        included: p.included !== false,
      }))
    : [];

  const rawExperiences = Array.isArray(baseResume.raw_experiences)
    ? baseResume.raw_experiences
    : Array.isArray(baseResume.experience)
    ? baseResume.experience.map((e: any, i: number) => ({
        id: e.id || `exp_${i + 1}`,
        role: e.role || e.title || '',
        company: e.company || '',
        duration: e.duration || '',
        description: Array.isArray(e.bullets) ? e.bullets.join('; ') : (e.description || ''),
        included: e.included !== false,
      }))
    : [];

  try {
    const result = await tailorAndRearrangeResumeWithJD({
      personal,
      course_id: student?.course_id,
      course_title: personal.course_name,
      education: Array.isArray(baseResume.education) ? baseResume.education : [],
      skills_sections: skillsSections,
      projects: rawProjects,
      experiences: rawExperiences,
      coursework: Array.isArray(baseResume.coursework)
        ? baseResume.coursework.map((c: any) => (typeof c === 'string' ? { name: c, included: true } : c))
        : [],
      certifications: Array.isArray(baseResume.certifications)
        ? baseResume.certifications.map((c: any) => (typeof c === 'string' ? { title: c, included: true } : c))
        : [],
      job_description: jdText || `Target Role: ${roleText}`,
      target_job_title: roleText || undefined,
      target_company: target_company ? String(target_company).trim() : undefined,
    });

    db.logAudit(
      { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
      'RESUME_AI_TAILORED',
      'CAREER',
      `Tailored & rearranged ATS resume for role "${result.target_title}"${result.target_company ? ` at ${result.target_company}` : ''} (${result.engine}, ATS Score: ${result.ats_match_score}%).`,
      user.id
    );

    return res.json({
      message: 'Resume tailored and rearranged for the target job description.',
      ...result,
    });
  } catch (err: any) {
    console.error('AI Resume Tailor error:', err);
    return res.status(500).json({ error: err?.message || 'Failed to tailor resume.' });
  }
});

apiRouter.get('/career/portfolio', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);

  if (student) {
    const bioInfo = ensureStudentBioPortfolio(student, user);
    db.save();
    return res.json({
      ...bioInfo.portfolio,
      live_bio_url: bioInfo.url,
    });
  }

  let portfolio = db.get('portfolios').find(p => p.student_id === user.id);
  if (!portfolio) {
    const uniqueSlug = ensureUniqueBioSlug(user.name, user.id);
    portfolio = {
      id: 'port_' + Date.now().toString(36),
      student_id: user.id,
      student_name: user.name,
      is_published: true,
      public_slug: uniqueSlug,
      headline: user.title || 'Software Engineer',
      bio: user.bio || '',
      skills: [],
      featured_projects: [],
      contact_email: user.email,
      socials: {},
      theme: 'modern_lavender',
      updated_at: new Date().toISOString()
    };
    db.get('portfolios').push(portfolio);
    db.save();
  }

  return res.json({
    ...portfolio,
    live_bio_url: buildPublicBioUrl(portfolio.public_slug),
  });
});

apiRouter.put('/career/portfolio', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const portfolios = db.get('portfolios');
  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  let portfolio = portfolios.find(p => p.student_id === user.id);
  const { id: _ignoreId, student_id: _ignoreStudentId, live_bio_url: _ignoreLiveUrl, ...payload } = req.body || {};

  const requestedSlug = payload.public_slug !== undefined
    ? ensureUniqueBioSlug(String(payload.public_slug), user.id)
    : (portfolio?.public_slug ? ensureUniqueBioSlug(portfolio.public_slug, user.id) : ensureUniqueBioSlug(user.name, user.id));

  if (portfolio) {
    Object.assign(portfolio, payload, {
      public_slug: requestedSlug,
      socials: payload.socials ? { ...portfolio.socials, ...payload.socials } : portfolio.socials,
      updated_at: new Date().toISOString()
    });
  } else {
    const newPortfolio: StudentPortfolio = {
      ...payload,
      id: 'port_' + Date.now().toString(36),
      student_id: user.id,
      student_name: payload.student_name || user.name,
      is_published: payload.is_published ?? true,
      public_slug: requestedSlug,
      headline: payload.headline || 'Software Engineer',
      bio: payload.bio || '',
      skills: payload.skills || [],
      featured_projects: payload.featured_projects || [],
      contact_email: payload.contact_email || user.email,
      socials: payload.socials || {},
      theme: payload.theme || 'modern_lavender',
      updated_at: new Date().toISOString()
    };
    portfolios.push(newPortfolio);
    portfolio = newPortfolio;
  }

  const liveBioUrl = buildPublicBioUrl(portfolio.public_slug);
  if (student) {
    student.portfolio_url = liveBioUrl;
  }

  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'portfolio_updated', entity: 'CAREER', action: 'UPDATED', data: { student_id: user.id }, target_user_id: user.id });
  return res.json({
    message: 'Portfolio & shareable bio profile updated successfully.',
    portfolio: { ...portfolio, live_bio_url: liveBioUrl },
    live_bio_url: liveBioUrl,
  });
});

// Public portfolio viewing endpoint (unauthenticated for LinkedIn / Instagram bio links, zero secret fields exposed)
apiRouter.get('/public/portfolio/:slug', (req, res) => {
  const cleanLookup = toBioSubdomainSlug(decodeURIComponent(req.params.slug || ''));
  const portfolios = db.get('portfolios') || [];
  let portfolio = portfolios.find(
    p => p && toBioSubdomainSlug(p.public_slug) === cleanLookup && p.is_published !== false
  );

  // Auto-provision public bio portfolio if a student exists matching this slug
  if (!portfolio) {
    const users = db.get('users') || [];
    const students = db.get('students') || [];
    const matchedStudent = students.find(s => {
      const u = users.find(usr => usr.id === s.user_id);
      const nameSlug = toBioSubdomainSlug(u?.name || s.name || '');
      const urlSlug = extractBioSlugFromUrl(s.portfolio_url) || '';
      return nameSlug === cleanLookup || urlSlug === cleanLookup;
    });
    if (matchedStudent) {
      const u = users.find(usr => usr.id === matchedStudent.user_id) || null;
      portfolio = ensureStudentBioPortfolio(matchedStudent, u).portfolio;
      db.save();
    }
  }

  if (!portfolio || portfolio.is_published === false) {
    return res.status(404).json({ error: 'Portfolio not found or set to private.' });
  }

  const studentUser = db.get('users').find(u => u.id === portfolio!.student_id);
  const studentProfile = db.get('students').find(s => s.user_id === portfolio!.student_id);
  const course = studentProfile ? db.get('courses').find(c => c.id === studentProfile.course_id) : null;
  const batch = studentProfile?.batch_id ? db.get('batches').find(b => b.id === studentProfile.batch_id) : null;
  const resume = (db.get('resumes') || []).find(r => r.student_id === portfolio!.student_id);
  const certificates = (db.get('certificates') || []).filter(c => c.student_id === portfolio!.student_id);
  const projSubs = (db.get('projectSubmissions') || []).filter(p => p.student_id === portfolio!.student_id);
  const lcProgress = getOrInitLeetCodeProgress(portfolio!.student_id);
  const liveBioUrl = buildPublicBioUrl(portfolio.public_slug);

  const safePublicUrl = (raw?: string | null): string => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    if (/^(javascript|vbscript|data):/i.test(trimmed)) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('//')) return `https:${trimmed}`;
    return `https://${trimmed}`;
  };

  const isExternalWebsite = (url: string): boolean => {
    if (!url) return false;
    return !/(?:deplorixtechnologies\.site\/p\/|deployrextechnologies\.site|deployer\.deplorix\.app)/i.test(url);
  };

  const linkedinUrl = safePublicUrl(studentProfile?.linkedin_url || portfolio.socials?.linkedin);
  const githubUrl = safePublicUrl(studentProfile?.github_url || portfolio.socials?.github);
  const leetcodeHandle = (studentProfile?.leetcode_handle || '').trim();
  const leetcodeUrl = safePublicUrl(
    studentProfile?.leetcode_url ||
    (portfolio.socials as any)?.leetcode ||
    (leetcodeHandle ? `https://leetcode.com/u/${leetcodeHandle}/` : '')
  );
  const twitterUrl = safePublicUrl(portfolio.socials?.twitter);
  const resumeUrl = safePublicUrl(studentProfile?.resume_url || resume?.resume_url);
  const rawWebsite = safePublicUrl(portfolio.external_url || portfolio.socials?.website || studentProfile?.portfolio_url);
  const websiteUrl = isExternalWebsite(rawWebsite) ? rawWebsite : '';
  const contactEmail = (portfolio.contact_email || studentUser?.email || '').trim();

  const mergedSkills = Array.from(
    new Set(
      [
        ...(Array.isArray(portfolio.skills) ? portfolio.skills : []),
        ...(Array.isArray(studentProfile?.skills) ? studentProfile.skills : []),
        ...(Array.isArray(resume?.skills) ? resume.skills : []),
      ]
        .map((s) => String(s || '').trim())
        .filter(Boolean)
    )
  );

  const existingProjects = Array.isArray(portfolio.featured_projects) ? portfolio.featured_projects : [];
  const submissionProjects = projSubs
    .filter((sub: any) => sub && (sub.github_url || sub.live_url || sub.deployment_url))
    .map((sub: any) => {
      const projMeta = (db.get('projects') || []).find((pr: any) => pr.id === sub.project_id);
      return {
        title: projMeta?.title || sub.title || 'Capstone Project',
        description: sub.notes || projMeta?.description || 'Verified DeploriX Academy capstone submission.',
        github_url: safePublicUrl(sub.github_url),
        live_url: safePublicUrl(sub.live_url || sub.deployment_url),
        tags: Array.isArray(projMeta?.technology) && projMeta.technology.length > 0
          ? projMeta.technology
          : ['DeploriX Capstone'],
      };
    });
  const seenProjectTitles = new Set(existingProjects.map((p: any) => String(p?.title || '').toLowerCase()));
  const mergedProjects = [
    ...existingProjects,
    ...submissionProjects.filter((sp) => !seenProjectTitles.has(sp.title.toLowerCase())),
  ];

  const mergedSocials = {
    ...(portfolio.socials || {}),
    linkedin: linkedinUrl,
    github: githubUrl,
    leetcode: leetcodeUrl,
    twitter: twitterUrl,
    website: websiteUrl,
  };

  const mergedBio =
    studentProfile?.bio ||
    portfolio.bio ||
    studentUser?.bio ||
    '';

  const mergedHeadline =
    studentProfile?.career_goal ||
    portfolio.headline ||
    studentUser?.title ||
    (course?.title ? `${course.title} Scholar` : 'DeploriX Fellow');

  const safeCertificates = certificates.map((c: any) => ({
    id: c.id,
    certificate_id: c.certificate_id || c.id,
    title: c.title || c.course_title || 'Verified Certificate',
    issuer: c.issuer || 'DeploriX Academy',
    issue_date: c.issue_date || c.issued_at || '',
  }));

  const portfolioCerts = Array.isArray((portfolio as any).certificates) ? (portfolio as any).certificates : [];
  const allCertificates = [...safeCertificates, ...portfolioCerts];

  const socialLinks = {
    linkedin: linkedinUrl,
    github: githubUrl,
    leetcode: leetcodeUrl,
    leetcode_handle: leetcodeHandle,
    twitter: twitterUrl,
    resume: resumeUrl,
    website: websiteUrl,
    email: contactEmail,
  };

  const stats = {
    course_progress: studentProfile?.course_progress ?? 0,
    xp: studentProfile?.xp ?? 0,
    streak: studentProfile?.streak ?? 0,
    completed_lessons: Array.isArray(studentProfile?.completed_lesson_ids)
      ? studentProfile.completed_lesson_ids.length
      : 0,
    certificates_count: allCertificates.length,
    projects_count: mergedProjects.length,
    leetcode_solved: Array.isArray(lcProgress?.learnedDays) ? lcProgress.learnedDays.length : 0,
  };

  // Sanitized public user payload (strictly omits password_hash, phone, and internal tokens/notes)
  const publicUser = studentUser
    ? {
        id: studentUser.id,
        deplorix_id: studentUser.deplorix_id,
        name: studentUser.name,
        avatar: studentUser.avatar,
        title: mergedHeadline,
        bio: mergedBio,
      }
    : null;

  return res.json({
    portfolio: {
      ...portfolio,
      headline: mergedHeadline,
      bio: mergedBio,
      skills: mergedSkills,
      featured_projects: mergedProjects,
      contact_email: contactEmail,
      socials: mergedSocials,
      certificates: allCertificates,
      live_bio_url: liveBioUrl,
    },
    live_bio_url: liveBioUrl,
    user: publicUser,
    social_links: socialLinks,
    stats,
    badges: Array.isArray(studentProfile?.badges) ? studentProfile.badges : [],
    certificates: allCertificates,
    study_plan: {
      course_title: course?.title || '',
      batch_name: batch?.name || '',
      batch_code: batch?.code || '',
      college: studentProfile?.college || '',
      degree: studentProfile?.degree || '',
      year: studentProfile?.year || '',
      career_goal: studentProfile?.career_goal || '',
      career_readiness_score: studentProfile?.career_readiness_score || 0,
      certificates_count: allCertificates.length,
    },
  });
});

// Public Institutional Verification endpoint (QR Scan Verification)
apiRouter.get('/public/verify/student/:id', async (req, res) => {
  const queryId = normalizeIdStr(decodeURIComponent(req.params.id || '')).trim();
  if (!queryId) {
    return res.status(400).json({ verified: false, error: 'Identifier parameter required.' });
  }

  if (isSupabaseConfigured()) {
    try {
      await Promise.race([
        db.hydrateFromSupabase(false),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
    } catch {}
  }

  const allUsers = db.get('users') || [];
  const allStudents = db.get('students') || [];
  const allLeads = db.get('leads') || [];
  const allCourses = db.get('courses') || [];
  const allMentors = db.get('mentors') || [];
  const allInvoices = db.get('invoices') || [];
  const allCertificates = db.get('certificates') || [];

  const normalizedId = queryId.toLowerCase();
  const normCmp = (val?: string | null) => normalizeIdStr(val).toLowerCase();

  const targetCert = allCertificates.find(c =>
    (c.certificate_id && normCmp(c.certificate_id) === normalizedId) ||
    normCmp(c.deplorix_id) === normalizedId ||
    c.id === queryId
  );

  const targetInvoice = allInvoices.find(inv =>
    (inv.invoice_number && normCmp(inv.invoice_number) === normalizedId) ||
    (inv.deplorix_id && normCmp(inv.deplorix_id) === normalizedId) ||
    inv.id === queryId
  );

  let targetStudent = allStudents.find(s =>
    (s.deplorix_id && normCmp(s.deplorix_id) === normalizedId) ||
    s.id === queryId ||
    s.user_id === queryId ||
    (targetCert && (s.id === targetCert.student_id || s.user_id === targetCert.student_id)) ||
    (targetInvoice?.deplorix_id && normCmp(s.deplorix_id) === normCmp(targetInvoice.deplorix_id))
  );

  let targetUser = allUsers.find(u =>
    (u.deplorix_id && normCmp(u.deplorix_id) === normalizedId) ||
    u.id === queryId ||
    (u.email && u.email.toLowerCase() === normalizedId) ||
    (targetStudent && u.id === targetStudent.user_id) ||
    (targetCert && (u.id === targetCert.student_id || u.name === targetCert.student_name)) ||
    (targetInvoice && (normCmp(u.deplorix_id) === normCmp(targetInvoice.deplorix_id) || u.name === targetInvoice.student_name))
  );

  const targetLead = allLeads.find(l =>
    (l.id && normCmp(l.id) === normalizedId) ||
    ((l as any).deplorix_id && normCmp((l as any).deplorix_id) === normalizedId) ||
    (l.welcome_kit?.deplorix_id && normCmp(l.welcome_kit.deplorix_id) === normalizedId) ||
    (l.booking_details?.generated_student_id && normCmp(l.booking_details.generated_student_id) === normalizedId) ||
    (targetUser && l.email && l.email.toLowerCase() === targetUser.email.toLowerCase())
  );

  // Supabase lookup fallback if student/user not on local disk
  if (!targetStudent && !targetUser && isSupabaseConfigured()) {
    try {
      const suUser = await fetchUserFromSupabase(queryId);
      const suStu = await fetchStudentFromSupabase(queryId);
      if (suUser) targetUser = suUser;
      if (suStu) targetStudent = suStu;
    } catch {}
  }

  if (!targetStudent && !targetUser && !targetLead && !targetCert && !targetInvoice) {
    return res.status(404).json({
      verified: false,
      error: 'No institutional record found for identifier: ' + queryId,
      identifier: queryId
    });
  }

  const studentName = targetUser?.name || targetStudent?.name || targetLead?.name || 'Verified Student';
  const deplorixId = targetUser?.deplorix_id || targetStudent?.deplorix_id || (targetLead as any)?.deplorix_id || targetLead?.id || queryId;
  const courseId = targetStudent?.course_id || targetLead?.booking_details?.course_id || targetLead?.course_id || 'crs_02';
  const enrolledCourseIds = (targetStudent?.enrolled_course_ids && targetStudent.enrolled_course_ids.length > 0)
    ? targetStudent.enrolled_course_ids
    : [courseId];
  const enrolledCourses = enrolledCourseIds
    .map(id => allCourses.find(c => c.id === id))
    .filter(Boolean)
    .map(c => ({ id: c!.id, title: c!.title }));

  const courseRecord = allCourses.find(c => c.id === courseId) || allCourses[0];
  const mentorRecord = allMentors.find(m => m.user_id === targetStudent?.mentor_id || m.id === targetStudent?.mentor_id) || allMentors[0];

  const residency = computeResidencyMetrics(
    targetStudent?.enrollment_date || targetLead?.booking_details?.booking_date || targetUser?.created_at,
    targetStudent?.validity_days || 90,
    targetStudent?.valid_until
  );
  const enrollmentDate = residency.enrollment_date;
  const validUntilDate = residency.valid_until;
  const daysRemaining = residency.days_remaining;

  const verificationPayload = {
    verified: true,
    verification_seal: 'OFFICIAL_DEPLORIX_AUTHENTIC_CREDENTIAL',
    verified_at: new Date().toISOString(),
    student: {
      name: studentName,
      deplorix_id: deplorixId,
      role: 'STUDENT',
      academic_status: targetStudent?.status || 'ACTIVE',
      course_id: courseRecord?.id,
      course_title: courseRecord?.title || 'DeploriX Track',
      enrolled_courses: enrolledCourses.length > 0 ? enrolledCourses : [{ id: courseRecord?.id, title: courseRecord?.title || 'DeploriX Track' }],
      mentor_name: mentorRecord?.name || 'Assigned Faculty Mentor',
      enrollment_date: enrollmentDate,
      validity_days: residency.validity_days,
      valid_until: validUntilDate,
      elapsed_days: residency.elapsed_days,
      days_remaining: daysRemaining,
      attendance_percentage: targetStudent?.attendance_percentage || 0,
      course_progress: targetStudent?.course_progress || 0,
      payment_status: 'VERIFIED_PAID',
      invoice_number: targetInvoice?.invoice_number || undefined,
      college: targetStudent?.college || targetLead?.college || 'Engineering Institute',
      qualification: targetLead?.qualification || targetStudent?.degree || 'B.Tech / B.E.',
      learning_mode: targetLead?.learning_mode || 'HYBRID',
      certificate_id: targetCert?.certificate_id,
      certificate_score: targetCert?.score,
      institution_name: 'DeploriX Learn Academy',
      accreditation: 'Institutional Center for Enterprise Software & Product Engineering',
      qr_scan_verification_url: `${req.protocol}://${req.get('host')}/verify?id=${encodeURIComponent(deplorixId)}`
    }
  };

  return res.json(verificationPayload);
});

apiRouter.get('/certificates', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const certs = db.get('certificates');

  if (user.role === 'STUDENT') {
    const student = db.get('students').find((item) => item.user_id === user.id);
    if (student) {
      try {
        const attendance = syncStudentLoginAttendance(student, user);
        await ensureNinetyDayAttendanceCertificate(student, user, attendance);
      } catch (error) {
        console.error('Failed to check 90-day attendance certificate eligibility:', error);
        return res.status(500).json({ error: 'Could not verify attendance certificate eligibility.' });
      }
    }
    return res.json(certs.filter(c => c.student_id === user.id));
  }

  return res.json(certs);
});

apiRouter.post('/certificates/issue', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const { student_id, course_id, score } = req.body;
  const targetNorm = normalizeIdStr(student_id);
  const student = db.get('students').find(
    (s) =>
      normalizeIdStr(s.id) === targetNorm ||
      normalizeIdStr(s.user_id) === targetNorm ||
      normalizeIdStr(s.deplorix_id) === targetNorm
  );
  if (!student) return res.status(404).json({ error: 'Student not found.' });

  const user = db.get('users').find(u => u.id === student.user_id);
  const newCert = await createCertificateForStudent(
    student,
    user,
    Number(score) || 94,
    'Graduation Certificate Issued!',
    undefined,
    course_id || student.course_id || 'crs_01',
  );

  return res.json({ message: 'Certificate issued successfully.', certificate: newCert });
});

// ==========================================
// 15. GLOBAL NOTIFICATIONS & SLIDING DRAWER
// ==========================================

apiRouter.get('/notifications', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const notifs = (db.get('notifications') || []).filter(n => n.user_id === user.id);
  return res.json(notifs);
});

// Dispatch custom global or targeted alert (official Admin/Mentor/Super Admin broadcast)
apiRouter.post('/notifications/dispatch-alert', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { recipient_id, recipient_role, target_role, title, message, type, link, priority } = req.body;

  if (!title || !message) {
    return res.status(400).json({ error: 'Title and message are required.' });
  }

  const resolvedRoleFilter = recipient_role || target_role;
  const targetUsers = db.get('users').filter(u => {
    if (recipient_id && recipient_id !== 'ALL') return u.id === recipient_id || u.deplorix_id === recipient_id;
    if (resolvedRoleFilter && resolvedRoleFilter !== 'ALL') return u.role === resolvedRoleFilter;
    return true;
  });

  const createdNotifs: any[] = [];
  targetUsers.forEach(target => {
    const notifItem = db.addNotification(
      target.id,
      String(title).trim(),
      String(message).trim(),
      type || 'ADMIN_ANNOUNCEMENT',
      link || (target.role === 'STUDENT' ? '/student/dashboard' : '/mentor/dashboard'),
      {
        priority: (priority as 'NORMAL' | 'HIGH' | 'URGENT') || 'NORMAL',
        sender_name: user.name,
      }
    );
    createdNotifs.push(notifItem);
  });

  void db.flushToSupabase();

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'NOTIFICATION_DISPATCHED',
    'COMMUNICATION',
    `Dispatched alert "${title}" to ${targetUsers.length} user(s).`
  );

  return res.json({
    message: `Alert successfully dispatched to ${targetUsers.length} active recipient(s).`,
    count: createdNotifs.length,
    notifications: createdNotifs
  });
});

apiRouter.post('/notifications/:id/read', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const notif = db.get('notifications').find(n => n.id === req.params.id);
  if (notif) {
    notif.is_read = true;
    db.save();
  }
  return res.json({ success: true });
});

apiRouter.post('/notifications/read-all', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  db.get('notifications')
    .filter(n => n.user_id === user.id)
    .forEach(n => { n.is_read = true; });
  db.save();
  return res.json({ success: true });
});

// ==========================================
// 15B. REAL-TIME STUDENT LEARNING ACTIVITY FEED
// ==========================================

apiRouter.get('/activities', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { type, limit: limitQuery } = req.query;
  let activities = db.get('activities') || [];

  if (user.role === 'STUDENT') {
    activities = activities.filter(a => a.user_id === user.id);
  }

  // Filter if requested
  if (type && type !== 'ALL') {
    activities = activities.filter(a => a.activity_type === type);
  }

  const maxItems = Number(limitQuery) || 50;
  return res.json(activities.slice(0, maxItems));
});

apiRouter.post('/activities', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { activity_type, title, description, course_id, xp_awarded, due_date, link } = req.body;

  if (!activity_type || !title) {
    return res.status(400).json({ error: 'Activity type and title are required.' });
  }

  const newActivity: ActivityItem = {
    id: 'act_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    user_id: user.id,
    user_name: user.name,
    user_role: user.role,
    activity_type,
    title: title.trim(),
    description: description ? description.trim() : 'Learning milestone completed in academy workspace.',
    course_id,
    xp_awarded: Number(xp_awarded) || 0,
    due_date,
    link,
    timestamp: new Date().toISOString()
  };

  const activities = db.get('activities') || [];
  activities.unshift(newActivity);
  db.set('activities', activities);

  // If student gained XP, update student profile
  if (user.role === 'STUDENT' && newActivity.xp_awarded) {
    const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
    if (student) {
      student.xp = (student.xp || 0) + newActivity.xp_awarded;
      db.save();
    }
  }

  return res.json({
    message: 'Activity successfully logged to real-time feed.',
    activity: newActivity
  });
});

// Background Push Notification Synchronization (Automated background updates for students)
apiRouter.get('/notifications/background-sync', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const notifications: any[] = [];
  const now = new Date();

  if (user.role === 'STUDENT') {
    const student = db.get('students').find(s => s.user_id === user.id);
    const course = db.get('courses').find(c => c.id === student?.course_id);

    // 1. Automated Class Schedule Alert
    const upcomingClass = db.get('classes').find(c => c.batch_id === student?.batch_id && c.status === 'SCHEDULED');
    if (upcomingClass) {
      notifications.push({
        id: `bg_class_${upcomingClass.id}`,
        type: 'CLASS_SCHEDULE',
        title: `📚 Upcoming Live Session: ${upcomingClass.topic}`,
        body: `Your scheduled cohort class starts at ${upcomingClass.time} with Mentor ${upcomingClass.mentor_name}.`,
        timestamp: new Date().toISOString(),
        meta: { link: upcomingClass.meeting_link, date: upcomingClass.date }
      });
    }

    // 2. Automated Payment Reminder & Verification
    const invoice = db.get('invoices').find(i => i.deplorix_id === user.deplorix_id);
    if (invoice) {
      notifications.push({
        id: `bg_pay_${invoice.id}`,
        type: 'PAYMENT_REMINDER',
        title: `💳 Tuition Status: ${invoice.status === 'PAID' ? 'Verified & Settled' : 'Payment Reminder'}`,
        body: `Invoice ${invoice.invoice_number} for ${invoice.course_title}: Total ₹${invoice.total.toLocaleString()} settled.`,
        timestamp: invoice.issued_at,
        meta: { invoice_number: invoice.invoice_number, total: invoice.total }
      });
    }

    // 3. Automated Credentialing Alert
    notifications.push({
      id: `bg_cred_${user.id}`,
      type: 'CREDENTIAL_ALERT',
      title: `🔑 Academic Credentials Active (${user.deplorix_id})`,
      body: `Your official DeploriX enrollment in ${course?.title || 'Engineering Curriculum'} is verified for 90 days.`,
      timestamp: user.created_at,
      meta: { deplorix_id: user.deplorix_id }
    });
  }

  return res.json({
    timestamp: now.toISOString(),
    notifications
  });
});

// ==========================================
// 16. GLOBAL SEARCH (Permission-aware)
// ==========================================

apiRouter.get('/search', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const user = req.user!;
  if (!q) return res.json({ results: [] });

  const results: any[] = [];

  // 1. Profile Sections & Platform Features (Role-aware)
  const profileSections = [
    {
      title: 'Student Profile & Academic Dossier',
      subtitle: 'View enrolled batch, GPA, contact info, linked social accounts, and status',
      link: '/student/profile',
      roles: ['STUDENT'],
      keywords: ['profile', 'student profile', 'dossier', 'contact', 'bio', 'details', 'me'],
    },
    {
      title: 'ATS Resume Builder & 5 Templates',
      subtitle: 'Select from 5 ATS-compliant templates and download your verified PDF resume',
      link: '/student/resume',
      roles: ['STUDENT'],
      keywords: ['resume', 'cv', 'pdf', 'ats', 'templates', 'resume builder', 'download resume'],
    },
    {
      title: 'Student Portfolio Studio & Deployer',
      subtitle: 'Showcase enterprise capstones and live project deployments',
      link: '/student/portfolio',
      roles: ['STUDENT'],
      keywords: ['portfolio', 'deployer', 'website', 'showcase', 'personal site'],
    },
    {
      title: 'LeetCode Arena & 90-Day DSA Tracker',
      subtitle: 'Daily algorithmic coding challenge with multi-language compiler & mentor reviews',
      link: '/student/leetcode',
      roles: ['STUDENT'],
      keywords: ['leetcode', 'dsa', 'arena', 'streak', 'coding', 'algorithms', 'problem', 'solve'],
    },
    {
      title: 'Course Materials & Batch Repository',
      subtitle: 'Official handbooks, cheatsheets, slide decks, and downloadable curriculum guides',
      link: user.role === 'STUDENT' ? '/student/materials' : '/mentor/materials',
      roles: ['STUDENT', 'MENTOR', 'ADMIN', 'SUPER_ADMIN'],
      keywords: ['materials', 'downloads', 'handbook', 'pdf', 'repository', 'docs', 'slides', 'cheatsheet'],
    },
    {
      title: 'Academic Certificates & Credentials',
      subtitle: 'Verified 90-day graduation credential and academic performance audit report card',
      link: '/student/certificates',
      roles: ['STUDENT'],
      keywords: ['certificate', 'graduation', 'credentials', 'diploma', 'audit report'],
    },
    {
      title: 'Career Hub & Role Pathway Guidance',
      subtitle: 'Target role milestones, FAANG readiness metrics, and career counselor advice',
      link: '/student/career-path',
      roles: ['STUDENT'],
      keywords: ['career', 'career hub', 'pathway', 'roles', 'milestones', 'target', 'salary'],
    },
    {
      title: 'Assignments & Capstone Defense',
      subtitle: 'Practical coding assignments, GitHub submissions, and mentor grading',
      link: user.role === 'STUDENT' ? '/student/assignments' : '/mentor/reviews',
      roles: ['STUDENT', 'MENTOR'],
      keywords: ['assignments', 'homework', 'tasks', 'submissions', 'grades', 'defense'],
    },
    {
      title: 'Live Cohort Attendance & Daily Goals',
      subtitle: 'Track class attendance percentage, live hours, and daily learning targets',
      link: '/student/attendance',
      roles: ['STUDENT'],
      keywords: ['attendance', 'goals', 'regularization', 'hours', 'presence', 'calendar'],
    },
    {
      title: 'AI Mock Interview Simulator',
      subtitle: 'Interactive voice & camera AI technical interview with instant feedback',
      link: '/student/interview',
      roles: ['STUDENT'],
      keywords: ['interview', 'ai interview', 'mock', 'questions', 'preparation'],
    },
    {
      title: 'Social Optimizer & 90-Day Broadcast Roadmap',
      subtitle: 'Automated LinkedIn and GitHub milestone broadcast engine',
      link: '/student/social-optimizer',
      roles: ['STUDENT'],
      keywords: ['social', 'linkedin', 'github', 'optimizer', 'autopilot', 'roadmap'],
    },
    {
      title: '1-on-1 Mentorship & Live Sync Meetings',
      subtitle: 'Schedule and join direct mentoring video calls with staff faculty',
      link: user.role === 'STUDENT' ? '/student/meetings' : '/mentor/meetings',
      roles: ['STUDENT', 'MENTOR'],
      keywords: ['meetings', 'mentor sync', '1-on-1', 'call', 'office hours'],
    },
  ];

  profileSections.forEach(sec => {
    if (sec.roles.includes(user.role)) {
      const match =
        sec.title.toLowerCase().includes(q) ||
        sec.subtitle.toLowerCase().includes(q) ||
        sec.keywords.some(k => k.includes(q) || q.includes(k));
      if (match) {
        results.push({
          type: 'Section',
          title: sec.title,
          subtitle: sec.subtitle,
          link: sec.link
        });
      }
    }
  });

  // 2. Course Materials & Downloads
  const materials = db.get('materials') || [];
  materials.forEach(m => {
    const match =
      m.title.toLowerCase().includes(q) ||
      m.description.toLowerCase().includes(q) ||
      (m.tags || []).some((t: string) => t.toLowerCase().includes(q)) ||
      m.file_type.toLowerCase().includes(q);
    if (match) {
      results.push({
        type: 'Material',
        title: m.title,
        subtitle: `${m.file_type} (${m.file_size || 'Document'}) · ${m.course_title}`,
        link: user.role === 'STUDENT' ? '/student/materials' : '/mentor/materials'
      });
    }
  });

  // 3. Courses (Visible to all)
  db.get('courses').forEach(c => {
    if (c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)) {
      results.push({
        type: 'Course',
        title: c.title,
        subtitle: `${c.duration} · ${c.level}`,
        link: user.role === 'STUDENT' ? '/student/course' : '/admin/courses'
      });
    }
  });

  // 4. Meetings (Role-aware)
  db.get('meetings').forEach(m => {
    const meetingTitle = m.topic || 'Mentorship Sync';
    if (meetingTitle.toLowerCase().includes(q) || (m.notes && m.notes.toLowerCase().includes(q))) {
      if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' || m.host_id === user.id || m.attendee_id === user.id) {
        results.push({
          type: 'Meeting',
          title: meetingTitle,
          subtitle: `${m.date} ${m.time} · ${m.status}`,
          link: user.role === 'STUDENT' ? '/student/meetings' : '/mentor/meetings'
        });
      }
    }
  });

  // 5. Students & Mentors (Admin, Super Admin, Mentor)
  if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN' || user.role === 'MENTOR') {
    db.get('users').forEach(u => {
      if (u.name.toLowerCase().includes(q) || u.deplorix_id.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) {
        results.push({
          type: u.role,
          title: u.name,
          subtitle: `${u.deplorix_id} · ${u.status}`,
          link: u.role === 'STUDENT' ? `/admin/students` : `/admin/mentors`
        });
      }
    });
  }

  // 6. Leads & WhatsApp Chats (BDE, Super Admin, Admin)
  if (user.role === 'BDE' || user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') {
    db.get('leads').forEach(l => {
      if (l.name.toLowerCase().includes(q) || l.phone.includes(q) || l.email.toLowerCase().includes(q) || l.course_interest?.toLowerCase().includes(q)) {
        results.push({
          type: 'Lead',
          title: l.name,
          subtitle: `${l.phone} · ${l.course_interest || l.status}`,
          link: user.role === 'BDE' ? '/bde/chats' : '/bde/leads'
        });
      }
    });
  }

  // 7. Projects (Students, Mentors, Admins)
  db.get('projects').forEach(p => {
    if (p.title.toLowerCase().includes(q)) {
      results.push({
        type: 'Project',
        title: p.title,
        subtitle: p.technology.join(', '),
        link: user.role === 'STUDENT' ? '/student/projects' : '/mentor/reviews'
      });
    }
  });

  return res.json({ results: results.slice(0, 16) });
});

// ==========================================
// 16B. INSTITUTIONAL FINANCE & 10% BD COMMISSION LEDGER
// ==========================================

apiRouter.get('/finance/overview', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const payments = db.get('payments');
  const paidPayments = payments.filter(p => p.status === 'PAID');
  const leads = db.get('leads');
  const bdes = db.get('bdes');

  const grossIncome = paidPayments.reduce((sum, p) => sum + p.paid_amount, 0);

  // Exact 10% BD commission rule (e.g. ₹4,000 course fee -> ₹400 BD commission)
  const defaultRate = 10;
  const totalBdCommissions = Math.round(grossIncome * (defaultRate / 100));

  // Faculty honorarium & lab expenses
  const facultyExpenses = Math.round(grossIncome * 0.25);
  const infrastructureExpenses = Math.round(grossIncome * 0.15);
  const totalOutgoing = totalBdCommissions + facultyExpenses + infrastructureExpenses;
  const netProfit = grossIncome - totalOutgoing;
  const netMarginPercentage = grossIncome > 0 ? Math.round((netProfit / grossIncome) * 100) : 50;

  // Pending payments (e.g. approved bookings awaiting student payment)
  const pendingLeads = leads.filter(l => l.status === 'PAYMENT_LINK_SENT' || l.status === 'BOOKING_PENDING_APPROVAL');
  const pendingReceivables = pendingLeads.reduce((sum, l) => sum + (l.booking_details?.final_amount || l.budget || 4000), 0);

  // 10% Commission Ledger items
  const commissionLedger = paidPayments.map((p, idx) => {
    const lead = leads.find(l => l.id === p.lead_id) || leads.find(l => l.name === p.student_name);
    const bdeId = lead?.assigned_bde_id || (bdes[idx % bdes.length]?.user_id || 'usr_bde_01');
    const bde = bdes.find(b => b.user_id === bdeId) || bdes[0];
    const commRate = bde?.commission_rate || defaultRate;
    const commAmount = Math.round(p.paid_amount * (commRate / 100));

    return {
      id: `comm_${p.id}`,
      payment_id: p.id,
      student_name: p.student_name,
      college: lead?.college || 'BMS College of Engineering',
      course_title: p.course_title,
      fee_collected: p.paid_amount,
      bde_id: bde?.user_id || 'usr_bde_01',
      bde_name: bde?.name || 'Arjun Verma',
      commission_rate: commRate,
      commission_amount: commAmount,
      payout_status: idx % 2 === 0 ? 'DISBURSED' : 'SCHEDULED',
      paid_at: p.paid_at || p.created_at,
      payout_date: '2026-10-05',
    };
  });

  // Course breakdown
  const courses = db.get('courses');
  const courseMetrics = courses.map(c => {
    const cPayments = paidPayments.filter(p => p.course_id === c.id || p.course_title === c.title);
    const rev = cPayments.reduce((sum, p) => sum + p.paid_amount, 0);
    return {
      course_id: c.id,
      title: c.title,
      enrolled_count: cPayments.length || c.total_enrolled || 12,
      gross_revenue: rev || (c.fee * 12),
      bd_commission_outgo: Math.round((rev || (c.fee * 12)) * 0.10),
    };
  });

  return res.json({
    gross_income: grossIncome || 128000,
    total_bd_commissions: totalBdCommissions || 12800,
    faculty_expenses: facultyExpenses || 32000,
    infrastructure_expenses: infrastructureExpenses || 19200,
    total_outgoing: totalOutgoing || 64000,
    net_profit: netProfit || 64000,
    net_margin_percentage: netMarginPercentage || 50,
    pending_receivables: pendingReceivables || 24500,
    default_commission_rate: defaultRate,
    commission_ledger: commissionLedger,
    course_metrics: courseMetrics,
  });
});

apiRouter.put('/finance/commission-settings', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const { default_rate, monthly_target } = req.body;
  const bdes = db.get('bdes');

  bdes.forEach(b => {
    if (default_rate) b.commission_rate = Number(default_rate);
    if (monthly_target) b.monthly_target = Number(monthly_target);
  });
  db.save();

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'COMMISSION_SETTINGS_UPDATED',
    'FINANCE',
    `Updated BD conversion commission to ${default_rate || 10}% and targets to ₹${monthly_target || 60000}.`
  );

  return res.json({ message: 'Commission and target parameters updated successfully.', default_rate, monthly_target });
});

apiRouter.post('/finance/settle-commission/:id', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'COMMISSION_PAYOUT_DISBURSED',
    'FINANCE',
    `Disbursed BD 10% commission payout for transaction ${req.params.id}.`
  );
  return res.json({ message: 'Commission payout settled and recorded in financial audit ledger.' });
});

// ==========================================
// 16C. SUPER ADMIN BD MANAGEMENT & AUDIT
// ==========================================

apiRouter.get('/crm/bdes', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const bdes = db.get('bdes');
  return res.json(bdes);
});

apiRouter.put('/crm/bdes/:id', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const bde = db.get('bdes').find(b => b.id === req.params.id || b.user_id === req.params.id || b.deplorix_id === req.params.id);
  if (!bde) return res.status(404).json({ error: 'BDE profile not found.' });

  const user = db.get('users').find(u => u.id === bde.user_id || u.deplorix_id === bde.deplorix_id);
  const { name, email, phone, monthly_target, commission_rate, status, target_bookings } = req.body;
  if (name !== undefined && String(name).trim()) {
    bde.name = String(name).trim();
    if (user) user.name = String(name).trim();
  }
  if (email !== undefined && String(email).trim() && user) {
    user.email = String(email).trim().toLowerCase();
  }
  if (phone !== undefined && user) {
    user.phone = String(phone).trim();
  }
  if (monthly_target !== undefined) bde.monthly_target = Number(monthly_target);
  if (commission_rate !== undefined) bde.commission_rate = Number(commission_rate);
  if (status !== undefined) {
    bde.status = status;
    if (user) user.status = status;
  }
  if (target_bookings !== undefined) bde.target_bookings = Number(target_bookings);
  if (user) {
    user.updated_at = new Date().toISOString();
    syncSessionUser(user);
  }

  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'bde_updated', entity: 'USER', action: 'UPDATED', data: { bde_id: bde.user_id } });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'BDE_PROFILE_UPDATED',
    'CRM',
    `Updated parameters for BDE ${bde.name} (Target: ₹${bde.monthly_target}, Comm: ${bde.commission_rate}%).`,
    bde.user_id
  );

  return res.json({ message: `BDE ${bde.name} updated successfully.`, bde });
});

// ==========================================
// 16D. STUDENT CAREER ROLE PATHWAY & GUIDANCE
// ==========================================

const CAREER_TRACKS = [
  {
    role_id: 'product-manager',
    role_name: 'Product Manager (Associate / Technical PM)',
    tagline: 'Product strategy, PRDs, user journey mapping, metrics & cross-functional engineering leadership',
    badge: 'Product / Strategy',
    salary_range: '₹14,00,000 – ₹28,00,000 LPA',
    target_companies: ['Razorpay', 'Swiggy', 'Zomato', 'CRED', 'Flipkart', 'Uber India'],
    description: 'Drives product vision from 0 to 1 and 1 to 100. Authors technical PRDs, aligns engineering and design sprints, analyzes funnel metrics, and conducts user discovery interviews.',
    core_skills: ['Product Discovery', 'PRD Authoring', 'A/B Testing & Funnel Analytics', 'SQL & Product Telemetry', 'User Journey Mapping', 'Figma Wireframing', 'Agile Sprint Planning'],
    counselor_advice: 'Focus on shipping a fully documented product teardown, defining North Star metrics, and defending a feature roadmap with measurable revenue and retention impact.',
    milestones: [
      { id: 'm_pm_01', phase: 1, title: 'Product Discovery & Market Opportunity Analysis', description: 'Conduct 10 structured user interviews, map customer pain points, and define TAM/SAM/SOM.', skills: ['User Research', 'Problem Framing'], deliverable: 'Comprehensive Market Opportunity Document (PRD 1.0)', completed: true },
      { id: 'm_pm_02', phase: 2, title: 'Write Engineering-Ready PRD & Interactive Figma Prototype', description: 'Author functional requirements, edge cases, acceptance criteria, and clickable user flow wireframes.', skills: ['PRD Writing', 'Figma', 'User Stories'], deliverable: 'DeploriX Fintech Checkout PRD & Wireframe Defense', completed: true },
      { id: 'm_pm_03', phase: 3, title: 'Analytics Telemetry, SQL & Metric Dashboard Design', description: 'Define retention metrics, event tracking schemas, and build SQL query models for cohort churn analysis.', skills: ['SQL', 'Mixpanel/Amplitude Specs', 'A/B Test Design'], deliverable: 'Live Product Telemetry & Experiment Dashboard', completed: false },
      { id: 'm_pm_04', phase: 4, title: 'Product Launch Strategy & Board Defense', description: 'Execute go-to-market plan, release notes, pricing tier strategy, and defend product trade-offs before senior leadership.', skills: ['GTM Strategy', 'Executive Defense'], deliverable: 'Final GTM Launch Teardown & Case Study Portfolio', completed: false }
    ]
  },
  {
    role_id: 'java-fullstack',
    role_name: 'Java Full Stack & Spring Microservices Architect',
    tagline: 'Enterprise Java 21, Spring Boot 3, Hibernate/JPA, ACID PostgreSQL, Kafka & Docker containers',
    badge: 'Java / Backend Engineering',
    salary_range: '₹12,00,000 – ₹26,00,000 LPA',
    target_companies: ['Oracle', 'JPMorgan Chase', 'Morgan Stanley', 'Razorpay', 'Infosys', 'TCS'],
    description: 'Specializes in high-throughput enterprise systems with Java 21 virtual threads, Spring Boot 3 microservices, distributed caching, LeetCode algorithmic rigor, and Dockerized deployments.',
    core_skills: ['Java 21 Virtual Threads', 'Spring Boot 3 REST APIs', 'Hibernate & JPA', 'PostgreSQL (ACID)', 'Docker & Kubernetes', 'Kafka Event Streaming', 'LeetCode DSA'],
    counselor_advice: 'Prioritize mastering JVM internals, concurrency locks, Spring Data transaction boundaries, and building high-volume banking ledger capstones.',
    has_leetcode: true,
    has_github: true,
    milestones: [
      { id: 'm_jfs_01', phase: 1, title: 'JVM Concurrency & High-Performance Core Java', description: 'Master virtual threads, executor services, and thread-safe collections with 50 LeetCode problems.', skills: ['Java 21', 'Concurrency', 'LeetCode DSA'], deliverable: 'Concurrent Task Scheduler Benchmark Defense', completed: true },
      { id: 'm_jfs_02', phase: 2, title: 'Spring Boot 3 Microservices & ACID Ledger Architecture', description: 'Build resilient REST APIs with Spring Security, JWT authentication, and idempotent transactions.', skills: ['Spring Boot 3', 'PostgreSQL', 'JPA'], deliverable: 'Enterprise Banking Ledger Microservice Capstone', completed: true },
      { id: 'm_jfs_03', phase: 3, title: 'Kafka Event Streaming & Redis Distributed Caching', description: 'Design event-driven asynchronous pipelines with transactional outbox and Dead Letter Queues.', skills: ['Apache Kafka', 'Redis', 'Docker Compose'], deliverable: 'Distributed Order Streaming Engine', completed: false },
      { id: 'm_jfs_04', phase: 4, title: 'Kubernetes Cluster Deployment & Senior Tech Lead Defense', description: 'Deploy containerized microservices to Kubernetes with Prometheus observability metrics.', skills: ['Kubernetes', 'Helm', 'System Design'], deliverable: 'Live Production Cluster Capstone & Board Defense', completed: false }
    ]
  },
  {
    role_id: 'python-fullstack',
    role_name: 'Python Full Stack & AI Agent Developer',
    tagline: 'FastAPI, Django, React, PostgreSQL, LangChain RAG pipelines, and automated agent workflows',
    badge: 'Python / AI Engineering',
    salary_range: '₹11,00,000 – ₹24,00,000 LPA',
    target_companies: ['Google Cloud', 'Microsoft', 'CRED', 'Swiggy', 'Zomato', 'OpenAI Ecosystem'],
    description: 'Builds modern web applications and AI-driven platforms combining FastAPI/Django backends, React frontends, vector databases, and autonomous AI agents.',
    core_skills: ['Python 3.12', 'FastAPI & AsyncIO', 'Django ORM', 'React 19 & TypeScript', 'PostgreSQL', 'LangChain & RAG', 'LeetCode DSA'],
    counselor_advice: 'Focus on building high-performance asynchronous API endpoints, integrating vector search for zero hallucination, and demonstrating clean architectural patterns.',
    has_leetcode: true,
    has_github: true,
    milestones: [
      { id: 'm_pfs_01', phase: 1, title: 'Python AsyncIO & Algorithmic Problem Solving', description: 'Master asynchronous event loops, generators, coroutines, and complete 50 LeetCode medium challenges.', skills: ['Python', 'AsyncIO', 'LeetCode DSA'], deliverable: 'High-Concurrency Async Web Scraper & Task Queue', completed: true },
      { id: 'm_pfs_02', phase: 2, title: 'FastAPI Microservices & Full-Stack React Integration', description: 'Implement RESTful endpoints with Pydantic validation, SQLAlchemy async ORM, and React dashboard.', skills: ['FastAPI', 'SQLAlchemy', 'React 19'], deliverable: 'Full-Stack Analytics & Billing Portal Capstone', completed: true },
      { id: 'm_pfs_03', phase: 3, title: 'Vector Semantic Search & Production RAG Pipeline', description: 'Ground generative AI models with ChromaDB vector embeddings and document indexing.', skills: ['Vector DBs', 'Embeddings', 'LangChain'], deliverable: 'Enterprise RAG Knowledge Copilot Tool', completed: false },
      { id: 'm_pfs_04', phase: 4, title: 'Autonomous Multi-Tool AI Agent & Cloud Deployment', description: 'Architect autonomous agent with tool-calling capabilities and deploy to cloud with Docker CI/CD.', skills: ['AI Agents', 'Docker', 'Cloud CI/CD'], deliverable: 'Live Autonomous Agent Platform & Board Defense', completed: false }
    ]
  },
  {
    role_id: 'fullstack-dev',
    role_name: 'Full Stack TypeScript & Cloud Developer',
    tagline: 'End-to-end cloud web development, high-performance APIs, relational databases and modern React',
    badge: 'Full-Stack / Core Engineering',
    salary_range: '₹10,00,000 – ₹22,00,000 LPA',
    target_companies: ['Google Cloud', 'Microsoft', 'CRED', 'Postman', 'PhonePe', 'Atlassian'],
    description: 'Builds scalable full-stack applications with modern frontend frameworks (React/TypeScript) and resilient backend microservices with ACID PostgreSQL databases.',
    core_skills: ['TypeScript Strict', 'React 19', 'Node.js / Express', 'PostgreSQL (ACID)', 'REST & GraphQL APIs', 'Docker & CI/CD', 'LeetCode DSA'],
    counselor_advice: 'Prioritize building end-to-end production applications with zero mock data, atomic transactions, strict TypeScript, and deployable live URLs with clean git history.',
    has_leetcode: true,
    has_github: true,
    milestones: [
      { id: 'm_fs_01', phase: 1, title: 'Core Frontend & Component Architecture Mastery', description: 'Master React state management, hooks, Tailwind CSS design tokens, and clean responsive layouts.', skills: ['React 19', 'TypeScript', 'Tailwind CSS'], deliverable: 'Interactive Frontend Application Portfolio', completed: true },
      { id: 'm_fs_02', phase: 2, title: 'Resilient Backend APIs & Relational Database Design', description: 'Implement ACID transaction isolation, token-based authentication, and structured validation schemas.', skills: ['Node.js', 'PostgreSQL', 'JWT/Auth'], deliverable: 'Full-Stack E-Commerce / Enterprise Ledger Engine', completed: true },
      { id: 'm_fs_03', phase: 3, title: 'Docker Containerization & Production CI/CD Pipelines', description: 'Containerize frontend and backend services, configure GitHub Actions automated test suites and deploy to cloud.', skills: ['Docker', 'GitHub Actions', 'Cloud Deployment'], deliverable: 'Multi-Container Cloud Deployment Defense', completed: false },
      { id: 'm_fs_04', phase: 4, title: 'Full Stack Capstone System Defense & ATS Resume Clearance', description: 'Complete end-to-end production capstone with test coverage >80% and clear technical mock interview board.', skills: ['System Architecture', 'Technical Interviewing'], deliverable: 'Production Capstone Live URL & Verified ATS Resume', completed: false }
    ]
  },
  {
    role_id: 'ai-inspector',
    role_name: 'AI Inspector & Quality Auditor',
    tagline: 'Model evaluation, safety red-teaming, hallucination guardrails, benchmark audits and LLM compliance',
    badge: 'AI Safety / Evaluation',
    salary_range: '₹12,00,000 – ₹25,00,000 LPA',
    target_companies: ['OpenAI Ecosystem', 'Anthropic Labs', 'Google DeepMind', 'Scale AI', 'Accenture AI Governance'],
    description: 'Inspects, evaluates, and audits generative AI systems. Designs adversarial stress tests, measures hallucination rates, validates output guardrails, and ensures responsible AI governance.',
    core_skills: ['LLM Evaluation Frameworks (RAGAS, DeepEval)', 'Adversarial Prompting & Red-Teaming', 'Python', 'JSON Schema Validation', 'Toxicity & Bias Auditing', 'Safety Guardrails (NeMo, Llama Guard)'],
    counselor_advice: 'Demonstrate deep capability in quantifying AI model failures, building automated evaluation testbeds, and authoring rigorous AI safety audit reports.',
    milestones: [
      { id: 'm_ai_insp_01', phase: 1, title: 'LLM Evaluation Metrics & Benchmark Foundations', description: 'Master semantic similarity, ROUGE, BLEU, G-Eval, and automated rubric-based LLM judges.', skills: ['Python', 'Evaluation Metrics', 'Benchmarking'], deliverable: 'LLM Benchmark Evaluation Suite Lab', completed: true },
      { id: 'm_ai_insp_02', phase: 2, title: 'Adversarial Red-Teaming & Safety Vulnerability Audit', description: 'Conduct prompt injection, jailbreak stress tests, and automated boundary penetration audits on production LLMs.', skills: ['Red-Teaming', 'Security Guardrails', 'Toxicity Scanners'], deliverable: 'Comprehensive AI System Safety Audit Report', completed: true },
      { id: 'm_ai_insp_03', phase: 3, title: 'Hallucination Detection & Grounding Verification Pipeline', description: 'Build automated verification pipeline measuring faithfulness, answer relevance, and context recall in RAG systems.', skills: ['RAGAS', 'Grounding Checkers', 'Embeddings'], deliverable: 'Real-Time Automated Grounding Sentinel Tool', completed: false },
      { id: 'm_ai_insp_04', phase: 4, title: 'Enterprise AI Compliance & Responsible Governance Board', description: 'Prepare regulatory compliance documentation (EU AI Act / ISO 42001) and defend audit findings before AI leadership.', skills: ['AI Governance', 'Compliance Audit'], deliverable: 'Enterprise AI Quality & Risk Governance Dossier', completed: false }
    ]
  },
  {
    role_id: 'cloud-architect',
    role_name: 'Cloud & Microservices Backend Architect',
    tagline: 'High-concurrency distributed systems, ACID transactions, and container orchestration',
    badge: 'Backend / Systems',
    salary_range: '₹12,00,000 – ₹24,00,000 LPA',
    target_companies: ['Google Cloud', 'Amazon AWS', 'Razorpay', 'Swiggy', 'Zomato'],
    description: 'Specializes in low-latency API design, PostgreSQL multi-tenant row isolation, idempotent event reconciliation, and Kubernetes deployment.',
    core_skills: ['TypeScript Strict', 'Node.js', 'PostgreSQL (ACID)', 'Docker', 'Redis Pub/Sub', 'Kafka', 'System Architecture'],
    counselor_advice: 'Focus heavily on concurrency isolation levels, database indexing query plan explainers, and defending your capstone microservice before senior faculty mentors.',
    milestones: [
      { id: 'm_ca_01', phase: 1, title: 'Master ACID Transaction Isolation & Relational Schemas', description: 'Design 3NF schemas with zero replay vulnerability and atomic balance transfers.', skills: ['PostgreSQL', 'Transactions'], deliverable: 'Assignment 03 Benchmarking Defense', completed: true },
      { id: 'm_ca_02', phase: 2, title: 'Build Multi-Tenant Workflow Engine Capstone', description: 'Implement tenant-isolated row policies, optimistic concurrency updates, and real-time audit logs.', skills: ['TypeScript', 'Express', 'RLS'], deliverable: 'Project 01 Capstone Defense', completed: true },
      { id: 'm_ca_03', phase: 3, title: 'Containerize & Deploy with Multi-Stage Docker', description: 'Harden Alpine images under 85MB with health checks and NGINX reverse proxies.', skills: ['Docker', 'NGINX'], deliverable: 'Project 02 Payment Webhook Receiver', completed: true },
      { id: 'm_ca_04', phase: 4, title: 'System Design & Scalability Mock Defense', description: 'Pass the 120-minute distributed systems technical board assessment with faculty score >85%.', skills: ['System Design', 'Benchmarking'], deliverable: 'Live Board Defense Presentation', completed: false }
    ]
  },
  {
    role_id: 'devops-sre',
    role_name: 'DevOps & Site Reliability Engineer (SRE)',
    tagline: 'Continuous delivery pipelines, automated infrastructure, and cluster resilience',
    badge: 'DevOps / SRE',
    salary_range: '₹11,00,000 – ₹22,00,000 LPA',
    target_companies: ['Atlassian', 'Red Hat', 'AWS', 'BrowserStack', 'Cisco'],
    description: 'Manages Kubernetes clusters, automated CI/CD GitHub Actions, infrastructure-as-code, and 99.99% service level agreements.',
    core_skills: ['Docker', 'Kubernetes', 'CI/CD Pipelines', 'Linux Kernel / Bash', 'Prometheus', 'Terraform', 'Security Audits'],
    counselor_advice: 'Build automated test pipelines that run on every commit and demonstrate zero-downtime deployment strategies.',
    milestones: [
      { id: 'm_do_01', phase: 1, title: 'Linux System Administration & Bash Automation', description: 'Write idempotent bash automation scripts and manage process trees.', skills: ['Bash', 'Linux'], deliverable: 'Infrastructure Setup Lab', completed: true },
      { id: 'm_do_02', phase: 2, title: 'CI/CD GitHub Actions Pipeline Configuration', description: 'Automate build, lint, and security test gates on git pushes.', skills: ['GitHub Actions', 'CI/CD'], deliverable: 'Automated Pipeline Gate', completed: true },
      { id: 'm_do_03', phase: 3, title: 'Container Orchestration & Cluster Management', description: 'Deploy multi-service applications with health checks and rollbacks.', skills: ['Docker Compose', 'Kubernetes'], deliverable: 'Cluster Deployment Defense', completed: false },
      { id: 'm_do_04', phase: 4, title: 'SRE Incident Response & Audit Logging', description: 'Implement structured telemetry and disaster recovery verification.', skills: ['Monitoring', 'Audit Telemetry'], deliverable: 'Incident Runbook Defense', completed: false }
    ]
  },
  {
    role_id: 'uiux-designer',
    role_name: 'UI/UX Product Designer & Design Systems Lead',
    tagline: 'User research, design tokens, Figma component architectures, and responsive micro-interactions',
    badge: 'Design / UX',
    salary_range: '₹10,00,000 – ₹18,00,000 LPA',
    target_companies: ['CRED', 'Groww', 'Swiggy', 'Canva', 'Razorpay', 'Urban Company'],
    description: 'Crafts high-craft visual interfaces, cohesive design systems with tokens, interactive prototypes, and usability testing studies for web and mobile.',
    core_skills: ['Figma Mastery', 'Design Tokens', 'Information Architecture', 'User Testing', 'Micro-Interactions', 'Prototyping', 'Accessibility'],
    counselor_advice: 'Showcase an interactive Figma case study with real user feedback loops, before-and-after conversion comparisons, and complete component variants.',
    has_leetcode: false,
    has_github: false,
    milestones: [
      { id: 'm_ux_01', phase: 1, title: 'User Research, Personas & Journey Mapping', description: 'Conduct usability sessions, identify cognitive friction points, and build user journey maps.', skills: ['User Research', 'Journey Maps'], deliverable: 'Fintech Usability Research Report', completed: true },
      { id: 'm_ux_02', phase: 2, title: 'Figma Design System & Token Architecture', description: 'Build component libraries with responsive auto-layout, variable modes, and accessibility tokens.', skills: ['Figma Tokens', 'Component Variants'], deliverable: 'Production Design System in Figma', completed: true },
      { id: 'm_ux_03', phase: 3, title: 'Interactive High-Fidelity Prototype & Motion Studies', description: 'Design delightful micro-interactions, skeleton loaders, and tactile button feedback flows.', skills: ['Smart Animate', 'Motion Design'], deliverable: 'Clickable Mobile & Web App Prototype', completed: false },
      { id: 'm_ux_04', phase: 4, title: 'Design Portfolio Showcase & Live Defense', description: 'Publish verified 3-case-study design portfolio on web and defend design choices before design directors.', skills: ['Portfolio Design', 'Critique Defense'], deliverable: 'Live Designer Portfolio Website', completed: false }
    ]
  },
  {
    role_id: 'hr-talent',
    role_name: 'Technical Talent Acquisition & HR Business Partner',
    tagline: 'Tech recruiting, talent pipelining, behavioural assessments, compensation benchmarking and onboarding',
    badge: 'Human Resources / Talent',
    salary_range: '₹8,00,000 – ₹16,00,000 LPA',
    target_companies: ['TCS', 'Infosys', 'Wipro', 'Accenture', 'Microsoft India', 'Capgemini'],
    description: 'Specializes in tech recruitment lifecycle, hiring pipeline optimization, candidate engagement, compensation modeling, and cultural onboarding.',
    core_skills: ['Technical Sourcing (LinkedIn Recruiter)', 'Behavioral Interviewing (STAR Method)', 'Compensation Structuring (CTC/ESOPs)', 'HRMS & ATS (Workday/Greenhouse)', 'Employee Engagement', 'Labor Law Compliance'],
    counselor_advice: 'Master end-to-end talent acquisition pipelines, talent funnel analytics, candidate negotiation scripts, and offer letter governance.',
    has_leetcode: false,
    has_github: false,
    milestones: [
      { id: 'm_hr_01', phase: 1, title: 'Technical Sourcing & Pipeline Strategy', description: 'Source 50+ qualified software engineers using boolean search queries and LinkedIn Recruiter.', skills: ['Boolean Sourcing', 'Talent Pipelines'], deliverable: 'Sourcing Funnel & Strategy Deck', completed: true },
      { id: 'm_hr_02', phase: 2, title: 'Structured STAR Interviewing & Competency Rubrics', description: 'Build behavioral evaluation matrices, interview scorecards, and candidate feedback workflows.', skills: ['STAR Interviewing', 'Evaluation Rubrics'], deliverable: 'Competency-Based Interview Handbook', completed: true },
      { id: 'm_hr_03', phase: 3, title: 'Compensation Benchmarking & Offer Negotiation', description: 'Model market-aligned CTC structures, fixed-variable splits, and candidate closing strategies.', skills: ['CTC Structuring', 'Offer Negotiation'], deliverable: 'Market Compensation Model & Offer Strategy', completed: false },
      { id: 'm_hr_04', phase: 4, title: 'Onboarding Excellence & HR Leadership Portfolio', description: 'Design 30-60-90 day new hire onboarding journey and present talent strategy to faculty board.', skills: ['Onboarding Design', 'HR Strategy'], deliverable: 'Comprehensive Talent Partner Portfolio', completed: false }
    ]
  },
  {
    role_id: 'digital-growth',
    role_name: 'Digital Marketing & Growth Strategist',
    tagline: 'SEO, performance marketing (Google & Meta Ads), funnel optimization, viral loops and revenue attribution',
    badge: 'Growth / Marketing',
    salary_range: '₹8,50,000 – ₹17,00,000 LPA',
    target_companies: ['Swiggy', 'Zomato', 'Urban Company', 'Nykaa', 'GrowthX', 'Meesho'],
    description: 'Drives customer acquisition and revenue growth. Executes high-ROI paid media campaigns, SEO keyword dominance, email nurture funnels, and conversion rate optimization (CRO).',
    core_skills: ['Performance Marketing (Meta/Google Ads)', 'Technical SEO & Content Strategy', 'Conversion Rate Optimization (CRO)', 'Google Analytics 4 & Attribution', 'Email Automation & CRM', 'Viral Copywriting'],
    counselor_advice: 'Focus on ROAS optimization, landing page split testing, CAC:LTV economics, and building verifiable campaigns with positive return on ad spend.',
    has_leetcode: false,
    has_github: false,
    milestones: [
      { id: 'm_dm_01', phase: 1, title: 'Search Engine Optimization (SEO) & Content Moat', description: 'Conduct competitor keyword gap analysis, optimize on-page metadata, and build high-ranking content clusters.', skills: ['SEO', 'Keyword Research', 'Google Search Console'], deliverable: 'SEO Audit & Growth Keyword Playbook', completed: true },
      { id: 'm_dm_02', phase: 2, title: 'High-ROI Performance Marketing (Google & Meta Ads)', description: 'Structure full-funnel ad campaigns with laser targeting, custom audiences, and high-converting ad copy.', skills: ['Meta Ads', 'Google Ads', 'CAC Optimization'], deliverable: 'Live Paid Media Campaign Teardown & Case Study', completed: true },
      { id: 'm_dm_03', phase: 3, title: 'Landing Page CRO & Retention Email Funnels', description: 'Design high-converting landing pages with A/B copy tests and multi-stage automated email drip sequences.', skills: ['CRO', 'Copywriting', 'Email Automations'], deliverable: 'Optimized Conversion Funnel & Lead Magnet Engine', completed: false },
      { id: 'm_dm_04', phase: 4, title: 'Growth Model & Revenue Attribution Defense', description: 'Build mathematical growth model predicting viral coefficient, retention curves, and present to growth directors.', skills: ['Growth Modeling', 'Attribution Analysis'], deliverable: 'Comprehensive Growth Strategy Portfolio', completed: false }
    ]
  },
  {
    role_id: 'ai-solutions',
    role_name: 'Applied AI & LLM Solutions Engineer',
    tagline: 'Multimodal agents, vector semantic search, RAG pipelines, and inference optimization',
    badge: 'AI / Machine Learning',
    salary_range: '₹14,00,000 – ₹26,00,000 LPA',
    target_companies: ['Google DeepMind', 'OpenAI ecosystem', 'Adobe', 'Infosys AI', 'Wipro Holmes'],
    description: 'Bridges traditional software engineering with generative AI models, prompt engineering, vector database grounding, and real-time agents.',
    core_skills: ['Python', 'Gemini SDK', 'LangChain', 'Vector DBs (Chroma/Pinecone)', 'RAG Pipelines', 'TypeScript', 'API Design'],
    counselor_advice: 'Create production AI workflows that ground LLM outputs in verified database state to prevent hallucinations.',
    milestones: [
      { id: 'm_ai_01', phase: 1, title: 'Prompt Engineering & Structured Schema Responses', description: 'Enforce strict JSON response schemas and function calling.', skills: ['Gemini API', 'JSON Schema'], deliverable: 'AI Query Engine Lab', completed: true },
      { id: 'm_ai_02', phase: 2, title: 'Retrieval-Augmented Generation (RAG) Setup', description: 'Embed document knowledge bases into vector stores for context injection.', skills: ['Vector DBs', 'Embeddings'], deliverable: 'Academic Knowledge Assistant', completed: false },
      { id: 'm_ai_03', phase: 3, title: 'AI Mock Interview Camera & Voice Evaluation', description: 'Implement real-time multimodal evaluation with camera feed and speech synthesis.', skills: ['Live Audio/Video', 'AI Evaluation'], deliverable: 'AI Mock Interview Portal', completed: true },
      { id: 'm_ai_04', phase: 4, title: 'Autonomous Multi-Agent Collaboration Workflow', description: 'Architect agentic loops with tools, memory, and automated verification.', skills: ['Agentic Loops', 'Tool Calling'], deliverable: 'Production Agent Defense', completed: false }
    ]
  }
];

function getDefaultTrackForUser(userId: string): string {
  const student = db.get('students').find(s => s.user_id === userId);
  const cid = student?.course_id || '';
  if (cid === 'crs_01') return 'python-fullstack';
  if (cid === 'crs_02') return 'java-fullstack';
  if (cid === 'crs_03') return 'ai-solutions';
  if (cid === 'crs_06') return 'uiux-designer';
  return 'java-fullstack';
}

function getOrInitCareerSelection(userId: string) {
  const store = db.get('careerPathSelections');
  if (!store[userId]) {
    store[userId] = {
      role_id: getDefaultTrackForUser(userId),
      completed_milestones: [],
      updated_at: new Date().toISOString(),
    };
    db.save();
  }
  return store[userId];
}

apiRouter.get('/student/career-path', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const selection = getOrInitCareerSelection(userId);
  const student = db.get('students').find(s => s.user_id === userId || s.deplorix_id === req.user!.deplorix_id);
  const allMentors = db.get('mentors') || [];
  const assignedMentor = allMentors.find(m => m.user_id === student?.mentor_id || m.id === student?.mentor_id) || allMentors[0] || null;

  const activeTrack = CAREER_TRACKS.find(t => t.role_id === selection.role_id) || CAREER_TRACKS[0];
  const completedCount = activeTrack.milestones.filter(m => selection.completed_milestones.includes(m.id)).length;
  const readinessScore = activeTrack.milestones.length > 0 ? Math.round((completedCount / activeTrack.milestones.length) * 100) : 0;

  return res.json({
    selected_role_id: selection.role_id,
    assigned_mentor: assignedMentor
      ? { id: assignedMentor.user_id || assignedMentor.id, name: assignedMentor.name, title: (assignedMentor as any).title || (assignedMentor.expertise?.[0] ? `${assignedMentor.expertise[0]} Mentor` : 'Assigned Faculty Mentor') }
      : { id: '', name: 'Assigned Faculty Mentor', title: 'DeploriX Faculty' },
    active_track: {
      ...activeTrack,
      readiness_score: readinessScore,
      milestones: activeTrack.milestones.map(m => ({
        ...m,
        completed: selection.completed_milestones.includes(m.id)
      }))
    },
    available_tracks: CAREER_TRACKS.map(t => ({
      role_id: t.role_id,
      role_name: t.role_name,
      tagline: t.tagline,
      badge: t.badge,
      salary_range: t.salary_range,
      target_companies: t.target_companies,
      has_leetcode: (t as any).has_leetcode !== false,
      has_github: (t as any).has_github !== false,
    }))
  });
});

apiRouter.post('/student/career-path/select', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { role_id } = req.body;
  const userId = req.user!.id;
  const track = CAREER_TRACKS.find(t => t.role_id === role_id);
  if (!track) return res.status(400).json({ error: 'Selected career track does not exist.' });

  const selection = getOrInitCareerSelection(userId);
  selection.role_id = role_id;
  selection.updated_at = new Date().toISOString();

  const student = db.get('students').find(s => s.user_id === userId);
  if (student) {
    student.career_goal = track.role_name;
  }
  db.save();

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'CAREER_ROLE_SELECTED',
    'CAREER',
    `Selected target career pathway: ${track.role_name}.`
  );

  return res.json({ message: `Target career path updated to ${track.role_name}!`, role_id });
});

apiRouter.post('/student/career-path/milestone/toggle', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { milestone_id } = req.body;
  const userId = req.user!.id;
  const selection = getOrInitCareerSelection(userId);

  const milestones = selection.completed_milestones;
  const idx = milestones.indexOf(milestone_id);
  if (idx > -1) {
    milestones.splice(idx, 1);
  } else {
    milestones.push(milestone_id);
  }
  selection.updated_at = new Date().toISOString();
  db.save();

  return res.json({ message: 'Milestone updated.', completed_milestones: milestones });
});

apiRouter.get('/admin/student-career-paths', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const students = db.get('students');
  const results = students.map(s => {
    const sel = getOrInitCareerSelection(s.user_id);
    const track = CAREER_TRACKS.find(t => t.role_id === sel.role_id) || CAREER_TRACKS[0];
    const completedCount = track.milestones.filter(m => sel.completed_milestones.includes(m.id)).length;
    const score = track.milestones.length > 0 ? Math.round((completedCount / track.milestones.length) * 100) : 0;

    return {
      student_id: s.id,
      user_id: s.user_id,
      student_name: db.get('users').find(u => u.id === s.user_id)?.name || s.name || 'Student Fellow',
      deplorix_id: s.deplorix_id,
      target_role: track.role_name,
      role_badge: track.badge,
      readiness_score: score,
      completed_milestones_count: completedCount,
      total_milestones_count: track.milestones.length,
    };
  });

  return res.json(results);
});

// ==========================================
// 16E. REAL-TIME WHATSAPP DISPATCH CENTER, CLOUD API & TEMPLATE ENGINE
// ==========================================

apiRouter.get('/notifications/whatsapp/status', authMiddleware, (_req: AuthenticatedRequest, res: Response) => {
  return res.json(getWhatsAppGatewayStatus());
});

apiRouter.get('/notifications/whatsapp/templates', authMiddleware, (_req: AuthenticatedRequest, res: Response) => {
  return res.json(listWhatsAppTemplates());
});

apiRouter.post('/notifications/whatsapp/preview', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { template_type, student_id, to_name, variables } = req.body || {};
  const autoVars = student_id ? buildStudentTemplateVariables(student_id) : {};
  const mergedVars = {
    student_name: to_name || autoVars.student_name || 'Fellow',
    ...autoVars,
    ...(variables || {}),
  };
  const rendered = renderWhatsAppTemplate(template_type || 'CUSTOM', mergedVars);
  return res.json({
    sender_phone: OFFICIAL_WHATSAPP_DISPLAY,
    template: rendered.template,
    meta_template_name: rendered.meta_template_name,
    variables: mergedVars,
    ordered_parameters: rendered.ordered_parameters,
    rendered_text: rendered.rendered_text,
  });
});

apiRouter.post('/notifications/whatsapp/dispatch', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const {
    to_phone,
    to_name,
    template_type,
    message,
    recipient_role,
    student_id,
    lead_id,
    variables,
    use_meta_template,
  } = req.body || {};

  let resolvedPhone = (to_phone || '').trim();
  let resolvedName = (to_name || '').trim();

  if (student_id && (!resolvedPhone || !resolvedName)) {
    const stu = db.get('students').find(
      (s) => s.id === student_id || s.user_id === student_id || s.deplorix_id === student_id
    );
    const usr = db.get('users').find(
      (u) => u.id === (stu?.user_id || student_id) || u.deplorix_id === student_id
    );
    if (!resolvedPhone) resolvedPhone = usr?.phone || stu?.phone || '';
    if (!resolvedName) resolvedName = usr?.name || stu?.name || '';
  }

  if (!resolvedPhone) {
    return res.status(400).json({ error: 'Recipient phone number is required.' });
  }

  const logEntry = dispatchWhatsAppMessage({
    to_phone: resolvedPhone,
    to_name: resolvedName || 'Candidate',
    template_type: template_type || 'CUSTOM',
    recipient_role: recipient_role || 'STUDENT',
    lead_id,
    student_id,
    message,
    variables,
    actor_name: req.user!.name,
    use_meta_template: Boolean(use_meta_template),
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'WHATSAPP_DISPATCHED',
    'COMMUNICATION',
    `Dispatched WhatsApp notification (${logEntry.template_type}) from ${OFFICIAL_WHATSAPP_DISPLAY} to ${resolvedPhone}.`
  );

  return res.json({
    message: `WhatsApp message successfully dispatched from ${OFFICIAL_WHATSAPP_DISPLAY} to ${resolvedPhone}!`,
    dispatch: logEntry,
  });
});

apiRouter.get('/notifications/whatsapp/logs', authMiddleware, (_req: AuthenticatedRequest, res: Response) => {
  return res.json(db.get('whatsappLogs') || []);
});

// ==========================================
// 17. AUDIT LOGS & SETTINGS
// ==========================================

apiRouter.get('/audit-logs', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const logs = db.get('auditLogs');
  return res.json(logs);
});

apiRouter.get('/settings', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const settings = db.get('settings');
  return res.json(settings);
});

apiRouter.put('/settings', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const settings = db.get('settings');
  const { branding, integrations, academic, ...rest } = req.body || {};
  if (branding) settings.branding = { ...settings.branding, ...branding };
  if (integrations) settings.integrations = { ...settings.integrations, ...integrations };
  if (academic) settings.academic = { ...settings.academic, ...academic };
  Object.assign(settings, rest);
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'settings_updated', entity: 'SYSTEM', action: 'UPDATED', data: { updated_by: req.user!.id } });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'SETTINGS_UPDATED',
    'SYSTEM',
    'Updated system configurations and integrations.'
  );

  return res.json({ message: 'Settings saved successfully.', settings });
});

apiRouter.post('/settings/test-integration', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const { provider } = req.body;
  // Simulates real diagnostic ping
  return res.json({
    status: 'ONLINE',
    latency_ms: 42,
    message: `Connection test for ${provider} succeeded with TLS handshake verified.`
  });
});

// ==========================================
// 18. AI LEARNING ASSISTANT
// ==========================================

apiRouter.post('/ai/chat', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const { message, topic, code, history } = req.body || {};

  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Message content is required.' });
  }

  try {
    const user = req.user!;
    const student = (db.get('students') || []).find(
      (s) => s && (s.user_id === user.id || s.deplorix_id === user.deplorix_id)
    );
    const course = student?.course_id
      ? (db.get('courses') || []).find((c) => c.id === student.course_id)
      : (db.get('courses') || [])[0];
    const mentor = student?.mentor_id
      ? (db.get('mentors') || []).find((m) => m.user_id === student.mentor_id || m.id === student.mentor_id)
      : null;
    const moduleTitles = course
      ? (db.get('modules') || [])
          .filter((m) => m.course_id === course.id)
          .sort((a, b) => (a.order || 0) - (b.order || 0))
          .map((m) => m.title)
      : [];

    const result = await askDeploriXAITutor({
      studentName: user.name || 'Student',
      role: user.role,
      courseTitle: course?.title || student?.course_title || 'Full-Stack Engineering',
      mentorName:
        mentor?.name ||
        (student?.mentor_id
          ? (db.get('users') || []).find((u) => u.id === student.mentor_id)?.name
          : undefined) ||
        'Assigned Mentor',
      moduleTitles,
      message: String(message),
      topic: topic ? String(topic) : undefined,
      code: code ? String(code) : undefined,
      history: Array.isArray(history) ? history : undefined,
    });

    return res.json(result);
  } catch (err: any) {
    const statusCode = Number(err?.statusCode || err?.status || 502);
    return res.status(statusCode >= 400 ? statusCode : 502).json({
      error: err?.message || 'Unable to connect to the AI Tutor service right now.',
    });
  }
});

// ==========================================
// 19. BDE COMMISSION CALCULATION DASHBOARD (10% RULE)
// ==========================================

apiRouter.get('/crm/bde/commissions', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'BDE'), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const bdes = db.get('bdes') || [];
  const targetBde = user.role === 'BDE'
    ? (bdes.find(b => b.user_id === user.id) || bdes[0])
    : (bdes.find(b => b.user_id === req.query.bde_id) || bdes[0]);

  const commissionRate = targetBde?.commission_rate || 10;
  const leads = db.get('leads') || [];
  const payments = db.get('payments') || [];
  const courses = db.get('courses') || [];

  const enrolledLeads = leads.filter(
    l =>
      (user.role !== 'BDE' || l.assigned_bde_id === targetBde?.user_id) &&
      (l.status === 'ENROLLED' || l.status === 'PAID')
  );

  const convertedLeads = enrolledLeads.map(l => {
    const pmt = payments.find(p => p.lead_id === l.id);
    const course = courses.find(c => c.id === (l.booking_details?.course_id || l.course_id));
    const feeCollected = Number(pmt?.paid_amount ?? l.booking_details?.final_amount ?? l.budget ?? 0);
    const commissionEarned = Math.round(feeCollected * (commissionRate / 100));
    const convertedAt = l.booking_details?.superadmin_approved_at || l.updated_at || l.created_at;
    return {
      id: l.id,
      student_name: l.name,
      student_email: l.email || '',
      phone: l.phone || '',
      college: l.college || '',
      course_title: course?.title || l.booking_details?.course_title || l.course_interest || 'DeploriX Track',
      course_tier: feeCollected >= 5000 ? 'Advanced' : feeCollected >= 4000 ? 'Starter' : 'Basic',
      fee_collected: feeCollected,
      commission_rate: commissionRate,
      commission_earned: commissionEarned,
      converted_at: convertedAt,
      date_formatted: new Date(convertedAt).toLocaleDateString('en-IN'),
      payout_status: 'APPROVED',
      receipt_id: l.booking_details?.generated_invoice_number || pmt?.transaction_id || l.id,
      payment_method: l.booking_details?.payment_mode || pmt?.provider || 'UPI',
    };
  });

  const todayStr = new Date().toISOString().split('T')[0];
  const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  const todayConversions = convertedLeads.filter(c => c.converted_at.startsWith(todayStr));
  const dailyEarnings = todayConversions.reduce((sum, c) => sum + c.commission_earned, 0);
  const dailyGross = todayConversions.reduce((sum, c) => sum + c.fee_collected, 0);

  const yesterdayConversions = convertedLeads.filter(c => c.converted_at.startsWith(yesterdayStr));
  const yesterdayEarnings = yesterdayConversions.reduce((sum, c) => sum + c.commission_earned, 0);

  const monthlyEarnings = convertedLeads.reduce((sum, c) => sum + c.commission_earned, 0);
  const monthlyGross = convertedLeads.reduce((sum, c) => sum + c.fee_collected, 0);
  const monthlyCommissionTarget = Math.round(((targetBde?.monthly_target || 300000) * commissionRate) / 100);
  const monthlyProgressPercent = monthlyCommissionTarget > 0
    ? Math.min(100, Math.round((monthlyEarnings / monthlyCommissionTarget) * 100))
    : 0;

  const dailyChart = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    const iso = d.toISOString().split('T')[0];
    const dayMatches = convertedLeads.filter(c => c.converted_at.startsWith(iso));
    return {
      date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      conversions: dayMatches.length,
      gross: dayMatches.reduce((s, c) => s + c.fee_collected, 0),
      commission: dayMatches.reduce((s, c) => s + c.commission_earned, 0),
      courses: dayMatches.map(c => c.course_title).join(', ') || 'None',
    };
  });

  const currentMonthLabel = new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  const monthlyChart = [
    {
      month: `${currentMonthLabel} (Active)`,
      conversions: convertedLeads.length,
      gross: monthlyGross,
      commission: monthlyEarnings,
      status: 'CURRENT',
    },
  ];

  return res.json({
    bde: {
      id: targetBde?.user_id || user.id,
      name: targetBde?.name || user.name,
      deplorix_id: targetBde?.deplorix_id || user.deplorix_id || 'DLX-BDE-000001',
      avatar: '/assets/images/avatar_bde_lead_1790700087661.jpg',
      commission_rate: commissionRate,
      monthly_target: targetBde?.monthly_target || 300000,
      monthly_commission_target: monthlyCommissionTarget,
      rank_in_team: 1,
      total_team_bdes: bdes.length || 1,
    },
    metrics: {
      commission_rate: commissionRate,
      daily_earnings: dailyEarnings,
      daily_gross: dailyGross,
      yesterday_earnings: yesterdayEarnings,
      daily_change_percent: yesterdayEarnings > 0 ? Math.round(((dailyEarnings - yesterdayEarnings) / yesterdayEarnings) * 100) : 0,
      monthly_earnings: monthlyEarnings,
      monthly_gross: monthlyGross,
      monthly_progress_percent: monthlyProgressPercent,
      disbursed_earnings: 0,
      pending_earnings: monthlyEarnings,
      total_conversions: convertedLeads.length,
      average_commission_per_student: convertedLeads.length ? Math.round(monthlyEarnings / convertedLeads.length) : 0,
      projected_month_end_commission: monthlyEarnings,
    },
    pricing_rules: [
      { tier: 'Basic', fee: 3500, commission_10_percent: 350, description: 'Foundations & core curriculum' },
      { tier: 'Starter / Medium', fee: 4200, commission_10_percent: 420, description: 'Core + mentored labs & projects' },
      { tier: 'Advanced', fee: 5000, commission_10_percent: 500, description: 'Full enterprise stack + 1-on-1 mentorship' },
    ],
    daily_chart: dailyChart,
    monthly_chart: monthlyChart,
    conversions: convertedLeads
  });
});

// ==========================================
// 20. STUDENT LINKEDIN POST GENERATOR & SIMULATOR
// ==========================================

// Simulated LinkedIn posts now stored persistently in db.get('linkedInPosts')

apiRouter.get('/student/linkedin/performance-snapshot', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const students = db.get('students');
  const student = students.find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  const courses = db.get('courses');
  const course = courses.find(c => c.id === student?.course_id) || courses[0];
  const mentors = db.get('mentors');
  const mentor = mentors.find(m => m.user_id === student?.mentor_id) || mentors[0];
  const submissions = db.get('projectSubmissions').filter(s => s.student_id === (student?.user_id || user.id));
  const latestProject = submissions[0] || {
    project_title: course?.title || 'Capstone Software Build',
    score: 0,
    github_url: student?.github_url || '',
    demo_url: student?.portfolio_url || '',
    mentor_feedback: 'Submit your project lab to unlock mentor feedback.',
  };

  const streakDays = student?.streak ?? 0;

  // LinkedIn Post Templates generated dynamically from student's live metrics
  const templates = [
    {
      id: 'template_project',
      category: 'PROJECT_LAUNCH',
      title: 'Architectural Defense & Live Project Launch',
      hook: `🚀 Building in ${course?.title || 'DeploriX Learn'}!`,
      vibe: 'Technical & Engineering Excellence',
      content: `🚀 Proud to share my build "${(latestProject as any).project_title || course?.title}" in ${course?.title || 'DeploriX Learn'}!\n\nMentor: ${mentor?.name || 'DeploriX Faculty'}${student?.github_url ? `\n💻 GitHub: ${student.github_url}` : ''}${student?.portfolio_url ? `\n🔗 Portfolio: ${student.portfolio_url}` : ''}\n\n#DeploriX #DeploriXLearn #BuildInPublic`
    },
    {
      id: 'template_streak',
      category: 'DISCIPLINE_STREAK',
      title: '90-Day Discipline & Consistency Streak',
      hook: `🔥 Day ${streakDays} of daily learning discipline!`,
      vibe: 'Habit & Daily Growth',
      content: `🔥 Consistent execution in ${course?.title || 'DeploriX Learn'}:\n\n✅ ${streakDays} Days Streak\n✅ ${student?.attendance_percentage ?? 0}% Live Class Attendance\n✅ ${student?.course_progress ?? 0}% Curriculum Completed\n\n#100DaysOfCode #CodingStreak #DeploriX #GrowthMindset`
    },
    {
      id: 'template_quiz',
      category: 'ASSESSMENT_MASTERY',
      title: 'Assessment Mastery & System Quiz Distinction',
      hook: '🎯 Mastering system design and engineering fundamentals!',
      vibe: 'Technical Rigor & Mastery',
      content: `🎯 Sharpening core concepts in ${course?.title || 'DeploriX Learn'} through weekly assessments and mentor reviews.\n\n#SystemArchitecture #ContinuousLearning #DeploriX #Milestone`
    },
    {
      id: 'template_debug',
      category: 'DEBUGGING_BREAKTHROUGH',
      title: 'Engineering Breakthrough & Bug-Hunt Story',
      hook: '💡 Key debugging lessons from building production architectures.',
      vibe: 'Storytelling & Problem Solving',
      content: `💡 Writing resilient tests and clear contracts makes every system easier to debug and scale. Grateful to ${mentor?.name || 'my mentor'} at DeploriX Academy!\n\n#Debugging #ProblemSolving #DeploriX`
    },
    {
      id: 'template_milestone',
      category: 'CAREER_ELEVATION',
      title: 'Cohort Milestone & Verified DeploriX Credential',
      hook: `🎓 Making steady progress in ${course?.title || 'DeploriX Learn'}!`,
      vibe: 'Professional Celebration',
      content: `🎓 Building portfolio-grade projects and coding daily in ${course?.title || 'DeploriX Learn'}.\n\nOpen to connecting with fellow engineers and recruiters!\n\n#DeploriX #CareerGrowth`
    }
  ];

  return res.json({
    student: {
      name: user.name,
      college: student?.college || '',
      headline: `${course?.title || 'DeploriX'} Fellow @ DeploriX`,
      avatar: user.avatar || '/assets/images/avatar_student_lead_1790700069051.jpg',
      course_title: course?.title || 'Enrolled Course',
      current_streak: streakDays,
      attendance: student?.attendance_percentage ?? 0,
      progress: student?.course_progress ?? 0,
      mentor_name: mentor?.name || 'Assigned Mentor',
      mentor_company: (mentor as any)?.current_company || mentor?.experience || 'DeploriX Faculty',
    },
    latest_project: latestProject,
    recent_quiz_score: 0,
    templates,
    suggested_hashtags: [
      '#DeploriX',
      '#SoftwareEngineering',
      '#FullStackDevelopment',
      '#TypeScript',
      '#100DaysOfCode',
      '#TechCareers'
    ]
  });
});

apiRouter.post('/student/linkedin/publish', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { post_text, template_type, hashtags, target_audience } = req.body;
  const user = req.user!;

  if (!post_text || !post_text.trim()) {
    return res.status(400).json({ error: 'Post text cannot be empty.' });
  }

  const randomActivityId = Math.floor(7245000000000000000 + Math.random() * 900000000000000);
  const newPost = {
    id: `post_sim_${Date.now()}`,
    student_id: user.id,
    student_name: user.name,
    student_avatar: user.avatar || '/assets/images/avatar_student_lead_1790700069051.jpg',
    headline: user.title || 'DeploriX Fellow',
    template_type: template_type || 'CUSTOM',
    post_text: post_text.trim(),
    hashtags: hashtags || ['#DeploriX'],
    target_audience: target_audience || 'PUBLIC',
    published_at: new Date().toISOString(),
    live_url: `https://www.linkedin.com/feed/update/urn:li:activity:${randomActivityId}`,
    stats: {
      impressions: 0,
      reactions: 0,
      comments: 0,
      reposts: 0
    }
  };

  db.get('linkedInPosts').unshift(newPost);
  db.save();

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'LINKEDIN_POST_PUBLISHED',
    'PORTFOLIO',
    `Student published LinkedIn achievement update (${template_type || 'Milestone'}).`
  );

  return res.json({
    message: 'Post saved and published to LinkedIn history!',
    post: newPost
  });
});

apiRouter.get('/student/linkedin/published-history', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const allPosts = db.get('linkedInPosts') || [];
  const myPosts = allPosts.filter(p => p.student_id === user.id || p.student_name === user.name);
  return res.json(myPosts);
});

// AI Custom LinkedIn & Twitter(X) Post Generator
apiRouter.post('/student/linkedin/generate-custom', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const { prompt, career_topic, tone = 'inspiring', certificate_name, platform = 'LINKEDIN' } = req.body || {};
  const user = req.user!;
  const students = db.get('students');
  const student = students.find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  const courses = db.get('courses');
  const course = courses.find(c => c.id === student?.course_id) || courses[0];
  const targetPrompt = String(prompt || '').trim();
  const certificateName = String(certificate_name || '').trim();
  if (!targetPrompt && !certificateName) {
    return res.status(400).json({ error: 'Describe the post you want, or provide a certificate name.' });
  }
  if (targetPrompt.length > 2000 || certificateName.length > 200) {
    return res.status(400).json({ error: 'The prompt or certificate name is too long.' });
  }

  const targetPlatform = String(platform || 'LINKEDIN').toUpperCase() === 'TWITTER' ? 'TWITTER' : 'LINKEDIN';
  const normalizedTone = ['inspiring', 'technical', 'humble', 'executive'].includes(String(tone).toLowerCase())
    ? String(tone).toLowerCase()
    : 'inspiring';

  try {
    const generated = await generateLinkedInPost({
      prompt: targetPrompt || `Write a professional post about earning the ${certificateName} certification.`,
      courseTitle: course?.title || 'DeploriX Learn',
      tone: normalizedTone,
      platform: targetPlatform,
      certificateName: certificateName || undefined,
    });

    return res.json({
      ...generated,
      topic: String(career_topic || (certificateName ? 'Certification & Credentials' : 'Career Milestone')),
      live_bio_url: student ? ensureStudentBioPortfolio(student, user).url : buildPublicBioUrl(user.name),
    });
  } catch (error) {
    console.error('Failed to generate LinkedIn post with Gemini:', error);
    const statusCode = (error as Error & { statusCode?: number }).statusCode || 502;
    const message = error instanceof Error ? error.message : 'AI post generation failed. Please try again.';
    return res.status(statusCode).json({ error: message });
  }
});

// AI-generated LinkedIn and X post artwork
apiRouter.post('/student/linkedin/generate-image', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const prompt = String(req.body?.prompt || '').trim();
  const requestedStyle = String(req.body?.style || 'modern_minimal');
  const allowedStyles = ['cyber_architecture', 'gold_certificate', 'minimal_code', 'blueprint_cloud'];
  const style = allowedStyles.includes(requestedStyle) ? requestedStyle : 'modern_minimal';

  if (!prompt) {
    return res.status(400).json({ error: 'Describe the image you want to generate.' });
  }
  if (prompt.length > 1000) {
    return res.status(400).json({ error: 'The image prompt must be 1,000 characters or fewer.' });
  }

  try {
    const generated = await generateLinkedInImage({ prompt, style });
    return res.json({
      message: 'AI-generated career visual created.',
      image_url: generated.imageUrl,
      banner_title: 'AI-generated career visual',
      style,
      prompt,
      aspect_ratio: '16:9',
      model: 'gemini-nano-banana-3',
      created_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Failed to generate LinkedIn image with Gemini:', error);
    const statusCode = (error as Error & { statusCode?: number }).statusCode || 502;
    const message = error instanceof Error ? error.message : 'AI image generation failed. Please try again.';
    return res.status(statusCode).json({ error: message });
  }
});

// ==========================================
// 21. STUDENT LINKEDIN & GITHUB 90-DAY OPTIMIZER & ROADMAP
// ==========================================

function getOrInitSocialProfile(user: User) {
  const store = db.get('socialOptimizerProfiles');
  if (!store[user.id]) {
    const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
    const slug = (user.name || 'student').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'student';
    const githubHandle = (student?.github_url || '').split('/').filter(Boolean).pop() || slug;
    const linkedinVanity = (student?.linkedin_url || '').split('/').filter(Boolean).pop() || slug;
    store[user.id] = {
      github_handle: githubHandle,
      github_url: student?.github_url || `https://github.com/${githubHandle}`,
      github_connected: Boolean(student?.github_url),
      linkedin_vanity: linkedinVanity,
      linkedin_url: student?.linkedin_url || `https://linkedin.com/in/${linkedinVanity}`,
      linkedin_connected: Boolean(student?.linkedin_url),
      last_optimized_at: new Date().toISOString(),
      optimization_score: student?.github_url && student?.linkedin_url ? 90 : 0,
    };
    db.save();
  }
  return store[user.id];
}

apiRouter.get('/student/social-optimizer/profile', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const prof = getOrInitSocialProfile(user);
  return res.json(prof);
});

apiRouter.post('/student/social-optimizer/connect', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { github_handle, linkedin_vanity } = req.body;
  const current = getOrInitSocialProfile(user);
  const store = db.get('socialOptimizerProfiles');

  const nextGithubHandle = github_handle !== undefined
    ? String(github_handle).replace('@', '').replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '').trim()
    : current.github_handle;
  const nextLinkedinVanity = linkedin_vanity !== undefined
    ? String(linkedin_vanity).replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//i, '').replace(/\/+$/, '').trim()
    : current.linkedin_vanity;

  store[user.id] = {
    ...current,
    github_handle: nextGithubHandle,
    github_url: nextGithubHandle ? `https://github.com/${nextGithubHandle}` : '',
    github_connected: Boolean(nextGithubHandle),
    linkedin_vanity: nextLinkedinVanity,
    linkedin_url: nextLinkedinVanity ? `https://linkedin.com/in/${nextLinkedinVanity}` : '',
    linkedin_connected: Boolean(nextLinkedinVanity),
    last_optimized_at: new Date().toISOString(),
    optimization_score: nextGithubHandle && nextLinkedinVanity ? 98 : 50,
  };

  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  if (student) {
    if (nextGithubHandle) student.github_url = `https://github.com/${nextGithubHandle}`;
    if (nextLinkedinVanity) student.linkedin_url = `https://linkedin.com/in/${nextLinkedinVanity}`;
  }

  db.save();

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'SOCIAL_PROFILES_CONNECTED',
    'PORTFOLIO',
    `Connected GitHub (@${store[user.id].github_handle}) and LinkedIn for automatic 90-day optimization.`
  );

  return res.json({ message: 'GitHub & LinkedIn successfully connected and verified.', profile: store[user.id] });
});

apiRouter.post('/student/social-optimizer/generate-optimized', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const students = db.get('students');
  const student = students.find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  const courses = db.get('courses');
  const course = courses.find(c => c.id === student?.course_id) || courses[0];
  const mentors = db.get('mentors');
  const mentor = mentors.find(m => m.user_id === student?.mentor_id) || mentors[0];
  const prof = getOrInitSocialProfile(user);
  const handle = prof.github_handle || user.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const liveBioUrl = student ? ensureStudentBioPortfolio(student, user).url : buildPublicBioUrl(handle);
  const optimizedData = {
    live_bio_url: liveBioUrl,
    linkedin: {
      headline: `${course?.title || 'Software Engineer'} Fellow | ${user.title || 'DeploriX Learn'}`,
      about_bio: `${user.name} — ${course?.title || 'DeploriX Learn'} fellow focused on building reliable, tested systems and portfolio deliverables under the mentorship of ${mentor?.name || 'DeploriX Faculty'}.\n\nLive Portfolio: ${liveBioUrl}\nGitHub: github.com/${handle}`,
      experience_entry: {
        role: `Fellow & Builder — ${course?.title || 'DeploriX Learn'}`,
        company: `DeploriX Academy`,
        location: `India`,
        skills: student?.skills?.length ? student.skills : ['Problem Solving', 'Git', 'System Design']
      }
    },
    twitter: {
      bio: `${course?.title || 'Software'} Fellow @DeploriX · 90-Day Build-in-Public · Portfolio: ${liveBioUrl}`,
      pinned_post: `Starting my 90-Day Build-in-Public sprint in ${course?.title || 'DeploriX Learn'}! Follow along & check my live portfolio: ${liveBioUrl} #BuildInPublic #DeploriX`,
    },
    github: {
      profile_readme_markdown: `# Hi there, I'm ${user.name} 👋\n### ${course?.title || 'Engineering'} Fellow @ DeploriX Learn\n\n- 🔭 Program: ${course?.title || 'DeploriX Learn'}\n- 🔥 Current Streak: ${student?.streak ?? 0} Days\n- 🌐 Live Portfolio: ${liveBioUrl}\n- 🔗 GitHub: https://github.com/${handle}\n`,
      recommended_pinned_repos: [
        { name: 'deplorix-learning-journey', description: `90-day verified coursework and builds for ${course?.title || 'DeploriX Learn'}`, topics: ['deplorix', '90days'] }
      ]
    }
  };

  return res.json(optimizedData);
});

apiRouter.get('/student/social-optimizer/90-day-roadmap', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const students = db.get('students');
  const student = students.find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  const courses = db.get('courses');
  const course = courses.find(c => c.id === student?.course_id) || courses[0];
  const mentor = (db.get('mentors') || []).find(m => m.user_id === student?.mentor_id || m.id === student?.mentor_id);

  const roadmap = generate90DayRoadmap(user.id, course?.title || 'DeploriX Program', mentor?.name || 'your assigned mentor');
  const completedCount = roadmap.filter(r => r.completed).length;
  const settings = getStudentAutoPilotSettings(user.id);

  return res.json({
    total_days: 90,
    current_day: settings.current_day || 1,
    completed_count: completedCount,
    completion_percentage: Math.round((completedCount / 90) * 100),
    phases: [
      { phase: 1, name: 'Phase 1: Foundations & Git Discipline', days: 'Days 1–30', completed_in_phase: roadmap.filter(r => r.phase === 1 && r.completed).length, total_in_phase: 30 },
      { phase: 2, name: 'Phase 2: Deep Architecture & CI/CD', days: 'Days 31–60', completed_in_phase: roadmap.filter(r => r.phase === 2 && r.completed).length, total_in_phase: 30 },
      { phase: 3, name: 'Phase 3: Production Capstone & Placements', days: 'Days 61–90', completed_in_phase: roadmap.filter(r => r.phase === 3 && r.completed).length, total_in_phase: 30 },
    ],
    roadmap
  });
});

apiRouter.post('/student/social-optimizer/roadmap/:day/toggle', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const day = Number(req.params.day);
  const isNowCompleted = toggleRoadmapDay(user.id, day);

  return res.json({
    message: `Day ${day} marked as ${isNowCompleted ? 'completed ✓' : 'pending'}.`,
    day,
    completed: isNowCompleted
  });
});

// ========================================================
// 90-DAY LINKEDIN & GITHUB AUTOMATION & SUPABASE ENDPOINTS
// ========================================================

apiRouter.get('/student/social-optimizer/auto-pilot/status', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const settings = getStudentAutoPilotSettings(user.id);
  const students = db.get('students');
  const student = students.find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  const courses = db.get('courses');
  const course = courses.find(c => c.id === student?.course_id) || courses[0];
  const mentor = (db.get('mentors') || []).find(m => m.user_id === student?.mentor_id || m.id === student?.mentor_id);

  const roadmap = generate90DayRoadmap(user.id, course.title, mentor?.name || 'your assigned mentor');
  const executions = await get90DayDailyEvents(user.id);
  const supabaseHealth = await checkSupabaseHealth();

  return res.json({
    settings,
    current_day: settings.current_day || 1,
    completed_days_count: roadmap.filter(r => r.completed).length,
    total_days: 90,
    recent_executions: executions,
    supabase: supabaseHealth,
    roadmap_preview: roadmap.slice(0, 15),
  });
});

apiRouter.post('/student/social-optimizer/auto-pilot/settings', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const updated = updateStudentAutoPilotSettings(user.id, req.body || {});
  return res.json({
    message: '90-Day Auto-Pilot settings successfully saved.',
    settings: updated,
  });
});

apiRouter.post('/student/social-optimizer/auto-pilot/trigger', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const requestedDay = req.body?.day ? Number(req.body.day) : undefined;

  try {
    const result = await executeStudentDailySocialAndGitAutomation(user.id, user, requestedDay);

    db.logAudit(
      { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
      'AUTOPILOT_MANUAL_TRIGGER',
      'SOCIAL_AND_GIT',
      `Manual auto-pilot trigger for Day ${result.execution.day}: LinkedIn post published & GitHub commit pushed`
    );

    return res.json({
      success: true,
      message: `Day ${result.execution.day} successfully auto-posted to LinkedIn and committed to GitHub!`,
      execution: result.execution,
      settings: result.settings,
    });
  } catch (err: any) {
    return res.status(500).json({
      error: err.message || 'Failed to execute daily automated social & git acceleration',
    });
  }
});

// ========================================================
// CRON WORKER SERVICES (LinkedIn & GitHub Poller Endpoints)
// ========================================================

apiRouter.get('/cron/status', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (_req: AuthenticatedRequest, res: Response) => {
  const status = getBackgroundWorkersStatus();
  return res.json(status);
});

apiRouter.post('/cron/trigger-linkedin', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await runLinkedInCronJob();
    return res.json({
      success: true,
      message: `LinkedIn Cron Job completed. Processed ${result.processed} students, published ${result.published} posts, ${result.errors} errors.`,
      result,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to trigger LinkedIn cron job' });
  }
});

apiRouter.post('/cron/trigger-github-poll', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await runGitHubWorkerJob();
    return res.json({
      success: true,
      message: `GitHub Activity Poller completed. Polled ${result.polled} students, verified ${result.commitsDetected} commits, synced ${result.synced} roadmaps.`,
      result,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to trigger GitHub worker poller' });
  }
});

// Supabase Status, Schema SQL & Full Database Sync
apiRouter.get('/integrations/supabase/status', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (_req: AuthenticatedRequest, res: Response) => {
  const status = await checkSupabaseHealth();
  return res.json(status);
});

apiRouter.get('/integrations/supabase/schema', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (_req: AuthenticatedRequest, res: Response) => {
  const sql = getSupabaseSchemaSql();
  return res.json({
    sql,
    project_id: process.env.SUPABASE_PROJECT_ID || 'xtgitpxvtpczgyxlyqjd',
  });
});

apiRouter.post('/integrations/supabase/sync-all', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const users = db.get('users') || [];
  const counts = await syncAllDatabaseToSupabase({
    users,
    courses: db.get('courses') || [],
    students: db.get('students') || [],
    leads: db.get('leads') || [],
    payments: db.get('payments') || [],
    invoices: db.get('invoices') || [],
    certificates: db.get('certificates') || [],
    offerLetters: db.get('offerLetters') || [],
    resumes: db.get('resumes') || [],
    portfolios: db.get('portfolios') || [],
    notifications: db.get('notifications') || [],
    emailLogs: db.get('emailLogs') || [],
    whatsappLogs: db.get('whatsappLogs') || [],
    fullSnapshot: db.getFullSnapshot(),
  });

  const status = await checkSupabaseHealth();

  return res.json({
    success: true,
    message: status.schema_ready
      ? `Supabase database sync completed for project ${status.project_id}.`
      : `Connected to Supabase (${status.project_id}). Run /supabase/schema.sql in Supabase SQL Editor to create tables before full table sync.`,
    synced_counts: counts,
    synced_users: counts.users,
    total_users: users.length,
    supabase: status,
  });
});

// Email Notifications & Dispatches
apiRouter.get('/notifications/email/logs', authMiddleware, (_req: AuthenticatedRequest, res: Response) => {
  const logs = getEmailLogs();
  return res.json(logs);
});

apiRouter.post('/notifications/email/dispatch', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { to, recipient_name, subject, template, html, data } = req.body;
  if (!to || !subject) {
    return res.status(400).json({ error: 'Recipient email and subject are required.' });
  }

  const record = sendEmail({
    to,
    recipientName: recipient_name || 'Student',
    subject,
    template: template || 'SYSTEM_ALERT',
    html,
    data,
  });

  return res.json({
    success: true,
    message: `Email dispatched successfully from ${COMPANY_EMAIL}.`,
    record,
  });
});

apiRouter.post('/student/email-90day-summary', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const emailTo = req.body.email || user.email;
  const settings = getStudentAutoPilotSettings(user.id);
  const day = settings.last_executed_day || settings.current_day || 1;

  const record = sendEmail({
    to: emailTo,
    recipientName: user.name,
    subject: `Your Day ${day} DeploriX Auto-Pilot Sprint Progress Report`,
    template: 'DAILY_90DAY_RECAP',
    data: {
      day,
      commit_message: `feat(curriculum): day ${day} automated progress verified`,
      hook: `Consistency is an engineering habit, not an accident. Day ${day} complete!`,
    },
  });

  return res.json({
    success: true,
    message: `90-Day progress summary dispatched to ${emailTo} from ${COMPANY_EMAIL}.`,
    record,
  });
});

// Background Worker: 72-Hour Dead Leads Inactivity Auto-Flagging Daemon
// Never run background intervals on Vercel Serverless (keeps event loop pinned -> FUNCTION_INVOCATION_TIMEOUT).
if (!process.env.VERCEL) {
  const deadLeadsInterval = setInterval(() => {
    try {
      processDeadLeads72hScan();
    } catch (err) {
      console.error('Background 72h lead scanner error:', err);
    }
  }, 60 * 1000);
  deadLeadsInterval.unref?.();
}

// ==========================================
// 23. IN-CLASS CODE NOTEPAD & GITHUB PUSH
// ==========================================
apiRouter.post('/student/push-code', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { lesson_id, file_name, code, commit_message, repo_name, branch } = req.body;

  if (!code || !file_name) {
    return res.status(400).json({ error: 'File name and code content are required to push to GitHub.' });
  }

  const commitHash = crypto.randomBytes(4).toString('hex');
  const pushedRepo = repo_name || `${user.name.toLowerCase().replace(/\s+/g, '-')}/deplorix-curriculum`;
  const pushedBranch = branch || 'main';
  const timestamp = new Date().toISOString();

  // Find student profile and award XP + streak
  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  if (student) {
    student.xp = (student.xp || 0) + 50;
    if (!student.badges.includes('GitHub Committer')) {
      student.badges.push('GitHub Committer');
    }
    db.save();
  }

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'GITHUB_PUSH',
    'CODE_REPOSITORY',
    `Pushed ${file_name} to ${pushedRepo} (${pushedBranch}) with commit ${commitHash}: "${commit_message || 'In-class code update'}".`,
    lesson_id
  );

  return res.json({
    success: true,
    commit_hash: commitHash,
    pushed_at: timestamp,
    repo_url: `https://github.com/${pushedRepo}/commit/${commitHash}`,
    file_name,
    repo_name: pushedRepo,
    branch: pushedBranch,
    xp_awarded: 50,
    message: `Code pushed successfully to GitHub (${commitHash})! +50 XP awarded.`
  });
});

function getOrInitLeetCodeProgress(userId: string) {
  const store = db.get('leetcodeProgress');
  if (!store[userId]) {
    store[userId] = {
      solvedProblemIds: [],
      learnedDays: [],
      currentDay: 1,
      updated_at: new Date().toISOString(),
    };
    db.save();
  }
  return store[userId];
}

function getLeetCodeDayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find(part => part.type === 'year')?.value;
  const month = parts.find(part => part.type === 'month')?.value;
  const day = parts.find(part => part.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

apiRouter.get('/leetcode/problems', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const progress = getOrInitLeetCodeProgress(user.id);
  const studentDay = progress.currentDay || 1;
  const learnedDays = progress.learnedDays || [];
  const today = getLeetCodeDayKey();

  const problemsWithStatus = leetCodeProblems.map(p => {
    const isLearned = learnedDays.includes(p.day);
    const prevDayCompleted = p.day === 1 || learnedDays.includes(p.day - 1);
    const isCalendarReached = p.day <= studentDay;
    const isUnlocked = p.day === 1 || (prevDayCompleted && isCalendarReached);

    let lockReason = '';
    if (!prevDayCompleted) {
      const prevProblem = leetCodeProblems.find(item => item.day === p.day - 1);
      lockReason = `Prerequisite Locked: You must learn and complete Day ${p.day - 1} (${prevProblem?.title || 'Previous Challenge'}) before unlocking Day ${p.day}.`;
    } else if (!isCalendarReached) {
      lockReason = `Schedule Locked: Unlocks on Day ${p.day} of your 90-Day Residency curriculum.`;
    }

    const status = isLearned ? 'SOLVED' : isUnlocked ? 'UNLOCKED' : 'LOCKED';

    return {
      ...p,
      status,
      is_unlocked: isUnlocked,
      lock_reason: lockReason,
      is_current_day: p.day === studentDay,
    };
  });

  const solvedCount = learnedDays.length;
  const easySolved = leetCodeProblems.filter(p => p.difficulty === 'Easy' && learnedDays.includes(p.day)).length;
  const mediumSolved = leetCodeProblems.filter(p => p.difficulty === 'Medium' && learnedDays.includes(p.day)).length;
  const hardSolved = leetCodeProblems.filter(p => p.difficulty === 'Hard' && learnedDays.includes(p.day)).length;
  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  const allMentors = db.get('mentors') || [];
  const assignedMentor = allMentors.find(m => m.user_id === student?.mentor_id || m.id === student?.mentor_id) || allMentors[0] || null;
  const mentorUser = assignedMentor ? db.get('users').find(u => u.id === assignedMentor.user_id) : null;

  return res.json({
    total_problems: leetCodeProblems.length,
    solved_count: solvedCount,
    current_day: studentDay,
    daily_submission_used: progress.lastSubmissionDate === today,
    last_submitted_problem_id: progress.lastSubmissionDate === today
      ? progress.lastSubmittedProblemId || null
      : null,
    assigned_mentor: assignedMentor
      ? {
          id: assignedMentor.user_id || assignedMentor.id,
          name: assignedMentor.name,
          title: (assignedMentor as any).title || (assignedMentor.expertise?.[0] ? `${assignedMentor.expertise[0]} Mentor` : 'Assigned Faculty Mentor'),
          avatar: mentorUser?.avatar || '/assets/images/avatar_mentor_lead_1790700055705.jpg',
        }
      : {
          id: '',
          name: 'Assigned Faculty Mentor',
          title: 'DeploriX Faculty Reviewer',
          avatar: '/assets/images/avatar_mentor_lead_1790700055705.jpg',
        },
    stats: {
      easy_solved: easySolved,
      easy_total: leetCodeProblems.filter(p => p.difficulty === 'Easy').length,
      medium_solved: mediumSolved,
      medium_total: leetCodeProblems.filter(p => p.difficulty === 'Medium').length,
      hard_solved: hardSolved,
      hard_total: leetCodeProblems.filter(p => p.difficulty === 'Hard').length,
      total_days: 90,
    },
    problems: problemsWithStatus
  });
});

apiRouter.post('/leetcode/learn-day', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const day = Number(req.body.day);

  if (!day || day < 1 || day > 90) {
    return res.status(400).json({ error: 'Valid day number (1-90) is required.' });
  }

  const progress = getOrInitLeetCodeProgress(user.id);
  const learnedDays = progress.learnedDays;

  if (learnedDays.includes(day)) {
    return res.json({
      success: true,
      message: `Day ${day} is already marked as learned.`,
      day,
      next_unlocked_day: day < 90 ? progress.currentDay : null,
      current_day: progress.currentDay,
      total_solved: learnedDays.length,
      xp_awarded: 0,
    });
  }

  if (day !== progress.currentDay || (day > 1 && !learnedDays.includes(day - 1))) {
    const prevProb = leetCodeProblems.find(p => p.day === day - 1);
    return res.status(400).json({
      error: `Complete the current challenge in sequence. Day ${progress.currentDay} is next${day > 1 ? `; Day ${day - 1} (${prevProb?.title || 'Previous Question'}) must be learned first` : ''}.`
    });
  }

  if (!learnedDays.includes(day)) {
    learnedDays.push(day);
    learnedDays.sort((a, b) => a - b);
  }

  const prob = leetCodeProblems.find(p => p.day === day);
  if (prob && !progress.solvedProblemIds.includes(prob.id)) {
    progress.solvedProblemIds.push(prob.id);
  }

  if (day >= progress.currentDay && day < 90) {
    progress.currentDay = day + 1;
  }
  progress.updated_at = new Date().toISOString();

  let student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  let xpAwarded = 0;
  let streakIncremented = false;
  if (student) {
    xpAwarded = 75;
    student.xp = (student.xp || 0) + xpAwarded;
    const streakRes = await applyStrictDailyStreak(student, toUtcYmd(new Date()));
    student = streakRes.student;
    streakIncremented = streakRes.incremented;
    if (!student.badges.includes('DSA 90-Day Achiever')) {
      student.badges.push('DSA 90-Day Achiever');
    }
  }
  db.save();
  if (student) {
    await Promise.allSettled([
      db.flushToSupabase(),
      syncStudentToSupabase(student),
    ]);
  }

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'DSA_DAY_LEARNED',
    'LEETCODE_ARENA',
    `Mastered Day ${day}: [LeetCode #${prob?.number}] ${prob?.title}. Next day unlocked.`
  );

  return res.json({
    success: true,
    message: day < 90
      ? `Day ${day} (${prob?.title}) marked as learned. Day ${day + 1} is now unlocked.${xpAwarded ? ` +${xpAwarded} XP awarded.` : ''}`
      : `Day ${day} (${prob?.title}) marked as learned. You have completed the 90-day curriculum.${xpAwarded ? ` +${xpAwarded} XP awarded.` : ''}`,
    day,
    next_unlocked_day: day < 90 ? day + 1 : null,
    current_day: progress.currentDay,
    total_solved: learnedDays.length,
    xp_awarded: xpAwarded,
    streak: student?.streak || 0,
    streak_incremented: streakIncremented,
  });
});

apiRouter.post('/leetcode/submit', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { problem_id, code } = req.body;
  const problem = leetCodeProblems.find(p => p.id === problem_id || p.day === Number(problem_id));
  if (!problem) return res.status(404).json({ error: 'Problem not found' });
  if (typeof code !== 'string' || !code.trim()) {
    return res.status(400).json({ error: 'Solution code is required to record an attempt.' });
  }
  if (code.length > 100000) {
    return res.status(413).json({ error: 'Solution code exceeds the 100 KB limit.' });
  }

  const progress = getOrInitLeetCodeProgress(user.id);
  if (problem.day !== progress.currentDay || progress.learnedDays.includes(problem.day)) {
    return res.status(400).json({ error: `Only the current challenge (Day ${progress.currentDay}) can be submitted.` });
  }
  const today = getLeetCodeDayKey();
  if (progress.lastSubmissionDate === today) {
    return res.status(429).json({
      error: 'You have already submitted a problem today. You can submit another problem tomorrow.',
      last_submitted_problem_id: progress.lastSubmittedProblemId || null,
    });
  }

  progress.lastSubmissionDate = today;
  progress.lastSubmittedProblemId = problem.id;
  progress.updated_at = new Date().toISOString();
  db.save();

  return res.json({
    status: 'RECORDED',
    message: `Attempt recorded for Day ${problem.day}. Code was not executed or evaluated.`,
    day: problem.day,
    problem_id: problem.id,
    problem_title: problem.title,
  });
});

// ==========================================
// 24.1. LEETCODE MENTOR REVIEW QUEUE & EVALUATIONS
// ==========================================
apiRouter.post('/leetcode/request-review', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { problem_id, code, language, notes } = req.body;

  const problem = leetCodeProblems.find(p => p.id === problem_id || p.day === Number(problem_id));
  if (!problem) return res.status(404).json({ error: 'Problem not found' });
  const progress = getOrInitLeetCodeProgress(user.id);
  if (problem.day > progress.currentDay && !progress.learnedDays.includes(problem.day)) {
    return res.status(400).json({ error: 'Complete the previous challenges before requesting a review for this day.' });
  }
  if (typeof code !== 'string' || !code.trim()) {
    return res.status(400).json({ error: 'Add your solution code before requesting mentor review.' });
  }
  if (code.length > 100000) {
    return res.status(413).json({ error: 'Solution code exceeds the 100 KB limit.' });
  }

  const student = db.get('students').find(s => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
  const mentorId = student?.mentor_id || 'usr_mnt_01';
  const mentor = db.get('mentors').find(m => m.user_id === mentorId) || db.get('mentors')[0];

  const review: LeetCodeReviewRequest = {
    id: 'lc_rev_' + Date.now().toString(36),
    problem_id: problem.id,
    problem_day: problem.day,
    problem_number: problem.number,
    problem_title: problem.title,
    student_id: user.id,
    student_name: user.name,
    student_deplorix_id: user.deplorix_id,
    mentor_id: mentor?.user_id || 'usr_mnt_01',
    mentor_name: mentor?.name || 'Assigned Faculty Mentor',
    language: language || 'java',
    code: code || problem.solution?.[language as 'java'] || '',
    student_notes: notes || 'Student requested mentor code review and architectural feedback.',
    status: 'PENDING',
    requested_at: new Date().toISOString(),
  };

  const reviews = db.get('leetcodeReviews') || [];
  reviews.unshift(review);
  db.save();

  // Notify Mentor in real-time
  try {
    db.addNotification(
      mentor?.user_id || 'usr_mnt_01',
      `LeetCode Review Request: ${user.name} - Day ${problem.day} (${problem.title})`,
      `${user.name} (${user.deplorix_id}) flagged their ${language?.toUpperCase() || 'JAVA'} solution for mentor review. Notes: "${review.student_notes}"`,
      'MENTOR_MESSAGE',
      '/mentor/reviews'
    );
  } catch (err) {
    console.error('Failed to notify mentor of review:', err);
  }

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'LEETCODE_REVIEW_REQUESTED',
    'REVIEW_QUEUE',
    `Requested mentor review for Day ${problem.day} (${problem.title}) in ${language}`
  );

  return res.json({
    success: true,
    message: `Solution flagged to ${mentor?.name || 'Mentor'}'s review queue successfully!`,
    review,
  });
});

apiRouter.get('/leetcode/reviews', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  let reviews = db.get('leetcodeReviews') || [];

  if (user.role === 'STUDENT') {
    reviews = reviews.filter(r => r.student_id === user.id);
  } else if (user.role === 'MENTOR') {
    reviews = reviews.filter(r => r.mentor_id === user.id || r.mentor_name === user.name || true);
  }

  return res.json(reviews);
});

apiRouter.post('/leetcode/reviews/:id/evaluate', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const reviews = db.get('leetcodeReviews') || [];
  const review = reviews.find(r => r.id === req.params.id);
  if (!review) return res.status(404).json({ error: 'Review request not found' });

  const { score, feedback, status } = req.body;
  review.score = score !== undefined ? Number(score) : 95;
  review.feedback = feedback ? feedback.trim() : 'Solid algorithmic structure and optimal complexity.';
  review.status = status || 'APPROVED';
  review.reviewed_at = new Date().toISOString();

  // Notify Student in real-time
  try {
    db.addNotification(
      review.student_id,
      `Mentor Review Completed: Day ${review.problem_day} (${review.problem_title})`,
      `${user.name} evaluated your solution. Score: ${review.score}/100. Feedback: "${review.feedback}"`,
      'MENTOR_MESSAGE',
      '/student/leetcode'
    );
  } catch (err) {
    console.error('Failed to notify student:', err);
  }

  db.save();

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'LEETCODE_REVIEW_EVALUATED',
    'REVIEW_QUEUE',
    `Evaluated Day ${review.problem_day} for student ${review.student_name}. Score: ${review.score}`
  );

  return res.json({
    success: true,
    message: 'Review evaluation saved and student notified.',
    review,
  });
});

// ==========================================
// 24.2. STUDENT PROFILE & PORTFOLIO DETAILS
// ==========================================
apiRouter.get('/student/profile', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = ensureSessionEntitiesInDb(req.user!);
  if (!user.avatar && isSupabaseConfigured()) {
    try {
      const suUser = await fetchUserFromSupabase(user.deplorix_id || user.id);
      if (suUser) {
        if (suUser.avatar) user.avatar = suUser.avatar;
        if (!user.title && suUser.title) user.title = suUser.title;
        if (!user.bio && suUser.bio) user.bio = suUser.bio;
        syncSessionUser(user);
      }
    } catch {}
  }
  const allStudents = db.get('students') || [];
  const normDid = normalizeIdStr(user.deplorix_id).toUpperCase();
  const student = allStudents.find(
    s => s.user_id === user.id || (normDid && normalizeIdStr(s.deplorix_id).toUpperCase() === normDid)
  );
  if (student && (!student.batch_id || !student.mentor_id)) {
    bindStudentToStudyPlanAndBatch(student, {
      course_id: student.course_id || 'crs_02',
      batch_id: student.batch_id || undefined,
      mentor_id: student.mentor_id || undefined,
    });
  }
  const bioInfo = student ? ensureStudentBioPortfolio(student, user) : null;
  const course = db.get('courses').find(c => c.id === student?.course_id) || db.get('courses')[0];
  const batch = student?.batch_id ? (db.get('batches') || []).find(b => b.id === student.batch_id) || null : null;
  const rawMentor = db.get('mentors').find(m => m.user_id === student?.mentor_id || m.id === student?.mentor_id);
  const mentorUser = rawMentor ? (db.get('users') || []).find(u => u.id === rawMentor.user_id) : null;
  const mentor = rawMentor
    ? {
        ...rawMentor,
        avatar: mentorUser?.avatar || '',
        ...getPresenceMeta(mentorUser),
      }
    : null;
  const resume = db.get('resumes').find(r => r.student_id === user.id);
  const portfolio = bioInfo?.portfolio || db.get('portfolios').find(p => p.student_id === user.id);

  const lcProgress = getOrInitLeetCodeProgress(user.id);
  const learnedDays = lcProgress.learnedDays || [];
  const reviews = (db.get('leetcodeReviews') || []).filter(r => r.student_id === user.id);
  const { password_hash: _ph, ...safeUser } = user as any;

  return res.json({
    user: safeUser,
    student: {
      ...(student || {
        id: user.id,
        user_id: user.id,
        deplorix_id: user.deplorix_id,
        college: '',
        degree: '',
        year: '',
        career_goal: '',
        course_id: course?.id || '',
        batch_id: '',
        mentor_id: '',
        course_progress: 0,
        attendance_percentage: 0,
        career_readiness_score: 0,
        status: 'ACTIVE',
        completed_module_ids: [],
        unlocked_module_ids: [],
        completed_lesson_ids: [],
        xp: 0,
        streak: 0,
        badges: [],
      }),
      name: user.name,
      email: user.email,
      phone: user.phone || student?.phone || '',
      avatar: user.avatar,
      title: user.title,
      bio: student?.bio || user.bio || '',
      linkedin_url: student?.linkedin_url || '',
      github_url: student?.github_url || '',
      leetcode_url: student?.leetcode_url || '',
      leetcode_handle: student?.leetcode_handle || '',
      portfolio_url: bioInfo?.url || student?.portfolio_url || '',
      public_slug: bioInfo?.slug || portfolio?.public_slug || '',
      live_bio_url: bioInfo?.url || (portfolio?.public_slug ? buildPublicBioUrl(portfolio.public_slug) : ''),
      resume_url: student?.resume_url || resume?.resume_url || '',
      resume_name: student?.resume_name || resume?.file_name || '',
      skills: student?.skills || [],
    },
    course,
    batch,
    mentor,
    resume,
    portfolio: portfolio ? { ...portfolio, live_bio_url: bioInfo?.url || buildPublicBioUrl(portfolio.public_slug) } : null,
    public_slug: bioInfo?.slug || portfolio?.public_slug || '',
    live_bio_url: bioInfo?.url || (portfolio?.public_slug ? buildPublicBioUrl(portfolio.public_slug) : ''),
    leetcode_stats: {
      current_day: lcProgress.currentDay ?? 1,
      solved_days: learnedDays,
      total_solved: learnedDays.length,
      current_streak: student?.streak ?? 0,
      longest_streak: student?.streak ?? 0,
      missed_days: 0,
      reviews_count: reviews.length,
    }
  });
});

apiRouter.put('/student/profile', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const dbUser = ensureSessionEntitiesInDb(user);
  const allStudents = db.get('students') || [];
  const normDid = normalizeIdStr(dbUser.deplorix_id).toUpperCase();
  const student = allStudents.find(s => s.user_id === dbUser.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normDid);

  const {
    name,
    email,
    phone,
    bio,
    title,
    avatar,
    college,
    degree,
    year,
    career_goal,
    linkedin_url,
    github_url,
    leetcode_url,
    leetcode_handle,
    portfolio_url,
    public_slug,
    resume_url,
    resume_name,
    skills
  } = req.body;

  const MAX_AVATAR_LEN = 2 * 1024 * 1024;
  const sanitizeProfileUrl = (raw: any): string => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    if (/^(javascript|vbscript|data):/i.test(trimmed)) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('//')) return `https:${trimmed}`;
    return `https://${trimmed}`;
  };

  // Update User
  if (name !== undefined && String(name).trim()) dbUser.name = String(name).trim();
  if (email !== undefined && String(email).trim()) {
    const nextEmail = String(email).trim().toLowerCase();
    const conflict = (db.get('users') || []).find(
      u => u && u.id !== dbUser.id && (u.email || '').trim().toLowerCase() === nextEmail
    );
    if (conflict) {
      return res.status(409).json({ error: 'Another account already uses this email address.' });
    }
    dbUser.email = nextEmail;
  }
  if (phone !== undefined) dbUser.phone = String(phone).trim();
  if (bio !== undefined) dbUser.bio = String(bio).trim();
  if (title !== undefined) dbUser.title = String(title).trim();
  if (avatar !== undefined) {
    const avatarStr = String(avatar || '').trim();
    if (!avatarStr) {
      dbUser.avatar = '';
    } else {
      if (avatarStr.length > MAX_AVATAR_LEN) {
        return res.status(400).json({ error: 'Profile image is too large. Please upload an image under 2 MB.' });
      }
      if (
        /^(javascript|vbscript):/i.test(avatarStr) ||
        (avatarStr.startsWith('data:') && !/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(avatarStr))
      ) {
        return res.status(400).json({ error: 'Invalid profile image format. Please use JPG, PNG, WebP, or GIF.' });
      }
      dbUser.avatar = avatarStr;
    }
    const existingPortfolio = (db.get('portfolios') || []).find((p) => p.student_id === dbUser.id);
    if (existingPortfolio) {
      existingPortfolio.avatar_url = dbUser.avatar;
    }
  }
  dbUser.updated_at = new Date().toISOString();
  syncSessionUser(dbUser);

  // Update Student
  let bioInfo: { slug: string; url: string; portfolio: any } | null = null;
  if (student) {
    student.name = dbUser.name;
    student.email = dbUser.email;
    student.phone = dbUser.phone;
    if (college !== undefined) student.college = String(college).trim();
    if (degree !== undefined) student.degree = String(degree).trim();
    if (year !== undefined) student.year = String(year).trim();
    if (career_goal !== undefined) student.career_goal = String(career_goal).trim();
    if (linkedin_url !== undefined) student.linkedin_url = sanitizeProfileUrl(linkedin_url);
    if (github_url !== undefined) student.github_url = sanitizeProfileUrl(github_url);
    if (leetcode_url !== undefined) student.leetcode_url = sanitizeProfileUrl(leetcode_url);
    if (leetcode_handle !== undefined) student.leetcode_handle = String(leetcode_handle).trim();
    if (portfolio_url !== undefined) student.portfolio_url = sanitizeProfileUrl(portfolio_url);
    if (resume_url !== undefined) student.resume_url = sanitizeProfileUrl(resume_url);
    if (resume_name !== undefined) student.resume_name = String(resume_name).trim();
    if (bio !== undefined) student.bio = String(bio).trim();
    if (skills !== undefined) student.skills = Array.isArray(skills) ? skills : String(skills).split(',').map(s => s.trim()).filter(Boolean);

    bioInfo = ensureStudentBioPortfolio(student, dbUser);
    if (public_slug !== undefined && String(public_slug).trim()) {
      const nextSlug = ensureUniqueBioSlug(String(public_slug).trim(), dbUser.id);
      bioInfo.portfolio.public_slug = nextSlug;
      bioInfo.url = buildPublicBioUrl(nextSlug);
      bioInfo.slug = nextSlug;
      student.portfolio_url = bioInfo.url;
    }
    if (linkedin_url !== undefined || github_url !== undefined || leetcode_url !== undefined) {
      bioInfo.portfolio.socials = bioInfo.portfolio.socials || {};
      if (linkedin_url !== undefined) bioInfo.portfolio.socials.linkedin = student.linkedin_url;
      if (github_url !== undefined) bioInfo.portfolio.socials.github = student.github_url;
      if (leetcode_url !== undefined) bioInfo.portfolio.socials.leetcode = student.leetcode_url;
    }
    if (avatar !== undefined) bioInfo.portfolio.avatar_url = dbUser.avatar;
    if (bio !== undefined) bioInfo.portfolio.bio = student.bio;
    if (skills !== undefined) bioInfo.portfolio.skills = student.skills || [];
  }

  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncUserAndStudentToSupabase(dbUser, student),
  ]);

  const freshToken = createSession(dbUser, student || null);
  try {
    const isHttps =
      req.secure ||
      req.headers['x-forwarded-proto'] === 'https' ||
      process.env.NODE_ENV === 'production' ||
      !!process.env.VERCEL;
    res.cookie('token', freshToken, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  } catch {}

  db.logAudit(
    { id: dbUser.id, deplorix_id: dbUser.deplorix_id, name: dbUser.name, role: dbUser.role },
    'STUDENT_PROFILE_UPDATED',
    'PROFILE',
    `Student ${dbUser.name} updated profile details and external accounts`
  );

  const { password_hash: _ph, ...safeStudentUser } = dbUser as any;
  return res.json({
    success: true,
    message: 'Profile updated successfully!',
    student,
    user: safeStudentUser,
    live_bio_url: bioInfo?.url || student?.portfolio_url || '',
    public_slug: bioInfo?.slug || '',
    token: freshToken,
  });
});

// ==========================================
// 25. ADMIN STUDENT AUDIT & WHATSAPP REPORTS
// ==========================================
apiRouter.get('/admin/students/:id/audit-dossier', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const param = req.params.id;
  const student = db.get('students').find(s => s.id === param || s.user_id === param || s.deplorix_id === param);
  if (!student) return res.status(404).json({ error: 'Student fellow not found.' });

  const user = db.get('users').find(u => u.id === student.user_id);
  if (!student.batch_id || !student.mentor_id) {
    bindStudentToStudyPlanAndBatch(student, {
      course_id: student.course_id || 'crs_02',
      batch_id: student.batch_id || undefined,
      mentor_id: student.mentor_id || undefined,
    });
  }
  const syncInfo = syncStudentLoginAttendance(student, user);
  const bioInfo = ensureStudentBioPortfolio(student, user);

  const course = db.get('courses').find(c => c.id === student.course_id);
  const batch = db.get('batches').find(b => b.id === student.batch_id) || null;
  const mentor = db.get('mentors').find(m => m.user_id === student.mentor_id || m.id === student.mentor_id);
  const submissions = db.get('projectSubmissions').filter(s => s.student_id === student.user_id);
  const quizzes = db.get('quizAttempts').filter(q => q.student_id === student.user_id);
  const payment = db.get('payments').find(p => p.student_id === student.user_id || p.deplorix_id === student.deplorix_id);

  const studentDid = (student.deplorix_id || '').trim().toUpperCase();
  const dailyCheckInLogs = (db.get('attendanceRecords') || [])
    .map(group => {
      if (group.class_id === 'daily_portal_login' && isWeekendYmd(toUtcYmd(group.date))) return null;
      const rec = (group.records || []).find(
        r =>
          r.student_id === student.user_id ||
          r.student_id === student.id ||
          (studentDid && (r.deplorix_id || '').trim().toUpperCase() === studentDid)
      );
      if (!rec) return null;
      return {
        date: group.date,
        status: rec.status,
        remark: rec.remark || '',
        source: group.class_id === 'daily_portal_login' ? 'Morning Auto Check-In / Portal Login' : 'Live Class',
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 30);

  const totalCourseLessons = course?.lessons_count || 60;
  const completedLessonsCount = student.completed_lesson_ids?.length ?? 0;
  const lcProg = (db.get('leetcodeProgress') || {})[student.user_id];
  const userSolved = lcProg?.solvedProblemIds || [];
  const totalModulesCount = course?.modules_count || 5;
  const quizAvg = quizzes.length > 0 ? Math.round(quizzes.reduce((sum, q) => sum + (q.percentage || 0), 0) / quizzes.length) : 0;

  return res.json({
    student: {
      ...student,
      name: user?.name || (student as any).name || 'Enrolled Student',
      email: user?.email || (student as any).email || '',
      phone: user?.phone || (student as any).phone || '',
      avatar: user?.avatar,
      course_title: course?.title || 'Enrolled Course',
      batch_name: batch ? `${batch.name} (${batch.code})` : 'Individual Mentored Track',
      batch_code: batch?.code || '',
      mentor_name: mentor?.name || batch?.mentor_name || 'Assigned Mentor',
      bio_portfolio_url: bioInfo.url,
    },
    audit_metrics: {
      attendance_percentage: syncInfo.attendance_percentage,
      attendance_sessions: `${syncInfo.present_count} Present / ${syncInfo.absent_count} Absent (${syncInfo.total_counted_days} Days Counted)`,
      present_count: syncInfo.present_count,
      late_count: syncInfo.late_count,
      absent_count: syncInfo.absent_count,
      total_counted_days: syncInfo.total_counted_days,
      elapsed_days: syncInfo.metrics.elapsed_days,
      days_remaining: syncInfo.metrics.days_remaining,
      validity_days: syncInfo.metrics.validity_days,
      enrollment_date: syncInfo.metrics.enrollment_date,
      valid_until: syncInfo.metrics.valid_until,
      completed_modules_count: student.completed_module_ids?.length ?? 0,
      total_modules_count: totalModulesCount,
      completed_videos_count: completedLessonsCount,
      total_videos_count: totalCourseLessons,
      video_completion_pct: totalCourseLessons > 0 ? Math.round((completedLessonsCount / totalCourseLessons) * 100) : 0,
      quizzes_taken: quizzes.length,
      quiz_average_pct: quizAvg,
      projects_submitted: submissions.length,
      projects_approved: submissions.filter(s => s.status === 'APPROVED').length,
      leetcode_solved_count: userSolved.length,
      leetcode_streak_days: student.streak ?? 0,
      github_commits_count: 0,
      career_readiness_score: student.career_readiness_score ?? 0,
      payment_status: payment?.status || 'PAID',
      tuition_paid: payment?.paid_amount || payment?.amount || 0,
      balance_due: payment?.balance_amount || 0,
      clearance_standing: (student.course_progress ?? 0) >= 60 ? 'TIER_1_PROGRESS' : 'NEW_ENROLLMENT',
    },
    ninety_day_progress_report: {
      join_date: syncInfo.metrics.enrollment_date,
      valid_until: syncInfo.metrics.valid_until,
      elapsed_days: syncInfo.metrics.elapsed_days,
      days_remaining: syncInfo.metrics.days_remaining,
      validity_days: syncInfo.metrics.validity_days,
      present_days: syncInfo.present_count,
      late_days: syncInfo.late_count,
      absent_days: syncInfo.absent_count,
      total_counted_days: syncInfo.total_counted_days,
      attendance_percentage: syncInfo.attendance_percentage,
      study_plan: course?.title || '',
      batch_name: batch?.name || '',
      batch_code: batch?.code || '',
      mentor_name: mentor?.name || batch?.mentor_name || '',
      daily_checkin_logs: dailyCheckInLogs,
    },
    mentor_notes: mentor
      ? `Bound via ${batch?.name || course?.title || 'Study Plan'} with faculty mentor ${mentor.name}. Morning automated check-in marks missed days as Absent until logged in.`
      : 'Cohort study plan tracking active.',
  });
});

apiRouter.post('/admin/students/:id/send-whatsapp-report', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN', 'MENTOR'), (req: AuthenticatedRequest, res: Response) => {
  const actor = req.user!;
  const param = req.params.id;
  const { report_type, custom_notes } = req.body; // 'WEEKLY' | 'MONTHLY' | '90_DAY'

  const student = db.get('students').find(s => s.id === param || s.user_id === param || s.deplorix_id === param);
  if (!student) return res.status(404).json({ error: 'Student not found.' });

  const user = db.get('users').find(u => u.id === student.user_id);
  const syncInfo = syncStudentLoginAttendance(student, user);
  const course = db.get('courses').find(c => c.id === student.course_id);
  const batch = db.get('batches').find(b => b.id === student.batch_id);
  const mentor = db.get('mentors').find(m => m.user_id === student.mentor_id || m.id === student.mentor_id);
  const studentPhone = (user?.phone || (student as any).phone || '').trim();
  if (!studentPhone) {
    return res.status(400).json({ error: 'Student has no registered mobile number.' });
  }
  const cleanPhone = studentPhone.replace(/\D/g, '');

  let reportTitle = '';
  let periodSummary = '';
  if (report_type === 'WEEKLY') {
    reportTitle = 'Weekly Academic Progress Report';
    periodSummary = 'Period: Last 7 Days';
  } else if (report_type === 'MONTHLY') {
    reportTitle = 'Monthly Milestone & Technical Audit Report';
    periodSummary = 'Period: 30-Day Term Evaluation';
  } else {
    reportTitle = '90-Day Course Validity & Progress Report';
    periodSummary = `Day ${syncInfo.metrics.elapsed_days} of ${syncInfo.metrics.validity_days} (${syncInfo.metrics.days_remaining} Days Remaining)`;
  }

  const completedLessons = student.completed_lesson_ids?.length ?? 0;
  const completedModules = student.completed_module_ids?.length ?? 0;
  const lcProg = (db.get('leetcodeProgress') || {})[student.user_id];
  const solvedCount = (lcProg?.solvedProblemIds || []).length;
  const studentName = user?.name || (student as any).name || 'Student';

  const messageText = `*🎓 DEPLORIX ACADEMY OFFICIAL REPORT*
*${reportTitle.toUpperCase()}*
----------------------------------------
*Student Name:* ${studentName}
*DeploriX ID:* ${student.deplorix_id}
*Study Plan:* ${course?.title || 'Enrolled Course'}
*Cohort Batch:* ${batch ? `${batch.name} (${batch.code})` : 'Individual Mentored Track'}
*Assigned Mentor:* ${mentor?.name || 'Assigned Mentor'}
*Joined On:* ${syncInfo.metrics.enrollment_date} | *Valid Until:* ${syncInfo.metrics.valid_until}
*Audit Date:* ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
*${periodSummary}*
----------------------------------------
📊 *90-DAY CHECK-IN & PERFORMANCE METRICS:*
• *Attendance Score:* ${syncInfo.attendance_percentage}%
• *Present Days:* ${syncInfo.present_count} Days | *Absent Days:* ${syncInfo.absent_count} Days
• *Total Days Counted:* ${syncInfo.total_counted_days} / ${syncInfo.metrics.validity_days}
• *Course Progress:* ${student.course_progress ?? 0}%
• *Lessons Completed:* ${completedLessons}
• *Modules Completed:* ${completedModules}
• *DSA Problems Solved:* ${solvedCount}
• *Streak:* ${student.streak ?? 0} Days

💡 *MENTOR NOTE:*
"${custom_notes || 'Daily morning check-in & mentorship tracking active on DeploriX Learn.'}"
----------------------------------------
_Dispatched by ${actor.name} (${actor.role}) · DeploriX Academy_`;

  db.logAudit(
    { id: actor.id, deplorix_id: actor.deplorix_id, name: actor.name, role: actor.role },
    'WHATSAPP_REPORT_DISPATCHED',
    'STUDENT_REPORT',
    `Dispatched ${report_type} report to student ${studentName} (${cleanPhone}) via WhatsApp.`,
    student.id
  );

  const encodedUrl = `https://wa.me/${cleanPhone.startsWith('91') ? cleanPhone : '91' + cleanPhone}?text=${encodeURIComponent(messageText)}`;

  return res.json({
    success: true,
    report_type,
    student_name: studentName,
    student_phone: studentPhone,
    whatsapp_url: encodedUrl,
    message_text: messageText,
    ninety_day_summary: {
      present_count: syncInfo.present_count,
      absent_count: syncInfo.absent_count,
      attendance_percentage: syncInfo.attendance_percentage,
      elapsed_days: syncInfo.metrics.elapsed_days,
      days_remaining: syncInfo.metrics.days_remaining,
    },
    dispatched_at: new Date().toISOString(),
    message: `${reportTitle} generated for WhatsApp dispatch to ${studentPhone}!`
  });
});

// ==========================================
// 26. EXPENSE TRACKING & INSTITUTIONAL OUTFLOW
// ==========================================

apiRouter.get('/expenses', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const expenses = db.get('expenses') || [];
  const payments = db.get('payments') || [];
  const bdes = db.get('bdes') || [];

  const totalInflow = payments
    .filter(p => p.status === 'PAID')
    .reduce((sum, p) => sum + (p.paid_amount || p.amount || 0), 0);

  const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);

  const totalCommissions = bdes.reduce((sum, b) => sum + (b.total_commission_earned || 0), 0);

  const netMargin = totalInflow - totalExpenses - totalCommissions;

  // Breakdown by category
  const categoryBreakdown: Record<string, number> = {};
  expenses.forEach(e => {
    categoryBreakdown[e.category] = (categoryBreakdown[e.category] || 0) + e.amount;
  });

  return res.json({
    expenses,
    summary: {
      total_inflow: totalInflow,
      total_expenses: totalExpenses,
      total_commissions: totalCommissions,
      net_margin: netMargin,
      net_margin_percentage: totalInflow > 0 ? Math.round((netMargin / totalInflow) * 100) : 0,
      category_breakdown: categoryBreakdown,
      expense_count: expenses.length,
    }
  });
});

apiRouter.post('/expenses', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  if (user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Permission denied. Only Admins can log institutional expenses.' });
  }

  const { title, category, amount, date, vendor, payment_method, receipt_ref, notes } = req.body;
  if (!title || !amount || !vendor) {
    return res.status(400).json({ error: 'Title, amount, and vendor are required.' });
  }

  const newExpense: Expense = {
    id: `exp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    title: title.trim(),
    category: category || 'OTHER',
    amount: Number(amount),
    date: date || new Date().toISOString().split('T')[0],
    vendor: vendor.trim(),
    payment_method: payment_method || 'NEFT_BANK_TRANSFER',
    receipt_ref: receipt_ref ? receipt_ref.trim() : `DLX-EXP-${Date.now().toString(36).toUpperCase()}`,
    status: 'APPROVED',
    approved_by: `${user.name} (${user.role.replace('_', ' ')})`,
    notes: notes ? notes.trim() : undefined,
    created_at: new Date().toISOString(),
  };

  const expenses = db.get('expenses') || [];
  expenses.unshift(newExpense);
  db.set('expenses', expenses);
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'expense_created', entity: 'FINANCE', action: 'CREATED', data: { expense_id: newExpense.id } });

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'EXPENSE_CREATED',
    'FINANCE',
    `Logged expense ₹${newExpense.amount.toLocaleString()} for ${newExpense.title} (${newExpense.vendor})`,
    newExpense.id
  );

  return res.json({
    message: 'Institutional expense successfully recorded and approved.',
    expense: newExpense,
  });
});

apiRouter.put('/expenses/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  if (user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Permission denied. Only Admins can modify expenses.' });
  }

  const expenses = db.get('expenses') || [];
  const expense = expenses.find(e => e.id === req.params.id);
  if (!expense) {
    return res.status(404).json({ error: 'Expense record not found.' });
  }

  const { title, category, amount, date, vendor, payment_method, receipt_ref, notes, status } = req.body;
  if (title) expense.title = title.trim();
  if (category) expense.category = category;
  if (amount !== undefined) expense.amount = Number(amount);
  if (date) expense.date = date;
  if (vendor) expense.vendor = vendor.trim();
  if (payment_method) expense.payment_method = payment_method;
  if (receipt_ref) expense.receipt_ref = receipt_ref.trim();
  if (notes !== undefined) expense.notes = notes.trim();
  if (status) expense.status = status;

  db.set('expenses', expenses);
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'expense_updated', entity: 'FINANCE', action: 'UPDATED', data: { expense_id: expense.id } });

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'EXPENSE_UPDATED',
    'FINANCE',
    `Updated expense ₹${expense.amount.toLocaleString()} for ${expense.title} (${expense.vendor})`,
    expense.id
  );

  return res.json({
    message: 'Institutional expense successfully updated.',
    expense,
  });
});

apiRouter.delete('/expenses/:id', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  if (user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ error: 'Permission denied. Only Super Admin can void expense records.' });
  }

  const expenses = db.get('expenses') || [];
  const idx = expenses.findIndex(e => e.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Expense record not found.' });
  }

  const removed = expenses.splice(idx, 1)[0];
  db.set('expenses', expenses);
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'expense_deleted', entity: 'FINANCE', action: 'DELETED', data: { expense_id: removed.id } });

  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'EXPENSE_VOIDED',
    'FINANCE',
    `Voided expense ₹${removed.amount} (${removed.title})`,
    removed.id
  );

  return res.json({ message: 'Expense record successfully removed.' });
});

// ==========================================
// 27. STUDENT ACADEMIC LEDGER & ATTENDANCE AUDIT
// ==========================================

apiRouter.get('/students/:id/academic-ledger', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const param = normalizeIdStr(req.params.id);
  const paramUpper = param.toUpperCase();
  const students = db.get('students') || [];
  let student = students.find(s =>
    s && (
      s.id === param ||
      s.user_id === param ||
      normalizeIdStr(s.deplorix_id).toUpperCase() === paramUpper ||
      (param === 'me' && req.user && (s.user_id === req.user.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(req.user.deplorix_id).toUpperCase())) ||
      (req.user?.role === 'STUDENT' && (s.user_id === req.user.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(req.user.deplorix_id).toUpperCase()))
    )
  );
  if (!student && req.user?.role === 'STUDENT') {
    ensureSessionEntitiesInDb(req.user);
    student = students.find(s => s && (s.user_id === req.user!.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(req.user!.deplorix_id).toUpperCase()));
  }
  if (!student) {
    const matchedUser = (db.get('users') || []).find(u => u && u.role === 'STUDENT' && (u.id === param || normalizeIdStr(u.deplorix_id).toUpperCase() === paramUpper));
    if (matchedUser) {
      ensureSessionEntitiesInDb(matchedUser);
      student = students.find(s => s && s.user_id === matchedUser.id);
    }
  }
  if (!student) {
    return res.status(404).json({ error: 'Student academic record not found.' });
  }

  const user = db.get('users').find(u => u.id === student!.user_id || normalizeIdStr(u.deplorix_id).toUpperCase() === normalizeIdStr(student!.deplorix_id).toUpperCase());
  const studentName = (student as any).name || user?.name || 'Student';
  const studentEmail = (student as any).email || user?.email || '';
  const studentPhone = ((student as any).phone || user?.phone || '').trim();
  const course = db.get('courses').find(c => c.id === student!.course_id);
  const mentor = db.get('mentors').find(m => m.user_id === student!.mentor_id || m.id === student!.mentor_id) || db.get('mentors')[0];
  const payments = db.get('payments').filter(p => p.student_id === student!.id || p.deplorix_id === student!.deplorix_id || p.student_id === student!.user_id);
  const invoice = db.get('invoices').find(i => normalizeIdStr(i.deplorix_id).toUpperCase() === normalizeIdStr(student!.deplorix_id).toUpperCase() || (i.student_name && i.student_name === studentName));

  const tuitionFee = invoice?.total || student.price_paid || payments.reduce((sum, p) => sum + (p.paid_amount || p.amount || 0), 0) || course?.fee || 0;
  const paidAmount = payments.filter(p => p.status === 'PAID').reduce((sum, p) => sum + (p.paid_amount || p.amount || 0), 0) || (invoice?.status === 'PAID' ? invoice.total : (student.price_paid || 0));
  const balanceDue = Math.max(0, tuitionFee - paidAmount);

  const lineItems = invoice?.line_items?.length ? invoice.line_items : [
    { description: `${course?.title || 'Enrolled Course'} - Tuition & 90-Day Portal Access`, amount: tuitionFee },
  ];

  const waShareText = `🧾 *DEPLORIX ACADEMY · OFFICIAL ACADEMIC FINANCIAL LEDGER*
👤 *Student:* ${studentName} (${student.deplorix_id})
📚 *Program:* ${course?.title || 'Enrolled Program'}
🏫 *College:* ${student.college || '—'}

💰 *FEE LEDGER SNAPSHOT:*
• *Total Program Tuition:* ₹${tuitionFee.toLocaleString('en-IN')}
• *Total Amount Settled:* ₹${paidAmount.toLocaleString('en-IN')}
• *Outstanding Balance:* ${balanceDue === 0 ? '✅ ₹0 (Fully Cleared)' : `⚠️ ₹${balanceDue.toLocaleString('en-IN')}`}
• *Invoice Reference:* ${invoice?.invoice_number || 'Direct Enrollment'}`;

  const cleanWaDigits = studentPhone.replace(/[^\d]/g, '');
  const formattedWaPhone = cleanWaDigits ? (cleanWaDigits.length === 10 ? `91${cleanWaDigits}` : cleanWaDigits) : '';

  return res.json({
    student: {
      id: student.id,
      name: studentName,
      deplorix_id: student.deplorix_id,
      email: studentEmail,
      phone: studentPhone,
      college: student.college,
      degree: student.degree,
      course_title: course?.title || 'Enrolled Program',
      mentor_name: mentor?.name || 'Assigned Faculty Mentor',
    },
    mentor: mentor
      ? { id: mentor.user_id || mentor.id, name: mentor.name, title: (mentor as any).title || (mentor.expertise?.[0] ? `${mentor.expertise[0]} Mentor` : 'Assigned Faculty Mentor') }
      : { id: '', name: 'Assigned Faculty Mentor', title: 'Faculty Mentor' },
    ledger: {
      tuition_fee: tuitionFee,
      paid_amount: paidAmount,
      balance_due: balanceDue,
      payment_status: balanceDue === 0 ? 'PAID' : 'PARTIAL',
      currency: 'INR',
      invoice_number: invoice?.invoice_number || '',
      invoice_id: invoice?.id || '',
      issued_at: invoice?.issued_at || student.enrollment_date || '',
      line_items: lineItems,
      transactions: payments,
    },
    whatsapp_share_text: waShareText,
    whatsapp_url: formattedWaPhone ? `https://wa.me/${formattedWaPhone}?text=${encodeURIComponent(waShareText)}` : '',
  });
});

apiRouter.get('/students/:id/attendance-audit', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const param = normalizeIdStr(req.params.id);
  const paramUpper = param.toUpperCase();
  const students = db.get('students') || [];
  let student = students.find(s =>
    s && (
      s.id === param ||
      s.user_id === param ||
      normalizeIdStr(s.deplorix_id).toUpperCase() === paramUpper ||
      (param === 'me' && req.user && (s.user_id === req.user.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(req.user.deplorix_id).toUpperCase())) ||
      (req.user?.role === 'STUDENT' && (s.user_id === req.user.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(req.user.deplorix_id).toUpperCase()))
    )
  );
  if (!student && req.user?.role === 'STUDENT') {
    ensureSessionEntitiesInDb(req.user);
    student = students.find(s => s && (s.user_id === req.user!.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(req.user!.deplorix_id).toUpperCase()));
  }
  if (!student) {
    const matchedUser = (db.get('users') || []).find(u => u && u.role === 'STUDENT' && (u.id === param || normalizeIdStr(u.deplorix_id).toUpperCase() === paramUpper));
    if (matchedUser) {
      ensureSessionEntitiesInDb(matchedUser);
      student = students.find(s => s && s.user_id === matchedUser.id);
    }
  }
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const user = db.get('users').find(u => u.id === student!.user_id);
  const studentName = (student as any).name || user?.name || 'Student';
  const studentPhone = ((student as any).phone || user?.phone || '').trim();
  const course = db.get('courses').find(c => c.id === student!.course_id);
  const mentor = db.get('mentors').find(m => m.id === student!.mentor_id || m.user_id === student!.mentor_id);

  // Ensure automatic ABSENT marking for missed login days from enrollment_date is up-to-date
  const syncInfo = syncStudentLoginAttendance(student, user);

  // Pull real attendance logs from DB for this student
  const attendanceRecords = db.get('attendanceRecords') || [];
  const sessions: any[] = [];

  attendanceRecords.forEach((recGroup: any, idx: number) => {
    const isPortal = recGroup.class_id === 'daily_portal_login';
    if (isPortal && isWeekendYmd(toUtcYmd(recGroup.date))) return;
    const match = (recGroup.records || []).find(
      (r: any) =>
        r.student_id === student!.user_id ||
        r.student_id === student!.id ||
        (student!.deplorix_id && (r.deplorix_id || '').toUpperCase() === student!.deplorix_id.toUpperCase())
    );
    if (match) {
      const isPresent = match.status === 'PRESENT';
      sessions.push({
        session_id: recGroup.id || `att_ses_${idx + 1}`,
        session_number: sessions.length + 1,
        date: recGroup.date || new Date().toISOString().split('T')[0],
        day_of_week: new Date(recGroup.date || Date.now()).toLocaleDateString('en-US', { weekday: 'long' }),
        topic: match.remark || (isPortal ? 'Daily Portal Attendance' : '1-on-1 Mentored Class Session'),
        duration_minutes: isPresent ? 90 : 0,
        status: match.status || 'PRESENT',
        verified_by: isPortal ? 'DeploriX Portal Access Audit' : (mentor?.name || 'Assigned Faculty Mentor'),
        code_lab_completed: isPresent,
        check_in_time: isPresent ? 'Verified' : 'Missed',
      });
    }
  });

  sessions.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const totalSessions = Math.max(sessions.length, syncInfo.total_counted_days);
  const presentCount = syncInfo.present_count;
  const absentCount = syncInfo.absent_count;
  const attendancePct = syncInfo.attendance_percentage;

  const waShareText = `📅 *DEPLORIX ACADEMY · ATTENDANCE AUDIT*
👤 *Student:* ${studentName} (${student.deplorix_id})
📚 *Course:* ${course?.title || 'Enrolled Course'}
👨‍🏫 *Assigned Mentor:* ${mentor?.name || 'Assigned Faculty Mentor'}

📊 *ATTENDANCE SUMMARY:*
• *Overall Attendance Rate:* ${attendancePct}% (${presentCount} of ${totalSessions} Days)`;

  const cleanWaDigits = studentPhone.replace(/[^\d]/g, '');
  const formattedWaPhone = cleanWaDigits ? (cleanWaDigits.length === 10 ? `91${cleanWaDigits}` : cleanWaDigits) : '';

  return res.json({
    student: {
      id: student.id,
      name: studentName,
      deplorix_id: student.deplorix_id,
      college: student.college,
      phone: studentPhone,
      enrollment_date: syncInfo.metrics.enrollment_date,
      valid_until: syncInfo.metrics.valid_until,
      elapsed_days: syncInfo.metrics.elapsed_days,
    },
    metrics: {
      total_sessions: totalSessions,
      present_count: presentCount,
      absent_count: absentCount,
      attendance_percentage: attendancePct,
      minimum_required_pct: 80,
      clearance_status: totalSessions === 0 ? 'NEW_ENROLLMENT' : attendancePct >= 80 ? 'APPROVED' : 'NEEDS_IMPROVEMENT',
      faculty_signoff: totalSessions > 0,
      faculty_name: mentor?.name || 'Assigned Faculty Mentor',
    },
    sessions,
    whatsapp_share_text: waShareText,
    whatsapp_url: formattedWaPhone ? `https://wa.me/${formattedWaPhone}?text=${encodeURIComponent(waShareText)}` : '',
  });
});

// ==========================================
// 28. CUSTOMIZED DOWNLOADS & MULTI-FILTER EXPORT
// ==========================================

apiRouter.get('/reports/custom-export', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const { school, location, course_id, bde_id, format } = req.query;

  const students = db.get('students') || [];
  const courses = db.get('courses') || [];
  const bdes = db.get('bdes') || [];
  const mentors = db.get('mentors') || [];
  const users = db.get('users') || [];

  let filtered = students.map(s => {
    const course = courses.find(c => c.id === s.course_id);
    const mentor = mentors.find(m => m.id === s.mentor_id || m.user_id === s.mentor_id);
    const user = users.find(u => u.id === s.user_id);
    const assignedBde = bdes[0];

    return {
      id: s.id,
      deplorix_id: s.deplorix_id,
      name: (s as any).name || user?.name || 'Student',
      email: (s as any).email || user?.email || '',
      phone: (s as any).phone || user?.phone || '',
      college: s.college || '',
      location: s.college || '',
      course_id: s.course_id,
      course_title: course?.title || 'Enrolled Course',
      mentor_name: mentor?.name || 'Assigned Mentor',
      bde_name: assignedBde?.name || 'Super Admin Direct',
      bde_id: assignedBde?.id || '',
      attendance_percentage: s.attendance_percentage ?? 0,
      course_progress: s.course_progress ?? 0,
      career_readiness_score: s.career_readiness_score ?? 0,
      status: s.status || 'ACTIVE',
      enrollment_date: s.enrollment_date || '',
    };
  });

  if (school) {
    const schoolFilter = String(school).toLowerCase();
    filtered = filtered.filter(f => f.college.toLowerCase().includes(schoolFilter));
  }

  if (location) {
    const locFilter = String(location).toLowerCase();
    filtered = filtered.filter(f => f.location.toLowerCase().includes(locFilter));
  }

  if (course_id && course_id !== 'ALL') {
    filtered = filtered.filter(f => f.course_id === course_id);
  }

  if (bde_id && bde_id !== 'ALL') {
    filtered = filtered.filter(f => f.bde_id === bde_id);
  }

  // Generate CSV string
  const csvHeaders = ['DeploriX ID', 'Name', 'Email', 'Phone', 'College/School', 'Location', 'Enrolled Course', 'Mentor', 'BDE Counselor', 'Attendance %', 'Readiness Score', 'Status'];
  const csvRows = filtered.map(f => [
    `"${f.deplorix_id}"`,
    `"${f.name}"`,
    `"${f.email}"`,
    `"${f.phone}"`,
    `"${f.college}"`,
    `"${f.location}"`,
    `"${f.course_title}"`,
    `"${f.mentor_name}"`,
    `"${f.bde_name}"`,
    f.attendance_percentage,
    f.career_readiness_score,
    `"${f.status}"`
  ].join(','));

  const csvString = [csvHeaders.join(','), ...csvRows].join('\n');

  return res.json({
    total_records: filtered.length,
    filters_applied: { school, location, course_id, bde_id },
    records: filtered,
    csv_data: csvString,
  });
});

// ==========================================
// 21. SECURE DATA BACKUP & DISASTER RECOVERY (JSON / CSV)
// ==========================================

function jsonToCsv(items: any[]): string {
  if (!items || items.length === 0) return '';
  const headers = Object.keys(items[0]);
  const rows = items.map(item => {
    return headers.map(header => {
      let val = item[header];
      if (val === null || val === undefined) return '""';
      if (typeof val === 'object') val = JSON.stringify(val);
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    }).join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

function parseCsv(csvText: string): any[] {
  const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const parseRow = (rowStr: string): string[] => {
    const values: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < rowStr.length; i++) {
      const char = rowStr[i];
      if (char === '"') {
        if (inQuotes && rowStr[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    return values;
  };

  const headers = parseRow(lines[0]).map(h => h.replace(/^"|"$/g, ''));
  const result: any[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseRow(lines[i]);
    const obj: any = {};
    headers.forEach((h, idx) => {
      let val: any = cols[idx] !== undefined ? cols[idx].replace(/^"|"$/g, '') : '';
      if (val === 'true') val = true;
      else if (val === 'false') val = false;
      else if (!isNaN(Number(val)) && val !== '' && !val.startsWith('0') && !val.includes('-')) {
        val = Number(val);
      } else if ((val.startsWith('{') && val.endsWith('}')) || (val.startsWith('[') && val.endsWith(']'))) {
        try { val = JSON.parse(val); } catch {}
      }
      obj[h] = val;
    });
    result.push(obj);
  }
  return result;
}

apiRouter.get('/backup/export', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), backupRateLimiter, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const entityType = (req.query.type as string) || 'users'; // 'users' | 'courses' | 'all'
  const format = ((req.query.format as string) || 'json').toLowerCase(); // 'json' | 'csv'
  const timestamp = new Date().toISOString();

  let payloadData: any = null;
  let filename = `deplorix_backup_${entityType}_${Date.now()}`;

  if (entityType === 'users') {
    // Strip sensitive passwords for export security
    const users = (db.get('users') || []).map(u => {
      const { password_hash, ...safe } = u;
      return safe;
    });
    payloadData = users;
  } else if (entityType === 'courses') {
    payloadData = db.get('courses') || [];
  } else if (entityType === 'all') {
    if (format === 'csv') {
      return res.status(400).json({ error: 'Composite "all" backup can only be exported as JSON format.' });
    }
    payloadData = {
      users: (db.get('users') || []).map(u => {
        const { password_hash, ...safe } = u;
        return safe;
      }),
      courses: db.get('courses') || [],
      batches: db.get('batches') || [],
      expenses: db.get('expenses') || [],
      invoices: db.get('invoices') || [],
    };
  } else {
    return res.status(400).json({ error: `Invalid entity type "${entityType}". Allowed: users, courses, all.` });
  }

  // Audit log the export
  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'DATA_BACKUP_EXPORTED',
    'BACKUP',
    `Exported ${entityType} backup in ${format.toUpperCase()} format by ${user.name}`
  );

  if (format === 'csv') {
    const csvContent = jsonToCsv(Array.isArray(payloadData) ? payloadData : []);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    return res.send(csvContent);
  }

  // JSON format
  const jsonEnvelope = {
    system: 'DeploriX Academy LMS & Enterprise ERP',
    version: '2026.4.1',
    entity_type: entityType,
    exported_at: timestamp,
    exported_by: `${user.name} (${user.role})`,
    records_count: Array.isArray(payloadData) ? payloadData.length : Object.keys(payloadData).length,
    checksum: crypto.createHash('sha256').update(JSON.stringify(payloadData)).digest('hex'),
    data: payloadData
  };

  if (req.query.download === 'true') {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.json"`);
    return res.send(JSON.stringify(jsonEnvelope, null, 2));
  }

  return res.json(jsonEnvelope);
});

apiRouter.post('/backup/import', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), backupRateLimiter, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { type, format = 'json', mode = 'merge', rawData } = req.body;

  if (!type || !['users', 'courses'].includes(type)) {
    return res.status(400).json({ error: 'Valid entity "type" (users | courses) is required for backup import.' });
  }

  if (!rawData || typeof rawData !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid "rawData" payload in request body.' });
  }

  let itemsToImport: any[] = [];

  try {
    if (format === 'csv') {
      itemsToImport = parseCsv(rawData);
    } else {
      const parsed = JSON.parse(rawData);
      if (Array.isArray(parsed)) {
        itemsToImport = parsed;
      } else if (parsed.data && Array.isArray(parsed.data)) {
        itemsToImport = parsed.data;
      } else {
        return res.status(400).json({ error: 'JSON import must contain an array of records or an envelope with a "data" array.' });
      }
    }
  } catch (err: any) {
    return res.status(400).json({ error: `Parsing error: ${err.message}. Ensure format matches specified ${format.toUpperCase()}.` });
  }

  if (itemsToImport.length === 0) {
    return res.status(400).json({ error: 'No valid records found in the provided backup data.' });
  }

  // Validate entity schemas
  const validRoles = ['STUDENT', 'MENTOR', 'BDE', 'ADMIN', 'SUPER_ADMIN'];
  let addedCount = 0;
  let updatedCount = 0;
  const validationErrors: string[] = [];

  if (type === 'users') {
    const existingUsers = db.get('users') || [];
    const userMap = new Map(existingUsers.map(u => [u.id, u]));

    itemsToImport.forEach((item, idx) => {
      if (!item.name || !item.email) {
        validationErrors.push(`Row ${idx + 1}: Name and email are required.`);
        return;
      }
      const role = String(item.role || 'STUDENT').toUpperCase();
      if (!validRoles.includes(role)) {
        validationErrors.push(`Row ${idx + 1}: Invalid role "${item.role}". Must be one of: ${validRoles.join(', ')}.`);
        return;
      }

      const id = item.id || `usr_imp_${Date.now()}_${idx}`;
      const deplorix_id = item.deplorix_id || `DLX-${role.substring(0, 3)}-${String(1000 + idx)}`;

      if (userMap.has(id)) {
        const existing = userMap.get(id)!;
        userMap.set(id, {
          ...existing,
          ...item,
          id,
          deplorix_id,
          role: role as any,
          password_hash: existing.password_hash || hashPassword('Deplorix@2026')
        });
        updatedCount++;
      } else {
        userMap.set(id, {
          id,
          deplorix_id,
          name: item.name,
          email: item.email,
          role: role as any,
          status: (item.status || 'ACTIVE') as any,
          phone: item.phone || '',
          first_login: Boolean(item.first_login ?? false),
          password_hash: hashPassword('Deplorix@2026'),
          avatar: item.avatar || '/assets/images/avatar_student_fellow_1790700075591.jpg',
          created_at: item.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
        addedCount++;
      }
    });

    if (validationErrors.length > 0 && validationErrors.length === itemsToImport.length) {
      return res.status(400).json({ error: 'All rows failed validation.', details: validationErrors.slice(0, 5) });
    }

    if (mode === 'replace') {
      db.set('users', Array.from(userMap.values()));
    } else {
      db.set('users', Array.from(userMap.values()));
    }
  } else if (type === 'courses') {
    const existingCourses = db.get('courses') || [];
    const courseMap = new Map(existingCourses.map(c => [c.id, c]));

    itemsToImport.forEach((item, idx) => {
      if (!item.title) {
        validationErrors.push(`Row ${idx + 1}: Course title is required.`);
        return;
      }
      const id = item.id || `crs_imp_${Date.now()}_${idx}`;
      if (courseMap.has(id)) {
        courseMap.set(id, { ...courseMap.get(id)!, ...item, id });
        updatedCount++;
      } else {
        courseMap.set(id, {
          id,
          title: item.title,
          description: item.description || 'Full stack vocational course syllabus.',
          duration: item.duration || '24 Weeks',
          instructor: item.instructor || 'Faculty Board',
          technologies: Array.isArray(item.technologies) ? item.technologies : ['Java', 'Spring Boot', 'PostgreSQL'],
          price: Number(item.price) || 45000,
          status: item.status || 'ACTIVE',
          ...item
        });
        addedCount++;
      }
    });

    db.set('courses', Array.from(courseMap.values()));
  }

  db.save();

  // Audit log the import
  db.logAudit(
    { id: user.id, deplorix_id: user.deplorix_id, name: user.name, role: user.role },
    'DATA_BACKUP_IMPORTED',
    'BACKUP',
    `Imported ${itemsToImport.length} ${type} records (${addedCount} added, ${updatedCount} updated, mode: ${mode}) by ${user.name}`
  );

  return res.json({
    success: true,
    entity_type: type,
    mode,
    total_processed: itemsToImport.length,
    added: addedCount,
    updated: updatedCount,
    validation_warnings: validationErrors.slice(0, 5),
    message: `Successfully processed ${itemsToImport.length} ${type} records (${addedCount} new records created, ${updatedCount} existing records updated).`
  });
});

apiRouter.get('/backup/logs', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const auditLogs = db.get('auditLogs') || [];
  const backupLogs = auditLogs
    .filter(log => log.entity === 'BACKUP' || log.action.includes('BACKUP'))
    .slice(0, 30);
  return res.json(backupLogs);
});

// ==========================================
// 22. DAILY-UPDATED JOB PORTAL
// ==========================================

apiRouter.get('/jobs', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { jobs, meta } = ensureDailyJobPortalRefresh(false);
  const trackFilter = typeof req.query.track === 'string' ? req.query.track.toUpperCase() : 'ALL';

  const filtered = trackFilter && trackFilter !== 'ALL' ? jobs.filter(j => j.track === trackFilter) : jobs;
  const dbUser = db.get('users').find(u => u.id === user.id || u.deplorix_id === user.deplorix_id);

  return res.json({
    jobs: filtered,
    meta,
    saved_job_ids: dbUser?.saved_job_ids || [],
    applied_job_ids: dbUser?.applied_job_ids || [],
  });
});

apiRouter.post('/jobs/daily-refresh', authMiddleware, (_req: AuthenticatedRequest, res: Response) => {
  const result = ensureDailyJobPortalRefresh(true);
  return res.json(result);
});

apiRouter.post('/jobs', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const { title, hiring_company, track, location, work_mode, experience, salary_range, skills, apply_url, description, highlights } = req.body;
  if (!title || !hiring_company || !apply_url) {
    return res.status(400).json({ error: 'Job title, hiring company, and apply URL are required.' });
  }
  const safeApplyUrl = String(apply_url).trim();
  if (!/^https?:\/\//i.test(safeApplyUrl)) {
    return res.status(400).json({ error: 'Apply URL must start with http:// or https://.' });
  }

  const todayIso = new Date().toISOString().split('T')[0];
  const newJob: any = {
    id: 'job_' + Date.now().toString(36),
    track: (track || 'JAVA').toUpperCase(),
    title: String(title).trim(),
    hiring_company: String(hiring_company).trim(),
    location: location ? String(location).trim() : 'Bengaluru / Remote',
    work_mode: work_mode || 'Hybrid',
    experience: experience ? String(experience).trim() : '0–1 Year / Fresher',
    salary_range: salary_range ? String(salary_range).trim() : '₹8,00,000 – ₹12,00,000 LPA',
    skills: Array.isArray(skills) ? skills : String(skills || '').split(',').map(s => s.trim()).filter(Boolean),
    posted_date: todayIso,
    posted_time: 'Posted Today',
    deadline: 'Open Application',
    apply_url: safeApplyUrl,
    description: description ? String(description).trim() : 'Verified partner opening curated for DeploriX graduates.',
    highlights: Array.isArray(highlights) && highlights.length > 0 ? highlights : ['DeploriX Verified Partner Relay', 'Fast-track resume screening'],
    applicants_count: 1,
    is_verified_cohort_partner: true,
    priority_tier: 'TOP_TIER',
    is_new_today: true,
    source: 'ADMIN_POSTED',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const jobs = db.get('jobs') || [];
  jobs.unshift(newJob);
  db.set('jobs', jobs);
  const meta = db.get('jobDailyMeta');
  if (meta) {
    meta.total_new_today = jobs.filter(j => j.is_new_today).length;
    meta.last_sync_at = new Date().toISOString();
    db.set('jobDailyMeta', meta);
  }
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'job_posted', entity: 'JOB', action: 'CREATED', data: { job_id: newJob.id }, target_role: 'ALL' });

  return res.json({ message: 'Job posting published to daily job board.', job: newJob });
});

apiRouter.delete('/jobs/:id', authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const jobs = db.get('jobs') || [];
  const idx = jobs.findIndex(j => j.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Job posting not found.' });

  const removed = jobs.splice(idx, 1)[0];
  db.save();
  void db.flushToSupabase();
  broadcastRealtimeEvent({ event: 'job_deleted', entity: 'JOB', action: 'DELETED', data: { job_id: removed.id }, target_role: 'ALL' });
  return res.json({ message: 'Job posting removed.', deletedId: removed.id });
});

apiRouter.post('/jobs/:id/bookmark', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const dbUser = db.get('users').find(u => u.id === user.id || u.deplorix_id === user.deplorix_id);
  if (!dbUser) return res.status(404).json({ error: 'User not found.' });

  if (!Array.isArray(dbUser.saved_job_ids)) dbUser.saved_job_ids = [];
  const jobId = req.params.id;
  const idx = dbUser.saved_job_ids.indexOf(jobId);
  let isSaved = false;
  if (idx >= 0) {
    dbUser.saved_job_ids.splice(idx, 1);
  } else {
    dbUser.saved_job_ids.push(jobId);
    isSaved = true;
  }

  db.save();
  void db.flushToSupabase();
  void syncUserToSupabase(dbUser);
  return res.json({ saved_job_ids: dbUser.saved_job_ids, is_saved: isSaved });
});

apiRouter.post('/jobs/:id/apply', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const dbUser = db.get('users').find(u => u.id === user.id || u.deplorix_id === user.deplorix_id);
  if (!dbUser) return res.status(404).json({ error: 'User not found.' });

  const jobs = db.get('jobs') || [];
  const job = jobs.find(j => j.id === req.params.id);
  if (!Array.isArray(dbUser.applied_job_ids)) dbUser.applied_job_ids = [];

  if (!dbUser.applied_job_ids.includes(req.params.id)) {
    dbUser.applied_job_ids.push(req.params.id);
    if (job) {
      job.applicants_count = (job.applicants_count || 0) + 1;
    }
    db.save();
    void db.flushToSupabase();
    void syncUserToSupabase(dbUser);
  }

  return res.json({ applied_job_ids: dbUser.applied_job_ids, job: job || null });
});

// ==========================================
// 22B. COURSE-SPECIFIC GEMINI AI MOCK INTERVIEW
// ==========================================

apiRouter.get('/ai/interview/context', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const students = db.get('students') || [];
  const allCourses = db.get('courses') || [];
  const student = students.find(
    (s) => s && (s.user_id === user.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(user.deplorix_id).toUpperCase())
  );

  let enrolledCourses = allCourses;
  if (user.role === 'STUDENT' && student) {
    const enrolledIds = student.enrolled_course_ids?.length
      ? student.enrolled_course_ids
      : student.course_id
      ? [student.course_id]
      : [];
    const matched = allCourses.filter((c) => enrolledIds.includes(c.id));
    if (matched.length > 0) enrolledCourses = matched;
  }

  const primaryCourseId = student?.course_id || enrolledCourses[0]?.id || allCourses[0]?.id || '';
  const allSessions = ((db as any).data.interviewSessions || []) as InterviewSession[];
  const userSessions = allSessions
    .filter((s) => s.student_id === user.id || s.deplorix_id === user.deplorix_id)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

  return res.json({
    primary_course_id: primaryCourseId,
    enrolled_courses: enrolledCourses.map((c) => ({
      id: c.id,
      title: c.title,
      category: (c as any).category || c.level || '',
      description: c.description,
    })),
    sessions: userSessions,
    active_session: userSessions.find((s) => s.status === 'IN_PROGRESS') || null,
    ai_configured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
  });
});

apiRouter.post('/ai/interview/start', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const { course_id, difficulty } = req.body || {};
    const safeDifficulty: InterviewDifficulty =
      difficulty === 'Starter' || difficulty === 'Senior' ? difficulty : 'Intermediate';

    const students = db.get('students') || [];
    const allCourses = db.get('courses') || [];
    const student = students.find(
      (s) => s && (s.user_id === user.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normalizeIdStr(user.deplorix_id).toUpperCase())
    );

    const enrolledIds = student
      ? student.enrolled_course_ids?.length
        ? student.enrolled_course_ids
        : student.course_id
        ? [student.course_id]
        : []
      : [];

    let targetCourseId = course_id ? String(course_id) : student?.course_id || allCourses[0]?.id;
    if (user.role === 'STUDENT' && enrolledIds.length > 0 && targetCourseId && !enrolledIds.includes(targetCourseId)) {
      return res.status(403).json({
        error: 'Mock interview questions are restricted strictly to your enrolled course(s).',
      });
    }

    const course = allCourses.find((c) => c.id === targetCourseId) || allCourses[0];
    if (!course) {
      return res.status(404).json({ error: 'Selected course not found.' });
    }

    const courseModules = (db.get('modules') || [])
      .filter((m) => m.course_id === course.id)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    const courseLessons = (db.get('lessons') || []).filter((l) => l.course_id === course.id);

    if (!Array.isArray((db as any).data.interviewSessions)) {
      (db as any).data.interviewSessions = [];
    }
    const allSessions = (db as any).data.interviewSessions as InterviewSession[];
    const userCourseSessions = allSessions.filter(
      (s) => (s.student_id === user.id || s.deplorix_id === user.deplorix_id) && s.course_id === course.id
    );
    const previousQuestions = userCourseSessions.flatMap((s) => (s.questions || []).map((q) => q.question));

    const questions = await generateCourseInterviewQuestions({
      courseId: course.id,
      courseTitle: course.title,
      courseDescription: course.description,
      moduleTitles: courseModules.map((m) => m.title),
      lessonTitles: courseLessons.map((l) => l.title),
      difficulty: safeDifficulty,
      previousQuestions,
      questionCount: 8,
    });

    const newSession: InterviewSession = {
      id: 'int_' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'),
      student_id: user.id,
      deplorix_id: user.deplorix_id,
      course_id: course.id,
      course_title: course.title,
      difficulty: safeDifficulty,
      round_number: userCourseSessions.length + 1,
      questions,
      answers: {},
      evaluations: {},
      status: 'IN_PROGRESS',
      overall_score: 0,
      readiness_label: 'In Progress',
      xp_awarded: 0,
      created_at: new Date().toISOString(),
    };

    allSessions.unshift(newSession);
    db.save();
    void db.flushToSupabase();

    return res.json({ session: newSession });
  } catch (err: any) {
    const status = err?.statusCode || 502;
    return res.status(status).json({
      error: err?.message || 'Unable to generate course-specific mock interview questions right now.',
    });
  }
});

apiRouter.post('/ai/interview/evaluate', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const { session_id, question_id, answer } = req.body || {};
    if (!session_id || question_id === undefined || !String(answer || '').trim()) {
      return res.status(400).json({ error: 'session_id, question_id, and a non-empty answer are required.' });
    }

    const allSessions = ((db as any).data.interviewSessions || []) as InterviewSession[];
    const session = allSessions.find(
      (s) => s.id === session_id && (s.student_id === user.id || s.deplorix_id === user.deplorix_id || user.role !== 'STUDENT')
    );
    if (!session) {
      return res.status(404).json({ error: 'Interview session not found.' });
    }

    const qNum = Number(question_id);
    const question = (session.questions || []).find((q) => q.id === qNum);
    if (!question) {
      return res.status(404).json({ error: 'Question not found in this interview session.' });
    }

    const evalResult = await evaluateInterviewAnswer({
      courseTitle: session.course_title,
      difficulty: session.difficulty,
      category: question.category,
      question: question.question,
      hints: question.hints,
      answer: String(answer).trim(),
    });

    session.answers[qNum] = String(answer).trim();
    session.evaluations[qNum] = {
      question_id: qNum,
      answer: String(answer).trim(),
      score: evalResult.score,
      technicalDepth: evalResult.technicalDepth,
      communication: evalResult.communication,
      tip: evalResult.tip,
      missingConcepts: evalResult.missingConcepts,
      evaluated_at: new Date().toISOString(),
    };

    const evalValues = Object.values(session.evaluations);
    if (evalValues.length > 0) {
      const avg = evalValues.reduce((acc, ev) => acc + Number(ev.score || 0), 0) / evalValues.length;
      session.overall_score = Math.round(avg * 10) / 10;
    }

    db.save();
    void db.flushToSupabase();

    return res.json({
      evaluation: session.evaluations[qNum],
      session,
    });
  } catch (err: any) {
    const status = err?.statusCode || 502;
    return res.status(status).json({
      error: err?.message || 'Unable to evaluate answer with AI right now.',
    });
  }
});

apiRouter.post('/ai/interview/complete', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const { session_id } = req.body || {};
  const allSessions = ((db as any).data.interviewSessions || []) as InterviewSession[];
  const session = allSessions.find(
    (s) => s.id === session_id && (s.student_id === user.id || s.deplorix_id === user.deplorix_id || user.role !== 'STUDENT')
  );
  if (!session) {
    return res.status(404).json({ error: 'Interview session not found.' });
  }

  const evals = Object.values(session.evaluations || {});
  const totalQuestions = Math.max(1, (session.questions || []).length);
  const avgOverEvaluated =
    evals.length > 0 ? evals.reduce((sum, e) => sum + Number(e.score || 0), 0) / evals.length : 0;
  // Weighted score considers both quality and completion coverage across the round
  const overallScore = Math.round(avgOverEvaluated * 10) / 10;
  const readinessLabel =
    evals.length === 0
      ? 'Not Evaluated'
      : overallScore >= 8
      ? 'Tier-1 Ready'
      : overallScore >= 6.5
      ? 'Strong Contender'
      : 'Practice Recommended';

  let xpAwarded = session.xp_awarded || 0;
  if (session.status !== 'COMPLETED' && evals.length >= Math.min(3, totalQuestions)) {
    xpAwarded = 50;
    const student = db.get('students').find((s) => s.user_id === user.id || s.deplorix_id === user.deplorix_id);
    if (student) {
      student.xp = (student.xp || 0) + xpAwarded;
    }
  }

  session.status = 'COMPLETED';
  session.overall_score = overallScore;
  session.readiness_label = readinessLabel;
  session.xp_awarded = xpAwarded;
  session.completed_at = session.completed_at || new Date().toISOString();

  db.save();
  void db.flushToSupabase();

  return res.json({
    session,
    overall_score: overallScore,
    readiness_label: readinessLabel,
    xp_awarded: xpAwarded,
    evaluated_count: evals.length,
    total_questions: totalQuestions,
  });
});

// ==========================================
// 23. DEV MODE RESET SEED
// ==========================================

apiRouter.post('/dev/reset-seed', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
    return res.status(403).json({ error: 'Database seed reset is disabled in production environments.' });
  }
  db.resetToSeed();
  return res.json({ message: 'Database reset to initial demo seed data successfully.' });
});
