import { db } from './db.ts';
import { broadcastRealtimeEvent } from './realtimeBus.ts';
import { syncWhatsAppLogToSupabase } from './supabase.ts';

export const OFFICIAL_WHATSAPP_NUMBER = (process.env.COMPANY_WHATSAPP_NUMBER || '9945831090').replace(/\D/g, '').slice(-10) || '9945831090';
export const OFFICIAL_WHATSAPP_E164 = `+91${OFFICIAL_WHATSAPP_NUMBER}`;
export const OFFICIAL_WHATSAPP_DISPLAY = `+91 ${OFFICIAL_WHATSAPP_NUMBER}`;
export const OFFICIAL_COMPANY_EMAIL = process.env.COMPANY_EMAIL || 'deplorixtechnologies@gmail.com';
export const WHATSAPP_CLOUD_API_VERSION = process.env.WHATSAPP_API_VERSION || 'v21.0';

export type WhatsAppTemplateId =
  | 'CREDENTIALS_INVOICE'
  | 'CLASS_REMINDER'
  | 'PROGRESS_UPDATE'
  | 'ATTENDANCE_ALERT'
  | 'MILESTONE_POST'
  | 'ASSESSMENT_RESULT'
  | 'COURSE_COMPLETION'
  | 'CUSTOM';

export interface WhatsAppTemplateDefinition {
  id: WhatsAppTemplateId;
  name: string;
  category: 'ONBOARDING' | 'ACADEMICS' | 'ATTENDANCE' | 'ACHIEVEMENT' | 'GENERAL';
  description: string;
  meta_template_name: string;
  language_code: string;
  variables: Array<{
    key: string;
    label: string;
    defaultValue: string;
  }>;
  body_pattern: string;
}

