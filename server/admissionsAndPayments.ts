import crypto from 'crypto';
import express, { type Response } from 'express';
import { db } from './db.ts';
import { authMiddleware, requireRole } from './auth.ts';
import type { AuthenticatedRequest } from './auth.ts';
import type {
  Lead,
  AdmissionRequest,
  QuotationRevision,
  RazorpayPaymentLinkRecord,
  NotificationLogRecord,
  PaymentRecord,
  User,
  StudentProfile,
  Invoice,
} from './types.ts';
import { hashPassword, createSession, normalizeIdStr, persistUserCredentialHash, syncSessionUser } from './db.ts';
import {
  syncUserToSupabase,
  syncStudentToSupabase,
  syncUserAndStudentToSupabase,
  syncPaymentToSupabase,
  syncInvoiceToSupabase,
  syncLeadToSupabase,
  syncWhatsAppLogToSupabase,
  ensureSupabaseAuthSession,
  isSupabaseConfigured,
  getLastSupabaseSyncError,
} from './supabase.ts';
import { sendEmail, sendEmailAsync, COMPANY_EMAIL, COMPANY_WHATSAPP_NUMBER } from './emailService.ts';
import { broadcastRealtimeEvent, sendMetaWhatsAppIfConfigured } from './realtimeBus.ts';
import { bindStudentToStudyPlanAndBatch, ensureStudentBioPortfolio } from './mentorBindingService.ts';
import { computeAnchoredValidUntil } from './attendanceSync.ts';

export const admissionsRouter = express.Router();

// ==========================================
// ID GENERATORS (STRICT FORMAT COMPLIANCE)
// ==========================================

function extractMaxSuffix(items: Array<string | undefined>, prefix: string): number {
  let max = 0;
  for (const val of items) {
    if (!val || !val.startsWith(prefix)) continue;
    const num = parseInt(val.slice(prefix.length), 10);
    if (!isNaN(num) && num > max) max = num;
  }
  return max;
}

export function generateLeadId(): string {
  const year = new Date().getFullYear();
  const prefix = `DLX-LEAD-${year}-`;
  const leads = db.get('leads') || [];
  let nextNum = extractMaxSuffix(leads.map(l => l.id), prefix) + 1;
  while (leads.some(l => l.id === `${prefix}${String(nextNum).padStart(5, '0')}`)) {
    nextNum++;
  }
  return `${prefix}${String(nextNum).padStart(5, '0')}`;
}

export function generateAdmissionId(): string {
  const year = new Date().getFullYear();
  const prefix = `DLX-ADM-${year}-`;
  const admissions = db.get('admissionRequests') || [];
  let nextNum = extractMaxSuffix(admissions.map(a => a.id), prefix) + 1;
  while (admissions.some(a => a.id === `${prefix}${String(nextNum).padStart(5, '0')}`)) {
    nextNum++;
  }
  return `${prefix}${String(nextNum).padStart(5, '0')}`;
}

