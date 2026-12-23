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
      className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-slate-800 font-sans print:shadow-none print:border-none print:rounded-none"
    >
      <div className="p-8 sm:p-12 space-y-5 text-[13px] leading-relaxed">
        {/* Header Bar matching corporate Offer of Internship letterhead */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="space-y-1">
            {customLogoUrl ? (
              <img src={customLogoUrl} alt="DeploriX Technologies" className="h-11 object-contain" />
            ) : (
              <div className="flex items-center gap-2.5">
                <span className="text-3xl font-black tracking-tighter text-slate-900 leading-none">DX</span>
                <div className="leading-none">
                  <div className="text-2xl font-extrabold tracking-tight text-slate-900">DeploriX</div>
                  <div className="text-[10px] font-semibold tracking-[0.28em] text-slate-600 uppercase mt-0.5">
                    TECHNOLOGIES
                  </div>
                </div>
              </div>
            )}
            <div className="flex items-center gap-2 pt-0.5">
              <span className="w-6 h-px bg-slate-300" />
              <span className="text-[10px] font-medium text-slate-600 tracking-wide">
                Learn. Develop. Deploy.
              </span>
              <span className="w-6 h-px bg-slate-300" />
            </div>
          </div>

          <div className="text-[11px] text-slate-600 sm:text-right leading-snug">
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
            Ref: <span className="font-mono font-semibold text-slate-900">{offerRef}</span>
          </div>
        </div>

        {/* Recipient */}
        <div className="text-xs text-slate-800 leading-snug">
          <div>To,</div>
          <div className="font-bold text-slate-900 text-sm mt-0.5">{studentName}</div>
        </div>

        {/* Subject */}
        <div>
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900">
            Subject: Offer of Internship – {position}
          </h1>
          <div className="h-[2px] w-full bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-transparent mt-2" />
        </div>

        {/* Salutation & Body */}
        <div className="space-y-2.5 text-slate-700 text-xs sm:text-[13px]">
          <p className="text-slate-900 font-medium">Dear {studentName},</p>
          <p>
            We are pleased to inform you that you have been selected for the position of{' '}
            <strong className="font-bold text-slate-900">{position}</strong> at DeploriX Technologies Pvt. Ltd. Based
            on your profile and performance during the selection process, we believe you will be a valuable addition to
            our team.
          </p>
          <p>The details of your internship are as follows:</p>
        </div>

        {/* Internship Details Table with Left Accent Border */}
        <div className="pl-5 border-l-2 border-slate-200 ml-2 py-1 space-y-2 text-xs sm:text-[13px]">
          <div className="grid grid-cols-[110px_1fr] gap-4">
            <span className="text-slate-500">Position</span>
            <span className="font-bold text-slate-900">{position}</span>
          </div>
          <div className="grid grid-cols-[110px_1fr] gap-4">
            <span className="text-slate-500">Department</span>
            <span className="font-bold text-slate-900">{department}</span>
          </div>
          <div className="grid grid-cols-[110px_1fr] gap-4">
            <span className="text-slate-500">Start Date</span>
            <span className="font-bold text-slate-900 tabular-nums">{startDate}</span>
          </div>
          <div className="grid grid-cols-[110px_1fr] gap-4">
            <span className="text-slate-500">Duration</span>
            <span className="font-bold text-slate-900">{duration}</span>
          </div>
          <div className="grid grid-cols-[110px_1fr] gap-4">
            <span className="text-slate-500">Work Mode</span>
            <span className="font-bold text-slate-900">{mode}</span>
          </div>
        </div>

        {/* Roles & Responsibilities */}
        <div className="space-y-1.5">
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
          <div className="pt-1">
            <div className="font-bold text-slate-900">
              {offer.authorized_signatory_title || 'Founder / HR Team'}
            </div>
            <div className="text-slate-600">DeploriX Technologies Pvt. Ltd.</div>
          </div>
        </div>

        {/* Acceptance & Signature Lines */}
        <div className="pt-4 border-t border-slate-200 space-y-5 text-xs text-slate-800">
          <p>
            <strong className="font-bold text-slate-900">Acceptance:</strong> I,{' '}
            <strong className="font-semibold text-slate-900">{studentName}</strong>, accept this offer and agree to the
            terms and conditions stated above.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-4">
            <div>
              <div className="border-b border-slate-400 h-5" />
              <div className="text-[10px] tracking-wider uppercase text-slate-500 mt-1">SIGNATURE</div>
            </div>
            <div>
              <div className="border-b border-slate-400 h-5" />
              <div className="text-[10px] tracking-wider uppercase text-slate-500 mt-1">DATE</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>deplorix.tech@gmail.com</span>
          <span>www.deplorixtechnologies.site</span>
        </div>
      </div>
    </div>
  );
};

export default PurpleOfferLetterDocument;
