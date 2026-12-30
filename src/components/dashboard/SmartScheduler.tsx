import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api.ts';
import { useNotification } from '../../context/NotificationContext.tsx';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  PlayCircle,
  BookOpen,
  FileCheck2,
  HelpCircle,
  Sparkles,
  CalendarOff,
  ArrowRight,
  CalendarCheck,
  Check,
} from 'lucide-react';

export interface SmartSchedulerMakeupTask {
  id: string;
  task_type:
    | 'OPEN_LESSON'
    | 'OPEN_ASSIGNMENT'
    | 'OPEN_QUIZ'
    | 'OPEN_PRACTICE'
    | 'REGULARIZE_ATTENDANCE';
  title: string;
  subtitle: string;
  estimated_minutes: number;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  target_date: string;
  study_day_number: number | null;
  route: string;
  lesson_id?: string;
  quiz_id?: string;
  assignment_id?: string;
  is_unlocked?: boolean;
  completed: boolean;
}

export interface SmartSchedulerLessonRef {
  id: string;
  module_id: string;
  module_title: string;
  title: string;
  day_number: number;
  duration: string;
  type: string;
  video_url?: string;
  description?: string;
  code_starter?: string;
  language?: string;
  unlock_date: string;
  is_unlocked: boolean;
  is_completed: boolean;
  is_viewed: boolean;
  lock_reason: string;
}

export interface SmartSchedulerDay {
  date: string;
  day_of_month: number;
  day_of_week: string;
  is_weekend: boolean;
  is_today: boolean;
  in_residency_window: boolean;
  study_day_number: number | null;
  status:
    | 'WEEKEND'
    | 'ABSENT'
    | 'PRESENT'
    | 'LATE'
    | 'TODAY'
    | 'UPCOMING'
    | 'OUTSIDE_WINDOW';
  attendance_remark: string;
  scheduled_lesson: SmartSchedulerLessonRef | null;
  scheduled_lessons?: SmartSchedulerLessonRef[];
  makeup_tasks: SmartSchedulerMakeupTask[];
}

export interface SmartSchedulerData {
  month: string;
  month_label: string;
  available_months: string[];
  summary: {
    enrollment_date: string;
    first_study_date: string;
    valid_until: string;
    validity_days: number;
    elapsed_study_days: number;
    remaining_study_days: number;
    current_study_day: number;
    present_days: number;
    late_days: number;
    absent_days: number;
    weekend_days_in_month: number;
    attendance_percentage: number;
    total_makeup_tasks: number;
    completed_makeup_tasks: number;
    excluded_weekends_rule: 'SAT_SUN_EXCLUDED';
    is_today_weekend: boolean;
  };
  month_days: SmartSchedulerDay[];
  absent_days: SmartSchedulerDay[];
}

interface SmartSchedulerProps {
  initialData?: SmartSchedulerData | null;
  onOpenLesson: (lesson: any) => void;
  onNavigate: (path: string) => void;
  onOpenQuizModal?: (quizId: string) => void;
  onOpenRegularization: (dateYmd: string) => void;
  onRefreshDashboard?: () => void;
}

