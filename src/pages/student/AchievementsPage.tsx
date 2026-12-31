import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { api } from '../../services/api.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { buildPublicPortfolioUrl } from '../../utils/publicPortfolioUrl.ts';
import {
  Award,
  Flame,
  Zap,
  Trophy,
  CheckCircle2,
  Star,
  Sparkles,
  BarChart3,
  TrendingUp,
  Linkedin,
  Copy,
  ExternalLink,
  ShieldCheck,
  Code,
  CalendarCheck,
  FileCheck2,
  MessageSquare
} from 'lucide-react';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { CircularProgress } from '../../components/common/CircularProgress.tsx';

interface AchievementsPageProps {
  onNavigate?: (path: string) => void;
}

export const AchievementsPage: React.FC<AchievementsPageProps> = ({ onNavigate }) => {
  const { user, roleData } = useAuth();
  const [student, setStudent] = useState<any>(null);
  const [course, setCourse] = useState<any>(null);
  const [socialMonitor, setSocialMonitor] = useState<any>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [copiedBioUrl, setCopiedBioUrl] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [stuRes, socialRes] = await Promise.all([
          api.getStudentById(user?.id || '').catch(() => null),
          api.getSocialMonitor().catch(() => null),
        ]);
        setStudent(stuRes?.student || { streak: 0, eesp_score: 0, xp: 0 });
        setCourse(stuRes?.course || { title: 'Enrolled Course' });
        setSocialMonitor(socialRes);
      } catch (err) {
        console.error('Failed to load achievements data:', err);
        setStudent({ streak: 0, eesp_score: 0, xp: 0 });
        setCourse({ title: 'Enrolled Course' });
      }
    };
    fetchData();
  }, [user]);

  const publicSlug =
    roleData?.public_slug ||
    student?.public_slug ||
    user?.name?.toLowerCase().replace(/[^a-z0-9]/g, '') ||
    'student';
  const liveBioUrl = buildPublicPortfolioUrl(publicSlug);

  // 3-Day Consistency Post Text
  const consistencyPostText = `Learning Sprint Update at DeploriX Academy!\n\nI'm building my skills with a ${student?.streak ?? 0}-day learning streak in ${course?.title || 'my DeploriX track'}.\n\nExplore my verified portfolio:\n${liveBioUrl}\n\n#DeploriXLearn #BuildInPublic #EESP`;

  const xConsistencyPostText = `Day ${student?.streak ?? 0} streak in ${course?.title || 'DeploriX Learn'}! Building real engineering projects & tracking my 90-day progress.\n\nPortfolio: ${liveBioUrl}\n\n#DeploriXLearn #BuildInPublic`;

  const handleCopyPost = () => {
    navigator.clipboard.writeText(consistencyPostText);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2500);
  };

  const handleCopyBioUrl = () => {
    navigator.clipboard.writeText(liveBioUrl);
    setCopiedBioUrl(true);
    setTimeout(() => setCopiedBioUrl(false), 2500);
  };

  const handlePostToLinkedIn = () => {
    navigator.clipboard.writeText(consistencyPostText);
    setCopiedNotice(true);
    const linkedInUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(consistencyPostText)}`;
    openExternalUrl(linkedInUrl);
  };

  const handlePostToTwitter = () => {
    const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(xConsistencyPostText.slice(0, 280))}`;
    openExternalUrl(xUrl);
  };

  const techScore = Number(student?.course_progress ?? 0);
  const attScore = Number(student?.attendance_percentage ?? 0);
  const streakDays = Number(student?.streak ?? 0);
  const commitScore = Math.min(100, streakDays * 5);
  const reviewScore = Number(student?.career_readiness_score ?? 0);
  const commScore = Number(socialMonitor?.linkedin_score ?? 0);

  // EESP Performance Matrix Dimensions (starts at 0 until earned)
  const eespMetrics = [
    {
      title: 'Technical Mastery & Architecture',
      score: techScore,
      weight: '30%',
      icon: Code,
      color: 'bg-purple-600',
      description: 'Curriculum module completions, lab submissions, and technical evaluation scores.',
    },
    {
      title: 'Attendance & Regularity Integrity',
      score: attScore,
      weight: '20%',
      icon: CalendarCheck,
      color: 'bg-emerald-600',
      description: 'Consistent daily session check-ins, lecture regularity, and active study logs.',
    },
    {
      title: 'Consistency & Git Commit Frequency',
      score: commitScore,
      weight: '20%',
      icon: Flame,
      color: 'bg-amber-600',
      description: 'Daily code pushes, descriptive commit logs, and active GitHub contribution streak.',
    },
    {
      title: 'Faculty Milestone Defenses & Reviews',
      score: reviewScore,
      weight: '15%',
      icon: FileCheck2,
      color: 'bg-blue-600',
      description: 'Live architecture defense passes, code review compliance, and test coverage rigor.',
    },
    {
      title: 'Professional Communication & Soft Skills',
      score: commScore,
      weight: '15%',
      icon: MessageSquare,
      color: 'bg-pink-600',
      description: '3-day LinkedIn consistency sharing, collaborative discussions, and peer code assistance.',
    },
  ];

  const overallEesp = Number(
    student?.eesp_score ??
      Math.round(techScore * 0.3 + attScore * 0.2 + commitScore * 0.2 + reviewScore * 0.15 + commScore * 0.15)
  );
  const startRef = student?.enrollment_date || user?.created_at;
  const tenureDay = startRef
    ? Math.max(1, Math.min(90, Math.floor((Date.now() - new Date(startRef).getTime()) / 86400000) + 1))
    : 1;
  const currentCycle = Math.max(1, Math.ceil(tenureDay / 3));
  const cycleStartDay = (currentCycle - 1) * 3 + 1;
  const cycleEndDay = Math.min(90, currentCycle * 3);

  const earnedBadges: string[] = Array.isArray(student?.badges) ? student.badges : [];
  const badges = [
    { title: 'First Lesson Completed', desc: 'Complete your opening course module lesson.', unlocked: earnedBadges.includes('First Lesson Completed') || (student?.completed_lesson_ids?.length || 0) >= 1, xp: '+100 XP', date: 'Unlocks on Lesson 1' },
    { title: 'Module Architect', desc: 'Pass your first full module quiz and lab review.', unlocked: earnedBadges.includes('Module Architect') || (student?.completed_module_ids?.length || 0) >= 1, xp: '+250 XP', date: 'Unlocks on Module 1' },
    { title: 'Attendance Consistency', desc: 'Maintain >= 85% verified class attendance.', unlocked: earnedBadges.includes('Attendance Consistency') || attScore >= 85, xp: '+200 XP', date: 'Unlocks at 85% Att.' },
    { title: 'Consistency Streak (14 Days)', desc: 'Complete code labs consecutively for 14 active days.', unlocked: earnedBadges.includes('Consistency Streak (14 Days)') || streakDays >= 14, xp: '+200 XP', date: 'Unlocks at 14d Streak' },
    { title: 'LinkedIn & GitHub Optimizer', desc: 'Complete 3-day social broadcast cycles and push to GitHub.', unlocked: earnedBadges.includes('LinkedIn & GitHub Optimizer'), xp: '+300 XP', date: 'Unlocks via Auto-Pilot' },
    { title: 'Capstone Master (Defense)', desc: 'Pass faculty architectural review and 90-day capstone defense.', unlocked: earnedBadges.includes('Capstone Master (Defense)') || techScore >= 100, xp: '+500 XP', date: 'Unlocks on Capstone' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold mb-2">
            <Trophy className="w-3.5 h-3.5" />
            <span>Gamified Excellence & EESP Performance Matrix</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Achievements & EESP Score Matrix
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Track your Employability & Engineering Score Profile (EESP), verified achievements, and 3-day consistency sharing.
          </p>
        </div>

        <div className="flex items-center gap-4 p-3 px-5 rounded-2xl bg-amber-50/70 border border-amber-200/60 shrink-0">
          <div className="text-center">
            <span className="text-[10px] font-bold text-amber-700 uppercase block">Total XP</span>
            <span className="text-xl font-extrabold text-amber-600 tabular-nums">{student?.xp ?? 0} XP</span>
          </div>
          <div className="w-px h-8 bg-amber-200" />
          <div className="text-center">
            <span className="text-[10px] font-bold text-amber-700 uppercase block">Active Streak</span>
            <span className="text-xl font-extrabold text-amber-600 tabular-nums flex items-center gap-1">
              <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
              {student?.streak ?? 0}d
            </span>
          </div>
        </div>
      </div>

      {/* SECTION 1: EESP PERFORMANCE MATRIX CARD */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold uppercase mb-1">
              <BarChart3 className="w-3 h-3 text-purple-600" />
              <span>Employability & Engineering Score Profile (EESP)</span>
            </div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Institutional EESP Performance Matrix
            </h2>
            <p className="text-xs text-slate-500">
              Multi-dimensional evaluation matrix used by hiring partners and mentors to calibrate placement readiness.
            </p>
          </div>

          <div className="flex items-center gap-3 p-3 px-4 rounded-2xl bg-purple-50/80 border border-purple-100 shrink-0">
            <CircularProgress value={overallEesp} size={70} strokeWidth={7} color="#7C3AED" />
            <div>
              <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block">Aggregate EESP</span>
              <span className="text-xl font-black text-purple-900">{overallEesp}/100</span>
              <span className="text-[11px] font-semibold text-emerald-600 block">
                {overallEesp >= 80 ? 'Tier-1 Placement Ready' : overallEesp > 0 ? 'Building Readiness' : 'Day 1 Starting Baseline'}
              </span>
            </div>
          </div>
        </div>

        {/* 5 Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {eespMetrics.map((m, idx) => {
            const Icon = m.icon;
            return (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-slate-50/80 border border-slate-100 hover:border-purple-200 transition-colors space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 shadow-2xs">
                      <Icon className="w-4 h-4 text-purple-600" />
                    </div>
                    <span className="text-xs font-bold text-slate-900">{m.title}</span>
                  </div>
                  <span className="text-xs font-black text-slate-900 tabular-nums">{m.score}%</span>
                </div>

                <ProgressBar value={m.score} height="h-1.5" color={m.color} />

                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>Weight: {m.weight}</span>
                  <span className={m.score >= 80 ? 'text-emerald-600 font-semibold' : 'text-slate-500 font-semibold'}>
                    {m.score >= 80 ? 'Exceeds Target ✓' : 'In Progress'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-600 leading-relaxed">{m.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: 3-DAY LINKEDIN CONSISTENCY SHARING WIDGET */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold uppercase mb-1">
              <Linkedin className="w-3 h-3 text-blue-600" />
              <span>3-Day Learning & Consistency Broadcast</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900">
              Share 3-Day Consistency & Achievements on LinkedIn
            </h3>
            <p className="text-xs text-slate-500">
              Once every three days, broadcast your verified engineering accomplishments to build your professional brand.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold">
              Cycle #{currentCycle} (Days {cycleStartDay}–{cycleEndDay})
            </span>
          </div>
        </div>

        {/* Pre-filled Message Display */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-medium pb-2 border-b border-slate-200">
            <span className="flex items-center gap-1.5 text-slate-700 font-bold">
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              <span>Pre-Filled 3-Day Milestone Post</span>
            </span>
            <span className="font-mono text-purple-700 font-bold">Ready to Broadcast</span>
          </div>

          <p className="text-slate-700 whitespace-pre-line leading-relaxed bg-white p-3.5 rounded-xl border border-slate-100 shadow-2xs font-mono text-[11px]">
            {consistencyPostText}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-slate-600 shrink-0">LinkedIn / Instagram Bio URL:</span>
              <span className="font-mono font-bold text-purple-700 truncate">{liveBioUrl}</span>
            </div>
            <button
              type="button"
              onClick={handleCopyBioUrl}
              className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Copy className="w-3 h-3" />
              <span>{copiedBioUrl ? 'Copied Bio URL' : 'Copy Bio URL'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              onClick={handleCopyPost}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedNotice ? 'Copied to Clipboard! ✓' : 'Copy Post Text'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  if (onNavigate) onNavigate('/student/linkedin-generator');
                  else window.location.hash = '/student/linkedin-generator';
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                <span>Open Social Generator</span>
              </button>

              <button
                onClick={handlePostToTwitter}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <span>Share on X</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={handlePostToLinkedIn}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0A66C2] hover:bg-[#004182] transition-colors flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <Linkedin className="w-4 h-4 fill-white" />
                <span>Post on LinkedIn</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: BADGES & TROPHY SHOWCASE */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Award className="w-4 h-4 text-purple-600" />
          <span>Earned Academy Badges & Milestones</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {badges.map((b) => (
            <div
              key={b.title}
              className={`p-5 rounded-3xl border transition-all ${
                b.unlocked
                  ? 'bg-white shadow-sm border-slate-100/90 hover:border-purple-200'
                  : 'bg-slate-50/70 border-slate-200/60 opacity-60'
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-2.5">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold ${
                    b.unlocked ? 'bg-purple-100 text-purple-700 shadow-xs' : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  <Award className="w-5 h-5" />
                </div>
                <div className="text-right">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase ${
                      b.unlocked ? 'text-emerald-700 bg-emerald-50' : 'text-slate-500 bg-slate-100'
                    }`}
                  >
                    {b.unlocked ? 'Unlocked ✓' : 'In Progress'}
                  </span>
                  <span className="block text-[10px] font-bold text-purple-600 mt-1">{b.xp}</span>
                </div>
              </div>

              <h4 className="text-xs font-bold text-slate-900">{b.title}</h4>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{b.desc}</p>
              <span className="text-[10px] font-mono text-slate-400 block pt-2">{b.date}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
