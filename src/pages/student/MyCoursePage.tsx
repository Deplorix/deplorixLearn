import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { LessonViewModal } from './LessonViewModal.tsx';
import { QuizModal } from './QuizModal.tsx';
import { CareerChecklistModal } from './CareerChecklistModal.tsx';
import { fallbackCourseData } from '../../data/fallbackData.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  BookOpen,
  CheckCircle2,
  Lock,
  Unlock,
  PlayCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  ArrowRight,
  BarChart3,
  Printer,
  ShieldCheck,
  Layers,
  Video,
  Check,
  Code,
  Calendar,
  Eye,
  AlertCircle,
  Clock,
} from 'lucide-react';

interface MyCoursePageProps {
  initialTab?: 'course' | 'modules';
  onNavigate?: (path: string) => void;
}

export const MyCoursePage: React.FC<MyCoursePageProps> = ({ initialTab }) => {
  const { user, roleData } = useAuth();
  const [courseData, setCourseData] = useState<any>(null);
  const [student, setStudent] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'course' | 'modules'>(initialTab || 'course');
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [lockNotice, setLockNotice] = useState<string | null>(null);

  // Comprehensive Overall Course Report Modal State
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  // Lesson & Quiz Modal states
  const [selectedLesson, setSelectedLesson] = useState<any>(null);
  const [isLessonOpen, setIsLessonOpen] = useState(false);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [checklistModuleId, setChecklistModuleId] = useState<string | null>(null);
  const [isChecklistOpen, setIsChecklistOpen] = useState(false);
  const hasLoadedCourseRef = useRef(false);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    } else if (window.location.pathname.includes('modules')) {
      setActiveTab('modules');
    } else {
      setActiveTab('course');
    }
  }, [initialTab]);

  const userId = user?.id;
  const userDeplorixId = user?.deplorix_id;

  const fetchCourseDetails = useCallback(async (showSpinner = false) => {
    if (showSpinner && !hasLoadedCourseRef.current) {
      setIsLoading(true);
    }
    try {
      const stuProfile = await api.getStudentById(userId || userDeplorixId || 'me').catch(() => null);
      if (stuProfile?.student) {
        setStudent(stuProfile.student);
        const courseId = stuProfile.student.course_id || roleData?.course_id || 'crs_02';
        const cData = await api.getCourseById(courseId).catch(() => null);
        if (cData && cData.course) {
          setCourseData(cData);
          if (cData?.modules && cData.modules.length > 0) {
            const unlocked = cData.unlocked_module_ids || stuProfile.student.unlocked_module_ids || [cData.modules[0].id];
            const firstUnlocked = cData.modules.find((m: any) => unlocked.includes(m.id)) || cData.modules[0];
            setExpandedModules((prev) =>
              Object.keys(prev).length > 0 ? prev : { [firstUnlocked.id]: true }
            );
          }
        } else {
          setCourseData(fallbackCourseData);
          if (fallbackCourseData.modules[0]?.id) {
            setExpandedModules((prev) =>
              Object.keys(prev).length > 0 ? prev : { [fallbackCourseData.modules[0].id]: true }
            );
          }
        }
      } else {
        const fallbackCourseId = roleData?.course_id || 'crs_02';
        const cData = await api.getCourseById(fallbackCourseId).catch(() => null);
        if (cData && cData.course) {
          setCourseData(cData);
          if (cData?.modules && cData.modules.length > 0) {
            setExpandedModules((prev) =>
              Object.keys(prev).length > 0 ? prev : { [cData.modules[0].id]: true }
            );
          }
        } else {
          setCourseData(fallbackCourseData);
          if (fallbackCourseData.modules[0]?.id) {
            setExpandedModules((prev) =>
              Object.keys(prev).length > 0 ? prev : { [fallbackCourseData.modules[0].id]: true }
            );
          }
        }
      }
    } catch (err) {
      console.error('Failed to load course details, using fallback curriculum:', err);
      setCourseData((prev: any) => prev || fallbackCourseData);
    } finally {
      hasLoadedCourseRef.current = true;
      setIsLoading(false);
    }
  }, [userId, userDeplorixId, roleData?.course_id]);

  useEffect(() => {
    fetchCourseDetails(!hasLoadedCourseRef.current);
  }, [fetchCourseDetails]);

  useRealtimeRefresh(() => fetchCourseDetails(false), ['ACADEMIC', 'COURSE']);

  const toggleModule = (modId: string) => {
    setExpandedModules((prev) => ({ ...prev, [modId]: !prev[modId] }));
  };

  const handleOpenLesson = (lesson: any) => {
    if (lesson.is_unlocked === false) {
      setLockNotice(
        lesson.lock_reason ||
          `Complete the previous day's class first. Scheduled unlock: ${lesson.unlock_date || 'Upcoming'}.`
      );
      setTimeout(() => setLockNotice(null), 5000);
      return;
    }
    setLockNotice(null);
    setSelectedLesson(lesson);
    setIsLessonOpen(true);
  };

  const handleOpenQuiz = (quizId: string) => {
    setSelectedQuizId(quizId);
    setIsQuizOpen(true);
  };

  const handleQuizPassed = (_quizId: string, moduleId: string) => {
    setChecklistModuleId(moduleId);
    setIsChecklistOpen(true);
  };

  if (isLoading || !courseData) {
    return (
      <LoadingProgressScreen
        title="Loading Course Curriculum"
        subtitle="Syncing 90-day modules, Drive/YouTube lectures & progress..."
      />
    );
  }

  const { course, modules = [], lessons = [], quizzes = [], progression, lecture_metrics: apiLectureMetrics } = courseData;
  const unlockedIds: string[] =
    courseData.unlocked_module_ids || student?.unlocked_module_ids || (modules.length > 0 ? [modules[0].id] : []);
  const completedIds: string[] = student?.completed_module_ids || [];
  const completedLessonIds: string[] = student?.completed_lesson_ids || [];
  const viewedLessonIds: string[] = student?.viewed_lesson_ids || [];
  const attendancePct = student?.attendance_percentage ?? 0;
  const courseProgressPct = student?.course_progress ?? 0;
  const careerReadiness = student?.career_readiness_score ?? 0;
  const studentCollege = student?.college || 'Partner Institution';
  const studentGoal = student?.career_goal || `${course.title} Track`;
  const mentorName = student?.mentor_name || 'Assigned Faculty Mentor';
  const lectureMetrics = apiLectureMetrics || {
    total_lectures: lessons.length,
    completed_lectures: completedLessonIds.length,
    viewed_lectures: viewedLessonIds.length,
    total_lecture_hours: Number(((lessons.length * 45) / 60).toFixed(1)),
    completed_lecture_hours: Number(((completedLessonIds.length * 45) / 60).toFixed(1)),
    total_modules: modules.length,
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {lockNotice && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{lockNotice}</span>
          </div>
          <button
            onClick={() => setLockNotice(null)}
            className="text-amber-700 hover:text-amber-950 font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Top Header Card with Tabs */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 text-purple-700 text-xs font-bold mb-1.5">
            <BookOpen className="w-4 h-4" />
            <span>Academic Portal · 90-Day Sequential Curriculum</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {course.title}
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-xl">{course.description}</p>
        </div>

        <div className="flex items-center gap-2 p-1.5 bg-slate-100/80 rounded-2xl border border-slate-200/60 shrink-0">
          <button
            onClick={() => setActiveTab('course')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'course'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-purple-600 hover:bg-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>My Enrolled Course &amp; Report</span>
          </button>
          <button
            onClick={() => setActiveTab('modules')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'modules'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-purple-600 hover:bg-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Daily Classes ({lessons.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: MY ENROLLED COURSE */}
      {activeTab === 'course' && (
        <div className="space-y-6 animate-in fade-in">
          <div
            onClick={() => setIsReportModalOpen(true)}
            className="group relative bg-white hover:bg-purple-50/20 rounded-3xl p-6 sm:p-8 shadow-sm hover:shadow-md border border-slate-200/80 hover:border-purple-300 transition-all cursor-pointer overflow-hidden select-none"
          >
            <div className="flex flex-col lg:flex-row items-start justify-between gap-6 relative z-10">
              <div className="space-y-4 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>ENROLLED &amp; ACTIVE</span>
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-purple-700">{course.level}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-600">{course.duration}</span>
                </div>

                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 group-hover:text-purple-700 transition-colors">
                    {course.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">{course.description}</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Student Enrolled</span>
                    <strong className="text-slate-800 text-xs">{student?.deplorix_id || user?.deplorix_id || 'Assigned'}</strong>
                    <span className="text-[11px] text-purple-700 font-medium block truncate">
                      {user?.name || student?.name || 'Student'}
                    </span>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Faculty Mentor</span>
                    <strong className="text-slate-800 text-xs">{mentorName}</strong>
                    <span className="text-[11px] text-slate-500 block">1-on-1 Individual Mentor</span>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Attendance Record</span>
                    <strong className="text-emerald-700 text-xs">{attendancePct}%</strong>
                    <span className="text-[11px] text-emerald-600 font-medium block">
                      {attendancePct > 0 ? 'Active Record' : 'Starting at 0%'}
                    </span>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Lectures &amp; Hours</span>
                    <strong className="text-purple-700 text-xs tabular-nums">
                      {lectureMetrics.completed_lectures} of {lectureMetrics.total_lectures} Done
                    </strong>
                    <span className="text-[11px] text-slate-500 block tabular-nums">
                      {lectureMetrics.completed_lecture_hours} / {lectureMetrics.total_lecture_hours} hrs · {progression ? `${progression.unlocked_days_count}d open` : `${modules.length} Mods`}
                    </span>
                  </div>
                </div>

                <div className="pt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-700">Course Completion Velocity</span>
                    <span className="text-purple-700 tabular-nums">{courseProgressPct}%</span>
                  </div>
                  <ProgressBar value={courseProgressPct} height="h-2.5" color="bg-purple-600" />
                </div>
              </div>

              <div className="w-full lg:w-72 p-6 rounded-3xl bg-purple-600 text-white space-y-4 shrink-0 shadow-lg shadow-purple-600/20 text-center flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-white/20 text-white flex items-center justify-center mx-auto mb-2">
                    <BarChart3 className="w-6 h-6" />
                  </div>
                  <h3 className="font-extrabold text-base">View Overall Report</h3>
                  <p className="text-xs text-purple-100 leading-relaxed">
                    Open your complete academic performance ledger, attendance standing, quiz scores, and certificate readiness.
                  </p>
                </div>

                <div className="pt-3">
                  <div className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-white text-purple-700 font-extrabold text-xs shadow-sm group-hover:scale-105 transition-transform">
                    <span>Open Full Report</span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Shortcuts Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              onClick={() => setActiveTab('modules')}
              className="p-5 rounded-3xl bg-white border border-slate-100 shadow-xs hover:border-purple-200 text-left transition-all group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <PlayCircle className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-purple-700">
                Continue Day {progression?.unlocked_days_count || 1} Class
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Watch unlocked daily classes from Day 1 onwards and unlock the next day.
              </p>
            </button>

            <button
              onClick={() => setIsReportModalOpen(true)}
              className="p-5 rounded-3xl bg-white border border-slate-100 shadow-xs hover:border-purple-200 text-left transition-all group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-purple-700">
                Placement &amp; Defense Clearance
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Career readiness score {careerReadiness}/100 · Track progress with your mentor.
              </p>
            </button>

            <button
              onClick={() => setActiveTab('modules')}
              className="p-5 rounded-3xl bg-white border border-slate-100 shadow-xs hover:border-purple-200 text-left transition-all group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <HelpCircle className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-purple-700">
                Module Quizzes &amp; Assessments
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Take module quizzes after completing sequential daily classes.
              </p>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: MODULES & SEQUENTIAL DAILY CLASSES */}
      {activeTab === 'modules' && (
        <div className="space-y-4 animate-in fade-in">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-2">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {course.title} ({modules.length} Modules · {lessons.length} Sequential Daily Classes)
              </h2>
              <p className="text-xs text-slate-500">
                Complete each daily class to unlock the next video.
              </p>
            </div>
            <span className="text-xs font-bold text-purple-700">
              {completedLessonIds.length} of {lessons.length} Classes Completed
            </span>
          </div>

          {/* Sequential Day-by-Day Class Unlock Status Banner */}
          {progression && (
            <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white shadow-sm space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Calendar className="w-4 h-4 text-purple-300" />
                  <span>Completion-Based Daily Class Unlocks</span>
                </div>
                <span className="text-xs font-mono text-purple-200 tabular-nums">
                  Enrolled {progression.enrollment_date} · Day {progression.current_calendar_day} Active
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-white/10 p-3 rounded-2xl border border-white/10">
                  <span className="text-[10px] text-purple-200 uppercase font-bold block">Calendar Day</span>
                  <strong className="text-sm font-black text-white tabular-nums">
                    Day {String(progression.current_calendar_day).padStart(2, '0')}
                  </strong>
                </div>
                <div className="bg-white/10 p-3 rounded-2xl border border-white/10">
                  <span className="text-[10px] text-emerald-200 uppercase font-bold block">Unlocked Classes</span>
                  <strong className="text-sm font-black text-emerald-300 tabular-nums">
                    {progression.unlocked_days_count} / {progression.total_days}
                  </strong>
                </div>
                <div className="bg-white/10 p-3 rounded-2xl border border-white/10">
                  <span className="text-[10px] text-cyan-200 uppercase font-bold block">Completed Classes</span>
                  <strong className="text-sm font-black text-cyan-300 tabular-nums">
                    {progression.completed_days_count} / {progression.total_days}
                  </strong>
                </div>
                <div className="bg-white/10 p-3 rounded-2xl border border-white/10">
                  <span className="text-[10px] text-amber-200 uppercase font-bold block">Locked Upcoming</span>
                  <strong className="text-sm font-black text-amber-200 tabular-nums">
                    {Math.max(0, (progression.total_days || 0) - (progression.unlocked_days_count || 0))} / {progression.total_days}
                  </strong>
                </div>
              </div>

              {/* Overall Day-Based Availability & Completion Status Bar */}
              {progression.total_days > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-purple-100">
                      Overall Curriculum Readiness (Day {progression.current_calendar_day})
                    </span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {Math.round((progression.completed_days_count / progression.total_days) * 100)}% Completed ·{' '}
                      {Math.round((progression.unlocked_days_count / progression.total_days) * 100)}% Unlocked
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden relative">
                    <div
                      className="h-full bg-purple-400/70 transition-all duration-500 rounded-full"
                      style={{
                        width: `${Math.min(100, Math.round((progression.unlocked_days_count / progression.total_days) * 100))}%`,
                      }}
                    />
                    <div
                      className="h-full bg-emerald-400 transition-all duration-500 rounded-full absolute top-0 left-0"
                      style={{
                        width: `${Math.min(100, Math.round((progression.completed_days_count / progression.total_days) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {progression.next_lock_reason && (
                <div className="text-[11px] text-purple-100 bg-white/10 px-3 py-2 rounded-xl border border-white/10 flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>
                    <strong>Next Scheduled Class (Day {progression.next_locked_day}):</strong> {progression.next_lock_reason}
                  </span>
                </div>
              )}
            </div>
          )}

          {modules.map((mod: any, modIdx: number) => {
            const isUnlocked = mod.is_unlocked ?? (unlockedIds.includes(mod.id) || modIdx === 0 || completedIds.includes(mod.id));
            const isCompleted = completedIds.includes(mod.id);
            const isExpanded = !!expandedModules[mod.id];
            const modLessons = lessons
              .filter((l: any) => l.module_id === mod.id)
              .sort((a: any, b: any) => (a.day_number || a.order || 0) - (b.day_number || b.order || 0));
            const modQuiz = quizzes.find((q: any) => q.module_id === mod.id || q.id === mod.quiz_id);

            const modUnlockedCount = modLessons.filter((l: any) => l.is_unlocked !== false).length;
            const modCompletedCount = modLessons.filter((l: any) => completedLessonIds.includes(l.id)).length;
            const modLockedCount = Math.max(0, modLessons.length - modUnlockedCount);
            const modCompletionPct =
              modLessons.length > 0
                ? Math.round((modCompletedCount / modLessons.length) * 100)
                : isCompleted
                ? 100
                : 0;
            const modAvailablePct =
              modLessons.length > 0
                ? Math.round((modUnlockedCount / modLessons.length) * 100)
                : isUnlocked
                ? 100
                : 0;
            const firstLockedLesson = modLessons.find((l: any) => l.is_unlocked === false);
            const currentDayNum = progression?.current_calendar_day || 1;

            return (
              <div
                key={mod.id}
                className={`rounded-3xl border transition-all overflow-hidden ${
                  !isUnlocked
                    ? 'bg-slate-50/90 border-slate-200/90'
                    : isCompleted
                    ? 'bg-white border-emerald-200 shadow-xs'
                    : 'bg-white border-purple-200 shadow-sm'
                }`}
              >
                {/* Module Header Bar */}
                <div
                  onClick={() => toggleModule(mod.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleModule(mod.id);
                    }
                  }}
                  aria-expanded={isExpanded}
                  className="p-5 sm:p-6 space-y-4 select-none cursor-pointer hover:bg-slate-50/60 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-4">
                      {/* Prominent Lock / Unlock / Completed Icon Tile */}
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 font-bold text-sm border ${
                          isCompleted
                            ? 'bg-emerald-100 border-emerald-200 text-emerald-700'
                            : isUnlocked
                            ? 'bg-purple-100 border-purple-200 text-purple-700'
                            : 'bg-slate-200/80 border-slate-300 text-slate-600'
                        }`}
                        title={
                          isCompleted
                            ? 'Module Completed'
                            : isUnlocked
                            ? 'Module Unlocked for Today'
                            : 'Module Locked (Upcoming Day)'
                        }
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : isUnlocked ? (
                          <Unlock className="w-5 h-5" />
                        ) : (
                          <Lock className="w-5 h-5 text-slate-600" />
                        )}
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          <span className="uppercase tracking-wider text-slate-500 tabular-nums">
                            Module {String(modIdx + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Unlocked · Completed</span>
                            </span>
                          ) : isUnlocked ? (
                            <span className="inline-flex items-center gap-1 text-purple-700">
                              <Unlock className="w-3.5 h-3.5" />
                              <span>Unlocked · Day {currentDayNum} Available</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-800">
                              <Lock className="w-3.5 h-3.5 text-amber-700" />
                              <span>
                                Locked
                                {firstLockedLesson?.unlock_date
                                  ? ` · Unlocks ${firstLockedLesson.unlock_date}`
                                  : ' · Sequence & Date Locked'}
                              </span>
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">{mod.title}</h3>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{mod.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-left sm:text-right">
                        <div className="text-xs font-extrabold text-slate-800 tabular-nums">
                          {modCompletionPct}% Complete
                        </div>
                        <div className="text-[11px] font-medium text-slate-500 tabular-nums">
                          {modUnlockedCount}/{modLessons.length} Lessons Unlocked
                        </div>
                      </div>
                      <div className="p-1.5 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition-colors">
                        {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </div>
                    </div>
                  </div>

                  {/* Module Completion & Day Availability Status Bar */}
                  {modLessons.length > 0 && (
                    <div className="pt-1 space-y-2">
                      <div className="w-full h-2.5 rounded-full bg-slate-200/90 overflow-hidden relative">
                        {/* Available / Unlocked based on current day */}
                        <div
                          className="h-full bg-purple-200 transition-all duration-500 rounded-full"
                          style={{ width: `${modAvailablePct}%` }}
                        />
                        {/* Completed lessons progress */}
                        <div
                          className={`h-full transition-all duration-500 rounded-full absolute top-0 left-0 ${
                            isCompleted ? 'bg-emerald-600' : 'bg-purple-600'
                          }`}
                          style={{ width: `${modCompletionPct}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                        <div className="flex flex-wrap items-center gap-2 tabular-nums">
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{modCompletedCount} Completed</span>
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-purple-700">
                            <Unlock className="w-3 h-3" />
                            <span>{modUnlockedCount} Unlocked</span>
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                            <Lock className="w-3 h-3" />
                            <span>{modLockedCount} Locked</span>
                          </span>
                        </div>

                        {/* Compact Day-by-Day Lock/Unlock Strip */}
                        <div className="flex flex-wrap items-center gap-1.5" aria-label="Lesson day availability">
                          {modLessons.map((les: any) => {
                            const lUnlocked = les.is_unlocked !== false;
                            const lDone = completedLessonIds.includes(les.id);
                            const dNum = String(les.day_number || les.order || 1).padStart(2, '0');
                            return (
                              <span
                                key={les.id}
                                title={`Day ${dNum}: ${les.title} — ${
                                  lDone
                                    ? 'Completed'
                                    : lUnlocked
                                    ? `Unlocked (${les.unlock_date || 'Available Today'})`
                                    : les.lock_reason || `Locked until ${les.unlock_date || 'prior day completion'}`
                                }`}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold tabular-nums border ${
                                  lDone
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : lUnlocked
                                    ? 'bg-purple-50 border-purple-200 text-purple-700'
                                    : 'bg-slate-100 border-slate-200 text-slate-500'
                                }`}
                              >
                                {lDone ? (
                                  <Check className="w-2.5 h-2.5" />
                                ) : lUnlocked ? (
                                  <Unlock className="w-2.5 h-2.5" />
                                ) : (
                                  <Lock className="w-2.5 h-2.5" />
                                )}
                                <span>D{dNum}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Expanded Lessons & Quizzes List */}
                {isExpanded && (
                  <div className="border-t border-slate-100 p-5 sm:p-6 bg-slate-50/50 space-y-4">
                    {!isUnlocked && (
                      <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                        <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                          <strong className="font-extrabold">Module Locked</strong>
                          <p className="text-[11px] text-amber-800 mt-0.5">
                            Lessons in this module unlock automatically once previous classes have been completed.
                          </p>
                        </div>
                      </div>
                    )}

                    {mod.objectives && mod.objectives.length > 0 && (
                      <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Module Learning Objectives
                        </span>
                        <ul className="text-xs text-slate-600 space-y-1">
                          {mod.objectives.map((obj: string, i: number) => (
                            <li key={i} className="flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-purple-600 shrink-0" />
                              <span>{obj}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Lessons List */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                        <span>Day-by-Day Video Classes &amp; Coding Labs</span>
                        <span className="text-[11px] text-slate-500 font-semibold tabular-nums">
                          {modCompletedCount} / {modLessons.length} Completed
                        </span>
                      </div>
                      {modLessons.map((les: any) => {
                        const isLessonUnlocked = les.is_unlocked !== false;
                        const isLessonDone = completedLessonIds.includes(les.id);
                        const isLessonViewed = viewedLessonIds.includes(les.id);
                        const dayLabel = `Day ${String(les.day_number || les.order || 1).padStart(2, '0')}`;
                        const lessonProgressPct = isLessonDone ? 100 : isLessonViewed && isLessonUnlocked ? 50 : 0;

                        return (
                          <div
                            key={les.id}
                            className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                              isLessonUnlocked
                                ? 'bg-white border-slate-200/80 hover:border-purple-300'
                                : 'bg-slate-100/85 border-slate-200/80'
                            }`}
                          >
                            <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs ${
                                  !isLessonUnlocked
                                    ? 'bg-slate-200 text-slate-600'
                                    : isLessonDone
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : les.type === 'VIDEO'
                                    ? 'bg-purple-100 text-purple-700'
                                    : 'bg-blue-100 text-blue-700'
                                }`}
                                title={
                                  !isLessonUnlocked
                                    ? 'Locked Lesson'
                                    : isLessonDone
                                    ? 'Completed Lesson'
                                    : 'Unlocked Lesson'
                                }
                              >
                                {!isLessonUnlocked ? (
                                  <Lock className="w-4 h-4" />
                                ) : isLessonDone ? (
                                  <Check className="w-4 h-4" />
                                ) : les.type === 'VIDEO' ? (
                                  <Video className="w-4 h-4" />
                                ) : (
                                  <FileCheck2 className="w-4 h-4" />
                                )}
                              </div>

                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-black text-purple-700 uppercase tabular-nums">
                                    {dayLabel}
                                  </span>
                                  <span aria-hidden="true" className="text-slate-300">·</span>
                                  <h4 className={`text-xs font-bold ${isLessonUnlocked ? 'text-slate-900' : 'text-slate-600'}`}>
                                    {les.title}
                                  </h4>
                                  <span aria-hidden="true" className="text-slate-300">·</span>
                                  {isLessonUnlocked ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                      <Unlock className="w-3 h-3" />
                                      <span>{isLessonDone ? 'Completed' : isLessonViewed ? 'Seen' : 'Unlocked'}</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
                                      <Lock className="w-3 h-3" />
                                      <span>Locked</span>
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                  <span>{les.duration}</span>
                                  <span aria-hidden="true">·</span>
                                  {les.unlock_date && (
                                    <>
                                      <span className="tabular-nums">
                                        {isLessonUnlocked ? `Available since ${les.unlock_date}` : `Unlocks ${les.unlock_date}`}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                    </>
                                  )}
                                  {isLessonUnlocked ? (
                                    <span className="flex items-center gap-1 text-purple-600 font-medium">
                                      <Code className="w-3 h-3" />
                                      <span>Code Notepad Ready</span>
                                    </span>
                                  ) : (
                                    <span className="text-amber-700 font-semibold">
                                      {les.lock_reason || 'Locked until previous day class is viewed'}
                                    </span>
                                  )}
                                </div>

                                {/* Per-Lesson Completion Status Bar */}
                                <div className="flex items-center gap-2 pt-0.5 max-w-xs">
                                  <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        isLessonDone
                                          ? 'bg-emerald-500'
                                          : isLessonViewed && isLessonUnlocked
                                          ? 'bg-blue-500'
                                          : isLessonUnlocked
                                          ? 'bg-purple-300'
                                          : 'bg-slate-300'
                                      }`}
                                      style={{ width: `${isLessonUnlocked ? Math.max(lessonProgressPct, 12) : 0}%` }}
                                    />
                                  </div>
                                  <span className="text-[10px] font-mono font-bold text-slate-500 tabular-nums">
                                    {!isLessonUnlocked ? 'Locked' : `${lessonProgressPct}%`}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                              {isLessonDone ? (
                                <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Done</span>
                                </span>
                              ) : isLessonViewed && isLessonUnlocked ? (
                                <span className="text-[11px] font-bold text-blue-700 flex items-center gap-1">
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>In Progress</span>
                                </span>
                              ) : null}

                              <button
                                onClick={() => handleOpenLesson(les)}
                                disabled={!isLessonUnlocked}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                                  isLessonUnlocked
                                    ? 'bg-purple-600 text-white hover:bg-purple-700 cursor-pointer'
                                    : 'bg-slate-200 text-slate-600 cursor-not-allowed'
                                }`}
                              >
                                {isLessonUnlocked ? (
                                  <>
                                    <PlayCircle className="w-3.5 h-3.5" />
                                    <span>{les.type === 'VIDEO' ? 'Watch Class' : 'Open Lab'}</span>
                                  </>
                                ) : (
                                  <>
                                    <Lock className="w-3.5 h-3.5" />
                                    <span>Locked</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Module Quiz Card */}
                    {modQuiz && (
                      <div
                        className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                          isUnlocked
                            ? 'bg-gradient-to-r from-purple-50 to-indigo-50 border-purple-200/80'
                            : 'bg-slate-100/80 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              isUnlocked ? 'bg-purple-600 text-white' : 'bg-slate-300 text-slate-600'
                            }`}
                          >
                            {isUnlocked ? <HelpCircle className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                          </div>
                          <div>
                            <h4 className={`text-xs font-bold ${isUnlocked ? 'text-purple-950' : 'text-slate-600'}`}>
                              {modQuiz.title}
                            </h4>
                            <p className={`text-[11px] ${isUnlocked ? 'text-purple-700' : 'text-slate-500'}`}>
                              Passing score: {modQuiz.passing_score}% · {modQuiz.time_limit_minutes} minutes
                              {!isUnlocked ? ' · Unlocks with module' : ''}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => isUnlocked && handleOpenQuiz(modQuiz.id)}
                          disabled={!isUnlocked}
                          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                            isUnlocked
                              ? 'text-white bg-purple-600 hover:bg-purple-700 shadow-xs cursor-pointer'
                              : 'text-slate-600 bg-slate-200 cursor-not-allowed'
                          }`}
                        >
                          {isUnlocked ? (
                            <>
                              <HelpCircle className="w-3.5 h-3.5" />
                              <span>Take Milestone Quiz</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              <span>Quiz Locked</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* OVERALL COURSE PERFORMANCE REPORT MODAL */}
      <Modal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        title="Student Academic & Course Performance Report"
        subtitle={`Official transcript and milestone ledger for ${user?.name || student?.name || 'Student'} (${student?.deplorix_id || user?.deplorix_id || 'Assigned'})`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-5 text-xs">
          <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-purple-700 block">Candidate Identity</span>
              <h3 className="text-base font-extrabold text-purple-950">{user?.name || student?.name || 'Student'}</h3>
              <p className="text-xs text-purple-700 font-medium">
                ID: <span className="font-mono font-bold">{student?.deplorix_id || user?.deplorix_id || 'Assigned'}</span> ·{' '}
                {studentCollege}
              </p>
              <p className="text-[11px] text-slate-500">
                Track Goal: <strong>{studentGoal}</strong>
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-white border border-purple-200 text-center shrink-0">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Access Validity</span>
              <span className="text-sm font-black text-purple-900 block">90 Days Active</span>
              <span className="text-[10px] font-bold text-emerald-600">
                {student?.valid_until ? `Until ${student.valid_until}` : 'Verified Enrollment'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Attendance Rate</span>
              <span className="text-xl font-black text-emerald-700 block tabular-nums">{attendancePct}%</span>
              <span className="text-[10px] text-slate-500 font-semibold">Live Sessions</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Syllabus Covered</span>
              <span className="text-xl font-black text-purple-700 block tabular-nums">{courseProgressPct}%</span>
              <span className="text-[10px] text-purple-600 font-semibold">
                {completedIds.length} of {modules.length} Modules
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Lectures &amp; Hours</span>
              <span className="text-xl font-black text-slate-900 block tabular-nums">
                {lectureMetrics.completed_lectures}/{lectureMetrics.total_lectures}
              </span>
              <span className="text-[10px] text-slate-500 font-semibold tabular-nums flex items-center justify-center gap-1">
                <Clock className="w-3 h-3 text-purple-600" />
                {lectureMetrics.completed_lecture_hours} / {lectureMetrics.total_lecture_hours} hrs · {lectureMetrics.viewed_lectures} viewed
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Career Readiness</span>
              <span className="text-xl font-black text-emerald-700 block tabular-nums">{careerReadiness} / 100</span>
              <span className="text-[10px] text-slate-500 font-semibold">
                {careerReadiness >= 75 ? 'Placement Ready' : 'Building Portfolio'}
              </span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-3 bg-slate-100/80 border-b border-slate-200 font-extrabold text-xs text-slate-800">
              Milestone Breakdown &amp; Quiz Status
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="p-2.5">Module</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-center">Quiz Status</th>
                  <th className="p-2.5 text-right">Mentor Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {modules.map((m: any, idx: number) => {
                  const isDone = completedIds.includes(m.id);
                  const isCur = (m.is_unlocked || unlockedIds.includes(m.id)) && !isDone;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/50">
                      <td className="p-2.5 font-bold text-slate-800">
                        {idx + 1}. {m.title}
                      </td>
                      <td className="p-2.5">
                        {isDone ? (
                          <span className="text-emerald-700 font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Passed</span>
                          </span>
                        ) : isCur ? (
                          <span className="text-purple-700 font-bold">In Progress</span>
                        ) : (
                          <span className="text-slate-400">Locked</span>
                        )}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-slate-700">
                        {isDone ? 'Passed' : isCur ? 'Pending Quiz' : '—'}
                      </td>
                      <td className="p-2.5 text-right font-medium text-slate-600">
                        {isDone ? `Approved (${mentorName})` : isCur ? 'Active Defense' : 'Pending'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Official Transcript</span>
            </button>

            <button
              onClick={() => {
                setIsReportModalOpen(false);
                setActiveTab('modules');
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer shadow-xs"
            >
              Go to Daily Classes
            </button>
          </div>
        </div>
      </Modal>

      <LessonViewModal
        isOpen={isLessonOpen}
        onClose={() => setIsLessonOpen(false)}
        lesson={selectedLesson}
        courseTitle={courseData?.course?.title}
        moduleTitle={courseData?.modules?.find((m: any) => m.id === selectedLesson?.module_id)?.title}
        isCompleted={selectedLesson ? completedLessonIds.includes(selectedLesson.id) : false}
        onCompleted={() => fetchCourseDetails()}
        onViewed={() => fetchCourseDetails()}
        hasPrevLesson={(() => {
          if (!selectedLesson || !lessons.length) return false;
          const idx = lessons.findIndex((l: any) => l.id === selectedLesson.id);
          return idx > 0;
        })()}
        hasNextLesson={(() => {
          if (!selectedLesson || !lessons.length) return false;
          const idx = lessons.findIndex((l: any) => l.id === selectedLesson.id);
          return idx >= 0 && idx < lessons.length - 1;
        })()}
        isNextLessonUnlocked={(() => {
          if (!selectedLesson || !lessons.length) return false;
          const idx = lessons.findIndex((l: any) => l.id === selectedLesson.id);
          if (idx < 0 || idx >= lessons.length - 1) return false;
          const next = lessons[idx + 1];
          return next.is_unlocked !== false || completedLessonIds.includes(selectedLesson.id);
        })()}
        onPrevLesson={() => {
          if (!selectedLesson || !lessons.length) return;
          const idx = lessons.findIndex((l: any) => l.id === selectedLesson.id);
          if (idx > 0) handleOpenLesson(lessons[idx - 1]);
        }}
        onNextLesson={() => {
          if (!selectedLesson || !lessons.length) return;
          const idx = lessons.findIndex((l: any) => l.id === selectedLesson.id);
          if (idx >= 0 && idx < lessons.length - 1) handleOpenLesson(lessons[idx + 1]);
        }}
      />

      {selectedQuizId && (
        <QuizModal
          isOpen={isQuizOpen}
          onClose={() => setIsQuizOpen(false)}
          quizId={selectedQuizId}
          onQuizPassed={handleQuizPassed}
        />
      )}

      {checklistModuleId && (
        <CareerChecklistModal
          isOpen={isChecklistOpen}
          onClose={() => setIsChecklistOpen(false)}
          moduleId={checklistModuleId}
          onUnlockedSuccess={() => fetchCourseDetails()}
        />
      )}
    </div>
  );
};

export default MyCoursePage;
