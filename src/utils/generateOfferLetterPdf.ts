import { jsPDF } from 'jspdf';
import { OfferLetter } from '../types/index.ts';

function formatReadableDate(val?: string): string {
  if (!val) {
    return new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  const dt = new Date(val);
  if (isNaN(dt.getTime())) return val;
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Formats the downloaded offer letter PDF filename as:
 * Studentname_DeplorixLearn_OfferLetter.pdf
 */
export function formatOfferLetterFilename(studentName?: string): string {
  const cleaned = (studentName || 'Student')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${cleaned || 'Student'}_DeplorixLearn_OfferLetter.pdf`;
}

function resolvePosition(offer: OfferLetter): string {
  if (offer.degree) return offer.degree;
  const title = (offer.course_title || '').toLowerCase();
  if (title.includes('python')) return 'Python & Data Science Intern';
  if (title.includes('java')) return 'Java & Backend Engineering Intern';
  if (title.includes('ui')) return 'UI/UX Design Intern';
  if (title.includes('cloud')) return 'Cloud Computing Intern';
  if (title.includes('analytics')) return 'Data Analytics Intern';
  if (title.includes('embedded') || title.includes('iot')) return 'Embedded Systems & IoT Intern';
  if (title.includes('ai') || title.includes('machine')) return 'AI & Machine Learning Intern';
  return 'Web Development Intern';
}

/**
 * Generates an official Offer of Internship PDF matching the
 * DeploriX Technologies Pvt. Ltd. corporate letterhead template.
 */
export function generateOfferLetterPdf(offer: OfferLetter): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;

  const studentName = offer.student_name || 'Candidate';
  const positionName = resolvePosition(offer);
  const department = 'Software / Development Team';
  const issueDate = formatReadableDate(offer.issue_date);
  const startDate = formatReadableDate(offer.commencement_date || offer.issue_date);
  const durationText = offer.duration || '3 Months';
  const workModeText = offer.mode || 'On-site / Offline';
  const offerRef = offer.offer_number || 'DLX-OFR-2026-0001';

  // 1. Header: Geometric DX Mark + DeploriX TECHNOLOGIES + Learn. Develop. Deploy. (Left)
  // D outer + inner cutout
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, 11.5, 9, 10, 2, 2, 'F');
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin + 2.2, 13.5, 4.6, 6, 1, 1, 'F');
  // Interlocking X strokes
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1.8);
  doc.line(margin + 6.5, 11.8, margin + 13.5, 21.2);
  doc.line(margin + 13.5, 11.8, margin + 6.5, 21.2);
  doc.setLineWidth(0.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text('DeploriX', margin + 16, 17.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(51, 65, 85);
  doc.text('T E C H N O L O G I E S', margin + 16.3, 21.8);

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, 26, margin + 7, 26);
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text('Learn. Develop. Deploy.', margin + 9, 27);
  doc.line(margin + 39, 26, margin + 46, 26);

  // Right Company Address
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('DeploriX Technologies Pvt. Ltd.', pageWidth - margin, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Electronic City Post, Hosur Road', pageWidth - margin, 19.5, { align: 'right' });
  doc.text('Bengaluru, Karnataka - 560100', pageWidth - margin, 24, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, 32, pageWidth - margin, 32);

  // 2. Date & Ref
  let y = 41;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Date: ${issueDate}`, margin, y);
  doc.text(`Ref: ${offerRef}`, pageWidth - margin, y, { align: 'right' });

  // 3. To, Student Name
  y += 9;
  doc.text('To,', margin, y);
  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(studentName, margin, y);

  // 4. Subject Line + Purple Accent Rule
  y += 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`Subject: Offer of Internship - ${positionName}`, margin, y);
  y += 3.5;
  doc.setDrawColor(124, 58, 237);
  doc.setLineWidth(0.6);
  doc.line(margin, y, margin + 75, y);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.line(margin + 75, y, pageWidth - margin, y);

  // 5. Salutation & Opening Prose
  y += 9;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`Dear ${studentName},`, margin, y);

  y += 7;
  const intro = `We are pleased to inform you that you have been selected for the position of ${positionName} at DeploriX Technologies Pvt. Ltd. Based on your profile and performance during the selection process, we believe you will be a valuable addition to our team.`;
  const introLines = doc.splitTextToSize(intro, contentWidth);
  doc.text(introLines, margin, y);
  y += introLines.length * 4.8 + 4;

  doc.text('The details of your internship are as follows:', margin, y);
  y += 7;

  // 6. Internship Details (Left vertical border + 5 rows)
  const detailsStartY = y - 2;
  const detailRows: Array<[string, string]> = [
    ['Position', positionName],
    ['Department', department],
    ['Start Date', startDate],
    ['Duration', durationText],
    ['Work Mode', workModeText],
  ];

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(margin + 4, detailsStartY, margin + 4, detailsStartY + detailRows.length * 6.5);
  doc.setLineWidth(0.2);

  for (const [label, value] of detailRows) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, margin + 9, y + 2);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(value, margin + 44, y + 2);
    y += 6.5;
  }

  y += 5;

  // 7. Roles & Responsibilities
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Roles & Responsibilities', margin, y);
  y += 5.5;

  const responsibilities =
    Array.isArray(offer.learning_outcomes) && offer.learning_outcomes.length > 0
      ? offer.learning_outcomes
      : [
          'Lead and manage a team of interns to ensure timely project delivery.',
          'Assign tasks, track progress, and maintain accountability within the team.',
          'Coordinate with other departments to align project goals.',
          'Conduct regular meetings, performance reviews, and feedback sessions.',
        ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(51, 65, 85);
  for (const item of responsibilities) {
    const lines = doc.splitTextToSize(`•  ${item}`, contentWidth - 4);
    doc.text(lines, margin + 2, y);
    y += lines.length * 4.6 + 1;
  }

  y += 4;

  // 8. Benefits
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Benefits', margin, y);
  y += 5.5;

  const benefits = [
    'Internship Completion Certificate, and Offer Letter & Experience Certificate',
    'Mentorship and real-time project exposure',
    'Letter of Recommendation (based on performance)',
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(51, 65, 85);
  for (const item of benefits) {
    const lines = doc.splitTextToSize(`•  ${item}`, contentWidth - 4);
    doc.text(lines, margin + 2, y);
    y += lines.length * 4.6 + 1;
  }

  y += 4;

  // 9. Terms & Conditions
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Terms & Conditions', margin, y);
  y += 5.5;

  const terms =
    Array.isArray(offer.terms_and_conditions) && offer.terms_and_conditions.length > 0
      ? offer.terms_and_conditions
      : [
          'You are required to maintain strict confidentiality of company and employee information.',
          'You must adhere to company policies and maintain professional conduct at all times.',
        ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(51, 65, 85);
  terms.forEach((item, idx) => {
    const lines = doc.splitTextToSize(`${idx + 1}.  ${item}`, contentWidth - 4);
    doc.text(lines, margin + 2, y);
    y += lines.length * 4.6 + 1;
  });

  y += 5;

  // 10. Closing & Regards
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.3);
  doc.setTextColor(51, 65, 85);
  doc.text('We look forward to welcoming you to DeploriX Technologies and wish you success in your journey with us.', margin, y);
  y += 4.8;
  doc.text('Kindly confirm your acceptance by replying to this email.', margin, y);

  y += 8;
  doc.text('Regards,', margin, y);
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Founder / HR Team', margin, y);
  y += 4.8;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('DeploriX Technologies Pvt. Ltd.', margin, y);

  // 11. Acceptance & Signature Lines (no top divider line, matches template)
  const accY = Math.max(y + 13, pageHeight - 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  const accText = `Acceptance: I, ${studentName}, accept this offer and agree to the terms and conditions stated above.`;
  const accLines = doc.splitTextToSize(accText, contentWidth);
  doc.text(accLines, margin, accY);

  const sigY = accY + accLines.length * 4.5 + 9;
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, sigY, margin + 76, sigY);
  doc.line(margin + 96, sigY, pageWidth - margin, sigY);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('SIGNATURE', margin, sigY + 4);
  doc.text('DATE', margin + 96, sigY + 4);

  // 12. Bottom Footer
  doc.setDrawColor(241, 245, 249);
  doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('deplorix.tech@gmail.com', margin, pageHeight - 9);
  doc.text('www.deplorixtechnologies.site', pageWidth - margin, pageHeight - 9, { align: 'right' });

  return doc;
}

export function downloadOfferLetterPdf(offer: OfferLetter) {
  const doc = generateOfferLetterPdf(offer);
  doc.save(formatOfferLetterFilename(offer.student_name));
}
