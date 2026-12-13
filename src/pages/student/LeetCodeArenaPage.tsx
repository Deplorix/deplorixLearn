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
  const [currentDay, setCurrentDay] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reviewLoadError, setReviewLoadError] = useState<string | null>(null);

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

  const [showStreakMap, setShowStreakMap] = useState(false);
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
  const [selectedTestCaseIndex, setSelectedTestCaseIndex] = useState(0);
  const [runResult, setRunResult] = useState<any | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<any | null>(null);
  const [dailySubmissionUsed, setDailySubmissionUsed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isMarkingLearned, setIsMarkingLearned] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    loadProblems();
  }, []);

  const loadProblems = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.getLeetCodeProblems();
      const list = Array.isArray(data?.problems) ? data.problems : [];
      setProblems(list);
      setDailySubmissionUsed(Boolean(data.daily_submission_used));
      if (data.current_day) setCurrentDay(data.current_day);
      if (data.assigned_mentor) setAssignedMentor(data.assigned_mentor);

      if (list.length > 0) {
        const currentChallenge =
          list.find((p: any) => p.id === selectedProblem?.id && p.status !== 'SOLVED') ||
          list.find((p: any) => p.day === (data.current_day || 1)) ||
          list[0];
        handleSelectProblem(currentChallenge);
      } else {
        setSelectedProblem(null);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load the problem curriculum.';
      setLoadError(message);
      console.error('Failed to load LeetCode problems:', err);
    } finally {
      setIsLoading(false);
    }

    try {
      const reviewData = await api.getLeetCodeReviews();
      setReviews(Array.isArray(reviewData) ? reviewData : []);
      setReviewLoadError(null);
    } catch (err) {
      setReviewLoadError('Mentor review status is temporarily unavailable.');
      console.error('Failed to load LeetCode mentor reviews:', err);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleSelectProblem = (prob: any) => {
    setSelectedProblem(prob);
    if (!prob.is_unlocked) setActiveWorkspaceTab('editor');
    const savedCode = localStorage.getItem(
      `deplorix:leetcode:draft:${user?.id || 'student'}:${prob.id}:${language}`
    );
    setCode(savedCode ?? prob.starterCode?.[language] ?? prob.starterCode?.java ?? '');
    setSelectedTestCaseIndex(0);
    setRunResult(null);
    setSubmissionResult(null);
  };

  const handleLanguageChange = (newLang: 'java' | 'python' | 'typescript' | 'cpp') => {
    setLanguage(newLang);
    if (selectedProblem) {
      const savedCode = localStorage.getItem(
        `deplorix:leetcode:draft:${user?.id || 'student'}:${selectedProblem.id}:${newLang}`
      );
      setCode(savedCode ?? selectedProblem.starterCode?.[newLang] ?? '');
    }
  };

  const handleCodeChange = (value: string) => {
    setCode(value);
    if (selectedProblem) {
      localStorage.setItem(
        `deplorix:leetcode:draft:${user?.id || 'student'}:${selectedProblem.id}:${language}`,
        value
      );
    }
  };

  const handleResetCode = () => {
    if (!selectedProblem) return;
    const starterCode = selectedProblem.starterCode?.[language] || '';
    localStorage.removeItem(
      `deplorix:leetcode:draft:${user?.id || 'student'}:${selectedProblem.id}:${language}`
    );
    setCode(starterCode);
  };

  const handlePreviewExample = () => {
    if (!selectedProblem) return;
    const sample = selectedProblem.testCases?.[selectedTestCaseIndex];
    setRunResult(sample ? {
      input: sample.input,
      expected: sample.expected,
    } : {
      input: '',
      expected: '',
    });
  };

  const handleSubmitSolution = async () => {
    if (!selectedProblem) return;
    if (!selectedProblem.is_unlocked) {
      showToast('This challenge is locked. Complete the previous day first.');
      return;
    }
    if (dailySubmissionUsed) {
      showToast('You have already submitted a problem today. You can submit another problem tomorrow.');
      return;
    }
    if (!code.trim()) {
      showToast('Add your solution code before recording today’s submission.');
      return;
    }
    setIsSubmitting(true);
    setSubmissionResult(null);
    try {
      const res = await api.submitLeetCodeSolution({
        problem_id: selectedProblem.id,
        code,
        language,
      });
      setSubmissionResult(res);
      setDailySubmissionUsed(true);
      showToast(res.message || 'Daily attempt recorded.');

      // Reload server progress and preserve the recorded attempt banner.
      await loadProblems();
      setSubmissionResult(res);
    } catch (err: any) {
      showToast(err.message || 'Failed to submit solution');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkAsLearned = async () => {
    if (!selectedProblem) return;
    if (!selectedProblem.is_unlocked) {
      showToast('This challenge is locked. Complete the previous day first.');
      return;
    }
    setIsMarkingLearned(true);
    try {
      const res = await api.learnDSAProblem(selectedProblem.day);
      showToast(res.message || `Day ${selectedProblem.day} marked as learned.`);
      await loadProblems();
      await refreshUser();
    } catch (err: any) {
      showToast(err.message || 'Failed to unlock day');
    } finally {
      setIsMarkingLearned(false);
    }
  };

  const handleRequestMentorReview = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedProblem) return;
    if (!selectedProblem.is_unlocked) {
      showToast('This challenge is locked. Complete the previous day first.');
      return;
    }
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

  // Filter problems
  const filteredProblems = problems.filter((p) => {
    const matchesPhase = filterPhase === 'ALL' || String(p.phase) === filterPhase;
    const matchesDiff = filterDifficulty === 'ALL' || String(p.difficulty || '').toUpperCase() === filterDifficulty;
    const matchesStatus = filterStatus === 'ALL' || p.status === filterStatus;
    const matchesSearch =
      !searchQuery.trim() ||
      String(p.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(p.number).includes(searchQuery) ||
      `day ${p.day}`.includes(searchQuery.toLowerCase()) ||
      String(p.category || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesPhase && matchesDiff && matchesStatus && matchesSearch;
  });

  const solvedCount = problems.filter((p) => p.status === 'SOLVED').length;
  const phaseProgress = [1, 2, 3].map((phase) => {
    const phaseProblems = problems.filter((problem) => Number(problem.phase) === phase);
    const phaseSolved = phaseProblems.filter((problem) => problem.status === 'SOLVED').length;
    return {
      phase,
      name: phaseProblems[0]?.phaseName || `Phase ${phase}`,
      total: phaseProblems.length,
      solved: phaseSolved,
      percentage: phaseProblems.length ? Math.round((phaseSolved / phaseProblems.length) * 100) : 0,
    };
  });

  if (isLoading && problems.length === 0) {
    return (
      <LoadingProgressScreen
        title="Loading 90-Day DSA Curriculum"
        subtitle="Preparing coding arena & algorithmic test suites..."
      />
    );
  }

  const isCurrentProblemLocked = Boolean(selectedProblem && !selectedProblem.is_unlocked);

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
            <span>LeetCode Practice Curriculum</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            LeetCode · 90-Day Problem Solving Curriculum
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
            Work through the 90-day curriculum in sequence. Your code drafts, daily submission allowance, progress, and mentor feedback are tracked here.
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-3 text-[11px]">
            <span className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-bold">
              {solvedCount === problems.length && problems.length > 0
                ? '90-day curriculum complete'
                : `Current challenge: Day ${currentDay} of ${problems.length || 90}`}
            </span>
            <span className={`px-2.5 py-1 rounded-lg font-bold ${
              dailySubmissionUsed
                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
            }`}>
              {dailySubmissionUsed ? 'Daily submission used' : 'Daily submission available'}
            </span>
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

          <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300 block">Challenges Completed</span>
              <span className="text-xs font-black text-emerald-900 dark:text-emerald-100">
                {solvedCount} of {problems.length || 90} Problems
              </span>
            </div>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-sm">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => loadProblems()}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 font-bold text-xs"
          >
            Retry
          </button>
        </div>
      )}

      {reviewLoadError && (
        <p className="text-xs text-amber-700 dark:text-amber-300" role="status">{reviewLoadError}</p>
      )}

      {/* Visual Streak Tracker Section for 90-Day Challenge */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 dark:border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                <Flame className="w-4 h-4 fill-amber-500 text-amber-500" />
              </div>
              <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                Curriculum Progress by Phase
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Review completed challenges by phase. Expand the day map when you need to browse the curriculum.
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {phaseProgress.map((phase) => (
            <div key={phase.phase} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-200">{phase.name}</span>
                <span className="font-mono font-bold text-purple-700 dark:text-purple-300">
                  {phase.solved}/{phase.total}
                </span>
              </div>
              <div className="h-2 mt-3 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full rounded-full bg-purple-600 transition-all"
                  style={{ width: `${phase.percentage}%` }}
                />
              </div>
              <span className="block mt-1.5 text-[10px] text-slate-500 dark:text-slate-400">{phase.percentage}% complete</span>
            </div>
          ))}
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
                  const isSolved = prob?.status === 'SOLVED';
                  const isUnlocked = Boolean(prob?.is_unlocked);

                  return (
                    <button
                      key={dayNum}
                      onClick={() => {
                        if (prob) handleSelectProblem(prob);
                      }}
                      title={`Day ${dayNum}: ${prob?.title || 'Challenge'} (${isSolved ? 'Solved' : isUnlocked ? 'Available' : 'Locked'})`}
                      className={`group relative p-2 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer border ${
                        isCurrent
                          ? 'bg-purple-600 text-white border-purple-400 ring-2 ring-purple-300 dark:ring-purple-700 shadow-md scale-105 z-10'
                          : isSolved
                          ? 'bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-400 shadow-xs'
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
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Completed ({solvedCount})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-md bg-purple-600 inline-block" />
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Active Focus (Day {currentDay})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-md bg-slate-100 border border-slate-200 inline-block" />
                  <span className="font-semibold text-slate-500">Locked</span>
                </div>
              </div>
              <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold">
                  Select a day to inspect its challenge; locked days cannot be submitted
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

            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Difficulty:
              </span>
              <div className="grid grid-cols-4 gap-1 text-[10px] font-bold">
                {['ALL', 'EASY', 'MEDIUM', 'HARD'].map((difficulty) => (
                  <button
                    key={difficulty}
                    type="button"
                    onClick={() => setFilterDifficulty(difficulty)}
                    className={`px-1.5 py-1 rounded-lg text-center transition-colors ${
                      filterDifficulty === difficulty
                        ? 'bg-purple-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                    }`}
                  >
                    {difficulty === 'ALL' ? 'All' : difficulty.charAt(0) + difficulty.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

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
              {filteredProblems.length === 0 && (
                <div className="p-5 text-center rounded-xl bg-slate-50 dark:bg-slate-800 text-xs text-slate-500">
                  No challenges match these filters. Clear a filter or search term and try again.
                </div>
              )}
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
                    <span>Practice Editor</span>
                  </button>
                  <button
                    onClick={() => setActiveWorkspaceTab('guide')}
                    disabled={isCurrentProblemLocked}
                    title={isCurrentProblemLocked ? 'Complete the previous day to unlock the guide.' : undefined}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      isCurrentProblemLocked
                        ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                        : activeWorkspaceTab === 'guide'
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

            {/* Tab 1: Code practice workspace */}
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
                      onClick={handleResetCode}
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
                    <span className="text-[10px] text-purple-400">Day {selectedProblem.day} Practice Editor</span>
                  </div>
                  <textarea
                    value={code}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    rows={13}
                    className="w-full p-4 bg-transparent text-emerald-300 focus:outline-none font-mono text-xs leading-relaxed resize-none selection:bg-purple-900"
                  />
                </div>

                {selectedProblem.testCases?.length > 0 && (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="leetcode-sample-case" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Sample test case
                      </label>
                      <select
                        id="leetcode-sample-case"
                        value={selectedTestCaseIndex}
                        onChange={(event) => {
                          setSelectedTestCaseIndex(Number(event.target.value));
                          setRunResult(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        {selectedProblem.testCases.map((_: any, index: number) => (
                          <option key={index} value={index}>Example {index + 1}</option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="block mb-1 font-semibold text-slate-500 dark:text-slate-400">Input</span>
                        <pre className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono whitespace-pre-wrap break-words">
                          {selectedProblem.testCases[selectedTestCaseIndex]?.input}
                        </pre>
                      </div>
                      <div>
                        <span className="block mb-1 font-semibold text-slate-500 dark:text-slate-400">Expected output</span>
                        <pre className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono whitespace-pre-wrap break-words">
                          {selectedProblem.testCases[selectedTestCaseIndex]?.expected}
                        </pre>
                      </div>
                    </div>
                  </div>
                )}

                {/* Practice actions: preview an example, record an attempt, or request mentor feedback. */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handlePreviewExample}
                      className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs"
                    >
                      <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                      <span>Preview Selected Example</span>
                    </button>
                    <button
                      onClick={handleSubmitSolution}
                      disabled={isSubmitting || dailySubmissionUsed || isCurrentProblemLocked}
                      title={
                        isCurrentProblemLocked
                          ? 'Complete the previous day before submitting this challenge.'
                          : dailySubmissionUsed
                          ? 'One problem submission is allowed per day.'
                          : undefined
                      }
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {isSubmitting
                          ? 'Recording...'
                          : dailySubmissionUsed
                          ? 'Daily Submission Used'
                          : 'Record Daily Attempt'}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Request Mentor Review Button */}
                    <button
                      onClick={() => setIsReviewModalOpen(true)}
                      disabled={isCurrentProblemLocked}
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
                          ? currentProblemReview.score !== undefined
                            ? `Reviewed (${currentProblemReview.score}/100)`
                            : 'Reviewed'
                          : 'Request Mentor Review'}
                      </span>
                    </button>

                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {dailySubmissionUsed
                    ? 'You have used today’s problem submission. Another submission will be available tomorrow.'
                    : 'One attempt is allowed per IST calendar day. Recording an attempt does not verify code correctness or complete the challenge.'}
                </p>

                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                The example preview shows reference input and expected output only; it does not compile or execute your code.
                </p>

                {/* Reference Example Preview */}
                {runResult && (
                  <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 font-mono text-xs text-emerald-300 space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-[10px] text-slate-400">
                      <span className="flex items-center gap-1.5 font-bold uppercase text-purple-400">
                        <Terminal className="w-3.5 h-3.5" />
                        <span>Reference Example · Code Not Executed</span>
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                      <pre className="whitespace-pre-wrap break-words text-slate-300 leading-relaxed">Input: {runResult.input}</pre>
                      <pre className="whitespace-pre-wrap break-words text-emerald-300 leading-relaxed">Expected: {runResult.expected}</pre>
                    </div>
                  </div>
                )}

                {/* Daily Submission Recorded Banner */}
                {submissionResult && (
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 space-y-2 animate-in zoom-in-95">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        <h4 className="font-extrabold text-xs">
                          Daily attempt recorded
                        </h4>
                      </div>
                    </div>
                    <div className="text-xs">
                      <p className="font-semibold">This attempt was recorded, but not evaluated. Compare your implementation against the examples, then mark the lesson understood separately.</p>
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
                    disabled={isMarkingLearned || isCurrentProblemLocked || selectedProblem.status === 'SOLVED'}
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
                        : isCurrentProblemLocked
                        ? 'Complete the previous day first'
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
                          onClick={() => handleLanguageChange(lang)}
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
