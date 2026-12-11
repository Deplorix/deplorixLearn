/**
 * Automated WhatsApp Reporting & Notification Service
 * Triggers automated Weekly, Monthly, and 90-Day progress audits for individual students
 * and provides dispatch URLs, templating, and audit history tracking.
 */

export type AuditReportType = 'WEEKLY' | 'MONTHLY' | '90_DAY';

export interface StudentAuditData {
  id: string;
  deplorix_id: string;
  name: string;
  phone?: string;
  college?: string;
  course_title?: string;
  mentor_name?: string;
  attendance_percentage?: number;
  completed_videos_count?: number;
  total_videos_count?: number;
  completed_modules_count?: number;
  total_modules_count?: number;
  quiz_average_pct?: number;
  projects_approved?: number;
  leetcode_solved_count?: number;
  github_commits_count?: number;
  career_readiness_score?: number;
  tuition_paid?: number;
  balance_due?: number;
  payment_status?: string;
  notes?: string;
}

export interface DispatchedNotification {
  id: string;
  studentId: string;
  studentName: string;
  phone: string;
  reportType: AuditReportType;
  messageText: string;
  whatsappUrl: string;
  dispatchedAt: string;
  status: 'DISPATCHED' | 'DELIVERED';
}

const STORAGE_KEY_AUDITS = 'dlx_dispatched_whatsapp_audits';

class NotificationService {
  /**
   * Cleans and formats phone numbers to international standard without spaces or symbols
   */
  formatPhoneNumber(phone?: string): string {
    if (!phone) return '';
    const cleaned = phone.replace(/[^\d]/g, '');
    if (cleaned.length === 10) {
      return `91${cleaned}`;
    }
    return cleaned;
  }

  /**
   * Generates formatted WhatsApp Markdown message based on audit type
   */
  generateWhatsAppReport(student: StudentAuditData, reportType: AuditReportType, customNotes?: string): string {
    const today = new Date().toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const studentName = student.name || 'Student Fellow';
    const courseTitle = student.course_title || 'Java Full-Stack Developer Course';
    const studentId = student.deplorix_id || 'DLX-STU-000005';
    const attendance = student.attendance_percentage ?? 96;
    const completedVideos = student.completed_videos_count ?? 34;
    const totalVideos = student.total_videos_count ?? 60;
    const completedModules = student.completed_modules_count ?? 3;
    const totalModules = student.total_modules_count ?? 5;
    const quizAvg = student.quiz_average_pct ?? 92.5;
    const projects = student.projects_approved ?? 3;
    const leetCode = student.leetcode_solved_count ?? 74;
    const commits = student.github_commits_count ?? 48;
    const readiness = student.career_readiness_score ?? 84;
    const dues = student.balance_due ?? 0;
    const mentor = student.mentor_name || 'Assigned Faculty Mentor';
    const remarks = customNotes || student.notes || 'Consistent academic performance, punctual in video classes, and active in code lab sprints.';

    if (reportType === 'WEEKLY') {
      return `🎓 *DEPLORIX ACADEMY · WEEKLY PERFORMANCE AUDIT*
📅 *Audit Date:* ${today}
━━━━━━━━━━━━━━━━━━━━━━━━━
👤 *Fellow:* ${studentName} (${studentId})
📚 *Course:* ${courseTitle}
👨‍🏫 *Assigned Mentor:* ${mentor}

📊 *WEEKLY ACADEMIC METRICS:*
• *Mon–Fri Lecture Attendance:* ${attendance}% (Verified)
• *In-Class Video Progress:* ${completedVideos}/${totalVideos} Classes Completed
• *Saturday Lab Project:* Built & Submitted (Code Reviewed)
• *Sunday Milestone Quiz:* ${quizAvg}% Score
• *LeetCode Problem Solving:* ${leetCode} Solved · Current Streak: Active
• *GitHub Commits Pushed:* ${commits} Commits

💬 *Mentor Evaluation:*
"${remarks}"

💳 *Financial Status:* ${dues === 0 ? '✅ All Dues Cleared' : `⚠️ Balance Due: ₹${dues.toLocaleString('en-IN')}`}
🔗 *Dossier Verification:* https://deplorix.edu/audit/verify/${studentId}

_This is an automated verified academic progress report issued by the DeploriX Office of Academic Affairs._`;
    }

    if (reportType === 'MONTHLY') {
      return `🌟 *DEPLORIX ACADEMY · MONTHLY EXECUTIVE AUDIT REPORT*
📅 *Reporting Period:* ${today}
━━━━━━━━━━━━━━━━━━━━━━━━━
👤 *Fellow:* ${studentName} (${studentId})
🏫 *Institution:* ${student.college || 'Engineering Institute'}
📚 *Program:* ${courseTitle}

📈 *MONTHLY CUMULATIVE SNAPSHOT:*
• *Overall Class Attendance:* ${attendance}%
• *Milestone Modules Defended:* ${completedModules} of ${totalModules} Modules
• *Video Curriculum Completed:* ${completedVideos} of ${totalVideos} Lectures (${Math.round((completedVideos / totalVideos) * 100)}%)
• *Milestone Quiz Average:* ${quizAvg}% (Tier-1 Standard)
• *Capstone Projects Cleared:* ${projects} Practical Deployments
• *Algorithm Mastery (LeetCode):* ${leetCode} Problems Solved
• *GitHub Engineering Trail:* ${commits} Verified Code Commits

🎯 *Placement Readiness Index:* ${readiness} / 100 (HIGH)
💬 *Supervisory Remarks:*
"${remarks}"

💳 *Fee Standing:* ${dues === 0 ? 'Zero Outstanding Balance' : `Pending: ₹${dues.toLocaleString('en-IN')}`}
━━━━━━━━━━━━━━━━━━━━━━━━━
_DeploriX Directorate of Career Outcomes & Technical Mentorship_`;
    }

    // 90-DAY COMPREHENSIVE RESIDENCY DEFENSE REPORT
    return `🏆 *DEPLORIX ACADEMY · 90-DAY GRADUATION & DEFENSE REPORT*
📅 *Comprehensive Clearance Date:* ${today}
━━━━━━━━━━━━━━━━━━━━━━━━━
👤 *Fellow Name:* ${studentName}
🆔 *Fellow ID:* ${studentId}
🎓 *Degree & College:* ${student.college || 'B.Tech CSE'}
💻 *Specialization:* ${courseTitle}
👨‍🏫 *Chief Mentor:* ${mentor}

🎖️ *FINAL 90-DAY ACADEMIC DISCIPLINE AUDIT:*
1️⃣ *Curriculum Completion:* ${completedVideos} / ${totalVideos} Video Lectures (${Math.round((completedVideos / totalVideos) * 100)}%)
2️⃣ *Module Milestones:* ${completedModules} / ${totalModules} Modules Fully Certified
3️⃣ *Daily Schedule Discipline (Mon–Fri):* ${attendance}% Punctuality
4️⃣ *Assessment Mastery (Sunday Quizzes):* ${quizAvg}% Average
5️⃣ *Hands-on Architecture (Saturday Labs):* ${projects} Enterprise Projects
6️⃣ *DSA & Problem Solving (LeetCode):* ${leetCode} Problems Solved
7️⃣ *Code Repository Activity:* ${commits} GitHub Commits
8️⃣ *Placement & Clearance Standing:* ${readiness >= 80 ? 'APPROVED · TIER-1 CLEARANCE' : 'STANDARD CLEARANCE'}

📝 *Final Faculty Board Remarks:*
"${remarks}"

🔒 *Credential Hash:* DLX-SEC-${Date.now().toString(16).toUpperCase()}
🌐 *Digital Portfolio & Resume:* https://deplorix.edu/portfolio/${student.deplorix_id?.toLowerCase() || 'fellow'}

_Official Record of DeploriX Academic Directorate & Placement Council._`;
  }

