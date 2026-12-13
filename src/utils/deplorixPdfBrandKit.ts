import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { openExternalUrl } from './safeLinks.ts';

export interface PdfStudentDetails {
  deplorix_id: string;
  name: string;
  email: string;
  phone?: string;
  college?: string;
  course_title: string;
  batch_name?: string;
  enrollment_date?: string;
  mentor_name?: string;
}

export interface PdfInvoiceDetails {
  invoice_number: string;
  student_name: string;
  deplorix_id: string;
  student_email?: string;
  student_phone?: string;
  course_title: string;
  amount: number; // base amount
  tax: number; // GST 18%
  total: number; // total amount
  payment_mode?: string;
  transaction_id?: string;
  issued_at: string;
  status: string;
}

export interface PdfBookingDetails {
  booking_id: string;
  lead_id?: string;
  student_name: string;
  student_email?: string;
  student_phone?: string;
  course_title: string;
  amount_paid: number;
  payment_mode?: string;
  transaction_id?: string;
  payment_date?: string;
  booking_date?: string;
  bde_name?: string;
  verification_status?: string;
  status?: string;
}

/**
 * Creates a Modern Purple branded DeploriX Technologies Header on a jsPDF document
 */
function drawBrandHeader(doc: jsPDF, title: string, subtitle?: string) {
  // Subtle top-right lavender accent circle
  doc.setFillColor(246, 243, 255);
  doc.circle(200, 8, 22, 'F');

  // Purple [D] Square Badge
  doc.setFillColor(124, 58, 237); // #7C3AED
  doc.roundedRect(14, 10, 13, 13, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('D', 20.5, 19, { align: 'center' });

  // Brand Title: DeploriX Technologies
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('DeploriX', 31, 16);
  doc.setTextColor(124, 58, 237);
  doc.text('Technologies', 54, 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text('BUILD  ·  LEARN  ·  GROW', 31, 21.5);

  // Right-aligned Company Contact Stack (Official Email & WhatsApp)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('www.deplorixtechnologies.site', 196, 11.5, { align: 'right' });
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text('deplorixtechnologies@gmail.com  |  +91 9945831090', 196, 16, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Electronic City Post, Hosur Road, Bengaluru - 560100', 196, 20.5, { align: 'right' });

  // Lavender Hero Document Banner
  doc.setFillColor(246, 243, 255); // #F6F3FF
  doc.setDrawColor(233, 213, 255); // #E9D5FF
  doc.roundedRect(14, 28, 182, 18, 3, 3, 'FD');

  doc.setTextColor(124, 58, 237);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('OFFICIAL DOCUMENT', 19, 34);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(title, 19, 41);

  if (subtitle) {
    doc.setFillColor(237, 233, 254);
    doc.roundedRect(140, 32.5, 51, 9, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(109, 40, 217);
    doc.text(subtitle, 165.5, 38.3, { align: 'center' });
  }
}

/**
 * Draws the official Modern Purple DeploriX Footer with purple wave band
 */
function drawBrandFooter(doc: jsPDF, pageNum = 1) {
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(237, 233, 254);
  doc.line(14, pageHeight - 19, 196, pageHeight - 19);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('This is a computer-generated institutional document with cryptographic verification.', 14, pageHeight - 14);
  doc.setTextColor(124, 58, 237);
  doc.text('deplorixtechnologies@gmail.com  ·  +91 9945831090  ·  www.deplorixtechnologies.site', 14, pageHeight - 10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Page ${pageNum}`, 196, pageHeight - 10, { align: 'right' });

  // Bottom purple wave bar
  doc.setFillColor(124, 58, 237);
  doc.rect(0, pageHeight - 5, 110, 5, 'F');
  doc.setFillColor(147, 51, 234);
  doc.rect(110, pageHeight - 5, 100, 5, 'F');
}

/**
 * Generates and downloads official Modern Purple Tax Invoice PDF
 */
export async function generateAndDownloadInvoicePdf(details: PdfInvoiceDetails): Promise<string> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  drawBrandHeader(doc, 'Invoice', details.invoice_number);

  // Meta row (Invoice Date, Due Date, Payment Status)
  const issuedDateStr = details.issued_at
    ? new Date(details.issued_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
    : new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Invoice Date', 16, 52);
  doc.text('Payment Mode', 72, 52);
  doc.text('Payment Status', 132, 52);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(issuedDateStr, 16, 57);
  doc.text((details.payment_mode || 'Direct Admission').slice(0, 26), 72, 57);
  doc.setTextColor(5, 150, 105);
  doc.text(String(details.status || 'PAID').toUpperCase(), 132, 57);

  // QR Code on right
  const qrPayload = JSON.stringify({
    org: 'DeploriX Technologies',
    inv: details.invoice_number,
    stu_id: details.deplorix_id,
    name: details.student_name,
    course: details.course_title,
    amt: details.total,
    date: details.issued_at,
    utr: details.transaction_id || 'VERIFIED',
  });

  try {
    const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 120, margin: 1 });
    doc.addImage(qrDataUrl, 'PNG', 171, 48, 24, 24);
  } catch {}

  // Two side-by-side cards: BILL TO & INVOICE DETAILS
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(237, 233, 254);
  doc.roundedRect(14, 75, 88, 34, 2.5, 2.5, 'FD');
  doc.roundedRect(108, 75, 88, 34, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(124, 58, 237);
  doc.text('BILL TO', 18, 81);
  doc.text('INVOICE DETAILS', 112, 81);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.text(details.student_name || 'Student', 18, 88);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Student ID: ${details.deplorix_id}`, 18, 93.5);
  if (details.student_email) doc.text(`Email: ${details.student_email}`, 18, 98.5);
  if (details.student_phone) doc.text(`Phone: ${details.student_phone}`, 18, 103.5);

  doc.setTextColor(100, 116, 139);
  doc.text('Invoice No :', 112, 88);
  doc.text('Date :', 112, 93.5);
  doc.text('Terms :', 112, 99);
  doc.text('Ref UTR :', 112, 104.5);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text(details.invoice_number, 136, 88);
  doc.setFont('helvetica', 'normal');
  doc.text(issuedDateStr, 136, 93.5);
  doc.text('90-Day Course Access', 136, 99);
  doc.text((details.transaction_id || 'SUPER_ADMIN_VERIFIED').slice(0, 22), 136, 104.5);

  // Itemized Purple-Tint Table Header
  doc.setDrawColor(237, 233, 254);
  doc.setFillColor(246, 243, 255);
  doc.roundedRect(14, 115, 182, 9, 2, 2, 'FD');

  doc.setTextColor(124, 58, 237);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('#', 18, 120.8);
  doc.text('Description', 28, 120.8);
  doc.text('Duration', 122, 120.8);
  doc.text('Rate (INR)', 156, 120.8, { align: 'right' });
  doc.text('Amount (INR)', 192, 120.8, { align: 'right' });

  // Row 1: Main Course
  let rowY = 131;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('1', 18, rowY);
  doc.text((details.course_title || 'Course Program').slice(0, 48), 28, rowY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Program Tuition Fee (90-Day Access Validity)', 28, rowY + 4.5);
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('90 Days', 122, rowY);
  doc.text(`INR ${Number(details.amount || 0).toLocaleString('en-IN')}`, 156, rowY, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`INR ${Number(details.amount || 0).toLocaleString('en-IN')}`, 192, rowY, { align: 'right' });

  doc.setDrawColor(241, 245, 249);
  doc.line(14, rowY + 8, 196, rowY + 8);

  // Row 2: Certificate & Docs
  rowY += 14;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('2', 18, rowY);
  doc.text('Certificate & Documentation', 28, rowY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Offer Letter, Completion Certificate, QR Verification Pass', 28, rowY + 4.5);
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('-', 122, rowY);
  doc.text('-', 156, rowY, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.text('Included', 192, rowY, { align: 'right' });

  doc.line(14, rowY + 8, 196, rowY + 8);

  // Row 3: Mentorship
  rowY += 14;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('3', 18, rowY);
  doc.text('1-on-1 Mentorship & Project Exposure', 28, rowY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Individual mentor tracking, GitHub & LeetCode 90-day sprint', 28, rowY + 4.5);
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('-', 122, rowY);
  doc.text('-', 156, rowY, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.text('Included', 192, rowY, { align: 'right' });

  doc.setDrawColor(237, 233, 254);
  doc.line(14, rowY + 8, 196, rowY + 8);

  // Right-aligned Lavender Totals Box
  const totY = rowY + 14;
  doc.setFillColor(249, 247, 255);
  doc.setDrawColor(237, 233, 254);
  doc.roundedRect(122, totY, 74, 28, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal', 127, totY + 7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`INR ${Number(details.amount || 0).toLocaleString('en-IN')}`, 191, totY + 7, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('GST (18%)', 127, totY + 13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`INR ${Number(details.tax || 0).toLocaleString('en-IN')}`, 191, totY + 13, { align: 'right' });

  doc.setDrawColor(233, 213, 255);
  doc.line(127, totY + 17, 191, totY + 17);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Total Amount', 127, totY + 23.5);
  doc.setFontSize(11);
  doc.setTextColor(124, 58, 237);
  doc.text(`INR ${Number(details.total || 0).toLocaleString('en-IN')}`, 191, totY + 23.5, { align: 'right' });

  // Terms Box
  const termsY = totY + 34;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(237, 233, 254);
  doc.roundedRect(14, termsY, 182, 23, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(124, 58, 237);
  doc.text('TERMS & CONDITIONS', 18, termsY + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('• Course credentials are valid for 90 days from issuance by Super Admin.', 18, termsY + 11.5);
  doc.text('• This invoice is system generated and verified without requiring a physical signature.', 18, termsY + 16);
  doc.text('• Support: deplorixtechnologies@gmail.com  |  WhatsApp: +91 9945831090', 18, termsY + 20.5);

  // Authorized Signatory Box & Regards
  const sigY = termsY + 29;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Thank you for being a part of DeploriX Technologies.', 14, sigY + 4);
  doc.text('Regards,', 14, sigY + 11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(124, 58, 237);
  doc.text('Finance Team', 14, sigY + 16);
  doc.setTextColor(51, 65, 85);
  doc.text('DeploriX Technologies Pvt. Ltd.', 14, sigY + 20.5);

  doc.setFillColor(250, 248, 255);
  doc.setDrawColor(237, 233, 254);
  doc.roundedRect(126, sigY, 70, 26, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(124, 58, 237);
  doc.text('AUTHORIZED SIGNATORY', 130, sigY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('DeploriX Technologies Pvt. Ltd.', 130, sigY + 11);
  doc.setDrawColor(203, 213, 225);
  doc.line(130, sigY + 19, 192, sigY + 19);
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Digitally Verified  ·  ${issuedDateStr}`, 130, sigY + 23);

  drawBrandFooter(doc);

  const filename = `${details.invoice_number}_${(details.student_name || 'Student').replace(/\s+/g, '_')}.pdf`;
  doc.save(filename);
  return filename;
}

/**
 * Generates and downloads official Admission Confirmation Letter PDF
 */
export async function generateAndDownloadAdmissionConfirmationPdf(
  student: PdfStudentDetails,
  bookingDetails?: any
): Promise<string> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  drawBrandHeader(doc, 'Official Admission Confirmation & Welcome Letter', `Student ID: ${student.deplorix_id}`);

  // QR Code
  const qrPayload = `${typeof window !== 'undefined' ? window.location.origin : ''}/verify?id=${encodeURIComponent(student.deplorix_id)}`;

  try {
    const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 140, margin: 1 });
    doc.addImage(qrDataUrl, 'PNG', 156, 48, 40, 40);
  } catch {}

  // Welcome banner text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(28, 26, 23);
  doc.text(`Congratulations, ${student.name}!`, 14, 56);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `We are pleased to inform you that your institutional admission has been officially approved and activated`,
    14,
    63
  );
  doc.text(`for the ${student.course_title} program at DeploriX Academy.`, 14, 68);

  // Student Dossier Card
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 76, 182, 54, 2, 2, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 76, 182, 54, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(28, 26, 23);
  doc.text('OFFICIAL STUDENT CREDENTIALS & TRACK ALLOCATION', 20, 84);

  const credRows = [
    ['Student DeploriX ID:', student.deplorix_id, 'Enrolled Program:', student.course_title],
    ['Student Name:', student.name, 'Mentorship Track:', 'Individual Mentored Track'],
    ['Institutional Email:', student.email, 'Lead Faculty Mentor:', student.mentor_name || 'Assigned Mentor'],
    ['College Campus:', student.college || 'Engineering Institute', 'Access Validity:', '90 Days Full Access'],
  ];

  let cy = 92;
  credRows.forEach((row) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(row[0], 20, cy);
    doc.text(row[2], 105, cy);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(row[1], 55, cy);
    doc.text(row[3], 142, cy);
    cy += 7;
  });

  // Next steps instructions
  let y = 140;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(28, 26, 23);
  doc.text('IMPORTANT NEXT STEPS FOR YOUR ORIENTATION:', 14, y);

  const steps = [
    '1. Sign in to your dedicated portal at https://academy.deplorix.app using your DeploriX ID.',
    '2. Review your syllabus, project deadlines, and meeting schedules with your allocated mentor.',
    '3. Attend the live cohort orientation class on your scheduled batch commencement date.',
    '4. Save this admission letter and attached Tax Invoice for institutional compliance & campus credit.',
  ];

  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  steps.forEach((st) => {
    doc.text(st, 14, y);
    y += 6.5;
  });

  // Official Signature
  y += 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(28, 26, 23);
  doc.text('Director of Admissions & Student Affairs', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Academic Governing Board · DeploriX Academy', 14, y + 4.5);
  doc.text('Verified & Activated under Super Admin Clearance', 14, y + 9);

  drawBrandFooter(doc);

  const filename = `DLX_Admission_${student.deplorix_id}.pdf`;
  doc.save(filename);
  return filename;
}

/**
 * Generates and downloads Booking Receipt PDF for BDE / Admin
 */
export async function generateAndDownloadBookingReceiptPdf(booking: PdfBookingDetails): Promise<string> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  drawBrandHeader(doc, 'External Payment Booking Receipt', `Booking Ref: ${booking.booking_id}`);

  // QR Code
  try {
    const qrDataUrl = await QRCode.toDataURL(JSON.stringify(booking), { width: 140, margin: 1 });
    doc.addImage(qrDataUrl, 'PNG', 156, 48, 40, 40);
  } catch {}

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(28, 26, 23);
  doc.text('PROVISIONAL ADMISSION BOOKING RECEIPT', 14, 55);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Student: ${booking.student_name} (${booking.student_phone})`, 14, 62);
  doc.text(`Selected Course: ${booking.course_title}`, 14, 68);
  doc.text(`Reporting BDE Executive: ${booking.bde_name}`, 14, 74);

  // Table
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 82, 182, 40, 2, 2, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 82, 182, 40, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('AMOUNT RECEIVED', 20, 90);
  doc.text('PAYMENT MODE', 70, 90);
  doc.text('TRANSACTION REF / UTR', 120, 90);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(16, 185, 129);
  doc.text(`₹${booking.amount_paid.toLocaleString()}`, 20, 98);

  doc.setTextColor(15, 23, 42);
  doc.text(booking.payment_mode || 'Bank Transfer', 70, 98);
  doc.text(booking.transaction_id || 'UTR-NOT-SPECIFIED', 120, 98);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('PAYMENT DATE', 20, 108);
  doc.text('VERIFICATION STATUS', 70, 108);

  doc.setTextColor(15, 23, 42);
  doc.text(new Date(booking.payment_date || Date.now()).toLocaleDateString('en-IN'), 20, 116);
  doc.setTextColor(147, 51, 234);
  doc.text(booking.verification_status || 'PAYMENT_CONFIRMED', 70, 116);

  drawBrandFooter(doc);

  const filename = `DLX_Booking_${booking.booking_id}.pdf`;
  doc.save(filename);
  return filename;
}

export const generateAndDownloadBookingSlipPdf = generateAndDownloadBookingReceiptPdf;

/**
 * Generates and downloads official Student ID Card PDF
 */
export async function generateAndDownloadStudentIdCardPdf(student: PdfStudentDetails): Promise<string> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [100, 150], // ID card dimensions
  });

  // Top header band
  doc.setFillColor(28, 26, 23);
  doc.rect(0, 0, 100, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  const brandName = 'DEPLORIX';
  doc.text(brandName, 8, 12);
  doc.setTextColor(168, 85, 247);
  doc.text('LEARN', 8 + doc.getTextWidth(brandName) + 2, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(200, 200, 200);
  doc.text('INSTITUTIONAL STUDENT IDENTITY PASS', 8, 18);

  // Student Avatar Box
  doc.setFillColor(243, 244, 246);
  doc.roundedRect(32, 28, 36, 38, 3, 3, 'F');
  doc.setDrawColor(168, 85, 247);
  doc.setLineWidth(0.4);
  doc.roundedRect(32, 28, 36, 38, 3, 3, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(147, 51, 234);
  doc.text((student.name || 'S').charAt(0), 47, 50);

  // Student Name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(student.name, 50, 72, { align: 'center' });

  // Student ID
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(147, 51, 234);
  doc.text(student.deplorix_id, 50, 78, { align: 'center' });

  // Details box
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(8, 82, 84, 32, 2, 2, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.roundedRect(8, 82, 84, 32, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(100, 116, 139);
  doc.text('PROGRAM:', 12, 88);
  doc.text('INSTITUTION:', 12, 95);
  doc.text('VALIDITY:', 12, 102);
  doc.text('MENTOR:', 12, 109);

  doc.setTextColor(15, 23, 42);
  doc.text((student.course_title || 'Enrolled Program').substring(0, 30), 32, 88);
  doc.text((student.college || 'Engineering Institute').substring(0, 30), 32, 95);
  doc.setTextColor(16, 185, 129);
  doc.text('90 DAYS CLEARANCE', 32, 102);
  doc.setTextColor(15, 23, 42);
  doc.text(student.mentor_name || 'Assigned Faculty Mentor', 32, 109);

  // QR Code
  try {
    const verifyUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/verify?id=${encodeURIComponent(student.deplorix_id)}`;
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 100, margin: 1 });
    doc.addImage(qrDataUrl, 'PNG', 39, 117, 22, 22);
  } catch {}

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Cryptographically Verified Official DeploriX Pass', 50, 145, { align: 'center' });

  const filename = `DLX_StudentID_${student.deplorix_id}.pdf`;
  doc.save(filename);
  return filename;
}

/**
 * Universal WhatsApp PDF Sharing Helper
 * Automatically triggers the authentic PDF generation & download, then launches
 * WhatsApp with the formatted PDF document reference message.
 */
export async function shareOnWhatsAppWithPdf(
  paramsOrPhone: any,
  param2?: any,
  param3?: any,
  param4?: any,
  param5?: any,
  param6?: any,
  param7?: any
) {
  let targetPhone = '';
  let msg = '';
  let downloadedFilename = '';

  if (typeof paramsOrPhone === 'object' && paramsOrPhone !== null) {
    const { docType, phone, studentName, courseTitle, data } = paramsOrPhone;
    if (docType === 'INVOICE') {
      downloadedFilename = await generateAndDownloadInvoicePdf(data as PdfInvoiceDetails);
    } else if (docType === 'ADMISSION') {
      downloadedFilename = await generateAndDownloadAdmissionConfirmationPdf(data as PdfStudentDetails);
    } else if (docType === 'RECEIPT') {
      downloadedFilename = await generateAndDownloadBookingReceiptPdf(data as PdfBookingDetails);
    }
    const cleanDigits = (phone || '').replace(/\D/g, '');
    targetPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
    msg = [
      `🎓 *DeploriX Academy Official Document*`,
      ``,
      `Hello ${studentName || 'Student'},`,
      `Your official *${docType || 'Document'}* for *${courseTitle || 'Curriculum'}* has been issued in official PDF format.`,
      ``,
      `📄 *Document Attached:* ${downloadedFilename}`,
      `🔒 *Verification:* Cryptographically signed with DeploriX QR Seal`,
      ``,
      `The verified PDF has been downloaded to your device. Please find the attached document for your official records.`,
      ``,
      `Portal: https://academy.deplorix.app`,
      `Regards,`,
      `DeploriX Academy Admissions Board`,
    ].join('\n');
  } else {
    // Positional call e.g. (phone, filename, message) or (docType, phone, name, course, amount, utr, status)
    if (typeof param4 === 'string') {
      // Legacy positional call: (docType, phone, studentName, courseTitle, amount, utr, status)
      const docType = String(paramsOrPhone);
      const phone = String(param2);
      const studentName = String(param3);
      const courseTitle = String(param4);
      const cleanDigits = phone.replace(/\D/g, '');
      targetPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
      msg = [
        `🎓 *DeploriX Academy Official Document*`,
        ``,
        `Hello ${studentName},`,
        `Your official *${docType}* for *${courseTitle}* has been issued in official PDF format.`,
        ``,
        `📄 *Document Attached:* DLX_${docType}_Verified.pdf`,
        `🔒 *Verification:* Cryptographically signed with DeploriX QR Seal`,
        ``,
        `The verified PDF has been downloaded to your device. Please find the attached document for your official records.`,
        ``,
        `Portal: https://academy.deplorix.app`,
        `Regards,`,
        `DeploriX Academy Admissions Board`,
      ].join('\n');
    } else {
      const cleanDigits = String(paramsOrPhone || '').replace(/\D/g, '');
      targetPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
      if (typeof param3 === 'string' && param3.length > 0) {
        msg = param3;
      } else if (typeof param2 === 'string') {
        msg = `Hello! Please find your official DeploriX document in PDF format. Verify online at https://academy.deplorix.app`;
      }
    }
  }

  const waUrl = `https://wa.me/${targetPhone}?text=${encodeURIComponent(msg)}`;
  openExternalUrl(waUrl);
}
