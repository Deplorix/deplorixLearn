import { db } from './db.ts';
import { syncCertificateToSupabase } from './supabase.ts';
import type { Certificate, StudentProfile, User } from './types.ts';

export interface NinetyDayAttendanceSummary {
  metrics: { elapsed_days: number };
  total_counted_days: number;
  present_count: number;
  late_count: number;
  absent_count: number;
  attendance_percentage: number;
}

export function hasCompletedNinetyDayAttendance(attendance: NinetyDayAttendanceSummary): boolean {
  return (
    attendance.metrics.elapsed_days >= 90 &&
    attendance.total_counted_days >= 90 &&
    attendance.present_count + attendance.late_count >= 90 &&
    attendance.absent_count === 0
  );
}

export async function createCertificateForStudent(
  student: StudentProfile,
  user: User | null,
  score: number,
  notificationTitle = 'Graduation Certificate Issued!',
  notificationMessage?: string,
  courseId = student.course_id || 'crs_01',
): Promise<Certificate> {
  const course = (db.get('courses') || []).find((item) => item.id === courseId);
  const certificates = db.get('certificates') || [];
  const year = new Date().getFullYear();
  const maxCertificateNumber = certificates.reduce((max, certificate) => {
    const suffix = String(certificate.certificate_id || '').match(/(\d+)$/);
    const number = suffix ? Number.parseInt(suffix[1], 10) : 0;
    return Number.isNaN(number) ? max : Math.max(max, number);
  }, 0);

  let sequence = maxCertificateNumber + 1;
  let certificateId = `DLX-CERT-${year}-${String(sequence).padStart(4, '0')}`;
  while (certificates.some((certificate) => certificate.certificate_id === certificateId)) {
    sequence += 1;
    certificateId = `DLX-CERT-${year}-${String(sequence).padStart(4, '0')}`;
  }

  const certificate: Certificate = {
    id: `cert_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    certificate_id: certificateId,
    student_id: student.user_id,
    student_name: user?.name || student.name || 'Verified Scholar',
    deplorix_id: student.deplorix_id,
    course_id: course?.id || courseId,
    course_name: course?.title || 'Full-Stack Modern Cloud Software Engineering',
    issue_date: new Date().toISOString().split('T')[0],
    score,
    status: 'ISSUED',
    qr_data: `https://learn.deplorix.app/verify?id=${encodeURIComponent(certificateId)}`,
  };

  certificates.push(certificate);
  db.addNotification(
    student.user_id,
    notificationTitle,
    notificationMessage || `Congratulations! Your verified certificate ${certificateId} has been issued.`,
    'CERTIFICATE',
    '/student/certificates'
  );
  db.save();

  await Promise.allSettled([
    db.flushToSupabase(),
    syncCertificateToSupabase(certificate),
  ]);

  return certificate;
}

export async function ensureNinetyDayAttendanceCertificate(
  student: StudentProfile,
  user: User,
  attendance: NinetyDayAttendanceSummary,
): Promise<Certificate | null> {
  if (!hasCompletedNinetyDayAttendance(attendance)) return null;

  const courseId = student.course_id || 'crs_01';
  const existingCertificate = (db.get('certificates') || []).find(
    (certificate) =>
      certificate.student_id === student.user_id &&
      certificate.course_id === courseId
  );
  if (existingCertificate) return existingCertificate.status === 'ISSUED' ? existingCertificate : null;

  return createCertificateForStudent(
    student,
    user,
    attendance.attendance_percentage,
    '90-Day Attendance Certificate Issued!',
    'You attended all 90 counted study days. Your verified attendance certificate is ready to view and download.',
  );
}