export const WHATSAPP_TEMPLATE_CATALOG: Record<WhatsAppTemplateId, WhatsAppTemplateDefinition> = {
  CREDENTIALS_INVOICE: {
    id: 'CREDENTIALS_INVOICE',
    name: 'Credentials & Admission Welcome',
    category: 'ONBOARDING',
    description: 'Sends DeploriX ID, login password, 90-day validity end date, invoice reference, and QR verification link.',
    meta_template_name: 'deplorix_student_welcome_credentials',
    language_code: 'en',
    variables: [
      { key: 'student_name', label: 'Student Name', defaultValue: 'Student' },
      { key: 'deplorix_id', label: 'DeploriX ID', defaultValue: 'DLX-STU-PENDING' },
      { key: 'temp_password', label: 'Temporary Password', defaultValue: 'Issued Privately' },
      { key: 'course_title', label: 'Course Name', defaultValue: 'DeploriX Program' },
      { key: 'valid_until', label: '90-Day Valid Until', defaultValue: '90 Days from Enrollment' },
      { key: 'invoice_number', label: 'Invoice Number', defaultValue: 'Issued in Portal' },
      { key: 'verify_url', label: 'QR Verification Link', defaultValue: '/verify' },
    ],
    body_pattern:
      `🎉 *Welcome to DeploriX Learn, {{student_name}}!*\n` +
      `Your admission is confirmed for *{{course_title}}*.\n\n` +
      `👤 *Student ID:* {{deplorix_id}}\n` +
      `🔑 *Password:* {{temp_password}}\n` +
      `⏳ *Active Access:* 90 Days (Valid until {{valid_until}})\n` +
      `🧾 *Invoice Ref:* {{invoice_number}}\n` +
      `🪪 *QR Verification:* {{verify_url}}\n\n` +
      `Your progress, attendance, and 90-day curriculum begin at Day 1.\n` +
      `— *DeploriX Technologies* (+91 ${OFFICIAL_WHATSAPP_NUMBER} | ${OFFICIAL_COMPANY_EMAIL})`,
  },

  CLASS_REMINDER: {
    id: 'CLASS_REMINDER',
    name: '10-Minute Live Class Reminder',
    category: 'ACADEMICS',
    description: 'Notifies enrolled students 10 minutes before live mentorship sessions with Google Meet details.',
    meta_template_name: 'deplorix_class_reminder_10m',
    language_code: 'en',
    variables: [
      { key: 'student_name', label: 'Student Name', defaultValue: 'Fellow' },
      { key: 'topic', label: 'Session Topic', defaultValue: 'Live Mentorship & Architecture Review' },
      { key: 'session_time', label: 'Session Time', defaultValue: 'In 10 Minutes' },
      { key: 'mentor_name', label: 'Mentor Name', defaultValue: 'Assigned Faculty Mentor' },
      { key: 'meet_link', label: 'Meeting URL', defaultValue: 'https://meet.google.com/dlx-live-cohort' },
    ],
    body_pattern:
      `⏰ *Live Class Reminder — DeploriX Learn*\n` +
      `Hello {{student_name}},\n` +
      `Your live session *"{{topic}}"* begins *{{session_time}}*.\n\n` +
      `👨‍🏫 *Mentor:* {{mentor_name}}\n` +
      `🔗 *Join Session:* {{meet_link}}\n\n` +
      `Please join 5 minutes early.\n` +
      `— *DeploriX Desk* (+91 ${OFFICIAL_WHATSAPP_NUMBER})`,
  },

  PROGRESS_UPDATE: {
    id: 'PROGRESS_UPDATE',
    name: 'Student Progress & Analytics Update',
    category: 'ACADEMICS',
    description: 'Broadcasts live course progress, attendance percentage, XP, streak, and active day counter.',
    meta_template_name: 'deplorix_student_progress_update',
    language_code: 'en',
    variables: [
      { key: 'student_name', label: 'Student Name', defaultValue: 'Fellow' },
      { key: 'deplorix_id', label: 'DeploriX ID', defaultValue: 'DLX-STU' },
      { key: 'course_title', label: 'Course Name', defaultValue: 'Enrolled Program' },
      { key: 'progress_percentage', label: 'Course Progress %', defaultValue: '0' },
      { key: 'attendance_percentage', label: 'Attendance %', defaultValue: '0' },
      { key: 'xp', label: 'Total XP', defaultValue: '0' },
      { key: 'streak', label: 'Active Streak Days', defaultValue: '0' },
      { key: 'current_day', label: 'Current Day (/90)', defaultValue: '1' },
    ],
    body_pattern:
      `📊 *Official Progress Update — DeploriX Learn*\n` +
      `Hello {{student_name}} ({{deplorix_id}}),\n\n` +
      `📚 *Course:* {{course_title}}\n` +
      `📈 *Course Progress:* {{progress_percentage}}%\n` +
      `🗓️ *Attendance Rate:* {{attendance_percentage}}%\n` +
      `⚡ *XP Earned:* {{xp}} XP\n` +
      `🔥 *Current Streak:* {{streak}} Days (Day {{current_day}}/90)\n\n` +
      `Keep building daily! Reach out anytime for 1-on-1 mentor support.\n` +
      `— *DeploriX Academy* (+91 ${OFFICIAL_WHATSAPP_NUMBER} | ${OFFICIAL_COMPANY_EMAIL})`,
  },

  ATTENDANCE_ALERT: {
    id: 'ATTENDANCE_ALERT',
    name: 'Attendance Compliance Warning',
    category: 'ATTENDANCE',
    description: 'Alerts students when attendance rate drops below institutional requirement and outlines regularization.',
    meta_template_name: 'deplorix_attendance_warning',
    language_code: 'en',
    variables: [
      { key: 'student_name', label: 'Student Name', defaultValue: 'Fellow' },
      { key: 'deplorix_id', label: 'DeploriX ID', defaultValue: 'DLX-STU' },
      { key: 'attendance_percentage', label: 'Current Attendance %', defaultValue: '0' },
      { key: 'required_percentage', label: 'Required Attendance %', defaultValue: '85' },
      { key: 'mentor_name', label: 'Mentor Name', defaultValue: 'Assigned Faculty Mentor' },
    ],
    body_pattern:
      `⚠️ *Attendance Notice — DeploriX Learn*\n` +
      `Dear {{student_name}} ({{deplorix_id}}),\n\n` +
      `Your recorded attendance is currently *{{attendance_percentage}}%* (Institutional target: *{{required_percentage}}%*).\n` +
      `Please attend upcoming live mentorship sessions consistently or submit an attendance regularization note to *{{mentor_name}}*.\n\n` +
      `— *DeploriX Academic Desk* (+91 ${OFFICIAL_WHATSAPP_NUMBER})`,
  },

  MILESTONE_POST: {
    id: 'MILESTONE_POST',
    name: '3-Day & Coding Milestone Alert',
    category: 'ACHIEVEMENT',
    description: 'Celebrates completed modules, LeetCode streaks, and 3-day roadmap milestones.',
    meta_template_name: 'deplorix_milestone_unlocked',
    language_code: 'en',
    variables: [
      { key: 'student_name', label: 'Student Name', defaultValue: 'Fellow' },
      { key: 'milestone_title', label: 'Milestone Achieved', defaultValue: 'Curriculum Milestone' },
      { key: 'streak', label: 'Streak Days', defaultValue: '0' },
      { key: 'xp', label: 'XP Earned', defaultValue: '0' },
    ],
    body_pattern:
      `🚀 *Milestone Unlocked, {{student_name}}!*\n` +
      `Congratulations on completing *{{milestone_title}}*.\n\n` +
      `🔥 *Active Streak:* {{streak}} Days\n` +
      `🏆 *XP Balance:* {{xp}} XP\n\n` +
      `Publish your milestone card directly from your Achievements dashboard.\n` +
      `— *DeploriX Technologies* (+91 ${OFFICIAL_WHATSAPP_NUMBER})`,
  },

  ASSESSMENT_RESULT: {
    id: 'ASSESSMENT_RESULT',
    name: 'Technical Assessment Evaluation',
    category: 'ACADEMICS',
    description: 'Delivers proctored assessment scores and mentor feedback directly to student WhatsApp.',
    meta_template_name: 'deplorix_assessment_result',
    language_code: 'en',
    variables: [
      { key: 'student_name', label: 'Student Name', defaultValue: 'Fellow' },
      { key: 'assessment_title', label: 'Assessment Title', defaultValue: 'Technical Evaluation' },
      { key: 'score', label: 'Score Achieved', defaultValue: '0' },
      { key: 'total_marks', label: 'Maximum Marks', defaultValue: '100' },
      { key: 'feedback', label: 'Mentor Feedback', defaultValue: 'Evaluation recorded on transcript.' },
    ],
    body_pattern:
      `📝 *Assessment Result Published — DeploriX Learn*\n` +
      `Hello {{student_name}},\n\n` +
      `📌 *Assessment:* {{assessment_title}}\n` +
      `🎯 *Score:* {{score}} / {{total_marks}}\n` +
      `💬 *Feedback:* {{feedback}}\n\n` +
      `View your updated Academic Ledger in the portal.\n` +
      `— *DeploriX Academy* (+91 ${OFFICIAL_WHATSAPP_NUMBER})`,
  },

  COURSE_COMPLETION: {
    id: 'COURSE_COMPLETION',
    name: 'Course Completion & Certificate Issued',
    category: 'ACHIEVEMENT',
    description: 'Notifies graduate students of issued certificate ID and QR verification portal link.',
    meta_template_name: 'deplorix_certificate_issued',
    language_code: 'en',
    variables: [
      { key: 'student_name', label: 'Student Name', defaultValue: 'Fellow' },
      { key: 'deplorix_id', label: 'DeploriX ID', defaultValue: 'DLX-STU' },
      { key: 'course_title', label: 'Course Title', defaultValue: 'DeploriX Engineering Program' },
      { key: 'certificate_id', label: 'Certificate ID', defaultValue: 'DLX-CERT-PENDING' },
      { key: 'verify_url', label: 'QR Verification Link', defaultValue: '/verify' },
    ],
    body_pattern:
      `🎓 *Course Completion Certificate Issued!*\n` +
      `Congratulations *{{student_name}}* ({{deplorix_id}})!\n\n` +
      `Your official completion certificate for *{{course_title}}* is ready.\n` +
      `📜 *Certificate ID:* {{certificate_id}}\n` +
      `🔗 *Verify Online:* {{verify_url}}\n\n` +
      `— *DeploriX Technologies Pvt. Ltd.* (+91 ${OFFICIAL_WHATSAPP_NUMBER} | ${OFFICIAL_COMPANY_EMAIL})`,
  },

  CUSTOM: {
    id: 'CUSTOM',
    name: 'Official Admin Broadcast',
    category: 'GENERAL',
    description: 'Custom admin/mentor announcement stamped with DeploriX official number +91 9945831090.',
    meta_template_name: 'deplorix_official_notice',
    language_code: 'en',
    variables: [
      { key: 'student_name', label: 'Recipient Name', defaultValue: 'Fellow' },
      { key: 'message', label: 'Custom Message', defaultValue: 'Official update from DeploriX Academy.' },
    ],
    body_pattern:
      `📢 *DeploriX Academy Official Notice*\n` +
      `Hello {{student_name}},\n\n` +
      `{{message}}\n\n` +
      `— *DeploriX Technologies* (+91 ${OFFICIAL_WHATSAPP_NUMBER} | ${OFFICIAL_COMPANY_EMAIL})`,
  },
};

