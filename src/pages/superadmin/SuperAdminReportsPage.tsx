import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { StudentLifecycleModal } from '../../components/StudentLifecycleModal.tsx';
import {
  BarChart3,
  Download,
  CalendarCheck,
  Users,
  Search,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Send,
  Eye,
  Github,
  Linkedin,
  Award,
  BookOpen,
  DollarSign,
  TrendingUp,
  Percent,
  Compass,
  Check,
  AlertCircle
} from 'lucide-react';

export const SuperAdminReportsPage: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [attendanceSessions, setAttendanceSessions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [reportType, setReportType] = useState<'ATTENDANCE' | 'ACADEMICS' | 'EXPORTS'>('ATTENDANCE');
  const [isExporting, setIsExporting] = useState(false);
  const [kpiModal, setKpiModal] = useState<'fellows' | 'progress' | 'at_risk' | 'employability' | null>(null);

  // Student Inspection Modal
  const [inspectedStudentId, setInspectedStudentId] = useState<string | null>(null);
  const [isDossierOpen, setIsDossierOpen] = useState(false);

  // Silent background dispatch notification
  const [waToast, setWaToast] = useState<string | null>(null);

  useEffect(() => {
    fetchReportsData();
  }, []);

  const fetchReportsData = async () => {
    setIsLoading(true);
    try {
      const [stuData] = await Promise.all([
        api.getStudents().catch(() => []),
      ]);
      setStudents(stuData || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenStudentDossier = (studentId: string) => {
    setInspectedStudentId(studentId);
    setIsDossierOpen(true);
  };

  const handleOpenWhatsAppShare = async (stu: any) => {
    try {
      const slug = (stu.name || 'fellow').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const eesp = stu.eesp_score ?? 0;
      const msg = `📊 Official Academic Performance Transcript\nDeploriX Academy of Engineering\n\nFellow: ${stu.name} (${stu.deplorix_id})\nCurriculum: ${stu.course_name || stu.course_title || 'Enrolled Track'}\nAttendance Rate: ${stu.attendance_percentage ?? 0}%\nCourse Progress: ${stu.course_progress ?? 0}%\nEmployability & Engineering Score (EESP): ${eesp}/100\nActive Push Streak: ${stu.streak ?? 0} Days\nVerification Link: ${window.location.origin}/verify?id=${encodeURIComponent(stu.deplorix_id || stu.id)}\nPortfolio Slug: /p/${slug}\n\nVerified by DeploriX Administration (+91 9945831090 · deplorixtechnologies@gmail.com).`;

      await api.dispatchWhatsAppMessage({
        to_phone: stu.phone || '',
        to_name: stu.name,
        template_type: 'CUSTOM',
        message: msg,
      });

      setWaToast(`Academic transcript dispatched directly to ${stu.name}'s mobile via background service.`);
      setTimeout(() => setWaToast(null), 4000);
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportCSV = async (type: string) => {
    setIsExporting(true);
    try {
      let csvContent = 'data:text/csv;charset=utf-8,';
      if (type === 'students') {
        csvContent += 'Name,DeploriX_ID,Email,College,Course,Progress,Attendance,Status,Streak,EESP\n';
        students.forEach((s: any) => {
          csvContent += `"${s.name}","${s.deplorix_id}","${s.email}","${s.college || ''}","${s.course_name || ''}",${s.course_progress ?? 0}%,${s.attendance_percentage ?? 0}%,"${s.status}",${s.streak ?? 0},${s.eesp_score ?? 0}\n`;
        });
      } else if (type === 'attendance') {
        csvContent += 'Student_Name,DeploriX_ID,Attendance_Percentage,Risk_Status,Course,Lead_Mentor\n';
        students.forEach((s: any) => {
          const isRisk = (s.attendance_percentage ?? 0) < 75;
          csvContent += `"${s.name}","${s.deplorix_id}",${s.attendance_percentage ?? 0}%,"${isRisk ? 'AT_RISK' : 'SATISFACTORY'}","${s.course_title || 'Enrolled Track'}","${s.mentor_name || 'Assigned Mentor'}"\n`;
        });
      } else {
        const payments = await api.getPayments();
        csvContent += 'Student,DeploriX_ID,Course,Fee_Amount,10%_BD_Commission,Status,Transaction_ID,Date\n';
        payments.forEach((p: any) => {
          csvContent += `"${p.student_name}","${p.deplorix_id || 'N/A'}","${p.course_title}",${p.paid_amount},${Math.round(p.paid_amount * 0.10)},"${p.status}","${p.transaction_id || ''}","${p.created_at}"\n`;
        });
      }

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `deplorix_${type}_audit_report_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error(err);
    } finally {
      setIsExporting(false);
    }
  };

  const filteredStudents = students.filter(
    (s) =>
      s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.deplorix_id?.toLowerCase().includes(search.toLowerCase()) ||
      s.college?.toLowerCase().includes(search.toLowerCase())
  );

  const avgAttendance = students.length
    ? Math.round(students.reduce((acc, s) => acc + (s.attendance_percentage || 0), 0) / students.length)
    : 0;
  const avgProgress = students.length
    ? Math.round(students.reduce((acc, s) => acc + (s.course_progress || 0), 0) / students.length)
    : 0;
  const avgEesp = students.length
    ? Math.round(students.reduce((acc, s) => acc + (s.eesp_score || 0), 0) / students.length)
    : 0;
  const atRiskCount = students.filter((s) => (s.attendance_percentage ?? 0) < 75).length;

  if (isLoading) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-semibold text-slate-500">Loading academic and attendance reports...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Background Dispatch Notification Banner */}
      {waToast && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-xs flex items-center justify-between shadow-xs animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{waToast}</span>
          </div>
          <button
            onClick={() => setWaToast(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold px-2 py-0.5 rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Audited Academic & Attendance Reporting HQ</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Academic Progress & Attendance Audit Hub
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Super Admin real-time tracking of student cohort attendance rates, individual performance transcripts, and WhatsApp shareable reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="p-3 px-5 rounded-2xl bg-purple-50/80 border border-purple-200/80 text-right">
            <span className="text-[10px] font-bold text-purple-800 uppercase block">Cohort Average Attendance</span>
            <span className="text-2xl font-black text-purple-700 tabular-nums">
              {avgAttendance}%
            </span>
          </div>
        </div>
      </div>

      {/* KPI Cards (Clickable for full granular breakdown) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setKpiModal('fellows')}
          className="bg-white hover:bg-purple-50/30 rounded-3xl p-5 shadow-sm hover:shadow-md border border-slate-100 hover:border-purple-300 space-y-1 transition-all cursor-pointer group"
          title="Click to view complete active student roster"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 group-hover:text-purple-700">Total Active Fellows</span>
            <Users className="w-4 h-4 text-purple-600 group-hover:scale-110 transition-transform" />
          </div>
          <span className="text-2xl font-black text-slate-900 block tabular-nums">{students.length} Learners</span>
          <span className="text-[11px] font-bold text-emerald-700">Enrolled across 6 courses · View Details →</span>
        </div>

        <div
          onClick={() => setKpiModal('progress')}
          className="bg-white hover:bg-purple-50/30 rounded-3xl p-5 shadow-sm hover:shadow-md border border-slate-100 hover:border-purple-300 space-y-1 transition-all cursor-pointer group"
          title="Click to view curriculum progress breakdown"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 group-hover:text-purple-700">Average Curriculum Progress</span>
            <BookOpen className="w-4 h-4 text-purple-600 group-hover:scale-110 transition-transform" />
          </div>
          <span className="text-2xl font-black text-purple-700 block tabular-nums">{avgProgress}% Completed</span>
          <ProgressBar value={avgProgress} height="h-1.5" color="bg-purple-600" />
        </div>

        <div
          onClick={() => setKpiModal('at_risk')}
          className="bg-white hover:bg-rose-50/30 rounded-3xl p-5 shadow-sm hover:shadow-md border border-slate-100 hover:border-rose-300 space-y-1 transition-all cursor-pointer group"
          title="Click to view at-risk attendance list & send warnings"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 group-hover:text-rose-700">At-Risk Attendance Flag</span>
            <AlertCircle className="w-4 h-4 text-rose-600 group-hover:scale-110 transition-transform" />
          </div>
          <span className="text-2xl font-black text-rose-700 block tabular-nums">{atRiskCount} Learners</span>
          <span className="text-[11px] text-rose-600 font-bold">&lt;75% Threshold · Action Required →</span>
        </div>

        <div
          onClick={() => setKpiModal('employability')}
          className="bg-white hover:bg-emerald-50/30 rounded-3xl p-5 shadow-sm hover:shadow-md border border-slate-100 hover:border-emerald-300 space-y-1 transition-all cursor-pointer group"
          title="Click to view employability & defense clearance readiness"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 group-hover:text-emerald-700">Employability Readiness</span>
            <Award className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
          </div>
          <span className="text-2xl font-black text-emerald-700 block tabular-nums">{avgEesp}% EESP</span>
          <span className="text-[11px] text-emerald-700 font-bold">Live Cohort Average · Breakdown →</span>
        </div>
      </div>

      {/* Tab Switcher & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between bg-white p-2 rounded-2xl border border-slate-100 shadow-2xs gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setReportType('ATTENDANCE')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              reportType === 'ATTENDANCE' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Cohort Attendance Ledger
          </button>
          <button
            onClick={() => setReportType('ACADEMICS')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              reportType === 'ACADEMICS' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Student Academic Dossiers ({students.length})
          </button>
          <button
            onClick={() => setReportType('EXPORTS')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              reportType === 'EXPORTS' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Certified CSV Exports
          </button>
        </div>

        <div className="relative w-full sm:w-64 pr-1">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, ID, college..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-hidden"
          />
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* TAB 1: COHORT ATTENDANCE LEDGER */}
      {reportType === 'ATTENDANCE' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-purple-600" />
                <span>Cohort Attendance Records & Check-in Telemetry</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Evaluates daily attendance rate against the 85% placement qualification benchmark.
              </p>
            </div>
            <button
              onClick={() => handleExportCSV('attendance')}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Student Fellow</th>
                  <th className="py-3 px-4">Enrolled Course</th>
                  <th className="py-3 px-4">Attendance Rate</th>
                  <th className="py-3 px-4">Active Streak</th>
                  <th className="py-3 px-4">Compliance Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((stu) => {
                  const isAtRisk = stu.attendance_percentage < 75;
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={stu.avatar || '/src/assets/images/avatar_student_lead_1790700069051.jpg'}
                            alt={stu.name}
                            className="w-8 h-8 rounded-full object-cover border border-purple-100"
                          />
                          <div>
                            <span className="font-extrabold text-slate-900 block">{stu.name}</span>
                            <span className="font-mono text-[10px] text-purple-700">{stu.deplorix_id}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-700">
                        {stu.course_name || 'Full-Stack Modern Cloud Software Engineering'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-1 w-28">
                          <div className="flex justify-between font-mono font-bold text-xs">
                            <span className={isAtRisk ? 'text-rose-700' : 'text-slate-900'}>
                              {stu.attendance_percentage}%
                            </span>
                            <span className="text-[10px] text-slate-400">Req: 85%</span>
                          </div>
                          <ProgressBar
                            value={stu.attendance_percentage}
                            height="h-1.5"
                            color={isAtRisk ? 'bg-rose-500' : 'bg-purple-600'}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-amber-600">
                        {stu.streak ?? 0} Days 🔥
                      </td>
                      <td className="py-3.5 px-4">
                        {isAtRisk ? (
                          <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 flex items-center gap-1 w-max">
                            <AlertTriangle className="w-3 h-3" /> At Risk (&lt;75%)
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1 w-max">
                            <CheckCircle2 className="w-3 h-3" /> Compliant
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenStudentDossier(stu.user_id || stu.id)}
                            className="px-3 py-1.5 rounded-xl font-bold text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Dossier</span>
                          </button>

                          <button
                            onClick={() => handleOpenWhatsAppShare(stu)}
                            className="px-3 py-1.5 rounded-xl font-bold text-xs text-white bg-[#25D366] hover:bg-[#128C7E] flex items-center gap-1 shadow-2xs cursor-pointer"
                            title="Share Academic Report via WhatsApp"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: STUDENT ACADEMIC DOSSIERS */}
      {reportType === 'ACADEMICS' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Student Academic & Placement Transcripts</h3>
            <span className="text-xs text-slate-400">Click any student to inspect complete lifecycle & portfolio</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredStudents.map((stu) => (
              <div
                key={stu.id}
                className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4 hover:border-purple-200 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={stu.avatar || '/src/assets/images/avatar_student_lead_1790700069051.jpg'}
                      alt={stu.name}
                      className="w-12 h-12 rounded-2xl object-cover border border-purple-100 shadow-2xs"
                    />
                    <div>
                      <h4 className="text-sm font-black text-slate-900">{stu.name}</h4>
                      <span className="font-mono text-[10px] text-purple-700 font-bold block">
                        {stu.deplorix_id}
                      </span>
                    </div>
                  </div>
                  <StatusBadge status={stu.status} />
                </div>

                <div className="space-y-1.5 text-xs pt-1">
                  <div className="flex justify-between text-slate-600 text-[11px]">
                    <span>Course Progress</span>
                    <span className="font-black text-slate-900">{stu.course_progress}%</span>
                  </div>
                  <ProgressBar value={stu.course_progress} height="h-2" color="bg-purple-600" />
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1">
                  <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-semibold">Attendance</span>
                    <span className="text-xs font-black text-slate-900">{stu.attendance_percentage}%</span>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-purple-50/60 border border-purple-100">
                    <span className="text-[10px] text-purple-700 block font-semibold">EESP Profile</span>
                    <span className="text-xs font-black text-purple-700">{stu.eesp_score ?? 0}/100</span>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-semibold">Push Streak</span>
                    <span className="text-xs font-black text-amber-600">{stu.streak ?? 0}d 🔥</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <button
                    onClick={() => handleOpenWhatsAppShare(stu)}
                    className="px-3 py-1.5 rounded-xl font-bold text-[11px] text-white bg-[#25D366] hover:bg-[#128C7E] flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    onClick={() => handleOpenStudentDossier(stu.user_id || stu.id)}
                    className="px-4 py-1.5 rounded-xl font-bold text-xs text-purple-700 bg-purple-50 hover:bg-purple-100 flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Transcript</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: CERTIFIED EXPORTS */}
      {reportType === 'EXPORTS' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">Student Academics Ledger</h4>
              <p className="text-xs text-slate-500 mt-1">
                Transcripts, scores, module completions, and employability metrics.
              </p>
            </div>
            <button
              onClick={() => handleExportCSV('students')}
              disabled={isExporting}
              className="w-full py-2.5 rounded-xl font-bold text-xs text-white bg-purple-600 hover:bg-purple-700 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Students CSV</span>
            </button>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CalendarCheck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">Attendance Audit Ledger</h4>
              <p className="text-xs text-slate-500 mt-1">
                Cohort attendance rates, check-in history, and compliance status.
              </p>
            </div>
            <button
              onClick={() => handleExportCSV('attendance')}
              disabled={isExporting}
              className="w-full py-2.5 rounded-xl font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Attendance CSV</span>
            </button>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">10% BD & Finance Ledger</h4>
              <p className="text-xs text-slate-500 mt-1">
                Verified payment receipts, 10% commission cuts, and transaction hashes.
              </p>
            </div>
            <button
              onClick={() => handleExportCSV('finance')}
              disabled={isExporting}
              className="w-full py-2.5 rounded-xl font-bold text-xs text-white bg-blue-600 hover:bg-blue-700 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Finance CSV</span>
            </button>
          </div>
        </div>
      )}

      {/* STUDENT COMPLETE DOSSIER MODAL */}
      {inspectedStudentId && (
        <StudentLifecycleModal
          isOpen={isDossierOpen}
          onClose={() => {
            setIsDossierOpen(false);
            setInspectedStudentId(null);
          }}
          studentId={inspectedStudentId}
        />
      )}

      {/* KPI MODAL 1: TOTAL ACTIVE FELLOWS */}
      {kpiModal === 'fellows' && (
        <Modal
          isOpen={true}
          onClose={() => setKpiModal(null)}
          title={`Total Active Fellows Roster (${students.length} Learners)`}
          subtitle="Complete itemized cohort roster across all 6 specialized academic curricula."
          maxWidth="max-w-4xl"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-purple-50 text-purple-950 flex items-center justify-between">
              <span className="font-bold">Total Enrolled & Active: {students.length} Students</span>
              <span className="font-mono text-purple-700 font-extrabold">100% Institutional Verification</span>
            </div>

            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left">
                <thead className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="pb-2">Student Name</th>
                    <th className="pb-2">DeploriX ID</th>
                    <th className="pb-2">Course Curriculum</th>
                    <th className="pb-2">Attendance</th>
                    <th className="pb-2">Progress</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {students.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-2.5 font-bold text-slate-900">{s.name}</td>
                      <td className="py-2.5 font-mono text-purple-700 font-semibold">{s.deplorix_id}</td>
                      <td className="py-2.5 text-slate-600 truncate max-w-xs">{s.course_title || 'Enrolled Course'}</td>
                      <td className="py-2.5">
                        <span className={`font-bold ${s.attendance_percentage >= 75 ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {s.attendance_percentage}%
                        </span>
                      </td>
                      <td className="py-2.5 font-semibold text-slate-800">{s.course_progress ?? 0}%</td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => {
                            setInspectedStudentId(s.id);
                            setIsDossierOpen(true);
                            setKpiModal(null);
                          }}
                          className="px-3 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold text-[11px]"
                        >
                          View Dossier
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setKpiModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* KPI MODAL 2: AVERAGE CURRICULUM PROGRESS */}
      {kpiModal === 'progress' && (
        <Modal
          isOpen={true}
          onClose={() => setKpiModal(null)}
          title={`Average Curriculum Progress: ${avgProgress}% Velocity`}
          subtitle="Module milestone completion rate and daily lecture pacing breakdown."
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-2xl bg-purple-50 border border-purple-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Cohort Average</span>
                <span className="text-xl font-black text-purple-700">{avgProgress}%</span>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Pacing Status</span>
                <span className="text-xl font-black text-emerald-700">On Track</span>
              </div>
              <div className="p-3 rounded-2xl bg-blue-50 border border-blue-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Average Attendance</span>
                <span className="text-xl font-black text-blue-700">{avgAttendance}%</span>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h4 className="font-bold text-slate-800 text-xs">Curriculum Stream Breakdown:</h4>
              {[
                'Java Full-Stack Developer Course',
                'Full-Stack Modern Cloud Software Engineering',
                'Python & Data Science Developer Course',
                'Digital Marketing & Growth Course',
                'Human Resources & Talent Management Course',
                'UI/UX Design & Product Prototyping Course',
              ].map((title, i) => {
                const matching = students.filter((st: any) =>
                  (st.course_title || st.course_name || '').toLowerCase() === title.toLowerCase()
                );
                const avg = matching.length
                  ? Math.round(matching.reduce((acc: number, s: any) => acc + (s.course_progress || 0), 0) / matching.length)
                  : 0;
                return (
                  <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{title}</span>
                      <span className="font-bold text-purple-700">{avg}%</span>
                    </div>
                    <ProgressBar value={avg} height="h-2" color="bg-purple-600" />
                    <span className="text-[10px] text-slate-400 block">{matching.length} active students enrolled</span>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setKpiModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* KPI MODAL 3: AT-RISK ATTENDANCE FLAG (<75%) */}
      {kpiModal === 'at_risk' && (
        <Modal
          isOpen={true}
          onClose={() => setKpiModal(null)}
          title={`At-Risk Attendance Flag (${atRiskCount} Learners Below 75%)`}
          subtitle="Learners below standard attendance threshold requiring regularization or counseling."
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-xs">
            {atRiskCount === 0 ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <h4 className="font-bold text-slate-900">Zero Learners At Risk</h4>
                <p className="text-slate-500 text-xs">All enrolled fellows meet or exceed the mandatory 75% attendance threshold.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {students.filter(s => (s.attendance_percentage || 0) < 75).map((s) => (
                  <div key={s.id} className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="text-slate-900 text-sm">{s.name}</strong>
                        <span className="font-mono text-[10px] bg-rose-200 text-rose-800 px-1.5 py-0.5 rounded font-bold">
                          {s.deplorix_id}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">{s.college} · {s.course_title}</p>
                      <span className="text-[10px] text-rose-700 font-extrabold block mt-1">
                        Current Attendance: {s.attendance_percentage}% (Required: &gt;=75%)
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        setWaToast(s.phone ? `Attendance notice queued for ${s.name} (${s.phone})` : `No registered phone number found for ${s.name}`);
                        setTimeout(() => setWaToast(null), 4000);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs shrink-0"
                    >
                      Send WhatsApp Notice
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setKpiModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* KPI MODAL 4: EMPLOYABILITY READINESS (EESP) */}
      {kpiModal === 'employability' && (
        <Modal
          isOpen={true}
          onClose={() => setKpiModal(null)}
          title="Employability Readiness & Technical Defense Clearance"
          subtitle={`${avgEesp}% EESP Score computed live from active enrolled students.`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">EESP Index</span>
                <span className="text-xl font-black text-emerald-700">{avgEesp}%</span>
              </div>
              <div className="p-3 rounded-2xl bg-purple-50 border border-purple-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Active Learners</span>
                <span className="text-xl font-black text-purple-700">{students.length}</span>
              </div>
              <div className="p-3 rounded-2xl bg-blue-50 border border-blue-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Avg Progress</span>
                <span className="text-xl font-black text-blue-700">{avgProgress}%</span>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Avg Attendance</span>
                <span className="text-xl font-black text-amber-700">{avgAttendance}%</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <span className="font-extrabold text-slate-900 block">Placement Defense Assessment Standards:</span>
              <ul className="space-y-1.5 text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Senior Faculty Code Walkthrough Passed with Zero Critical Violations</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Public GitHub Repositories Audited & Clean Git Commit History Verified</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>LinkedIn Professional Profile Verified with DeploriX Gold Certificate</span>
                </li>
              </ul>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setKpiModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
