import React from 'react';
import { OfferLetter } from '../../types/index.ts';

export interface PurpleOfferLetterProps {
  id?: string;
  offer: OfferLetter;
  positionOverride?: string;
  departmentOverride?: string;
  customLogoUrl?: string;
}

function formatDateReadable(val?: string): string {
  if (!val) {
    return new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  const dt = new Date(val);
  if (isNaN(dt.getTime())) return val;
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Geometric interlocking DX logo mark matching the official DeploriX Technologies letterhead.
 */
const DeplorixDxMark: React.FC = () => (
  <svg
    viewBox="0 0 64 44"
    className="w-12 h-8 shrink-0"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="DeploriX Logo"
  >
    {/* D outer frame */}
    <path
      d="M4 5H24C34.5 5 41 11.8 41 22C41 32.2 34.5 39 24 39H4V5Z"
      fill="#0F172A"
    />
    {/* D inner cutout */}
    <path
      d="M12.5 12.5H23C29 12.5 32.5 16.2 32.5 22C32.5 27.8 29 31.5 23 31.5H12.5V12.5Z"
      fill="#FFFFFF"
    />
    {/* Interlocking X diagonal strokes */}
    <path d="M29 5H38.5L59 39H49.5L29 5Z" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.8" />
    <path d="M49.5 5H59L38.5 39H29L49.5 5Z" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.8" />
  </svg>
);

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
      ? 'Python & Data Science Intern'
      : offer.course_title?.toLowerCase().includes('java')
      ? 'Java & Backend Engineering Intern'
      : offer.course_title?.toLowerCase().includes('ui')
      ? 'UI/UX Design Intern'
      : offer.course_title?.toLowerCase().includes('cloud')
      ? 'Cloud Computing Intern'
      : offer.course_title?.toLowerCase().includes('analytics')
      ? 'Data Analytics Intern'
      : offer.course_title?.toLowerCase().includes('embedded') || offer.course_title?.toLowerCase().includes('iot')
      ? 'Embedded Systems & IoT Intern'
      : offer.course_title?.toLowerCase().includes('ai') || offer.course_title?.toLowerCase().includes('machine')
      ? 'AI & Machine Learning Intern'
      : 'Web Development Intern');

  const department = departmentOverride || 'Software / Development Team';
  const duration = offer.duration || '3 Months';
  const mode = offer.mode || 'On-site / Offline';
  const startDate = formatDateReadable(offer.commencement_date || offer.issue_date);
  const issueDate = formatDateReadable(offer.issue_date);
  const offerRef = offer.offer_number || 'DLX-OFR-2026-0001';
  const studentName = offer.student_name || 'Candidate';

  const responsibilities =
    Array.isArray(offer.learning_outcomes) && offer.learning_outcomes.length > 0
      ? offer.learning_outcomes
      : [
          'Lead and manage a team of interns to ensure timely project delivery.',
          'Assign tasks, track progress, and maintain accountability within the team.',
          'Coordinate with other departments to align project goals.',
          'Conduct regular meetings, performance reviews, and feedback sessions.',
        ];

  const benefits = [
    'Internship Completion Certificate, and Offer Letter & Experience Certificate',
    'Mentorship and real-time project exposure',
    'Letter of Recommendation (based on performance)',
  ];

  const terms =
    Array.isArray(offer.terms_and_conditions) && offer.terms_and_conditions.length > 0
      ? offer.terms_and_conditions
      : [
          'You are required to maintain strict confidentiality of company and employee information.',
          'You must adhere to company policies and maintain professional conduct at all times.',
        ];

  return (
    <div
      id={id}
      className="bg-white rounded-none border border-slate-200 shadow-sm overflow-hidden text-slate-900 font-sans print:shadow-none print:border-none"
    >
      <div className="p-8 sm:p-12 space-y-5 text-[13px] leading-relaxed">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="space-y-1">
            {customLogoUrl ? (
              <img src={customLogoUrl} alt="DeploriX Technologies" className="h-11 object-contain" />
            ) : (
              <div className="flex items-center gap-2.5">
                <DeplorixDxMark />
                <div className="leading-none">
                  <div className="text-[22px] font-extrabold tracking-tight text-slate-900">DeploriX</div>
                  <div className="text-[9.5px] font-semibold tracking-[0.26em] text-slate-700 uppercase mt-0.5">
                    TECHNOLOGIES
                  </div>
                </div>
              </div>
            )}
            <div className="flex items-center gap-2 pt-0.5">
              <span className="w-7 h-px bg-slate-300" />
              <span className="text-[9.5px] font-medium text-slate-600 tracking-wide">
                Learn. Develop. Deploy.
              </span>
              <span className="w-7 h-px bg-slate-300" />
            </div>
          </div>

          <div className="text-[11px] text-slate-500 sm:text-right leading-snug">
            <div className="font-bold text-slate-800">DeploriX Technologies Pvt. Ltd.</div>
            <div>Electronic City Post, Hosur Road</div>
            <div>Bengaluru, Karnataka – 560100</div>
          </div>
        </div>

        {/* Date & Ref Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-700">
          <div>
            Date: <span className="font-semibold text-slate-900 tabular-nums">{issueDate}</span>
          </div>
          <div>
            Ref: <span className="font-semibold text-slate-900 tabular-nums">{offerRef}</span>
          </div>
        </div>

        {/* Recipient */}
        <div className="text-xs text-slate-800 leading-snug">
          <div>To,</div>
          <div className="font-bold text-slate-900 text-[13px] mt-0.5">{studentName}</div>
        </div>

        {/* Subject with crisp purple left accent bar */}
        <div>
          <h1 className="text-sm sm:text-[15px] font-extrabold text-slate-900">
            Subject: Offer of Internship – {position}
          </h1>
          <div className="flex items-center mt-2.5">
            <span className="h-[2px] w-44 bg-[#7C3AED] shrink-0" />
            <span className="h-px flex-1 bg-slate-200" />
          </div>
        </div>

        {/* Salutation & Body */}
        <div className="space-y-3 text-slate-700 text-xs sm:text-[13px]">
          <p className="text-slate-900">Dear {studentName},</p>
          <p>
            We are pleased to inform you that you have been selected for the position of{' '}
            <strong className="font-bold text-slate-900">{position}</strong> at DeploriX Technologies Pvt. Ltd. Based
            on your profile and performance during the selection process, we believe you will be a valuable addition to
            our team.
          </p>
          <p>The details of your internship are as follows:</p>
        </div>

        {/* Internship Details Block with Left Vertical Line */}
        <div className="pl-5 border-l-2 border-slate-200 ml-3 py-0.5 space-y-1.5 text-xs sm:text-[13px]">
          <div className="grid grid-cols-[115px_1fr] gap-4">
            <span className="text-slate-500">Position</span>
            <span className="font-bold text-slate-900">{position}</span>
          </div>
          <div className="grid grid-cols-[115px_1fr] gap-4">
            <span className="text-slate-500">Department</span>
            <span className="font-bold text-slate-900">{department}</span>
          </div>
          <div className="grid grid-cols-[115px_1fr] gap-4">
            <span className="text-slate-500">Start Date</span>
            <span className="font-bold text-slate-900 tabular-nums">{startDate}</span>
          </div>
          <div className="grid grid-cols-[115px_1fr] gap-4">
            <span className="text-slate-500">Duration</span>
            <span className="font-bold text-slate-900">{duration}</span>
          </div>
          <div className="grid grid-cols-[115px_1fr] gap-4">
            <span className="text-slate-500">Work Mode</span>
            <span className="font-bold text-slate-900">{mode}</span>
          </div>
        </div>

        {/* Roles & Responsibilities */}
        <div className="space-y-1.5 pt-1">
          <h2 className="text-xs sm:text-[13px] font-bold text-slate-900">Roles &amp; Responsibilities</h2>
          <ul className="list-disc pl-5 space-y-1 text-xs sm:text-[13px] text-slate-700">
            {responsibilities.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        {/* Benefits */}
        <div className="space-y-1.5">
          <h2 className="text-xs sm:text-[13px] font-bold text-slate-900">Benefits</h2>
          <ul className="list-disc pl-5 space-y-1 text-xs sm:text-[13px] text-slate-700">
            {benefits.map((b, idx) => (
              <li key={idx}>{b}</li>
            ))}
          </ul>
        </div>

        {/* Terms & Conditions */}
        <div className="space-y-1.5">
          <h2 className="text-xs sm:text-[13px] font-bold text-slate-900">Terms &amp; Conditions</h2>
          <ol className="list-decimal pl-5 space-y-1 text-xs sm:text-[13px] text-slate-700">
            {terms.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ol>
        </div>

        {/* Closing & Signatory */}
        <div className="space-y-3 pt-1 text-xs sm:text-[13px] text-slate-700">
          <p>
            We look forward to welcoming you to DeploriX Technologies and wish you success in your journey with us.
            <br />
            Kindly confirm your acceptance by replying to this email.
          </p>
          <p>Regards,</p>
          <div className="pt-2">
            <div className="font-bold text-slate-900">Founder / HR Team</div>
            <div className="text-slate-600">DeploriX Technologies Pvt. Ltd.</div>
          </div>
        </div>

        {/* Acceptance & Signature Lines */}
        <div className="pt-5 space-y-6 text-xs text-slate-800">
          <p>
            Acceptance: I, {studentName}, accept this offer and agree to the terms and conditions stated above.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-10 pt-3">
            <div>
              <div className="border-b border-slate-400 h-4" />
              <div className="text-[10px] tracking-wider uppercase text-slate-500 mt-1.5">SIGNATURE</div>
            </div>
            <div>
              <div className="border-b border-slate-400 h-4" />
              <div className="text-[10px] tracking-wider uppercase text-slate-500 mt-1.5">DATE</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>deplorix.tech@gmail.com</span>
          <span>www.deplorixtechnologies.site</span>
        </div>
      </div>
    </div>
  );
};

export default PurpleOfferLetterDocument;