export function normalizeWhatsAppPhone(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `91${digits.slice(1)}`;
  return digits;
}

export function listWhatsAppTemplates(): WhatsAppTemplateDefinition[] {
  return Object.values(WHATSAPP_TEMPLATE_CATALOG);
}

export function renderWhatsAppTemplate(
  templateId: string,
  variables: Record<string, string | number | undefined | null> = {}
): {
  template: WhatsAppTemplateDefinition;
  rendered_text: string;
  meta_template_name: string;
  ordered_parameters: string[];
} {
  const normalizedKey = (templateId || 'CUSTOM').toUpperCase() as WhatsAppTemplateId;
  const template = WHATSAPP_TEMPLATE_CATALOG[normalizedKey] || WHATSAPP_TEMPLATE_CATALOG.CUSTOM;

  const resolvedVars: Record<string, string> = {};
  for (const field of template.variables) {
    const raw = variables[field.key];
    resolvedVars[field.key] = raw !== undefined && raw !== null && String(raw).trim() !== '' ? String(raw) : field.defaultValue;
  }

  // Merge any extra keys passed dynamically
  for (const [k, v] of Object.entries(variables)) {
    if (v !== undefined && v !== null && !(k in resolvedVars)) {
      resolvedVars[k] = String(v);
    }
  }

  let renderedText = template.body_pattern;
  for (const [k, v] of Object.entries(resolvedVars)) {
    renderedText = renderedText.replace(new RegExp(`\\{\\{\\s*${k}\\s*\\}\\}`, 'g'), v);
  }
  renderedText = renderedText.replace(/\{\{[^}]+\}\}/g, '');

  const orderedParameters = template.variables.map((v) => resolvedVars[v.key] || v.defaultValue);

  return {
    template,
    rendered_text: renderedText,
    meta_template_name: template.meta_template_name,
    ordered_parameters: orderedParameters,
  };
}

