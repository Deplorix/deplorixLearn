import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { Meeting } from '../../types/index.ts';
import { Modal } from '../../components/common/Modal.tsx';
import { formatExactDateTime, formatScheduledSlot, getTomorrowYmd } from '../../utils/dateTime.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  Video,
  Calendar,
  Clock,
  Plus,
  CheckCircle2,
  XCircle,
  CalendarClock,
  AlertCircle,
  Check,
  UserCheck,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';

type MeetingFilterTab = 'ACTIVE' | 'PENDING' | 'HISTORY';

function getStatusDisplay(status?: string) {
  switch ((status || '').toUpperCase()) {
    case 'PENDING_APPROVAL':
      return {
        label: 'Pending Mentor Confirmation',
        color: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'CONFIRMED':
      return {
        label: 'Confirmed',
        color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'RESCHEDULED':
      return {
        label: 'Rescheduled',
        color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      };
    case 'COMPLETED':
      return {
        label: 'Completed',
        color: 'bg-slate-100 text-slate-700 border-slate-200',
      };
    case 'DECLINED':
      return {
        label: 'Declined',
        color: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'CANCELLED':
      return {
        label: 'Cancelled',
        color: 'bg-slate-100 text-slate-500 border-slate-200',
      };
    default:
      return {
        label: status || 'Scheduled',
        color: 'bg-purple-50 text-purple-700 border-purple-200',
      };
  }
}

export const StudentMeetingsPage: React.FC = () => {
  const { user, roleData } = useAuth();
  const isStaff = user?.role === 'MENTOR' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [mentorsRoster, setMentorsRoster] = useState<Array<{ id: string; name: string; title?: string }>>([]);
  const [studentsRoster, setStudentsRoster] = useState<Array<{ id: string; name: string; course: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<MeetingFilterTab>(isStaff ? 'PENDING' : 'ACTIVE');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Booking modal state
  const [isScheduleModal, setIsScheduleModal] = useState(false);
  const [topic, setTopic] = useState('');
  const [agendaNotes, setAgendaNotes] = useState('');
  const [date, setDate] = useState(getTomorrowYmd());
  const [time, setTime] = useState('17:00');
  const [duration, setDuration] = useState('45 mins');
  const [mode, setMode] = useState<'VIDEO_CALL' | 'IN_PERSON' | 'AUDIO_REVIEW'>('VIDEO_CALL');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedMentorId, setSelectedMentorId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Mentor/Admin action modal (Confirm / Reschedule / Decline)
  const [actionMeeting, setActionMeeting] = useState<Meeting | null>(null);
  const [actionMode, setActionMode] = useState<'CONFIRM' | 'RESCHEDULE' | 'DECLINE'>('CONFIRM');
  const [actionDate, setActionDate] = useState(getTomorrowYmd());
  const [actionTime, setActionTime] = useState('17:00');
  const [actionMeetLink, setActionMeetLink] = useState('');
  const [actionNote, setActionNote] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchMeetings = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [mtgData, mentorsData, stuData] = await Promise.all([
        api.getMeetings().catch(() => []),
        api.getMentors().catch(() => []),
        isStaff ? api.getStudents().catch(() => []) : Promise.resolve([]),
      ]);

      setMeetings(Array.isArray(mtgData) ? mtgData : []);

      if (Array.isArray(mentorsData)) {
        const mappedMentors = mentorsData.map((m: any) => ({
          id: m.user_id || m.id,
          name: m.name,
          title: m.specialization || m.designation || 'Faculty Mentor',
        }));
        setMentorsRoster(mappedMentors);
        if (!selectedMentorId && mappedMentors.length > 0) {
          const assignedId = roleData?.mentor_id;
          const matchedAssigned = mappedMentors.find((m) => m.id === assignedId);
          setSelectedMentorId(matchedAssigned?.id || mappedMentors[0].id);
        }
      }

      if (Array.isArray(stuData)) {
        const mappedStudents = stuData.map((s: any) => ({
          id: s.user_id || s.id,
          name: s.name,
          course: s.course_title || 'Enrolled Track',
        }));
        setStudentsRoster(mappedStudents);
        if (mappedStudents.length > 0 && !selectedStudentId) {
          setSelectedStudentId(mappedStudents[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load appointments:', err);
      setMeetings([]);
    } finally {
      setIsLoading(false);
    }
  }, [isStaff, roleData?.mentor_id]);

  useEffect(() => {
    fetchMeetings(false);

    const handleRealtime = (evt: Event) => {
      const detail = (evt as CustomEvent).detail;
      if (detail?.entity === 'MEETING') {
        fetchMeetings(true);
      }
    };
    window.addEventListener('dlx:realtime', handleRealtime);
    return () => window.removeEventListener('dlx:realtime', handleRealtime);
  }, [fetchMeetings]);

  const handleOpenBookingModal = () => {
    setTopic('');
    setAgendaNotes('');
    setDate(getTomorrowYmd());
    setTime('17:00');
    setDuration('45 mins');
    setMode('VIDEO_CALL');
    setFormError(null);
    setIsScheduleModal(true);
  };

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!topic.trim()) {
      setFormError('Please enter your appointment topic or question.');
      return;
    }

    const targetStudent = studentsRoster.find((s) => s.id === selectedStudentId);
    const targetMentor = mentorsRoster.find((m) => m.id === selectedMentorId);
    if (!isStaff && !targetMentor) {
      setFormError('Please select a valid mentor before booking.');
      return;
    }
    if (isStaff && !targetStudent) {
      setFormError('Please select a valid student before scheduling.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.scheduleMeeting({
        attendee_id: isStaff ? selectedStudentId : targetMentor?.id,
        attendee_name: isStaff ? targetStudent?.name : targetMentor?.name,
        mentor_id: !isStaff ? targetMentor?.id : user?.id,
        mentor_name: !isStaff ? targetMentor?.name : user?.name,
        student_id: isStaff ? selectedStudentId : user?.id,
        topic: topic.trim(),
        notes: agendaNotes.trim() || undefined,
        date,
        time,
        duration,
        mode,
      });

      await fetchMeetings();
      setIsScheduleModal(false);
      showToast(
        'success',
        isStaff
          ? `Confirmed 1-on-1 session scheduled with ${targetStudent?.name || 'student'}.`
          : `Request sent to ${targetMentor?.name || 'your mentor'} for ${formatScheduledSlot(date, time)}. It will appear in their Pending Confirmation queue.`
      );
    } catch (err: any) {
      setFormError(err?.message || 'Unable to book appointment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenActionModal = (m: Meeting, nextMode: 'CONFIRM' | 'RESCHEDULE' | 'DECLINE') => {
    setActionMeeting(m);
    setActionMode(nextMode);
    setActionDate(m.date || getTomorrowYmd());
    setActionTime(/^\d{2}:\d{2}/.test(m.time || '') ? m.time.slice(0, 5) : '17:00');
    setActionMeetLink(m.meeting_link || '');
    setActionNote('');
  };

  const handleSubmitAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionMeeting) return;
    setIsUpdating(true);
    try {
      await api.updateMeeting(actionMeeting.id, {
        action: actionMode,
        date: actionMode === 'RESCHEDULE' ? actionDate : undefined,
        time: actionMode === 'RESCHEDULE' ? actionTime : undefined,
        meeting_link: actionMeetLink.trim() || undefined,
        decision_note: actionNote.trim() || undefined,
      });
      await fetchMeetings();
      setActionMeeting(null);
      showToast(
        'success',
        actionMode === 'CONFIRM'
          ? 'Appointment confirmed and student notified with exact time.'
          : actionMode === 'RESCHEDULE'
          ? 'Appointment rescheduled and student notified.'
          : 'Appointment request declined.'
      );
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to update appointment.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleQuickStatusUpdate = async (m: Meeting, action: 'CANCEL' | 'COMPLETE') => {
    try {
      await api.updateMeeting(m.id, { action });
      await fetchMeetings();
      showToast(
        'success',
        action === 'COMPLETE' ? 'Appointment marked completed.' : 'Appointment cancelled.'
      );
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to update appointment status.');
    }
  };

  const filteredMeetings = meetings.filter((m) => {
    const s = (m.status || '').toUpperCase();
    if (activeTab === 'PENDING') return s === 'PENDING_APPROVAL';
    if (activeTab === 'HISTORY') return s === 'COMPLETED' || s === 'DECLINED' || s === 'CANCELLED';
    return s === 'CONFIRMED' || s === 'RESCHEDULED' || s === 'PENDING_APPROVAL';
  });

  const pendingCount = meetings.filter((m) => m.status === 'PENDING_APPROVAL').length;
  const activeCount = meetings.filter((m) =>
    ['PENDING_APPROVAL', 'CONFIRMED', 'RESCHEDULED'].includes(m.status || '')
  ).length;
  const historyCount = meetings.filter((m) =>
    ['COMPLETED', 'DECLINED', 'CANCELLED'].includes(m.status || '')
  ).length;

  if (isLoading) {
    return (
      <LoadingProgressScreen
        title="Loading Mentor Appointments"
        subtitle="Syncing scheduled 1-on-1 mentorship slots..."
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {feedback && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-xs font-bold cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Header */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <CalendarClock className="w-3.5 h-3.5" />
            <span>1-on-1 Mentor Appointment System</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {isStaff ? 'Mentor Appointment Requests & Office Hours' : 'Book & Manage Mentor Appointments'}
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            {isStaff
              ? 'Review student appointment requests with exact dates & times, confirm or reschedule slots, and launch 1-on-1 mentoring calls.'
              : 'Request a 1-on-1 appointment with your mentor before meeting for code reviews, doubt clearing, capstone guidance, or career readiness.'}
          </p>
        </div>

        <button
          onClick={handleOpenBookingModal}
          className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-xs flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{isStaff ? 'Schedule 1-on-1 Session' : 'Book Mentor Appointment'}</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200/80 shadow-2xs">
        {isStaff && (
          <button
            type="button"
            onClick={() => setActiveTab('PENDING')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'PENDING'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Pending Confirmation ({pendingCount})
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('ACTIVE')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'ACTIVE'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Upcoming &amp; Active ({activeCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('HISTORY')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'HISTORY'
              ? 'bg-slate-800 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Past &amp; Closed ({historyCount})
        </button>
      </div>

      {/* Appointments List */}
      <div className="grid grid-cols-1 gap-4">
        {filteredMeetings.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-slate-100 shadow-sm space-y-2">
            <CalendarClock className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">
              {activeTab === 'PENDING'
                ? 'No Pending Appointment Requests'
                : 'No Appointments in This View'}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {isStaff
                ? 'When students book a mentor appointment, it appears here for confirmation or rescheduling.'
                : 'Click "Book Mentor Appointment" above to pick your mentor, exact date, time, and discussion topic.'}
            </p>
          </div>
        ) : (
          filteredMeetings.map((m) => {
            const statusMeta = getStatusDisplay(m.status);
            const exactSlot = formatScheduledSlot(m.date, m.time, m.scheduled_at);
            const counterpartName = isStaff
              ? m.student_name || m.attendee_name || 'Student'
              : m.mentor_name || m.host_name || 'Faculty Mentor';
            const canJoin = m.status === 'CONFIRMED' || m.status === 'RESCHEDULED';
            const canActOnPending = isStaff && m.status === 'PENDING_APPROVAL';
            const isOpenActive = ['PENDING_APPROVAL', 'CONFIRMED', 'RESCHEDULED'].includes(m.status || '');

            return (
              <div
                key={m.id}
                className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-purple-200 transition-all"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`px-2.5 py-0.5 rounded-lg border font-bold ${statusMeta.color}`}>
                      {statusMeta.label}
                    </span>
                    <span className="font-semibold text-purple-700">
                      {m.duration} · {(m.mode || 'VIDEO_CALL').replace('_', ' ')}
                    </span>
                    <span className="text-slate-500 font-medium inline-flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-purple-600" />
                      <span>With {counterpartName}</span>
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold text-slate-900">{m.topic}</h3>

                  {(m.notes || m.agenda_notes) && (
                    <p className="text-xs text-slate-600 leading-relaxed">{m.notes || m.agenda_notes}</p>
                  )}

                  {m.decision_note && (
                    <p className="text-xs text-indigo-700 bg-indigo-50/70 px-3 py-1.5 rounded-xl border border-indigo-100">
                      Mentor Note: {m.decision_note}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-medium pt-0.5 tabular-nums">
                    <span className="flex items-center gap-1 text-slate-800 font-semibold">
                      <Calendar className="w-3.5 h-3.5 text-purple-600" />
                      <span>Slot: {exactSlot}</span>
                    </span>
                    {m.created_at && (
                      <>
                        <span>·</span>
                        <span className="text-[11px] text-slate-400">
                          Requested: {formatExactDateTime(m.created_at)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canActOnPending && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenActionModal(m, 'CONFIRM')}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve &amp; Confirm</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenActionModal(m, 'RESCHEDULE')}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Reschedule</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenActionModal(m, 'DECLINE')}
                        className="px-3 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                    </>
                  )}

                  {isStaff && (m.status === 'CONFIRMED' || m.status === 'RESCHEDULED') && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenActionModal(m, 'RESCHEDULE')}
                        className="px-3 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickStatusUpdate(m, 'COMPLETE')}
                        className="px-3 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Mark Complete
                      </button>
                    </>
                  )}

                  {canJoin && m.meeting_link && (
                    <a
                      href={m.meeting_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 shrink-0 shadow-xs whitespace-nowrap"
                    >
                      <Video className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Join Meeting</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  {!isStaff && isOpenActive && (
                    <button
                      type="button"
                      onClick={() => handleQuickStatusUpdate(m, 'CANCEL')}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Cancel Request
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Book / Request Appointment Modal */}
      <Modal
        isOpen={isScheduleModal}
        onClose={() => setIsScheduleModal(false)}
        title={isStaff ? 'Schedule Confirmed 1-on-1 Session' : 'Book Mentor Appointment'}
        subtitle="Select your mentor, exact date & time, mode, and what you want to discuss."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSchedule} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {isStaff ? (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Select Student (1-on-1)
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none font-semibold [color-scheme:light]"
              >
                {studentsRoster.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.course})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Select Mentor</label>
              <select
                value={selectedMentorId}
                onChange={(e) => setSelectedMentorId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-purple-50/60 border border-purple-200 rounded-xl text-purple-900 font-semibold focus:outline-none [color-scheme:light]"
                required
              >
                {mentorsRoster.length === 0 ? (
                  <option value="">Assigned Academy Mentor</option>
                ) : (
                  mentorsRoster.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.title ? `— ${m.title}` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Appointment Topic</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
              placeholder="e.g. Project Architecture Review, Code Debugging, Career Guidance"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="block font-semibold text-slate-700 mb-1">Exact Date</label>
              <input
                type="date"
                value={date}
                min={getTomorrowYmd().slice(0, 10)}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none [color-scheme:light]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Exact Time</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none [color-scheme:light]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Duration</label>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none font-semibold [color-scheme:light]"
              >
                <option value="30 mins">30 mins</option>
                <option value="45 mins">45 mins</option>
                <option value="60 mins">60 mins</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none font-semibold [color-scheme:light]"
              >
                <option value="VIDEO_CALL">Video Call</option>
                <option value="IN_PERSON">In-Person</option>
                <option value="AUDIO_REVIEW">Audio Review</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Discussion Agenda / Questions (Optional)
            </label>
            <textarea
              rows={3}
              value={agendaNotes}
              onChange={(e) => setAgendaNotes(e.target.value)}
              placeholder="Share context or specific questions so your mentor prepares ahead..."
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-500 focus:bg-white focus:outline-none resize-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsScheduleModal(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl cursor-pointer whitespace-nowrap"
            >
              {isSubmitting
                ? 'Submitting...'
                : isStaff
                ? 'Confirm 1-on-1 Slot'
                : 'Request Appointment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Mentor / Admin Appointment Decision Modal */}
      <Modal
        isOpen={Boolean(actionMeeting)}
        onClose={() => setActionMeeting(null)}
        title={
          actionMode === 'CONFIRM'
            ? 'Approve & Confirm Appointment'
            : actionMode === 'RESCHEDULE'
            ? 'Reschedule Appointment'
            : 'Decline Appointment Request'
        }
        subtitle={
          actionMeeting
            ? `${actionMeeting.student_name || 'Student'} · ${actionMeeting.topic}`
            : ''
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmitAction} className="space-y-4 text-xs">
          {actionMode === 'RESCHEDULE' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Exact Date</label>
                <input
                  type="date"
                  value={actionDate}
                  onChange={(e) => setActionDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none [color-scheme:light]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Exact Time</label>
                <input
                  type="time"
                  value={actionTime}
                  onChange={(e) => setActionTime(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none [color-scheme:light]"
                />
              </div>
            </div>
          )}

          {actionMode !== 'DECLINE' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Meeting Link (Optional — uses default Meet room if empty)
              </label>
              <input
                type="url"
                value={actionMeetLink}
                onChange={(e) => setActionMeetLink(e.target.value)}
                placeholder="https://meet.google.com/..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px] text-slate-900 placeholder:text-slate-500 focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {actionMode === 'DECLINE' ? 'Reason for Declining' : 'Note for Student (Optional)'}
            </label>
            <textarea
              rows={2}
              value={actionNote}
              onChange={(e) => setActionNote(e.target.value)}
              required={actionMode === 'DECLINE'}
              placeholder={
                actionMode === 'DECLINE'
                  ? 'Suggest another available day/time...'
                  : 'e.g. Please bring your GitHub PR link ready.'
              }
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-500 focus:bg-white focus:outline-none resize-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setActionMeeting(null)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdating}
              className={`px-5 py-2 font-bold text-white rounded-xl cursor-pointer whitespace-nowrap ${
                actionMode === 'DECLINE'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-purple-600 hover:bg-purple-700'
              }`}
            >
              {isUpdating
                ? 'Saving...'
                : actionMode === 'CONFIRM'
                ? 'Confirm Appointment'
                : actionMode === 'RESCHEDULE'
                ? 'Confirm New Slot'
                : 'Decline Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
export default StudentMeetingsPage;
