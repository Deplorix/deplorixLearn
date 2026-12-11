import React from 'react';
import {
  Globe,
  Mail,
  Phone,
  MapPin,
  FileText,
  Calendar,
  Briefcase,
  Users,
  Gift,
  FileCheck,
  PenTool,
} from 'lucide-react';
import { OfferLetter } from '../../types/index.ts';

export interface PurpleOfferLetterProps {
  id?: string;
  offer: OfferLetter;
  positionOverride?: string;
  departmentOverride?: string;
  customLogoUrl?: string;
}

function formatDateReadable(val?: string): string {
  if (!val) return new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  const dt = new Date(val);
  if (isNaN(dt.getTime())) return val;
  return dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

export const PurpleOfferLetterDocument: React.FC<PurpleOfferLetterProps> = ({
  id = 'offer-letter-letterhead',
  offer,
  positionOverride,
  departmentOverride,
  customLogoUrl,
}) => {
  const position =
    positionOverride ||
    offer.degree ||
    (offer.course_title?.toLowerCase().includes('python')
      ? 'Python AI & ML Engineer Intern'
      : offer.course_title?.toLowerCase().includes('java')
      ? 'Java Full-Stack Developer Intern'
      : offer.course_title?.toLowerCase().includes('ui')
      ? 'UI/UX Product Designer Intern'
      : offer.course_title?.toLowerCase().includes('marketing')
      ? 'Digital Marketing Strategist Intern'
      : 'Web Development Intern');

  const department = departmentOverride || 'Software / Development Team';
  const duration = offer.duration || '90 Days';
  const mode = offer.mode || 'On-site / Offline';
  const startDate = formatDateReadable(offer.commencement_date || offer.issue_date);
  const issueDate = formatDateReadable(offer.issue_date);

  const responsibilities =
    Array.isArray(offer.learning_outcomes) && offer.learning_outcomes.length > 0
      ? offer.learning_outcomes
      : [
          'Lead and build real-time software projects to ensure timely milestone delivery',
          'Track daily GitHub commits, LinkedIn sprints, and maintain accountability',
          'Collaborate with faculty mentors and peers to align engineering goals',
          'Participate in code reviews, assessments, and project defense sessions',
        ];

  const benefits = [
    'Internship / Employment Completion Certificate',
    'Offer Letter & Experience Certificate',
    '1-on-1 Mentorship and Real-Time Project Exposure',
    'Letter of Recommendation (based on performance)',
  ];

  const terms =
    Array.isArray(offer.terms_and_conditions) && offer.terms_and_conditions.length > 0
      ? offer.terms_and_conditions
      : [
          'You are required to maintain strict confidentiality of company and student information.',
          'You must adhere to company policies and maintain professional conduct at all times.',
        ];

  return (
    <div
      id={id}
      className="relative bg-white rounded-3xl border border-[#EDE9FE] shadow-sm overflow-hidden text-slate-800 font-sans print:shadow-none print:border-none print:rounded-none"
    >
      {/* Subtle top-right lavender accent matching template */}
      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#F3E8FF]/60" />

      <div className="relative z-10 p-6 sm:p-10 space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
          <div className="flex items-start gap-3.5">
            {customLogoUrl ? (
              <img src={customLogoUrl} alt="DeploriX Technologies" className="h-12 object-contain shrink-0" />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] text-white font-extrabold text-2xl flex items-center justify-center shadow-sm shrink-0">
                D
              </div>
            )}
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                DeploriX <span className="text-[#7C3AED]">Technologies</span>
              </h2>
              <p className="text-[10px] font-semibold tracking-[0.26em] text-slate-400 uppercase mt-1">
                BUILD · LEARN · GROW
              </p>
            </div>
          </div>

          <div className="space-y-1.5 text-[11px] text-slate-600">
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

        {/* Lavender Offer Letter Banner */}
        <div className="rounded-2xl bg-[#F6F3FF] border border-[#E9D5FF] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#EDE9FE] border border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <span className="text-[11px] font-bold tracking-[0.16em] text-[#7C3AED] uppercase block">
                OFFER LETTER
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight leading-none">
                Offer of Employment
              </h1>
              <p className="text-xs text-slate-500 pt-1">
                We are excited to have you on board and look forward to your contribution to our team.
              </p>
            </div>
          </div>

          <div className="self-start sm:self-center">
            <span className="inline-block px-3.5 py-1.5 rounded-lg bg-[#EDE9FE] text-[#6D28D9] font-mono text-xs font-bold tracking-wide">
              {offer.offer_number}
            </span>
          </div>
        </div>

        {/* Date of Issue & Offer Reference Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 py-2 border-b border-slate-100 pb-4 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="text-slate-400">Date of Issue</span>
            <Calendar className="w-4 h-4 text-[#7C3AED]" />
            <span className="font-bold text-slate-900 tabular-nums">{issueDate}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-slate-400">Offer Reference</span>
            <FileCheck className="w-4 h-4 text-[#7C3AED]" />
            <span className="font-bold font-mono text-[#6D28D9]">{offer.offer_number}</span>
          </div>
        </div>

        {/* Salutation & Selection Prose */}
        <div className="space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <p className="font-extrabold text-slate-900 text-sm sm:text-base">
            Dear {offer.student_name},
          </p>
          <p>
            We are pleased to inform you that you have been selected for the position of{' '}
            <strong className="text-slate-900 font-bold">{position}</strong> at{' '}
            <strong className="text-slate-900 font-semibold">DeploriX Technologies Pvt. Ltd.</strong>
          </p>
          <p className="text-slate-600">
            Based on your profile, leadership potential, and performance during the selection process, we believe you
            will play a key role in driving team success and contributing to the company&apos;s growth.
          </p>
        </div>

        {/* OFFER DETAILS 2x3 Card Grid */}
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#7C3AED] font-bold tracking-wider uppercase text-xs">
            <Briefcase className="w-4 h-4" />
            <span>OFFER DETAILS</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2.5 text-xs">
            <div className="flex items-center gap-3 py-1 border-b border-slate-100">
              <span className="px-2.5 py-1 rounded bg-slate-50 border border-slate-100 text-slate-400 font-medium w-32 shrink-0">
                Company Name
              </span>
              <span className="font-bold text-slate-900">DeploriX Technologies Pvt. Ltd.</span>
            </div>

            <div className="flex items-center gap-3 py-1 border-b border-slate-100">
              <span className="px-2.5 py-1 rounded bg-slate-50 border border-slate-100 text-slate-400 font-medium w-32 shrink-0">
                Start Date
              </span>
              <span className="font-bold text-slate-900 tabular-nums">{startDate}</span>
            </div>

            <div className="flex items-center gap-3 py-1 border-b border-slate-100">
              <span className="px-2.5 py-1 rounded bg-slate-50 border border-slate-100 text-slate-400 font-medium w-32 shrink-0">
                Position
              </span>
              <span className="font-bold text-slate-900">{position}</span>
            </div>

            <div className="flex items-center gap-3 py-1 border-b border-slate-100">
              <span className="px-2.5 py-1 rounded bg-slate-50 border border-slate-100 text-slate-400 font-medium w-32 shrink-0">
                Duration
              </span>
              <span className="font-bold text-slate-900">{duration}</span>
            </div>

            <div className="flex items-center gap-3 py-1 border-b border-slate-100 md:border-b-0">
              <span className="px-2.5 py-1 rounded bg-slate-50 border border-slate-100 text-slate-400 font-medium w-32 shrink-0">
                Department
              </span>
              <span className="font-bold text-slate-900">{department}</span>
            </div>

            <div className="flex items-center gap-3 py-1">
              <span className="px-2.5 py-1 rounded bg-slate-50 border border-slate-100 text-slate-400 font-medium w-32 shrink-0">
                Work Mode
              </span>
              <span className="font-bold text-slate-900">{mode}</span>
            </div>
          </div>
        </div>

        {/* Two Cards Side-by-Side: ROLES & RESPONSIBILITIES + BENEFITS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#7C3AED] font-bold tracking-wider uppercase text-[11px]">
                <Users className="w-4 h-4" />
                <span>ROLES & RESPONSIBILITIES</span>
              </div>
              <ul className="space-y-2 text-slate-600 list-disc pl-4 marker:text-[#7C3AED] leading-relaxed">
                {responsibilities.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="pt-2">
              <span className="inline-block px-2.5 py-1 rounded-md bg-[#F6F3FF] text-[#6D28D9] text-[10px] font-bold">
                HR Team
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#7C3AED] font-bold tracking-wider uppercase text-[11px]">
              <Gift className="w-4 h-4" />
              <span>BENEFITS</span>
            </div>
            <ul className="space-y-2.5 text-slate-700 list-disc pl-4 marker:text-[#7C3AED] leading-relaxed">
              {benefits.map((b, idx) => (
                <li key={idx}>{b}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* TERMS & CONDITIONS Card */}
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-[#7C3AED] font-bold tracking-wider uppercase text-[11px]">
            <FileText className="w-4 h-4" />
            <span>TERMS & CONDITIONS</span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-5 marker:text-[#7C3AED]">
            {terms.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ul>
        </div>

        {/* Acceptance & Footer Block */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pt-2 text-xs">
          <div className="space-y-3 text-slate-600">
            <p className="leading-relaxed">
              We look forward to welcoming you to DeploriX Technologies and wish you success in your journey with us.<br />
              Kindly confirm your acceptance of this offer by replying to this email.
            </p>
            <div>
              <p className="text-slate-500">Regards,</p>
              <p className="font-extrabold text-[#7C3AED] mt-1">{offer.authorized_signatory_name || 'Kiran Shetty'}</p>
              <p className="font-semibold text-slate-700">{offer.authorized_signatory_title || 'Founder, DeploriX Technologies'}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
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

          <div className="w-full sm:w-80 rounded-2xl border border-[#EDE9FE] bg-[#FAF8FF] p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#7C3AED] font-bold tracking-wider uppercase text-[10px]">
              <PenTool className="w-3.5 h-3.5" />
              <span>CANDIDATE ACCEPTANCE</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              I, <strong className="text-slate-900">{offer.student_name}</strong>, accept the offer and agree to the
              terms and conditions stated above.
            </p>
            <div className="space-y-3 pt-2 text-[11px] text-slate-400">
              <div className="flex items-center gap-3">
                <span className="w-16">Signature:</span>
                <span className="flex-1 border-b border-slate-300" />
              </div>
              <div className="flex items-center gap-3">
                <span className="w-16">Date:</span>
                <span className="flex-1 border-b border-slate-300" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Smooth Purple Gradient Wave */}
      <div className="w-full overflow-hidden leading-none">
        <svg viewBox="0 0 1200 44" preserveAspectRatio="none" className="w-full h-7 sm:h-9 block">
          <defs>
            <linearGradient id="dlxOfferWave" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7C3AED" />
              <stop offset="55%" stopColor="#9333EA" />
              <stop offset="100%" stopColor="#C084FC" />
            </linearGradient>
          </defs>
          <path
            d="M0,18 C320,44 740,0 1200,20 L1200,44 L0,44 Z"
            fill="url(#dlxOfferWave)"
          />
        </svg>
      </div>
    </div>
  );
};

export default PurpleOfferLetterDocument;
