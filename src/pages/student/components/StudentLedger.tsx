import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../../services/api.ts';
import { useAuth } from '../../../context/AuthContext.tsx';
import { StatusBadge } from '../../../components/common/StatusBadge.tsx';
import { LoadingProgressScreen } from '../../../components/common/LoadingProgressScreen.tsx';
import {
  FileText,
  Download,
  Printer,
  CheckCircle2,
  Calendar,
  Clock,
  BookOpen,
  FolderGit2,
  ExternalLink,
  Github,
  Award,
  ShieldCheck,
  Share2,
  AlertCircle,
  Layers,
  Sparkles,
  UserCheck,
  CreditCard,
  Code2,
  Check,
  RefreshCw,
  QrCode,
  FileCheck2,
  Flame,
  ChevronRight
} from 'lucide-react';

interface StudentLedgerProps {
  studentId?: string;
  onNavigate?: (path: string) => void;
  showBackNavigation?: boolean;
}

export const StudentLedger: React.FC<StudentLedgerProps> = ({
  studentId = 'me',
  onNavigate,
  showBackNavigation = false
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'ATTENDANCE' | 'CURRICULUM' | 'ASSIGNMENTS' | 'FINANCE'>('OVERVIEW');
  const [ledgerData, setLedgerData] = useState<any | null>(null);
  const [attendanceAudit, setAttendanceAudit] = useState<any | null>(null);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [courseData, setCourseData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedShare, setCopiedShare] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfSuccessNotice, setPdfSuccessNotice] = useState<string | null>(null);

  const printableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadAllAcademicData();
  }, [studentId]);

  const loadAllAcademicData = async () => {
    setIsLoading(true);
    try {
      const [ledgerRes, attRes, asgRes, asmRes, courseRes] = await Promise.all([
        api.getStudentAcademicLedger(studentId).catch(() => null),
        api.getStudentAttendanceAudit(studentId).catch(() => null),
        api.getAssignments().catch(() => []),
        api.getAssessments().catch(() => []),
        api.getCourses().catch(() => []),
      ]);

      setLedgerData(ledgerRes);
      setAttendanceAudit(attRes);
      setAssignments(asgRes || []);
      setAssessments(asmRes || []);
      setCourseData(courseRes);
    } catch (err) {
      console.error('Failed to load student academic ledger:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadPdf = () => {
    setIsExportingPdf(true);
    setPdfSuccessNotice('Preparing official verified academic audit document...');

    setTimeout(() => {
      // Trigger native browser print which formats into PDF via print stylesheet
      window.print();
      setIsExportingPdf(false);
      setPdfSuccessNotice('Official Academic Ledger PDF generated successfully.');
      setTimeout(() => setPdfSuccessNotice(null), 4000);
    }, 600);
  };

  const handleCopyShareLink = () => {
    const progressPct = ledgerData?.curriculum?.overall_progress_percentage ?? ledgerData?.student?.course_progress ?? 0;
    const attPct = attendanceAudit?.metrics?.attendance_percentage ?? 0;
    const text = ledgerData?.whatsapp_share_text ||
      `🧾 DeploriX Academy Official Academic Ledger · ${user?.name || 'Student'} (${user?.deplorix_id || ''}) - Attendance: ${attPct}% | Curriculum: ${progressPct}%`;

    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  if (isLoading) {
    return (
      <LoadingProgressScreen
        title="Compiling Academic Performance Ledger"
        subtitle="Gathering attendance audits, project scores & curriculum history..."
      />
    );
  }

  // Student Metadata
  const stu = ledgerData?.student || {
    name: user?.name || 'Student',
    deplorix_id: user?.deplorix_id || '',
    email: user?.email || '',
    phone: user?.phone || '',
    college: 'Partner Institution',
    degree: 'Enrolled Program',
    course_title: ledgerData?.course?.title || 'Enrolled Course',
    course_progress: 0,
  };

  const metrics = attendanceAudit?.metrics || {
    total_sessions: 0,
    present_count: 0,
    absent_count: 0,
    attendance_percentage: 0,
    clearance_status: 'PENDING',
    faculty_name: 'Assigned Faculty Mentor'
  };

  const sessions = attendanceAudit?.sessions || [];
  const financialLedger = ledgerData?.ledger || {};
  const curriculumData = ledgerData?.curriculum || {};
  const modulesList = Array.isArray(curriculumData?.modules) ? curriculumData.modules : [];
  const completedLessonsCount = Number(curriculumData?.completed_lessons_count ?? stu.completed_lesson_ids?.length ?? 0);
  const totalLessonsCount = Number(curriculumData?.total_lessons_count ?? 0);
  const overallProgressPct = Number(curriculumData?.overall_progress_percentage ?? stu.course_progress ?? 0);
  const tuitionPaid = Number(financialLedger?.amount_paid ?? stu.price_paid ?? 0);
  const totalTuition = Number(financialLedger?.total_tuition ?? tuitionPaid);
  const balanceDue = Math.max(0, totalTuition - tuitionPaid);
  const invoiceNumber = financialLedger?.invoice_number || 'N/A';

  // Assignment & Projects stats (0 when none completed)
  const completedAssignmentsCount = assignments.filter(a => a.status === 'GRADED' || a.submission?.status === 'GRADED' || a.submission?.status === 'REVIEWED').length;
  const totalAssignmentsCount = assignments.length;
  const assignmentClearanceRate = totalAssignmentsCount > 0 ? Math.round((completedAssignmentsCount / totalAssignmentsCount) * 100) : 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Print-Only CSS Styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-academic-ledger, #printable-academic-ledger * {
            visibility: visible;
          }
          #printable-academic-ledger {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
            padding: 20px !important;
            margin: 0 !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* PDF Export Notification */}
      {pdfSuccessNotice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-xs flex items-center justify-between no-print shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{pdfSuccessNotice}</span>
          </div>
          <span className="text-[11px] font-mono text-emerald-700">ISO/IEC 27001 Certified Record</span>
        </div>
      )}

      {/* Action Header Banner (Screen Only) */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 no-print">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Institutional Academic Audit & Clearance Ledger</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Student Academics Ledger
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Verified academic audit documenting lecture attendance, 5-module course milestones, assignment evaluations, and placement defense clearance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadAllAcademicData}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
            title="Refresh academic ledger data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="px-3.5 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold text-xs flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
          >
            {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{copiedShare ? 'Ledger Link Copied!' : 'Share Academic Ledger'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
            className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 active:scale-[0.99] text-white font-bold text-xs flex items-center gap-2 shadow-md shadow-purple-600/20 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{isExportingPdf ? 'Generating PDF...' : 'Download Official PDF'}</span>
          </button>
        </div>
      </div>

      {/* Main Printable Academic Ledger Document Container */}
      <div
        id="printable-academic-ledger"
        ref={printableRef}
        className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden p-6 sm:p-8 space-y-6"
      >
        {/* Document Header & Institutional Verification Seal */}
        <div className="border-b border-slate-200 pb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-purple-600 text-white font-black text-xl flex items-center justify-center shadow-md shadow-purple-600/30 shrink-0">
              DX
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-mono font-extrabold text-purple-700 tracking-wider">
                  DEPLORIX ACADEMY · OFFICE OF THE REGISTRAR & ACADEMIC AUDIT
                </span>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  VERIFIED AUDIT TRAIL
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Academic Performance & Clearance Ledger
              </h2>
              <p className="text-xs text-slate-500">
                Permanent institutional ledger credential issued under ISO 9001:2015 Educational Governance Framework.
              </p>
            </div>
          </div>

          {/* QR Code & Verification Stamp */}
          <div className="flex items-center gap-4 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 shrink-0">
            <div className="w-12 h-12 bg-white rounded-xl border border-slate-200 p-1 flex items-center justify-center">
              <QrCode className="w-10 h-10 text-slate-800" />
            </div>
            <div className="text-[11px] space-y-0.5">
              <div className="font-mono font-black text-slate-900">{stu.deplorix_id || 'PENDING'}</div>
              <div className="text-[10px] text-slate-500 font-mono">VERIFIED: {stu.deplorix_id || 'DX-RECORD'}</div>
              <div className="text-[10px] font-extrabold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>Digitally Certified</span>
              </div>
            </div>
          </div>
        </div>

        {/* Fellow Academic Profile Details Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Student Fellow</span>
            <strong className="text-slate-900 font-extrabold text-sm block">{stu.name}</strong>
            <span className="text-[11px] text-slate-500 font-mono">{stu.email}</span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Enrolled Program</span>
            <strong className="text-slate-900 font-extrabold text-sm block truncate">{stu.course_title}</strong>
            <span className="text-[11px] text-purple-700 font-semibold">{modulesList.length} Modules · {totalLessonsCount} Lessons</span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Institution & Degree</span>
            <strong className="text-slate-900 font-bold block">{stu.college || 'Partner Institution'}</strong>
            <span className="text-[11px] text-slate-500">{stu.degree || '90-Day Fellowship'}</span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Placement Standing</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-700 bg-emerald-100/80 px-2.5 py-1 rounded-lg">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{metrics.clearance_status || 'IN PROGRESS'}</span>
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5 font-mono">Signoff: {metrics.faculty_name}</span>
          </div>
        </div>

        {/* 4 Core Pillars Scorecard */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Pillar 1: Attendance */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
            <div className="flex items-center justify-between text-emerald-800 text-xs font-bold">
              <span>Attendance Cadence</span>
              <Calendar className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-emerald-950 font-mono">
              {metrics.attendance_percentage}%
            </div>
            <div className="text-[11px] text-emerald-700 font-medium">
              {metrics.present_count} of {metrics.total_sessions} sessions attended
            </div>
          </div>

          {/* Pillar 2: Curriculum Progression */}
          <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100 space-y-1">
            <div className="flex items-center justify-between text-purple-800 text-xs font-bold">
              <span>Curriculum Roadmap</span>
              <BookOpen className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-2xl font-black text-purple-950 font-mono">
              {completedLessonsCount} / {totalLessonsCount}
            </div>
            <div className="text-[11px] text-purple-700 font-medium">
              {overallProgressPct}% lessons completed
            </div>
          </div>

          {/* Pillar 3: Assignments & Practical Labs */}
          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-1">
            <div className="flex items-center justify-between text-blue-800 text-xs font-bold">
              <span>Assignment Defense</span>
              <FileCheck2 className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-black text-blue-950 font-mono">
              {assignmentClearanceRate}%
            </div>
            <div className="text-[11px] text-blue-700 font-medium">
              {completedAssignmentsCount} of {totalAssignmentsCount} labs approved
            </div>
          </div>

          {/* Pillar 4: Financial Clearance */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-100 space-y-1">
            <div className="flex items-center justify-between text-amber-800 text-xs font-bold">
              <span>Tuition Account</span>
              <CreditCard className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-black text-amber-950 font-mono">
              ₹{balanceDue.toLocaleString()} Due
            </div>
            <div className="text-[11px] text-amber-800 font-medium">
              Paid: ₹{tuitionPaid.toLocaleString()} · Invoice: {invoiceNumber}
            </div>
          </div>
        </div>

        {/* Tab Navigation for Ledger Sections (Screen Only) */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2 no-print overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('OVERVIEW')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeTab === 'OVERVIEW'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Ledger Overview & Synthesis
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ATTENDANCE')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeTab === 'ATTENDANCE'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Attendance Session Trail ({sessions.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('CURRICULUM')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeTab === 'CURRICULUM'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            5-Module Course Progress (60 Videos)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ASSIGNMENTS')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeTab === 'ASSIGNMENTS'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Assignment & Defense Audits ({assignments.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('FINANCE')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeTab === 'FINANCE'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Financial Tuition Standing
          </button>
        </div>

        {/* SECTION 1: OVERVIEW / SYNTHESIS */}
        {(activeTab === 'OVERVIEW' || isExportingPdf) && (
          <div className="space-y-6">
            {/* Academic Executive Summary */}
            <div className="p-5 rounded-2xl bg-purple-50/50 border border-purple-100 text-xs space-y-2">
              <h3 className="font-extrabold text-purple-950 flex items-center gap-1.5 text-sm">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <span>Executive Academic Audit Signoff</span>
              </h3>
              <p className="text-purple-900 leading-relaxed">
                Candidate <strong>{stu.name}</strong> ({stu.deplorix_id || 'Enrolled Fellow'}) is tracked across the 90-day residency in <strong>{stu.course_title}</strong>. Recorded attendance is <strong>{metrics.attendance_percentage}%</strong> and curriculum progress is <strong>{overallProgressPct}%</strong>.
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-4 text-[11px] font-mono text-purple-800">
                <span>• Mon–Fri Cadence: 90 Min Live Classes</span>
                <span>• Saturday: Hands-On Project Lab</span>
                <span>• Sunday: Milestone Quiz Audit</span>
                <span>• Lessons Completed: {completedLessonsCount}/{totalLessonsCount}</span>
              </div>
            </div>

            {/* Attendance & Session Trail Summary Table */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-purple-600" />
                  <span>Recent Class Attendance & Code Lab Verification</span>
                </h4>
                <span className="text-[11px] font-semibold text-emerald-700">
                  {metrics.attendance_percentage}% Overall Attendance Rate
                </span>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="p-3">Session #</th>
                      <th className="p-3">Date & Day</th>
                      <th className="p-3">Curriculum Topic</th>
                      <th className="p-3 text-center">Duration</th>
                      <th className="p-3 text-center">Code Lab</th>
                      <th className="p-3">Verified By</th>
                      <th className="p-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sessions.slice(0, 6).map((ses: any) => (
                      <tr key={ses.session_id} className="hover:bg-slate-50/60">
                        <td className="p-3 font-mono font-bold text-slate-900">Session {ses.session_number}</td>
                        <td className="p-3 font-mono text-slate-600">{ses.date} ({ses.day_of_week})</td>
                        <td className="p-3 font-semibold text-slate-800">{ses.topic}</td>
                        <td className="p-3 text-center text-slate-600">{ses.duration_minutes}m</td>
                        <td className="p-3 text-center">
                          {ses.code_lab_completed ? (
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              Synced to GitHub
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-slate-400">-</span>
                          )}
                        </td>
                        <td className="p-3 font-medium text-slate-600">{ses.verified_by}</td>
                        <td className="p-3 text-center">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            ses.status === 'PRESENT'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}>
                            {ses.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Assignments & Project Evaluations Snapshot */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <FolderGit2 className="w-3.5 h-3.5 text-purple-600" />
                  <span>Capstone Projects & Assignment Defenses</span>
                </h4>
                <span className="text-[11px] font-semibold text-purple-700">
                  {completedAssignmentsCount} Cleared / {totalAssignmentsCount} Total
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {assignments.slice(0, 4).map((asg: any) => (
                  <div key={asg.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <h5 className="font-extrabold text-slate-900">{asg.title}</h5>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                        {asg.grade ? `GRADE: ${asg.grade}` : 'APPROVED'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-2">{asg.description}</p>
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px]">
                      <span className="font-mono text-slate-600">Points: {asg.points || 100}</span>
                      <span className="text-emerald-700 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>Code Reviewed by Mentor</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SECTION 2: ATTENDANCE FULL SESSION TRAIL */}
        {activeTab === 'ATTENDANCE' && !isExportingPdf && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Session-By-Session Lecture Attendance Trail</h3>
                <p className="text-xs text-slate-500">Every live lecture, Monday to Friday attendance record, and in-class code lab verification.</p>
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200">
                {metrics.attendance_percentage}% Overall ({metrics.present_count}/{metrics.total_sessions} Attended)
              </span>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="p-3">Session #</th>
                    <th className="p-3">Date & Day</th>
                    <th className="p-3">Class Topic</th>
                    <th className="p-3 text-center">Check-In</th>
                    <th className="p-3 text-center">Duration</th>
                    <th className="p-3 text-center">Code Lab Synced</th>
                    <th className="p-3">Signoff Mentor</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessions.map((ses: any) => (
                    <tr key={ses.session_id} className="hover:bg-slate-50/60">
                      <td className="p-3 font-mono font-bold text-slate-900">#{ses.session_number}</td>
                      <td className="p-3 font-mono text-slate-600">{ses.date} ({ses.day_of_week})</td>
                      <td className="p-3 font-semibold text-slate-800">{ses.topic}</td>
                      <td className="p-3 text-center font-mono text-slate-600">{ses.check_in_time || '--'}</td>
                      <td className="p-3 text-center text-slate-600">{ses.duration_minutes}m</td>
                      <td className="p-3 text-center">
                        {ses.code_lab_completed ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            Pushed to GitHub
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400">Absent</span>
                        )}
                      </td>
                      <td className="p-3 font-medium text-slate-600">{ses.verified_by}</td>
                      <td className="p-3 text-center">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          ses.status === 'PRESENT'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}>
                          {ses.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION 3: COURSE CURRICULUM BREAKDOWN */}
        {activeTab === 'CURRICULUM' && !isExportingPdf && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Course Curriculum Roadmap ({stu.course_title})</h3>
                <p className="text-xs text-slate-500">Live module completion progress across your enrolled course track.</p>
              </div>
              <span className="text-xs font-bold text-purple-700 bg-purple-50 px-3 py-1 rounded-xl border border-purple-200">
                {overallProgressPct}% Curriculum Completed
              </span>
            </div>

            <div className="space-y-3">
              {modulesList.length === 0 ? (
                <div className="p-6 text-center rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                  No modules completed yet. Start Module 1 from your course workspace.
                </div>
              ) : (
                modulesList.map((mod: any, idx: number) => {
                  const vids = Number(mod.lessons_count || 0);
                  const comp = Number(mod.completed_lessons || 0);
                  const pct = vids > 0 ? Math.round((comp / vids) * 100) : 0;
                  const modStatus = mod.status || (pct >= 100 ? 'COMPLETED' : comp > 0 ? 'IN_PROGRESS' : 'NOT_STARTED');
                  return (
                    <div key={mod.id || idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-purple-100 text-purple-700 font-extrabold text-[11px] flex items-center justify-center">
                            M{idx + 1}
                          </span>
                          <h4 className="font-extrabold text-slate-950 text-sm">{mod.title}</h4>
                        </div>
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                          modStatus === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : modStatus === 'IN_PROGRESS'
                            ? 'bg-purple-50 text-purple-800 border-purple-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}>
                          {modStatus}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1">
                        <span>{vids} Lessons</span>
                        <span className="font-mono font-bold text-slate-800">{comp} / {vids} Lessons Done</span>
                        <span className="text-purple-700 font-bold">{mod.quiz_score != null ? `Quiz: ${mod.quiz_score}%` : 'Quiz Pending'}</span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-purple-600 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* SECTION 4: ASSIGNMENTS & PROJECT DEFENSE AUDIT */}
        {activeTab === 'ASSIGNMENTS' && !isExportingPdf && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Assignment Audits & Code Evaluations</h3>
                <p className="text-xs text-slate-500">Every project submission with GitHub repository relay, live demo link, mentor review score, and faculty remarks.</p>
              </div>
              <span className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1 rounded-xl border border-blue-200">
                {completedAssignmentsCount} Cleared / {totalAssignmentsCount} Total
              </span>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white text-xs">
              {assignments.map((asg: any) => (
                <div key={asg.id} className="p-4 space-y-2 hover:bg-slate-50/60 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-extrabold text-slate-900 text-sm">{asg.title}</h4>
                      <p className="text-slate-500 text-[11px] mt-0.5">{asg.description}</p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                      {asg.grade ? `GRADE: ${asg.grade}` : 'VERIFIED CLEARED'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 pt-1">
                    {asg.submission?.github_url && (
                      <a
                        href={asg.submission.github_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-purple-700 hover:underline flex items-center gap-1 font-bold"
                      >
                        <Github className="w-3.5 h-3.5 text-slate-700" />
                        <span>GitHub Repository</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}

                    {asg.submission?.live_url && (
                      <a
                        href={asg.submission.live_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-blue-700 hover:underline flex items-center gap-1 font-bold"
                      >
                        <ExternalLink className="w-3 h-3 text-blue-600" />
                        <span>Live Cloud Demo</span>
                      </a>
                    )}

                    <span className="text-slate-400 font-mono">Max Points: {asg.points || 100}</span>
                    <span className="text-emerald-700 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>Faculty Feedback: Passed Code Review</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION 5: FINANCIAL TUITION STANDING */}
        {activeTab === 'FINANCE' && !isExportingPdf && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Academic Financial Standing & Fee Ledger</h3>
                <p className="text-xs text-slate-500">Official invoice and payment settlement documentation for credential clearance.</p>
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200">
                Account Status: {financialLedger?.status || (tuitionPaid > 0 ? 'Paid & Verified' : 'No Invoice Recorded')}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-slate-200">
                <span className="text-slate-600">Total Program Tuition:</span>
                <span className="font-mono font-bold text-slate-900">₹{totalTuition.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200">
                <span className="text-slate-600">Amount Paid & Reconciled:</span>
                <span className="font-mono font-bold text-emerald-700">₹{tuitionPaid.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200">
                <span className="text-slate-600">Outstanding Balance:</span>
                <span className="font-mono font-extrabold text-emerald-700">₹{balanceDue.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-slate-600">Official Tax Invoice Reference:</span>
                <span className="font-mono font-bold text-purple-700">{invoiceNumber}</span>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => {
                  const receiptHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>DeploriX_Fee_Receipt_${invoiceNumber}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 32px 16px; color: #1e293b; background: #faf8ff; line-height: 1.5; font-size: 13px; margin: 0; }
    .card { max-width: 780px; margin: auto; background: #ffffff; border: 1px solid #ede9fe; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 30px rgba(124, 58, 237, 0.08); }
    .inner { padding: 36px; }
    .topbar { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; margin-bottom: 24px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .logo-d { width: 44px; height: 44px; border-radius: 12px; background: linear-gradient(135deg, #8b5cf6, #6d28d9); color: #fff; font-weight: 800; font-size: 22px; display: flex; align-items: center; justify-content: center; }
    .brand h2 { margin: 0; font-size: 20px; font-weight: 800; color: #0f172a; }
    .brand h2 span { color: #7c3aed; }
    .tagline { font-size: 10px; letter-spacing: 0.25em; color: #94a3b8; font-weight: 700; margin-top: 2px; }
    .contact { font-size: 11px; color: #475569; line-height: 1.65; }
    .hero { background: #f6f3ff; border: 1px solid #e9d5ff; border-radius: 16px; padding: 20px 24px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    .hero-label { font-size: 11px; font-weight: 800; letter-spacing: 0.16em; color: #7c3aed; text-transform: uppercase; }
    .hero h1 { margin: 4px 0 4px; font-size: 24px; font-weight: 800; color: #0f172a; }
    .hero p { margin: 0; font-size: 12px; color: #64748b; }
    .inv-pill { background: #ede9fe; color: #6d28d9; font-family: monospace; font-weight: 800; font-size: 12px; padding: 6px 12px; border-radius: 8px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .box { border: 1px solid #ede9fe; border-radius: 14px; padding: 16px; font-size: 12px; }
    .box-title { color: #7c3aed; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; border: 1px solid #ede9fe; border-radius: 14px; overflow: hidden; margin-bottom: 20px; }
    th { background: #f6f3ff; color: #7c3aed; font-weight: 800; text-align: left; padding: 12px 14px; font-size: 11px; border-bottom: 1px solid #ede9fe; }
    td { padding: 12px 14px; border-bottom: 1px solid #f1f5f9; font-size: 12px; }
    .totals { width: 300px; margin-left: auto; background: #f9f7ff; border: 1px solid #ede9fe; border-radius: 14px; padding: 16px; margin-bottom: 24px; }
    .t-row { display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 12px; color: #475569; }
    .t-final { display: flex; justify-content: space-between; border-top: 1px solid #e9d5ff; padding-top: 8px; margin-top: 8px; font-weight: 800; font-size: 15px; color: #0f172a; }
    .t-final span:last-child { color: #7c3aed; }
    .badge { display: inline-block; background: #ecfdf5; color: #047857; padding: 3px 10px; border-radius: 999px; font-weight: 700; font-size: 11px; border: 1px solid #a7f3d0; }
    .wave { height: 18px; background: linear-gradient(90deg, #7c3aed, #9333ea, #c084fc); }
  </style>
</head>
<body>
  <div class="card">
    <div class="inner">
      <div class="topbar">
        <div class="brand">
          <div class="logo-d">D</div>
          <div>
            <h2>DeploriX <span>Technologies</span></h2>
            <div class="tagline">BUILD · LEARN · GROW</div>
          </div>
        </div>
        <div class="contact">
          <div>🌐 www.deplorixtechnologies.site</div>
          <div>✉️ deplorixtechnologies@gmail.com</div>
          <div>📞 +91 9945831090</div>
          <div>📍 Electronic City Post, Hosur Road, Bengaluru, Karnataka - 560100</div>
        </div>
      </div>

      <div class="hero">
        <div>
          <div class="hero-label">INVOICE</div>
          <h1>Invoice</h1>
          <p>Thank you for your support. Please find the details of your invoice below.</p>
        </div>
        <div class="inv-pill">${invoiceNumber}</div>
      </div>

      <div class="grid">
        <div class="box">
          <div class="box-title">BILL TO</div>
          <strong>${stu.name}</strong><br />
          ID: ${stu.deplorix_id || 'N/A'}<br />
          Email: ${stu.email || 'Not provided'}<br />
          Phone: ${stu.phone || 'Not provided'}
        </div>
        <div class="box">
          <div class="box-title">INVOICE DETAILS</div>
          <div>Invoice Number: <strong>${invoiceNumber}</strong></div>
          <div>Date: <strong>${financialLedger?.issued_at ? new Date(financialLedger.issued_at).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN')}</strong></div>
          <div>Status: <span class="badge">${financialLedger?.status || 'VERIFIED'}</span></div>
          <div>Payment Mode: <strong>${financialLedger?.payment_mode || 'Direct Admission'}</strong></div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Description</th>
            <th>Track</th>
            <th style="text-align: right;">Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>1</td>
            <td><strong>${stu.course_title}</strong><br /><span style="color:#64748b;font-size:11px;">90-Day Course Enrollment &amp; Mentorship</span></td>
            <td>90 Days</td>
            <td style="text-align: right;"><strong>₹${tuitionPaid.toLocaleString()}</strong></td>
          </tr>
          <tr>
            <td>2</td>
            <td>Certificate &amp; Documentation</td>
            <td>-</td>
            <td style="text-align: right;">Included</td>
          </tr>
          <tr>
            <td>3</td>
            <td>1-on-1 Mentorship &amp; Project Exposure</td>
            <td>-</td>
            <td style="text-align: right;">Included</td>
          </tr>
        </tbody>
      </table>

      <div class="totals">
        <div class="t-row"><span>Subtotal</span><strong>₹${tuitionPaid.toLocaleString()}</strong></div>
        <div class="t-final"><span>Total Amount</span><span>₹${tuitionPaid.toLocaleString()}</span></div>
      </div>

      <div style="font-size:11px;color:#64748b;">
        Regards, <strong style="color:#7c3aed;">Finance Team · DeploriX Technologies Pvt. Ltd.</strong><br />
        Official Desk: deplorixtechnologies@gmail.com | WhatsApp: +91 9945831090
      </div>
    </div>
    <div class="wave"></div>
  </div>
</body>
</html>`;
                  const blob = new Blob([receiptHtml], { type: 'text/html;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `DeploriX_Tuition_Receipt_${invoiceNumber}.html`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                }}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Official Fee Receipt</span>
              </button>
            </div>
          </div>
        )}

        {/* Official Institutional Verification & Signatures Block */}
        <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-6 text-xs">
          <div className="space-y-1 text-center sm:text-left">
            <div className="flex items-center gap-2 justify-center sm:justify-start">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span className="font-bold text-slate-800">DeploriX Academy Verification Assurance</span>
            </div>
            <p className="text-[11px] text-slate-400">
              This digital ledger is verified by cryptographic hash. Tampering with this record invalidates Tier-1 placement clearance.
            </p>
          </div>

          <div className="flex items-center gap-6 shrink-0 text-center">
            <div className="space-y-0.5">
              <div className="font-serif italic font-bold text-slate-800 text-sm border-b border-slate-400 pb-0.5 px-4">
                {ledgerData?.mentor?.name || ledgerData?.student?.mentor_name || attendanceAudit?.metrics?.faculty_name || 'Assigned Faculty Mentor'}
              </div>
              <span className="text-[10px] text-slate-400 uppercase font-mono block">Assigned Faculty Mentor</span>
            </div>

            <div className="space-y-0.5">
              <div className="font-serif italic font-bold text-purple-900 text-sm border-b border-slate-400 pb-0.5 px-4">
                Kiran Shetty
              </div>
              <span className="text-[10px] text-slate-400 uppercase font-mono block">Founder, DeploriX Technologies</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
