import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { formatScheduledSlot } from '../../utils/dateTime.ts';
import { fallbackMentorDashboard } from '../../data/fallbackData.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  Users,
  CalendarCheck,
  FileCheck2,
  AlertTriangle,
  Video,
  MessageSquare,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Clock,
  FolderGit2,
  Calendar,
  BookOpen,
} from 'lucide-react';

interface MentorDashboardProps {
  onNavigate: (path: string) => void;
}

export const MentorDashboard: React.FC<MentorDashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    setIsLoading(true);
    try {
      const res = await api.getDashboard('MENTOR').catch(() => null);
      setData(res || fallbackMentorDashboard);
    } catch (err) {
      console.error('Failed to load mentor dashboard, using fallback:', err);
      setData(fallbackMentorDashboard);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading || !data) {
    return (
      <LoadingProgressScreen
        title="Loading Faculty Dashboard"
        subtitle="Syncing assigned cohorts, pending reviews & live sessions..."
      />
    );
  }

  const {
    mentor,
    assignedBatches,
    studentsCount,
    students,
    todayClasses,
    pendingProjectReviews,
    pendingAssignmentReviews,
    atRiskStudents,
    upcomingMeetings,
    unreadMessagesCount,
  } = data;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Mentor Welcome Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 text-center md:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Faculty Command Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Welcome, <span className="text-purple-600">{user?.name}</span>
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Principal Architect & Faculty Mentor · 1-on-1 Individual Mentorship Tracking
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => onNavigate('/mentor/materials')}
            className="px-4 py-3 rounded-2xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-all flex items-center gap-2 cursor-pointer shadow-xs"
            title="Upload or link course materials (PDFs, slide decks) for your students"
          >
            <FolderGit2 className="w-4 h-4 text-purple-600" />
            <span>Course Materials Repository</span>
          </button>
          <button
            onClick={() => onNavigate('/mentor/reviews')}
            className="px-5 py-3 rounded-2xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/25 transition-all flex items-center gap-2 cursor-pointer"
          >
            <span>Review Queue ({(pendingProjectReviews?.length || 0) + (pendingAssignmentReviews?.length || 0)})</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div
          onClick={() => onNavigate('/mentor/students')}
          className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Assigned Students</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 tabular-nums">{studentsCount || 0}</span>
            <span className="text-xs text-purple-600 font-semibold">Individual Mentorship</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('/mentor/reviews')}
          className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pending Reviews</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-600 tabular-nums">
              {(pendingProjectReviews?.length || 0) + (pendingAssignmentReviews?.length || 0)}
            </span>
            <span className="text-xs text-amber-600 font-semibold">Awaiting Code Review</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('/mentor/students?filter=risk')}
          className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">At-Risk Students</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-rose-600 tabular-nums">{atRiskStudents?.length || 0}</span>
            <span className="text-xs text-rose-600 font-semibold">Needs Follow-up</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('/mentor/classes')}
          className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Sessions Scheduled</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-600 tabular-nums">{todayClasses?.length || 0}</span>
            <span className="text-xs text-emerald-600 font-semibold">1-on-1 & Live</span>
          </div>
        </div>
      </div>

      {/* Assigned Study Plan Batches (Auto-Bound) */}
      {Array.isArray(assignedBatches) && assignedBatches.length > 0 && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-purple-600" />
              <span>Bound Study Plan Batches ({assignedBatches.length})</span>
            </h3>
            <span className="text-[11px] font-semibold text-slate-500">
              Automatically synced with student study plans
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {assignedBatches.map((bat: any) => (
              <div
                key={bat.id}
                onClick={() => onNavigate('/mentor/students')}
                className="p-4 rounded-2xl bg-slate-50 hover:bg-purple-50/60 border border-slate-200/80 hover:border-purple-200 transition-all cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded">
                    {bat.code}
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700">
                    {bat.students_count ?? (bat.student_ids?.length || 0)} Students
                  </span>
                </div>
                <h4 className="text-xs font-extrabold text-slate-900 line-clamp-1">{bat.name}</h4>
                <p className="text-[11px] text-slate-600 line-clamp-1">{bat.course_title}</p>
                {bat.schedule_timing && (
                  <p className="text-[10px] text-slate-400 font-medium">{bat.schedule_timing}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Grid: Student Roster & Live Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Student Roster Overview */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Bound Study Plan Students</h3>
            <button
              onClick={() => onNavigate('/mentor/students')}
              className="text-xs font-semibold text-purple-600 hover:text-purple-700 flex items-center gap-1"
            >
              <span>View Full Roster</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {(!students || students.length === 0) ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No students assigned yet. Once Super Admin issues student credentials, your assigned learners will appear here for individual tracking.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {students.map((stu: any) => {
                const isAtRisk = (stu.attendance_percentage ?? 0) < 75 || (stu.course_progress ?? 0) < 40;
                return (
                  <div
                    key={stu.id}
                    onClick={() => onNavigate(`/mentor/students/${stu.id}`)}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 p-2 rounded-2xl transition-all cursor-pointer"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{stu.name || stu.deplorix_id}</span>
                        <span className="font-mono text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                          {stu.deplorix_id}
                        </span>
                        {isAtRisk && (
                          <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> Risk
                          </span>
                        )}
                      </div>
                      <p className="text-slate-500 text-[11px]">
                        {stu.course_name || stu.college || 'Study Plan Track'}
                        {stu.batch_code ? ` · ${stu.batch_code}` : ''}
                        {typeof stu.absent_days_count === 'number' && stu.absent_days_count > 0
                          ? ` · ${stu.absent_days_count} Absent Days`
                          : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-6">
                      <div className="text-right w-24">
                        <span className="text-[10px] text-slate-400 block">Progress</span>
                        <span className="font-bold text-slate-800 tabular-nums">{stu.course_progress ?? 0}%</span>
                      </div>
                      <div className="text-right w-24">
                        <span className="text-[10px] text-slate-400 block">Attendance</span>
                        <span className="font-bold text-slate-800 tabular-nums">{stu.attendance_percentage ?? 0}%</span>
                      </div>
                      <StatusBadge status={stu.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Col: Today's Class & Pending Reviews */}
        <div className="space-y-6">
          {/* Today's Lecture */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
              Scheduled Sessions
            </span>
            {todayClasses && todayClasses.length > 0 ? (
              <div>
                <span className="text-xs font-bold text-purple-700 block mb-1 tabular-nums">
                  {formatScheduledSlot(todayClasses[0].date, todayClasses[0].time, todayClasses[0].created_at)}
                </span>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">
                  {todayClasses[0].topic || todayClasses[0].title}
                </h4>
                <p className="text-xs text-slate-500 mt-1">{studentsCount || 0} Mentored Students</p>
              </div>
            ) : (
              <div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">No live sessions scheduled today</h4>
                <p className="text-xs text-slate-500 mt-1">Schedule a 1-on-1 check-in or track session from Live Classes.</p>
              </div>
            )}

            <div className="pt-2 flex gap-2">
              <button
                onClick={() => onNavigate('/mentor/classes')}
                className="flex-1 py-2.5 px-3 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 text-center flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Video className="w-3.5 h-3.5 text-emerald-400" />
                <span>Manage Classes</span>
              </button>
              <button
                onClick={() => onNavigate('/mentor/meetings')}
                className="py-2.5 px-3 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 cursor-pointer whitespace-nowrap"
              >
                Appointments
              </button>
            </div>
          </div>

          {/* Mentor Appointments Queue */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                1-on-1 Appointments
              </span>
              <button
                onClick={() => onNavigate('/mentor/meetings')}
                className="text-[11px] font-bold text-purple-600 hover:text-purple-700 cursor-pointer"
              >
                Open Desk
              </button>
            </div>

            {upcomingMeetings && upcomingMeetings.length > 0 ? (
              <div className="space-y-2.5">
                {upcomingMeetings.slice(0, 3).map((appt: any) => (
                  <div
                    key={appt.id}
                    onClick={() => onNavigate('/mentor/meetings')}
                    className="p-3 rounded-2xl bg-slate-50 hover:bg-purple-50/60 border border-slate-100 text-xs space-y-1 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 line-clamp-1">{appt.student_name || appt.attendee_name || appt.title}</span>
                      <StatusBadge status={appt.status} />
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-1">{appt.topic || appt.title}</p>
                    <p className="text-[11px] font-semibold text-purple-700 tabular-nums flex items-center gap-1">
                      <Calendar className="w-3 h-3 shrink-0" />
                      <span>{formatScheduledSlot(appt.date, appt.time, appt.updated_at || appt.created_at)}</span>
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No pending or upcoming 1-on-1 student appointments.</p>
            )}
          </div>

          {/* Quick Review Alert */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
              Submissions Requiring Review
            </span>

            {pendingProjectReviews && pendingProjectReviews.length > 0 ? (
              pendingProjectReviews.map((sub: any) => (
                <div
                  key={sub.id}
                  onClick={() => onNavigate('/mentor/reviews')}
                  className="p-3 rounded-2xl bg-amber-50/60 border border-amber-200/60 text-xs space-y-1 cursor-pointer hover:bg-amber-50"
                >
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900">{sub.student_name}</span>
                    <span className="text-[10px] text-amber-700 font-bold uppercase">Project</span>
                  </div>
                  <p className="text-slate-600 line-clamp-1">{sub.project_title}</p>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">All project submissions have been reviewed.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
