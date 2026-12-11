import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Lock,
  Unlock,
  PlayCircle,
  AlertTriangle,
  Calendar,
  ArrowRight,
  Compass,
  Clock,
  BookOpen,
} from 'lucide-react';

export interface LearningPathItem {
  id: string;
  module_id: string;
  module_title: string;
  course_id: string;
  day_number: number;
  day_schedule: string;
  title: string;
  type: 'VIDEO' | 'TEXT' | 'CODING_EXERCISE' | string;
  duration: string;
  video_url?: string;
  description?: string;
  code_starter?: string;
  language?: string;
  unlock_date: string;
  is_unlocked: boolean;
  is_date_unlocked: boolean;
  lock_reason: string;
  is_completed: boolean;
  is_viewed: boolean;
  can_catch_up: boolean;
  days_until_unlock: number;
  roadmap_status: 'COMPLETED' | 'CURRENT' | 'MISSED' | 'UPCOMING';
}

export interface LearningPathData {
  progression?: {
    enrollment_date: string;
    today_date: string;
    current_calendar_day: number;
    total_days: number;
    unlocked_days_count: number;
    completed_days_count: number;
    next_locked_day?: number;
    next_unlock_date?: string;
    next_lock_reason?: string;
  } | null;
  modules?: any[];
  items: LearningPathItem[];
  summary?: {
    total: number;
    completed: number;
    current: number;
    missed: number;
    upcoming: number;
  };
}

interface LearningPathRoadmapProps {
  learningPath?: LearningPathData | null;
  courseTitle?: string;
  onOpenLesson: (lesson: LearningPathItem) => void;
  onNavigateCourse: () => void;
}

