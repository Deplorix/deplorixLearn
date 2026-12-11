import { jsPDF } from 'jspdf';
import { OfferLetter } from '../types/index.ts';

function formatReadableDate(val?: string): string {
  if (!val) {
    return new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  }
  const dt = new Date(val);
  if (isNaN(dt.getTime())) return val;
  return dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

/**
 * Generates an official Modern Purple Corporate Offer Letter PDF matching
 * the DeploriX Technologies Pvt. Ltd. Modern Purple template.
 */
export function generateOfferLetterPdf(offer: OfferLetter): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // 1. Subtle top-right lavender decorative glow
  doc.setFillColor(246, 243, 255);
  doc.circle(200, 8, 22, 'F');

  // 2. Purple [D] Badge + Brand Name + Official Right Contact Stack
  doc.setFillColor(124, 58, 237); // #7C3AED
  doc.roundedRect(margin, 10, 13, 13, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('D', margin + 6.5, 19, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('DeploriX', margin + 17, 16);
  doc.setTextColor(124, 58, 237);
  doc.text('Technologies', margin + 40, 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text('BUILD  ·  LEARN  ·  GROW', margin + 17, 21.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('www.deplorixtechnologies.site', pageWidth - margin, 11.5, { align: 'right' });
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text('deplorixtechnologies@gmail.com  |  +91 9945831090', pageWidth - margin, 16, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Electronic City Post, Hosur Road, Bengaluru - 560100', pageWidth - margin, 20.5, { align: 'right' });

  // 3. Lavender Offer Letter Banner
  doc.setFillColor(246, 243, 255);
  doc.setDrawColor(233, 213, 255);
  doc.roundedRect(margin, 28, contentWidth, 21, 3, 3, 'FD');

  doc.setTextColor(124, 58, 237);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('OFFER LETTER', margin + 5, 34);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text('Offer of Employment', margin + 5, 40.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text('We are excited to have you on board and look forward to your contribution to our team.', margin + 5, 46);

  const offerRef = offer.offer_number || 'DLX-OFR-2026-0001';
  doc.setFillColor(237, 233, 254);
  doc.roundedRect(pageWidth - margin - 46, 33.5, 41, 8.5, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(109, 40, 217);
  doc.text(offerRef, pageWidth - margin - 25.5, 39, { align: 'center' });

  // 4. Date of Issue & Offer Reference Strip
  let y = 55;
  const issueDate = formatReadableDate(offer.issue_date);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Date of Issue:', margin, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(issueDate, margin + 22, y);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Offer Reference:', pageWidth - margin - 58, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(109, 40, 217);
  doc.text(offerRef, pageWidth - margin, y, { align: 'right' });

  doc.setDrawColor(241, 245, 249);
  doc.line(margin, y + 3, pageWidth - margin, y + 3);

  // 5. Salutation & Opening Selection Prose
  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Dear ${offer.student_name || 'Candidate'},`, margin, y);

  const positionName =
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

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  const intro1 = `We are pleased to inform you that you have been selected for the position of ${positionName} at DeploriX Technologies Pvt. Ltd.`;
  const splitIntro1 = doc.splitTextToSize(intro1, contentWidth);
  doc.text(splitIntro1, margin, y);
  y += splitIntro1.length * 4.4 + 2;

  const intro2 = `Based on your profile, leadership potential, and performance during the selection process, we believe you will play a key role in driving team success and contributing to the company's growth.`;
  const splitIntro2 = doc.splitTextToSize(intro2, contentWidth);
  doc.text(splitIntro2, margin, y);
  y += splitIntro2.length * 4.4 + 5;

  // 6. OFFER DETAILS 2-Column Card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(237, 233, 254);
  doc.roundedRect(margin, y, contentWidth, 34, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(124, 58, 237);
  doc.text('OFFER DETAILS', margin + 5, y + 6.5);

  const startDate = formatReadableDate(offer.commencement_date || offer.issue_date);
  const durationText = offer.duration || '90 Days';
  const workModeText = offer.mode || 'On-site / Offline';

  const leftPairs = [
    ['Company Name', 'DeploriX Technologies Pvt. Ltd.'],
    ['Position', positionName],
    ['Department', 'Software / Development Team'],
  ];
  const rightPairs = [
    ['Start Date', startDate],
    ['Duration', durationText],
    ['Work Mode', workModeText],
  ];

  let detY = y + 13;
  for (let i = 0; i < 3; i++) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(148, 163, 184);
    doc.text(leftPairs[i][0], margin + 5, detY);
    doc.text(rightPairs[i][0], margin + 96, detY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(leftPairs[i][1].slice(0, 32), margin + 32, detY);
    doc.text(rightPairs[i][1].slice(0, 30), margin + 120, detY);
    detY += 7;
  }

  y += 40;

  // 7. Side-by-side Cards: ROLES & RESPONSIBILITIES & BENEFITS
  const colW = (contentWidth - 5) / 2;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(237, 233, 254);
  doc.roundedRect(margin, y, colW, 50, 2.5, 2.5, 'FD');
  doc.roundedRect(margin + colW + 5, y, colW, 50, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(124, 58, 237);
  doc.text('ROLES & RESPONSIBILITIES', margin + 5, y + 6.5);
  doc.text('BENEFITS', margin + colW + 10, y + 6.5);

  const responsibilities =
    Array.isArray(offer.learning_outcomes) && offer.learning_outcomes.length > 0
      ? offer.learning_outcomes.slice(0, 4)
      : [
          'Lead and build projects to ensure timely delivery',
          'Assign tasks, track progress & accountability',
          'Collaborate with mentors to align engineering goals',
          'Conduct code reviews, assessments & sessions',
        ];

  const benefits = [
    'Internship / Employment Completion Certificate',
    'Offer Letter & Experience Certificate',
    '1-on-1 Mentorship & Real-Time Project Exposure',
    'Letter of Recommendation (based on performance)',
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(71, 85, 105);

  let ry = y + 13;
  responsibilities.forEach((item) => {
    const lines = doc.splitTextToSize(`•  ${item}`, colW - 10);
    doc.text(lines, margin + 5, ry);
    ry += lines.length * 3.8 + 1.5;
  });

  doc.setFillColor(246, 243, 255);
  doc.roundedRect(margin + 5, y + 40.5, 20, 6, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(109, 40, 217);
  doc.text('HR Team', margin + 15, y + 44.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(51, 65, 85);
  let by = y + 13;
  benefits.forEach((item) => {
    const lines = doc.splitTextToSize(`•  ${item}`, colW - 10);
    doc.text(lines, margin + colW + 10, by);
    by += lines.length * 3.8 + 2.2;
  });

  y += 56;

  // 8. TERMS & CONDITIONS Card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(237, 233, 254);
  doc.roundedRect(margin, y, contentWidth, 24, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(124, 58, 237);
  doc.text('TERMS & CONDITIONS', margin + 5, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  const terms =
    Array.isArray(offer.terms_and_conditions) && offer.terms_and_conditions.length > 0
      ? offer.terms_and_conditions.slice(0, 2)
      : [
          'You are required to maintain strict confidentiality of company and student information.',
          'You must adhere to company policies and maintain professional conduct at all times.',
        ];
  doc.text(`•  ${terms[0]}`, margin + 5, y + 13);
  if (terms[1]) doc.text(`•  ${terms[1]}`, margin + 5, y + 18.5);

  y += 30;

  // 9. Regards & CANDIDATE ACCEPTANCE Box
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('We look forward to welcoming you to DeploriX Technologies and wish you', margin, y + 3);
  doc.text('success in your journey with us. Kindly confirm by replying to this email.', margin, y + 7.5);

  doc.text('Regards,', margin, y + 15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(124, 58, 237);
  doc.text(offer.authorized_signatory_name || 'Kiran Shetty', margin, y + 20);
  doc.setTextColor(51, 65, 85);
  doc.text(offer.authorized_signatory_title || 'Founder, DeploriX Technologies Pvt. Ltd.', margin, y + 24.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('deplorixtechnologies@gmail.com  |  +91 9945831090', margin, y + 29.5);
  doc.text('www.deplorixtechnologies.site', margin, y + 33.5);

  // Candidate Acceptance Box on Right
  doc.setFillColor(250, 248, 255);
  doc.setDrawColor(237, 233, 254);
  doc.roundedRect(margin + 106, y, 76, 35, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(124, 58, 237);
  doc.text('CANDIDATE ACCEPTANCE', margin + 111, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  const accLines = doc.splitTextToSize(
    `I, ${offer.student_name || 'Candidate'}, accept the offer and agree to the terms and conditions stated above.`,
    66
  );
  doc.text(accLines, margin + 111, y + 12);

  doc.setDrawColor(203, 213, 225);
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Signature:', margin + 111, y + 25.5);
  doc.line(margin + 127, y + 26, margin + 177, y + 26);

  doc.text('Date:', margin + 111, y + 31.5);
  doc.line(margin + 127, y + 32, margin + 177, y + 32);

  // 10. Bottom Purple Gradient Wave Bar
  doc.setFillColor(124, 58, 237);
  doc.rect(0, pageHeight - 6, pageWidth * 0.55, 6, 'F');
  doc.setFillColor(147, 51, 234);
  doc.rect(pageWidth * 0.55, pageHeight - 6, pageWidth * 0.45, 6, 'F');

  return doc;
}

export function downloadOfferLetterPdf(offer: OfferLetter) {
  const doc = generateOfferLetterPdf(offer);
  const safeName = (offer.student_name || 'Candidate').replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(`DeploriX_Offer_Letter_${safeName}_${offer.offer_number || '2026'}.pdf`);
}