export function generateStudentId(): string {
  const year = new Date().getFullYear();
  const prefix = `DLX-STU-${year}-`;
  const fourDigitRegex = new RegExp(`^DLX-STU-${year}-(\\d{4})$`);
  const users = db.get('users') || [];
  const students = db.get('students') || [];
  const attRecs = db.get('attendanceRecords') || [];
  const allDids = [
    ...users.filter(u => u.role === 'STUDENT').map(u => u.deplorix_id),
    ...students.map(s => s.deplorix_id),
    ...(attRecs.flatMap(g => (g.records || []).map(r => r.deplorix_id)).filter(Boolean) as string[]),
  ].filter(Boolean) as string[];

  let maxSuffix = 100; // First issued ID becomes 0101
  for (const did of allDids) {
    const match = String(did).trim().toUpperCase().match(fourDigitRegex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxSuffix) {
        maxSuffix = num;
      }
    }
  }

  let nextNum = maxSuffix + 1;
  while (allDids.some(d => String(d).trim().toUpperCase() === `${prefix}${String(nextNum).padStart(4, '0')}`)) {
    nextNum++;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

export function generateInvoiceNumber(): string {
  const year = new Date().getFullYear();
  const prefix = `DLX-INV-${year}-`;
  const invoices = db.get('invoices') || [];
  const nums = invoices.map(i => i.invoice_number);
  let nextNum = extractMaxSuffix(nums, prefix) + 1;
  while (nums.some(n => n === `${prefix}${String(nextNum).padStart(4, '0')}`)) {
    nextNum++;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

// Processed Webhook Events set for idempotent deduplication
const processedWebhookEventIds = new Set<string>();

// ==========================================
// NOTIFICATION HELPER SERVICE
// ==========================================

export function computeWhatsAppShareUrl(phone: string, text: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const targetPhone = digits.length === 10 ? '91' + digits : digits;
  return `https://api.whatsapp.com/send?phone=${targetPhone}&text=${encodeURIComponent(text)}`;
}

// ==========================================
// SHARED CREDENTIAL, INVOICE & 90-DAY ACCESS ENGINE
// ==========================================

export async function issueStudentAccountWithCredentials(params: {
  name: string;
  phone: string;
  email: string;
  college: string;
  course_id: string;
  price: number;
  batch_id?: string;
  mentor_id?: string;
  student_id_custom?: string;
  temp_password?: string;
  payment_mode?: string;
  transaction_id?: string;
  lead?: Lead;
  admission?: AdmissionRequest;
  payment?: PaymentRecord;
  issuedByUser: { id: string; deplorix_id: string; name: string; role: any };
}) {
  const users = db.get('users') || [];
  const students = db.get('students') || [];
  const courses = db.get('courses') || [];
  const mentors = db.get('mentors') || [];
  const invoices = db.get('invoices') || [];
  const payments = db.get('payments') || [];
  const bdes = db.get('bdes') || [];
  const logs = db.get('notificationLogs') || [];

  const targetCourseId = params.course_id || 'crs_02';
  const courseRecord = courses.find(c => c.id === targetCourseId) || courses[0];
  const explicitBatchId = params.batch_id || params.lead?.booking_details?.batch_id || '';
  const explicitMentorId = params.mentor_id || params.lead?.booking_details?.mentor_id || '';
  const matchedInitialMentor = mentors.find(m => m.user_id === explicitMentorId || m.id === explicitMentorId) || mentors[0];
  let targetMentorId = matchedInitialMentor?.user_id || 'usr_mnt_01';
  let mentorName = matchedInitialMentor?.name || 'Assigned Faculty Mentor';

  const now = new Date();
  const anchoredValidity = computeAnchoredValidUntil(now, 90);
  const enrollmentBaseDateStr = anchoredValidity.enrollment_date;
  const validUntilDisplay = anchoredValidity.valid_until;
  const validUntilISO = anchoredValidity.valid_until_iso;

  const cleanEmail = (params.email || '').trim().toLowerCase();
  const cleanPhone = (params.phone || '').trim();
  const cleanName = (params.name || 'Student').trim();
  const cleanCollege = (params.college || 'Engineering Institute').trim();
  const totalAmt = Math.max(0, Number(params.price ?? courseRecord?.fee ?? 0));

  let studentId = normalizeIdStr(params.student_id_custom) || generateStudentId();
  let normStudentIdUpper = studentId.toUpperCase();
  const cleanTempPw = String(params.temp_password ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
  const rawPassword =
    cleanTempPw ||
    `DLX@${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const initialHashedPassword = hashPassword(rawPassword);

  const courseModules = (db.get('modules') || [])
    .filter(m => m.course_id === courseRecord.id)
    .sort((a, b) => a.order - b.order);
  const initialUnlocked = courseModules.length > 0 ? [courseModules[0].id] : [];

  let studentUser = users.find(
    u =>
      u &&
      u.role === 'STUDENT' &&
      (normalizeIdStr(u.deplorix_id).toUpperCase() === normStudentIdUpper ||
        (cleanEmail && (u.email || '').toLowerCase() === cleanEmail) ||
        (cleanPhone && (u.phone || '').replace(/\D/g, '') === cleanPhone.replace(/\D/g, '') && cleanPhone.replace(/\D/g, '').length >= 8))
  );

  let userId = '';
  if (studentUser) {
    userId = studentUser.id;
    // Preserve existing deplorix_id if no explicit custom ID was passed so we don't mutate an existing student's login ID unexpectedly
    if (!params.student_id_custom && studentUser.deplorix_id) {
      studentId = normalizeIdStr(studentUser.deplorix_id);
      normStudentIdUpper = studentId.toUpperCase();
    }
    studentUser.deplorix_id = studentId;
    studentUser.name = cleanName;
    studentUser.email = cleanEmail || studentUser.email;
    studentUser.phone = cleanPhone || studentUser.phone;
    studentUser.password_hash = initialHashedPassword;
    studentUser.status = 'ACTIVE';
    studentUser.first_login = true;
    studentUser.access_expires_at = validUntilISO;
    studentUser.updated_at = now.toISOString();
    persistUserCredentialHash(studentUser);
    syncSessionUser(studentUser);

    let profile = students.find(
      s => s && (s.user_id === userId || normalizeIdStr(s.deplorix_id).toUpperCase() === normStudentIdUpper)
    );
    if (profile) {
      profile.user_id = userId;
      profile.deplorix_id = studentId;
      profile.name = cleanName;
      profile.email = studentUser.email;
      profile.phone = studentUser.phone;
      profile.college = cleanCollege;
      profile.course_id = courseRecord.id;
      profile.enrolled_course_ids = [courseRecord.id];
      profile.batch_id = explicitBatchId || profile.batch_id || '';
      profile.mentor_id = targetMentorId;
      profile.status = 'ACTIVE';
      profile.validity_days = 90;
      profile.valid_until = validUntilDisplay;
      profile.price_paid = totalAmt;
    } else {
      const newProfile: StudentProfile = {
        id: 'stu_prof_' + Date.now().toString(36),
        user_id: userId,
        deplorix_id: studentId,
        name: cleanName,
        email: studentUser.email,
        phone: studentUser.phone,
        college: cleanCollege,
        degree: params.admission?.qualification || params.lead?.qualification || 'B.Tech / B.E',
        year: params.lead?.year || '2026',
        career_goal: courseRecord.title,
        course_id: courseRecord.id,
        enrolled_course_ids: [courseRecord.id],
        batch_id: explicitBatchId || '',
        mentor_id: targetMentorId,
        enrollment_date: now.toISOString().split('T')[0],
        validity_days: 90,
        valid_until: validUntilDisplay,
        price_paid: totalAmt,
        course_progress: 0,
        attendance_percentage: 0,
        career_readiness_score: 0,
        status: 'ACTIVE',
        completed_module_ids: [],
        unlocked_module_ids: initialUnlocked,
        completed_lesson_ids: [],
        xp: 0,
        streak: 0,
        badges: [],
      };
      students.push(newProfile);
    }
  } else {
    userId = 'usr_stu_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
    studentUser = {
      id: userId,
      deplorix_id: studentId,
      role: 'STUDENT',
      name: cleanName,
      email: cleanEmail || `${studentId.toLowerCase()}@student.deplorix.edu`,
      phone: cleanPhone,
      password_hash: initialHashedPassword,
      status: 'ACTIVE',
      first_login: true,
      access_expires_at: validUntilISO,
      avatar: '/src/assets/images/avatar_student_lead_1790700069051.jpg',
      title: `${courseRecord.title} Scholar`,
      bio: `Mentored learner in ${courseRecord.title} (Valid 90 days until ${validUntilDisplay}).`,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    };
    users.push(studentUser);
    persistUserCredentialHash(studentUser);

    const newProfile: StudentProfile = {
      id: 'stu_prof_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      user_id: userId,
      deplorix_id: studentId,
      name: cleanName,
      email: studentUser.email,
      phone: studentUser.phone,
      college: cleanCollege,
      degree: params.admission?.qualification || params.lead?.qualification || 'B.Tech / B.E',
      year: params.lead?.year || '2026',
      career_goal: courseRecord.title,
      course_id: courseRecord.id,
      enrolled_course_ids: [courseRecord.id],
      batch_id: explicitBatchId || '',
      mentor_id: targetMentorId,
      enrollment_date: now.toISOString().split('T')[0],
      validity_days: 90,
      valid_until: validUntilDisplay,
      price_paid: totalAmt,
      course_progress: 0,
      attendance_percentage: 0,
      career_readiness_score: 0,
      status: 'ACTIVE',
      completed_module_ids: [],
      unlocked_module_ids: initialUnlocked,
      completed_lesson_ids: [],
      xp: 0,
      streak: 0,
      badges: [],
    };
    students.push(newProfile);
  }

  // Bind student deterministically to matching Study Plan Batch & Mentor + Shareable Bio Portfolio URL
  const targetStudentProfile = students.find(s => s.user_id === userId);
  let boundBatchName = 'Individual Study Plan Cohort';
  let bioPortfolioUrl = '';
  if (targetStudentProfile) {
    const binding = bindStudentToStudyPlanAndBatch(targetStudentProfile, {
      course_id: courseRecord.id,
      batch_id: explicitBatchId || undefined,
      mentor_id: explicitMentorId || undefined,
    });
    if (binding.mentor) {
      targetMentorId = binding.mentor.user_id;
      mentorName = binding.mentor.name;
    }
    if (binding.batch) {
      boundBatchName = `${binding.batch.name} (${binding.batch.code})`;
    }
    const bioInfo = ensureStudentBioPortfolio(targetStudentProfile, studentUser);
    bioPortfolioUrl = bioInfo.url;
  }

  // Payment Record (without any payment link)
  let paymentRecord = params.payment;
  if (!paymentRecord) {
    paymentRecord = {
      id: 'pay_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      admission_id: params.admission?.id,
      lead_id: params.lead?.id,
      student_id: userId,
      deplorix_id: studentId,
      student_name: cleanName,
      student_phone: cleanPhone,
      student_email: studentUser.email,
      course_id: courseRecord.id,
      course_title: courseRecord.title,
      bde_id: params.lead?.assigned_bde_id || params.admission?.bde_id,
      bde_name: params.lead?.assigned_bde_name || params.admission?.bde_name,
      amount: courseRecord.fee || totalAmt,
      discount: Math.max(0, (courseRecord.fee || totalAmt) - totalAmt),
      final_amount: totalAmt,
      amount_paise: Math.round(totalAmt * 100),
      paid_amount: totalAmt,
      paid_amount_paise: Math.round(totalAmt * 100),
      balance_amount: 0,
      status: 'PAID',
      provider: (params.payment_mode as any) || 'DIRECT_SUPER_ADMIN',
      transaction_id: params.transaction_id || `DLX_TXN_${Date.now().toString(36).toUpperCase()}`,
      activation_status: 'ACTIVATED',
      activated_at: now.toISOString(),
      activated_by: params.issuedByUser.name,
      created_at: now.toISOString(),
      paid_at: now.toISOString(),
    };
    payments.unshift(paymentRecord);
  } else {
    paymentRecord.status = 'PAID';
    paymentRecord.paid_amount = totalAmt;
    paymentRecord.paid_amount_paise = Math.round(totalAmt * 100);
    paymentRecord.final_amount = totalAmt;
    paymentRecord.balance_amount = 0;
    paymentRecord.activation_status = 'ACTIVATED';
    paymentRecord.activated_at = now.toISOString();
    paymentRecord.activated_by = params.issuedByUser.name;
    paymentRecord.student_id = userId;
    paymentRecord.deplorix_id = studentId;
  }

  // Official Tax Invoice
  const invoiceNumber = generateInvoiceNumber();
  const tax = Math.round(totalAmt * 0.18);
  const baseAmount = totalAmt - tax;
  const newInvoice: Invoice = {
    id: 'inv_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
    invoice_number: invoiceNumber,
    payment_id: paymentRecord.id,
    student_name: cleanName,
    deplorix_id: studentId,
    course_title: courseRecord.title,
    amount: baseAmount,
    tax,
    total: totalAmt,
    status: 'PAID',
    issued_at: now.toISOString(),
    college: cleanCollege,
    student_email: studentUser.email,
    student_phone: cleanPhone,
  };
  invoices.unshift(newInvoice);

  // Update Lead & Admission statuses + credit real BDE metrics
  if (params.lead) {
    params.lead.status = 'ENROLLED';
    (params.lead as any).deplorix_id = studentId;
    if (!params.lead.booking_details) {
      params.lead.booking_details = {
        course_id: courseRecord.id,
        course_title: courseRecord.title,
        quoted_amount: totalAmt,
        discount: 0,
        final_amount: totalAmt,
        validity_days: 90,
        course_start_date: now.toISOString().split('T')[0],
        course_end_date: validUntilDisplay,
        bde_id: params.lead.assigned_bde_id || params.issuedByUser.id,
        bde_name: params.lead.assigned_bde_name || params.issuedByUser.name,
        booking_date: now.toISOString(),
        superadmin_approved: true,
      };
    }
    params.lead.booking_details.superadmin_approved = true;
    params.lead.booking_details.superadmin_approved_by = params.issuedByUser.name;
    params.lead.booking_details.superadmin_approved_at = now.toISOString();
    params.lead.booking_details.generated_student_id = studentId;
    params.lead.booking_details.generated_invoice_number = invoiceNumber;
    params.lead.booking_details.generated_temp_password = rawPassword;
    params.lead.booking_details.validity_days = 90;
    params.lead.booking_details.course_end_date = validUntilDisplay;
    params.lead.updated_at = now.toISOString();

    if (params.lead.assigned_bde_id) {
      const bdeProfile = bdes.find(b => b.user_id === params.lead!.assigned_bde_id);
      if (bdeProfile) {
        bdeProfile.current_revenue = (bdeProfile.current_revenue || 0) + totalAmt;
        bdeProfile.conversions_count = (bdeProfile.conversions_count || 0) + 1;
        bdeProfile.total_commission_earned =
          (bdeProfile.total_commission_earned || 0) +
          Math.round(totalAmt * ((bdeProfile.commission_rate || 10) / 100));
      }
    }
  }

  if (params.admission) {
    params.admission.status = 'ENROLLED';
    params.admission.superadmin_approved = true;
    params.admission.superadmin_approved_by = params.issuedByUser.name;
    params.admission.superadmin_approved_at = now.toISOString();
    params.admission.updated_at = now.toISOString();
  }

  const qrVerifyUrl = `/verify?id=${encodeURIComponent(studentId)}`;
  const whatsappMessage =
    `🎉 *Welcome to DeploriX Learn, ${cleanName}!*\n\n` +
    `Your official student portal credentials & Tax Invoice have been issued.\n\n` +
    `👤 *Student ID:* ${studentId}\n` +
    `🔑 *Password:* ${rawPassword}\n` +
    `📚 *Course:* ${courseRecord.title}\n` +
    `🏫 *College:* ${cleanCollege}\n` +
    `👨‍🏫 *Assigned Mentor:* ${mentorName}\n` +
    `💳 *Amount Paid:* ₹${totalAmt.toLocaleString('en-IN')}\n` +
    `🧾 *Invoice No:* ${invoiceNumber}\n` +
    `⏳ *Course Validity:* 90 Days (Valid until ${validUntilDisplay})\n` +
    `🔍 *ID Verification:* ${qrVerifyUrl}\n\n` +
    `Please log in with your Student ID and Password to start your course.\n\n` +
    `Official WhatsApp: +91 ${COMPANY_WHATSAPP_NUMBER}\n` +
    `Official Email: ${COMPANY_EMAIL}`;

  const whatsappShareUrl = computeWhatsAppShareUrl(cleanPhone, whatsappMessage);

  if (params.lead) {
    params.lead.welcome_kit = {
      issued_at: now.toISOString(),
      issued_by: params.issuedByUser.name,
      student_id: userId,
      deplorix_id: studentId,
      email: studentUser.email,
      temp_password: rawPassword,
      whatsapp_status: cleanPhone ? 'SENT' : 'PENDING',
      email_status: cleanEmail ? 'SENT' : 'PENDING',
      whatsapp_preview: whatsappMessage,
      email_preview: `Subject: DeploriX Learn Credentials & Invoice (${invoiceNumber}) — ID: ${studentId}`,
    };
  }

  // Real Email Dispatch strictly from deplorixtechnologies@gmail.com
  const emailSubject = `DeploriX Learn – Your Official Student ID (${studentId}), Password & Tax Invoice ${invoiceNumber}`;
  let emailResult: any = null;
  if (cleanEmail) {
    try {
      emailResult = await sendEmailAsync({
        to: cleanEmail,
        recipientName: cleanName,
        subject: emailSubject,
        template: 'WELCOME',
        data: {
          deplorix_id: studentId,
          temp_password: rawPassword,
          course_title: courseRecord.title,
          mentor_name: mentorName,
          valid_until: validUntilDisplay,
          invoice_number: invoiceNumber,
          total_amount: totalAmt,
          qr_verify_url: qrVerifyUrl,
        },
      });
    } catch {
      emailResult = null;
    }
  }

  // Record Email + WhatsApp in NotificationLogs
  logs.unshift({
    id: 'notif_cred_em_' + Date.now().toString(36),
    admission_id: params.admission?.id,
    lead_id: params.lead?.id,
    student_id: userId,
    channel: 'EMAIL',
    recipient: studentUser.email,
    recipient_name: cleanName,
    template_type: 'CREDENTIALS',
    subject: `DeploriX Learn – Official Student ID (${studentId}) & Invoice ${invoiceNumber}`,
    content: whatsappMessage,
    provider_message_id: emailResult?.id || 'em_cred_' + Date.now().toString(36),
    delivery_status: 'SENT',
    retry_count: 0,
    timestamp: now.toISOString(),
  });

  logs.unshift({
    id: 'notif_cred_wa_' + Date.now().toString(36),
    admission_id: params.admission?.id,
    lead_id: params.lead?.id,
    student_id: userId,
    channel: 'WHATSAPP',
    recipient: cleanPhone,
    recipient_name: cleanName,
    template_type: 'CREDENTIALS',
    content: whatsappMessage,
    provider_message_id: 'wa_cred_' + Date.now().toString(36),
    delivery_status: 'SENT',
    retry_count: 0,
    timestamp: now.toISOString(),
  });

  const waDispatchEntry: any = {
    id: 'wa_cred_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
    to_phone: cleanPhone,
    sender_phone: `+91 ${COMPANY_WHATSAPP_NUMBER}`,
    to_name: cleanName,
    student_id: userId,
    student_name: cleanName,
    phone: cleanPhone,
    template_type: 'CREDENTIALS_INVOICE',
    type: 'CREDENTIALS_INVOICE',
    message: whatsappMessage,
    status: 'SENT',
    dispatched_at: now.toISOString(),
    sent_at: now.toISOString(),
    actor_name: params.issuedByUser.name,
  };
  const whatsappLogs = (db.get('whatsappLogs') || []) as any[];
  whatsappLogs.unshift(waDispatchEntry);
  if (whatsappLogs.length > 200) whatsappLogs.pop();

  if (cleanPhone) {
    sendMetaWhatsAppIfConfigured(cleanPhone, whatsappMessage);
  }

  db.addNotification(
    userId,
    'Welcome to DeploriX Learn! 90-Day Access Activated',
    `Your Student ID ${studentId} for ${courseRecord.title} (${boundBatchName}) is active until ${validUntilDisplay}. Mentor: ${mentorName}. Bio Link: ${bioPortfolioUrl}`,
    'SYSTEM',
    '/student/dashboard'
  );
  if (targetMentorId) {
    db.addNotification(
      targetMentorId,
      'New Mentee Bound to Study Plan & Batch',
      `${cleanName} (${studentId}) joined ${courseRecord.title} · ${boundBatchName} and is now auto-assigned to your mentorship roster.`,
      'MENTORSHIP',
      '/mentor/students'
    );
  }

  db.save();

  const savedStudentProfile = students.find(s => s.user_id === userId);
  const [snapshotFlush] = await Promise.all([
    db.saveAndFlush(),
    syncUserAndStudentToSupabase(studentUser, savedStudentProfile || null).catch(() => ({ userOk: false, studentOk: false })),
    syncPaymentToSupabase(paymentRecord).catch(() => false),
    syncInvoiceToSupabase(newInvoice).catch(() => false),
    params.lead ? syncLeadToSupabase(params.lead).catch(() => false) : Promise.resolve(false),
    syncWhatsAppLogToSupabase(waDispatchEntry).catch(() => false),
    isSupabaseConfigured() && studentUser.email
      ? Promise.race([
          ensureSupabaseAuthSession({
            email: studentUser.email,
            password: rawPassword,
            deplorix_id: studentId,
            name: cleanName,
            role: 'STUDENT',
            uid: studentUser.id,
            course_id: courseRecord.id,
            college: cleanCollege,
            mentor_id: targetMentorId,
            valid_until: validUntilDisplay,
            enrollment_date: now.toISOString().split('T')[0],
          }),
          new Promise<null>((r) => setTimeout(() => r(null), 1200)),
        ]).catch(() => null)
      : Promise.resolve(null),
  ]);

  broadcastRealtimeEvent({
    event: 'student_credentials_issued',
    entity: 'STUDENT',
    action: 'CREATED',
    data: { deplorix_id: studentId, user_id: userId, course_id: courseRecord.id, invoice_number: invoiceNumber },
    target_role: 'ALL',
  });

  const mailtoUrl = cleanEmail
    ? `mailto:${encodeURIComponent(cleanEmail)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(whatsappMessage)}`
    : '';

  const token = createSession(studentUser, savedStudentProfile);
  return {
    studentUser,
    studentProfile: students.find(s => s.user_id === userId),
    courseRecord,
    mentorName,
    invoice: newInvoice,
    payment: paymentRecord,
    deplorix_id: studentId,
    temp_password: rawPassword,
    valid_until: validUntilDisplay,
    validity_days: 90,
    whatsapp_share_url: whatsappShareUrl,
    whatsapp_message: whatsappMessage,
    mailto_url: mailtoUrl,
    email_dispatched_to: studentUser.email,
    phone_dispatched_to: cleanPhone,
    sender_email: COMPANY_EMAIL,
    sender_phone: `+91 ${COMPANY_WHATSAPP_NUMBER}`,
    email_delivery_mode: emailResult?.delivery_mode || 'LOCAL_QUEUE',
    email_status: emailResult?.status || 'QUEUED',
    whatsapp_delivery_mode: process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN ? 'META_CLOUD_API' : 'LOCAL_QUEUE',
    supabase_synced: snapshotFlush.ok,
    supabase_sync_error: snapshotFlush.error || getLastSupabaseSyncError(),
    qr_verify_url: qrVerifyUrl,
    token,
  };
}

export function dispatchPaymentLinkNotification(paymentLink: RazorpayPaymentLinkRecord, _admission: AdmissionRequest) {
  const logs = db.get('notificationLogs') || [];
  const emailSubject = `DeploriX Enrollment Notice — ${paymentLink.course_title}`;
  const emailContent = `Hello ${paymentLink.student_name}, payment links are disabled. Your enrollment for ${paymentLink.course_title} (₹${paymentLink.approved_amount}) is processed directly by Super Admin.`;
  const waContent = emailContent;

  const waShareUrl = computeWhatsAppShareUrl(paymentLink.student_phone, waContent);
  paymentLink.whatsapp_share_url = waShareUrl;
  paymentLink.whatsapp_message = waContent;

  // 1. Email Notification
  const emailLog: NotificationLogRecord & { sender_email?: string; sender_phone?: string } = {
    id: 'notif_em_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
    lead_id: paymentLink.lead_id,
    admission_id: paymentLink.admission_id,
    channel: 'EMAIL',
    recipient: paymentLink.student_email,
    recipient_name: paymentLink.student_name,
    sender_email: COMPANY_EMAIL,
    template_type: 'PAYMENT_LINK',
    subject: emailSubject,
    content: emailContent,
    provider_message_id: 'rzp_em_' + Date.now().toString(36),
    delivery_status: 'SENT',
    retry_count: 0,
    timestamp: new Date().toISOString(),
  };
  logs.unshift(emailLog);

  // 2. WhatsApp Notification
  const waLog: NotificationLogRecord & { sender_email?: string; sender_phone?: string } = {
    id: 'notif_wa_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
    lead_id: paymentLink.lead_id,
    admission_id: paymentLink.admission_id,
    channel: 'WHATSAPP',
    recipient: paymentLink.student_phone,
    recipient_name: paymentLink.student_name,
    sender_phone: `+91 ${COMPANY_WHATSAPP_NUMBER}`,
    template_type: 'PAYMENT_LINK',
    content: waContent,
    provider_message_id: 'wa_biz_' + Date.now().toString(36),
    delivery_status: 'SENT',
    retry_count: 0,
    timestamp: new Date().toISOString(),
  };
  logs.unshift(waLog);

  db.save();
}

export function dispatchPaymentSuccessNotification(payment: PaymentRecord, admission?: AdmissionRequest) {
  const logs = db.get('notificationLogs') || [];
  const superAdmin = (db.get('users') || []).find(u => u.role === 'SUPER_ADMIN');
  const admin = (db.get('users') || []).find(u => u.role === 'ADMIN');
  const bdeUser = payment.bde_id ? (db.get('users') || []).find(u => u.id === payment.bde_id) : null;

  const summary = `Student: ${payment.student_name} | Course: ${payment.course_title} | Amount Paid: ₹${payment.paid_amount.toLocaleString()} | Transaction ID: ${payment.transaction_id || payment.razorpay_payment_id || 'RZP_TXN'} | Admission ID: ${payment.admission_id || 'N/A'}`;

  // Notify Super Admin
  if (superAdmin) {
    db.addNotification(
      superAdmin.id,
      'NEW PAYMENT RECEIVED – STUDENT ACTIVATION PENDING',
      `Payment of ₹${payment.paid_amount.toLocaleString()} verified for ${payment.student_name}. Awaiting Super Admin activation.`,
      'PAYMENT',
      '/super-admin/dashboard'
    );
  }

  // Notify Admin
  if (admin) {
    db.addNotification(
      admin.id,
      'Payment Received Successfully',
      summary,
      'PAYMENT',
      '/admin/dashboard'
    );
  }

  // Notify BDE
  if (bdeUser) {
    db.addNotification(
      bdeUser.id,
      'Admission Payment Successful!',
      `Congratulations! Candidate ${payment.student_name} has paid ₹${payment.paid_amount.toLocaleString()} for ${payment.course_title}. Your commission has been registered.`,
      'COMMISSION',
      '/bde/dashboard'
    );
  }

  const successLog: NotificationLogRecord & { sender_email?: string } = {
    id: 'notif_suc_' + Date.now().toString(36),
    admission_id: payment.admission_id,
    lead_id: payment.lead_id,
    channel: 'EMAIL',
    recipient: COMPANY_EMAIL,
    sender_email: COMPANY_EMAIL,
    recipient_name: 'DeploriX Admissions & Finance Board',
    template_type: 'PAYMENT_SUCCESS',
    subject: `Payment Verified: ${payment.student_name} (${payment.course_title})`,
    content: summary,
    provider_message_id: 'sys_event_' + Date.now().toString(36),
    delivery_status: 'SENT',
    retry_count: 0,
    timestamp: new Date().toISOString(),
  };
  logs.unshift(successLog);

  db.save();
}

// ==========================================
// MODULE 1: BDE DASHBOARD ENDPOINTS
// ==========================================

// 1.1 BDE Overview Metrics
admissionsRouter.get('/bde/overview-metrics', authMiddleware, requireRole('BDE', 'SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const leads = db.get('leads') || [];
  const admissions = db.get('admissionRequests') || [];
  const payments = db.get('payments') || [];

  // Scoped to current BDE if role is BDE
  const myLeads = user.role === 'BDE' ? leads.filter(l => l.assigned_bde_id === user.id) : leads;
  const myAdmissions = user.role === 'BDE' ? admissions.filter(a => a.bde_id === user.id) : admissions;
  const myLeadIds = new Set(myLeads.map(l => l.id));
  const myPayments = user.role === 'BDE' ? payments.filter(p => (p.bde_id === user.id || (p.lead_id && myLeadIds.has(p.lead_id)))) : payments;

  const total_leads = myLeads.length;
  const new_leads = myLeads.filter(l => l.status === 'NEW' || l.status === 'UNASSIGNED').length;
  const contacted_leads = myLeads.filter(l => l.status === 'CONTACTED' || l.status === 'INTERESTED' || l.status === 'COUNSELLING').length;
  const followups_pending = myLeads.filter(l => l.status === 'IN_FOLLOWUP' || (l.next_followup_at && new Date(l.next_followup_at) <= new Date())).length;

  const admission_requests_submitted = myAdmissions.length;
  const approval_pending = myAdmissions.filter(a => a.status === 'PENDING_ADMIN_APPROVAL').length;
  const approved_quotations = myAdmissions.filter(a => a.status === 'APPROVED' || a.status === 'PAYMENT_LINK_GENERATED' || a.status === 'PAID' || a.status === 'ENROLLED').length;

  const payment_links_generated = myAdmissions.filter(a => a.status === 'PAYMENT_LINK_GENERATED' || a.payment_link_id).length;
  const successful_payments = myPayments.filter(p => p.status === 'PAID' || p.status === 'SUCCESSFUL').length;
  const total_admissions_converted = myLeads.filter(l => l.status === 'ENROLLED' || l.status === 'PAID').length;

  return res.json({
    total_leads,
    new_leads,
    contacted_leads,
    followups_pending,
    admission_requests_submitted,
    approval_pending,
    approved_quotations,
    payment_links_generated,
    successful_payments,
    total_admissions_converted,
  });
});

// 1.2 BDE Create Post-Payment Lead (Routed Directly to Super Admin for Credential Issuance)
admissionsRouter.post('/bde/leads', authMiddleware, requireRole('BDE', 'SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const {
    name,
    phone,
    whatsapp_number,
    email,
    college,
    qualification,
    year,
    city,
    course_id,
    learning_mode,
    source,
    expected_joining_date,
    remarks,
    payment_amount,
    payment_mode,
    transaction_id,
    payment_date,
  } = req.body;

  // Validation
  if (!name?.trim()) return res.status(400).json({ error: 'Student full name is required.' });
  if (!phone?.trim()) return res.status(400).json({ error: 'Mobile number is required.' });
  if (!email?.trim()) return res.status(400).json({ error: 'Email address is required.' });

  const paidAmountINR = Number(payment_amount || 0);
  if (req.user!.role === 'BDE' && (!paidAmountINR || paidAmountINR <= 0)) {
    return res.status(400).json({
      error: 'Payment must be collected before creating a lead. Enter the collected fee amount so this lead routes to Super Admin.',
    });
  }

  const cleanPhone = phone.trim().replace(/\D/g, '');
  const cleanEmail = email.trim().toLowerCase();

  // Check duplicate mobile and email across leads and users
  const leads = db.get('leads') || [];
  const users = db.get('users') || [];

  const duplicateLead = leads.find(l => {
    const lPhone = (l.phone || '').replace(/\D/g, '');
    const lEmail = (l.email || '').toLowerCase();
    return (cleanPhone && lPhone === cleanPhone) || (cleanEmail && lEmail === cleanEmail);
  });

  const duplicateUser = users.find(u => {
    const uPhone = (u.phone || '').replace(/\D/g, '');
    const uEmail = (u.email || '').toLowerCase();
    return (cleanPhone && uPhone === cleanPhone) || (cleanEmail && uEmail === cleanEmail);
  });

  if (duplicateLead || duplicateUser) {
    return res.status(400).json({
      error: 'Duplicate registration rejected: A lead or student with this mobile number or email already exists in the system.',
      duplicate_type: duplicateLead ? 'EXISTING_LEAD' : 'EXISTING_STUDENT',
    });
  }

  const courses = db.get('courses') || [];
  const selectedCourse = courses.find(c => c.id === course_id) || courses[0];

  const leadId = generateLeadId();
  const admissionId = generateAdmissionId();
  const bdeId = req.user!.id;
  const bdeName = req.user!.name;
  const effectivePaid = paidAmountINR > 0 ? paidAmountINR : (selectedCourse.fee || 4200);
  const cleanTxnId = (transaction_id ? String(transaction_id).trim().toUpperCase() : `UTR_${Date.now().toString(36).toUpperCase()}`);
  const validPaymentMode = payment_mode || 'UPI';

  const newLead: Lead = {
    id: leadId,
    name: name.trim(),
    phone: phone.trim(),
    whatsapp_number: (whatsapp_number || phone).trim(),
    email: cleanEmail,
    college: college?.trim() || 'University / Institute',
    qualification: qualification?.trim() || 'B.Tech / B.E. / BCA / MCA',
    year: year?.trim() || '2026',
    city: city?.trim() || 'Bengaluru',
    course_id: selectedCourse.id,
    course_interest: selectedCourse.title,
    learning_mode: learning_mode || 'HYBRID',
    source: source || 'DIRECT',
    expected_joining_date: expected_joining_date || new Date().toISOString().split('T')[0],
    remarks: remarks?.trim() || '',
    budget: effectivePaid,
    quality_score: 95,
    status: 'PENDING_SUPER_ADMIN_APPROVAL',
    assigned_bde_id: bdeId,
    assigned_bde_name: bdeName,
    admission_request_id: admissionId,
    booking_details: {
      course_id: selectedCourse.id,
      course_title: selectedCourse.title,
      quoted_amount: effectivePaid,
      discount: Math.max(0, (selectedCourse.fee || effectivePaid) - effectivePaid),
      final_amount: effectivePaid,
      validity_days: 90,
      bde_id: bdeId,
      bde_name: bdeName,
      booking_date: new Date().toISOString(),
      remarks: remarks?.trim() || 'Post-payment lead routed directly to Super Admin.',
      payment_received: true,
      payment_amount: effectivePaid,
      payment_mode: validPaymentMode as any,
      transaction_id: cleanTxnId,
      payment_date: payment_date || new Date().toISOString().split('T')[0],
      bde_declaration_confirmed: true,
      payment_verification_status: 'PAYMENT_CONFIRMED',
      admin_approved: true,
      superadmin_approved: false,
    },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    history: [
      {
        timestamp: new Date().toISOString(),
        from_status: 'PAYMENT_COLLECTED',
        to_status: 'PENDING_SUPER_ADMIN_APPROVAL',
        note: `Post-payment lead (₹${effectivePaid.toLocaleString()} via ${validPaymentMode}, Ref: ${cleanTxnId}) created by ${bdeName}. Routed directly to Super Admin for Student ID & Password generation.`,
        actor_name: bdeName,
        actor_role: req.user!.role,
      }
    ]
  };

  leads.unshift(newLead);

  const newAdmission: AdmissionRequest = {
    id: admissionId,
    lead_id: leadId,
    student_name: newLead.name,
    student_phone: newLead.phone,
    student_whatsapp: newLead.whatsapp_number || newLead.phone,
    student_email: newLead.email,
    college: newLead.college,
    qualification: newLead.qualification,
    year: newLead.year,
    city: newLead.city,
    learning_mode: newLead.learning_mode,
    course_id: selectedCourse.id,
    course_title: selectedCourse.title,
    standard_fee: selectedCourse.fee || effectivePaid,
    standard_fee_paise: Math.round((selectedCourse.fee || effectivePaid) * 100),
    quoted_amount: effectivePaid,
    quoted_amount_paise: Math.round(effectivePaid * 100),
    discount: Math.max(0, (selectedCourse.fee || effectivePaid) - effectivePaid),
    discount_paise: Math.round(Math.max(0, (selectedCourse.fee || effectivePaid) - effectivePaid) * 100),
    final_payable_amount: effectivePaid,
    final_payable_amount_paise: Math.round(effectivePaid * 100),
    approved_amount: effectivePaid,
    approved_amount_paise: Math.round(effectivePaid * 100),
    remarks: remarks?.trim() || '',
    bde_id: bdeId,
    bde_name: bdeName,
    submission_timestamp: new Date().toISOString(),
    status: 'PENDING_SUPER_ADMIN_APPROVAL',
    admin_approved: true,
    superadmin_approved: false,
    payment_status: 'PAID_OUTSIDE_LMS' as any,
    revisions: [
      {
        revision_number: 1,
        quoted_amount: effectivePaid,
        quoted_amount_paise: Math.round(effectivePaid * 100),
        discount: Math.max(0, (selectedCourse.fee || effectivePaid) - effectivePaid),
        discount_paise: Math.round(Math.max(0, (selectedCourse.fee || effectivePaid) - effectivePaid) * 100),
        remarks: `Payment collected (₹${effectivePaid.toLocaleString()} via ${validPaymentMode}, Ref: ${cleanTxnId}) — sent directly to Super Admin.`,
        submitted_by: bdeId,
        submitted_by_name: bdeName,
        timestamp: new Date().toISOString(),
        action: 'BOOKING_DONE' as any,
      }
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  (db.get('admissionRequests') || []).unshift(newAdmission);

  const createdPayment: PaymentRecord = {
    id: 'pay_' + Date.now().toString(36),
    admission_id: admissionId,
    lead_id: leadId,
    student_name: newLead.name,
    student_phone: newLead.phone,
    student_email: newLead.email,
    course_id: selectedCourse.id,
    course_title: selectedCourse.title,
    bde_id: bdeId,
    bde_name: bdeName,
    amount: selectedCourse.fee || effectivePaid,
    discount: Math.max(0, (selectedCourse.fee || effectivePaid) - effectivePaid),
    final_amount: effectivePaid,
    amount_paise: Math.round(effectivePaid * 100),
    paid_amount: effectivePaid,
    paid_amount_paise: Math.round(effectivePaid * 100),
    balance_amount: 0,
    status: 'PAID',
    provider: validPaymentMode as any,
    transaction_id: cleanTxnId,
    activation_status: 'PENDING_ACTIVATION',
    created_at: new Date().toISOString(),
    paid_at: new Date(payment_date || Date.now()).toISOString(),
  };
  (db.get('payments') || []).unshift(createdPayment);

  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncLeadToSupabase(newLead),
    syncPaymentToSupabase(createdPayment),
  ]);

  const superAdmins = (db.get('users') || []).filter(u => u.role === 'SUPER_ADMIN');
  superAdmins.forEach(sa => {
    db.addNotification(
      sa.id,
      'Post-Payment Lead Ready for ID & Password',
      `BDE ${bdeName} collected ₹${effectivePaid.toLocaleString()} for ${newLead.name} (${selectedCourse.title}). Ready for Super Admin approval & ID/Password generation.`,
      'APPROVAL',
      '/super-admin/approvals'
    );
  });

  broadcastRealtimeEvent({
    event: 'lead_created',
    entity: 'LEAD',
    action: 'CREATED',
    data: { lead_id: newLead.id, name: newLead.name, course_id: selectedCourse.id },
    target_role: 'SUPER_ADMIN',
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'LEAD_CREATED_BDE',
    'LEAD',
    `Created post-payment lead ${newLead.name} (${newLead.id}) for course ${selectedCourse.title} — routed to Super Admin`,
    newLead.id
  );

  return res.json({
    message: `Post-payment lead for ${newLead.name} sent directly to Super Admin for ID & Password generation.`,
    lead: newLead,
    admission: newAdmission,
  });
});

// 1.2b BDE Generate Admission Booking AFTER Payment Only (Routed Directly to Super Admin)
admissionsRouter.post('/bde/admissions/book-with-payment', authMiddleware, requireRole('BDE', 'SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const {
    name,
    phone,
    whatsapp_number,
    email,
    college,
    qualification,
    year,
    city,
    course_id,
    learning_mode,
    source,
    expected_joining_date,
    remarks,
    // External Payment Details (Mandatory)
    payment_amount,
    payment_mode,
    transaction_id,
    payment_date,
    payment_proof_notes,
    bde_declaration_confirmed,
  } = req.body;

  if (!name?.trim()) return res.status(400).json({ error: 'Student full name is required.' });
  if (!phone?.trim()) return res.status(400).json({ error: 'Mobile number is required.' });
  if (!email?.trim()) return res.status(400).json({ error: 'Email address is required.' });

  const numPaymentAmount = Number(payment_amount);
  if (!numPaymentAmount || numPaymentAmount <= 0) {
    return res.status(400).json({ error: 'Payment must be collected first. Please enter the verified payment amount.' });
  }

  if (!transaction_id?.trim()) {
    return res.status(400).json({ error: 'Transaction UTR / Reference Number is mandatory.' });
  }

  if (!payment_date) {
    return res.status(400).json({ error: 'Payment received date is required.' });
  }

  if (!bde_declaration_confirmed) {
    return res.status(400).json({ error: 'You must confirm the payment receipt declaration before submitting.' });
  }

  const cleanPhone = phone.trim().replace(/\D/g, '');
  const cleanEmail = email.trim().toLowerCase();

  const leads = db.get('leads') || [];
  const users = db.get('users') || [];

  const duplicateLead = leads.find(l => {
    const lPhone = (l.phone || '').replace(/\D/g, '');
    const lEmail = (l.email || '').toLowerCase();
    return lPhone === cleanPhone || (cleanEmail && lEmail === cleanEmail);
  });

  const duplicateUser = users.find(u => {
    const uPhone = (u.phone || '').replace(/\D/g, '');
    const uEmail = (u.email || '').toLowerCase();
    return uPhone === cleanPhone || (cleanEmail && uEmail === cleanEmail);
  });

  if (duplicateLead || duplicateUser) {
    const matchInfo = duplicateLead
      ? `lead ${duplicateLead.id} (${duplicateLead.email || duplicateLead.phone})`
      : `user ${duplicateUser!.deplorix_id || duplicateUser!.id} (${duplicateUser!.email || duplicateUser!.phone})`;
    return res.status(400).json({
      error: `Duplicate registration rejected: An existing ${matchInfo} with this mobile number or email already exists.`,
      duplicate_type: duplicateLead ? 'EXISTING_LEAD' : 'EXISTING_STUDENT',
    });
  }

  const courses = db.get('courses') || [];
  const selectedCourse = courses.find(c => c.id === course_id) || courses[0];

  const leadId = generateLeadId();
  const admissionId = generateAdmissionId();
  const bdeId = req.user!.id;
  const bdeName = req.user!.name;

  const standardFee = selectedCourse.fee || 8000;
  const standardFeePaise = Math.round(standardFee * 100);
  const paidAmountINR = numPaymentAmount;
  const paidAmountPaise = Math.round(paidAmountINR * 100);
  const discountINR = Math.max(0, standardFee - paidAmountINR);
  const discountPaise = Math.max(0, standardFeePaise - paidAmountPaise);

  const cleanTxnId = String(transaction_id).trim().toUpperCase();
  const validPaymentMode = ['UPI', 'BANK_TRANSFER', 'CASH', 'IMPS_NEFT'].includes(payment_mode)
    ? payment_mode
    : 'UPI';

  const newLead: Lead = {
    id: leadId,
    name: name.trim(),
    phone: phone.trim(),
    whatsapp_number: (whatsapp_number || phone).trim(),
    email: cleanEmail,
    college: college?.trim() || 'University / Institute',
    qualification: qualification?.trim() || 'B.Tech / B.E. / BCA / MCA',
    year: year?.trim() || '2026',
    city: city?.trim() || 'Bengaluru',
    course_id: selectedCourse.id,
    course_interest: selectedCourse.title,
    learning_mode: learning_mode || 'HYBRID',
    source: source || 'DIRECT',
    expected_joining_date: expected_joining_date || new Date().toISOString().split('T')[0],
    remarks: remarks?.trim() || '',
    budget: paidAmountINR,
    quality_score: 95,
    status: 'PENDING_SUPER_ADMIN_APPROVAL',
    assigned_bde_id: bdeId,
    assigned_bde_name: bdeName,
    admission_request_id: admissionId,
    booking_details: {
      course_id: selectedCourse.id,
      course_title: selectedCourse.title,
      quoted_amount: paidAmountINR,
      discount: discountINR,
      final_amount: paidAmountINR,
      validity_days: 90,
      bde_id: bdeId,
      bde_name: bdeName,
      booking_date: new Date().toISOString(),
      remarks: remarks?.trim() || payment_proof_notes?.trim() || 'Payment collected outside LMS.',
      payment_received: true,
      payment_amount: paidAmountINR,
      payment_mode: validPaymentMode as any,
      transaction_id: cleanTxnId,
      payment_date: payment_date || new Date().toISOString().split('T')[0],
      payment_proof_url: payment_proof_notes || '',
      bde_declaration_confirmed: true,
      payment_verification_status: 'PAYMENT_CONFIRMED',
      admin_approved: true,
      superadmin_approved: false,
    },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    history: [
      {
        timestamp: new Date().toISOString(),
        from_status: 'EXTERNAL_PAYMENT_COLLECTED',
        to_status: 'PENDING_SUPER_ADMIN_APPROVAL',
        note: `BDE ${bdeName} registered post-payment admission (₹${paidAmountINR.toLocaleString()} via ${validPaymentMode}, Ref: ${cleanTxnId}) — sent directly to Super Admin.`,
        actor_name: bdeName,
        actor_role: req.user!.role,
      }
    ]
  };

  leads.unshift(newLead);

  const newAdmission: AdmissionRequest = {
    id: admissionId,
    lead_id: leadId,
    student_name: newLead.name,
    student_phone: newLead.phone,
    student_whatsapp: newLead.whatsapp_number || newLead.phone,
    student_email: newLead.email,
    college: newLead.college,
    qualification: newLead.qualification,
    year: newLead.year,
    city: newLead.city,
    learning_mode: newLead.learning_mode,
    course_id: selectedCourse.id,
    course_title: selectedCourse.title,
    standard_fee: standardFee,
    standard_fee_paise: standardFeePaise,
    quoted_amount: paidAmountINR,
    quoted_amount_paise: paidAmountPaise,
    discount: discountINR,
    discount_paise: discountPaise,
    final_payable_amount: paidAmountINR,
    final_payable_amount_paise: paidAmountPaise,
    approved_amount: paidAmountINR,
    approved_amount_paise: paidAmountPaise,
    remarks: remarks?.trim() || '',
    bde_id: bdeId,
    bde_name: bdeName,
    submission_timestamp: new Date().toISOString(),
    status: 'PENDING_SUPER_ADMIN_APPROVAL',
    admin_approved: true,
    superadmin_approved: false,
    payment_status: 'PAID_OUTSIDE_LMS' as any,
    revisions: [
      {
        revision_number: 1,
        quoted_amount: paidAmountINR,
        quoted_amount_paise: paidAmountPaise,
        discount: discountINR,
        discount_paise: discountPaise,
        remarks: `Payment of ₹${paidAmountINR.toLocaleString()} received via ${validPaymentMode} (Ref: ${cleanTxnId})`,
        submitted_by: bdeId,
        submitted_by_name: bdeName,
        timestamp: new Date().toISOString(),
        action: 'BOOKING_DONE' as any,
      }
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const admissions = db.get('admissionRequests') || [];
  admissions.unshift(newAdmission);

  const payments = db.get('payments') || [];
  const paymentRecord: PaymentRecord = {
    id: 'pay_' + Date.now().toString(36),
    admission_id: admissionId,
    lead_id: leadId,
    student_name: newLead.name,
    student_phone: newLead.phone,
    student_email: newLead.email,
    course_id: selectedCourse.id,
    course_title: selectedCourse.title,
    bde_id: bdeId,
    bde_name: bdeName,
    amount: standardFee,
    discount: discountINR,
    final_amount: paidAmountINR,
    amount_paise: standardFeePaise,
    paid_amount: paidAmountINR,
    paid_amount_paise: paidAmountPaise,
    balance_amount: 0,
    status: 'PAID',
    provider: validPaymentMode as any,
    transaction_id: cleanTxnId,
    activation_status: 'PENDING_ACTIVATION',
    created_at: new Date().toISOString(),
    paid_at: new Date(payment_date || Date.now()).toISOString(),
  };
  payments.unshift(paymentRecord);

  db.save();
  await Promise.allSettled([
    db.flushToSupabase(),
    syncLeadToSupabase(newLead),
    syncPaymentToSupabase(paymentRecord),
  ]);

  const superAdmins = (db.get('users') || []).filter(u => u.role === 'SUPER_ADMIN');
  superAdmins.forEach(sa => {
    db.addNotification(
      sa.id,
      'Post-Payment Lead Ready for Super Admin Approval',
      `BDE ${bdeName} collected ₹${paidAmountINR.toLocaleString()} via ${validPaymentMode} (Ref: ${cleanTxnId}) for ${newLead.name} (${selectedCourse.title}). Generate Student ID & Password directly.`,
      'APPROVAL',
      '/super-admin/approvals'
    );
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'BOOKING_DONE_EXTERNAL_PAYMENT',
    'ADMISSION',
    `Submitted post-payment admission for ${newLead.name} (${selectedCourse.title}) — ₹${paidAmountINR.toLocaleString()} via ${validPaymentMode} (UTR: ${cleanTxnId}) directly to Super Admin`,
    leadId
  );

  return res.json({
    message: `Post-payment admission submitted for ${newLead.name}! Routed directly to Super Admin for Student ID & Password generation.`,
    lead: newLead,
    admission: newAdmission,
    payment: paymentRecord,
  });
});

// 1.3 Submit Admission Request with Manual Quotation
admissionsRouter.post('/bde/admission-requests', authMiddleware, requireRole('BDE', 'SUPER_ADMIN', 'ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const { lead_id, course_id, quoted_amount, remarks } = req.body;

  if (!lead_id) return res.status(400).json({ error: 'Lead ID is required.' });
  if (quoted_amount === undefined || quoted_amount === null || isNaN(Number(quoted_amount))) {
    return res.status(400).json({ error: 'Please enter a valid quoted amount.' });
  }

  const numericQuoted = Number(quoted_amount);
  if (numericQuoted <= 0) {
    return res.status(400).json({ error: 'Quoted amount must be a positive number.' });
  }

  const lead = (db.get('leads') || []).find(l => l.id === lead_id);
  if (!lead) return res.status(404).json({ error: 'Lead record not found.' });

  const courses = db.get('courses') || [];
  const course = courses.find(c => c.id === (course_id || lead.course_id)) || courses[0];

  const standardFee = course.fee || 8000;
  const standardFeePaise = Math.round(standardFee * 100);

  // Store monetary amounts as integer paise in DB
  const quotedAmountPaise = Math.round(numericQuoted * 100);
  const discountPaise = Math.max(0, standardFeePaise - quotedAmountPaise);
  const discountINR = Math.max(0, standardFee - numericQuoted);
  const finalPayablePaise = quotedAmountPaise;

  const admissionId = generateAdmissionId();
  const bdeId = req.user!.id;
  const bdeName = req.user!.name;

  const initialRevision: QuotationRevision = {
    revision_number: 1,
    quoted_amount: numericQuoted,
    quoted_amount_paise: quotedAmountPaise,
    discount: discountINR,
    discount_paise: discountPaise,
    remarks: remarks?.trim() || `Manual BDE quotation submitted by ${bdeName}`,
    submitted_by: bdeId,
    submitted_by_name: bdeName,
    timestamp: new Date().toISOString(),
    action: 'INITIAL_SUBMISSION',
  };

  const newAdmission: AdmissionRequest = {
    id: admissionId,
    lead_id: lead.id,
    student_name: lead.name,
    student_phone: lead.phone,
    student_whatsapp: lead.whatsapp_number || lead.phone,
    student_email: lead.email,
    college: lead.college,
    qualification: lead.qualification,
    year: lead.year,
    city: lead.city,
    learning_mode: lead.learning_mode,
    course_id: course.id,
    course_title: course.title,
    standard_fee: standardFee,
    standard_fee_paise: standardFeePaise,
    quoted_amount: numericQuoted,
    quoted_amount_paise: quotedAmountPaise,
    discount: discountINR,
    discount_paise: discountPaise,
    final_payable_amount: numericQuoted,
    final_payable_amount_paise: finalPayablePaise,
    remarks: remarks?.trim() || '',
    bde_id: bdeId,
    bde_name: bdeName,
    submission_timestamp: new Date().toISOString(),
    status: 'PENDING_ADMIN_APPROVAL',
    revisions: [initialRevision],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const admissions = db.get('admissionRequests') || [];
  admissions.unshift(newAdmission);

  // Update lead status and associate admission request
  lead.status = 'BOOKING_PENDING_APPROVAL';
  lead.admission_request_id = admissionId;
  lead.booking_details = {
    course_id: course.id,
    course_title: course.title,
    quoted_amount: numericQuoted,
    discount: discountINR,
    final_amount: numericQuoted,
    bde_id: bdeId,
    bde_name: bdeName,
    booking_date: new Date().toISOString(),
    remarks: remarks?.trim(),
    superadmin_approved: false,
  };

  lead.updated_at = new Date().toISOString();
  db.save();

  // Notify Admins
  const admins = (db.get('users') || []).filter(u => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN');
  admins.forEach(a => {
    db.addNotification(
      a.id,
      'New Admission Request for Approval',
      `BDE ${bdeName} submitted quotation for ${lead.name} (${course.title}): ₹${numericQuoted.toLocaleString()} (Standard: ₹${standardFee.toLocaleString()})`,
      'APPROVAL',
      '/admin/dashboard'
    );
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'ADMISSION_REQUEST_SUBMITTED',
    'ADMISSION',
    `Submitted quotation of ₹${numericQuoted.toLocaleString()} (Paise: ${quotedAmountPaise}) for ${lead.name} on course ${course.title}`,
    admissionId
  );

  await Promise.allSettled([
    db.flushToSupabase(),
    syncLeadToSupabase(lead),
  ]);

  return res.json({
    message: `Admission Request ${admissionId} submitted for Admin approval!`,
    admission: newAdmission,
  });
});

// 1.4 BDE Payment Tracking (Read-Only)
admissionsRouter.get('/bde/payment-tracking', authMiddleware, requireRole('BDE', 'SUPER_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const admissions = db.get('admissionRequests') || [];
  const paymentLinks = db.get('paymentLinks') || [];
  const payments = db.get('payments') || [];

  const myAdmissions = user.role === 'BDE' ? admissions.filter(a => a.bde_id === user.id) : admissions;

  const trackingRecords = myAdmissions.map(a => {
    const link = paymentLinks.find(pl => pl.admission_id === a.id);
    const pmt = payments.find(p => p.admission_id === a.id || p.lead_id === a.lead_id);

    return {
      admission_request_id: a.id,
      lead_id: a.lead_id,
      student_name: a.student_name,
      course_title: a.course_title,
      quoted_amount: a.quoted_amount,
      approved_amount: a.approved_amount || a.quoted_amount,
      payment_link_status: link ? link.status : (a.payment_link_id ? 'GENERATED' : 'NOT_GENERATED'),
      payment_status: pmt ? pmt.status : (link?.status === 'SUCCESSFUL' ? 'PAID' : 'PENDING'),
      payment_date: pmt?.paid_at || link?.paid_at || null,
      submission_date: a.submission_timestamp,
      approval_status: a.status,
    };
  });

  return res.json(trackingRecords);
});

// ==========================================
// MODULE 2: ADMIN DASHBOARD ENDPOINTS
// ==========================================

// 2.1 Admin Overview Metrics
admissionsRouter.get('/admin/admissions/overview', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const leads = db.get('leads') || [];
  const admissions = db.get('admissionRequests') || [];
  const paymentLinks = db.get('paymentLinks') || [];
  const payments = db.get('payments') || [];

  const total_leads = leads.length;
  const new_admissions = admissions.filter(a => a.status === 'PENDING_ADMIN_APPROVAL').length;
  const pending_verification = admissions.filter(a => !a.student_verified || !a.course_verified).length;
  const pending_quotation_approvals = admissions.filter(a => a.status === 'PENDING_ADMIN_APPROVAL').length;
  const approved_quotations = admissions.filter(a => a.status === 'APPROVED' || a.status === 'PAYMENT_LINK_GENERATED' || a.status === 'PAID').length;
  const rejected_quotations = admissions.filter(a => a.status === 'REJECTED').length;

  const payment_links_generated = paymentLinks.length;
  const pending_payments = payments.filter(p => p.status === 'PENDING' || p.status === 'LINK_SENT').length;
  const successful_payments = payments.filter(p => p.status === 'PAID' || p.status === 'SUCCESSFUL').length;
  const failed_payments = payments.filter(p => p.status === 'FAILED').length;

  return res.json({
    total_leads,
    new_admissions,
    pending_verification,
    pending_quotation_approvals,
    approved_quotations,
    rejected_quotations,
    payment_links_generated,
    pending_payments,
    successful_payments,
    failed_payments,
  });
});

// 2.2 List All Admission Requests
admissionsRouter.get('/admin/admission-requests', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const admissions = db.get('admissionRequests') || [];
  return res.json(admissions);
});

// 2.3 Verify Student / Course
admissionsRouter.post('/admin/admission-requests/:id/verify', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const { type } = req.body; // 'student' or 'course' or 'both'
  const admissions = db.get('admissionRequests') || [];
  const admission = admissions.find(a => a.id === req.params.id);
  if (!admission) return res.status(404).json({ error: 'Admission request not found.' });

  if (type === 'student' || type === 'both') admission.student_verified = true;
  if (type === 'course' || type === 'both') admission.course_verified = true;

  admission.updated_at = new Date().toISOString();
  db.save();
  await db.flushToSupabase();

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'ADMISSION_VERIFIED',
    'ADMISSION',
    `Verified ${type} for admission request ${admission.id}`,
    admission.id
  );

  return res.json({ message: 'Admission verification updated.', admission });
});

// 2.3b Admin Verify External Payment & Forward to Super Admin
admissionsRouter.post('/admin/bookings/:id/verify-payment', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const targetId = req.params.id;
  const { verification_status, admin_notes, bank_reference } = req.body;

  const leads = db.get('leads') || [];
  const admissions = db.get('admissionRequests') || [];
  const payments = db.get('payments') || [];

  const lead = leads.find(l => l.id === targetId || l.admission_request_id === targetId);
  const admission = admissions.find(a => a.id === targetId || a.lead_id === targetId);
  const payment = payments.find(p => p.lead_id === targetId || p.admission_id === targetId);

  if (!lead && !admission) {
    return res.status(404).json({ error: 'Booking record not found.' });
  }

  const verStatus = verification_status === 'PAYMENT_CONFIRMED' ? 'PAYMENT_CONFIRMED' :
                    verification_status === 'PAYMENT_REJECTED' ? 'PAYMENT_REJECTED' : 'PAYMENT_UNDER_INVESTIGATION';

  const adminName = req.user!.name;
  const now = new Date().toISOString();

  if (lead && lead.booking_details) {
    lead.booking_details.payment_verification_status = verStatus;
    lead.booking_details.payment_verified_by_admin = verStatus === 'PAYMENT_CONFIRMED';
    lead.booking_details.admin_approved = verStatus === 'PAYMENT_CONFIRMED';
    lead.booking_details.admin_approved_by = adminName;
    lead.booking_details.admin_approved_at = now;
    lead.booking_details.admin_remarks = admin_notes || `Payment receipt verified by Admin ${adminName}`;
    if (verStatus === 'PAYMENT_CONFIRMED') {
      lead.status = 'PENDING_SUPER_ADMIN_APPROVAL';
    }
    lead.updated_at = now;
  }

  if (admission) {
    admission.status = verStatus === 'PAYMENT_CONFIRMED' ? 'PENDING_SUPER_ADMIN_APPROVAL' : 'PAYMENT_UNDER_INVESTIGATION';
    admission.admin_approved = verStatus === 'PAYMENT_CONFIRMED';
    admission.admin_approved_by = adminName;
    admission.admin_approved_at = now;
    admission.admin_remarks = admin_notes || 'Verified against bank transaction logs';
    admission.updated_at = now;
  }

  if (payment) {
    payment.activation_status = verStatus === 'PAYMENT_CONFIRMED' ? 'PENDING_SUPER_ADMIN_ACTIVATION' as any : 'PAYMENT_DISCREPANCY' as any;
  }

  db.save();

  if (verStatus === 'PAYMENT_CONFIRMED') {
    const superAdmins = (db.get('users') || []).filter(u => u.role === 'SUPER_ADMIN');
    superAdmins.forEach(sa => {
      db.addNotification(
        sa.id,
        'PAYMENT CONFIRMED BY ADMIN – READY FOR CREDENTIALS & INVOICE',
        `Admin ${adminName} verified external payment receipt for ${lead?.name || admission?.student_name} (${lead?.booking_details?.course_title || admission?.course_title}). Ready for Super Admin to generate Student ID, password & invoice.`,
        'APPROVAL',
        '/super-admin/approvals'
      );
    });
  }

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'ADMIN_PAYMENT_VERIFIED',
    'ADMISSION',
    `Admin ${adminName} set payment verification status to ${verStatus} for booking ${targetId}. Notes: ${admin_notes || 'Confirmed'}`,
    targetId
  );

  await Promise.allSettled([
    db.flushToSupabase(),
    lead ? syncLeadToSupabase(lead) : Promise.resolve(false),
    payment ? syncPaymentToSupabase(payment) : Promise.resolve(false),
  ]);

  return res.json({
    message: verStatus === 'PAYMENT_CONFIRMED'
      ? 'Payment verified and confirmed! Booking forwarded to Super Admin for Student ID, password & invoice generation.'
      : `Payment verification status updated to ${verStatus}.`,
    lead,
    admission,
  });
});

// 2.4 Approve Quotation (Admin first-level or Super Admin final approval)
admissionsRouter.post('/admin/admission-requests/:id/approve', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const { approved_amount, admin_remarks } = req.body;
  const admissions = db.get('admissionRequests') || [];
  const admission = admissions.find(a => a.id === req.params.id);
  if (!admission) return res.status(404).json({ error: 'Admission request not found.' });

  const finalApprovedINR = approved_amount !== undefined && !isNaN(Number(approved_amount))
    ? Number(approved_amount)
    : admission.quoted_amount;

  const finalApprovedPaise = Math.round(finalApprovedINR * 100);
  const discountINR = Math.max(0, admission.standard_fee - finalApprovedINR);
  const discountPaise = Math.max(0, admission.standard_fee_paise - finalApprovedPaise);

  const isSuperAdmin = req.user!.role === 'SUPER_ADMIN';

  // In the two-level workflow:
  // Admin approval advances the status to PENDING_SUPER_ADMIN_APPROVAL (moving to Super Admin queue)
  // Super Admin approval makes it APPROVED (final approval)
  admission.status = isSuperAdmin ? 'APPROVED' : 'PENDING_SUPER_ADMIN_APPROVAL';
  admission.admin_approved = true;
  admission.admin_approved_by = req.user!.name;
  admission.admin_approved_at = new Date().toISOString();

  if (isSuperAdmin) {
    admission.superadmin_approved = true;
    admission.superadmin_approved_by = req.user!.name;
    admission.superadmin_approved_at = new Date().toISOString();
    admission.approved_by = req.user!.name;
    admission.approved_at = new Date().toISOString();
  }

  admission.approved_amount = finalApprovedINR;
  admission.approved_amount_paise = finalApprovedPaise;
  admission.discount = discountINR;
  admission.discount_paise = discountPaise;
  admission.final_payable_amount = finalApprovedINR;
  admission.final_payable_amount_paise = finalApprovedPaise;
  admission.admin_remarks = admin_remarks?.trim() || 'Quotation verified and authorized by Administration.';
  admission.updated_at = new Date().toISOString();

  // Add revision record
  admission.revisions.unshift({
    revision_number: admission.revisions.length + 1,
    quoted_amount: finalApprovedINR,
    quoted_amount_paise: finalApprovedPaise,
    discount: discountINR,
    discount_paise: discountPaise,
    remarks: admin_remarks?.trim() || `Approved by ${req.user!.role} ${req.user!.name} at ₹${finalApprovedINR.toLocaleString()}`,
    submitted_by: req.user!.id,
    submitted_by_name: req.user!.name,
    timestamp: new Date().toISOString(),
    action: 'ADMIN_APPROVED',
  });

  // Update corresponding lead so it moves into Super Admin's queue
  const leads = db.get('leads') || [];
  const lead = leads.find(l => l.id === admission.lead_id);
  if (lead) {
    lead.status = isSuperAdmin ? 'BOOKING_APPROVED' : 'BOOKING_PENDING_APPROVAL';
    if (!lead.booking_details) {
      lead.booking_details = {
        course_id: admission.course_id,
        course_title: admission.course_title,
        quoted_amount: admission.quoted_amount,
        discount: discountINR,
        final_amount: finalApprovedINR,
        bde_id: admission.bde_id,
        bde_name: admission.bde_name,
        booking_date: new Date().toISOString(),
        superadmin_approved: isSuperAdmin,
      };
    }
    lead.booking_details.admin_approved = true;
    lead.booking_details.admin_approved_by = req.user!.name;
    lead.booking_details.admin_approved_at = new Date().toISOString();
    lead.booking_details.superadmin_approved = isSuperAdmin;
    lead.booking_details.final_amount = finalApprovedINR;
    lead.booking_details.quoted_amount = admission.quoted_amount;
    lead.booking_details.discount = discountINR;
    lead.booking_details.admin_remarks = admission.admin_remarks;
    if (isSuperAdmin) {
      lead.booking_details.approved_at = new Date().toISOString();
      lead.booking_details.approved_by = req.user!.name;
    }
    lead.updated_at = new Date().toISOString();
  }

  db.save();

  // Notify Super Admin if approved by Admin
  if (!isSuperAdmin) {
    const superAdmins = (db.get('users') || []).filter(u => u.role === 'SUPER_ADMIN');
    superAdmins.forEach(sa => {
      db.addNotification(
        sa.id,
        'ADMISSION AWAITING FINAL APPROVAL',
        `Admin ${req.user!.name} verified quotation for ${admission.student_name} (${admission.course_title}) at ₹${finalApprovedINR.toLocaleString()}. Awaiting your final authorization and payment dispatch.`,
        'APPROVAL',
        '/super-admin/approvals'
      );
    });
  }

  // Notify BDE
  const bdeUser = (db.get('users') || []).find(u => u.id === admission.bde_id);
  if (bdeUser) {
    db.addNotification(
      bdeUser.id,
      isSuperAdmin ? 'Quotation Approved by Super Admin!' : 'Quotation Approved by Admin – Forwarded to Super Admin',
      `Quotation of ₹${finalApprovedINR.toLocaleString()} for ${admission.student_name} (${admission.course_title}) approved by ${req.user!.name}.${isSuperAdmin ? ' Payment link can now be generated.' : ' Forwarded to Super Admin for final payment dispatch.'}`,
      'APPROVAL',
      '/bde/dashboard'
    );
  }

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'QUOTATION_APPROVED',
    'ADMISSION',
    `Approved quotation of ₹${finalApprovedINR.toLocaleString()} for student ${admission.student_name} (Status: ${admission.status})`,
    admission.id
  );

  await Promise.allSettled([
    db.flushToSupabase(),
    lead ? syncLeadToSupabase(lead) : Promise.resolve(false),
  ]);

  return res.json({
    message: isSuperAdmin
      ? `Quotation for ${admission.student_name} fully approved at ₹${finalApprovedINR.toLocaleString()}`
      : `Quotation verified by Admin and moved to Super Admin for final payment dispatch at ₹${finalApprovedINR.toLocaleString()}`,
    admission,
  });
});

// 2.5 Reject Quotation
admissionsRouter.post('/admin/admission-requests/:id/reject', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const { reason } = req.body;
  if (!reason?.trim()) {
    return res.status(400).json({ error: 'Rejection reason is mandatory.' });
  }

  const admissions = db.get('admissionRequests') || [];
  const admission = admissions.find(a => a.id === req.params.id);
  if (!admission) return res.status(404).json({ error: 'Admission request not found.' });

  admission.status = 'REJECTED';
  admission.admin_action_reason = reason.trim();
  admission.updated_at = new Date().toISOString();

  admission.revisions.unshift({
    revision_number: admission.revisions.length + 1,
    quoted_amount: admission.quoted_amount,
    quoted_amount_paise: admission.quoted_amount_paise,
    discount: admission.discount,
    discount_paise: admission.discount_paise,
    remarks: `Rejected by ${req.user!.name}: ${reason.trim()}`,
    submitted_by: req.user!.id,
    submitted_by_name: req.user!.name,
    timestamp: new Date().toISOString(),
    action: 'ADMIN_REJECTED',
    admin_reason: reason.trim(),
  });

  const leads = db.get('leads') || [];
  const lead = leads.find(l => l.id === admission.lead_id);
  if (lead) {
    lead.status = 'COUNSELLING';
  }

  db.save();

  // Notify BDE
  const bdeUser = (db.get('users') || []).find(u => u.id === admission.bde_id);
  if (bdeUser) {
    db.addNotification(
      bdeUser.id,
      'Quotation Rejected by Admin',
      `Quotation for ${admission.student_name} rejected. Reason: ${reason.trim()}`,
      'APPROVAL',
      '/bde/dashboard'
    );
  }

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'QUOTATION_REJECTED',
    'ADMISSION',
    `Rejected quotation for ${admission.student_name}. Reason: ${reason.trim()}`,
    admission.id
  );

  await Promise.allSettled([
    db.flushToSupabase(),
    lead ? syncLeadToSupabase(lead) : Promise.resolve(false),
  ]);

  return res.json({ message: 'Quotation rejected.', admission });
});

// 2.6 Request Correction on Quotation
admissionsRouter.post('/admin/admission-requests/:id/request-correction', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const { reason } = req.body;
  if (!reason?.trim()) {
    return res.status(400).json({ error: 'Correction reason is mandatory.' });
  }

  const admissions = db.get('admissionRequests') || [];
  const admission = admissions.find(a => a.id === req.params.id);
  if (!admission) return res.status(404).json({ error: 'Admission request not found.' });

  admission.status = 'CORRECTION_REQUESTED';
  admission.admin_action_reason = reason.trim();
  admission.updated_at = new Date().toISOString();

  admission.revisions.unshift({
    revision_number: admission.revisions.length + 1,
    quoted_amount: admission.quoted_amount,
    quoted_amount_paise: admission.quoted_amount_paise,
    discount: admission.discount,
    discount_paise: admission.discount_paise,
    remarks: `Correction requested by ${req.user!.name}: ${reason.trim()}`,
    submitted_by: req.user!.id,
    submitted_by_name: req.user!.name,
    timestamp: new Date().toISOString(),
    action: 'ADMIN_CORRECTION_REQUESTED',
    admin_reason: reason.trim(),
  });

  db.save();

  const bdeUser = (db.get('users') || []).find(u => u.id === admission.bde_id);
  if (bdeUser) {
    db.addNotification(
      bdeUser.id,
      'Quotation Correction Requested',
      `Admin requested corrections for ${admission.student_name}: ${reason.trim()}`,
      'APPROVAL',
      '/bde/dashboard'
    );
  }

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'QUOTATION_CORRECTION_REQUESTED',
    'ADMISSION',
    `Requested quotation correction for ${admission.student_name}: ${reason.trim()}`,
    admission.id
  );

  await db.flushToSupabase();
  return res.json({ message: 'Correction requested from BDE.', admission });
});

// ==========================================
// MODULE 3: RAZORPAY PAYMENT INTEGRATION
// ==========================================

// 3.1 Payment Link Generation Permanently Disabled
admissionsRouter.post('/admin/admission-requests/:id/generate-payment-link', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN'), (_req: AuthenticatedRequest, res: Response) => {
  return res.status(410).json({
    error: 'Payment links have been permanently disabled. BDEs submit post-payment leads directly to Super Admin, who issues Student ID, Password & Tax Invoice directly.',
  });
});

// 3.1.b Super Admin Direct Final Approval -> Issues Student ID, Password & Invoice Directly (No Payment Link)
admissionsRouter.post('/superadmin/admission-requests/:id/final-approve', authMiddleware, requireRole('SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const { student_id_custom, temp_password, mentor_id, course_id, approved_amount } = req.body;
  const admissions = db.get('admissionRequests') || [];
  const admission = admissions.find(a => a.id === req.params.id || a.lead_id === req.params.id);

  if (!admission) return res.status(404).json({ error: 'Admission request not found.' });

  const leads = db.get('leads') || [];
  const lead = leads.find(l => l.id === admission.lead_id);
  const payments = db.get('payments') || [];
  const payment = payments.find(p => p.admission_id === admission.id || p.lead_id === admission.lead_id);

  const finalPrice = Number(approved_amount ?? admission.approved_amount ?? admission.quoted_amount ?? payment?.paid_amount ?? 0);

  const issued = await issueStudentAccountWithCredentials({
    name: lead?.name || admission.student_name,
    phone: lead?.phone || admission.student_phone,
    email: lead?.email || admission.student_email,
    college: lead?.college || admission.college,
    course_id: course_id || admission.course_id || lead?.course_id || 'crs_02',
    price: finalPrice,
    mentor_id,
    student_id_custom,
    temp_password,
    payment_mode: lead?.booking_details?.payment_mode || 'UPI',
    transaction_id: lead?.booking_details?.transaction_id,
    lead,
    admission,
    payment,
    issuedByUser: { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'SUPERADMIN_FINAL_APPROVAL',
    'ADMISSION',
    `Super Admin approved & issued Student ID ${issued.deplorix_id} and Tax Invoice ${issued.invoice.invoice_number} for ${issued.studentUser.name}`,
    admission.id
  );

  return res.json({
    message: `Approved! Student ID ${issued.deplorix_id}, Password & Invoice ${issued.invoice.invoice_number} issued and sent to registered email & WhatsApp.`,
    admission,
    ...issued,
  });
});

// 3.1.c Get Admissions Awaiting Super Admin Final Approval
admissionsRouter.get('/superadmin/admission-requests/pending', authMiddleware, requireRole('SUPER_ADMIN'), (_req: AuthenticatedRequest, res: Response) => {
  const admissions = db.get('admissionRequests') || [];
  const pending = admissions.filter(
    a =>
      a.status === 'PENDING_SUPER_ADMIN_APPROVAL' ||
      a.status === 'ADMIN_APPROVED' ||
      a.status === 'BOOKING_DONE' ||
      (a.admin_approved && !a.superadmin_approved)
  );
  return res.json(pending);
});

// 3.2 List Payment Links (Legacy empty)
admissionsRouter.get('/admin/payment-links', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN'), (_req: AuthenticatedRequest, res: Response) => {
  return res.json([]);
});

admissionsRouter.post('/admin/payment-links/:id/resend', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN'), (_req: AuthenticatedRequest, res: Response) => {
  return res.status(410).json({ error: 'Payment links are disabled.' });
});

admissionsRouter.post('/admin/payment-links/:id/cancel', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN'), (_req: AuthenticatedRequest, res: Response) => {
  return res.status(410).json({ error: 'Payment links are disabled.' });
});

// ==========================================
// MODULE 5: RAZORPAY WEBHOOK VERIFICATION
// ==========================================

admissionsRouter.post('/payments/razorpay-webhook', async (req: express.Request, res: Response) => {
  try {
    const rawBody = (req as any).rawBody || JSON.stringify(req.body);
    const signature = req.headers['x-razorpay-signature'] as string;
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || 'dlx_rzp_webhook_secret_2026';

    // Require valid Razorpay HMAC signature in production or whenever secret is configured
    const mustVerifySignature = Boolean(process.env.RAZORPAY_WEBHOOK_SECRET || process.env.VERCEL || process.env.NODE_ENV === 'production');
    if (mustVerifySignature && !signature) {
      return res.status(400).json({ error: 'Missing Razorpay webhook signature.' });
    }
    if (signature) {
      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(rawBody)
        .digest('hex');

      if (expectedSignature !== signature) {
        console.warn('⚠️ [Razorpay Webhook] Invalid signature rejected');
        return res.status(400).json({ error: 'Invalid webhook signature.' });
      }
    }

    const event = req.body || {};
    const eventId = event.event_id || event.id || req.headers['x-razorpay-event-id'];

    // Deduplication check
    if (eventId && processedWebhookEventIds.has(String(eventId))) {
      return res.status(200).json({ status: 'idempotent_duplicate_ignored', event_id: eventId });
    }
    if (eventId) {
      processedWebhookEventIds.add(String(eventId));
    }

    const payload = event.payload || {};
    const paymentEntity = payload.payment?.entity || event.payment || {};
    const paymentLinkEntity = payload.payment_link?.entity || event.payment_link || {};

    const paymentLinkId = paymentLinkEntity.id || paymentEntity.payment_link_id;
    const referenceId = paymentLinkEntity.reference_id || paymentEntity.notes?.reference_id;
    const rzpPaymentId = paymentEntity.id || 'pay_' + Date.now().toString(36);
    const amountPaidPaise = Number(paymentEntity.amount || paymentLinkEntity.amount_paid || 0);
    const amountPaidINR = Math.round(amountPaidPaise / 100);

    // Locate matching payment link or admission
    const paymentLinks = db.get('paymentLinks') || [];
    const link = paymentLinks.find(pl => (paymentLinkId && pl.id === paymentLinkId) || (referenceId && pl.reference_id === referenceId));

    if (!link) {
      console.warn('⚠️ [Razorpay Webhook] No matching payment link found for reference:', referenceId, paymentLinkId);
      return res.status(200).json({ status: 'unmatched_record_stored' });
    }

    // Atomic idempotent transaction
    link.status = 'SUCCESSFUL';
    link.paid_at = new Date().toISOString();
    link.razorpay_payment_id = rzpPaymentId;

    // Update Admission Request
    const admissions = db.get('admissionRequests') || [];
    const admission = admissions.find(a => a.id === link.admission_id);
    if (admission) {
      admission.status = 'PAID';
      admission.payment_status = 'SUCCESSFUL';
      admission.updated_at = new Date().toISOString();
    }

    // Update / Create PaymentRecord
    const payments = db.get('payments') || [];
    let pmt = payments.find(p => p.admission_id === link.admission_id || (p.payment_link_id && p.payment_link_id === link.id));

    if (!pmt) {
      pmt = {
        id: 'pay_' + Date.now().toString(36),
        admission_id: link.admission_id,
        lead_id: link.lead_id,
        student_name: link.student_name,
        student_phone: link.student_phone,
        student_email: link.student_email,
        course_id: link.course_id,
        course_title: link.course_title,
        bde_id: link.bde_id,
        bde_name: link.bde_name,
        amount: admission ? admission.standard_fee : link.approved_amount,
        discount: admission ? admission.discount : 0,
        final_amount: link.approved_amount,
        amount_paise: link.amount_paise,
        paid_amount: amountPaidINR || link.approved_amount,
        paid_amount_paise: amountPaidPaise || link.amount_paise,
        balance_amount: 0,
        status: 'PAID',
        payment_link: link.payment_url,
        payment_link_id: link.id,
        provider: 'RAZORPAY',
        transaction_id: rzpPaymentId,
        razorpay_payment_id: rzpPaymentId,
        raw_event_id: String(eventId || ''),
        verified_webhook_timestamp: new Date().toISOString(),
        activation_status: 'PENDING_ACTIVATION',
        created_at: new Date().toISOString(),
        paid_at: new Date().toISOString(),
      };
      payments.unshift(pmt);
    } else {
      pmt.status = 'PAID';
      pmt.paid_amount = amountPaidINR || link.approved_amount;
      pmt.paid_amount_paise = amountPaidPaise || link.amount_paise;
      pmt.balance_amount = 0;
      pmt.transaction_id = rzpPaymentId;
      pmt.razorpay_payment_id = rzpPaymentId;
      pmt.raw_event_id = String(eventId || '');
      pmt.verified_webhook_timestamp = new Date().toISOString();
      pmt.activation_status = 'PENDING_ACTIVATION';
      pmt.paid_at = new Date().toISOString();
    }

    // Update Lead status
    const leads = db.get('leads') || [];
    const lead = leads.find(l => l.id === link.lead_id);
    if (lead) {
      lead.status = 'PAID';
      lead.updated_at = new Date().toISOString();
    }

    db.save();

    // Notify Super Admin, Admin & BDE
    dispatchPaymentSuccessNotification(pmt, admission);

    return res.status(200).json({
      status: 'success',
      message: 'Razorpay webhook payment verified and processed successfully',
      payment_id: pmt.id,
      activation_status: 'PENDING_ACTIVATION',
    });
  } catch (err: any) {
    console.error('Razorpay webhook handler error:', err);
    return res.status(500).json({ error: 'Webhook processing exception', details: err?.message });
  }
});

// Payment simulation endpoint disabled
admissionsRouter.post('/payments/simulate-payment-success', authMiddleware, requireRole('ADMIN', 'SUPER_ADMIN', 'BDE'), (_req: AuthenticatedRequest, res: Response) => {
  return res.status(410).json({ error: 'Payment link simulation has been permanently removed.' });
});

// ==========================================
// MODULE 6: SUPER ADMIN PAYMENT DASHBOARD
// ==========================================

// 6.1 Super Admin Payment Overview
admissionsRouter.get('/superadmin/payments/overview', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const paymentLinks = db.get('paymentLinks') || [];
  const payments = db.get('payments') || [];

  const total_payment_links = paymentLinks.length;
  const successful_payments = payments.filter(p => p.status === 'PAID' || p.status === 'SUCCESSFUL').length;
  const pending_payments = payments.filter(p => p.status === 'PENDING' || p.status === 'LINK_SENT').length;
  const failed_payments = payments.filter(p => p.status === 'FAILED').length;
  const expired_links = paymentLinks.filter(pl => pl.status === 'EXPIRED' || (pl.expires_at && new Date(pl.expires_at) < new Date() && pl.status === 'PENDING')).length;

  const total_collected_revenue = payments
    .filter(p => p.status === 'PAID' || p.status === 'SUCCESSFUL')
    .reduce((sum, p) => sum + (p.paid_amount || 0), 0);

  const refunds = payments.filter(p => p.status === 'REFUNDED').length;
  const payments_awaiting_activation = payments.filter(p => (p.status === 'PAID' || p.status === 'SUCCESSFUL') && p.activation_status === 'PENDING_ACTIVATION').length;

  return res.json({
    total_payment_links,
    total_successful_payments: successful_payments,
    total_pending_payments: pending_payments,
    failed_payments,
    expired_links,
    total_collected_revenue,
    refunds,
    payments_awaiting_activation,
  });
});

// 6.2 Filtered Payments Table
admissionsRouter.get('/superadmin/payments', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const { search, course_id, bde_id, status, date_from, date_to } = req.query;
  let payments = db.get('payments') || [];

  if (search && typeof search === 'string') {
    const q = search.toLowerCase().trim();
    payments = payments.filter(p =>
      (p.student_name || '').toLowerCase().includes(q) ||
      (p.id || '').toLowerCase().includes(q) ||
      (p.transaction_id || '').toLowerCase().includes(q) ||
      (p.razorpay_payment_id || '').toLowerCase().includes(q) ||
      (p.payment_link_id || '').toLowerCase().includes(q) ||
      (p.admission_id || '').toLowerCase().includes(q)
    );
  }

  if (course_id && course_id !== 'ALL') {
    payments = payments.filter(p => p.course_id === course_id);
  }

  if (bde_id && bde_id !== 'ALL') {
    payments = payments.filter(p => p.bde_id === bde_id);
  }

  if (status && status !== 'ALL') {
    payments = payments.filter(p => p.status === status);
  }

  if (date_from && typeof date_from === 'string') {
    payments = payments.filter(p => new Date(p.created_at) >= new Date(date_from));
  }

  if (date_to && typeof date_to === 'string') {
    payments = payments.filter(p => new Date(p.created_at) <= new Date(date_to + 'T23:59:59.999Z'));
  }

  return res.json(payments);
});

// 6.3 Comprehensive Payment Transaction Dossier
admissionsRouter.get('/superadmin/payments/:id/details', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const payments = db.get('payments') || [];
  const payment = payments.find(p => p.id === req.params.id || p.admission_id === req.params.id || p.transaction_id === req.params.id);

  if (!payment) return res.status(404).json({ error: 'Payment transaction record not found.' });

  const admissions = db.get('admissionRequests') || [];
  const admission = admissions.find(a => a.id === payment.admission_id || a.lead_id === payment.lead_id);

  const paymentLinks = db.get('paymentLinks') || [];
  const paymentLink = paymentLinks.find(pl => pl.admission_id === payment.admission_id || pl.id === payment.payment_link_id);

  const notificationLogs = (db.get('notificationLogs') || []).filter(nl =>
    nl.admission_id === payment.admission_id || nl.lead_id === payment.lead_id
  );

  const students = db.get('students') || [];
  const student = students.find(s => s.user_id === payment.student_id || (admission && s.deplorix_id === (admission as any).student_deplorix_id));

  return res.json({
    payment,
    admission,
    payment_link: paymentLink,
    original_quotation: admission?.revisions[admission.revisions.length - 1],
    approved_quotation: admission?.revisions.find(r => r.action === 'ADMIN_APPROVED') || admission?.revisions[0],
    admin_approval: {
      approved_by: admission?.approved_by,
      approved_at: admission?.approved_at,
      approved_amount: admission?.approved_amount,
    },
    razorpay_transaction_info: {
      transaction_id: payment.transaction_id || payment.razorpay_payment_id,
      amount_paid: payment.paid_amount,
      amount_paid_paise: payment.paid_amount_paise || Math.round(payment.paid_amount * 100),
      payment_date: payment.paid_at,
      provider: payment.provider,
      verified_webhook_timestamp: payment.verified_webhook_timestamp,
    },
    notification_history: notificationLogs,
    enrollment_status: {
      is_enrolled: !!student,
      student_id: student?.id,
      deplorix_id: student?.deplorix_id,
      activation_status: payment.activation_status || (student ? 'ACTIVATED' : 'PENDING_ACTIVATION'),
      activated_at: payment.activated_at,
      activated_by: payment.activated_by,
    }
  });
});

// 6.4 Export Payments to CSV
admissionsRouter.get('/superadmin/payments/export-csv', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const payments = db.get('payments') || [];

  const headers = [
    'Transaction ID',
    'Razorpay Payment ID',
    'Payment Link ID',
    'Student Name',
    'Lead ID',
    'Admission ID',
    'Course',
    'BDE Name',
    'Approved Amount (INR)',
    'Amount Paid (INR)',
    'Payment Status',
    'Payment Date',
    'Activation Status',
  ];

  const rows = payments.map(p => [
    `"${p.id || ''}"`,
    `"${p.razorpay_payment_id || p.transaction_id || ''}"`,
    `"${p.payment_link_id || ''}"`,
    `"${p.student_name || ''}"`,
    `"${p.lead_id || ''}"`,
    `"${p.admission_id || ''}"`,
    `"${p.course_title || ''}"`,
    `"${p.bde_name || 'Direct Admissions'}"`,
    `"${p.final_amount || p.amount || 0}"`,
    `"${p.paid_amount || 0}"`,
    `"${p.status || ''}"`,
    `"${p.paid_at || p.created_at || ''}"`,
    `"${p.activation_status || 'PENDING_ACTIVATION'}"`,
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename=DeploriX_Payment_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
  return res.send(csvContent);
});

// ==========================================
// MODULE 7: STUDENT ACCOUNT ACTIVATION
// ==========================================

// 7.1 Pending Activations List
admissionsRouter.get('/superadmin/admissions/pending-activation', authMiddleware, requireRole('SUPER_ADMIN'), (req: AuthenticatedRequest, res: Response) => {
  const payments = db.get('payments') || [];
  const admissions = db.get('admissionRequests') || [];

  // Verified successful payments awaiting activation
  const pendingPayments = payments.filter(p =>
    (p.status === 'PAID' || p.status === 'SUCCESSFUL') &&
    p.activation_status !== 'ACTIVATED'
  );

  const results = pendingPayments.map(p => {
    const admission = admissions.find(a => a.id === p.admission_id || a.lead_id === p.lead_id);
    return {
      payment_id: p.id,
      admission_id: p.admission_id,
      lead_id: p.lead_id,
      student_name: p.student_name,
      student_phone: p.student_phone || admission?.student_phone,
      student_email: p.student_email || admission?.student_email,
      course_id: p.course_id,
      course_title: p.course_title,
      approved_amount: p.final_amount || p.amount,
      amount_paid: p.paid_amount,
      razorpay_transaction_id: p.transaction_id || p.razorpay_payment_id || 'RZP_TXN_VERIFIED',
      bde_id: p.bde_id,
      bde_name: p.bde_name || admission?.bde_name || 'Admissions BDE',
      admin_approved_by: admission?.approved_by || 'Admin',
      admin_approved_at: admission?.approved_at || p.created_at,
      payment_date: p.paid_at || p.created_at,
      college: admission?.college || 'Engineering College',
    };
  });

  return res.json(results);
});

// 7.2 Activate Student (90-Day Validity, 0 Starting Stats, No Batches, Exact Email + WhatsApp Dispatch)
admissionsRouter.post('/superadmin/admissions/:payment_id/activate-student', authMiddleware, requireRole('SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const payments = db.get('payments') || [];
  const payment = payments.find(p => p.id === req.params.payment_id || p.admission_id === req.params.payment_id);

  if (!payment) return res.status(404).json({ error: 'Payment record not found.' });
  if (payment.status !== 'PAID' && payment.status !== 'SUCCESSFUL') {
    return res.status(400).json({ error: 'Cannot activate student: Payment status is not verified as successful.' });
  }

  const admissions = db.get('admissionRequests') || [];
  const admission = admissions.find(a => a.id === payment.admission_id || a.lead_id === payment.lead_id);
  const leads = db.get('leads') || [];
  const lead = leads.find(l => l.id === payment.lead_id || (admission && l.id === admission.lead_id));

  const issued = await issueStudentAccountWithCredentials({
    name: payment.student_name || admission?.student_name || lead?.name || 'Student',
    phone: (payment.student_phone || admission?.student_phone || lead?.phone || '').trim(),
    email: (payment.student_email || admission?.student_email || lead?.email || '').toLowerCase().trim(),
    college: lead?.college || admission?.college || 'Engineering Institute',
    course_id: payment.course_id || admission?.course_id || 'crs_02',
    price: payment.paid_amount || payment.final_amount || 0,
    lead,
    admission,
    payment,
    issuedByUser: { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'STUDENT_ACTIVATION',
    'STUDENT',
    `Super Admin ${req.user!.name} activated student ${issued.deplorix_id} (${issued.courseRecord.title}, 90d validity). Invoice ${issued.invoice.invoice_number} issued.`,
    issued.studentUser.id
  );

  return res.json({
    message: `Student account ${issued.deplorix_id} activated for 90 days and credentials sent to email & WhatsApp!`,
    student_id: issued.deplorix_id,
    user_id: issued.studentUser.id,
    invoice_number: issued.invoice.invoice_number,
    course_title: issued.courseRecord.title,
    valid_until: issued.valid_until,
    validity_days: 90,
    activation_status: 'ACTIVATED',
    token: issued.token,
    whatsapp_share_url: issued.whatsapp_share_url,
    whatsapp_message: issued.whatsapp_message,
    credentials: {
      deplorix_id: issued.deplorix_id,
      email: issued.studentUser.email,
      password: issued.temp_password,
      role: 'STUDENT',
    },
  });
});

// 7.3 Super Admin Generate Student ID, Password & Issue Invoice for Lead/Admission (No Payment Link)
admissionsRouter.post('/superadmin/admissions/:id/issue-credentials-and-invoice', authMiddleware, requireRole('SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const targetId = req.params.id;
  const leads = db.get('leads') || [];
  const admissions = db.get('admissionRequests') || [];
  const payments = db.get('payments') || [];

  const lead = leads.find(l => l.id === targetId || l.admission_request_id === targetId);
  const admission = admissions.find(a => a.id === targetId || a.lead_id === targetId);
  const payment = payments.find(p => p.lead_id === targetId || p.admission_id === targetId || p.id === targetId);

  if (!lead && !admission && !payment) {
    return res.status(404).json({ error: 'Booking or admission record not found.' });
  }

  const { student_id_custom, temp_password, mentor_id, course_id, price } = req.body;

  const issued = await issueStudentAccountWithCredentials({
    name: lead?.name || admission?.student_name || payment?.student_name || 'Enrolled Student',
    phone: (lead?.phone || admission?.student_phone || payment?.student_phone || '').trim(),
    email: (lead?.email || admission?.student_email || payment?.student_email || '').toLowerCase().trim(),
    college: lead?.college || admission?.college || 'Engineering Institute',
    course_id: course_id || lead?.booking_details?.course_id || admission?.course_id || payment?.course_id || 'crs_02',
    price: Number(price ?? lead?.booking_details?.final_amount ?? admission?.approved_amount ?? payment?.paid_amount ?? 0),
    mentor_id,
    student_id_custom,
    temp_password,
    payment_mode: lead?.booking_details?.payment_mode || 'DIRECT_SUPER_ADMIN',
    transaction_id: lead?.booking_details?.transaction_id,
    lead,
    admission,
    payment,
    issuedByUser: { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'SUPERADMIN_CREDENTIALS_ISSUED',
    'STUDENT',
    `Super Admin ${req.user!.name} issued ID ${issued.deplorix_id} & Invoice ${issued.invoice.invoice_number} for ${issued.studentUser.name} (${issued.courseRecord.title}, 90d validity)`,
    issued.studentUser.id
  );

  return res.json({
    message: `Student ID ${issued.deplorix_id}, Password & Invoice ${issued.invoice.invoice_number} issued and sent to registered email & phone!`,
    student_id: issued.deplorix_id,
    user_id: issued.studentUser.id,
    invoice_number: issued.invoice.invoice_number,
    course_title: issued.courseRecord.title,
    temp_password: issued.temp_password,
    valid_until: issued.valid_until,
    validity_days: 90,
    whatsapp_share_url: issued.whatsapp_share_url,
    whatsapp_message: issued.whatsapp_message,
    email_dispatched_to: issued.email_dispatched_to,
    phone_dispatched_to: issued.phone_dispatched_to,
    qr_verify_url: issued.qr_verify_url,
    invoice: issued.invoice,
    token: issued.token,
    user: {
      id: issued.studentUser.id,
      deplorix_id: issued.studentUser.deplorix_id,
      name: issued.studentUser.name,
      email: issued.studentUser.email,
      phone: issued.studentUser.phone,
      role: 'STUDENT',
      access_expires_at: issued.studentUser.access_expires_at,
    },
    qr_code_data: JSON.stringify({
      verification: 'DEPLORIX_AUTHENTIC_STUDENT',
      student_id: issued.deplorix_id,
      name: issued.studentUser.name,
      course: issued.courseRecord.title,
      valid_until: issued.valid_until,
      invoice_number: issued.invoice.invoice_number,
      issued_by: 'Super Admin ' + req.user!.name,
      timestamp: new Date().toISOString(),
    }),
  });
});

// 7.4 NEW: Super Admin Direct Credential & Invoice Issuance (Without Payment Link or Prior Lead)
admissionsRouter.post('/superadmin/direct-issue-credentials', authMiddleware, requireRole('SUPER_ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
  const {
    name,
    phone,
    email,
    college,
    course_id,
    price,
    mentor_id,
    student_id_custom,
    temp_password,
    payment_mode,
    transaction_id,
  } = req.body;

  if (!name?.trim()) return res.status(400).json({ error: 'Student full name is required.' });
  if (!phone?.trim()) return res.status(400).json({ error: 'Mobile number is required.' });
  if (!college?.trim()) return res.status(400).json({ error: 'College name is required.' });
  if (!course_id?.trim()) return res.status(400).json({ error: 'Please select a course.' });

  const numericPrice = Number(price);
  if (isNaN(numericPrice) || numericPrice < 0) {
    return res.status(400).json({ error: 'Please enter a valid price amount.' });
  }

  const courses = db.get('courses') || [];
  const selectedCourse = courses.find(c => c.id === course_id);
  if (!selectedCourse) {
    return res.status(400).json({ error: 'Selected course does not exist.' });
  }

  const cleanPhone = phone.trim();
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  const cleanEmail = (email || `${phoneDigits || 'student'}@student.deplorix.edu`).trim().toLowerCase();

  // Check duplicate phone / email in existing student users
  const existingUser = (db.get('users') || []).find(
    u =>
      u.role === 'STUDENT' &&
      ((phoneDigits.length >= 8 && (u.phone || '').replace(/\D/g, '') === phoneDigits) ||
        (email && (u.email || '').toLowerCase() === cleanEmail))
  );
  if (existingUser) {
    return res.status(400).json({
      error: `A student with this ${email && (existingUser.email || '').toLowerCase() === cleanEmail ? 'email' : 'mobile number'} already exists (ID: ${existingUser.deplorix_id}).`,
    });
  }

  // Create Lead record marked ENROLLED directly so CRM & analytics remain consistent
  const leadId = generateLeadId();
  const admissionId = generateAdmissionId();
  const now = new Date().toISOString();

  const directLead: Lead = {
    id: leadId,
    name: name.trim(),
    phone: cleanPhone,
    whatsapp_number: cleanPhone,
    email: cleanEmail,
    college: college.trim(),
    qualification: 'B.Tech / B.E / Degree',
    year: '2026',
    city: 'Direct Admission',
    course_id: selectedCourse.id,
    course_interest: selectedCourse.title,
    learning_mode: 'HYBRID',
    source: 'DIRECT',
    expected_joining_date: now.split('T')[0],
    remarks: `Direct ID & Password issued by Super Admin ${req.user!.name} (No payment link).`,
    budget: numericPrice,
    quality_score: 100,
    status: 'ENROLLED',
    admission_request_id: admissionId,
    booking_details: {
      course_id: selectedCourse.id,
      course_title: selectedCourse.title,
      quoted_amount: numericPrice,
      discount: Math.max(0, (selectedCourse.fee || numericPrice) - numericPrice),
      final_amount: numericPrice,
      validity_days: 90,
      bde_id: req.user!.id,
      bde_name: `Super Admin (${req.user!.name})`,
      booking_date: now,
      payment_received: true,
      payment_amount: numericPrice,
      payment_mode: (payment_mode as any) || 'DIRECT_SUPER_ADMIN',
      transaction_id: transaction_id || `DIR_${Date.now().toString(36).toUpperCase()}`,
      payment_verification_status: 'PAYMENT_CONFIRMED',
      admin_approved: true,
      superadmin_approved: true,
      superadmin_approved_by: req.user!.name,
      superadmin_approved_at: now,
    },
    created_at: now,
    updated_at: now,
    history: [
      {
        timestamp: now,
        from_status: 'DIRECT_ISSUANCE',
        to_status: 'ENROLLED',
        note: `Direct Student ID & Password issued by Super Admin ${req.user!.name} for ${selectedCourse.title} at ₹${numericPrice.toLocaleString('en-IN')} (90-day validity).`,
        actor_name: req.user!.name,
        actor_role: req.user!.role,
      }
    ]
  };
  (db.get('leads') || []).unshift(directLead);

  const directAdmission: AdmissionRequest = {
    id: admissionId,
    lead_id: leadId,
    student_name: directLead.name,
    student_phone: cleanPhone,
    student_whatsapp: cleanPhone,
    student_email: cleanEmail,
    college: directLead.college,
    qualification: directLead.qualification,
    year: directLead.year,
    city: directLead.city,
    learning_mode: 'HYBRID',
    course_id: selectedCourse.id,
    course_title: selectedCourse.title,
    standard_fee: selectedCourse.fee || numericPrice,
    standard_fee_paise: Math.round((selectedCourse.fee || numericPrice) * 100),
    quoted_amount: numericPrice,
    quoted_amount_paise: Math.round(numericPrice * 100),
    discount: Math.max(0, (selectedCourse.fee || numericPrice) - numericPrice),
    discount_paise: Math.round(Math.max(0, (selectedCourse.fee || numericPrice) - numericPrice) * 100),
    final_payable_amount: numericPrice,
    final_payable_amount_paise: Math.round(numericPrice * 100),
    approved_amount: numericPrice,
    approved_amount_paise: Math.round(numericPrice * 100),
    remarks: directLead.remarks,
    bde_id: req.user!.id,
    bde_name: `Super Admin (${req.user!.name})`,
    submission_timestamp: now,
    status: 'ENROLLED',
    admin_approved: true,
    superadmin_approved: true,
    superadmin_approved_by: req.user!.name,
    superadmin_approved_at: now,
    payment_status: 'PAID_DIRECTLY' as any,
    revisions: [],
    created_at: now,
    updated_at: now,
  };
  (db.get('admissionRequests') || []).unshift(directAdmission);

  const issued = await issueStudentAccountWithCredentials({
    name: directLead.name,
    phone: cleanPhone,
    email: cleanEmail,
    college: directLead.college,
    course_id: selectedCourse.id,
    price: numericPrice,
    mentor_id,
    student_id_custom,
    temp_password,
    payment_mode: payment_mode || 'DIRECT_SUPER_ADMIN',
    transaction_id: transaction_id || `DIR_${Date.now().toString(36).toUpperCase()}`,
    lead: directLead,
    admission: directAdmission,
    issuedByUser: { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
  });

  db.logAudit(
    { id: req.user!.id, deplorix_id: req.user!.deplorix_id, name: req.user!.name, role: req.user!.role },
    'DIRECT_STUDENT_CREDENTIALS_ISSUED',
    'STUDENT',
    `Super Admin directly issued Student ID ${issued.deplorix_id} to ${directLead.name} (${cleanPhone}) for ${selectedCourse.title} at ₹${numericPrice.toLocaleString('en-IN')}, valid 90 days until ${issued.valid_until}`,
    issued.studentUser.id
  );

  return res.json({
    message: `Direct ID (${issued.deplorix_id}) & Password issued for ${directLead.name}! Valid for 90 days until ${issued.valid_until}. Email & WhatsApp message ready.`,
    student_id: issued.deplorix_id,
    user_id: issued.studentUser.id,
    invoice_number: issued.invoice.invoice_number,
    course_id: issued.courseRecord.id,
    course_title: issued.courseRecord.title,
    temp_password: issued.temp_password,
    valid_until: issued.valid_until,
    validity_days: 90,
    whatsapp_share_url: issued.whatsapp_share_url,
    whatsapp_message: issued.whatsapp_message,
    email_dispatched_to: issued.email_dispatched_to,
    phone_dispatched_to: issued.phone_dispatched_to,
    qr_verify_url: issued.qr_verify_url,
    invoice: issued.invoice,
    lead: directLead,
    user: {
      id: issued.studentUser.id,
      deplorix_id: issued.studentUser.deplorix_id,
      name: issued.studentUser.name,
      email: issued.studentUser.email,
      phone: issued.studentUser.phone,
      role: 'STUDENT',
      access_expires_at: issued.studentUser.access_expires_at,
    },
  });
});