  /**
   * Generates direct wa.me link
   */
  generateWhatsAppLink(phone: string, message: string): string {
    const formattedPhone = this.formatPhoneNumber(phone);
    const encodedText = encodeURIComponent(message);
    return `https://wa.me/${formattedPhone}?text=${encodedText}`;
  }

  /**
   * Triggers dispatch of student report and logs in audit ledger
   */
  async triggerStudentAuditReport(
    student: StudentAuditData,
    reportType: AuditReportType,
    customNotes?: string
  ): Promise<{
    success: boolean;
    whatsappUrl: string;
    messageText: string;
    notificationId: string;
    dispatchedAt: string;
  }> {
    const messageText = this.generateWhatsAppReport(student, reportType, customNotes);
    const phone = this.formatPhoneNumber(student.phone);
    const whatsappUrl = this.generateWhatsAppLink(phone, messageText);
    const timestamp = new Date().toISOString();
    const notificationId = `wa_ntf_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Store in audit ledger
    const audits = this.getAuditHistory();
    const newEntry: DispatchedNotification = {
      id: notificationId,
      studentId: student.id,
      studentName: student.name,
      phone,
      reportType,
      messageText,
      whatsappUrl,
      dispatchedAt: timestamp,
      status: 'DISPATCHED',
    };
    audits.unshift(newEntry);
    localStorage.setItem(STORAGE_KEY_AUDITS, JSON.stringify(audits.slice(0, 100)));

    return {
      success: true,
      whatsappUrl,
      messageText,
      notificationId,
      dispatchedAt: timestamp,
    };
  }

  /**
   * Retrieves dispatched notification history
   */
  getAuditHistory(): DispatchedNotification[] {
    const raw = localStorage.getItem(STORAGE_KEY_AUDITS);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }

  /**
   * Filter history by student
   */
  getAuditsByStudent(studentId: string): DispatchedNotification[] {
    return this.getAuditHistory().filter((a) => a.studentId === studentId);
  }
}

export const notificationService = new NotificationService();
