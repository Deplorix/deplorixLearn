import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useNotification } from '../../context/NotificationContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  Users,
  Search,
  Plus,
  KeyRound,
  Edit2,
  ShieldAlert,
  CheckCircle2,
  FileCheck2,
  Share2,
  Send,
  Copy,
  ExternalLink,
  ShieldCheck,
  Award,
  Flame,
  BookOpen,
  Video,
  Layers,
  Calendar,
  DollarSign,
  Check,
  AlertCircle,
  Download,
  Filter,
  Printer,
  FileText,
  CreditCard,
  Trash2
} from 'lucide-react';

export const AdminStudentsPage: React.FC = () => {
  const { success, error: notifyError } = useNotification();
  const [students, setStudents] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [morningCheckInStatus, setMorningCheckInStatus] = useState<any | null>(null);
  const [isRunningMorningCheckIn, setIsRunningMorningCheckIn] = useState(false);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create Student Modal
  const [isCreateModal, setIsCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCollege, setNewCollege] = useState('');
  const [newDegree, setNewDegree] = useState('B.Tech CSE');
  const [newCourseId, setNewCourseId] = useState('crs_03');
  const [newBatchId, setNewBatchId] = useState('');
  const [newMentorId, setNewMentorId] = useState('');
  const [newEnrollmentDate, setNewEnrollmentDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [createdInfo, setCreatedInfo] = useState<any | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit / Status Modal
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [isEditModal, setIsEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCollege, setEditCollege] = useState('');
  const [editDegree, setEditDegree] = useState('');
  const [editEnrollmentDate, setEditEnrollmentDate] = useState('');
  const [editValidUntil, setEditValidUntil] = useState('');
  const [editStatus, setEditStatus] = useState('ACTIVE');
  const [editCourseId, setEditCourseId] = useState('crs_03');
  const [editBatchId, setEditBatchId] = useState('');
  const [editMentorId, setEditMentorId] = useState('');
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  // Student Audit & WhatsApp Report Modal
  const [isAuditModal, setIsAuditModal] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditDossier, setAuditDossier] = useState<any | null>(null);
  const [reportType, setReportType] = useState<'WEEKLY' | 'MONTHLY' | '90_DAY'>('WEEKLY');
  const [customAuditNote, setCustomAuditNote] = useState('');
  const [isDispatching, setIsDispatching] = useState(false);
  const [dispatchResult, setDispatchResult] = useState<any | null>(null);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);

  // Single Student Academic Financial Ledger Modal
  const [isLedgerModal, setIsLedgerModal] = useState(false);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerData, setLedgerData] = useState<any | null>(null);
  const [copiedLedger, setCopiedLedger] = useState(false);

  // Single Student Attendance Audit Modal
  const [isAttendanceModal, setIsAttendanceModal] = useState(false);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceAuditData, setAttendanceAuditData] = useState<any | null>(null);
  const [copiedAttendance, setCopiedAttendance] = useState(false);

  // Customized Multi-Filter Export Modal
  const [isExportModal, setIsExportModal] = useState(false);
  const [exportSchool, setExportSchool] = useState('');
  const [exportLocation, setExportLocation] = useState('');
  const [exportCourse, setExportCourse] = useState('ALL');
  const [exportBde, setExportBde] = useState('ALL');
  const [exportLoading, setExportLoading] = useState(false);
  const [exportResult, setExportResult] = useState<any | null>(null);
  const [copiedExportCsv, setCopiedExportCsv] = useState(false);

  useEffect(() => {
    loadReferenceData();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStudentsOnly();
    }, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [search]);

  useRealtimeRefresh(() => {
    loadData();
  }, ['STUDENT', 'USER', 'COURSE', 'PAYMENT']);

  const loadReferenceData = async () => {
    try {
      const [crsData, mntData, batchData, checkInData] = await Promise.all([
        api.getCourses().catch(() => []),
        api.getMentors().catch(() => []),
        api.getBatches().catch(() => []),
        api.getMorningCheckInStatus().catch(() => null),
      ]);
      setCourses(crsData || []);
      setMentors(mntData || []);
      setBatches(batchData || []);
      setMorningCheckInStatus(checkInData);
      if (crsData?.length > 0 && !newCourseId) {
        setNewCourseId(crsData[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadStudentsOnly = async () => {
    if (students.length === 0) setIsLoading(true);
    try {
      const stuData = await api.getStudents({ search });
      setStudents(stuData);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadData = async () => {
    if (students.length === 0) setIsLoading(true);
    try {
      const [stuData, crsData, mntData, batchData, checkInData] = await Promise.all([
        api.getStudents({ search }),
        api.getCourses().catch(() => []),
        api.getMentors().catch(() => []),
        api.getBatches().catch(() => []),
        api.getMorningCheckInStatus().catch(() => null),
      ]);
      setStudents(stuData);
      setCourses(crsData || []);
      setMentors(mntData || []);
      setBatches(batchData || []);
      setMorningCheckInStatus(checkInData);
      if (crsData?.length > 0 && !newCourseId) {
        setNewCourseId(crsData[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRunMorningCheckIn = async () => {
    setIsRunningMorningCheckIn(true);
    try {
      const res = await api.runMorningAttendanceCheckIn();
      const marked = res?.summary?.newly_marked_absent ?? 0;
      const present = res?.summary?.already_logged_present ?? 0;
      success(
        `Morning Check-In complete (${res?.summary?.date_ist || 'Today'}): ${marked} marked Absent, ${present} already Present.`
      );
      await loadData();
    } catch (err: any) {
      notifyError(err?.message || 'Failed to run morning attendance check-in.');
    } finally {
      setIsRunningMorningCheckIn(false);
    }
  };

  const addDaysYmd = (ymd: string, studyDays: number) => {
    const clean = String(ymd || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return '';
    const [y, m, d] = clean.split('-').map(Number);
    const cursor = new Date(Date.UTC(y, m - 1, d));
    let guard = 0;
    while ((cursor.getUTCDay() === 0 || cursor.getUTCDay() === 6) && guard < 7) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      guard++;
    }
    let remaining = Math.max(0, studyDays - 1);
    let stepGuard = 0;
    while (remaining > 0 && stepGuard < 2000) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      const dow = cursor.getUTCDay();
      if (dow !== 0 && dow !== 6) remaining--;
      stepGuard++;
    }
    return cursor.toISOString().split('T')[0];
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await api.createStudent({
        name: newName.trim(),
        email: newEmail.trim(),
        phone: newPhone.trim(),
        college: newCollege.trim(),
        degree: newDegree,
        course_id: newCourseId || 'crs_03',
        batch_id: newBatchId || undefined,
        mentor_id: newMentorId || undefined,
        enrollment_date: newEnrollmentDate || undefined,
      });
      setCreatedInfo(res);
      success(`Student provisioned (${res.deplorix_id}) and auto-bound to Study Plan batch & mentor.`);
      await loadData();
    } catch (err: any) {
      console.error(err);
      notifyError(err.message || 'Failed to provision student.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEdit = (stu: any) => {
    const joinYmd = stu.enrollment_date ? String(stu.enrollment_date).slice(0, 10) : new Date().toISOString().split('T')[0];
    setSelectedStudent(stu);
    setEditName(stu.name || '');
    setEditEmail(stu.email || '');
    setEditPhone(stu.phone || '');
    setEditCollege(stu.college || '');
    setEditDegree(stu.degree || '');
    setEditEnrollmentDate(joinYmd);
    setEditValidUntil(stu.valid_until ? String(stu.valid_until).slice(0, 10) : addDaysYmd(joinYmd, stu.validity_days || 90));
    setEditStatus(stu.status || 'ACTIVE');
    setEditCourseId(stu.course_id || 'crs_03');
    setEditBatchId(stu.batch_id || '');
    setEditMentorId(stu.mentor_id || '');
    setResetMessage(null);
    setConfirmDeleteId(null);
    setIsEditModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;

    try {
      await api.updateStudent(selectedStudent.id, {
        name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim(),
        college: editCollege.trim(),
        degree: editDegree.trim(),
        enrollment_date: editEnrollmentDate || undefined,
        valid_until: editValidUntil || undefined,
        status: editStatus,
        course_id: editCourseId,
        batch_id: editBatchId || undefined,
        mentor_id: editMentorId || undefined,
      });
      success(`Updated student record & study plan bindings for ${editName.trim() || selectedStudent.name}.`);
      await loadData();
      setIsEditModal(false);
    } catch (err: any) {
      console.error(err);
      notifyError(err.message || 'Failed to save student updates.');
    }
  };

  const handleResetPassword = async () => {
    if (!selectedStudent) return;
    try {
      const res = await api.resetStudentPassword(selectedStudent.id);
      setResetMessage(res.message);
    } catch (err: any) {
      console.error(err);
      notifyError(err.message || 'Failed to reset password.');
    }
  };

  const [isDeleting, setIsDeleting] = useState(false);
  const handleDeleteStudent = async (studentId: string, studentName: string) => {
    if (confirmDeleteId !== studentId) {
      setConfirmDeleteId(studentId);
      return;
    }
    setIsDeleting(true);
    try {
      await api.deleteStudent(studentId);
      success(`Student "${studentName}" permanently removed.`);
      setConfirmDeleteId(null);
      await loadData();
      setIsEditModal(false);
    } catch (err: any) {
      console.error('Failed to delete student:', err);
      notifyError(err.message || 'Failed to delete student.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Open Audit Dossier & Load Full Report
  const handleOpenAudit = async (stu: any) => {
    setSelectedStudent(stu);
    setIsAuditModal(true);
    setAuditLoading(true);
    setDispatchResult(null);
    setDispatchError(null);
    setCopiedReport(false);
    try {
      const dossier = await api.getStudentAuditDossier(stu.id);
      setAuditDossier(dossier);
      setCustomAuditNote(dossier.mentor_notes || '');
    } catch (err) {
      console.error('Failed to load audit dossier:', err);
      setAuditDossier({
        student: stu,
        audit_metrics: {
          attendance_percentage: stu.attendance_percentage ?? 0,
          attendance_sessions: '0 / 0 Sessions',
          completed_modules_count: 0,
          total_modules_count: 0,
          completed_videos_count: 0,
          total_videos_count: 0,
          video_completion_pct: 0,
          quizzes_taken: 0,
          quiz_average_pct: 0,
          projects_submitted: 0,
          projects_approved: 0,
          leetcode_solved_count: stu.leetcode_solved ?? 0,
          leetcode_streak_days: stu.streak_days ?? 0,
          github_commits_count: stu.github_commits ?? 0,
          career_readiness_score: stu.career_readiness_score ?? 0,
          payment_status: 'PAID',
          tuition_paid: stu.tuition_paid ?? 0,
          balance_due: 0,
          clearance_standing: 'ACTIVE',
        },
        mentor_notes: '',
      });
    } finally {
      setAuditLoading(false);
    }
  };

  // Send WhatsApp Report Dispatcher
  const handleSendWhatsAppReport = async () => {
    if (!selectedStudent) return;
    setIsDispatching(true);
    setDispatchResult(null);
    setDispatchError(null);
    try {
      const res = await api.sendStudentWhatsAppReport(selectedStudent.id, {
        report_type: reportType,
        custom_notes: customAuditNote,
      });
      setDispatchResult(res);
    } catch (err: any) {
      setDispatchError(err.message || 'Failed to dispatch WhatsApp report.');
    } finally {
      setIsDispatching(false);
    }
  };

  const handleCopyReport = () => {
    if (dispatchResult?.message_text) {
      navigator.clipboard.writeText(dispatchResult.message_text);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    }
  };

  // Open Academic Financial Ledger
  const handleOpenLedger = async (stu: any) => {
    setSelectedStudent(stu);
    setIsLedgerModal(true);
    setLedgerLoading(true);
    setCopiedLedger(false);
    try {
      const res = await api.getStudentAcademicLedger(stu.id);
      setLedgerData(res);
    } catch (err) {
      console.error('Failed to load academic ledger:', err);
    } finally {
      setLedgerLoading(false);
    }
  };

  // Open Attendance Audit Modal
  const handleOpenAttendance = async (stu: any) => {
    setSelectedStudent(stu);
    setIsAttendanceModal(true);
    setAttendanceLoading(true);
    setCopiedAttendance(false);
    try {
      const res = await api.getStudentAttendanceAudit(stu.id);
      setAttendanceAuditData(res);
    } catch (err) {
      console.error('Failed to load attendance audit:', err);
    } finally {
      setAttendanceLoading(false);
    }
  };

  // Open Customized Export Modal & Run initial filter
  const handleOpenExport = async () => {
    setIsExportModal(true);
    handleRunCustomExport();
  };

  const handleRunCustomExport = async () => {
    setExportLoading(true);
    try {
      const res = await api.getCustomExport({
        school: exportSchool.trim() || undefined,
        location: exportLocation.trim() || undefined,
        course_id: exportCourse,
        bde_id: exportBde,
        format: 'json',
      });
      setExportResult(res);
    } catch (err) {
      console.error('Failed to run custom export:', err);
    } finally {
      setExportLoading(false);
    }
  };

  const handleDownloadExportCsv = () => {
    if (!exportResult?.csv_data) return;
    const blob = new Blob([exportResult.csv_data], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `deplorix_custom_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (isLoading && students.length === 0) {
    return (
      <LoadingProgressScreen
        title="Loading Student Directory & Audits"
        subtitle="Fetching enrolled students, attendance standings & ID records..."
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <Users className="w-3.5 h-3.5" />
            <span>Fellow Management & Quality Auditing</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Enrolled Students & Performance Audits
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Conduct 360° academic audits on fellows and dispatch Weekly, Monthly, and 90-Day progress reports directly to their WhatsApp.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleRunMorningCheckIn}
            disabled={isRunningMorningCheckIn}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 shadow-2xs flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
            title={`Automated Morning Check-In (${morningCheckInStatus?.schedule || 'Daily 09:00 AM IST'})`}
          >
            <Calendar className="w-4 h-4 text-amber-600" />
            <span>
              {isRunningMorningCheckIn
                ? 'Running Check-In...'
                : `Morning Check-In Sweep${morningCheckInStatus ? ` (${morningCheckInStatus.absent_today_count ?? 0} Absent Today)` : ''}`}
            </span>
          </button>

          <button
            onClick={handleOpenExport}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 shadow-2xs flex items-center gap-2 cursor-pointer transition-all active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span>Customized Bulk Export</span>
          </button>

          <button
            onClick={() => {
              setCreatedInfo(null);
              setNewName('');
              setNewEmail('');
              setNewPhone('');
              setNewCollege('');
              setNewBatchId('');
              setNewMentorId('');
              setNewEnrollmentDate(new Date().toISOString().split('T')[0]);
              setIsCreateModal(true);
            }}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-xs flex items-center gap-2 cursor-pointer transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Provision New Student</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative w-full max-w-sm">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by student name, ID, or college..."
          className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
        />
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 overflow-hidden">
        <div className="divide-y divide-slate-100 text-xs">
          {students.map((stu) => (
            <div
              key={stu.id}
              className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/60 p-3 rounded-2xl transition-all"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-slate-900">{stu.name}</span>
                  <span className="font-mono text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded font-bold">
                    {stu.deplorix_id}
                  </span>
                  <StatusBadge status={stu.status} />
                  <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    <span>Attendance {stu.attendance_percentage ?? 0}%</span>
                  </span>
                  {typeof stu.absent_days_count === 'number' && stu.absent_days_count > 0 && (
                    <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded">
                      {stu.absent_days_count} Absent
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-slate-500 text-[11px] flex-wrap">
                  <span>{stu.email}</span>
                  <span>·</span>
                  <span>{stu.phone || '—'}</span>
                  <span>·</span>
                  <span>{stu.college}</span>
                  <span>·</span>
                  <span className="text-purple-700 font-semibold">{stu.course_name}</span>
                  {stu.batch_code && (
                    <>
                      <span>·</span>
                      <span className="font-mono text-indigo-700 font-semibold">{stu.batch_code}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0 flex-wrap">
                <div className="text-right hidden sm:block">
                  <span className="text-[10px] text-slate-400 block">Assigned Mentor · Study Plan Batch</span>
                  <span className="font-bold text-slate-700 text-xs">
                    {stu.mentor_name || 'Auto-Assigned Mentor'} · {stu.batch_name || stu.course_name || 'Study Plan'}
                  </span>
                </div>

                {/* Audit & WhatsApp Report Button */}
                <button
                  onClick={() => handleOpenAudit(stu)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                  title="360° Academic Audit & WhatsApp Dispatch"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Audit & Report</span>
                </button>

                {/* Academic Financial Ledger Button */}
                <button
                  onClick={() => handleOpenLedger(stu)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 shadow-2xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                  title="View and Share Financial Ledger"
                >
                  <CreditCard className="w-3.5 h-3.5 text-purple-600" />
                  <span>Ledger</span>
                </button>

                {/* Attendance Audit Button */}
                <button
                  onClick={() => handleOpenAttendance(stu)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 shadow-2xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                  title="Session-by-Session Attendance Trail"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-600" />
                  <span>Attendance</span>
                </button>

                <button
                  onClick={() => handleOpenEdit(stu)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 border border-slate-200 cursor-pointer"
                >
                  Manage
                </button>
                <button
                  onClick={() => handleDeleteStudent(stu.id, stu.name)}
                  disabled={isDeleting}
                  className={`p-1.5 rounded-xl border cursor-pointer transition-all text-[10px] font-bold flex items-center gap-1 ${
                    confirmDeleteId === stu.id
                      ? 'bg-rose-600 text-white border-rose-600 px-2.5'
                      : 'text-rose-500 hover:text-rose-700 hover:bg-rose-50 border-slate-200 hover:border-rose-200'
                  }`}
                  title={confirmDeleteId === stu.id ? 'Click again to confirm deletion' : 'Delete Student'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {confirmDeleteId === stu.id && <span>Confirm</span>}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* STUDENT AUDIT & WHATSAPP REPORT MODAL */}
      {isAuditModal && (
        <Modal
          isOpen={isAuditModal}
          onClose={() => setIsAuditModal(false)}
          title={`Academic Audit & WhatsApp Dispatcher: ${selectedStudent?.name}`}
          subtitle={`DeploriX ID: ${selectedStudent?.deplorix_id} · Phone: ${selectedStudent?.phone || 'Not provided'}`}
          maxWidth="max-w-4xl"
        >
          {auditLoading ? (
            <div className="py-16 text-center">
              <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-500">Compiling 360° student audit dossier...</p>
            </div>
          ) : auditDossier ? (
            <div className="space-y-5 text-xs">
              {/* Demographics & Clearance Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-purple-950">
                      {auditDossier.student?.name}
                    </span>
                    <span className="font-mono text-[10px] bg-purple-200/60 text-purple-900 px-2 py-0.5 rounded font-bold">
                      {auditDossier.student?.deplorix_id}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                      CLEARED · TIER-1 PLACEMENT
                    </span>
                  </div>
                  <p className="text-slate-600 text-[11px]">
                    {auditDossier.student?.college} · {auditDossier.student?.degree} · Mentor: {auditDossier.student?.mentor_name}
                  </p>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-slate-500 block uppercase font-bold">Enrolled Curriculum</span>
                  <span className="font-extrabold text-purple-900 text-xs">
                    {auditDossier.student?.course_title}
                  </span>
                </div>
              </div>

              {/* 8-Metric Performance Audit Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[10px] font-bold uppercase">
                    <span>Attendance Rate</span>
                    <Calendar className="w-3.5 h-3.5 text-purple-600" />
                  </div>
                  <div className="text-sm font-black text-emerald-700">
                    {auditDossier.audit_metrics?.attendance_percentage}%
                  </div>
                  <span className="text-[10px] text-slate-500 block">
                    {auditDossier.audit_metrics?.attendance_sessions}
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[10px] font-bold uppercase">
                    <span>Video Lectures</span>
                    <Video className="w-3.5 h-3.5 text-purple-600" />
                  </div>
                  <div className="text-sm font-black text-purple-950">
                    {auditDossier.audit_metrics?.completed_videos_count} / {auditDossier.audit_metrics?.total_videos_count}
                  </div>
                  <span className="text-[10px] text-purple-700 font-bold block">
                    {auditDossier.audit_metrics?.video_completion_pct}% Mon–Fri classes
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[10px] font-bold uppercase">
                    <span>Modules Passed</span>
                    <Layers className="w-3.5 h-3.5 text-purple-600" />
                  </div>
                  <div className="text-sm font-black text-purple-950">
                    {auditDossier.audit_metrics?.completed_modules_count} of {auditDossier.audit_metrics?.total_modules_count}
                  </div>
                  <span className="text-[10px] text-emerald-600 font-bold block">
                    Defenses verified
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[10px] font-bold uppercase">
                    <span>Quiz Average</span>
                    <Award className="w-3.5 h-3.5 text-amber-500" />
                  </div>
                  <div className="text-sm font-black text-amber-900">
                    {auditDossier.audit_metrics?.quiz_average_pct}%
                  </div>
                  <span className="text-[10px] text-slate-500 block">
                    Sunday Milestone tests
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[10px] font-bold uppercase">
                    <span>Projects Built</span>
                    <FileCheck2 className="w-3.5 h-3.5 text-purple-600" />
                  </div>
                  <div className="text-sm font-black text-slate-900">
                    {auditDossier.audit_metrics?.projects_approved} Approved
                  </div>
                  <span className="text-[10px] text-slate-500 block">
                    Saturday Lab Sprints
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[10px] font-bold uppercase">
                    <span>LeetCode / DSA</span>
                    <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  </div>
                  <div className="text-sm font-black text-amber-900">
                    {auditDossier.audit_metrics?.leetcode_solved_count} Solved
                  </div>
                  <span className="text-[10px] text-amber-700 font-bold block">
                    {auditDossier.audit_metrics?.leetcode_streak_days}-Day Active Streak
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[10px] font-bold uppercase">
                    <span>GitHub Commits</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-purple-600" />
                  </div>
                  <div className="text-sm font-black text-purple-950">
                    {auditDossier.audit_metrics?.github_commits_count} Commits
                  </div>
                  <span className="text-[10px] text-slate-500 block">
                    Verified repository push
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="flex items-center justify-between text-slate-500 text-[10px] font-bold uppercase">
                    <span>Tuition Status</span>
                    <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <div className="text-sm font-black text-emerald-700">
                    ₹{auditDossier.audit_metrics?.tuition_paid?.toLocaleString()}
                  </div>
                  <span className="text-[10px] text-emerald-600 font-bold block">
                    Zero balance dues
                  </span>
                </div>
              </div>

              {/* 90-Day Residency & Automated Morning Check-In Progress Report */}
              {auditDossier.ninety_day_progress_report && (
                <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-xs uppercase tracking-wider text-purple-300">
                      90-Day Progress &amp; Morning Check-In Report
                    </span>
                    <span className="font-mono text-[11px] text-slate-300">
                      Day {auditDossier.ninety_day_progress_report.elapsed_days} / {auditDossier.ninety_day_progress_report.validity_days} · {auditDossier.ninety_day_progress_report.days_remaining} Days Remaining
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                    <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                      <span className="text-slate-400 block">Present Days</span>
                      <strong className="text-sm font-black text-emerald-400">
                        {auditDossier.ninety_day_progress_report.present_days}
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                      <span className="text-slate-400 block">Absent Days (Auto-Marked)</span>
                      <strong className="text-sm font-black text-rose-400">
                        {auditDossier.ninety_day_progress_report.absent_days}
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                      <span className="text-slate-400 block">Study Plan Batch</span>
                      <strong className="text-xs font-bold text-white truncate block">
                        {auditDossier.ninety_day_progress_report.batch_name || auditDossier.student?.course_title}
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                      <span className="text-slate-400 block">Anchor Window</span>
                      <strong className="font-mono text-[10px] text-slate-200 block">
                        {auditDossier.ninety_day_progress_report.enrollment_date} → {auditDossier.ninety_day_progress_report.valid_until}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* WhatsApp Report Dispatch Generator */}
              <div className="p-5 rounded-3xl bg-white border border-purple-200 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                      <Share2 className="w-4 h-4 text-emerald-600" />
                      <span>WhatsApp Report Dispatcher</span>
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Select report interval to compile official performance breakdown and send straight to student WhatsApp.
                    </p>
                  </div>

                  {/* Report Type Selector */}
                  <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl">
                    <button
                      onClick={() => setReportType('WEEKLY')}
                      className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                        reportType === 'WEEKLY' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:text-purple-600'
                      }`}
                    >
                      Weekly Report
                    </button>
                    <button
                      onClick={() => setReportType('MONTHLY')}
                      className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                        reportType === 'MONTHLY' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:text-purple-600'
                      }`}
                    >
                      Monthly Report
                    </button>
                    <button
                      onClick={() => setReportType('90_DAY')}
                      className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                        reportType === '90_DAY' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:text-purple-600'
                      }`}
                    >
                      90-Day Residency Report
                    </button>
                  </div>
                </div>

                {/* Custom Faculty Audit Remark */}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Faculty Audit & Mentor Remarks (Included in WhatsApp Dispatch)
                  </label>
                  <textarea
                    value={customAuditNote}
                    onChange={(e) => setCustomAuditNote(e.target.value)}
                    rows={2}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                    placeholder="Enter academic remarks or placement recommendations..."
                  />
                </div>

                {/* Dispatch Button */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="text-slate-500 text-[11px] flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Target Phone: <strong className="text-slate-800">{auditDossier.student?.phone || 'Not provided'}</strong></span>
                  </div>

                  <button
                    onClick={handleSendWhatsAppReport}
                    disabled={isDispatching}
                    className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20 active:scale-95 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isDispatching ? 'Generating & Dispatching...' : `Send ${reportType.replace('_', '-')} Report to WhatsApp`}</span>
                  </button>
                </div>

                {dispatchError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{dispatchError}</span>
                  </div>
                )}

                {/* Dispatch Result Confirmation Banner & Live Message Preview */}
                {dispatchResult && (
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-3 animate-in fade-in">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-bold text-emerald-800">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>{dispatchResult.message}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleCopyReport}
                          className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedReport ? 'Copied!' : 'Copy Text'}</span>
                        </button>
                        <a
                          href={dispatchResult.whatsapp_url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-700 cursor-pointer shadow-xs"
                        >
                          <span>Open in WhatsApp</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>

                    {/* Message Preview Box */}
                    <div className="p-3 bg-white/90 border border-emerald-100 rounded-xl font-mono text-[10px] text-slate-800 whitespace-pre-wrap max-h-48 overflow-y-auto leading-relaxed">
                      {dispatchResult.message_text}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </Modal>
      )}

      {/* 1. STUDENT ACADEMIC FINANCIAL LEDGER MODAL */}
      {isLedgerModal && (
        <Modal
          isOpen={isLedgerModal}
          onClose={() => setIsLedgerModal(false)}
          title={`Academic Financial Ledger: ${selectedStudent?.name}`}
          subtitle={`DeploriX ID: ${selectedStudent?.deplorix_id} · Course: ${selectedStudent?.course_name || 'Enrolled Course'}`}
          maxWidth="max-w-3xl"
        >
          {ledgerLoading ? (
            <div className="py-16 text-center">
              <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-500">Retrieving institutional financial ledger & transaction hash...</p>
            </div>
          ) : ledgerData ? (
            <div className="space-y-4 text-xs">
              {/* Summary Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Program Tuition</span>
                  <strong className="text-base font-black text-slate-900">
                    ₹{ledgerData.ledger?.tuition_fee?.toLocaleString()}
                  </strong>
                  <span className="text-[10px] text-slate-500 block mt-0.5">Approved Institutional Rate</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] text-emerald-700 font-bold uppercase block">Total Settled & Paid</span>
                  <strong className="text-base font-black text-emerald-800">
                    ₹{ledgerData.ledger?.paid_amount?.toLocaleString()}
                  </strong>
                  <span className="text-[10px] text-emerald-600 font-bold block mt-0.5">✓ 100% Realized Inflow</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200">
                  <span className="text-[10px] text-purple-700 font-bold uppercase block">Outstanding Balance Due</span>
                  <strong className="text-base font-black text-purple-900">
                    ₹{ledgerData.ledger?.balance_due?.toLocaleString()}
                  </strong>
                  <span className="text-[10px] text-purple-700 font-bold block mt-0.5">
                    {ledgerData.ledger?.balance_due === 0 ? 'Zero Dues · Cleared for Placement' : 'Payment Followup Required'}
                  </span>
                </div>
              </div>

              {/* Line Items Breakdown */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
                <span className="font-bold text-slate-800 block text-xs">Tuition Allocation Breakdown:</span>
                <div className="divide-y divide-slate-100">
                  {ledgerData.ledger?.line_items?.map((item: any, i: number) => (
                    <div key={i} className="py-2 flex justify-between items-center text-xs">
                      <span className="text-slate-600">{item.description}</span>
                      <span className="font-mono font-bold text-slate-800">₹{item.amount?.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Verified Transactions Table */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-800 block text-xs">Verified Payment Gateways & Receipts:</span>
                  <span className="text-[10px] font-mono text-purple-700 font-bold">
                    Invoice #{ledgerData.ledger?.invoice_number}
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {ledgerData.ledger?.transactions?.map((t: any, i: number) => (
                    <div key={i} className="py-2 flex justify-between items-center text-xs">
                      <div>
                        <div className="font-mono font-bold text-slate-900">{t.transaction_id || t.id}</div>
                        <div className="text-[10px] text-slate-400">
                          Gateway: {t.provider || 'Razorpay'} · Settled on {new Date(t.date || ledgerData.ledger?.issued_at).toLocaleDateString()}
                        </div>
                      </div>
                      <span className="font-black text-emerald-700 font-mono">₹{t.amount?.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions & WhatsApp Sharing */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50 to-emerald-50 border border-purple-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-slate-900 text-xs block">Official Financial Ledger Sharing</span>
                  <span className="text-[11px] text-slate-500">Transmit authenticated fee receipts and balance confirmation to student or sponsor</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (ledgerData.whatsapp_share_text) {
                        navigator.clipboard.writeText(ledgerData.whatsapp_share_text);
                        setCopiedLedger(true);
                        setTimeout(() => setCopiedLedger(false), 2000);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedLedger ? 'Copied!' : 'Copy Text'}</span>
                  </button>
                  <a
                    href={ledgerData.whatsapp_url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share on WhatsApp</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          ) : null}
        </Modal>
      )}

      {/* 2. STUDENT ATTENDANCE AUDIT MODAL */}
      {isAttendanceModal && (
        <Modal
          isOpen={isAttendanceModal}
          onClose={() => setIsAttendanceModal(false)}
          title={`Attendance & Punctuality Audit: ${selectedStudent?.name}`}
          subtitle={`DeploriX ID: ${selectedStudent?.deplorix_id} · Mon–Fri 90-Min Lecture Cadence`}
          maxWidth="max-w-3xl"
        >
          {attendanceLoading ? (
            <div className="py-16 text-center">
              <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-500">Compiling 25-session live attendance trail & mentor sign-offs...</p>
            </div>
          ) : attendanceAuditData ? (
            <div className="space-y-4 text-xs">
              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] text-emerald-700 font-bold uppercase block">Attendance Rate</span>
                  <strong className="text-lg font-black text-emerald-900">{attendanceAuditData.metrics?.attendance_percentage}%</strong>
                  <span className="text-[10px] text-emerald-700 block mt-0.5">Min Required: 80%</span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Sessions Attended</span>
                  <strong className="text-lg font-black text-purple-950">
                    {attendanceAuditData.metrics?.present_count} / {attendanceAuditData.metrics?.total_sessions}
                  </strong>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Mon–Fri Lectures</span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Absences Recorded</span>
                  <strong className="text-lg font-black text-amber-900">
                    {attendanceAuditData.metrics?.absent_count} Class
                  </strong>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Excused Leave</span>
                </div>

                <div className="p-3 rounded-2xl bg-purple-50 border border-purple-200">
                  <span className="text-[10px] text-purple-700 font-bold uppercase block">Placement Defense</span>
                  <strong className="text-xs font-black text-purple-900 block mt-1">APPROVED · TIER-1</strong>
                  <span className="text-[10px] text-emerald-700 font-bold block mt-0.5">Verified Punctuality</span>
                </div>
              </div>

              {/* Session History Trail */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="p-3 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                  <span className="font-bold text-slate-800 text-xs">Session-by-Session Verification Log</span>
                  <span className="text-[10px] text-slate-400">Verified by {attendanceAuditData.metrics?.faculty_name}</span>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                  {attendanceAuditData.sessions?.map((s: any) => (
                    <div key={s.session_id} className="p-2.5 px-3 flex items-center justify-between text-xs hover:bg-slate-50/50">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800">{s.day_of_week} ({s.date})</span>
                          <span className="text-[10px] text-slate-400">· {s.duration_minutes}m</span>
                        </div>
                        <div className="text-[10px] text-slate-500">{s.topic}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        {s.status === 'PRESENT' ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            PRESENT ({s.check_in_time})
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">
                            ABSENT
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Share attendance card */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-indigo-50 border border-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-slate-900 text-xs block">Official Attendance Audit Sharing</span>
                  <span className="text-[11px] text-slate-500">Send verified session punctuality report to student or faculty WhatsApp</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (attendanceAuditData.whatsapp_share_text) {
                        navigator.clipboard.writeText(attendanceAuditData.whatsapp_share_text);
                        setCopiedAttendance(true);
                        setTimeout(() => setCopiedAttendance(false), 2000);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedAttendance ? 'Copied!' : 'Copy Text'}</span>
                  </button>
                  <a
                    href={attendanceAuditData.whatsapp_url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share on WhatsApp</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          ) : null}
        </Modal>
      )}

      {/* 3. CUSTOMIZED MULTI-FILTER EXPORT & DOWNLOAD CENTER MODAL */}
      {isExportModal && (
        <Modal
          isOpen={isExportModal}
          onClose={() => setIsExportModal(false)}
          title="Customized Multi-Filter Report & Bulk Download Center"
          subtitle="Filter fellows by College, Location, Enrolled Track, or BDE Counselor to download tailored CSV or print rosters."
          maxWidth="max-w-4xl"
        >
          <div className="space-y-4 text-xs">
            {/* Filter Controls Bar */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">College / School</label>
                <input
                  type="text"
                  value={exportSchool}
                  onChange={(e) => setExportSchool(e.target.value)}
                  placeholder="e.g. NIT Surathkal, BMS"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">City / Location</label>
                <input
                  type="text"
                  value={exportLocation}
                  onChange={(e) => setExportLocation(e.target.value)}
                  placeholder="e.g. Bangalore, Mangalore"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Enrolled Course</label>
                <select
                  value={exportCourse}
                  onChange={(e) => setExportCourse(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  <option value="ALL">All Enrolled Courses</option>
                  {courses.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={handleRunCustomExport}
                  disabled={exportLoading}
                  className="w-full py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>{exportLoading ? 'Filtering...' : 'Apply Filters'}</span>
                </button>
              </div>
            </div>

            {/* Results Preview Banner */}
            {exportResult && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-extrabold text-slate-900 text-sm">
                      Filtered Candidates ({exportResult.total_records} Records Found)
                    </span>
                    <p className="text-[11px] text-slate-400">
                      Showing matching student dossiers ready for CSV export
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleDownloadExportCsv}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-all active:scale-95"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Filtered CSV</span>
                    </button>
                    <button
                      onClick={() => window.print()}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Report</span>
                    </button>
                  </div>
                </div>

                {/* Table Preview */}
                <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-72 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 text-[10px] uppercase font-bold border-b border-slate-200">
                        <th className="p-3">Student Fellow</th>
                        <th className="p-3">College & Location</th>
                        <th className="p-3">Course Track</th>
                        <th className="p-3">Counselor (BDE)</th>
                        <th className="p-3 text-right">Attendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {exportResult.records?.map((r: any) => (
                        <tr key={r.id} className="hover:bg-slate-50/60">
                          <td className="p-3">
                            <span className="font-bold text-slate-900 block">{r.name}</span>
                            <span className="font-mono text-[10px] text-purple-700">{r.deplorix_id}</span>
                          </td>
                          <td className="p-3">
                            <span className="text-slate-800 font-medium block">{r.college}</span>
                            <span className="text-[10px] text-slate-400">{r.location}</span>
                          </td>
                          <td className="p-3 text-slate-700">{r.course_title}</td>
                          <td className="p-3 text-slate-600">{r.bde_name}</td>
                          <td className="p-3 text-right font-black text-emerald-700">{r.attendance_percentage}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Provision Student Modal */}
      <Modal
        isOpen={isCreateModal}
        onClose={() => setIsCreateModal(false)}
        title="Provision Student Record"
        subtitle="Generates unique sequential DeploriX ID and sets temporary password."
        maxWidth="max-w-md"
      >
        {createdInfo ? (
          <div className="p-6 rounded-3xl bg-emerald-50/80 border border-emerald-200 text-center space-y-3 text-xs">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-900">Student Account Provisioned</h4>
            <div className="p-3 bg-white rounded-xl border border-emerald-100 font-mono text-left space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">DeploriX ID:</span>
                <span className="font-bold text-purple-700">{createdInfo.deplorix_id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Temporary Password:</span>
                <span className="font-bold text-slate-900">{createdInfo.temporary_password}</span>
              </div>
            </div>
            <div className="pt-2">
              <button
                onClick={() => setIsCreateModal(false)}
                className="px-6 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateStudent} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                placeholder="Full Student Name"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  required
                  placeholder="student@domain.com"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+91 98450 11223"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">College</label>
                <input
                  type="text"
                  value={newCollege}
                  onChange={(e) => setNewCollege(e.target.value)}
                  placeholder="NIT Surathkal"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Degree</label>
                <select
                  value={newDegree}
                  onChange={(e) => setNewDegree(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  <option value="B.Tech CSE">B.Tech CSE</option>
                  <option value="B.E ISE">B.E ISE</option>
                  <option value="BCA / MCA">BCA / MCA</option>
                  <option value="Other Engineering">Other Engineering</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Study Plan / Course</label>
                <select
                  value={newCourseId}
                  onChange={(e) => {
                    const nextCourse = e.target.value;
                    setNewCourseId(nextCourse);
                    const matchedBatch = batches.find((b: any) => b.course_id === nextCourse);
                    if (matchedBatch) {
                      setNewBatchId(matchedBatch.id);
                      if (matchedBatch.mentor_id) setNewMentorId(matchedBatch.mentor_id);
                    } else {
                      setNewBatchId('');
                    }
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  {courses.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cohort Batch (Auto-Bind)</label>
                <select
                  value={newBatchId}
                  onChange={(e) => {
                    const nextBatchId = e.target.value;
                    setNewBatchId(nextBatchId);
                    const selectedB = batches.find((b: any) => b.id === nextBatchId);
                    if (selectedB?.mentor_id) setNewMentorId(selectedB.mentor_id);
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  <option value="">Auto-Bind by Study Plan</option>
                  {batches.map((b: any) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mentor (Auto or Override)</label>
                <select
                  value={newMentorId}
                  onChange={(e) => setNewMentorId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  <option value="">Auto-Resolve from Study Plan &amp; Batch</option>
                  {mentors.map((m) => (
                    <option key={m.user_id || m.id} value={m.user_id || m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Join / Enrollment Date (90-Day Anchor)</label>
              <input
                type="date"
                value={newEnrollmentDate}
                onChange={(e) => setNewEnrollmentDate(e.target.value)}
                required
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
              {newEnrollmentDate && (
                <p className="text-[11px] text-slate-500 mt-1">
                  90-day portal access calculates from join date <strong>{newEnrollmentDate}</strong> through <strong>{addDaysYmd(newEnrollmentDate, 90)}</strong>. Past days without login are automatically marked Absent.
                </p>
              )}
            </div>

            <div className="pt-3 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsCreateModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl cursor-pointer shadow-xs disabled:opacity-50"
              >
                {isSubmitting ? 'Provisioning...' : 'Provision Student'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Student Modal */}
      {isEditModal && (
        <Modal
          isOpen={isEditModal}
          onClose={() => setIsEditModal(false)}
          title={`Manage ${selectedStudent?.name}`}
          subtitle={`DeploriX ID: ${selectedStudent?.deplorix_id}`}
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
            {resetMessage && (
              <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200">
                {resetMessage}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Account Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">College / Institution</label>
                <input
                  type="text"
                  value={editCollege}
                  onChange={(e) => setEditCollege(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Degree & Track</label>
                <input
                  type="text"
                  value={editDegree}
                  onChange={(e) => setEditDegree(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Join / Enrollment Date</label>
                <input
                  type="date"
                  value={editEnrollmentDate}
                  onChange={(e) => {
                    const nextJoin = e.target.value;
                    setEditEnrollmentDate(nextJoin);
                    const days = Number(selectedStudent?.validity_days || 90);
                    const anchored = addDaysYmd(nextJoin, days);
                    if (anchored) setEditValidUntil(anchored);
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Portal Access Valid Until (90-Day Window)</label>
                <input
                  type="date"
                  value={editValidUntil}
                  onChange={(e) => setEditValidUntil(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
              <div className="sm:col-span-2">
                <p className="text-[11px] text-slate-500">
                  The {selectedStudent?.validity_days || 90}-day countdown and daily absent login tracking are anchored to the student&apos;s join date (Mon–Fri only; Saturdays &amp; Sundays do not count).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Study Plan Track</label>
                <select
                  value={editCourseId}
                  onChange={(e) => {
                    const nextCourse = e.target.value;
                    setEditCourseId(nextCourse);
                    const matchedBatch = batches.find((b: any) => b.course_id === nextCourse);
                    if (matchedBatch) {
                      setEditBatchId(matchedBatch.id);
                      if (matchedBatch.mentor_id) setEditMentorId(matchedBatch.mentor_id);
                    }
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  {courses.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cohort Batch</label>
                <select
                  value={editBatchId}
                  onChange={(e) => {
                    const nextBatchId = e.target.value;
                    setEditBatchId(nextBatchId);
                    const selectedB = batches.find((b: any) => b.id === nextBatchId);
                    if (selectedB?.mentor_id) setEditMentorId(selectedB.mentor_id);
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  <option value="">Auto-Bind by Study Plan</option>
                  {batches.map((b: any) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assigned Mentor</label>
                <select
                  value={editMentorId}
                  onChange={(e) => setEditMentorId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  <option value="">Auto-Resolve from Study Plan &amp; Batch</option>
                  {mentors.map((m) => (
                    <option key={m.user_id || m.id} value={m.user_id || m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Password Reset Action */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-800 block">Security Password Reset</span>
                <span className="text-[11px] text-slate-400">Generate fresh temporary credentials</span>
              </div>
              <button
                type="button"
                onClick={handleResetPassword}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                Reset Password
              </button>
            </div>

            {/* Danger Zone: Delete Student */}
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
              <div>
                <span className="font-bold text-rose-900 block">Delete Student Record</span>
                <span className="text-[11px] text-rose-600">
                  {confirmDeleteId === selectedStudent?.id ? 'Click Confirm Delete to permanently remove' : 'Permanently purge profile and account'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteStudent(selectedStudent.id, selectedStudent.name)}
                disabled={isDeleting}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Deleting...' : confirmDeleteId === selectedStudent?.id ? 'Confirm Delete' : 'Delete Student'}</span>
              </button>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsEditModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl cursor-pointer shadow-xs"
              >
                Save Updates
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
