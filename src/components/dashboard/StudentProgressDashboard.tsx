import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { LoadingProgressScreen } from '../common/LoadingProgressScreen.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  BarChart,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from 'recharts';
import {
  TrendingUp,
  FileCheck2,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
  Award,
  Layers,
  ArrowRight,
  Filter,
  BarChart3,
  PieChart as PieChartIcon,
  ChevronRight,
  ShieldCheck,
  Target,
  Zap,
  Activity,
  Code2
} from 'lucide-react';

interface StudentProgressDashboardProps {
  onNavigate?: (path: string) => void;
  courseTitle?: string;
}

export const StudentProgressDashboard: React.FC<StudentProgressDashboardProps> = ({ onNavigate, courseTitle }) => {
  const [progressData, setProgressData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTimeframe, setActiveTimeframe] = useState<'ALL' | 'PHASE1' | 'PHASE2' | 'PHASE3'>('ALL');
  // Visual Recharts View Selector: MODULE_COMPLETION vs SKILL_TRENDS vs TIMELINE
  const [activeChartView, setActiveChartView] = useState<'MODULE_COMPLETION' | 'SKILL_TRENDS' | 'TIMELINE'>('MODULE_COMPLETION');

  useEffect(() => {
    fetchProgressData();
  }, []);

  const fetchProgressData = async () => {
    setIsLoading(true);
    try {
      const data = await api.getCurriculumProgress();
      setProgressData(data);
    } catch (err) {
      console.error('Failed to load curriculum progress:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useRealtimeRefresh(fetchProgressData, ['ACADEMIC', 'ASSIGNMENT']);

  if (isLoading || !progressData) {
    return (
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-4 shadow-sm border border-slate-100 dark:border-slate-800">
        <LoadingProgressScreen
          title="Loading Curriculum Progression Analytics"
          subtitle="Compiling module mastery, deliverable stats & skill trends..."
        />
      </div>
    );
  }

  // Filter time series based on selected phase
  const allTimeSeries = progressData.timeSeries || [];
  const filteredTimeSeries = allTimeSeries.filter((item: any) => {
    if (activeTimeframe === 'PHASE1') return item.phase.includes('Phase 1');
    if (activeTimeframe === 'PHASE2') return item.phase.includes('Phase 2');
    if (activeTimeframe === 'PHASE3') return item.phase.includes('Phase 3');
    return true;
  });

  // Module breakdown formatted for Recharts
  const moduleChartData = (progressData.moduleBreakdown || []).map((m: any, idx: number) => ({
    name: `M${idx + 1}`,
    fullName: m.name,
    completionPercentage: m.progress,
    completed: m.totalLessons > 0 ? m.completedLessons : m.completedAssignments,
    total: m.totalLessons > 0 ? m.totalLessons : m.totalAssignments,
    metricLabel: m.totalLessons > 0 ? 'Lessons Completed' : 'Assignments Reviewed',
    status: m.status,
    fillColor: m.progress === 100 ? '#10B981' : m.progress > 0 ? '#8B5CF6' : '#94A3B8',
  }));

  // Skill proficiency trends data for Recharts (strictly from backend course track)
  const skillTrendsData = progressData.skillProficiencyTrends || [];

  const totalAssignmentsCount = progressData.total_assignments ?? 0;
  const completedAssignmentsCount = progressData.completed_assignments ?? 0;
  const underReviewCount = progressData.under_review_assignments ?? 0;
  const remainingAssignmentsCount = Math.max(0, totalAssignmentsCount - completedAssignmentsCount - underReviewCount);

  // Pie chart data for assignment statuses (zero-start safe)
  const statusPieData = totalAssignmentsCount > 0 || completedAssignmentsCount > 0
    ? [
        { name: 'Mentor Reviewed', value: completedAssignmentsCount, color: '#10B981' },
        { name: 'Under Mentor Review', value: underReviewCount, color: '#F59E0B' },
        { name: 'Pending / Upcoming', value: remainingAssignmentsCount, color: '#8B5CF6' },
      ]
    : [{ name: 'No Assignments in This Course Yet', value: 1, color: '#CBD5E1' }];

  // Custom Recharts Tooltip for Timeline
  const CustomTimelineTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const dataPoint = payload[0].payload;
      return (
        <div className="bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-md p-3.5 rounded-2xl border border-slate-700 shadow-xl text-white text-xs space-y-2 min-w-[200px]">
          <div className="flex items-center justify-between border-b border-slate-700/80 pb-1.5">
            <span className="font-extrabold text-white">{dataPoint.week}</span>
            <span className="text-[10px] font-mono text-purple-300 font-bold">{dataPoint.phase}</span>
          </div>

          <div className="space-y-1 font-mono text-[11px]">
            {dataPoint.completedAssignments !== null ? (
              <div className="flex items-center justify-between text-emerald-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>Completed:</span>
                </span>
                <span className="font-bold">{dataPoint.completedAssignments} / {dataPoint.targetAssignments}</span>
              </div>
            ) : null}

            {dataPoint.curriculumProgress !== null ? (
              <div className="flex items-center justify-between text-purple-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-purple-400" />
                  <span>Curriculum:</span>
                </span>
                <span className="font-bold">{dataPoint.curriculumProgress}%</span>
              </div>
            ) : null}
          </div>
        </div>
      );
    }
    return null;
  };

  // Custom Recharts Tooltip for Module Completion
  const CustomModuleTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const mod = payload[0].payload;
      return (
        <div className="bg-slate-900/95 backdrop-blur-md p-3.5 rounded-2xl border border-slate-700 shadow-xl text-white text-xs space-y-2 min-w-[220px]">
          <div className="font-bold text-white border-b border-slate-700 pb-1.5">{mod.fullName}</div>
          <div className="space-y-1 text-[11px] font-mono">
            <div className="flex justify-between text-purple-300">
              <span>Completion Status:</span>
              <span className="font-black">{mod.completionPercentage}%</span>
            </div>
            <div className="flex justify-between text-emerald-300">
              <span>{mod.metricLabel}:</span>
              <span className="font-bold">{mod.completed} / {mod.total}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Mastery Stage:</span>
              <span className="font-bold">{mod.status}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  // Custom Recharts Tooltip for Skill Proficiency
  const CustomSkillTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const s = payload[0].payload;
      return (
        <div className="bg-slate-900/95 backdrop-blur-md p-3.5 rounded-2xl border border-slate-700 shadow-xl text-white text-xs space-y-2 min-w-[210px]">
          <div className="font-bold text-white border-b border-slate-700 pb-1.5">{s.skill}</div>
          <div className="space-y-1 text-[11px] font-mono">
            <div className="flex justify-between text-emerald-400">
              <span>Current Proficiency:</span>
              <span className="font-black">{s.proficiency}%</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Baseline (Week 1):</span>
              <span>{s.baseline}%</span>
            </div>
            <div className="flex justify-between text-purple-400">
              <span>Industry Benchmark:</span>
              <span>{s.target}%</span>
            </div>
            <div className="flex justify-between text-amber-400 pt-1 border-t border-slate-800">
              <span>Growth Trend:</span>
              <span className="font-black">{s.trend}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-slate-800 space-y-6">
      {/* Header with Title and Mode Toggles */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-xs font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive Visual Analytics</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {courseTitle || progressData.course_title || 'Course'} — Progression & Skill Mastery
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Live tracking of module completion, mentor-reviewed deliverables, and course competencies.
          </p>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl text-xs font-bold shrink-0">
          <button
            onClick={() => setActiveChartView('MODULE_COMPLETION')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
              activeChartView === 'MODULE_COMPLETION'
                ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-2xs font-extrabold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Module Completion</span>
          </button>

          <button
            onClick={() => setActiveChartView('SKILL_TRENDS')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
              activeChartView === 'SKILL_TRENDS'
                ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-2xs font-extrabold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-emerald-600" />
            <span>Skill Proficiency</span>
          </button>

          <button
            onClick={() => setActiveChartView('TIMELINE')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
              activeChartView === 'TIMELINE'
                ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-2xs font-extrabold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
            <span>12-Week Curve</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-purple-700 dark:text-purple-300 font-bold">
            <span className="flex items-center gap-1.5">
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Completed Assignments</span>
            </span>
            <span className="text-[10px] font-mono font-black">{progressData.assignments_completion_rate}%</span>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums font-mono">
            {progressData.completed_assignments} <span className="text-xs text-slate-500 font-normal">/ {progressData.total_assignments}</span>
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
            {totalAssignmentsCount > 0
              ? `${remainingAssignmentsCount} assignments remaining`
              : 'No assignments assigned to this course yet'}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300 font-bold">
            <span className="flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Curriculum Mastery</span>
            </span>
            <span className="text-[10px] font-mono font-black">Week {progressData.current_week} / {progressData.total_weeks}</span>
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums font-mono">
            {progressData.current_curriculum_progress ?? 0}%
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
            {progressData.total_lessons > 0
              ? `${progressData.completed_lessons} of ${progressData.total_lessons} lessons completed`
              : 'No lessons assigned to this course yet'}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-blue-700 dark:text-blue-300 font-bold">
            <span className="flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              <span>Average Review Score</span>
            </span>
            <span className="text-[10px] font-mono font-black">
              {(progressData.summaryMetrics?.average_assignment_score ?? 0) >= 90
                ? 'Grade A+'
                : (progressData.summaryMetrics?.average_assignment_score ?? 0) >= 75
                ? 'Grade A'
                : (progressData.summaryMetrics?.average_assignment_score ?? 0) > 0
                ? 'Active'
                : 'No Reviews'}
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums font-mono">
            {progressData.summaryMetrics?.average_assignment_score ?? 0}%
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
            {progressData.summaryMetrics?.on_time_submission_rate ?? 0}% on-time submission rate
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-300 font-bold">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Graduation Projection</span>
            </span>
            <span className="text-[10px] font-mono font-black">{progressData.summaryMetrics?.streak_days}d Streak</span>
          </div>
          <div className="text-base font-black text-amber-600 dark:text-amber-400 truncate">
            {progressData.summaryMetrics?.graduation_projection}
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
            {progressData.summaryMetrics?.total_study_hours_logged} verified study hours logged
          </span>
        </div>
      </div>

      {/* Main Visual Chart Display Area (Powered by Recharts) */}
      <div className="space-y-4">
        {/* CHART 1: MODULE COMPLETION STATUS BAR CHART */}
        {activeChartView === 'MODULE_COMPLETION' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-purple-600" />
                  <span>Module Completion Status Chart</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Completion is calculated from finished lessons, or reviewed assignments when a module has no lessons.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="flex items-center gap-1 text-emerald-600 font-bold">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> 100% Mastered
                </span>
                <span className="flex items-center gap-1 text-purple-600 font-bold">
                  <span className="w-2.5 h-2.5 rounded-sm bg-purple-600" /> In Progress
                </span>
                <span className="flex items-center gap-1 text-slate-400">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" /> Upcoming
                </span>
              </div>
            </div>

            <div className="p-4 sm:p-6 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={moduleChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.6} />
                  <XAxis dataKey="name" tickLine={false} stroke="#64748B" fontSize={12} fontWeight={700} />
                  <YAxis tickLine={false} axisLine={false} stroke="#64748B" fontSize={11} domain={[0, 100]} unit="%" />
                  <Tooltip content={<CustomModuleTooltip />} />
                  <Bar
                    dataKey="completionPercentage"
                    name="Module Completion (%)"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={48}
                  >
                    {moduleChartData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.fillColor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* CHART 2: SKILL PROFICIENCY TRENDS RADAR & BAR CHART */}
        {activeChartView === 'SKILL_TRENDS' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-600" />
                  <span>Technical Skill Proficiency Trends</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Evolution of technical engineering competencies compared against baseline and industry standards.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="flex items-center gap-1 text-emerald-600 font-bold">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Current Proficiency
                </span>
                <span className="flex items-center gap-1 text-purple-600 font-bold">
                  <span className="w-2.5 h-2.5 rounded-sm bg-purple-600" /> Industry Benchmark
                </span>
                <span className="flex items-center gap-1 text-slate-400">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" /> Week 1 Baseline
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Comparative Multi-Bar Chart */}
              <div className="lg:col-span-8 p-4 sm:p-6 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 h-[330px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={skillTrendsData} margin={{ top: 10, right: 10, left: -10, bottom: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.6} />
                    <XAxis
                      dataKey="skill"
                      tickLine={false}
                      stroke="#64748B"
                      fontSize={10}
                      fontWeight={600}
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                    />
                    <YAxis tickLine={false} axisLine={false} stroke="#64748B" fontSize={11} domain={[0, 100]} unit="%" />
                    <Tooltip content={<CustomSkillTooltip />} />
                    <Legend verticalAlign="top" height={32} />
                    <Bar dataKey="baseline" name="Week 1 Baseline" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={18} />
                    <Bar dataKey="target" name="Industry Target" fill="#A855F7" radius={[4, 4, 0, 0]} maxBarSize={18} />
                    <Bar dataKey="proficiency" name="Current Proficiency (%)" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Spider Radar Chart */}
              <div className="lg:col-span-4 p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 h-[330px] flex flex-col items-center justify-center">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Proficiency Radar
                </div>
                <div className="w-full h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={skillTrendsData}>
                      <PolarGrid stroke="#E2E8F0" />
                      <PolarAngleAxis dataKey="skill" tick={{ fontSize: 9, fill: '#64748B', fontWeight: 600 }} />
                      <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#CBD5E1" fontSize={8} />
                      <Radar name="Current" dataKey="proficiency" stroke="#10B981" fill="#10B981" fillOpacity={0.4} />
                      <Radar name="Target" dataKey="target" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.2} />
                      <Tooltip content={<CustomSkillTooltip />} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CHART 3: 12-WEEK PROGRESSION COMPOSED CURVE */}
        {activeChartView === 'TIMELINE' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-blue-600" />
                  <span>12-Week Curriculum Progress Curve</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Historical pace tracking vs target trajectory across 90 days.
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <button
                  onClick={() => setActiveTimeframe('ALL')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    activeTimeframe === 'ALL'
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  All Weeks
                </button>
                <button
                  onClick={() => setActiveTimeframe('PHASE1')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    activeTimeframe === 'PHASE1'
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Phase 1
                </button>
                <button
                  onClick={() => setActiveTimeframe('PHASE2')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    activeTimeframe === 'PHASE2'
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Phase 2
                </button>
                <button
                  onClick={() => setActiveTimeframe('PHASE3')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    activeTimeframe === 'PHASE3'
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Phase 3
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 h-[340px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={filteredTimeSeries} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCurriculum" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.5} />
                  <XAxis dataKey="shortLabel" tickLine={false} stroke="#94A3B8" fontSize={11} fontWeight={600} />
                  <YAxis yAxisId="left" tickLine={false} axisLine={false} stroke="#94A3B8" fontSize={11} domain={[0, 100]} unit="%" />
                  <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} stroke="#10B981" fontSize={11} domain={[0, 24]} unit=" pts" />
                  <Tooltip content={<CustomTimelineTooltip />} />
                  <Legend verticalAlign="top" height={32} />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="curriculumProgress"
                    name="Curriculum Progress (%)"
                    stroke="#8B5CF6"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorCurriculum)"
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="targetCurriculum"
                    name="Expected Target Pace (%)"
                    stroke="#94A3B8"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                  <Bar
                    yAxisId="right"
                    dataKey="completedAssignments"
                    name="Completed Assignments"
                    fill="#10B981"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Module Breakdown Grid and Status Distribution Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
        {/* Left Column: Module-by-Module Completion Cards (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-purple-600" />
              <span>Curriculum Modules Detail</span>
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              {progressData.moduleBreakdown?.length ?? 0} Core Modules
            </span>
          </div>

          <div className="space-y-2.5">
            {(progressData.moduleBreakdown || []).map((mod: any, idx: number) => (
              <div
                key={mod.id || idx}
                className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 truncate mr-2">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      mod.progress === 100 ? 'bg-emerald-500' : mod.progress > 0 ? 'bg-purple-600' : 'bg-slate-400'
                    }`} />
                    <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                      {mod.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">
                      {mod.totalLessons > 0
                        ? `${mod.completedLessons} / ${mod.totalLessons} Lessons`
                        : `${mod.completedAssignments} / ${mod.totalAssignments} Assignments`}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black font-mono ${
                      mod.progress === 100
                        ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                        : mod.progress > 0
                        ? 'bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}>
                      {mod.progress}%
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      mod.progress === 100 ? 'bg-emerald-500' : 'bg-purple-600'
                    }`}
                    style={{ width: `${mod.progress}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Status Distribution Donut & Skill Trends Highlights (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
              <PieChartIcon className="w-4 h-4 text-emerald-600" />
              <span>Assignment Submissions Status</span>
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              Total {totalAssignmentsCount}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="w-36 h-36 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={38}
                    outerRadius={56}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {statusPieData.map((entry, index) => (
                      <Cell key={`pie-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 text-xs w-full">
              {statusPieData.map((item) => (
                <div key={item.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-slate-600 dark:text-slate-400 font-medium">{item.name}</span>
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white font-mono">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Skill Proficiency Quick List */}
          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center justify-between">
              <span>Top Skill Competencies</span>
              <span className="text-emerald-600 font-bold">Trend</span>
            </div>
            {skillTrendsData.slice(0, 4).map((s: any) => (
              <div key={s.skill} className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[170px]">{s.skill}</span>
                <div className="flex items-center gap-2 font-mono">
                  <span className="font-black text-slate-900 dark:text-white">{s.proficiency}%</span>
                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950 px-1.5 py-0.5 rounded">
                    {s.trend}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