function formatShortDate(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export const LearningPathRoadmap: React.FC<LearningPathRoadmapProps> = ({
  learningPath,
  courseTitle,
  onOpenLesson,
  onNavigateCourse,
}) => {
  const [filter, setFilter] = useState<'ALL' | 'MISSED' | 'CURRENT' | 'UPCOMING'>('ALL');

  const items = learningPath?.items || [];
  const progression = learningPath?.progression;

  const summary = useMemo(() => {
    if (learningPath?.summary) return learningPath.summary;
    return {
      total: items.length,
      completed: items.filter((i) => i.roadmap_status === 'COMPLETED').length,
      current: items.filter((i) => i.roadmap_status === 'CURRENT').length,
      missed: items.filter((i) => i.roadmap_status === 'MISSED').length,
      upcoming: items.filter((i) => i.roadmap_status === 'UPCOMING').length,
    };
  }, [learningPath?.summary, items]);

  const filteredItems = useMemo(() => {
    if (filter === 'ALL') return items;
    return items.filter((item) => item.roadmap_status === filter);
  }, [items, filter]);

  const progressPct = summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0;
  const unlockedPct =
    summary.total > 0
      ? Math.round((items.filter((i) => i.is_unlocked).length / summary.total) * 100)
      : 0;

  const earliestMissedCatchUp = items.find((i) => i.roadmap_status === 'MISSED' && i.is_unlocked);
  const nextUpcoming = items.find((i) => i.roadmap_status === 'UPCOMING');
  const activeToday = items.find((i) => i.roadmap_status === 'CURRENT');

  return (
    <section
      aria-label="Student Learning Path Roadmap"
      className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-purple-700 dark:text-purple-300">
            <Compass className="w-4 h-4" />
            <span>Learning Path Roadmap</span>
            {progression && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                  Day {progression.current_calendar_day} of {summary.total || 90}
                </span>
              </>
            )}
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {courseTitle || 'Your Structured Daily Journey'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track completed milestones, catch up on missed lessons, and preview upcoming scheduled day unlocks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {earliestMissedCatchUp ? (
            <button
              type="button"
              onClick={() => onOpenLesson(earliestMissedCatchUp)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Catch Up Day {String(earliestMissedCatchUp.day_number).padStart(2, '0')}</span>
            </button>
          ) : activeToday ? (
            <button
              type="button"
              onClick={() => onOpenLesson(activeToday)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Start Day {String(activeToday.day_number).padStart(2, '0')}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onNavigateCourse}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Full Curriculum</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Journey Summary Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
            Current Progress
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <strong className="text-xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
              {progressPct}%
            </strong>
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {summary.completed}/{summary.total} Done
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
            Available Today
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <strong className="text-xl font-black text-purple-700 dark:text-purple-400 tabular-nums">
              {summary.current}
            </strong>
            <span className="text-[11px] font-semibold text-slate-500">
              {activeToday ? `Day ${String(activeToday.day_number).padStart(2, '0')} Ready` : 'All caught up'}
            </span>
          </div>
        </div>

        <div
          className={`p-3.5 rounded-2xl border ${
            summary.missed > 0
              ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50'
              : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/70 dark:border-slate-700/70'
          }`}
        >
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
            Missed Lessons
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <strong
              className={`text-xl font-black tabular-nums ${
                summary.missed > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-800 dark:text-slate-200'
              }`}
            >
              {summary.missed}
            </strong>
            <span className="text-[11px] font-semibold text-slate-500">
              {summary.missed > 0 ? 'Needs catch-up' : 'Zero missed'}
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
            Upcoming Unlocks
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <strong className="text-xl font-black text-slate-800 dark:text-slate-200 tabular-nums">
              {summary.upcoming}
            </strong>
            <span className="text-[11px] font-semibold text-slate-500 truncate">
              {nextUpcoming
                ? `Next: ${formatShortDate(nextUpcoming.unlock_date)}`
                : 'Final milestones'}
            </span>
          </div>
        </div>
      </div>

      {/* Overall Progress Spine */}
      {items.length > 0 && (
        <div className="space-y-2">
          <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
            <div
              className="h-full bg-purple-200 dark:bg-purple-900/60 transition-all duration-500 rounded-full"
              style={{ width: `${unlockedPct}%` }}
            />
            <div
              className="h-full bg-emerald-600 transition-all duration-500 rounded-full absolute top-0 left-0"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Completed</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-purple-700 dark:text-purple-400">
                <Unlock className="w-3.5 h-3.5" />
                <span>Current / Unlocked</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Missed</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                <Lock className="w-3.5 h-3.5" />
                <span>Upcoming Lock</span>
              </span>
            </div>

            {/* Interactive Filter Bar */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {(
                [
                  { id: 'ALL', label: `All (${summary.total})` },
                  { id: 'MISSED', label: `Missed (${summary.missed})` },
                  { id: 'CURRENT', label: `Current (${summary.current})` },
                  { id: 'UPCOMING', label: `Upcoming (${summary.upcoming})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    filter === tab.id
                      ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Visual Connected Roadmap Nodes */}
      {items.length === 0 ? (
        <div className="p-8 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Learning Path Ready to Begin
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Open your enrolled curriculum to load Day 1 classes and start building your learning streak.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateCourse}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
          >
            Go to My Course
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500">
          No lessons match the selected roadmap filter.{' '}
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className="text-purple-700 dark:text-purple-300 font-bold underline cursor-pointer"
          >
            Show all roadmap steps
          </button>
        </div>
      ) : (
        <div className="relative overflow-x-auto pb-2">
          <div className="flex items-stretch gap-3.5 min-w-max">
            {filteredItems.map((item, idx) => {
              const isCompleted = item.roadmap_status === 'COMPLETED';
              const isMissed = item.roadmap_status === 'MISSED';
              const isCurrent = item.roadmap_status === 'CURRENT';
              const dayStr = String(item.day_number).padStart(2, '0');

              return (
                <div key={item.id} className="flex items-center gap-2.5">
                  <div
                    className={`w-60 rounded-2xl p-4 border flex flex-col justify-between gap-3 transition-all ${
                      isCompleted
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50'
                        : isMissed
                        ? 'bg-amber-50/75 dark:bg-amber-950/25 border-amber-300 dark:border-amber-800/60'
                        : isCurrent
                        ? 'bg-purple-50/70 dark:bg-purple-950/25 border-purple-300 dark:border-purple-700 shadow-xs'
                        : 'bg-slate-50/90 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-800'
                    }`}
                  >
                    {/* Node Milestone Marker & Day Header */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                              isCompleted
                                ? 'bg-emerald-600 text-white'
                                : isMissed
                                ? 'bg-amber-600 text-white'
                                : isCurrent
                                ? 'bg-purple-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {isCompleted ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : isMissed ? (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            ) : isCurrent ? (
                              <PlayCircle className="w-3.5 h-3.5" />
                            ) : (
                              <Lock className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <span className="text-xs font-black text-slate-900 dark:text-white tabular-nums">
                            Day {dayStr}
                          </span>
                        </div>

                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatShortDate(item.unlock_date)}
                        </span>
                      </div>

                      {/* Title & Module Context */}
                      <div>
                        <h3 className="text-xs font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2 min-h-[2.25rem]">
                          {item.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                          {item.module_title} · {item.duration}
                        </p>
                      </div>
                    </div>

                    {/* Explicit Status & Interactive Action */}
                    <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        {isCompleted ? (
                          <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Completed</span>
                          </span>
                        ) : isMissed ? (
                          <span className="text-amber-800 dark:text-amber-300 inline-flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{item.is_unlocked ? 'Missed · Catch up' : 'Missed · Locked'}</span>
                          </span>
                        ) : isCurrent ? (
                          <span className="text-purple-700 dark:text-purple-300 inline-flex items-center gap-1">
                            <Unlock className="w-3.5 h-3.5 shrink-0" />
                            <span>{item.is_viewed ? 'In Progress' : 'Unlocked Today'}</span>
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 tabular-nums">
                            <Calendar className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {item.days_until_unlock > 0
                                ? `Unlocks in ${item.days_until_unlock}d`
                                : 'Complete prior day'}
                            </span>
                          </span>
                        )}
                      </div>

                      {item.is_unlocked ? (
                        <button
                          type="button"
                          onClick={() => onOpenLesson(item)}
                          className={`w-full py-1.5 px-3 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                            isCompleted
                              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50'
                              : isMissed
                              ? 'bg-amber-600 text-white hover:bg-amber-700'
                              : 'bg-purple-600 text-white hover:bg-purple-700'
                          }`}
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>
                            {isCompleted ? 'Review Class' : isMissed ? 'Catch Up Now' : 'Start Lesson'}
                          </span>
                        </button>
                      ) : (
                        <div className="w-full py-1.5 px-3 rounded-xl text-[11px] font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5 whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Scheduled {formatShortDate(item.unlock_date)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Connector Line between Sequential Nodes */}
                  {idx < filteredItems.length - 1 && (
                    <div
                      aria-hidden="true"
                      className={`w-5 h-0.5 shrink-0 rounded-full ${
                        isCompleted ? 'bg-emerald-400' : isMissed ? 'bg-amber-300' : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

export default LearningPathRoadmap;