export function buildStudentTemplateVariables(studentOrUserId: string): Record<string, string> {
  const students = db.get('students') || [];
  const users = db.get('users') || [];
  const courses = db.get('courses') || [];
  const mentors = db.get('mentors') || [];

  const student = students.find(
    (s) => s.id === studentOrUserId || s.user_id === studentOrUserId || s.deplorix_id === studentOrUserId
  );
  const user = users.find(
    (u) => u.id === (student?.user_id || studentOrUserId) || u.deplorix_id === studentOrUserId
  );
  const course = courses.find((c) => c.id === student?.course_id);
  const mentor = mentors.find((m) => m.id === student?.mentor_id || m.user_id === student?.mentor_id);

  const enrollmentDate = student?.enrollment_date || user?.created_at;
  const currentDay = enrollmentDate
    ? Math.max(1, Math.min(90, Math.floor((Date.now() - new Date(enrollmentDate).getTime()) / 86400000) + 1))
    : 1;

  return {
    student_name: user?.name || student?.name || 'Fellow',
    deplorix_id: student?.deplorix_id || user?.deplorix_id || 'DLX-STU-PENDING',
    course_title: course?.title || (student as any)?.course_title || 'DeploriX Track',
    progress_percentage: String(student?.course_progress ?? 0),
    attendance_percentage: String(student?.attendance_percentage ?? 0),
    xp: String(student?.xp ?? 0),
    streak: String(student?.streak ?? 0),
    current_day: String(currentDay),
    valid_until:
      student?.valid_until ||
      (user?.access_expires_at ? user.access_expires_at.split('T')[0] : '90 Days from Enrollment'),
    mentor_name: mentor?.name || 'Assigned Faculty Mentor',
    verify_url: `/verify?id=${encodeURIComponent(student?.deplorix_id || user?.deplorix_id || '')}`,
  };
}

