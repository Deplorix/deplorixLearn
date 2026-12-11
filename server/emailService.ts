import crypto from 'crypto';
import nodemailer, { type Transporter } from 'nodemailer';
import type { EmailDispatchRecord } from './types.ts';
import { db } from './db.ts';
import { syncEmailLogToSupabase } from './supabase.ts';

export const COMPANY_EMAIL = (process.env.COMPANY_EMAIL || 'deplorixtechnologies@gmail.com').trim();
export const COMPANY_WHATSAPP_NUMBER =
  (process.env.COMPANY_WHATSAPP_NUMBER || '9945831090').replace(/\D/g, '').slice(-10) || '9945831090';

let mailTransporter: Transporter | null = null;

function isSmtpConfigured(): boolean {
  const user = (process.env.SMTP_USER || COMPANY_EMAIL).trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  return Boolean(user && pass);
}

function getTransporter(): Transporter | null {
  const user = (process.env.SMTP_USER || COMPANY_EMAIL).trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  if (!user || !pass) return null;

  if (!mailTransporter) {
    mailTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: { user, pass },
    });
  }
  return mailTransporter;
}

export interface SendEmailOptions {
  to: string;
  recipientName: string;
  subject: string;
  template: 'WELCOME' | 'DAILY_90DAY_RECAP' | 'INVOICE' | 'CERTIFICATE' | 'SYSTEM_ALERT';
  html?: string;
  data?: Record<string, any>;
}

