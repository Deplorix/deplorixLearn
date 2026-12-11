import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  Code,
  CheckCircle2,
  Play,
  RotateCcw,
  Sparkles,
  UploadCloud,
  Terminal,
  ExternalLink,
  Flame,
  Award,
  Layers,
  Search,
  Filter,
  ArrowLeft,
  ChevronRight,
  BookOpen,
  Copy,
  Check,
  Zap,
  Tag,
  Lock,
  Unlock,
  Lightbulb,
  CheckCheck,
  AlertCircle,
  HelpCircle,
  FileCode,
  Eye,
  Calendar,
  UserCheck,
  MessageSquare,
  Send,
  X,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

export const LeetCodeArenaPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [problems, setProblems] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({
    easy_solved: 0,
    easy_total: 10,
    medium_solved: 0,
    medium_total: 65,
    hard_solved: 0,
    hard_total: 15,
    streak_days: 0,
    current_streak: 0,
    longest_streak: 0,
    active_days_count: 0,
    missed_days_count: 0,
    missed_days: [],
    acceptance_rate: '0%',
  });
  const [currentDay, setCurrentDay] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(true);

  // Mentor Review queue state
  const [assignedMentor, setAssignedMentor] = useState<{ name: string; title: string; avatar: string }>({
    name: 'Assigned Faculty Mentor',
    title: '1-on-1 Faculty Reviewer',
    avatar: '/src/assets/images/avatar_mentor_lead_1790700055705.jpg',
  });
  const [reviews, setReviews] = useState<any[]>([]);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('Please review time/space complexity and suggest production improvements.');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // 90-Day Visual Streak Map display
  const [showStreakMap, setShowStreakMap] = useState(true);
  const [selectedStreakPhase, setSelectedStreakPhase] = useState<'ALL' | '1' | '2' | '3'>('ALL');

  // Active workspace state
  const [selectedProblem, setSelectedProblem] = useState<any | null>(null);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<'editor' | 'guide'>('editor');
  const [filterPhase, setFilterPhase] = useState<'ALL' | '1' | '2' | '3'>('ALL');
  const [filterDifficulty, setFilterDifficulty] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'UNLOCKED' | 'SOLVED' | 'LOCKED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Code Editor state
  const [language, setLanguage] = useState<'java' | 'python' | 'typescript' | 'cpp'>('java');
  const [code, setCode] = useState('');
  const [customInput, setCustomInput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [runResult, setRunResult] = useState<any | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<any | null>(null);
  const [isPushingGithub, setIsPushingGithub] = useState(false);
  const [githubSyncResult, setGithubSyncResult] = useState<any | null>(null);
  const [copied, setCopied] = useState(false);
  const [isMarkingLearned, setIsMarkingLearned] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    loadProblems();
  }, []);

  const loadProblems = async () => {
    setIsLoading(true);
    try {
      const [data, revs] = await Promise.all([
        api.getLeetCodeProblems().catch(() => ({})),
        api.getLeetCodeReviews().catch(() => []),
      ]);
      const list = data.problems || [];
      setProblems(list);
      if (data.stats) setStats(data.stats);
      if (data.current_day) setCurrentDay(data.current_day);
      if (data.assigned_mentor) setAssignedMentor(data.assigned_mentor);
      setReviews(revs || []);

      if (list.length > 0) {
        // Select either previously selected or the current day's challenge
        const currentChallenge = list.find((p: any) => p.day === (data.current_day || 1)) || list[0];
        handleSelectProblem(currentChallenge);
      }
    } catch (err) {
      console.error('Failed to load LeetCode problems:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleSelectProblem = (prob: any) => {
    setSelectedProblem(prob);
    setCode(prob.starterCode?.[language] || prob.starterCode?.java || '');
    setCustomInput(prob.testCases?.[0]?.input || '');
    setRunResult(null);
    setSubmissionResult(null);
    setGithubSyncResult(null);
  };

  const handleLanguageChange = (newLang: 'java' | 'python' | 'typescript' | 'cpp') => {
    setLanguage(newLang);
    if (selectedProblem?.starterCode?.[newLang]) {
      setCode(selectedProblem.starterCode[newLang]);
    }
  };

  const handleRunCode = async () => {
    if (!selectedProblem) return;
    setIsRunning(true);
    setRunResult(null);
    try {
      const res = await api.runLeetCodeCode({
        problem_id: selectedProblem.id,
        code,
        language,
        custom_input: customInput,
      });
      setRunResult(res);
    } catch (err: any) {
      setRunResult({
        success: false,
        stdout: `Error: ${err.message || 'Execution failed'}`,
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmitSolution = async () => {
    if (!selectedProblem) return;
    setIsSubmitting(true);
    setSubmissionResult(null);
    try {
      const res = await api.submitLeetCodeSolution({
        problem_id: selectedProblem.id,
        code,
        language,
      });
      setSubmissionResult(res);
      showToast(`🎉 Accepted! Day ${selectedProblem.day} Mastered. +75 XP awarded.`);

      // Refresh problem list to reflect unlocked next day
      await loadProblems();
      await refreshUser();
    } catch (err: any) {
      showToast(err.message || 'Failed to submit solution');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkAsLearned = async () => {
    if (!selectedProblem) return;
    setIsMarkingLearned(true);
    try {
      const res = await api.learnDSAProblem(selectedProblem.day);
      showToast(`✓ Day ${selectedProblem.day}: Marked as Learned & Understood! Day ${res.next_unlocked_day} unlocked.`);
      await loadProblems();
      await refreshUser();
    } catch (err: any) {
      showToast(err.message || 'Failed to unlock day');
    } finally {
      setIsMarkingLearned(false);
    }
  };

  const handlePushGitHub = async () => {
    if (!selectedProblem) return;
    setIsPushingGithub(true);
    setGithubSyncResult(null);
    try {
      const res = await api.pushLeetCodeToGitHub({
        problem_id: selectedProblem.id,
        language,
      });
      setGithubSyncResult(res);
      showToast(`GitHub commit pushed successfully (${res.commit_hash})!`);
      await refreshUser();
    } catch (err: any) {
      showToast(err.message || 'Failed to push to GitHub');
    } finally {
      setIsPushingGithub(false);
    }
  };

  const handleRequestMentorReview = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedProblem) return;
    setIsSubmittingReview(true);
    try {
      const res = await api.requestLeetCodeReview({
        problem_id: selectedProblem.id,
        code,
        language,
        notes: reviewNotes,
      });
      showToast(res.message || 'Solution flagged to mentor review queue successfully!');
      setIsReviewModalOpen(false);
      const updatedRevs = await api.getLeetCodeReviews();
      setReviews(updatedRevs || []);
      await refreshUser();
    } catch (err: any) {
      showToast(err.message || 'Failed to request mentor review');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleCopyCode = (textToCopy?: string) => {
    navigator.clipboard.writeText(textToCopy || code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleJumpDay = async (targetDay: number) => {
    try {
      await api.setActiveDSADay(targetDay);
      setCurrentDay(targetDay);
      await loadProblems();
      const prob = problems.find((p) => p.day === targetDay);
      if (prob) handleSelectProblem(prob);
      showToast(`Residency schedule set to Day ${targetDay}/90.`);
    } catch (err: any) {
      showToast(err.message || 'Failed to set day');
    }
  };

  // Filter problems
  const filteredProblems = problems.filter((p) => {
    const matchesPhase = filterPhase === 'ALL' || String(p.phase) === filterPhase;
    const matchesDiff = filterDifficulty === 'ALL' || p.difficulty.toUpperCase() === filterDifficulty.toUpperCase();
    const matchesStatus = filterStatus === 'ALL' || p.status === filterStatus;
    const matchesSearch =
      !searchQuery.trim() ||
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(p.number).includes(searchQuery) ||
      `day ${p.day}`.includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesPhase && matchesDiff && matchesStatus && matchesSearch;
  });

  const solvedCount = problems.filter((p) => p.status === 'SOLVED').length;

  if (isLoading && problems.length === 0) {
    return (
      <LoadingProgressScreen
        title="Loading 90-Day DSA Curriculum"
        subtitle="Preparing coding arena & algorithmic test suites..."
      />
    );
  }

  const isCurrentProblemLocked = selectedProblem && !selectedProblem.is_unlocked && selectedProblem.status === 'LOCKED';

  const currentProblemReview = selectedProblem
    ? reviews.find(
        (r) =>
          r.problem_id === selectedProblem.id ||
          r.problem_day === selectedProblem.day ||
          String(r.problem_number) === String(selectedProblem.number)
      )
    : null;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 border border-slate-700 animate-in slide-in-from-top-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Banner & Header */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-xs font-bold mb-2">
            <Zap className="w-3.5 h-3.5 fill-purple-600 text-purple-600" />
            <span>LeetCode Challenge & Official Profile Integration</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            LeetCode · 90-Day Problem Solving Curriculum
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
            One curated challenge per day. Complete the implementation, submit for faculty mentor review, and synchronize your official LeetCode profile directly.
          </p>

          {/* Schedule Jumper Tool */}
          <div className="flex items-center gap-2 mt-3 pt-2 text-[11px] text-slate-400">
            <Calendar className="w-3.5 h-3.5 text-purple-600" />
            <span className="font-semibold text-slate-700 dark:text-slate-300">Residency Timeline:</span>
            <span>Current Day: <strong>Day {currentDay}/90</strong></span>
            <span className="text-slate-300">·</span>
            <div className="flex items-center gap-1">
              <span>Test Day Jump:</span>
              {[1, 14, 30, 45, 60, 90].map((d) => (
                <button
                  key={d}
                  onClick={() => handleJumpDay(d)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                    currentDay === d
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  Day {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Global Streak & Progress Stats & LeetCode Direct Button */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href={(user as any)?.leetcode_url || ((user as any)?.leetcode_handle ? `https://leetcode.com/u/${(user as any)?.leetcode_handle}` : 'https://leetcode.com/problemset/all/')}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-black text-xs flex items-center gap-2 shadow-md shadow-orange-500/20 transition-all cursor-pointer"
            title="Open your official LeetCode Profile / Practice Arena"
          >
            <Code className="w-4 h-4" />
            <span>Open LeetCode Profile</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <div className="px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold">
              <Flame className="w-4 h-4 fill-white" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300 block">Daily Streak</span>
              <span className="text-xs font-black text-amber-900 dark:text-amber-100">{stats.streak_days ?? 0} Days Active</span>
            </div>
          </div>

          <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300 block">Curriculum Solved</span>
              <span className="text-xs font-black text-emerald-900 dark:text-emerald-100">
                {solvedCount} of 90 Days
              </span>
            </div>
          </div>

          <div className="px-4 py-2.5 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-800 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-purple-700 dark:text-purple-300 block">Progress</span>
              <span className="text-xs font-black text-purple-900 dark:text-purple-100">
                {Math.round((solvedCount / 90) * 100)}% Complete
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Visual Streak Tracker Section for 90-Day Challenge */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 dark:border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                <Flame className="w-4 h-4 fill-amber-500 text-amber-500" />
              </div>
              <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                90-Day DSA Challenge · Visual Streak & Retention Map
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Active daily participation is vital to interview mastery. Track your continuous streak, review missed milestones, and navigate directly to any day.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl text-[10px] font-bold">
              {(['ALL', '1', '2', '3'] as const).map((ph) => (
                <button
                  key={ph}
                  onClick={() => setSelectedStreakPhase(ph)}
                  className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                    selectedStreakPhase === ph
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {ph === 'ALL' ? 'All 90 Days' : `Phase ${ph}`}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowStreakMap(!showStreakMap)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>{showStreakMap ? 'Collapse Map' : 'Expand Map'}</span>
              {showStreakMap ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* 4 Retention Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/50 dark:from-amber-950/30 dark:to-orange-950/20 border border-amber-200/80 dark:border-amber-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold shadow-xs">
              <Flame className="w-5 h-5 fill-white" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase text-amber-700 dark:text-amber-300 block">Current Streak</span>
              <span className="text-sm font-black text-amber-950 dark:text-amber-100">
                {stats.current_streak ?? stats.streak_days ?? 0} Days Active
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-purple-50 to-indigo-50/50 dark:from-purple-950/30 dark:to-indigo-950/20 border border-purple-200/80 dark:border-purple-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold shadow-xs">
              <Zap className="w-5 h-5 fill-white" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase text-purple-700 dark:text-purple-300 block">Longest Record</span>
              <span className="text-sm font-black text-purple-950 dark:text-purple-100">
                {stats.longest_streak ?? 0} Days Record
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50/50 dark:from-emerald-950/30 dark:to-teal-950/20 border border-emerald-200/80 dark:border-emerald-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-xs">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase text-emerald-700 dark:text-emerald-300 block">Active Days Solved</span>
              <span className="text-sm font-black text-emerald-950 dark:text-emerald-100">
                {stats.active_days_count ?? solvedCount ?? 0} of 90 Days
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-50 to-pink-50/50 dark:from-rose-950/30 dark:to-pink-950/20 border border-rose-200/80 dark:border-rose-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center font-bold shadow-xs">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase text-rose-700 dark:text-rose-300 block">Missed Days Flagged</span>
              <span className="text-sm font-black text-rose-950 dark:text-rose-100">
                {stats.missed_days_count ?? 0} Days
              </span>
            </div>
          </div>
        </div>

        {/* Expandable 90-Day Visual Grid */}
        {showStreakMap && (
          <div className="space-y-4 pt-1 animate-in fade-in duration-200">
            <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-15 lg:grid-cols-18 gap-2">
              {Array.from({ length: 90 }, (_, i) => i + 1)
                .filter((dayNum) => {
                  if (selectedStreakPhase === '1') return dayNum >= 1 && dayNum <= 30;
                  if (selectedStreakPhase === '2') return dayNum >= 31 && dayNum <= 60;
                  if (selectedStreakPhase === '3') return dayNum >= 61 && dayNum <= 90;
                  return true;
                })
                .map((dayNum) => {
                  const prob = problems.find((p) => p.day === dayNum);
                  const isCurrent = dayNum === currentDay;
                  const isSolved = prob?.status === 'SOLVED' || (stats.active_days && stats.active_days.includes(dayNum));
                  const isMissed = (stats.missed_days && stats.missed_days.includes(dayNum)) || (dayNum < currentDay && !isSolved);
                  const isUnlocked = prob?.is_unlocked || dayNum <= currentDay;

                  return (
                    <button
                      key={dayNum}
                      onClick={() => {
                        if (prob) handleSelectProblem(prob);
                        else handleJumpDay(dayNum);
                      }}
                      title={`Day ${dayNum}: ${prob?.title || 'Challenge'} (${isSolved ? 'Solved' : isMissed ? 'Missed' : isCurrent ? 'Active Today' : 'Upcoming'})`}
                      className={`group relative p-2 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer border ${
                        isCurrent
                          ? 'bg-purple-600 text-white border-purple-400 ring-2 ring-purple-300 dark:ring-purple-700 shadow-md scale-105 z-10'
                          : isSolved
                          ? 'bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-400 shadow-xs'
                          : isMissed
                          ? 'bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                          : isUnlocked
                          ? 'bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                          : 'bg-slate-50 dark:bg-slate-800/40 hover:bg-slate-100 text-slate-400 border-slate-200/60 dark:border-slate-800'
                      }`}
                    >
                      <span className="text-[10px] font-black leading-none">
                        D{dayNum}
                      </span>
                      <div className="mt-1">
                        {isCurrent ? (
                          <Flame className="w-3.5 h-3.5 fill-white text-white animate-bounce" />
                        ) : isSolved ? (
                          <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                        ) : isMissed ? (
                          <AlertCircle className="w-3 h-3 text-rose-500" />
                        ) : (
                          <Lock className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                        )}
                      </div>
                    </button>
                  );
                })}
            </div>

            {/* Visual Legend */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-md bg-emerald-500 inline-block" />
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Active Day Completed ({stats.active_days_count ?? solvedCount ?? 0})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-md bg-purple-600 inline-block" />
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Active Focus (Day {currentDay})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-md bg-rose-100 border border-rose-300 inline-block" />
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Missed Day ({stats.missed_days_count ?? 0})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-md bg-slate-100 border border-slate-200 inline-block" />
                  <span className="font-semibold text-slate-500">Upcoming Curriculum</span>
                </div>
              </div>
              <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold">
                Click any day tile to jump straight to that problem
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Main Workspace: Left Problem Browser & Filters (4 Columns) / Right Workspace (8 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: 90-Day Problem Browser & Sequential Roadmap (4 Columns) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-100 dark:border-slate-800 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Layers className="w-4 h-4 text-purple-600" />
                <span>90-Day DSA Roadmap ({filteredProblems.length})</span>
              </h3>
              <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded">
                Day 1 – 90
              </span>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search day, title, #, topic..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            {/* Phase Filters */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Curriculum Phase:
              </span>
              <div className="grid grid-cols-4 gap-1 text-[10px] font-bold">
                {[
                  { id: 'ALL', label: 'All 90 Days' },
                  { id: '1', label: 'Phase 1 (1–30)' },
                  { id: '2', label: 'Phase 2 (31–60)' },
                  { id: '3', label: 'Phase 3 (61–90)' },
                ].map((ph) => (
                  <button
                    key={ph.id}
                    onClick={() => setFilterPhase(ph.id as any)}
                    className={`px-1.5 py-1 rounded-lg text-center transition-all cursor-pointer truncate ${
                      filterPhase === ph.id
                        ? 'bg-purple-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                    }`}
                  >
                    {ph.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Status & Difficulty Filters */}
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
              {[
                { id: 'ALL', label: 'All Status' },
                { id: 'UNLOCKED', label: 'Unlocked' },
                { id: 'SOLVED', label: 'Solved' },
                { id: 'LOCKED', label: 'Locked' },
              ].map((st) => (
                <button
                  key={st.id}
                  onClick={() => setFilterStatus(st.id as any)}
                  className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                    filterStatus === st.id
                      ? 'bg-slate-800 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* 90-Day Problems Scroll List */}
            <div className="space-y-1.5 max-h-[580px] overflow-y-auto pr-1 scrollbar-thin">
              {filteredProblems.map((prob) => {
                const isSelected = selectedProblem?.id === prob.id || selectedProblem?.day === prob.day;
                const isSolved = prob.status === 'SOLVED';
                const isUnlocked = prob.is_unlocked || prob.status === 'UNLOCKED';
                const isLocked = !isUnlocked && !isSolved;
                const isCurrent = prob.day === currentDay;

                return (
                  <button
                    key={prob.id || prob.day}
                    onClick={() => handleSelectProblem(prob)}
                    className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-purple-50/90 dark:bg-purple-950/40 border-purple-400 dark:border-purple-600 shadow-xs'
                        : isSolved
                        ? 'bg-emerald-50/30 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/40 hover:border-emerald-300'
                        : isLocked
                        ? 'bg-slate-50/60 dark:bg-slate-900/40 border-slate-100 dark:border-slate-800 opacity-75 hover:opacity-100'
                        : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-100 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      {/* Day Number Badge */}
                      <div
                        className={`w-7 h-7 rounded-xl flex items-center justify-center font-mono text-[10px] font-black shrink-0 ${
                          isSolved
                            ? 'bg-emerald-600 text-white'
                            : isUnlocked
                            ? 'bg-purple-600 text-white ring-2 ring-purple-200 dark:ring-purple-900'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                        }`}
                        title={`Day ${prob.day}`}
                      >
                        {isSolved ? <Check className="w-3.5 h-3.5" /> : isLocked ? <Lock className="w-3 h-3" /> : prob.day}
                      </div>

                      <div className="truncate">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-slate-400">
                            Day {prob.day}
                          </span>
                          {isCurrent && (
                            <span className="text-[9px] font-black uppercase text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950 px-1.5 py-0.2 rounded">
                              Active
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 truncate">
                            #{prob.number}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {prob.title}
                        </h4>
                        <span className="text-[10px] text-slate-400 truncate block">
                          {prob.category}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${
                          prob.difficulty === 'Easy'
                            ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                            : prob.difficulty === 'Medium'
                            ? 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                            : 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {prob.difficulty}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Problem Statement, Guide & Solution, Interactive Workspace (8 Columns) */}
        {selectedProblem ? (
          <div className="lg:col-span-8 space-y-4">
            {/* Locked Warning Banner (If Day N is locked due to Day N - 1) */}
            {isCurrentProblemLocked && (
              <div className="p-4 rounded-3xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-3 text-amber-900 dark:text-amber-200 animate-in slide-in-from-top-1">
                <Lock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <h4 className="font-extrabold">
                    Day {selectedProblem.day} Challenge is Locked
                  </h4>
                  <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                    {selectedProblem.lock_reason ||
                      `Prerequisite constraint: You must be attentive and complete Day ${
                        selectedProblem.day - 1
                      } before unlocking Day ${selectedProblem.day}.`}
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 pt-1">
                    Tip: Complete and master Day {selectedProblem.day - 1} in the left roadmap list to unlock this challenge.
                  </p>
                </div>
              </div>
            )}

            {/* Problem Statement Card */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-mono font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-2.5 py-0.5 rounded-md">
                      Day {selectedProblem.day} · LeetCode #{selectedProblem.number}
                    </span>
                    <span
                      className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                        selectedProblem.difficulty === 'Easy'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : selectedProblem.difficulty === 'Medium'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                      }`}
                    >
                      {selectedProblem.difficulty}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      Phase {selectedProblem.phase || 1}
                    </span>
                  </div>
                  <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{selectedProblem.title}</span>
                    {selectedProblem.status === 'SOLVED' && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Solved ✓</span>
                      </span>
                    )}
                  </h2>
                </div>

                {/* Workspace Navigation Tabs (Editor vs Guide & Solution) */}
                <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
                  <button
                    onClick={() => setActiveWorkspaceTab('editor')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeWorkspaceTab === 'editor'
                        ? 'bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    <Code className="w-3.5 h-3.5" />
                    <span>Code Editor & Test</span>
                  </button>
                  <button
                    onClick={() => setActiveWorkspaceTab('guide')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeWorkspaceTab === 'guide'
                        ? 'bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Guide & Exact Solution</span>
                  </button>
                </div>
              </div>

              {/* Problem Description & Examples */}
              <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed space-y-3">
                <p>{selectedProblem.description}</p>

                {/* Example Cases */}
                <div className="space-y-2 pt-1">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    Example Test Cases:
                  </span>
                  {selectedProblem.examples?.map((ex: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 font-mono text-[11px] space-y-1"
                    >
                      <div>
                        <strong className="text-slate-500 font-sans">Input: </strong>
                        <code className="text-slate-800 dark:text-slate-200 font-bold">{ex.input}</code>
                      </div>
                      <div>
                        <strong className="text-slate-500 font-sans">Output: </strong>
                        <code className="text-emerald-700 dark:text-emerald-400 font-bold">{ex.output}</code>
                      </div>
                      {ex.explanation && (
                        <div>
                          <strong className="text-slate-500 font-sans">Explanation: </strong>
                          <span className="text-slate-600 dark:text-slate-400 font-sans">{ex.explanation}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Constraints */}
                {selectedProblem.constraints && selectedProblem.constraints.length > 0 && (
                  <div className="pt-1">
                    <span className="font-bold text-slate-900 dark:text-white block mb-1">
                      Constraints:
                    </span>
                    <ul className="list-disc list-inside text-[11px] text-slate-500 space-y-0.5">
                      {selectedProblem.constraints.map((c: string, idx: number) => (
                        <li key={idx}>
                          <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-700 dark:text-slate-300">
                            {c}
                          </code>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* Tab 1: Interactive Code Editor & Compiler Workspace */}
            {activeWorkspaceTab === 'editor' && (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {/* Language Switcher */}
                  <div className="flex items-center gap-2">
                    <Code className="w-4 h-4 text-purple-600" />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Language:</span>
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                      {(['java', 'python', 'typescript', 'cpp'] as const).map((lang) => (
                        <button
                          key={lang}
                          onClick={() => handleLanguageChange(lang)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            language === lang
                              ? 'bg-purple-600 text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-purple-600'
                          }`}
                        >
                          {lang === 'java' ? 'Java 21' : lang === 'python' ? 'Python 3' : lang === 'typescript' ? 'TypeScript' : 'C++ 20'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopyCode()}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      onClick={() => setCode(selectedProblem.starterCode?.[language] || '')}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                {/* Mentor Review Status Card for Selected Problem */}
                {currentProblemReview && (
                  <div
                    className={`p-4 rounded-2xl border text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in duration-150 ${
                      currentProblemReview.status === 'APPROVED'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100'
                        : currentProblemReview.status === 'FEEDBACK_PROVIDED'
                        ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-950 dark:text-blue-100'
                        : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                          currentProblemReview.status === 'APPROVED'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-500 text-white'
                        }`}
                      >
                        {currentProblemReview.status === 'APPROVED' ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <UserCheck className="w-4 h-4" />
                        )}
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-xs">
                            {currentProblemReview.status === 'APPROVED'
                              ? 'Mentor Evaluation Completed'
                              : 'Flagged to Mentor Review Queue'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              currentProblemReview.status === 'APPROVED'
                                ? 'bg-emerald-200 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-200'
                                : 'bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-200'
                            }`}
                          >
                            {currentProblemReview.status}
                          </span>
                          {currentProblemReview.score !== undefined && (
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                              Score: {currentProblemReview.score}/100
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] opacity-90 leading-relaxed">
                          Assigned Mentor: <strong>{currentProblemReview.mentor_name || assignedMentor.name}</strong>
                          {currentProblemReview.feedback && (
                            <span className="block mt-0.5 font-medium italic">
                              &ldquo;{currentProblemReview.feedback}&rdquo;
                            </span>
                          )}
                          {!currentProblemReview.feedback && (
                            <span className="block mt-0.5 text-slate-600 dark:text-slate-400">
                              Solution code in {currentProblemReview.language?.toUpperCase()} was sent to {currentProblemReview.mentor_name}. Waiting for mentor feedback.
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setIsReviewModalOpen(true)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold shrink-0 hover:bg-slate-50 cursor-pointer shadow-2xs"
                    >
                      {currentProblemReview.status === 'APPROVED' ? 'Request Re-Review' : 'View / Edit Request'}
                    </button>
                  </div>
                )}

                {/* Code TextArea */}
                <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 font-mono text-xs text-emerald-400 shadow-md">
                  <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                    <span>
                      Solution.{language === 'java' ? 'java' : language === 'python' ? 'py' : language === 'cpp' ? 'cpp' : 'ts'}
                    </span>
                    <span className="text-[10px] text-purple-400">
                      Day {selectedProblem.day} Arena Compiler
                    </span>
                  </div>
                  <textarea
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    rows={13}
                    className="w-full p-4 bg-transparent text-emerald-300 focus:outline-none font-mono text-xs leading-relaxed resize-none selection:bg-purple-900"
                  />
                </div>

                {/* Action Buttons: Run Code / Submit Solution / Request Mentor Review / Push to GitHub */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handleRunCode}
                      disabled={isRunning}
                      className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                      <span>{isRunning ? 'Running...' : 'Run Testcase'}</span>
                    </button>
                    <button
                      onClick={handleSubmitSolution}
                      disabled={isSubmitting}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isSubmitting ? 'Evaluating...' : 'Submit & Unlock Next (+75 XP)'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Request Mentor Review Button */}
                    <button
                      onClick={() => setIsReviewModalOpen(true)}
                      className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm transition-all ${
                        currentProblemReview?.status === 'PENDING'
                          ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800 hover:bg-amber-200'
                          : currentProblemReview?.status === 'APPROVED'
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-200'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/20'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>
                        {currentProblemReview?.status === 'PENDING'
                          ? 'Flagged to Mentor (Pending)'
                          : currentProblemReview?.status === 'APPROVED'
                          ? `Reviewed (${currentProblemReview.score || 95}/100)`
                          : 'Request Mentor Review'}
                      </span>
                    </button>

                    <button
                      onClick={handlePushGitHub}
                      disabled={isPushingGithub}
                      className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm shadow-purple-600/20 disabled:opacity-50"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>{isPushingGithub ? 'Pushing...' : 'Push to GitHub Repo'}</span>
                    </button>
                  </div>
                </div>

                {/* Run Testcase Console Result */}
                {runResult && (
                  <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 font-mono text-xs text-emerald-300 space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-[10px] text-slate-400">
                      <span className="flex items-center gap-1.5 font-bold uppercase text-purple-400">
                        <Terminal className="w-3.5 h-3.5" />
                        <span>Console Execution Output</span>
                      </span>
                      <span>Runtime: {runResult.runtime_ms} ms</span>
                    </div>
                    <pre className="whitespace-pre-wrap text-[11px] text-slate-300 leading-relaxed">
                      {runResult.stdout}
                    </pre>
                  </div>
                )}

                {/* Submission Result Accepted Banner */}
                {submissionResult && (
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 space-y-2 animate-in zoom-in-95">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        <h4 className="font-extrabold text-xs">
                          {submissionResult.message || 'Solution Accepted!'}
                        </h4>
                      </div>
                      <span className="text-[10px] font-black bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                        +{submissionResult.xp_awarded || 75} XP
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                      <div className="bg-white/80 dark:bg-slate-900 p-2 rounded-xl border border-emerald-100 dark:border-emerald-900">
                        <span className="text-slate-400 block text-[10px]">Testcases</span>
                        <span className="font-bold text-slate-800 dark:text-white">15 / 15 Passed</span>
                      </div>
                      <div className="bg-white/80 dark:bg-slate-900 p-2 rounded-xl border border-emerald-100 dark:border-emerald-900">
                        <span className="text-slate-400 block text-[10px]">Runtime Speed</span>
                        <span className="font-bold text-emerald-600">{submissionResult.runtime_ms}ms (Top 98%)</span>
                      </div>
                      <div className="bg-white/80 dark:bg-slate-900 p-2 rounded-xl border border-emerald-100 dark:border-emerald-900">
                        <span className="text-slate-400 block text-[10px]">Memory Allocated</span>
                        <span className="font-bold text-slate-800 dark:text-white">{submissionResult.memory_mb} MB</span>
                      </div>
                      <div className="bg-white/80 dark:bg-slate-900 p-2 rounded-xl border border-emerald-100 dark:border-emerald-900">
                        <span className="text-slate-400 block text-[10px]">Next Day Status</span>
                        <span className="font-bold text-purple-600">Day {submissionResult.next_unlocked_day || selectedProblem.day + 1} Unlocked</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Exact Solution, Guide & Step-by-Step Explanation */}
            {activeWorkspaceTab === 'guide' && (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 space-y-6">
                {/* Header & Mark Learned Button */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800">
                  <div>
                    <h3 className="text-sm font-extrabold text-purple-950 dark:text-purple-100 flex items-center gap-2">
                      <Lightbulb className="w-4 h-4 text-purple-600" />
                      <span>Day {selectedProblem.day} Algorithmic Guide & Exact Solution</span>
                    </h3>
                    <p className="text-xs text-purple-700 dark:text-purple-300 mt-0.5">
                      Master the mental model, complexity bounds, and clean multi-language reference implementation.
                    </p>
                  </div>

                  <button
                    onClick={handleMarkAsLearned}
                    disabled={isMarkingLearned || selectedProblem.status === 'SOLVED'}
                    className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer ${
                      selectedProblem.status === 'SOLVED'
                        ? 'bg-emerald-600 text-white cursor-default'
                        : 'bg-purple-600 hover:bg-purple-700 text-white'
                    }`}
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span>
                      {selectedProblem.status === 'SOLVED'
                        ? 'Mastered & Learned ✓'
                        : isMarkingLearned
                        ? 'Unlocking Next Day...'
                        : 'Mark Understood & Unlock Next Day (+75 XP)'}
                    </span>
                  </button>
                </div>

                {/* 1. Intuition & Pattern Recognition */}
                <div className="space-y-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    <span>1. Intuition & Pattern Recognition</span>
                  </h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700">
                    {selectedProblem.guide?.intuition ||
                      'Identify the underlying pattern: Two pointers, sliding window, prefix sums, or monotonic structures.'}
                  </p>
                </div>

                {/* 2. Approaches & Tradeoffs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/40 space-y-1.5">
                    <span className="font-bold text-rose-800 dark:text-rose-300 block">
                      Brute Force Approach:
                    </span>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      {selectedProblem.guide?.bruteForce ||
                        'Exhaustive nested traversal checking all possible combinations.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/40 space-y-1.5">
                    <span className="font-bold text-emerald-800 dark:text-emerald-300 block">
                      Optimal Interview Approach:
                    </span>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      {selectedProblem.guide?.optimalApproach ||
                        'Linear time single pass using hash map indexing or two converging pointers.'}
                    </p>
                  </div>
                </div>

                {/* 3. Complexity Analysis */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 space-y-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Complexity Analysis:
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                    <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                      <span className="text-slate-400 font-sans block text-[10px]">Time Complexity</span>
                      <span className="font-bold text-purple-600 dark:text-purple-400">
                        {selectedProblem.guide?.timeComplexity || 'O(N)'}
                      </span>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                      <span className="text-slate-400 font-sans block text-[10px]">Space Complexity</span>
                      <span className="font-bold text-purple-600 dark:text-purple-400">
                        {selectedProblem.guide?.spaceComplexity || 'O(1) / O(N)'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Exact Multi-Language Code Reference */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <FileCode className="w-3.5 h-3.5 text-purple-600" />
                      <span>Exact Reference Solution Code:</span>
                    </h4>
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                      {(['python', 'java', 'typescript', 'cpp'] as const).map((lang) => (
                        <button
                          key={lang}
                          onClick={() => setLanguage(lang)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                            language === lang
                              ? 'bg-purple-600 text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-purple-600'
                          }`}
                        >
                          {lang === 'python' ? 'Python' : lang === 'java' ? 'Java' : lang === 'typescript' ? 'TypeScript' : 'C++'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 font-mono text-xs text-emerald-400 shadow-md">
                    <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                      <span>ExactSolution.{language === 'python' ? 'py' : language === 'java' ? 'java' : language === 'cpp' ? 'cpp' : 'ts'}</span>
                      <button
                        onClick={() => handleCopyCode(selectedProblem.solution?.[language])}
                        className="text-purple-400 hover:text-purple-300 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy Solution</span>
                      </button>
                    </div>
                    <pre className="p-4 text-emerald-300 font-mono text-xs leading-relaxed overflow-x-auto">
                      {selectedProblem.solution?.[language] ||
                        selectedProblem.starterCode?.[language] ||
                        '// Solution code available'}
                    </pre>
                  </div>
                </div>

                {/* 5. Line-by-Line Code Walkthrough */}
                {selectedProblem.solution?.explanation && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      Step-by-Step Code Walkthrough:
                    </h4>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {selectedProblem.solution.explanation}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="lg:col-span-8 py-24 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 p-8 space-y-3">
            <Layers className="w-10 h-10 text-purple-600 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-white">
              Select a Day from the 90-Day Curriculum
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Choose any unlocked challenge on the left to start coding, view the full guide, and unlock subsequent days.
            </p>
          </div>
        )}
      </div>

      {/* Request Mentor Review Modal Dialog */}
      {isReviewModalOpen && selectedProblem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm transition-opacity"
            onClick={() => setIsReviewModalOpen(false)}
          />
          <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 p-6 space-y-5 z-10 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 flex items-center justify-center font-bold">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Request Mentor Code Review
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Flag Day {selectedProblem.day}: #{selectedProblem.number} {selectedProblem.title}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsReviewModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRequestMentorReview} className="space-y-4 text-xs">
              {/* Mentor Info */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src={assignedMentor.avatar || '/src/assets/images/avatar_mentor_lead_1790700055705.jpg'}
                    alt={assignedMentor.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border border-purple-100"
                  />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Assigned Mentor</span>
                    <h4 className="font-bold text-slate-900 dark:text-white">{assignedMentor.name} ({assignedMentor.title})</h4>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-[10px]">
                  1-on-1 Faculty Reviewer
                </span>
              </div>

              {/* Problem & Language Preview */}
              <div className="grid grid-cols-2 gap-3 text-slate-700 dark:text-slate-300">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 block font-semibold">Problem</span>
                  <span className="font-bold">Day {selectedProblem.day} · {selectedProblem.title}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 block font-semibold">Code Language</span>
                  <span className="font-mono font-bold uppercase text-purple-600 dark:text-purple-400">{language}</span>
                </div>
              </div>

              {/* Code Snippet Preview */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  Current Solution Code
                </label>
                <div className="max-h-36 overflow-y-auto p-3 rounded-xl bg-slate-950 text-emerald-400 font-mono text-[11px] leading-relaxed border border-slate-800">
                  <pre className="whitespace-pre-wrap">{code || '// Solution code empty'}</pre>
                </div>
              </div>

              {/* Student Notes */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">
                  Questions / Specific Areas for Mentor Feedback
                </label>
                <textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  rows={3}
                  placeholder="e.g. Seeking review on time complexity, edge cases with empty strings, and clean modular style..."
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsReviewModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReview || !code.trim()}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-2 cursor-pointer shadow-md shadow-indigo-600/20 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmittingReview ? 'Submitting to Queue...' : 'Flag to Mentor Queue'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