export interface WhatsAppCloudDispatchResult {
  success: boolean;
  delivery_mode: 'META_CLOUD_API' | 'LOCAL_QUEUE';
  cloud_api_message_id?: string;
  cloud_api_error?: string;
  sender_phone: string;
  to_phone: string;
  normalized_to_phone: string;
}

export async function sendViaWhatsAppBusinessCloudApi(params: {
  to_phone: string;
  rendered_text: string;
  meta_template_name?: string;
  language_code?: string;
  ordered_parameters?: string[];
  use_meta_template?: boolean;
}): Promise<WhatsAppCloudDispatchResult> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const normalizedTo = normalizeWhatsAppPhone(params.to_phone);

  if (!phoneNumberId || !accessToken || normalizedTo.length < 10) {
    return {
      success: true,
      delivery_mode: 'LOCAL_QUEUE',
      sender_phone: OFFICIAL_WHATSAPP_DISPLAY,
      to_phone: params.to_phone,
      normalized_to_phone: normalizedTo,
    };
  }

  const endpoint = `https://graph.facebook.com/${WHATSAPP_CLOUD_API_VERSION}/${phoneNumberId}/messages`;
  const payload =
    params.use_meta_template && params.meta_template_name
      ? {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: normalizedTo,
          type: 'template',
          template: {
            name: params.meta_template_name,
            language: { code: params.language_code || 'en' },
            components:
              params.ordered_parameters && params.ordered_parameters.length > 0
                ? [
                    {
                      type: 'body',
                      parameters: params.ordered_parameters.map((text) => ({ type: 'text', text })),
                    },
                  ]
                : [],
          },
        }
      : {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: normalizedTo,
          type: 'text',
          text: {
            preview_url: true,
            body: params.rendered_text,
          },
        };

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data: any = await resp.json().catch(() => ({}));
    if (resp.ok) {
      return {
        success: true,
        delivery_mode: 'META_CLOUD_API',
        cloud_api_message_id: data?.messages?.[0]?.id,
        sender_phone: OFFICIAL_WHATSAPP_DISPLAY,
        to_phone: params.to_phone,
        normalized_to_phone: normalizedTo,
      };
    }

    return {
      success: false,
      delivery_mode: 'META_CLOUD_API',
      cloud_api_error: data?.error?.message || `HTTP ${resp.status}`,
      sender_phone: OFFICIAL_WHATSAPP_DISPLAY,
      to_phone: params.to_phone,
      normalized_to_phone: normalizedTo,
    };
  } catch (err: any) {
    return {
      success: false,
      delivery_mode: 'META_CLOUD_API',
      cloud_api_error: err?.message || 'WhatsApp Cloud API network error',
      sender_phone: OFFICIAL_WHATSAPP_DISPLAY,
      to_phone: params.to_phone,
      normalized_to_phone: normalizedTo,
    };
  }
}

