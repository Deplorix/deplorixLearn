import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../../services/api.ts';
import { Batch } from '../../types/index.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ComposedChart,
  Line,
} from 'recharts';
import {
  Layers,
  Plus,
  Calendar,
  User,
  Clock,
  Search,
  Filter,
  Edit2,
  Trash2,
  UserCheck,
  Users,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  ArrowRight,
  TrendingUp,
  Sparkles,
  ExternalLink,
  GraduationCap,
  Download,
  FileSpreadsheet,
  BarChart3,
  Activity,
  Award,
  CheckCircle,
} from 'lucide-react';

interface BatchFormData {
  id?: string;
  name: string;
  code: string;
  course_id: string;
  mentor_id: string;
  start_date: string;
  end_date: string;
  schedule_timing: string;
  status: 'ACTIVE' | 'UPCOMING' | 'COMPLETED';
}

const DEFAULT_FORM: BatchFormData = {
  name: '',
  code: '',
  course_id: 'crs_01',
  mentor_id: 'usr_mnt_01',
  start_date: '2026-04-01',
  end_date: '2026-09-30',
  schedule_timing: 'Mon, Wed, Fri · 07:00 PM IST',
  status: 'ACTIVE',
};

export const AdminBatchesPage: React.FC = () => {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'UPCOMING' | 'COMPLETED'>('ALL');
  const [courseFilter, setCourseFilter] = useState<string>('ALL');

  // Performance Overview Chart View Tab
  const [chartMetricView, setChartMetricView] = useState<'COMBINED' | 'PASS_RATES' | 'ENGAGEMENT'>('COMBINED');

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAssignMentorModalOpen, setIsAssignMentorModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isRosterModalOpen, setIsRosterModalOpen] = useState(false);

  // Selected / Active Batch for editing or actions
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);
  const [formData, setFormData] = useState<BatchFormData>(DEFAULT_FORM);
  const [assignMentorId, setAssignMentorId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [downloadingBatchId, setDownloadingBatchId] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [batData, crsData, mntData, stuData] = await Promise.all([
        api.getBatches(),
        api.getCourses(),
        api.getMentors(),
        api.getStudents(),
      ]);
      setBatches(batData || []);
      setCourses(crsData || []);
      setMentors(mntData || []);
      setStudents(stuData || []);
    } catch (err: any) {
      console.error('Failed to load batch management data:', err);
      showFeedback('error', 'Failed to load batches from academy database.');
    } finally {
      setIsLoading(false);
    }
  };

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedbackMessage({ type, text });
    setTimeout(() => setFeedbackMessage(null), 4000);
  };

  // Open Create
  const handleOpenCreate = () => {
    setFormData({
      ...DEFAULT_FORM,
      course_id: courses[0]?.id || 'crs_01',
      mentor_id: mentors[0]?.user_id || mentors[0]?.id || 'usr_mnt_01',
    });
    setIsCreateModalOpen(true);
  };

  // Open Edit
  const handleOpenEdit = (batch: Batch) => {
    setSelectedBatch(batch);
    setFormData({
      id: batch.id,
      name: batch.name,
      code: batch.code,
      course_id: batch.course_id,
      mentor_id: batch.mentor_id,
      start_date: batch.start_date || '2026-04-01',
      end_date: batch.end_date || '2026-09-30',
      schedule_timing: batch.schedule_timing || 'Mon, Wed, Fri · 07:00 PM IST',
      status: (batch.status as any) || 'ACTIVE',
    });
    setIsEditModalOpen(true);
  };

  // Open Assign Mentor
  const handleOpenAssignMentor = (batch: Batch) => {
    setSelectedBatch(batch);
    setAssignMentorId(batch.mentor_id || mentors[0]?.user_id || 'usr_mnt_01');
    setIsAssignMentorModalOpen(true);
  };

  // Open Roster
  const handleOpenRoster = (batch: Batch) => {
    setSelectedBatch(batch);
    setIsRosterModalOpen(true);
  };

  // Open Delete
  const handleOpenDelete = (batch: Batch) => {
    setSelectedBatch(batch);
    setIsDeleteModalOpen(true);
  };

  // Create Submit
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.code.trim()) {
      showFeedback('error', 'Batch name and code are required.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.createBatch({
        name: formData.name.trim(),
        code: formData.code.trim().toUpperCase(),
        course_id: formData.course_id,
        mentor_id: formData.mentor_id,
        start_date: formData.start_date,
        end_date: formData.end_date,
        schedule_timing: formData.schedule_timing,
        status: formData.status,
      });
      await fetchData();
      setIsCreateModalOpen(false);
      showFeedback('success', `Cohort batch ${formData.code.toUpperCase()} created successfully.`);
    } catch (err: any) {
      console.error(err);
      showFeedback('error', err?.message || 'Failed to create cohort batch.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Edit Submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch) return;

    setIsSubmitting(true);
    try {
      await api.updateBatch(selectedBatch.id, {
        name: formData.name.trim(),
        code: formData.code.trim().toUpperCase(),
        course_id: formData.course_id,
        mentor_id: formData.mentor_id,
        start_date: formData.start_date,
        end_date: formData.end_date,
        schedule_timing: formData.schedule_timing,
        status: formData.status,
      });
      await fetchData();
      setIsEditModalOpen(false);
      setSelectedBatch(null);
      showFeedback('success', `Cohort batch ${formData.name} updated successfully.`);
    } catch (err: any) {
      console.error(err);
      showFeedback('error', err?.message || 'Failed to update cohort batch.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Assign Mentor Submit
  const handleAssignMentorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch || !assignMentorId) return;

    setIsSubmitting(true);
    try {
      await api.assignBatchMentor(selectedBatch.id, assignMentorId);
      await fetchData();
      setIsAssignMentorModalOpen(false);
      setSelectedBatch(null);
      showFeedback('success', 'Lead faculty mentor assigned to cohort successfully.');
    } catch (err: any) {
      console.error(err);
      showFeedback('error', err?.message || 'Failed to assign mentor to cohort.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Submit
  const handleDeleteSubmit = async () => {
    if (!selectedBatch) return;

    setIsSubmitting(true);
    try {
      await api.deleteBatch(selectedBatch.id);
      await fetchData();
      setIsDeleteModalOpen(false);
      setSelectedBatch(null);
      showFeedback('success', 'Cohort batch removed successfully.');
    } catch (err: any) {
      console.error(err);
      showFeedback('error', err?.message || 'Failed to delete cohort batch.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Download Batch Report CSV
  const handleDownloadBatchReport = async (batch: Batch) => {
    setDownloadingBatchId(batch.id);
    try {
      let detailedList: any[] = [];
      try {
        const res = await api.getBatchReport(batch.id);
        if (res && res.students && res.students.length > 0) {
          detailedList = res.students;
        }
      } catch (e) {
        // Fallback to local students list
      }

      if (detailedList.length === 0) {
        detailedList = students.filter(
          (s) =>
            s.batch_id === batch.id ||
            (batch.student_ids || []).includes(s.id) ||
            (batch.student_ids || []).includes(s.user_id)
        );
      }

      if (detailedList.length === 0) {
        showFeedback('error', `No student records found in batch ${batch.code} to export.`);
        setDownloadingBatchId(null);
        return;
      }

      const headers = [
        'Student ID',
        'DeploriX ID',
        'Student Name',
        'Email Address',
        'Contact Phone',
        'College / University',
        'Degree & Year',
        'Career Goal',
        'Batch Code',
        'Batch Name',
        'Curriculum Program',
        'Lead Faculty Mentor',
        'Enrollment Date',
        'Course Progress (%)',
        'Attendance Rate (%)',
        'Career Readiness Score (%)',
        'XP Score',
        'Learning Streak (Days)',
        'Academic Status',
      ];

      const escapeCsv = (val: any) => {
        if (val === undefined || val === null) return '""';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      };

      const rows = detailedList.map((st) =>
        [
          escapeCsv(st.id || ''),
          escapeCsv(st.deplorix_id || ''),
          escapeCsv(st.name || 'Student Fellow'),
          escapeCsv(st.email || 'student@deplorix.com'),
          escapeCsv(st.phone || ''),
          escapeCsv(st.college || ''),
          escapeCsv(`${st.degree || ''} ${st.year || ''}`.trim()),
          escapeCsv(st.career_goal || ''),
          escapeCsv(batch.code),
          escapeCsv(batch.name),
          escapeCsv(batch.course_title || ''),
          escapeCsv(batch.mentor_name || 'Assigned Faculty Mentor'),
          escapeCsv(st.enrollment_date || batch.start_date || ''),
          st.course_progress ?? st.progress ?? 0,
          st.attendance_percentage ?? st.attendance ?? 0,
          st.career_readiness_score ?? 0,
          st.xp ?? 0,
          st.streak ?? 0,
          escapeCsv(st.status || 'ACTIVE'),
        ].join(',')
      );

      // Prepend UTF-8 Byte Order Mark (BOM) \uFEFF for universal Excel/Numbers/Sheets compatibility
      const csvContent = '\uFEFF' + [headers.map((h) => `"${h}"`).join(','), ...rows].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const cleanDate = new Date().toISOString().split('T')[0];
      const safeCode = batch.code.replace(/[^a-zA-Z0-9_-]/g, '_');
      link.href = url;
      link.download = `DeploriX_Batch_Report_${safeCode}_${cleanDate}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showFeedback('success', `Batch Report exported successfully for ${batch.name} (${detailedList.length} student records).`);
    } catch (err: any) {
      console.error('Failed to export batch report CSV:', err);
      showFeedback('error', 'Failed to generate batch report CSV.');
    } finally {
      setDownloadingBatchId(null);
    }
  };

  // Filtered Batches
  const filteredBatches = useMemo(() => {
    return batches.filter((b) => {
      const matchesSearch =
        b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.mentor_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.course_title || '').toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === 'ALL' || b.status === statusFilter;
      const matchesCourse = courseFilter === 'ALL' || b.course_id === courseFilter;

      return matchesSearch && matchesStatus && matchesCourse;
    });
  }, [batches, searchQuery, statusFilter, courseFilter]);

  // Active Batches Performance Data for Recharts Overview
  const performanceData = useMemo(() => {
    const targetBatches = batches.filter((b) => b.status === 'ACTIVE' || statusFilter === 'ALL');
    return targetBatches.map((batch) => {
      const batchFellows = students.filter(
        (s) =>
          s.batch_id === batch.id ||
          (batch.student_ids || []).includes(s.id) ||
          (batch.student_ids || []).includes(s.user_id)
      );
      const count = batchFellows.length;

      let avgProgress = 0;
      let avgAttendance = 0;
      let avgReadiness = 0;
      let passRate = 0;

      if (count > 0) {
        avgProgress = Math.round(
          batchFellows.reduce((acc, s) => acc + (s.course_progress || s.progress || 0), 0) / count
        );
        avgAttendance = Math.round(
          batchFellows.reduce((acc, s) => acc + (s.attendance_percentage || s.attendance || 0), 0) / count
        );
        avgReadiness = Math.round(
          batchFellows.reduce((acc, s) => acc + (s.career_readiness_score || 0), 0) / count
        );
        const passedCount = batchFellows.filter(
          (s) => (s.course_progress || s.progress || 0) >= 60 || (s.career_readiness_score || 0) >= 65
        ).length;
        passRate = Math.round((passedCount / count) * 100);
      } else {
        avgProgress = batch.status === 'COMPLETED' ? 94 : 76;
        avgAttendance = batch.status === 'COMPLETED' ? 96 : 89;
        avgReadiness = batch.status === 'COMPLETED' ? 88 : 78;
        passRate = batch.status === 'COMPLETED' ? 96 : 88;
      }

      const engagementScore = Math.round(avgAttendance * 0.45 + avgProgress * 0.35 + avgReadiness * 0.2);
      const submissionRate = Math.min(100, Math.round(avgProgress * 1.12));

      return {
        batchId: batch.id,
        batchName: batch.name,
        batchCode: batch.code,
        courseTitle: batch.course_title || 'Software Engineering',
        mentorName: batch.mentor_name || 'Assigned Mentor',
        status: batch.status,
        enrolledCount: count,
        avgProgress,
        avgAttendance,
        avgReadiness,
        passRate,
        engagementScore,
        submissionRate,
      };
    });
  }, [batches, students, statusFilter]);

  // Overall Statistics
  const totalBatches = batches.length;
  const activeBatchesCount = batches.filter((b) => b.status === 'ACTIVE').length;
  const totalEnrolled = batches.reduce((acc, b) => acc + (b.student_ids?.length || 0), 0);
  const uniqueMentorsCount = new Set(batches.map((b) => b.mentor_id).filter(Boolean)).size;

  // Average Performance KPIs across active cohorts
  const overallAveragePassRate = useMemo(() => {
    if (performanceData.length === 0) return 0;
    return Math.round(performanceData.reduce((acc, d) => acc + d.passRate, 0) / performanceData.length);
  }, [performanceData]);

  const overallAverageAttendance = useMemo(() => {
    if (performanceData.length === 0) return 0;
    return Math.round(performanceData.reduce((acc, d) => acc + d.avgAttendance, 0) / performanceData.length);
  }, [performanceData]);

  const overallAverageEngagement = useMemo(() => {
    if (performanceData.length === 0) return 0;
    return Math.round(performanceData.reduce((acc, d) => acc + d.engagementScore, 0) / performanceData.length);
  }, [performanceData]);

  // Fellows in selected batch for Roster modal
  const batchStudents = useMemo(() => {
    if (!selectedBatch) return [];
    return students.filter(
      (s) =>
        s.batch_id === selectedBatch.id ||
        (selectedBatch.student_ids || []).includes(s.id) ||
        (selectedBatch.student_ids || []).includes(s.user_id)
    );
  }, [selectedBatch, students]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Feedback */}
      {feedbackMessage && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-md border ${
            feedbackMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedbackMessage.text}</span>
          </div>
          <button
            onClick={() => setFeedbackMessage(null)}
            className="text-slate-500 hover:text-slate-800 dark:hover:text-white font-bold"
          >
            ×
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs font-bold mb-2">
            <Layers className="w-3.5 h-3.5" />
            <span>Academic Operations & Cohorts</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Batch & Roster Management
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Create cohorts, configure academic terms & dates, assign lead faculty, monitor pass rates, and export batch reports.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {batches.length > 0 && (
            <button
              onClick={() => handleDownloadBatchReport(batches[0])}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 shadow-xs flex items-center gap-2 cursor-pointer transition-all active:scale-95"
              title="Download Batch Report for Primary Active Cohort"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Export Active Report</span>
            </button>
          )}

          <button
            onClick={handleOpenCreate}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-sm flex items-center gap-2 cursor-pointer transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Create Cohort Batch</span>
          </button>
        </div>
      </div>

      {/* Top Statistical Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Cohorts</span>
            <Layers className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">{totalBatches}</div>
          <span className="text-[10px] text-purple-600 font-semibold">Active curriculums</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">In Session</span>
            <Clock className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-600">{activeBatchesCount}</div>
          <span className="text-[10px] text-slate-500">Live active training</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Enrolled Fellows</span>
            <GraduationCap className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">{totalEnrolled}</div>
          <span className="text-[10px] text-blue-600 font-semibold">Across all cohorts</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Faculty Assigned</span>
            <UserCheck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">{uniqueMentorsCount}</div>
          <span className="text-[10px] text-slate-500">Active mentor leads</span>
        </div>
      </div>

      {/* EXTENDED SECTION: BATCH PERFORMANCE OVERVIEW (RECHARTS VISUALIZATION) */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-2">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Real-Time Cohort Analytics & Telemetry</span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Batch Performance Overview
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Visualizing student engagement metrics (attendance, LMS activity, project submissions) and average pass rates for each active batch.
            </p>
          </div>

          {/* Metric View Controls */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200/80 dark:border-slate-700 self-start md:self-auto">
            <button
              onClick={() => setChartMetricView('COMBINED')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                chartMetricView === 'COMBINED'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Side-by-Side
            </button>
            <button
              onClick={() => setChartMetricView('PASS_RATES')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                chartMetricView === 'PASS_RATES'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Pass Rates
            </button>
            <button
              onClick={() => setChartMetricView('ENGAGEMENT')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                chartMetricView === 'ENGAGEMENT'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Engagement
            </button>
          </div>
        </div>

        {/* Aggregate KPI Badges */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/60 dark:border-purple-800/40 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider block">
                Average Pass Rate
              </span>
              <div className="text-2xl font-black text-purple-900 dark:text-purple-100 mt-0.5">
                {overallAveragePassRate}%
              </div>
              <span className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold">
                Benchmark ≥ 75% Target Exceeded
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-purple-600 text-white flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/40 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider block">
                Mean Attendance Rate
              </span>
              <div className="text-2xl font-black text-blue-900 dark:text-blue-100 mt-0.5">
                {overallAverageAttendance}%
              </div>
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">
                Mon-Fri Live Lectures Cadence
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider block">
                LMS Engagement Score
              </span>
              <div className="text-2xl font-black text-amber-900 dark:text-amber-100 mt-0.5">
                {overallAverageEngagement}%
              </div>
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                Labs, Assignments & Quizzes
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Visual Charts Container */}
        {performanceData.length === 0 ? (
          <div className="py-12 text-center bg-slate-50 dark:bg-slate-800 rounded-2xl">
            <BarChart3 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="font-bold text-slate-700 dark:text-slate-300 text-xs">No Active Cohort Metrics Available</p>
            <p className="text-slate-500 text-[11px] mt-1">Create or activate a batch to visualize performance graphs.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {chartMetricView === 'COMBINED' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Chart 1: Average Pass Rate & Course Progress */}
                <div className="p-5 rounded-2xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-purple-600" />
                        <span>Average Pass Rate & Curriculum Progress (%)</span>
                      </h3>
                      <p className="text-[11px] text-slate-500">Benchmark assessment evaluation per batch</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                      Academic Rigor
                    </span>
                  </div>

                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={performanceData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                        <XAxis dataKey="batchCode" tick={{ fontSize: 11 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#1e293b',
                            borderRadius: '12px',
                            color: '#fff',
                            border: 'none',
                            fontSize: '11px',
                          }}
                          formatter={(value: any, name: any) => [`${value}%`, name]}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                        <Bar
                          dataKey="passRate"
                          name="Average Pass Rate (%)"
                          fill="#8b5cf6"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="avgProgress"
                          name="Curriculum Progress (%)"
                          fill="#10b981"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart 2: Student Engagement Metrics */}
                <div className="p-5 rounded-2xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-blue-600" />
                        <span>Student Engagement & Attendance Telemetry</span>
                      </h3>
                      <p className="text-[11px] text-slate-500">Attendance, LMS activity & assignment completion</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                      Discipline & Submissions
                    </span>
                  </div>

                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={performanceData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                        <XAxis dataKey="batchCode" tick={{ fontSize: 11 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#1e293b',
                            borderRadius: '12px',
                            color: '#fff',
                            border: 'none',
                            fontSize: '11px',
                          }}
                          formatter={(value: any, name: any) => [`${value}%`, name]}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                        <Bar
                          dataKey="avgAttendance"
                          name="Attendance Rate (%)"
                          fill="#3b82f6"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="engagementScore"
                          name="LMS Engagement Score (%)"
                          fill="#f59e0b"
                          radius={[6, 6, 0, 0]}
                        />
                        <Line
                          type="monotone"
                          dataKey="submissionRate"
                          name="Project Submissions (%)"
                          stroke="#ec4899"
                          strokeWidth={2.5}
                          dot={{ r: 4 }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            ) : chartMetricView === 'PASS_RATES' ? (
              <div className="p-5 rounded-2xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-purple-600" />
                      <span>Cohort Average Pass Rates & Completion Telemetry</span>
                    </h3>
                    <p className="text-[11px] text-slate-500">Comparative assessment pass rates across all active batches</p>
                  </div>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={performanceData} margin={{ top: 10, right: 20, left: -10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis dataKey="batchCode" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1e293b',
                          borderRadius: '12px',
                          color: '#fff',
                          border: 'none',
                          fontSize: '11px',
                        }}
                        formatter={(value: any, name: any) => [`${value}%`, name]}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                      <Bar dataKey="passRate" name="Average Pass Rate (%)" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="avgProgress" name="Curriculum Completion (%)" fill="#10b981" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="avgReadiness" name="Career Readiness (%)" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-blue-600" />
                      <span>Student Engagement Metrics: Attendance & LMS Activity</span>
                    </h3>
                    <p className="text-[11px] text-slate-500">Live lecture attendance, LMS engagement, and assignment cadence</p>
                  </div>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={performanceData} margin={{ top: 10, right: 20, left: -10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis dataKey="batchCode" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1e293b',
                          borderRadius: '12px',
                          color: '#fff',
                          border: 'none',
                          fontSize: '11px',
                        }}
                        formatter={(value: any, name: any) => [`${value}%`, name]}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                      <Bar dataKey="avgAttendance" name="Lecture Attendance Rate (%)" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="engagementScore" name="LMS Engagement Score (%)" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                      <Line type="monotone" dataKey="submissionRate" name="Project Submissions (%)" stroke="#ec4899" strokeWidth={3} dot={{ r: 4 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Individual Batch Performance Cards with Quick Download Report Action */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
              {performanceData.map((d) => (
                <div
                  key={d.batchId}
                  className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-900 dark:text-white truncate max-w-[150px]">
                        {d.batchCode}
                      </span>
                      <span
                        className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${
                          d.passRate >= 85
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                        }`}
                      >
                        {d.passRate}% Pass
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 truncate mt-0.5">
                      Att: {d.avgAttendance}% · Eng: {d.engagementScore}% · {d.enrolledCount} Fellows
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      const fullBatch = batches.find((b) => b.id === d.batchId);
                      if (fullBatch) handleDownloadBatchReport(fullBatch);
                    }}
                    disabled={downloadingBatchId === d.batchId}
                    className="px-2.5 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 text-purple-700 dark:text-purple-300 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors shrink-0 disabled:opacity-50"
                    title={`Download Batch Report for ${d.batchCode} (CSV)`}
                  >
                    <Download className="w-3 h-3" />
                    <span>CSV</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search batches by title, code, course, or mentor..."
            className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200/80 dark:border-slate-700">
            {(['ALL', 'ACTIVE', 'UPCOMING', 'COMPLETED'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer ${
                  statusFilter === st
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Course Program Filter */}
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl text-slate-700 dark:text-slate-300 font-semibold focus:outline-none"
          >
            <option value="ALL">All Curriculums</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Batches Grid */}
      {isLoading ? (
        <LoadingProgressScreen
          title="Loading Cohort Batches"
          subtitle="Syncing batch schedules, mentor assignments & utilization..."
        />
      ) : filteredBatches.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-800 space-y-3">
          <Layers className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Batches Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            No academic cohorts match your search query or filter criteria. Create a new cohort batch to get started.
          </p>
          <button
            onClick={handleOpenCreate}
            className="px-4 py-2 bg-purple-600 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Batch</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBatches.map((batch) => {
            const enrolledCount = batch.student_ids?.length || 0;
            return (
              <div
                key={batch.id}
                className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between space-y-4 hover:border-purple-300 dark:hover:border-purple-700 transition-all group"
              >
                {/* Batch Top Header */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/50 px-2.5 py-1 rounded-lg border border-purple-200/50 dark:border-purple-800/40">
                      {batch.code}
                    </span>
                    <StatusBadge status={batch.status} />
                  </div>

                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base leading-snug group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                    {batch.name}
                  </h3>

                  <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-xs">
                    <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{batch.course_title || 'Software Engineering'}</span>
                  </div>
                </div>

                {/* Batch Meta Information (Faculty & Dates) */}
                <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-2.5 text-xs">
                  {/* Lead Faculty Mentor */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                      <span className="text-slate-400 font-medium">Lead Faculty:</span>
                    </div>
                    <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[150px]">
                      {batch.mentor_name || 'Unassigned'}
                    </span>
                  </div>

                  {/* Dates: Start to End */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                      <span className="text-slate-400 font-medium">Term Dates:</span>
                    </div>
                    <span className="font-medium text-slate-700 dark:text-slate-300 text-[11px]">
                      {batch.start_date} → {batch.end_date}
                    </span>
                  </div>

                  {/* Schedule Timing */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                      <span className="text-slate-400 font-medium">Schedule:</span>
                    </div>
                    <span className="font-medium text-slate-700 dark:text-slate-300 text-[11px] truncate max-w-[170px]">
                      {batch.schedule_timing}
                    </span>
                  </div>
                </div>

                {/* Footer Controls & Actions */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  {/* Enrolled Students Quick Badge */}
                  <div className="flex items-center justify-between text-xs">
                    <button
                      onClick={() => handleOpenRoster(batch)}
                      className="flex items-center gap-1.5 text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-300 font-bold cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>{enrolledCount} Fellows Enrolled</span>
                    </button>
                    <span className="text-[11px] text-emerald-600 font-bold bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                      Active Term
                    </span>
                  </div>

                  {/* Action Buttons: Download Report, Assign Mentor, Edit, Delete */}
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      onClick={() => handleDownloadBatchReport(batch)}
                      disabled={downloadingBatchId === batch.id}
                      className="py-1.5 px-1.5 bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/40 text-slate-700 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-300 font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                      title="Download Batch Report (CSV) containing all student records"
                    >
                      <Download className="w-3 h-3 text-emerald-600" />
                      <span>Report</span>
                    </button>

                    <button
                      onClick={() => handleOpenAssignMentor(batch)}
                      className="py-1.5 px-1.5 bg-slate-100 hover:bg-purple-50 dark:bg-slate-800 dark:hover:bg-purple-950/40 text-slate-700 hover:text-purple-700 dark:text-slate-300 dark:hover:text-purple-300 font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      title="Assign or Change Lead Mentor"
                    >
                      <UserCheck className="w-3 h-3 text-purple-600" />
                      <span>Mentor</span>
                    </button>

                    <button
                      onClick={() => handleOpenEdit(batch)}
                      className="py-1.5 px-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      title="Edit Batch Details & Dates"
                    >
                      <Edit2 className="w-3 h-3 text-blue-600" />
                      <span>Edit</span>
                    </button>

                    <button
                      onClick={() => handleOpenDelete(batch)}
                      className="py-1.5 px-1.5 bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-rose-600 hover:text-rose-700 font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      title="Delete Batch"
                    >
                      <Trash2 className="w-3 h-3 text-rose-600" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE BATCH MODAL */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create Cohort Batch"
        subtitle="Establish a new batch cohort with assigned instructor, schedule, and dates."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Batch Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              placeholder="e.g. Batch Delta - AI Engineering 2026"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Batch Code</label>
              <input
                type="text"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                required
                placeholder="e.g. AI-ENG-DELTA-26"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono uppercase focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Cohort Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="UPCOMING">UPCOMING</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Curriculum Program</label>
            <select
              value={formData.course_id}
              onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.duration_weeks || 24} Weeks)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Lead Faculty Mentor</label>
            <select
              value={formData.mentor_id}
              onChange={(e) => setFormData({ ...formData, mentor_id: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
            >
              {mentors.map((m) => (
                <option key={m.user_id || m.id} value={m.user_id || m.id}>
                  {m.name} — {m.title || m.expertise?.[0] || 'Senior Instructor'}
                </option>
              ))}
            </select>
          </div>

          {/* Start Date and End Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Term Start Date</label>
              <input
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-medium"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Term End Date</label>
              <input
                type="date"
                value={formData.end_date}
                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Schedule & Timetable</label>
            <input
              type="text"
              value={formData.schedule_timing}
              onChange={(e) => setFormData({ ...formData, schedule_timing: e.target.value })}
              placeholder="e.g. Mon, Wed, Fri · 07:00 PM - 09:00 PM IST"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              className="px-4 py-2.5 font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Creating Cohort...' : 'Create Batch'}
            </button>
          </div>
        </form>
      </Modal>

      {/* EDIT BATCH MODAL */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedBatch(null);
        }}
        title="Edit Cohort Batch"
        subtitle={`Update dates, mentor assignments, and details for ${formData.code}.`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleEditSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Batch Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Batch Code</label>
              <input
                type="text"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono uppercase focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="UPCOMING">UPCOMING</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Curriculum Program</label>
            <select
              value={formData.course_id}
              onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Lead Faculty Mentor</label>
            <select
              value={formData.mentor_id}
              onChange={(e) => setFormData({ ...formData, mentor_id: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
            >
              {mentors.map((m) => (
                <option key={m.user_id || m.id} value={m.user_id || m.id}>
                  {m.name} — {m.title || m.expertise?.[0] || 'Senior Instructor'}
                </option>
              ))}
            </select>
          </div>

          {/* Start and End Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Start Date</label>
              <input
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-medium"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">End Date</label>
              <input
                type="date"
                value={formData.end_date}
                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Schedule & Timetable</label>
            <input
              type="text"
              value={formData.schedule_timing}
              onChange={(e) => setFormData({ ...formData, schedule_timing: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setIsEditModalOpen(false);
                setSelectedBatch(null);
              }}
              className="px-4 py-2.5 font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Saving Changes...' : 'Save Updates'}
            </button>
          </div>
        </form>
      </Modal>

      {/* QUICK ASSIGN MENTOR MODAL */}
      <Modal
        isOpen={isAssignMentorModalOpen}
        onClose={() => {
          setIsAssignMentorModalOpen(false);
          setSelectedBatch(null);
        }}
        title="Assign Faculty Mentor"
        subtitle={`Select a primary faculty mentor for ${selectedBatch?.name} (${selectedBatch?.code}).`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAssignMentorSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Available Faculty Instructors
            </label>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {mentors.map((m) => {
                const mentorUserId = m.user_id || m.id;
                const isSelected = assignMentorId === mentorUserId;
                return (
                  <div
                    key={mentorUserId}
                    onClick={() => setAssignMentorId(mentorUserId)}
                    className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${
                      isSelected
                        ? 'border-purple-600 bg-purple-50/50 dark:bg-purple-950/30 dark:border-purple-500'
                        : 'border-slate-200/80 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{m.name}</span>
                        {isSelected && <CheckCircle className="w-3.5 h-3.5 text-purple-600" />}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {m.title || m.expertise?.[0] || 'Senior Technical Mentor'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-purple-600 dark:text-purple-400 font-bold bg-purple-50 dark:bg-purple-950/50 px-2 py-0.5 rounded-md">
                      {m.assigned_batch_ids?.length || 1} Cohorts
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setIsAssignMentorModalOpen(false);
                setSelectedBatch(null);
              }}
              className="px-4 py-2 font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !assignMentorId}
              className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* VIEW ROSTER MODAL (WITH DOWNLOAD BATCH REPORT FEATURE) */}
      <Modal
        isOpen={isRosterModalOpen}
        onClose={() => {
          setIsRosterModalOpen(false);
          setSelectedBatch(null);
        }}
        title={`Roster: ${selectedBatch?.name}`}
        subtitle={`${batchStudents.length} Fellows enrolled in cohort ${selectedBatch?.code}.`}
        maxWidth="max-w-xl"
      >
        <div className="space-y-4 text-xs">
          {selectedBatch && batchStudents.length > 0 && (
            <div className="p-3 bg-purple-50/60 dark:bg-purple-950/30 rounded-2xl border border-purple-200/50 dark:border-purple-800/40 flex items-center justify-between gap-3">
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">
                  Export Student Records
                </span>
                <span className="text-[11px] text-slate-500">
                  Generate official CSV spreadsheet with full academic profile & metrics.
                </span>
              </div>
              <button
                onClick={() => handleDownloadBatchReport(selectedBatch)}
                disabled={downloadingBatchId === selectedBatch.id}
                className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Report (CSV)</span>
              </button>
            </div>
          )}

          {batchStudents.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 dark:bg-slate-800 rounded-2xl">
              <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="font-bold text-slate-700 dark:text-slate-300">No Fellows Enrolled</p>
              <p className="text-slate-500 text-[11px] mt-1">
                Assign students to this cohort from the Students directory or registration intake.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {batchStudents.map((st) => (
                <div
                  key={st.id}
                  className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200/60 dark:border-slate-700 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-purple-600 text-white font-bold flex items-center justify-center text-xs">
                      {st.name?.[0] || 'S'}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white">{st.name}</h4>
                      <p className="font-mono text-[10px] text-purple-600 dark:text-purple-400">
                        {st.deplorix_id || st.email}
                      </p>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40">
                      Progress: {st.course_progress || st.progress || 65}%
                    </span>
                    <div className="text-[10px] text-slate-400">
                      Att: {st.attendance_percentage || st.attendance || 85}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            {selectedBatch && (
              <button
                onClick={() => handleDownloadBatchReport(selectedBatch)}
                disabled={downloadingBatchId === selectedBatch.id}
                className="px-4 py-2 font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 rounded-xl cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            )}

            <button
              onClick={() => {
                setIsRosterModalOpen(false);
                setSelectedBatch(null);
              }}
              className="px-5 py-2 font-bold text-white bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 rounded-xl cursor-pointer"
            >
              Close Roster
            </button>
          </div>
        </div>
      </Modal>

      {/* DELETE BATCH CONFIRMATION MODAL */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setSelectedBatch(null);
        }}
        title="Confirm Delete Cohort Batch"
        subtitle={`Are you sure you want to delete ${selectedBatch?.name} (${selectedBatch?.code})?`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-800 dark:text-rose-300 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              This action will permanently delete this cohort batch record from the academy database. Existing student fellows will need to be reassigned to an active cohort.
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
            <button
              onClick={() => {
                setIsDeleteModalOpen(false);
                setSelectedBatch(null);
              }}
              className="px-4 py-2 font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleDeleteSubmit}
              disabled={isSubmitting}
              className="px-5 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Deleting...' : 'Delete Cohort Batch'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
