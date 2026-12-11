import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { CircularProgress } from '../../components/common/CircularProgress.tsx';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { DeploriXVideoPlayer } from '../../components/common/DeploriXVideoPlayer.tsx';
import { AttendanceSessionTracker } from '../../components/AttendanceSessionTracker.tsx';
import { AttendanceRequestModal } from '../../components/AttendanceRequestModal.tsx';
import { StudentLedger } from './components/StudentLedger.tsx';
import { formatExactDate, formatExactDateTime, formatScheduledSlot } from '../../utils/dateTime.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  CalendarCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  FileText,
  ShieldCheck,
  Play,
  Video,
} from 'lucide-react';

export const AttendancePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'ATTENDANCE' | 'LEDGER'>('ATTENDANCE');
  const [attendance, setAttendance] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [regularizationRequests, setRegularizationRequests] = useState<any[]>([]);
  const [morningStatus, setMorningStatus] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [playingClass, setPlayingClass] = useState<any | null>(null);

  useEffect(() => {
    fetchAttendanceData();

    const handleRealtimeRefresh = (evt: Event) => {
      const detail = (evt as CustomEvent).detail;
      if (detail?.entity === 'CLASS' || detail?.entity === 'ATTENDANCE') {
        fetchAttendanceData();
      }
    };
    window.addEventListener('dlx:realtime', handleRealtimeRefresh);
    return () => window.removeEventListener('dlx:realtime', handleRealtimeRefresh);
  }, []);

  const fetchAttendanceData = async () => {
    setIsLoading(true);
    try {
      const [attData, classData, reqData, checkInStatus] = await Promise.all([
        api.getAttendance().catch(() => []),
        api.getClasses().catch(() => []),
        api.getAttendanceRequests().catch(() => []),
        api.getMorningCheckInStatus().catch(() => null),
      ]);
      setAttendance(Array.isArray(attData) ? attData : []);
      setClasses(Array.isArray(classData) ? classData : []);
      setRegularizationRequests(Array.isArray(reqData) ? reqData : []);
      setMorningStatus(checkInStatus);
    } catch (err) {
      console.error('Failed to load attendance data:', err);
      setAttendance([]);
      setClasses([]);
      setRegularizationRequests([]);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <LoadingProgressScreen
        title="Loading Attendance & Class Schedule"
        subtitle="Syncing morning check-ins, live Drive/YouTube classes & calendar..."
      />
    );
  }

  const presentCount = attendance.filter((a) => a.status === 'PRESENT').length;
  const lateCount = attendance.filter((a) => a.status === 'LATE').length;
  const absentCount = attendance.filter((a) => a.status === 'ABSENT').length;
  const totalRecorded = attendance.length;
  const rate =
    totalRecorded > 0 ? Math.round(((presentCount + lateCount * 0.8) / totalRecorded) * 100) : 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* View Switcher Tabs */}
      <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200/80 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab('ATTENDANCE')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'ATTENDANCE'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Live Classes, Attendance &amp; Regularization
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('LEDGER')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'LEDGER'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Official Academics Ledger &amp; PDF Audit</span>
        </button>
      </div>

      {activeTab === 'LEDGER' ? (
        <StudentLedger />
      ) : (
        <>
          {/* Real-Time Session Tracker */}
          <AttendanceSessionTracker />

          {/* Top Banner */}
          <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold mb-2">
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>Attendance Records &amp; In-App Classes</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Class Participation &amp; Lecture Classroom
              </h1>
              <p className="text-xs text-slate-500 mt-1 max-w-lg">
                Watch scheduled lecture recordings inside the DeploriX Learn Player, verify exact session dates and times, and track your institutional attendance.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <button
                onClick={() => setIsRequestModalOpen(true)}
                className="px-5 py-3 rounded-2xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Apply Regularization</span>
              </button>

              <div className="flex items-center gap-5 p-4 rounded-3xl bg-slate-50 border border-slate-100">
                <CircularProgress value={rate} size={80} strokeWidth={7} color="#10B981" />
                <div className="text-xs space-y-1">
                  <div className="flex items-center gap-2 text-emerald-700 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{presentCount} Present</span>
                  </div>
                  <div className="flex items-center gap-2 text-amber-700 font-bold">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{lateCount} Late</span>
                  </div>
                  <div className="flex items-center gap-2 text-rose-700 font-bold">
                    <XCircle className="w-3.5 h-3.5" />
                    <span>{absentCount} Absent</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Automated Morning Check-In & 90-Day Report Summary */}
          <div className="bg-slate-900 text-white rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-400">
                <Clock className="w-3.5 h-3.5" />
                <span>Automated Morning Check-In ({morningStatus?.schedule || 'Daily 09:00 AM IST'})</span>
              </div>
              <p className="text-xs text-slate-300 max-w-2xl">
                Every morning inside your 90-day residency window, students who have not logged in are recorded as{' '}
                <strong className="text-rose-300">Absent</strong> in your 90-day progress report. Signing in later the same day upgrades today&apos;s mark to{' '}
                <strong className="text-emerald-300">Present</strong>.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs shrink-0 bg-slate-800/80 px-4 py-2.5 rounded-2xl border border-slate-700">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Today&apos;s Date</span>
                <span className="font-mono font-bold text-white">{morningStatus?.today_ist || new Date().toISOString().split('T')[0]}</span>
              </div>
              <div className="h-6 w-px bg-slate-700" />
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Absences Logged</span>
                <span className="font-mono font-bold text-rose-300">{absentCount} Days</span>
              </div>
            </div>
          </div>

          {/* Class Schedule & In-App Video Classroom */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-purple-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Scheduled Classes &amp; Recorded Lecture Stream
                </h3>
              </div>
              <span className="text-xs text-slate-400 font-medium tabular-nums">
                {classes.length} {classes.length === 1 ? 'Class' : 'Classes'}
              </span>
            </div>

            {classes.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-50/70 border border-slate-100 text-xs text-slate-500">
                No classes scheduled for your course yet. New live or recorded YouTube sessions added by Admin or Mentor will appear here automatically.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {classes.map((cls) => {
                  const att = attendance.find((a) => a.class_id === cls.id);
                  const status = att?.status || (cls.status === 'COMPLETED' ? 'PRESENT' : 'SCHEDULED');
                  const videoStreamUrl = cls.youtube_url || cls.video_url;
                  const exactSlot = formatScheduledSlot(cls.date, cls.time, cls.scheduled_at);

                  return (
                    <div
                      key={cls.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{cls.topic}</span>
                          {cls.course_title && (
                            <span className="text-[11px] font-semibold text-purple-700">
                              · {cls.course_title}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500 font-medium tabular-nums flex flex-wrap items-center gap-2">
                          <span>{exactSlot}</span>
                          <span>·</span>
                          <span>Instructor: {cls.mentor_name || 'Faculty Mentor'}</span>
                        </div>
                        {att?.remark && (
                          <span className="block text-[11px] text-amber-600 font-medium">
                            Note: {att.remark}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {videoStreamUrl && (
                          <button
                            type="button"
                            onClick={() => setPlayingClass(cls)}
                            className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5 fill-white" />
                            <span>Watch in DeploriX Player</span>
                          </button>
                        )}
                        <StatusBadge status={status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Daily Login & Missed-Day Absent Log (Calculated from Join Date) */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Daily Portal Login &amp; Absence Ledger
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                Monday–Friday study days count from your join date · Saturdays &amp; Sundays are excluded
              </span>
            </div>

            {attendance.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-slate-50/60 border border-slate-100 text-xs text-slate-500">
                Daily attendance records will appear here starting from your join date.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs max-h-80 overflow-y-auto pr-1">
                {attendance.map((rec, idx) => (
                  <div
                    key={`${rec.class_id || 'day'}_${rec.date}_${idx}`}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 tabular-nums">
                          {formatExactDate(rec.date)}
                        </span>
                        <span className="text-[11px] font-semibold text-purple-700">
                          · {rec.session_label || (rec.is_portal_login ? 'Daily Portal Attendance' : 'Class Session')}
                        </span>
                      </div>
                      {rec.remark && (
                        <p className={`text-[11px] ${rec.status === 'ABSENT' ? 'text-rose-600' : 'text-slate-500'}`}>
                          {rec.remark}
                        </p>
                      )}
                    </div>
                    <StatusBadge status={rec.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Regularization Requests Section */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  My Attendance Regularization Requests
                </h3>
              </div>
              <span className="text-xs text-slate-400 font-medium">
                {regularizationRequests.length} Submitted
              </span>
            </div>

            {regularizationRequests.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-slate-50/60 border border-slate-100 text-xs text-slate-500">
                No pending or past attendance change requests. Click &quot;Apply Regularization&quot; if you missed a session due to legitimate circumstances.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {regularizationRequests.map((req) => (
                  <div
                    key={req.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 tabular-nums">
                        <span className="font-bold text-slate-900">{req.session_type}</span>
                        <span className="text-[11px] text-purple-700 font-semibold">
                          · {formatExactDate(req.date)}
                        </span>
                        {req.created_at && (
                          <span className="text-[11px] text-slate-400">
                            · Submitted {formatExactDateTime(req.created_at)}
                          </span>
                        )}
                        <span className="text-[10px] font-bold uppercase text-slate-500">
                          · Req: {req.requested_status}
                        </span>
                      </div>
                      <p className="text-slate-600 text-[11px]">Reason: {req.reason}</p>
                      {req.reviewer_remark && (
                        <div className="text-[11px] text-emerald-800 bg-emerald-50/70 p-2 rounded-xl border border-emerald-100 flex items-center gap-1.5 mt-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>
                            Reviewed by {req.reviewed_by}: &quot;{req.reviewer_remark}&quot;
                          </span>
                        </div>
                      )}
                    </div>

                    <StatusBadge status={req.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* In-App Branded Video Classroom Modal */}
      <Modal
        isOpen={Boolean(playingClass)}
        onClose={() => setPlayingClass(null)}
        title={playingClass?.topic || 'DeploriX Class Lecture'}
        subtitle={
          playingClass
            ? `${playingClass.course_title || 'Course Session'} · ${formatScheduledSlot(
                playingClass.date,
                playingClass.time,
                playingClass.scheduled_at
              )}`
            : ''
        }
        maxWidth="max-w-4xl"
      >
        {playingClass && (
          <DeploriXVideoPlayer
            title={playingClass.topic}
            videoUrl={playingClass.youtube_url || playingClass.video_url}
            courseTitle={playingClass.course_title}
            mentorName={playingClass.mentor_name}
            duration={playingClass.duration || '60m'}
            scheduledDate={playingClass.date}
            scheduledTime={playingClass.time}
            publishedAt={playingClass.created_at}
          />
        )}
      </Modal>

      {/* Regularization Application Modal */}
      <AttendanceRequestModal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        onSubmitted={fetchAttendanceData}
      />
    </div>
  );
};