function buildEmailHtml(opts: SendEmailOptions): string {
  if (opts.html) return opts.html;

  if (opts.template === 'WELCOME' || opts.template === 'INVOICE') {
    const deplorixId = opts.data?.deplorix_id || 'DLX-STU-PENDING';
    const password = opts.data?.temp_password || opts.data?.password || 'As configured';
    const courseTitle = opts.data?.course_title || 'DeploriX Program';
    const validUntil = opts.data?.valid_until
      ? new Date(opts.data.valid_until).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : '90 Days from enrollment';
    const invoiceNumber = opts.data?.invoice_number || '';
    const totalAmount = opts.data?.total_amount !== undefined ? Number(opts.data.total_amount) : undefined;
    const mentorName = opts.data?.mentor_name || 'Assigned Faculty Mentor';
    const verifyUrl = opts.data?.qr_verify_url || '';

    return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #0f172a; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #6d28d9; margin: 0 0 8px 0;">DeploriX Learn — Enrollment & Credentials</h2>
        <p style="margin: 0 0 16px 0; color: #475569;">Dear ${opts.recipientName}, your official student credentials and course access are now active for <strong>90 days</strong>.</p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #6d28d9; padding: 14px 16px; border-radius: 8px; margin: 16px 0;">
          <p style="margin: 4px 0;"><strong>Student ID:</strong> ${deplorixId}</p>
          <p style="margin: 4px 0;"><strong>Password:</strong> ${password}</p>
          <p style="margin: 4px 0;"><strong>Enrolled Course:</strong> ${courseTitle}</p>
          <p style="margin: 4px 0;"><strong>Assigned Mentor:</strong> ${mentorName}</p>
          <p style="margin: 4px 0;"><strong>Access Valid Until (90 Days):</strong> ${validUntil}</p>
          ${invoiceNumber ? `<p style="margin: 4px 0;"><strong>Tax Invoice #:</strong> ${invoiceNumber}${totalAmount !== undefined ? ` (₹${totalAmount.toLocaleString('en-IN')})` : ''}</p>` : ''}
          ${verifyUrl ? `<p style="margin: 8px 0 0 0; font-size: 12px; color: #475569;">Verification Link: <a href="${verifyUrl}">${verifyUrl}</a></p>` : ''}
        </div>
        <p style="color: #64748b; font-size: 12px; margin-top: 24px;">
          DeploriX Technologies Pvt. Ltd. · Official Email: ${COMPANY_EMAIL} · Official WhatsApp: +91 ${COMPANY_WHATSAPP_NUMBER}
        </p>
      </div>
    `;
  }

  if (opts.template === 'DAILY_90DAY_RECAP') {
    const day = opts.data?.day || 1;
    const commit = opts.data?.commit_message || 'feat(core): atomic update';
    const hook = opts.data?.hook || 'Consistency milestone';
    return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 20px;">
          <span style="background: #7c3aed; color: #fff; padding: 4px 10px; border-radius: 6px; font-weight: bold; font-size: 12px;">DAY ${day} / 90</span>
          <span style="color: #64748b; font-size: 13px;">DeploriX Learn Daily Recap</span>
        </div>
        <h2 style="color: #0f172a; margin: 0 0 12px 0;">Daily Milestone Published</h2>
        <p style="color: #334155; line-height: 1.5;">Hi ${opts.recipientName}, your day ${day} progress has been logged.</p>
        <div style="background: #f1f5f9; border-radius: 8px; padding: 16px; margin: 16px 0;">
          <p style="margin: 0 0 8px 0; font-size: 12px; color: #64748b; font-weight: bold; text-transform: uppercase;">GitHub Commit</p>
          <code style="background: #0f172a; color: #38bdf8; padding: 6px 12px; border-radius: 6px; display: block; font-size: 13px; font-family: monospace;">${commit}</code>
        </div>
        <div style="background: #eff6ff; border-radius: 8px; padding: 16px; margin: 16px 0;">
          <p style="margin: 0 0 8px 0; font-size: 12px; color: #2563eb; font-weight: bold; text-transform: uppercase;">LinkedIn Summary</p>
          <blockquote style="margin: 0; color: #1e3a8a; font-style: italic;">"${hook}"</blockquote>
        </div>
        <p style="color: #64748b; font-size: 12px; margin-top: 20px;">Sent from ${COMPANY_EMAIL} · Official WhatsApp +91 ${COMPANY_WHATSAPP_NUMBER}</p>
      </div>
    `;
  }

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 20px; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 10px;">
      <p>Hello ${opts.recipientName},</p>
      <p>Here is your official communication regarding: <strong>${opts.subject}</strong></p>
      <p style="color: #64748b; font-size: 12px; margin-top: 20px;">From: DeploriX Technologies (${COMPANY_EMAIL}) · Official WhatsApp +91 ${COMPANY_WHATSAPP_NUMBER}</p>
    </div>
  `;
}

export function sendEmail(opts: SendEmailOptions): EmailDispatchRecord {
  const content = buildEmailHtml(opts);
  const smtpReady = isSmtpConfigured();

  const record: EmailDispatchRecord = {
    id: 'eml_' + crypto.randomBytes(6).toString('hex'),
    to: opts.to,
    sender_email: COMPANY_EMAIL,
    recipient_name: opts.recipientName,
    subject: opts.subject,
    template: opts.template,
    content_html: content,
    status: smtpReady ? 'SENT' : 'QUEUED',
    delivery_mode: smtpReady ? 'SMTP_GMAIL' : 'LOCAL_QUEUE',
    dispatched_at: new Date().toISOString(),
    metadata: {
      ...(opts.data || {}),
      sender_email: COMPANY_EMAIL,
      sender_whatsapp: `+91 ${COMPANY_WHATSAPP_NUMBER}`,
    },
  };

  const logs = db.get('emailLogs');
  logs.unshift(record);
  if (logs.length > 200) {
    logs.pop();
  }
  db.save();

  syncEmailLogToSupabase(record).catch(() => {});

  // Attempt live SMTP delivery strictly from deplorixtechnologies@gmail.com
  const transporter = getTransporter();
  if (transporter && opts.to && opts.to.includes('@')) {
    transporter
      .sendMail({
        from: `"DeploriX Technologies" <${COMPANY_EMAIL}>`,
        sender: COMPANY_EMAIL,
        replyTo: COMPANY_EMAIL,
        to: opts.to,
        subject: opts.subject,
        html: content,
      })
      .then((info) => {
        record.status = 'SENT';
        record.smtp_message_id = info?.messageId;
        db.save();
        syncEmailLogToSupabase(record).catch(() => {});
      })
      .catch((err) => {
        record.status = 'FAILED';
        record.smtp_error = err?.message || 'SMTP delivery failed';
        console.warn('[EmailService] SMTP delivery error:', record.smtp_error);
        db.save();
        syncEmailLogToSupabase(record).catch(() => {});
      });
  }

  return record;
}

export async function sendEmailAsync(opts: SendEmailOptions): Promise<EmailDispatchRecord> {
  const content = buildEmailHtml(opts);
  const smtpReady = isSmtpConfigured();

  const record: EmailDispatchRecord = {
    id: 'eml_' + crypto.randomBytes(6).toString('hex'),
    to: opts.to,
    sender_email: COMPANY_EMAIL,
    recipient_name: opts.recipientName,
    subject: opts.subject,
    template: opts.template,
    content_html: content,
    status: smtpReady ? 'SENT' : 'QUEUED',
    delivery_mode: smtpReady ? 'SMTP_GMAIL' : 'LOCAL_QUEUE',
    dispatched_at: new Date().toISOString(),
    metadata: {
      ...(opts.data || {}),
      sender_email: COMPANY_EMAIL,
      sender_whatsapp: `+91 ${COMPANY_WHATSAPP_NUMBER}`,
    },
  };

  const transporter = getTransporter();
  if (transporter && opts.to && opts.to.includes('@')) {
    try {
      const info = await transporter.sendMail({
        from: `"DeploriX Technologies" <${COMPANY_EMAIL}>`,
        sender: COMPANY_EMAIL,
        replyTo: COMPANY_EMAIL,
        to: opts.to,
        subject: opts.subject,
        html: content,
      });
      record.status = 'SENT';
      record.smtp_message_id = info?.messageId;
    } catch (err: any) {
      record.status = 'FAILED';
      record.smtp_error = err?.message || 'SMTP delivery failed';
    }
  }

  const logs = db.get('emailLogs');
  logs.unshift(record);
  if (logs.length > 200) logs.pop();
  db.save();
  await syncEmailLogToSupabase(record).catch(() => {});
  return record;
}

export function getEmailGatewayStatus() {
  return {
    sender_email: COMPANY_EMAIL,
    company_whatsapp: `+91 ${COMPANY_WHATSAPP_NUMBER}`,
    smtp_configured: isSmtpConfigured(),
    smtp_host: process.env.SMTP_HOST || 'smtp.gmail.com',
    smtp_port: Number(process.env.SMTP_PORT || 587),
    smtp_user: process.env.SMTP_USER || COMPANY_EMAIL,
  };
}

export function getEmailLogs(): EmailDispatchRecord[] {
  return [...(db.get('emailLogs') || [])];
}
