import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../services/api.ts';
import type { DailyGoalMilestone, StudentDailyGoal } from '../../types/index.ts';
import { CircularProgress } from '../common/CircularProgress.tsx';
import { ProgressBar } from '../common/ProgressBar.tsx';
import {
  CheckCircle2,
  Circle,
  BookOpen,
  FileCheck2,
  HelpCircle,
  Zap,
  Target,
  Plus,
  Play,
  Pause,
  Check,
  Sliders,
  ArrowUpRight,
  Trash2,
  Clock,
  History,
  Trophy,
  X,
} from 'lucide-react';

interface DailyGoalsWidgetProps {
  initialGoal?: StudentDailyGoal | null;
  streakCount?: number;
  courseTitle?: string;
  onOpenLesson?: (lessonId: string) => void;
  onOpenQuizModal?: (quizId: string) => void;
  onNavigate?: (path: string) => void;
  onGoalUpdated?: () => void;
}

const CATEGORY_LABEL: Record<DailyGoalMilestone['category'], string> = {
  LESSON: 'Lesson',
  ASSIGNMENT: 'Deliverable',
  QUIZ: 'Checkpoint',
  PRACTICE: 'Practice',
  CUSTOM: 'Custom Goal',
};

function renderCategoryIcon(category: DailyGoalMilestone['category'], completed: boolean) {
  const colorClass = completed
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-slate-600 dark:text-slate-300';
  switch (category) {
    case 'LESSON':
      return <BookOpen className={`w-4 h-4 ${colorClass}`} />;
    case 'ASSIGNMENT':
      return <FileCheck2 className={`w-4 h-4 ${colorClass}`} />;
    case 'QUIZ':
      return <HelpCircle className={`w-4 h-4 ${colorClass}`} />;
    case 'PRACTICE':
      return <Zap className={`w-4 h-4 ${colorClass}`} />;
    case 'CUSTOM':
    default:
      return <Target className={`w-4 h-4 ${colorClass}`} />;
  }
}

