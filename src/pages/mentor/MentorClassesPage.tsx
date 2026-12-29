import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { DeploriXVideoPlayer } from '../../components/common/DeploriXVideoPlayer.tsx';
import { formatScheduledSlot, getTodayYmd } from '../../utils/dateTime.ts';
import { isSafeEmbedOrVideoUrl, isValidYouTubeUrl } from '../../utils/youtube.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  CalendarCheck,
  Video,
  Plus,
  Play,
  Edit,
  Trash2,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';

export const MentorClassesPage: React.FC = () => {
  const { user } = useAuth();
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Class Create / Edit Modal
  const [isScheduleModal, setIsScheduleModal] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [meetingType, setMeetingType] = useState<'LECTURE' | 'STUDENT_1ON1'>('LECTURE');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [topic, setTopic] = useState('');
  const [date, setDate] = useState(getTodayYmd());
  const [time, setTime] = useState('19:00');
  const [duration, setDuration] = useState('60 mins');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // In-app Player Modal
  const [playingClass, setPlayingClass] = useState<any | null>(null);

  // Delete confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Attendance marking modal
  const [selectedClass, setSelectedClass] = useState<any>(null);
  const [isAttendanceModal, setIsAttendanceModal] = useState(false);
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'>>({});
  const [isSavingAtt, setIsSavingAtt] = useState(false);

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  useEffect(() => {
    fetchData(false);

    const handleRealtime = (evt: Event) => {
      const detail = (evt as CustomEvent).detail;
      if (detail?.entity === 'CLASS') {
        fetchData(true);
      }
    };
    window.addEventListener('dlx:realtime', handleRealtime);
    return () => window.removeEventListener('dlx:realtime', handleRealtime);
  }, []);

  const fetchData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [clsData, stuData, crsData] = await Promise.all([
        api.getClasses().catch(() => []),
        api.getStudents().catch(() => []),
        api.getCourses().catch(() => []),
      ]);
      setClasses(Array.isArray(clsData) ? clsData : []);
      setStudents(Array.isArray(stuData) ? stuData : []);
      setCourses(Array.isArray(crsData) ? crsData : []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingClassId(null);
    setMeetingType('LECTURE');
    setSelectedStudentId(students[0]?.user_id || students[0]?.id || '');
    setSelectedCourseId(courses[0]?.id || '');
    setTopic('');
    setDate(getTodayYmd());
    setTime('19:00');
    setDuration('60 mins');
    setYoutubeUrl('');
    setMeetingLink('');
    setFormError(null);
    setIsScheduleModal(true);
  };

  const handleOpenEditModal = (cls: any) => {
    setEditingClassId(cls.id);
    setMeetingType('LECTURE');
    setSelectedCourseId(cls.course_id || courses[0]?.id || '');
    setTopic(cls.topic || '');
    setDate(cls.date || getTodayYmd());
    setTime(/^\d{2}:\d{2}/.test(cls.time || '') ? cls.time.slice(0, 5) : '19:00');
    setDuration(cls.duration || '60 mins');
    setYoutubeUrl(cls.youtube_url || cls.video_url || '');
    setMeetingLink(cls.meeting_link || '');
    setFormError(null);
    setIsScheduleModal(true);
  };

  const handleOpenAttendance = (cls: any) => {
    setSelectedClass(cls);
    const initial: Record<string, any> = {};
    students.forEach((s) => {
      initial[s.user_id || s.id] = 'PRESENT';
    });
    setAttendanceRecords(initial);
    setIsAttendanceModal(true);
  };

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass) return;

    setIsSavingAtt(true);
    try {
      const records = students.map((s) => ({
        student_id: s.user_id || s.id,
        student_name: s.name,
        deplorix_id: s.deplorix_id,
        status: attendanceRecords[s.user_id || s.id] || 'PRESENT',
      }));

      await api.markAttendance(selectedClass.id, {
        batch_id: selectedClass.batch_id,
        date: selectedClass.date,
        records,
      });

      await fetchData();
      setIsAttendanceModal(false);
      showFeedback('success', 'Attendance saved and published.');
    } catch (err: any) {
      showFeedback('error', err?.message || 'Failed to save attendance.');
    } finally {
      setIsSavingAtt(false);
    }
  };

  const handleScheduleOrUpdateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!topic.trim()) {
      setFormError('Class topic is required.');
      return;
    }

    const trimmedYoutube = youtubeUrl.trim();
    if (trimmedYoutube && !isSafeEmbedOrVideoUrl(trimmedYoutube)) {
      setFormError('Enter a valid Google Drive link, YouTube link, or Vimeo/MP4 URL.');
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedCourse = courses.find((c) => c.id === selectedCourseId);
      const student =
        students.find((s) => (s.user_id || s.id) === selectedStudentId) || students[0];
      const computedTopic =
        meetingType === 'STUDENT_1ON1' && !editingClassId
          ? `1-on-1 Session: ${student ? student.name : 'Student'} — ${topic.trim()}`
          : topic.trim();

      const payload = {
        course_id: selectedCourseId || undefined,
        course_title: selectedCourse?.title,
        topic: computedTopic,
        date,
        time,
        duration: duration.trim() || '60 mins',
        youtube_url: trimmedYoutube || undefined,
        video_url: trimmedYoutube || undefined,
        meeting_link: meetingLink.trim() || undefined,
      };

      if (editingClassId) {
        await api.updateClass(editingClassId, payload);
        showFeedback('success', 'Class schedule and YouTube video link updated.');
      } else {
        await api.scheduleClass(payload);
        showFeedback('success', 'Class scheduled and real-time notification sent with exact date & time.');
      }

      await fetchData();
      setIsScheduleModal(false);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save class.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClass = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    try {
      await api.deleteClass(id);
      setConfirmDeleteId(null);
      showFeedback('success', 'Scheduled class removed.');
      await fetchData();
    } catch (err: any) {
      showFeedback('error', err?.message || 'Unable to delete class.');
    }
  };

  if (isLoading) {
    return (
      <LoadingProgressScreen
        title="Loading Classes & Video Lectures"
        subtitle="Syncing Google Drive & YouTube sessions for your cohort..."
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

      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>In-App Classroom &amp; Lecture Delivery</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Classes, Video Lectures &amp; Attendance
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Schedule classes with exact date &amp; time and attach Google Drive or YouTube video links. Students stream every lecture strictly inside the DeploriX Learn Player.
          </p>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-xs flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Schedule Class / Video</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {classes.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-slate-100 shadow-sm space-y-2">
            <Video className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">No Classes Scheduled Yet</h3>
            <p className="text-xs text-slate-500">
              Schedule a class with a YouTube link above to publish it to enrolled students with real-time notifications.
            </p>
          </div>
        ) : (
          classes.map((cls) => {
            const videoStreamUrl = cls.youtube_url || cls.video_url;
            const exactSlot = formatScheduledSlot(cls.date, cls.time, cls.scheduled_at);

            return (
              <div
                key={cls.id}
                className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-purple-200 transition-all"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{cls.topic}</span>
                    <StatusBadge status={cls.status} />
                    {cls.course_title && (
                      <span className="text-xs font-semibold text-purple-700 inline-flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>{cls.course_title}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {exactSlot} · {cls.duration || '60 mins'} · Instructor: {cls.mentor_name || user?.name || 'Faculty'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {videoStreamUrl && (
                    <button
                      type="button"
                      onClick={() => setPlayingClass(cls)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Preview in DeploriX Player</span>
                    </button>
                  )}

                  {cls.meeting_link && (
                    <a
                      href={cls.meeting_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Live Meet</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenAttendance(cls)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Mark Attendance
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(cls)}
                    className="p-2 rounded-xl text-slate-500 hover:text-purple-700 hover:bg-purple-50 transition-colors cursor-pointer"
                    title="Edit Class"
                  >
                    <Edit className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteClass(cls.id)}
                    className={`px-2.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      confirmDeleteId === cls.id
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                    }`}
                    title="Delete Class"
                  >
                    {confirmDeleteId === cls.id ? 'Confirm Delete' : <Trash2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create / Edit Class Modal */}
      <Modal
        isOpen={isScheduleModal}
        onClose={() => setIsScheduleModal(false)}
        title={editingClassId ? 'Edit Scheduled Class & Video Link' : 'Schedule Class / Video Lecture'}
        subtitle="Set exact date & time and attach a Google Drive or YouTube video link to stream inside the DeploriX classroom."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleScheduleOrUpdateClass} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {!editingClassId && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Session Scope</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMeetingType('LECTURE')}
                  className={`py-2 px-3 rounded-xl font-bold transition-all text-center cursor-pointer ${
                    meetingType === 'LECTURE'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Course Lecture
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMeetingType('STUDENT_1ON1');
                    if (!selectedStudentId && students.length > 0) {
                      setSelectedStudentId(students[0].user_id || students[0].id);
                    }
                  }}
                  className={`py-2 px-3 rounded-xl font-bold transition-all text-center cursor-pointer ${
                    meetingType === 'STUDENT_1ON1'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  1-on-1 Student Class
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Target Course (Ensures Course Isolation)
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full px-3 py-2 bg-purple-50/60 border border-purple-200 rounded-xl focus:outline-none font-semibold text-purple-900"
            >
              <option value="">All Courses (General)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          {meetingType === 'STUDENT_1ON1' && !editingClassId && (
            <div className="p-3 bg-purple-50/70 border border-purple-100 rounded-2xl space-y-1">
              <label className="block font-bold text-purple-900 mb-1">Select Student</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl focus:outline-none font-medium"
                required
              >
                {students.map((s) => (
                  <option key={s.user_id || s.id} value={s.user_id || s.id}>
                    {s.name} ({s.deplorix_id})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Class Topic / Lecture Title
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
              placeholder="e.g. Day 04: Spring Boot Microservices & API Gateway"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Exact Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Exact Time</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Duration</label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="60 mins"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Google Drive / YouTube Video URL (Streams In-App With DeploriX Branding)
            </label>
            <input
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/.../view or https://www.youtube.com/watch?v=..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px] focus:bg-white focus:outline-none"
            />
            {youtubeUrl.trim() && isSafeEmbedOrVideoUrl(youtubeUrl) && (
              <div className="mt-2">
                <DeploriXVideoPlayer
                  title={topic || 'DeploriX Class Preview'}
                  videoUrl={youtubeUrl}
                  courseTitle={courses.find((c) => c.id === selectedCourseId)?.title}
                  scheduledDate={date}
                  scheduledTime={time}
                  compact
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Live Meet / Webinar Link (Optional)
            </label>
            <input
              type="url"
              value={meetingLink}
              onChange={(e) => setMeetingLink(e.target.value)}
              placeholder="https://meet.google.com/..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px] focus:bg-white focus:outline-none"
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
              {isSubmitting ? 'Saving...' : editingClassId ? 'Save Class Updates' : 'Publish Class Schedule'}
            </button>
          </div>
        </form>
      </Modal>

      {/* In-App Branded Video Preview Modal */}
      <Modal
        isOpen={Boolean(playingClass)}
        onClose={() => setPlayingClass(null)}
        title={playingClass?.topic || 'DeploriX Lecture Player'}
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
            duration={playingClass.duration}
            scheduledDate={playingClass.date}
            scheduledTime={playingClass.time}
            publishedAt={playingClass.created_at}
          />
        )}
      </Modal>

      {/* Attendance Modal */}
      {selectedClass && (
        <Modal
          isOpen={isAttendanceModal}
          onClose={() => setIsAttendanceModal(false)}
          title={`Mark Attendance: ${selectedClass.topic}`}
          subtitle={`Class Slot: ${formatScheduledSlot(
            selectedClass.date,
            selectedClass.time,
            selectedClass.scheduled_at
          )} · ${students.length} Enrolled Students`}
          maxWidth="max-w-2xl"
        >
          <form onSubmit={handleSaveAttendance} className="space-y-4 text-xs">
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto pr-1">
              {students.map((stu) => {
                const sId = stu.user_id || stu.id;
                const currentStatus = attendanceRecords[sId] || 'PRESENT';
                return (
                  <div key={sId} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-slate-900 block">{stu.name}</span>
                      <span className="font-mono text-[10px] text-purple-600 font-semibold">
                        {stu.deplorix_id}
                      </span>
                    </div>

                    <div className="flex gap-1.5">
                      {(['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as const).map((stat) => (
                        <button
                          key={stat}
                          type="button"
                          onClick={() => setAttendanceRecords((prev) => ({ ...prev, [sId]: stat }))}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                            currentStatus === stat
                              ? stat === 'PRESENT'
                                ? 'bg-emerald-600 text-white'
                                : stat === 'LATE'
                                ? 'bg-amber-500 text-white'
                                : stat === 'ABSENT'
                                ? 'bg-rose-600 text-white'
                                : 'bg-purple-600 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {stat}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 flex items-center justify-between border-t border-slate-100">
              <span className="text-slate-400 text-[11px]">
                Attendance updates calculate student retention metrics immediately.
              </span>
              <button
                type="submit"
                disabled={isSavingAtt}
                className="px-6 py-2.5 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs cursor-pointer"
              >
                {isSavingAtt ? 'Saving...' : 'Save & Publish Attendance'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