export function dispatchWhatsAppMessage(params: {
  to_phone: string;
  to_name: string;
  template_type?: string;
  recipient_role?: string;
  lead_id?: string;
  student_id?: string;
  message?: string;
  variables?: Record<string, string | number | undefined | null>;
  actor_name?: string;
  use_meta_template?: boolean;
}) {
  const templateType = (params.template_type || 'CUSTOM').toUpperCase();
  const autoVars = params.student_id ? buildStudentTemplateVariables(params.student_id) : {};
  const mergedVars: Record<string, string | number | undefined | null> = {
    student_name: params.to_name || autoVars.student_name || 'Fellow',
    ...autoVars,
    ...(params.variables || {}),
  };

  if (params.message && templateType === 'CUSTOM') {
    mergedVars.message = params.message;
  }

  const rendered = renderWhatsAppTemplate(templateType, mergedVars);
  const finalBody = params.message?.trim() ? params.message.trim() : rendered.rendered_text;
  const now = new Date().toISOString();

  const normalizedTo = normalizeWhatsAppPhone(params.to_phone);
  const cloudConfigured = Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN);
  const whatsappShareUrl = normalizedTo
    ? `https://api.whatsapp.com/send?phone=${normalizedTo}&text=${encodeURIComponent(finalBody)}`
    : '';

  const logEntry = {
    id: `wa_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    to_phone: params.to_phone,
    sender_phone: OFFICIAL_WHATSAPP_DISPLAY,
    sender_email: OFFICIAL_COMPANY_EMAIL,
    to_name: params.to_name || mergedVars.student_name || 'Fellow',
    template_type: templateType,
    meta_template_name: rendered.meta_template_name,
    recipient_role: params.recipient_role || 'STUDENT',
    lead_id: params.lead_id,
    student_id: params.student_id,
    student_name: params.to_name || String(mergedVars.student_name || 'Fellow'),
    phone: params.to_phone,
    type: templateType,
    message: finalBody,
    whatsapp_share_url: whatsappShareUrl,
    status: (cloudConfigured ? 'DELIVERED' : 'SENT') as 'DELIVERED' | 'SENT',
    delivery_mode: cloudConfigured ? 'META_CLOUD_API' : 'LOCAL_QUEUE',
    dispatched_at: now,
    sent_at: now,
    actor_name: params.actor_name || 'System Automation',
  };

  const logs = db.get('whatsappLogs') as any[];
  logs.unshift(logEntry);
  if (logs.length > 200) logs.pop();
  db.save();

  // Trigger non-blocking WhatsApp Business Cloud API request + update delivery ID if received
  sendViaWhatsAppBusinessCloudApi({
    to_phone: params.to_phone,
    rendered_text: finalBody,
    meta_template_name: rendered.meta_template_name,
    language_code: rendered.template.language_code,
    ordered_parameters: rendered.ordered_parameters,
    use_meta_template: params.use_meta_template,
  })
    .then((cloudRes) => {
      if (cloudRes.cloud_api_message_id) {
        (logEntry as any).cloud_api_message_id = cloudRes.cloud_api_message_id;
        (logEntry as any).status = 'DELIVERED';
        db.save();
      }
      syncWhatsAppLogToSupabase(logEntry as any).catch(() => {});
    })
    .catch(() => {
      syncWhatsAppLogToSupabase(logEntry as any).catch(() => {});
    });

  broadcastRealtimeEvent({
    event: 'whatsapp_dispatched',
    entity: 'WHATSAPP',
    action: 'SENT',
    data: {
      id: logEntry.id,
      to_phone: params.to_phone,
      sender_phone: OFFICIAL_WHATSAPP_DISPLAY,
      sender_email: OFFICIAL_COMPANY_EMAIL,
      to_name: logEntry.to_name,
      template_type: templateType,
      whatsapp_share_url: whatsappShareUrl,
    },
    target_role: 'SUPER_ADMIN',
  });

  return logEntry;
}

export function getWhatsAppGatewayStatus() {
  const configured = Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN);
  return {
    sender_number: OFFICIAL_WHATSAPP_NUMBER,
    sender_e164: OFFICIAL_WHATSAPP_E164,
    sender_display: OFFICIAL_WHATSAPP_DISPLAY,
    company_email: OFFICIAL_COMPANY_EMAIL,
    cloud_api_configured: configured,
    api_version: WHATSAPP_CLOUD_API_VERSION,
    phone_number_id_configured: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID),
    templates_count: Object.keys(WHATSAPP_TEMPLATE_CATALOG).length,
    templates: listWhatsAppTemplates().map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      meta_template_name: t.meta_template_name,
    })),
  };
}