export const DailyGoalsWidget: React.FC<DailyGoalsWidgetProps> = ({
  initialGoal,
  streakCount,
  courseTitle,
  onOpenLesson,
  onOpenQuizModal,
  onNavigate,
  onGoalUpdated,
}) => {
  const [goal, setGoal] = useState<StudentDailyGoal | null>(initialGoal || null);
  const [isLoading, setIsLoading] = useState(!initialGoal);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Add custom milestone state
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customMinutes, setCustomMinutes] = useState<number>(25);
  const [isSubmittingCustom, setIsSubmittingCustom] = useState(false);

  // Target hours configuration state
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [targetHoursInput, setTargetHoursInput] = useState<number>(
    initialGoal?.target_hours ||
      (initialGoal?.target_minutes ? Number((initialGoal.target_minutes / 60).toFixed(1)) : 2.0)
  );
  const [isSavingTarget, setIsSavingTarget] = useState(false);

  // Live focus stopwatch state
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerTopic, setTimerTopic] = useState('Focused Study Sprint');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (initialGoal) {
      setGoal(initialGoal);
      setTargetHoursInput(
        initialGoal.target_hours ||
          (initialGoal.target_minutes ? Number((initialGoal.target_minutes / 60).toFixed(1)) : 2.0)
      );
      setIsLoading(false);
    } else {
      void fetchGoal();
    }
  }, [initialGoal]);

  useEffect(() => {
    if (isTimerRunning) {
      timerRef.current = setInterval(() => {
        setTimerSeconds((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isTimerRunning]);

  const fetchGoal = async () => {
    setIsLoading(true);
    setErrorBanner(null);
    try {
      const data = await api.getDailyGoal();
      setGoal(data);
      const hrs = data.target_hours || (data.target_minutes ? Number((data.target_minutes / 60).toFixed(1)) : 2.0);
      setTargetHoursInput(hrs);
    } catch (err: any) {
      setErrorBanner(err?.message || 'Unable to sync today’s daily goals.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleMilestone = async (milestone: DailyGoalMilestone) => {
    if (togglingId) return;
    setTogglingId(milestone.id);
    setErrorBanner(null);
    setFeedbackBanner(null);
    try {
      const res = await api.toggleDailyGoalMilestone({
        milestone_id: milestone.id,
        completed: !milestone.completed,
      });
      if (res?.goal) {
        setGoal(res.goal);
      }
      if (res?.message) {
        setFeedbackBanner(res.message);
      }
      if (onGoalUpdated) onGoalUpdated();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Could not update milestone status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleCreateCustomMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customTitle.trim();
    if (clean.length < 2 || isSubmittingCustom) return;
    setIsSubmittingCustom(true);
    setErrorBanner(null);
    try {
      const res = await api.addCustomDailyGoalMilestone({
        title: clean,
        estimated_minutes: customMinutes,
      });
      if (res?.goal) setGoal(res.goal);
      setCustomTitle('');
      setCustomMinutes(25);
      setIsAddingCustom(false);
      setFeedbackBanner('Added personal milestone to today’s goals.');
      if (onGoalUpdated) onGoalUpdated();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Failed to add custom milestone.');
    } finally {
      setIsSubmittingCustom(false);
    }
  };

  const handleDeleteCustomMilestone = async (milestoneId: string) => {
    if (togglingId) return;
    setTogglingId(milestoneId);
    setErrorBanner(null);
    try {
      const res = await api.deleteCustomDailyGoalMilestone(milestoneId);
      if (res?.goal) setGoal(res.goal);
      if (onGoalUpdated) onGoalUpdated();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Failed to delete custom milestone.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleAddStudyHours = async (hoursToAdd: number, topicTitle?: string) => {
    const minsToAdd = Math.round(hoursToAdd * 60);
    setErrorBanner(null);
    try {
      const updated = await api.updateDailyGoal({
        add_hours: hoursToAdd,
        add_minutes: minsToAdd,
        session_entry: {
          title: topicTitle || `Focus Session (${hoursToAdd}h)`,
          duration_minutes: minsToAdd,
        },
      });
      if (updated?.goal) setGoal(updated.goal);
      setFeedbackBanner(`Logged +${minsToAdd} mins to today’s study engagement.`);
      if (onGoalUpdated) onGoalUpdated();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Failed to log study time.');
    }
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingTarget(true);
    setErrorBanner(null);
    try {
      const hrs = Math.max(0.5, Math.min(12, Number(targetHoursInput) || 2.0));
      const updated = await api.updateDailyGoal({
        target_hours: hrs,
        target_minutes: Math.round(hrs * 60),
      });
      if (updated?.goal) setGoal(updated.goal);
      setIsEditingTarget(false);
      if (onGoalUpdated) onGoalUpdated();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Failed to update target study hours.');
    } finally {
      setIsSavingTarget(false);
    }
  };

  const handleFinishTimerSession = async () => {
    setIsTimerRunning(false);
    if (timerSeconds < 30) {
      setTimerSeconds(0);
      return;
    }
    const minutes = Math.max(1, Math.round(timerSeconds / 60));
    const hours = Number((minutes / 60).toFixed(2));
    await handleAddStudyHours(hours, timerTopic);
    setTimerSeconds(0);
  };

  const handleOpenMilestoneTarget = (m: DailyGoalMilestone) => {
    if (m.lesson_id && onOpenLesson) {
      onOpenLesson(m.lesson_id);
      return;
    }
    if (m.quiz_id && onOpenQuizModal) {
      onOpenQuizModal(m.quiz_id);
      return;
    }
    if (m.route && onNavigate) {
      onNavigate(m.route);
    }
  };

  const formatTimer = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (isLoading || !goal) {
    return (
      <section className="bg-white/95 dark:bg-slate-900/95 rounded-3xl p-6 shadow-sm border border-slate-200/70 dark:border-slate-800 flex items-center justify-center py-10">
        <div className="w-5 h-5 border-2 border-purple-600 border-t-transparent rounded-full animate-spin mr-2.5" />
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Loading today’s daily goals...
        </span>
      </section>
    );
  }

  const milestones: DailyGoalMilestone[] = Array.isArray(goal.milestones) ? goal.milestones : [];
  const completedCount = milestones.filter((m) => m.completed).length;
  const totalCount = milestones.length;
  const milestonePct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const targetHours = goal.target_hours || Number(((goal.target_minutes || 120) / 60).toFixed(1));
  const completedHours =
    goal.completed_hours !== undefined
      ? goal.completed_hours
      : Number(((goal.completed_minutes || 0) / 60).toFixed(1));
  const hoursPct = Math.min(100, Math.round((completedHours / (targetHours || 1)) * 100));
  const displayStreak = typeof streakCount === 'number' ? streakCount : (goal.streak_count ?? 0);
  const sessions = Array.isArray(goal.sessions) ? goal.sessions : [];

  return (
    <section
      aria-label="Daily Goals"
      className="bg-white/95 dark:bg-slate-900/95 rounded-3xl p-6 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-5"
    >
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
              Daily Goals
            </h2>
            {goal.goal_met && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <Trophy className="w-3.5 h-3.5" />
                <span>Daily Target Complete (+50 XP)</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
            <span>{goal.date}</span>
            <span>·</span>
            <span>{courseTitle || 'Active Track'}</span>
            <span>·</span>
            <span className="text-slate-700 dark:text-slate-200 font-semibold">
              {completedCount}/{totalCount} milestones done
            </span>
            <span>·</span>
            <span>{displayStreak}d streak</span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setIsAddingCustom((v) => !v);
              setIsEditingTarget(false);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 dark:bg-purple-600 dark:hover:bg-purple-500 text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAddingCustom ? 'Cancel' : 'Add Goal'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsEditingTarget((v) => !v);
              setIsAddingCustom(false);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{isEditingTarget ? 'Close' : 'Target Hours'}</span>
          </button>
        </div>
      </div>

      {/* Inline Feedback / Error Alerts */}
      {feedbackBanner && (
        <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/80 flex items-center justify-between gap-3 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          <span>{feedbackBanner}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 cursor-pointer shrink-0"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorBanner && (
        <div className="px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200/80 dark:border-rose-800/80 flex items-center justify-between gap-3 text-xs font-medium text-rose-700 dark:text-rose-200">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-rose-600 hover:text-rose-800 cursor-pointer shrink-0"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Inline Add Custom Daily Milestone Drawer */}
      {isAddingCustom && (
        <form
          onSubmit={handleCreateCustomMilestone}
          className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <div className="flex-1 min-w-0">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Personal Learning Milestone
            </label>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="e.g., Revise REST API error handling notes"
              maxLength={120}
              required
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-purple-500"
            />
          </div>
          <div className="w-full sm:w-32 shrink-0">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Est. Duration
            </label>
            <select
              value={customMinutes}
              onChange={(e) => setCustomMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-purple-500"
            >
              <option value={15}>15 mins</option>
              <option value={25}>25 mins</option>
              <option value={45}>45 mins</option>
              <option value={60}>60 mins</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={isSubmittingCustom || customTitle.trim().length < 2}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSubmittingCustom ? 'Adding...' : 'Save Goal'}
          </button>
        </form>
      )}

      {/* Inline Target Hours Editor */}
      {isEditingTarget && (
        <form
          onSubmit={handleSaveTarget}
          className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <div className="flex-1">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Daily Study Hour Target (0.5 – 12 hrs)
            </label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="12"
              value={targetHoursInput}
              onChange={(e) => setTargetHoursInput(Number(e.target.value))}
              className="w-full sm:w-44 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white tabular-nums focus:outline-hidden focus:border-purple-500"
            />
          </div>
          <button
            type="submit"
            disabled={isSavingTarget}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSavingTarget ? 'Saving...' : 'Update Target'}
          </button>
        </form>
      )}

      {/* Main Split Grid: Milestones (Left 7 cols) & Engagement Gauge + Focus Sprint (Right 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Active Learning Milestones */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Active Learning Milestones
            </h3>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
              {completedCount} of {totalCount} completed ({milestonePct}%)
            </span>
          </div>

          {/* Segmented Milestone Progress Strip */}
          {totalCount > 0 && (
            <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${totalCount}, minmax(0, 1fr))` }}>
              {milestones.map((m) => (
                <div
                  key={`seg_${m.id}`}
                  title={`${m.title} — ${m.completed ? 'Completed' : 'Pending'}`}
                  className={`h-1.5 rounded-full transition-colors ${
                    m.completed ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Milestones List */}
          {milestones.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              No milestones scheduled yet. Click “Add Goal” to set a learning milestone for today.
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
              {milestones.map((milestone) => {
                const isBusy = togglingId === milestone.id;
                const hasDestination = Boolean(milestone.lesson_id || milestone.quiz_id || milestone.route);

                return (
                  <div
                    key={milestone.id}
                    className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      milestone.completed ? 'bg-emerald-50/40 dark:bg-emerald-950/15' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border ${
                          milestone.completed
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700'
                        }`}
                      >
                        {renderCategoryIcon(milestone.category, milestone.completed)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold leading-snug ${
                            milestone.completed
                              ? 'text-slate-500 dark:text-slate-400 line-through'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {milestone.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                          <span className="font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {CATEGORY_LABEL[milestone.category]}
                          </span>
                          <span>·</span>
                          <span className="truncate max-w-[210px]">{milestone.subtitle}</span>
                          <span>·</span>
                          <span className="whitespace-nowrap">{milestone.estimated_minutes}m</span>
                          <span>·</span>
                          <span className="font-semibold text-purple-600 dark:text-purple-400 whitespace-nowrap">
                            +{milestone.xp_reward} XP
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      {hasDestination && (
                        <button
                          type="button"
                          onClick={() => handleOpenMilestoneTarget(milestone)}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <span>Open</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      )}

                      {milestone.is_custom && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomMilestone(milestone.id)}
                          disabled={isBusy}
                          aria-label={`Remove ${milestone.title}`}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleMilestone(milestone)}
                        disabled={isBusy}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
                          milestone.completed
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-purple-600 hover:bg-purple-700 text-white'
                        }`}
                      >
                        {milestone.completed ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isBusy ? 'Saving...' : 'Completed'}</span>
                          </>
                        ) : (
                          <>
                            <Circle className="w-3.5 h-3.5" />
                            <span>{isBusy ? 'Saving...' : 'Mark Complete'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Completion Ring, Study Engagement & Live Stopwatch */}
        <div className="lg:col-span-5 space-y-4">
          {/* Engagement Summary Card */}
          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex items-center gap-4">
            <div className="shrink-0">
              <CircularProgress
                value={milestonePct}
                size={84}
                strokeWidth={7}
                sublabel="goals"
                color={milestonePct === 100 ? '#10B981' : '#7C3AED'}
              />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Daily Study Time
                </span>
                <span className="text-xs font-extrabold font-mono text-slate-900 dark:text-white tabular-nums">
                  {completedHours} / {targetHours}h
                </span>
              </div>
              <ProgressBar
                value={hoursPct}
                height="h-2"
                color={hoursPct >= 100 ? 'bg-emerald-500' : 'bg-purple-600'}
              />
              <div className="flex items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => handleAddStudyHours(0.5, 'Quick Study Sprint (+30m)')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-purple-400 transition-colors cursor-pointer whitespace-nowrap"
                >
                  +30m
                </button>
                <button
                  type="button"
                  onClick={() => handleAddStudyHours(1.0, 'Deep Focus Block (+1h)')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-purple-400 transition-colors cursor-pointer whitespace-nowrap"
                >
                  +1h
                </button>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-auto tabular-nums">
                  {hoursPct}% of time target
                </span>
              </div>
            </div>
          </div>

          {/* Live Study Stopwatch */}
          <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-purple-400" />
                <span>Focus Stopwatch</span>
              </span>
              <span
                className={`text-[10px] font-mono font-bold ${
                  isTimerRunning ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                {isTimerRunning ? 'RUNNING' : 'READY'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-2xl font-black font-mono tracking-tight tabular-nums text-white">
                  {formatTimer(timerSeconds)}
                </div>
                <input
                  type="text"
                  value={timerTopic}
                  onChange={(e) => setTimerTopic(e.target.value)}
                  placeholder="Session focus topic..."
                  maxLength={90}
                  className="w-full text-[11px] text-slate-300 bg-transparent border-b border-slate-700 focus:border-purple-400 focus:outline-hidden py-0.5 mt-0.5"
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!isTimerRunning ? (
                  <button
                    type="button"
                    onClick={() => setIsTimerRunning(true)}
                    className="p-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white transition-colors cursor-pointer"
                    aria-label="Start focus timer"
                  >
                    <Play className="w-4 h-4 fill-white" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsTimerRunning(false)}
                    className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors cursor-pointer"
                    aria-label="Pause focus timer"
                  >
                    <Pause className="w-4 h-4 fill-slate-950" />
                  </button>
                )}

                {timerSeconds > 0 && (
                  <button
                    type="button"
                    onClick={handleFinishTimerSession}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Log Time</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Today's Engagement Activity Log */}
          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-purple-600" />
                <span>Today’s Engagement Log ({sessions.length})</span>
              </span>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                {goal.completed_minutes || 0}m logged
              </span>
            </div>

            {sessions.length === 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 py-2">
                Mark a milestone complete or log focus time to record today’s engagement history.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                {sessions.slice(0, 6).map((sess) => (
                  <div
                    key={sess.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-[11px] gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate">
                        {sess.title}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                        {sess.timestamp}
                      </span>
                    </div>
                    <span className="font-bold font-mono text-[11px] text-purple-700 dark:text-purple-300 tabular-nums shrink-0">
                      +{sess.duration_hours && sess.duration_hours >= 1 ? `${sess.duration_hours}h` : `${sess.duration_minutes}m`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
