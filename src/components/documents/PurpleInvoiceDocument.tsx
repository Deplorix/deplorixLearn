import React from 'react';
import {
  Globe,
  Mail,
  Phone,
  MapPin,
  FileText,
  Calendar,
  User,
  Receipt,
  CheckCircle2,
  Clock,
  XCircle,
} from 'lucide-react';

export interface PurpleInvoiceLineItem {
  description: string;
  subDescription?: string;
  duration?: string;
  rateLabel?: string;
  amountLabel?: string;
  amount?: number;
  unit_price?: number;
  quantity?: number;
}

export interface PurpleInvoiceProps {
  id?: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate?: string;
  status?: 'PAID' | 'PENDING' | 'VOID' | string;
  studentName: string;
  studentEmail?: string;
  studentPhone?: string;
  studentAddress?: string;
  referenceId?: string;
  paymentTerms?: string;
  courseTitle?: string;
  duration?: string;
  subtotal: number;
  discount?: number;
  tax: number;
  taxRateLabel?: string;
  total: number;
  lineItems?: PurpleInvoiceLineItem[];
  signatoryName?: string;
}

function formatDateReadable(val?: string): string {
  if (!val) return new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  const dt = new Date(val);
  if (isNaN(dt.getTime())) return val;
  return dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

export const PurpleInvoiceDocument: React.FC<PurpleInvoiceProps> = ({
  id = 'invoice-printable-doc',
  invoiceNumber,
  issueDate,
  dueDate,
  status = 'PAID',
  studentName,
  studentEmail,
  studentPhone,
  studentAddress,
  referenceId,
  paymentTerms = 'Due Upon Receipt / Paid',
  courseTitle = 'Web Development & Engineering Program',
  duration = '90 Days',
  subtotal,
  discount = 0,
  tax,
  taxRateLabel = 'GST (18%)',
  total,
  lineItems,
  signatoryName = 'Authorized Signatory',
}) => {
  const normalizedStatus = String(status || 'PAID').toUpperCase();
  const isPaid = normalizedStatus === 'PAID';
  const isVoid = normalizedStatus === 'VOID';

  const resolvedRows: PurpleInvoiceLineItem[] =
    lineItems && lineItems.length > 0
      ? [
          ...lineItems.map((item) => ({
            description: item.description,
            subDescription: item.subDescription || courseTitle,
            duration: item.duration || duration,
            rateLabel:
              item.rateLabel ||
              `₹ ${(Number(item.unit_price ?? item.amount ?? 0)).toLocaleString('en-IN')}`,
            amountLabel:
              item.amountLabel ||
              `₹ ${(Number(item.amount ?? item.unit_price ?? 0)).toLocaleString('en-IN')}`,
          })),
          {
            description: 'Certificate & Documentation',
            subDescription: 'Offer Letter, Completion Certificate, Verification QR Pass',
            duration: '-',
            rateLabel: '-',
            amountLabel: 'Included',
          },
          {
            description: '1-on-1 Mentorship & Project Exposure',
            subDescription: 'Individual mentor tracking, 90-day GitHub & LeetCode sprint access',
            duration: '-',
            rateLabel: '-',
            amountLabel: 'Included',
          },
        ]
      : [
          {
            description: courseTitle || '90-Day Course Enrollment',
            subDescription: 'Program Tuition Fee (90-Day Validity)',
            duration: duration || '90 Days',
            rateLabel: `₹ ${Number(subtotal || 0).toLocaleString('en-IN')}`,
            amountLabel: `₹ ${Number(subtotal || 0).toLocaleString('en-IN')}`,
          },
          {
            description: 'Certificate & Documentation',
            subDescription: 'Offer Letter, Completion Certificate, Verification QR Pass',
            duration: '-',
            rateLabel: '-',
            amountLabel: 'Included',
          },
          {
            description: '1-on-1 Mentorship & Project Exposure',
            subDescription: 'Individual mentor tracking and real-time project reviews',
            duration: '-',
            rateLabel: '-',
            amountLabel: 'Included',
          },
        ];

  return (
    <div
      id={id}
      className="relative bg-white rounded-3xl border border-[#EDE9FE] shadow-sm overflow-hidden text-slate-800 font-sans print:shadow-none print:border-none print:rounded-none"
    >
      {/* Subtle top-right decorative lavender glow matching Modern Purple Template */}
      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#F3E8FF]/60" />

      <div className="relative z-10 p-6 sm:p-10 space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] text-white font-extrabold text-2xl flex items-center justify-center shadow-sm shrink-0">
              D
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                DeploriX <span className="text-[#7C3AED]">Technologies</span>
              </h2>
              <p className="text-[10px] font-semibold tracking-[0.26em] text-slate-400 uppercase mt-1">
                BUILD · LEARN · GROW
              </p>
            </div>
          </div>

          <div className="space-y-1.5 text-[11px] text-slate-600 sm:text-left">
            <div className="flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
              <span>www.deplorixtechnologies.site</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
              <span className="font-medium text-slate-700">deplorixtechnologies@gmail.com</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
              <span className="font-medium tabular-nums">+91 9945831090</span>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#7C3AED] shrink-0 mt-0.5" />
              <span className="leading-snug">
                Electronic City Post, Hosur Road,<br />
                Bengaluru, Karnataka - 560100
              </span>
            </div>
          </div>
        </div>

        {/* Hero Lavender Card */}
        <div className="rounded-2xl bg-[#F6F3FF] border border-[#E9D5FF] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#EDE9FE] border border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <span className="text-[11px] font-bold tracking-[0.16em] text-[#7C3AED] uppercase block">
                INVOICE
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight leading-none">
                Invoice
              </h1>
              <p className="text-xs text-slate-500 pt-1">
                Thank you for your support. Please find the details of your invoice below.
              </p>
            </div>
          </div>

          <div className="self-start sm:self-center">
            <span className="inline-block px-3.5 py-1.5 rounded-lg bg-[#EDE9FE] text-[#6D28D9] font-mono text-xs font-bold tracking-wide">
              {invoiceNumber}
            </span>
          </div>
        </div>

        {/* 3-Column Meta Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-2 px-1 border-b border-slate-100 pb-4 text-xs">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-4 h-4 text-[#7C3AED] shrink-0" />
            <div>
              <span className="text-[11px] text-slate-400 block">Invoice Date</span>
              <span className="font-bold text-slate-900 tabular-nums">{formatDateReadable(issueDate)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:border-l sm:border-slate-200 sm:pl-4">
            <Calendar className="w-4 h-4 text-[#7C3AED] shrink-0" />
            <div>
              <span className="text-[11px] text-slate-400 block">Due Date</span>
              <span className="font-bold text-slate-900 tabular-nums">{formatDateReadable(dueDate || issueDate)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-start gap-3 sm:border-l sm:border-slate-200 sm:pl-4">
            <span className="text-[11px] text-slate-400">Payment Status</span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${
                isPaid
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : isVoid
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {isPaid ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : isVoid ? (
                <XCircle className="w-3.5 h-3.5" />
              ) : (
                <Clock className="w-3.5 h-3.5" />
              )}
              <span>{isPaid ? 'Paid' : isVoid ? 'Void' : 'Pending'}</span>
            </span>
          </div>
        </div>

        {/* Two Cards: BILL TO & INVOICE DETAILS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#7C3AED] font-bold tracking-wider uppercase text-[11px]">
              <User className="w-4 h-4" />
              <span>BILL TO</span>
            </div>
            <div className="space-y-1.5 text-slate-600">
              <p className="text-sm font-extrabold text-slate-900">{studentName || 'Student'}</p>
              <p>
                <span className="text-slate-400 mr-1.5">Email:</span>
                <span className="text-slate-800">{studentEmail || 'Not provided'}</span>
              </p>
              <p>
                <span className="text-slate-400 mr-1.5">Phone:</span>
                <span className="text-slate-800 tabular-nums">{studentPhone || 'Not provided'}</span>
              </p>
              <p>
                <span className="text-slate-400 mr-1.5">Institution:</span>
                <span className="text-slate-800">{studentAddress || 'DeploriX Academy Learner'}</span>
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#7C3AED] font-bold tracking-wider uppercase text-[11px]">
              <Receipt className="w-4 h-4" />
              <span>INVOICE DETAILS</span>
            </div>
            <div className="grid grid-cols-[115px_1fr] gap-y-1.5 text-xs">
              <span className="text-slate-400">Invoice Number :</span>
              <span className="font-bold text-slate-900 font-mono">{invoiceNumber}</span>

              <span className="text-slate-400">Invoice Date :</span>
              <span className="font-semibold text-slate-800 tabular-nums">{formatDateReadable(issueDate)}</span>

              <span className="text-slate-400">Due Date :</span>
              <span className="font-semibold text-slate-800 tabular-nums">{formatDateReadable(dueDate || issueDate)}</span>

              <span className="text-slate-400">Payment Terms :</span>
              <span className="font-semibold text-slate-800">{paymentTerms}</span>

              <span className="text-slate-400">Reference ID :</span>
              <span className="font-bold text-[#6D28D9] font-mono">{referenceId || 'DLX-STUDENT'}</span>
            </div>
          </div>
        </div>

        {/* Itemized Purple-Header Table */}
        <div className="rounded-2xl border border-[#EDE9FE] overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F3FF] border-b border-[#EDE9FE] text-[#7C3AED] font-bold">
              <tr>
                <th className="py-3 px-4 w-10">#</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-center">Duration</th>
                <th className="py-3 px-4 text-right">Rate (INR)</th>
                <th className="py-3 px-4 text-right">Amount (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {resolvedRows.map((row, idx) => (
                <tr key={idx}>
                  <td className="py-3.5 px-4 text-slate-500 font-semibold tabular-nums align-top">{idx + 1}</td>
                  <td className="py-3.5 px-4 align-top">
                    <div className="font-bold text-slate-900">{row.description}</div>
                    {row.subDescription && (
                      <div className="text-[11px] text-slate-400 mt-0.5">{row.subDescription}</div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-center text-slate-600 align-top">{row.duration || '-'}</td>
                  <td className="py-3.5 px-4 text-right text-slate-600 tabular-nums align-top">{row.rateLabel || '-'}</td>
                  <td className="py-3.5 px-4 text-right font-bold text-slate-900 tabular-nums align-top">{row.amountLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Right-aligned Totals Box */}
        <div className="flex justify-end">
          <div className="w-full sm:w-80 rounded-2xl bg-[#F9F7FF] border border-[#EDE9FE] p-5 space-y-2.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-bold text-slate-900 tabular-nums">
                ₹ {Number(subtotal || 0).toLocaleString('en-IN')}
              </span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="font-bold tabular-nums">- ₹ {Number(discount).toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>{taxRateLabel}</span>
              <span className="font-bold text-slate-900 tabular-nums">
                ₹ {Number(tax || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="pt-2.5 border-t border-[#E9D5FF] flex items-center justify-between">
              <span className="text-sm font-extrabold text-slate-900">Total Amount</span>
              <span className="text-lg font-black text-[#7C3AED] tabular-nums">
                ₹ {Number(total || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Terms & Conditions Box */}
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-[#7C3AED] font-bold tracking-wider uppercase text-[11px]">
            <Receipt className="w-4 h-4" />
            <span>TERMS & CONDITIONS</span>
          </div>
          <ul className="space-y-1.5 text-[11px] text-slate-600 list-disc pl-5 marker:text-[#7C3AED]">
            <li>Course access is valid for 90 days from issuance of Student ID and credentials.</li>
            <li>This invoice is system generated and verified digitally without requiring a physical signature.</li>
            <li>
              For any queries, contact us at{' '}
              <span className="text-[#7C3AED] font-medium">deplorixtechnologies@gmail.com</span> or WhatsApp{' '}
              <span className="text-[#7C3AED] font-medium">+91 9945831090</span>.
            </li>
          </ul>
        </div>

        {/* Footer Signatory Section */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pt-2 text-xs">
          <div className="space-y-2 text-slate-600">
            <p className="leading-relaxed">
              Thank you for being a part of DeploriX Technologies.<br />
              We look forward to your continued success.
            </p>
            <div className="pt-1">
              <p className="text-slate-500">Regards,</p>
              <p className="font-extrabold text-[#7C3AED] mt-1">Finance Team</p>
              <p className="font-semibold text-slate-700">DeploriX Technologies Pvt. Ltd.</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#7C3AED]" />
                deplorixtechnologies@gmail.com
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#7C3AED]" />
                +91 9945831090
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#7C3AED]" />
                www.deplorixtechnologies.site
              </span>
            </div>
          </div>

          <div className="w-full sm:w-72 rounded-2xl border border-[#EDE9FE] bg-[#FAF8FF] p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#7C3AED] font-bold tracking-wider uppercase text-[10px]">
              <FileText className="w-3.5 h-3.5" />
              <span>AUTHORIZED SIGNATORY</span>
            </div>
            <p className="text-xs text-slate-600">DeploriX Technologies Pvt. Ltd.</p>
            <div className="pt-4 border-t border-slate-200 space-y-3 text-[11px] text-slate-400">
              <div className="flex justify-between items-center">
                <span>{signatoryName}</span>
              </div>
              <div className="border-t border-slate-200 pt-1">Date: {formatDateReadable(issueDate)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Smooth Purple Gradient Wave */}
      <div className="w-full overflow-hidden leading-none">
        <svg viewBox="0 0 1200 44" preserveAspectRatio="none" className="w-full h-7 sm:h-9 block">
          <defs>
            <linearGradient id="dlxInvWave" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7C3AED" />
              <stop offset="55%" stopColor="#9333EA" />
              <stop offset="100%" stopColor="#C084FC" />
            </linearGradient>
          </defs>
          <path
            d="M0,18 C320,44 740,0 1200,20 L1200,44 L0,44 Z"
            fill="url(#dlxInvWave)"
          />
        </svg>
      </div>
    </div>
  );
};

export default PurpleInvoiceDocument;