function shiftMonthYm(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatLongDate(ymd: string): string {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return ymd;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatShortDate(ymd: string): string {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return ymd;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

const WEEKDAY_HEADERS = [
  { key: 'Mon', label: 'Mon' },
  { key: 'Tue', label: 'Tue' },
  { key: 'Wed', label: 'Wed' },
  { key: 'Thu', label: 'Thu' },
  { key: 'Fri', label: 'Fri' },
];

const FIRST_BATCH_START_YM = '2027-01';

export const SmartScheduler: React.FC<SmartSchedulerProps> = ({
  initialData,
  onOpenLesson,
  onNavigate,
  onOpenQuizModal,
  onOpenRegularization,
  onRefreshDashboard,
}) => {
  const { success: notifySuccess, error: notifyError } = useNotification();
  const [scheduler, setScheduler] = useState<SmartSchedulerData | null>(initialData || null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [calendarFilter, setCalendarFilter] = useState<'ALL' | 'ABSENT'>('ALL');
  const [isLoadingMonth, setIsLoadingMonth] = useState(false);
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setScheduler((prev) => {
        if (!prev || prev.month === initialData.month) {
          return initialData;
        }
        return prev;
      });
    }
  }, [initialData]);

  useEffect(() => {
    if (!initialData && !scheduler) {
      loadMonth();
    }
  }, []);

  const weekdayMonthDays = useMemo(
    () => (scheduler?.month_days || []).filter((d) => !d.is_weekend),
    [scheduler?.month_days]
  );

  useEffect(() => {
    if (!scheduler) return;
    const stillVisible = weekdayMonthDays.some((d) => d.date === selectedDate);
    if (!selectedDate || !stillVisible) {
      const firstAbsentInMonth = weekdayMonthDays.find((d) => d.status === 'ABSENT');
      const todayCell = weekdayMonthDays.find((d) => d.is_today);
      const firstStudy = weekdayMonthDays.find((d) => d.in_residency_window);
      const defaultCell = firstAbsentInMonth || todayCell || firstStudy || weekdayMonthDays[0];
      if (defaultCell) {
        setSelectedDate(defaultCell.date);
      }
    }
  }, [scheduler, weekdayMonthDays, selectedDate]);

  const loadMonth = async (monthYm?: string, selectDateAfter?: string) => {
    setIsLoadingMonth(true);
    try {
      const nextData = await api.getSmartScheduler(monthYm);
      if (nextData) {
        setScheduler(nextData);
        if (selectDateAfter) {
          setSelectedDate(selectDateAfter);
        }
      }
    } catch (err: any) {
      notifyError(err?.message || 'Unable to load Smart Scheduler month view.');
    } finally {
      setIsLoadingMonth(false);
    }
  };

  const handleJumpToDate = async (dateYmd: string) => {
    const targetYm = dateYmd.slice(0, 7);
    if (scheduler && scheduler.month === targetYm) {
      setSelectedDate(dateYmd);
      return;
    }
    await loadMonth(targetYm, dateYmd);
  };

  const handleCompleteMakeupSprint = async (task: SmartSchedulerMakeupTask) => {
    if (task.completed) {
      onNavigate(task.route);
      return;
    }
    setCompletingTaskId(task.id);
    try {
      const res = await api.completeSmartSchedulerTask({
        task_id: task.id,
        target_date: task.target_date,
        month: scheduler?.month,
      });
      if (res?.smartScheduler) {
        setScheduler(res.smartScheduler);
      }
      notifySuccess(res?.message || 'Makeup recovery sprint logged (+10 XP)!', 'Makeup Task Completed');
      if (onRefreshDashboard) onRefreshDashboard();
    } catch (err: any) {
      notifyError(err?.message || 'Could not log recovery sprint.');
    } finally {
      setCompletingTaskId(null);
    }
  };

  const handleExecuteTask = (task: SmartSchedulerMakeupTask, day: SmartSchedulerDay) => {
    if (task.task_type === 'OPEN_LESSON') {
      if (day.scheduled_lesson && day.scheduled_lesson.is_unlocked) {
        onOpenLesson(day.scheduled_lesson);
        return;
      }
      onNavigate('/student/course');
      return;
    }
    if (task.task_type === 'OPEN_ASSIGNMENT') {
      onNavigate('/student/assignments');
      return;
    }
    if (task.task_type === 'OPEN_QUIZ') {
      if (task.quiz_id && onOpenQuizModal) {
        onOpenQuizModal(task.quiz_id);
      } else {
        onNavigate('/student/course');
      }
      return;
    }
    if (task.task_type === 'REGULARIZE_ATTENDANCE') {
      onOpenRegularization(task.target_date);
      return;
    }
    onNavigate(task.route || '/student/leetcode');
  };

  const leadingEmptyCells = useMemo(() => {
    const firstWeekday = weekdayMonthDays[0];
    if (!firstWeekday?.date) return 0;
    const [y, m, d] = firstWeekday.date.split('-').map(Number);
    if (!y || !m || !d) return 0;
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // Mon=1 .. Fri=5
    return Math.max(0, Math.min(4, dow - 1));
  }, [weekdayMonthDays]);

  const selectedDay = useMemo(() => {
    if (!scheduler) return null;
    return (
      weekdayMonthDays.find((d) => d.date === selectedDate) ||
      scheduler.absent_days.find((d) => d.date === selectedDate) ||
      weekdayMonthDays[0] ||
      null
    );
  }, [scheduler, weekdayMonthDays, selectedDate]);

  if (!scheduler) {
    return (
      <section
        aria-label="Smart 90-Day Scheduler"
        className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="h-4 w-48 bg-slate-100 dark:bg-slate-800 rounded" />
            <div className="h-6 w-72 bg-slate-100 dark:bg-slate-800 rounded" />
          </div>
          <div className="h-9 w-40 bg-slate-100 dark:bg-slate-800 rounded-xl" />
        </div>
      </section>
    );
  }

  const { summary, absent_days: absentDays } = scheduler;
  const monthDays = weekdayMonthDays;
  const currentMonthYm = new Date().toISOString().slice(0, 7);

  return (
    <section
      aria-label="Smart 90-Day Scheduler"
      data-testid="smart-scheduler"
      className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-6"
    >
      {/* Top Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-purple-700 dark:text-purple-300">
            <CalendarDays className="w-4 h-4 shrink-0" />
            <span>Smart 90-Day Scheduler</span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-600 dark:text-slate-400 font-semibold">
              First Batch · Mon–Fri Classes Only
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Batch 1 Learning Calendar (Jan 4 – Mar 31, 2027)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Batch Start <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">{summary.enrollment_date}</span>
            {' · '}
            Batch End <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">{summary.valid_until}</span>
            {' · '}
            Monday to Friday only (Sat &amp; Sun removed).
          </p>
        </div>

        {/* Filter & Month Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setCalendarFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                calendarFilter === 'ALL'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              All Days
            </button>
            <button
              type="button"
              onClick={() => setCalendarFilter('ABSENT')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                calendarFilter === 'ABSENT'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
              }`}
            >
              Absent ({summary.absent_days})
            </button>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              aria-label="Previous month"
              disabled={isLoadingMonth}
              onClick={() => loadMonth(shiftMonthYm(scheduler.month, -1))}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-extrabold text-slate-900 dark:text-white tabular-nums min-w-[116px] text-center">
              {scheduler.month_label}
            </span>
            <button
              type="button"
              aria-label="Next month"
              disabled={isLoadingMonth}
              onClick={() => loadMonth(shiftMonthYm(scheduler.month, 1))}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {scheduler.month !== FIRST_BATCH_START_YM && (
            <button
              type="button"
              onClick={() => loadMonth(FIRST_BATCH_START_YM, '2027-01-04')}
              className="px-3 py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Batch 1 (Jan 4)
            </button>
          )}

          {scheduler.month !== currentMonthYm && (
            <button
              type="button"
              onClick={() => loadMonth(currentMonthYm)}
              className="px-3 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* Flat Hairline KPI Summary Strip (No Nested Card Sandwiches) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
        <div className="p-4">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
            {summary.validity_days}-Day Mon–Fri Batch
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <strong className="text-lg font-black text-slate-900 dark:text-white tabular-nums">
              Day {summary.elapsed_study_days} / {summary.validity_days}
            </strong>
            <span className="text-[11px] font-semibold text-purple-700 dark:text-purple-400 tabular-nums">
              {summary.remaining_study_days} left
            </span>
          </div>
        </div>

        <div className="p-4">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
            Verified Present Weekdays
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <strong className="text-lg font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
              {summary.present_days} Days
            </strong>
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {summary.attendance_percentage}% rate
            </span>
          </div>
        </div>

        <div className="p-4">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
            Absent Days Flagged
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <strong
              className={`text-lg font-black tabular-nums ${
                summary.absent_days > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {summary.absent_days} {summary.absent_days === 1 ? 'Day' : 'Days'}
            </strong>
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {summary.absent_days > 0
                ? `${summary.total_makeup_tasks - summary.completed_makeup_tasks} makeup tasks`
                : 'On track'}
            </span>
          </div>
        </div>

        <div className="p-4">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
            First Batch Schedule
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <strong className="text-sm font-extrabold text-slate-800 dark:text-slate-200">
              Mon – Fri Only
            </strong>
            <span className="text-[11px] font-semibold text-purple-700 dark:text-purple-400 tabular-nums">
              Jan 4 – Mar 31
            </span>
          </div>
        </div>
      </div>

      {/* Main 12-Col Layout: Weekday Calendar Grid (Left 7 Cols) + Selected Day & Makeup Planner (Right 5 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Month Weekday Calendar (Mon–Fri Only) */}
        <div className="lg:col-span-7 space-y-3">
          {/* Day-of-Week Header (Mon–Fri) */}
          <div className="grid grid-cols-5 gap-2 text-center">
            {WEEKDAY_HEADERS.map((hdr) => (
              <div
                key={hdr.key}
                className="py-1.5 text-[11px] font-extrabold tracking-tight rounded-lg text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50"
              >
                {hdr.label}
              </div>
            ))}
          </div>

          {/* Calendar Cells (Mon–Fri Only) */}
          <div
            className={`grid grid-cols-5 gap-2 transition-opacity ${
              isLoadingMonth ? 'opacity-60 pointer-events-none' : 'opacity-100'
            }`}
          >
            {Array.from({ length: leadingEmptyCells }).map((_, idx) => (
              <div
                key={`empty_${idx}`}
                aria-hidden="true"
                className="min-h-[78px] rounded-xl bg-slate-50/40 dark:bg-slate-800/20"
              />
            ))}

            {monthDays.map((day) => {
              const isSelected = selectedDay?.date === day.date;
              const isAbsent = day.status === 'ABSENT';
              const isPresent = day.status === 'PRESENT' || day.status === 'LATE';
              const isWeekend = day.status === 'WEEKEND';
              const isToday = day.is_today;
              const isDimmed = calendarFilter === 'ABSENT' && !isAbsent;

              const pendingMakeupCount = day.makeup_tasks.filter(
                (t) => !t.completed && t.task_type !== 'REGULARIZE_ATTENDANCE'
              ).length;

              let cellToneClass =
                'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-purple-300';
              if (isWeekend) {
                cellToneClass =
                  'bg-slate-100/85 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-800 text-slate-400 dark:text-slate-500 hover:border-slate-300';
              } else if (isAbsent) {
                cellToneClass =
                  'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-950 dark:text-rose-200 hover:border-rose-500';
              } else if (isPresent) {
                cellToneClass =
                  'bg-emerald-50/75 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-200 hover:border-emerald-400';
              } else if (isToday) {
                cellToneClass =
                  'bg-purple-50/80 dark:bg-purple-950/30 border-purple-400 dark:border-purple-700 text-purple-950 dark:text-purple-100';
              } else if (!day.in_residency_window) {
                cellToneClass =
                  'bg-slate-50/60 dark:bg-slate-900/40 border-slate-200/50 dark:border-slate-800/60 text-slate-400';
              }

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedDate(day.date)}
                  data-date={day.date}
                  data-status={day.status}
                  aria-label={`${formatLongDate(day.date)}, status ${day.status}${
                    day.study_day_number ? `, Study Day ${day.study_day_number}` : ''
                  }`}
                  className={`min-h-[78px] p-2 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer relative ${cellToneClass} ${
                    isSelected ? 'ring-2 ring-purple-600 ring-offset-1 dark:ring-offset-slate-900' : ''
                  } ${isDimmed ? 'opacity-35' : 'opacity-100'}`}
                >
                  <div className="flex items-start justify-between gap-1 w-full">
                    <span
                      className={`text-xs font-black tabular-nums ${
                        isToday ? 'text-purple-700 dark:text-purple-300' : ''
                      }`}
                    >
                      {day.day_of_month}
                    </span>
                    {day.study_day_number !== null ? (
                      <span className="text-[10px] font-mono font-bold tabular-nums opacity-75">
                        D{day.study_day_number}
                      </span>
                    ) : isWeekend ? (
                      <span className="text-[9px] font-bold uppercase tracking-tight text-slate-400">
                        Off
                      </span>
                    ) : null}
                  </div>

                  {/* Semantic Status Indicator */}
                  <div className="space-y-0.5 w-full">
                    {isWeekend ? (
                      <div className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 truncate">
                        Excluded
                      </div>
                    ) : isAbsent ? (
                      <>
                        <div className="flex items-center gap-1 text-[10px] font-extrabold text-rose-700 dark:text-rose-300">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span className="truncate">Absent</span>
                        </div>
                        {pendingMakeupCount > 0 && (
                          <div className="text-[9px] font-bold text-rose-800 dark:text-rose-200 tabular-nums truncate">
                            {pendingMakeupCount} makeup
                          </div>
                        )}
                      </>
                    ) : isPresent ? (
                      <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{day.status === 'LATE' ? 'Late' : 'Present'}</span>
                      </div>
                    ) : isToday ? (
                      <div className="flex items-center gap-1 text-[10px] font-extrabold text-purple-700 dark:text-purple-300">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span className="truncate">Today</span>
                      </div>
                    ) : day.in_residency_window ? (
                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        {(() => {
                          const dayList =
                            day.scheduled_lessons && day.scheduled_lessons.length > 0
                              ? day.scheduled_lessons
                              : day.scheduled_lesson
                              ? [day.scheduled_lesson]
                              : [];
                          if (dayList.length === 0) return 'Practice';
                          if (dayList.length === 1) return `Day ${dayList[0].day_number} · 1 class`;
                          const doneCount = dayList.filter((l) => l.is_completed).length;
                          return doneCount > 0
                            ? `${doneCount}/${dayList.length} classes`
                            : `${dayList.length} classes`;
                        })()}
                      </div>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Clean Inline Legend */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 text-[11px] text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-400">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Absent (Needs Makeup)</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Present</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-purple-700 dark:text-purple-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Today</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Mon–Fri Classes Only</span>
            </span>
          </div>
        </div>

        {/* Right: Selected Day Inspector & Makeup Planner */}
        <div className="lg:col-span-5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-5 space-y-5">
          {selectedDay && (
            <>
              {/* Day Header */}
              <div className="space-y-1.5 pb-4 border-b border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                    {selectedDay.is_weekend
                      ? 'WEEKEND · NOT COUNTED'
                      : selectedDay.study_day_number
                      ? `STUDY DAY ${String(selectedDay.study_day_number).padStart(2, '0')} OF ${summary.validity_days}`
                      : 'OUTSIDE 90-DAY WINDOW'}
                  </span>
                  <span
                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg ${
                      selectedDay.status === 'ABSENT'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                        : selectedDay.status === 'PRESENT' || selectedDay.status === 'LATE'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : selectedDay.status === 'WEEKEND'
                        ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        : selectedDay.status === 'TODAY'
                        ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200'
                        : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {selectedDay.status === 'WEEKEND' ? 'Sat / Sun Off' : selectedDay.status.replace('_', ' ')}
                  </span>
                </div>

                <h3 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {formatLongDate(selectedDay.date)}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {selectedDay.attendance_remark}
                </p>
              </div>

              {/* Weekend Explanation or Scheduled Curriculum Class */}
              {selectedDay.is_weekend ? (
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    <CalendarOff className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Saturday &amp; Sunday Are Excluded</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Only Monday through Friday count toward your 90-day program timeline, daily morning attendance check-ins, and sequential lesson unlock schedule.
                  </p>
                  {absentDays.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleJumpToDate(absentDays[0].date)}
                      className="mt-1 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Jump to Absent Day ({formatShortDate(absentDays[0].date)})</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {(() => {
                    const dayLessons =
                      selectedDay.scheduled_lessons && selectedDay.scheduled_lessons.length > 0
                        ? selectedDay.scheduled_lessons
                        : selectedDay.scheduled_lesson
                        ? [selectedDay.scheduled_lesson]
                        : [];
                    return (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                            Scheduled Daily Classes ({dayLessons.length})
                          </span>
                          {dayLessons.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onNavigate('/student/course')}
                              className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                            >
                              View Full Course
                            </button>
                          )}
                        </div>
                        {dayLessons.length > 0 ? (
                          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                            {dayLessons.map((les) => (
                              <div
                                key={les.id}
                                className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <span className="text-[11px] font-bold text-purple-700 dark:text-purple-400 block">
                                      Day {String(les.day_number).padStart(2, '0')} · {les.module_title}
                                    </span>
                                    <h4 className="text-xs font-extrabold text-slate-900 dark:text-white leading-snug mt-0.5">
                                      {les.title}
                                    </h4>
                                  </div>
                                  <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                                    {les.duration}
                                  </span>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                  <span
                                    className={`text-[11px] font-bold ${
                                      les.is_completed
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : les.is_unlocked
                                        ? 'text-purple-700 dark:text-purple-300'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {les.is_completed
                                      ? 'Completed'
                                      : les.is_unlocked
                                      ? 'Unlocked & Ready'
                                      : 'Locked until prior day'}
                                  </span>

                                  {les.is_unlocked && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenLesson(les)}
                                      className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                                    >
                                      <PlayCircle className="w-3.5 h-3.5" />
                                      <span>{les.is_completed ? 'Review Class' : 'Open Class'}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-500">
                            {selectedDay.in_residency_window
                              ? 'Independent project practice, DSA drills, and mentor feedback day.'
                              : `Batch 1 starts on ${summary.enrollment_date} (Mon–Fri classes).`}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {/* Suggested Makeup Tasks for Absent / Missed Days */}
              {selectedDay.makeup_tasks.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Suggested Makeup Tasks</span>
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {selectedDay.makeup_tasks.filter((t) => t.completed).length}/
                      {selectedDay.makeup_tasks.length} done
                    </span>
                  </div>

                  <div className="space-y-2">
                    {selectedDay.makeup_tasks.map((task) => {
                      const TaskIcon =
                        task.task_type === 'OPEN_LESSON'
                          ? BookOpen
                          : task.task_type === 'OPEN_ASSIGNMENT'
                          ? FileCheck2
                          : task.task_type === 'OPEN_QUIZ'
                          ? HelpCircle
                          : task.task_type === 'REGULARIZE_ATTENDANCE'
                          ? CalendarCheck
                          : Sparkles;

                      return (
                        <div
                          key={task.id}
                          className={`p-3 rounded-xl border transition-colors space-y-2 ${
                            task.completed
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              <div
                                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                  task.completed
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : task.priority === 'HIGH'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-purple-100 text-purple-700'
                                }`}
                              >
                                {task.completed ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <TaskIcon className="w-3.5 h-3.5" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                                  {task.title}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  {task.subtitle}
                                </p>
                              </div>
                            </div>
                            <span className="text-[10px] font-mono text-slate-400 tabular-nums shrink-0 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {task.estimated_minutes}m
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {task.task_type === 'OPEN_PRACTICE' && !task.completed && (
                              <button
                                type="button"
                                disabled={completingTaskId === task.id}
                                onClick={() => handleCompleteMakeupSprint(task)}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                              >
                                {completingTaskId === task.id ? 'Saving...' : 'Mark Sprint Done (+10 XP)'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleExecuteTask(task, selectedDay)}
                              className={`px-3 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                task.completed
                                  ? 'text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50'
                                  : task.task_type === 'REGULARIZE_ATTENDANCE'
                                  ? 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                                  : 'text-white bg-rose-600 hover:bg-rose-700'
                              }`}
                            >
                              <span>
                                {task.completed
                                  ? 'Review'
                                  : task.task_type === 'REGULARIZE_ATTENDANCE'
                                  ? 'Regularize Date'
                                  : 'Start Makeup'}
                              </span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Cross-Month Quick Jump List for All Highlighted Absent Days */}
              {absentDays.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    <span>All Highlighted Absent Days ({absentDays.length})</span>
                    <span className="text-slate-400 font-normal">Click to inspect</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                    {absentDays.map((abs) => {
                      const active = abs.date === selectedDay.date;
                      return (
                        <button
                          key={abs.date}
                          type="button"
                          onClick={() => handleJumpToDate(abs.date)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                            active
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-50'
                          }`}
                        >
                          {formatShortDate(abs.date)}
                          {abs.study_day_number ? ` · D${abs.study_day_number}` : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
};

export default SmartScheduler;
