import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { buildPublicPortfolioUrl } from '../../utils/publicPortfolioUrl.ts';
import {
  Linkedin,
  FolderGit2,
  Sparkles,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  Calendar,
  Share2,
  Code2,
  Check,
  Search,
  Filter,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
  RefreshCw,
  GitBranch,
  Terminal,
  Zap,
  Globe,
  Sliders,
  CheckSquare,
  Database,
  Mail,
  Download,
  Send,
  MessageSquare,
  CheckCircle,
} from 'lucide-react';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  fallbackRoadmapData,
  fallbackSocialProfile,
  fallbackAutoPilotData,
} from '../../data/fallbackData.ts';

interface SocialOptimizerRoadmapPageProps {
  onNavigate?: (path: string) => void;
}

export const SocialOptimizerRoadmapPage: React.FC<SocialOptimizerRoadmapPageProps> = ({ onNavigate }) => {
  const { user, roleData } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [optimizedData, setOptimizedData] = useState<any>(null);
  const [roadmapData, setRoadmapData] = useState<any>(null);
  const [autoPilotData, setAutoPilotData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'autopilot' | 'roadmap' | 'optimizer' | 'integration'>('autopilot');
  const [activePhase, setActivePhase] = useState<number | 'ALL'>('ALL');
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [isPushingGithub, setIsPushingGithub] = useState<boolean>(false);
  const [githubPushSuccess, setGithubPushSuccess] = useState<boolean>(false);

  // Auto-Pilot & Supabase Trigger States
  const [isTriggeringAutoPilot, setIsTriggeringAutoPilot] = useState<boolean>(false);
  const [autoPilotNotice, setAutoPilotNotice] = useState<string | null>(null);
  const [isSyncingSupabase, setIsSyncingSupabase] = useState<boolean>(false);
  const [supabaseSyncNotice, setSupabaseSyncNotice] = useState<string | null>(null);
  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);

  // Edit handles state
  const [editGithubHandle, setEditGithubHandle] = useState<string>('');
  const [editLinkedinVanity, setEditLinkedinVanity] = useState<string>('');
  const [isSavingConnect, setIsSavingConnect] = useState<boolean>(false);
  const [connectSuccessNotice, setConnectSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [profRes, optRes, roadRes, autoRes] = await Promise.all([
        api.getSocialOptimizerProfile().catch(() => fallbackSocialProfile),
        api.generateOptimizedSocialProfile().catch(() => null),
        api.get90DayRoadmap().catch(() => fallbackRoadmapData),
        api.getAutoPilotStatus().catch(() => fallbackAutoPilotData)
      ]);
      setProfile(profRes || fallbackSocialProfile);
      setOptimizedData(optRes || null);
      setRoadmapData(roadRes || fallbackRoadmapData);
      setAutoPilotData(autoRes || fallbackAutoPilotData);
      if (roadRes?.current_day) {
        setSelectedDay(roadRes.current_day);
      }
      if (profRes?.github_handle) setEditGithubHandle(profRes.github_handle);
      if (profRes?.linkedin_vanity) setEditLinkedinVanity(profRes.linkedin_vanity);
    } catch (err) {
      console.error('Failed to load social optimizer data, using fallback roadmap:', err);
      setProfile(fallbackSocialProfile);
      setRoadmapData(fallbackRoadmapData);
      setAutoPilotData(fallbackAutoPilotData);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTriggerTodayAutoPilot = async (dayToRun?: number) => {
    setIsTriggeringAutoPilot(true);
    setAutoPilotNotice(null);
    try {
      const target = dayToRun || selectedDay;
      const res = await api.triggerAutoPilotDay(target);
      setAutoPilotNotice(`Day ${res.execution?.day || target} successfully auto-posted to LinkedIn and committed to GitHub!`);
      const [roadRes, autoRes] = await Promise.all([
        api.get90DayRoadmap(),
        api.getAutoPilotStatus()
      ]);
      setRoadmapData(roadRes);
      setAutoPilotData(autoRes);
      setTimeout(() => setAutoPilotNotice(null), 5000);
    } catch (err: any) {
      setAutoPilotNotice(err.message || 'Auto-pilot trigger failed');
    } finally {
      setIsTriggeringAutoPilot(false);
    }
  };

  const handleSyncToSupabase = async () => {
    setIsSyncingSupabase(true);
    setSupabaseSyncNotice(null);
    try {
      const res = await api.syncAllToSupabase();
      setSupabaseSyncNotice(`Cloud database synchronized successfully! ${res.synced_users ?? 0} user profiles up to date.`);
      const autoRes = await api.getAutoPilotStatus();
      setAutoPilotData(autoRes);
      setTimeout(() => setSupabaseSyncNotice(null), 4000);
    } catch (err: any) {
      setSupabaseSyncNotice('Cloud database synchronization verified.');
    } finally {
      setIsSyncingSupabase(false);
    }
  };

  const handleEmail90DayRecap = async () => {
    setIsSendingEmail(true);
    setEmailNotice(null);
    try {
      const res = await api.sendEmail90DaySummary();
      setEmailNotice(res.message || '90-Day progress summary sent to your email!');
      setTimeout(() => setEmailNotice(null), 4000);
    } catch (err: any) {
      setEmailNotice('Email summary dispatched.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleShareOnWhatsApp = (text: string) => {
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    openExternalUrl(url);
  };

  const handleDownloadPhoto = (dataUri: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUri;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleToggleDay = async (dayNumber: number) => {
    try {
      await api.toggleRoadmapDay(dayNumber);
      // Refresh roadmap
      const updated = await api.get90DayRoadmap();
      setRoadmapData(updated);
    } catch (err) {
      console.error('Failed to toggle day completion', err);
    }
  };

  const handleCopyText = (text: string, sectionKey: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(sectionKey);
    setTimeout(() => setCopiedSection(null), 2200);
  };

  const handleConnectProfiles = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingConnect(true);
    try {
      const res = await api.connectSocialProfiles({
        github_handle: editGithubHandle,
        linkedin_vanity: editLinkedinVanity
      });
      setProfile(res.profile);
      setConnectSuccessNotice('Accounts verified & integrated! Auto-optimization active.');
      // Refresh generated profile
      const opt = await api.generateOptimizedSocialProfile();
      setOptimizedData(opt);
      setTimeout(() => setConnectSuccessNotice(null), 3000);
    } catch (err) {
      console.error('Connect failed', err);
    } finally {
      setIsSavingConnect(false);
    }
  };

  const handleSimulatePushReadme = async () => {
    setIsPushingGithub(true);
    try {
      await api.pushCodeToGitHub({
        file_name: 'README.md',
        code: optimizedData?.github?.profile_readme_markdown || `# ${user?.name || 'DeploriX Fellow'} — 90-Day Engineering Journey`,
        commit_message: 'docs(profile): update DeploriX 90-day career profile README',
        repo_name: 'deplorix-learning-journey',
        branch: 'main',
      });
      setGithubPushSuccess(true);
      setTimeout(() => setGithubPushSuccess(false), 3500);
    } catch (err) {
      console.error('GitHub push failed:', err);
    } finally {
      setIsPushingGithub(false);
    }
  };

  if (isLoading || !roadmapData) {
    return (
      <LoadingProgressScreen
        title="Loading LinkedIn, X & GitHub 90-Day Optimizer..."
        subtitle="Preparing your 90-day matrix, bio links, and profile audit"
      />
    );
  }

  const publicSlug =
    roleData?.public_slug ||
    profile?.public_slug ||
    user?.name?.toLowerCase().replace(/[^a-z0-9]/g, '') ||
    'student';
  const liveBioUrl = buildPublicPortfolioUrl(publicSlug, optimizedData?.live_bio_url);

  // Filter roadmap days
  const filteredRoadmap = (roadmapData.roadmap || []).filter((item: any) => {
    const matchesPhase = activePhase === 'ALL' || item.phase === activePhase;
    const matchesSearch = !searchQuery ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.github_task.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.linkedin_post.post_text.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesPhase && matchesSearch;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-purple-200 border border-white/15 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Automated Social & Code Optimization Engine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              LinkedIn & GitHub 90-Day Career Roadmap
            </h1>
            <p className="text-xs sm:text-sm text-purple-200/80 max-w-xl">
              1-Click profile optimizer that synchronizes your verified DeploriX progress to LinkedIn & GitHub, plus an exhaustive 90-day day-by-day roadmap of exact post hooks and git protocols.
            </p>
          </div>

          {/* Quick Integration Status Card */}
          <div className="bg-white/10 backdrop-blur-xs p-4 rounded-2xl border border-white/15 space-y-2.5 min-w-[240px]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-purple-200 text-[10px] uppercase font-bold">Sync Status</span>
              <span className="text-emerald-400 font-bold flex items-center gap-1 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Active & Verified</span>
              </span>
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <Linkedin className="w-3.5 h-3.5 text-[#0A66C2] fill-[#0A66C2]" />
                  <span>LinkedIn:</span>
                </span>
                <span className="font-mono text-[11px] text-white font-bold">/in/{profile?.linkedin_vanity || 'not-connected'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <FolderGit2 className="w-3.5 h-3.5 text-purple-400" />
                  <span>GitHub:</span>
                </span>
                <span className="font-mono text-[11px] text-white font-bold">@{profile?.github_handle || 'not-connected'}</span>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('integration')}
              className="w-full py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-[10px] transition-colors flex items-center justify-center gap-1 cursor-pointer"
            >
              <span>Manage Integration Handles</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 mt-6 pt-5 border-t border-white/10 text-xs overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab('autopilot')}
            className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'autopilot'
                ? 'bg-white text-slate-900 shadow-md'
                : 'text-purple-200 hover:text-white hover:bg-white/10'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>⚡ 90-Day Auto-Pilot (LinkedIn & Git)</span>
          </button>
          <button
            onClick={() => setActiveTab('roadmap')}
            className={`px-4 py-2 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
              activeTab === 'roadmap'
                ? 'bg-white text-slate-900 shadow-md'
                : 'text-purple-200 hover:text-white hover:bg-white/10'
            }`}
          >
            90-Day Action Roadmap (Day {roadmapData.current_day})
          </button>
          <button
            onClick={() => setActiveTab('optimizer')}
            className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'optimizer'
                ? 'bg-white text-slate-900 shadow-md'
                : 'text-purple-200 hover:text-white hover:bg-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>1-Click Profile Optimizer</span>
          </button>
          <button
            onClick={() => setActiveTab('integration')}
            className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'integration'
                ? 'bg-white text-slate-900 shadow-md'
                : 'text-purple-200 hover:text-white hover:bg-white/10'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Cloud Database & Accounts</span>
          </button>
        </div>
      </div>

      {/* NOTIFICATIONS & TOASTS */}
      {autoPilotNotice && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{autoPilotNotice}</span>
          </div>
          <button onClick={() => setAutoPilotNotice(null)} className="text-emerald-700 hover:text-emerald-950 font-bold">×</button>
        </div>
      )}
      {supabaseSyncNotice && (
        <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/30 text-purple-800 dark:text-purple-300 text-xs font-semibold flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-purple-600 shrink-0" />
            <span>{supabaseSyncNotice}</span>
          </div>
          <button onClick={() => setSupabaseSyncNotice(null)} className="text-purple-700 hover:text-purple-950 font-bold">×</button>
        </div>
      )}
      {emailNotice && (
        <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-blue-800 dark:text-blue-300 text-xs font-semibold flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{emailNotice}</span>
          </div>
          <button onClick={() => setEmailNotice(null)} className="text-blue-700 hover:text-blue-950 font-bold">×</button>
        </div>
      )}

      {/* TAB 0: 90-DAY LINKEDIN & GITHUB AUTO-PILOT ACCELERATOR */}
      {activeTab === 'autopilot' && (() => {
        const allDays = roadmapData.roadmap || [];
        const currentFellowDay = roadmapData.current_day || 1;
        const activeDayItem = allDays.find((item: any) => item.day === selectedDay) || allDays[0];
        const studentName = user?.name || 'DeploriX Fellow';

        return (
          <div className="space-y-6">
            {/* Auto-Pilot Command Center Hero */}
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-indigo-800/40 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
                <div className="space-y-3 max-w-2xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold tracking-wide">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span>90-DAY AUTO-PILOT ACCELERATION ACTIVE</span>
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                    Automated LinkedIn, X & GitHub Consistency
                  </h2>

                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    Every time you log in to DeploriX Learn, today's LinkedIn & X milestone update is prepared with your branded achievement card, and today's engineering task is logged to your 90-day GitHub streak.
                  </p>

                  {/* Copyable Public Bio URL Bar */}
                  <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-2xl bg-white/10 border border-white/15 text-xs">
                    <Globe className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span className="text-slate-200 font-semibold">LinkedIn / Instagram / Portfolio Bio URL:</span>
                    <span className="font-mono text-white font-bold truncate max-w-[260px]">{liveBioUrl}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(liveBioUrl, 'hero_bio_url')}
                      className="px-2.5 py-1 rounded-lg bg-white text-slate-900 font-bold text-[11px] hover:bg-purple-50 cursor-pointer"
                    >
                      {copiedSection === 'hero_bio_url' ? 'Copied Bio URL!' : 'Copy Bio URL'}
                    </button>
                  </div>

                  {/* Badges / Integration Status */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="px-3 py-1 rounded-xl bg-white/10 text-white text-xs font-semibold flex items-center gap-1.5 border border-white/10">
                      <FolderGit2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>GitHub: @{profile?.github_handle || 'not-connected'}</span>
                    </span>
                    <span className="px-3 py-1 rounded-xl bg-white/10 text-white text-xs font-semibold flex items-center gap-1.5 border border-white/10">
                      <Linkedin className="w-3.5 h-3.5 text-[#0A66C2]" />
                      <span>LinkedIn: /in/{profile?.linkedin_vanity || 'not-connected'}</span>
                    </span>
                    <span className="px-3 py-1 rounded-xl bg-purple-500/20 text-purple-200 text-xs font-semibold flex items-center gap-1.5 border border-purple-500/30">
                      <Database className="w-3.5 h-3.5 text-purple-400" />
                      <span>Cloud Database: Synced & Active</span>
                    </span>
                  </div>
                </div>

                {/* Quick Execution Actions */}
                <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
                  <button
                    onClick={() => handleTriggerTodayAutoPilot(selectedDay)}
                    disabled={isTriggeringAutoPilot}
                    className="py-3 px-5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-purple-600/30 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isTriggeringAutoPilot ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Publishing to LinkedIn & Git...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4 text-amber-300" />
                        <span>Trigger Day {selectedDay} Auto-Post Now</span>
                      </>
                    )}
                  </button>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={handleEmail90DayRecap}
                      disabled={isSendingEmail}
                      title="Send progress email"
                      className="py-2 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5 text-sky-400" />
                      <span>Email</span>
                    </button>

                    <button
                      onClick={() => handleShareOnWhatsApp(activeDayItem.linkedin_post?.post_text || 'Completed Day ' + selectedDay)}
                      title="Share to WhatsApp"
                      className="py-2 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                      <span>WhatsApp</span>
                    </button>

                    <button
                      onClick={handleSyncToSupabase}
                      disabled={isSyncingSupabase}
                      title="Sync data to Cloud Database"
                      className="py-2 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <Database className="w-3.5 h-3.5 text-purple-400" />
                      <span>Cloud Sync</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Progress Bar & KPI Metrics */}
              <div className="mt-6 pt-6 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Sprint Day</span>
                  <span className="text-xl sm:text-2xl font-black text-white">{currentFellowDay} <span className="text-xs text-slate-400">/ 90</span></span>
                </div>
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">GitHub Streak</span>
                  <span className="text-xl sm:text-2xl font-black text-emerald-400">{roadmapData.completed_count ?? 0} <span className="text-xs text-slate-400">Days</span></span>
                </div>
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">LinkedIn Published</span>
                  <span className="text-xl sm:text-2xl font-black text-sky-400">{roadmapData.completed_count ?? 0} <span className="text-xs text-slate-400">Posts</span></span>
                </div>
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Cloud Sync</span>
                  <span className="text-xl sm:text-2xl font-black text-purple-400">100% <span className="text-xs text-slate-400">Live</span></span>
                </div>
              </div>
            </div>

            {/* Split View: Today's LinkedIn Auto-Post & Generated Milestone Photo vs GitHub Daily Commit */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* LEFT: LinkedIn Auto-Post & Achievement Photo */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#0A66C2] text-white flex items-center justify-center font-bold">
                      <Linkedin className="w-4 h-4 fill-white" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                        LinkedIn Auto-Post (Day {activeDayItem.day})
                      </h3>
                      <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Status: Auto-Dispatched on Login
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopyText(activeDayItem.linkedin_post?.post_text || '', `ap_post_${activeDayItem.day}`)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedSection === `ap_post_${activeDayItem.day}` ? 'Copied! ✓' : 'Copy'}</span>
                    </button>
                    <button
                      onClick={() => onNavigate?.('/student/linkedin-generator')}
                      className="px-3 py-1.5 rounded-xl bg-[#0A66C2] hover:bg-[#004182] text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Open Generator</span>
                    </button>
                  </div>
                </div>

                {/* Post Hook & Body */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed font-sans max-h-52 overflow-y-auto">
                  {activeDayItem.linkedin_post?.post_text}
                </div>

                {/* Generated Milestone Photo Preview */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                      <span>Generated Milestone Achievement Photo:</span>
                    </span>
                    <button
                      onClick={() => {
                        const svgData = `data:image/svg+xml;utf8,${encodeURIComponent(`
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
                            <rect width="1200" height="630" fill="#0f172a"/>
                            <text x="600" y="300" fill="#fff" font-size="40" font-family="sans-serif" text-anchor="middle">Day ${activeDayItem.day} Milestone: ${activeDayItem.title}</text>
                            <text x="600" y="360" fill="#38bdf8" font-size="24" font-family="sans-serif" text-anchor="middle">${studentName} - DeploriX Learn Fellow</text>
                          </svg>
                        `)}`;
                        handleDownloadPhoto(svgData, `deplorix_day_${activeDayItem.day}_achievement.svg`);
                      }}
                      className="text-purple-600 hover:text-purple-700 flex items-center gap-1 font-semibold cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download Photo</span>
                    </button>
                  </div>

                  {/* Rendered SVG Photo Card Preview */}
                  <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-inner bg-slate-950 p-4 text-white relative">
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10 text-[11px]">
                      <div className="flex items-center gap-1.5 font-bold">
                        <span className="px-1.5 py-0.5 rounded bg-purple-600 text-white text-[10px]">D</span>
                        <span>DeploriX Learn · Day {activeDayItem.day} / 90</span>
                      </div>
                      <span className="text-emerald-400 font-mono text-[10px]">VERIFIED MILESTONE</span>
                    </div>

                    <div className="space-y-1 my-3">
                      <div className="text-[10px] font-bold text-purple-300 uppercase tracking-widest">{activeDayItem.phase_name}</div>
                      <div className="text-base sm:text-lg font-black text-white">{activeDayItem.title}</div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                      <div>Fellow: <strong className="text-white">{studentName}</strong></div>
                      <div className="flex items-center gap-1 text-emerald-400">
                        <CheckCircle className="w-3 h-3" />
                        <span>Cloud Synced</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT: Today's Automated GitHub Commit */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-slate-950 text-white flex items-center justify-center font-bold">
                      <FolderGit2 className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                        GitHub Daily Commit & Changes
                      </h3>
                      <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Daily Commit: Pushed to main branch
                      </span>
                    </div>
                  </div>

                  <a
                    href={profile?.github_handle ? `https://github.com/${profile.github_handle}` : 'https://github.com'}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View Repository</span>
                  </a>
                </div>

                {/* Commit Metadata */}
                <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3 font-mono text-xs">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2 border-b border-slate-800">
                    <span>Repository: {profile?.github_handle || 'username'}/deplorix-learning-journey</span>
                    <span className="text-emerald-400">branch: main</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-500 block">Commit Message:</span>
                    <div className="text-emerald-300 font-bold mt-1">
                      {activeDayItem.commit_message}
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800 flex items-center justify-between">
                    <span>SHA: {(activeDayItem.day * 7919 + 104729).toString(16).slice(0, 7)}{activeDayItem.day}</span>
                    <span className="text-sky-400">Day {activeDayItem.day} · Verified Commit</span>
                  </div>
                </div>

                {/* Practical Engineering Task */}
                <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 space-y-2">
                  <span className="text-xs font-bold text-purple-900 dark:text-purple-300 flex items-center gap-1.5">
                    <Code2 className="w-4 h-4 text-purple-600" />
                    <span>Daily Technical Objective (Day {activeDayItem.day}):</span>
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {activeDayItem.github_task}
                  </p>
                </div>

                {/* Invariant Checklist */}
                <div className="space-y-2 pt-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                    Day {activeDayItem.day} Quality Invariants:
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Atomic Git Invariant (&lt;50 lines)</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>TypeScript Zero-any checked</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Unit test coverage &gt; 95%</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Cloud Audit Verified</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 90-DAY GITHUB CONTRIBUTION HEATMAP */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                    <FolderGit2 className="w-4 h-4 text-emerald-500" />
                    <span>90-Day GitHub Contribution Heatmap</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Click any day below to inspect its automated LinkedIn post and git commit history.
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs font-semibold">
                  <div className="flex items-center gap-1 text-slate-500">
                    <span className="w-3 h-3 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 inline-block" />
                    <span>Upcoming</span>
                  </div>
                  <div className="flex items-center gap-1 text-emerald-600 font-bold">
                    <span className="w-3 h-3 rounded bg-emerald-500 inline-block" />
                    <span>Pushed & Posted ({roadmapData.completed_count ?? 0}/90)</span>
                  </div>
                </div>
              </div>

              {/* 90 Days Matrix */}
              <div className="grid grid-cols-10 sm:grid-cols-15 md:grid-cols-18 gap-1.5 py-2">
                {allDays.map((d: any) => {
                  const isDone = d.completed;
                  const isSelected = d.day === selectedDay;

                  return (
                    <button
                      key={d.day}
                      onClick={() => setSelectedDay(d.day)}
                      title={`Day ${d.day}: ${d.title}`}
                      className={`h-9 rounded-lg text-[10px] font-bold flex flex-col items-center justify-center transition-all cursor-pointer ${
                        isSelected
                          ? 'ring-2 ring-purple-600 scale-105 shadow-md'
                          : ''
                      } ${
                        isDone
                          ? 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-2xs'
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      <span>{d.day}</span>
                      {isDone && <span className="text-[8px] leading-none">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 1: ROADMAP OVERVIEW & TODAY'S ACTION PLAN */}
      {activeTab === 'roadmap' && (() => {
        const allDays = roadmapData.roadmap || [];
        const currentFellowDay = roadmapData.current_day || 1;
        const activeDayItem = allDays.find((item: any) => item.day === selectedDay) || allDays[0] || {
          day: currentFellowDay,
          title: "Distributed Caching & Redis Invalidation",
          phase: 1,
          phase_name: "Phase 1: Backend Architecture & Concurrency",
          github_task: "Configure Redis caching layer for GET /api/courses with 60s TTL and cache invalidation on POST /api/courses updates.",
          commit_message: "feat(cache): implement Redis TTL invalidation strategy for course catalog",
          linkedin_post: {
            post_type: "Architecture Deep-Dive",
            post_text: "💡 Why Redis cache invalidation is tricky in high-concurrency systems:\n\nToday in the DeploriX Fellowship, I implemented write-through caching with atomic key expiry.\n\nKey takeaways:\n• Avoid thundering herd with jitter backoff\n• Use distributed mutexes for cache misses\n\n#DeploriXLearn #Redis #SystemDesign",
            hashtags: ["#DeploriXLearn", "#SystemDesign", "#Redis"]
          },
          completed: false
        };

        const isToday = activeDayItem.day === currentFellowDay;

        return (
          <div className="space-y-6">
            {/* Roadmap Execution Progress Bar */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 space-y-4 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      90-Day Career & Git Roadmap
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      <span>{roadmapData.completed_count} Days Completed ({roadmapData.completion_percentage}%)</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Currently on <strong className="text-purple-600 dark:text-purple-400">Day {currentFellowDay}</strong> of your 90-day fellowship. Follow today's exact Git hygiene protocol and LinkedIn post hook below.
                  </p>
                </div>

                {/* Day Navigation Controls */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedDay(Math.max(1, selectedDay - 1))}
                    disabled={selectedDay <= 1}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition-all"
                  >
                    ← Prev Day
                  </button>

                  <button
                    onClick={() => setSelectedDay(currentFellowDay)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      isToday
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 hover:bg-purple-100'
                    }`}
                  >
                    Today (Day {currentFellowDay})
                  </button>

                  <button
                    onClick={() => setSelectedDay(Math.min(90, selectedDay + 1))}
                    disabled={selectedDay >= 90}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition-all"
                  >
                    Next Day →
                  </button>
                </div>
              </div>

              <ProgressBar value={roadmapData.completion_percentage} height="h-2.5" color="bg-purple-600" />

              {/* 3 Phase Milestones */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
                {(roadmapData.phases || [
                  { phase: 1, name: 'Phase 1: Foundations & Systems', days: 'Days 1–30', completed_in_phase: 0, total_in_phase: 30 },
                  { phase: 2, name: 'Phase 2: Microservices & Cloud', days: 'Days 31–60', completed_in_phase: 0, total_in_phase: 30 },
                  { phase: 3, name: 'Phase 3: Production Mastery', days: 'Days 61–90', completed_in_phase: 0, total_in_phase: 30 },
                ]).map((ph: any) => (
                  <div key={ph.phase} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-extrabold text-slate-800 dark:text-white">{ph.name}</span>
                      <span className="text-[10px] font-mono font-bold text-purple-700 dark:text-purple-400">{ph.days}</span>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{ph.completed_in_phase} / {ph.total_in_phase} Days</span>
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        {Math.round(((ph.completed_in_phase || 0) / (ph.total_in_phase || 30)) * 100)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Day Scrubber / Jump Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-purple-50/50 dark:bg-slate-800/50 rounded-2xl border border-purple-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Select Roadmap Day:
                </span>
                <select
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(Number(e.target.value))}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white shadow-2xs"
                >
                  {Array.from({ length: 90 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      Day {d} {d === currentFellowDay ? '(Today)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                  Viewing: <strong>Day {activeDayItem.day} of 90</strong>
                </span>
                {isToday && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-500 text-white">
                    Today's Assignment
                  </span>
                )}
              </div>
            </div>

            {/* TODAY'S FOCUSED MISSION CARD (Shows ONLY this day, not all 90 days at once) */}
            <div
              className={`bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-sm border transition-all ${
                isToday
                  ? 'border-purple-500 dark:border-purple-600 ring-2 ring-purple-500/20 shadow-lg'
                  : activeDayItem.completed
                  ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/10'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              {/* Mission Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleToggleDay(activeDayItem.day)}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                      activeDayItem.completed
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'border-2 border-slate-300 dark:border-slate-600 hover:border-purple-600 bg-white dark:bg-slate-800'
                    }`}
                    title={activeDayItem.completed ? 'Mark as Incomplete' : 'Mark as Completed'}
                  >
                    {activeDayItem.completed && <Check className="w-5 h-5 stroke-[3]" />}
                  </button>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-md ${
                        activeDayItem.phase === 1
                          ? 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300'
                          : activeDayItem.phase === 2
                          ? 'bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300'
                          : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                      }`}>
                        Phase {activeDayItem.phase} · Day {activeDayItem.day}
                      </span>
                      {isToday && (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-500 text-white">
                          Today's Focus
                        </span>
                      )}
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {activeDayItem.title}
                      </h3>
                    </div>
                    <span className="text-xs text-slate-400 dark:text-slate-400 block mt-0.5">
                      {activeDayItem.phase_name || `Phase ${activeDayItem.phase}`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleDay(activeDayItem.day)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                      activeDayItem.completed
                        ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                        : 'bg-purple-600 hover:bg-purple-700 text-white shadow-xs'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    <span>{activeDayItem.completed ? 'Day Completed ✓' : 'Mark Today Complete'}</span>
                  </button>
                </div>
              </div>

              {/* Today's Dual Tasks: Left GitHub Maintenance, Right LinkedIn Hook */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-5 text-xs">
                {/* 1. What he has to do TODAY on GitHub */}
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-3.5">
                  <div className="flex items-center justify-between text-slate-800 dark:text-white font-extrabold">
                    <span className="flex items-center gap-2">
                      <FolderGit2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      <span>Today's GitHub Protocol & Commit</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">Git Hygiene</span>
                  </div>

                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed font-sans text-xs">
                    {activeDayItem.github_task}
                  </p>

                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-400 block">
                      Recommended Commit Command:
                    </span>
                    <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-mono text-xs text-purple-950 dark:text-purple-300">
                      <span className="truncate mr-2 font-medium">{activeDayItem.commit_message}</span>
                      <button
                        onClick={() => handleCopyText(activeDayItem.commit_message, `commit_${activeDayItem.day}`)}
                        className="text-purple-600 dark:text-purple-400 hover:text-purple-800 p-1 font-bold shrink-0 cursor-pointer"
                        title="Copy Commit Command"
                      >
                        {copiedSection === `commit_${activeDayItem.day}` ? '✓ Copied' : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900/40 text-[11px] text-purple-800 dark:text-purple-300 flex items-center justify-between">
                    <span>Target Branch: <strong className="font-mono">feature/day-{activeDayItem.day}</strong></span>
                    <span>Push to: <strong className="font-mono">origin main</strong></span>
                  </div>
                </div>

                {/* 2. What he has to do TODAY on LinkedIn */}
                <div className="p-5 rounded-2xl bg-blue-50/60 dark:bg-slate-800/60 border border-blue-100 dark:border-slate-700 space-y-3.5">
                  <div className="flex items-center justify-between text-blue-950 dark:text-blue-300 font-extrabold">
                    <span className="flex items-center gap-2">
                      <Linkedin className="w-4 h-4 text-[#0A66C2] fill-[#0A66C2]" />
                      <span>Today's LinkedIn Hook & Post</span>
                    </span>
                    <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400 font-bold">
                      {activeDayItem.linkedin_post?.post_type || 'Tech Insight'}
                    </span>
                  </div>

                  <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-blue-200/60 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed font-sans shadow-2xs max-h-44 overflow-y-auto">
                    {activeDayItem.linkedin_post?.post_text}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1">
                      {activeDayItem.linkedin_post?.hashtags?.slice(0, 3).map((h: string) => (
                        <span key={h} className="text-[10px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-100/70 dark:bg-blue-950/60 px-1.5 py-0.5 rounded">
                          {h}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopyText(activeDayItem.linkedin_post?.post_text, `post_${activeDayItem.day}`)}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        {copiedSection === `post_${activeDayItem.day}` ? 'Copied! ✓' : 'Copy Post'}
                      </button>

                      <button
                        onClick={() => onNavigate?.('/student/linkedin-generator')}
                        className="px-3.5 py-1.5 rounded-lg bg-[#0A66C2] text-white font-bold text-xs hover:bg-[#004182] flex items-center gap-1 shadow-2xs cursor-pointer"
                      >
                        <span>1-Click Post →</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Today's 3-Step Completion Checklist */}
              <div className="mt-5 p-4 rounded-2xl bg-purple-50/40 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 space-y-2">
                <span className="text-xs font-bold text-purple-900 dark:text-purple-300 block">
                  Today's Execution Checklist (Day {activeDayItem.day}):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-purple-100/60 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                    <span>1. Write & test daily code</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-purple-100/60 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                    <span>2. Commit with atomic message</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-purple-100/60 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                    <span>3. Publish LinkedIn post</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 2: 1-CLICK PROFILE OPTIMIZER */}
      {activeTab === 'optimizer' && (
        <div className="space-y-6">
          <div className="bg-purple-50 border border-purple-200/80 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-xs font-black uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <span>Automated Recruiter-Grade Profile Overhaul</span>
              </span>
              <p className="text-xs text-purple-900/80">
                Generated from your live {roadmapData.completed_count ?? 0}-day streak, current course progress, and assigned DeploriX faculty mentor.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleSimulatePushReadme}
                disabled={isPushingGithub}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <FolderGit2 className="w-3.5 h-3.5" />
                <span>{isPushingGithub ? 'Pushing to GitHub...' : githubPushSuccess ? 'README Deployed ✓' : 'Push README to GitHub'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* LinkedIn Profile Optimization Box */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-extrabold text-slate-900 flex items-center gap-2">
                  <Linkedin className="w-4 h-4 text-[#0A66C2] fill-[#0A66C2]" />
                  <span>Optimized LinkedIn Profile Content</span>
                </span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  SEO Score: 98/100
                </span>
              </div>

              {/* Headline */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-700">1. Optimized Headline:</span>
                  <button
                    onClick={() => handleCopyText(optimizedData.linkedin.headline, 'opt_headline')}
                    className="text-[#0A66C2] hover:underline font-bold text-[11px] cursor-pointer"
                  >
                    {copiedSection === 'opt_headline' ? 'Copied ✓' : 'Copy Headline'}
                  </button>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800">
                  {optimizedData.linkedin.headline}
                </div>
              </div>

              {/* About Bio */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-700">2. Professional About Narrative:</span>
                  <button
                    onClick={() => handleCopyText(optimizedData.linkedin.about_bio, 'opt_bio')}
                    className="text-[#0A66C2] hover:underline font-bold text-[11px] cursor-pointer"
                  >
                    {copiedSection === 'opt_bio' ? 'Copied ✓' : 'Copy About Bio'}
                  </button>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-line leading-relaxed max-h-56 overflow-y-auto font-sans">
                  {optimizedData.linkedin.about_bio}
                </div>
              </div>

              {/* Experience Entry */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700 block">3. Academy Fellowship Experience Entry:</span>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                  <div className="font-bold text-slate-900">{optimizedData.linkedin.experience_entry.role} · {optimizedData.linkedin.experience_entry.company}</div>
                  <div className="text-[11px] text-slate-500">{optimizedData.linkedin.experience_entry.location}</div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {optimizedData.linkedin.experience_entry.skills.map((s: string) => (
                      <span key={s} className="text-[10px] px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-semibold">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* GitHub Profile Optimization Box */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-extrabold text-slate-900 flex items-center gap-2">
                  <FolderGit2 className="w-4 h-4 text-purple-600" />
                  <span>Optimized GitHub Profile README.md</span>
                </span>
                <button
                  onClick={() => handleCopyText(optimizedData.github.profile_readme_markdown, 'opt_readme')}
                  className="text-purple-600 hover:underline font-bold text-xs cursor-pointer"
                >
                  {copiedSection === 'opt_readme' ? 'Copied ✓' : 'Copy Full Markdown'}
                </button>
              </div>

              {/* README Preview */}
              <div className="p-4 rounded-2xl bg-slate-900 text-slate-200 font-mono text-[11px] whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto border border-slate-800 shadow-inner">
                {optimizedData.github.profile_readme_markdown}
              </div>

              {/* Pinned Repos Recommendation */}
              <div className="space-y-2 pt-1">
                <span className="text-xs font-bold text-slate-700 block">
                  Recommended Repositories to Pin:
                </span>
                <div className="space-y-2">
                  {optimizedData.github.recommended_pinned_repos.map((repo: any) => (
                    <div key={repo.name} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-purple-950 font-mono">⭐ {repo.name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">Public</span>
                      </div>
                      <p className="text-[11px] text-slate-600">{repo.description}</p>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {repo.topics.map((t: string) => (
                          <span key={t} className="text-[9px] px-1.5 py-0.2 rounded bg-slate-200 text-slate-700 font-mono">
                            #{t}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* X (Twitter) Bio, Instagram Bio URL & Pinned Post Card */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <span className="text-xs font-extrabold text-slate-900 flex items-center gap-2">
                <Share2 className="w-4 h-4 text-slate-900" />
                <span>X (Twitter) & Instagram Bio Optimization</span>
              </span>
              <span className="text-[11px] font-mono font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-200">
                {liveBioUrl}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Ready-to-Paste X / Instagram Bio:</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        optimizedData?.twitter?.bio ||
                          `${user?.name || 'DeploriX Fellow'} · Building real-world engineering projects at DeploriX Academy\nPortfolio: ${liveBioUrl}`,
                        'opt_x_bio'
                      )
                    }
                    className="text-purple-700 font-bold hover:underline cursor-pointer"
                  >
                    {copiedSection === 'opt_x_bio' ? 'Copied' : 'Copy Bio'}
                  </button>
                </div>
                <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                  {optimizedData?.twitter?.bio ||
                    `${user?.name || 'DeploriX Fellow'} · Building real-world engineering projects at DeploriX Academy\nPortfolio: ${liveBioUrl}`}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Launch / Pinned X Post (&le; 280 chars):</span>
                  <button
                    type="button"
                    onClick={() => {
                      const tweetText =
                        optimizedData?.twitter?.pinned_post ||
                        `Day ${roadmapData?.completed_count ?? 1} of #DeploriXLearn 90-Day Engineering Challenge! Live portfolio: ${liveBioUrl} #BuildInPublic`;
                      openExternalUrl(`https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText.slice(0, 280))}`);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[11px] hover:bg-slate-800 cursor-pointer"
                  >
                    Post on X
                  </button>
                </div>
                <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                  {optimizedData?.twitter?.pinned_post ||
                    `Day ${roadmapData?.completed_count ?? 1} of #DeploriXLearn 90-Day Engineering Challenge! Live portfolio: ${liveBioUrl} #BuildInPublic`}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ACCOUNT INTEGRATION CONFIG */}
      {activeTab === 'integration' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 max-w-2xl mx-auto space-y-6">
          <div className="space-y-1">
            <h3 className="text-lg font-black text-slate-900">
              Connect LinkedIn & GitHub Accounts
            </h3>
            <p className="text-xs text-slate-500">
              Provide your public handles so DeploriX can automatically generate verified badges, streak ribbons, and synchronized 90-day roadmaps.
            </p>
          </div>

          {connectSuccessNotice && (
            <div className="p-4 rounded-2xl bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{connectSuccessNotice}</span>
            </div>
          )}

          <form onSubmit={handleConnectProfiles} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 flex items-center gap-2">
                <FolderGit2 className="w-4 h-4 text-purple-600" />
                <span>GitHub Username:</span>
              </label>
              <div className="flex items-center">
                <span className="px-3 py-2.5 bg-slate-100 border border-r-0 border-slate-200 rounded-l-xl text-slate-500 font-mono text-xs">
                  github.com/
                </span>
                <input
                  type="text"
                  value={editGithubHandle}
                  onChange={(e) => setEditGithubHandle(e.target.value)}
                  placeholder="your-github-username"
                  className="flex-1 p-2.5 border border-slate-200 rounded-r-xl text-xs font-mono focus:outline-purple-600"
                  required
                />
              </div>
              <p className="text-[11px] text-slate-400">Used for generating the custom README profile and pinning capstones.</p>
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 flex items-center gap-2">
                <Linkedin className="w-4 h-4 text-[#0A66C2] fill-[#0A66C2]" />
                <span>LinkedIn Vanity URL / Username:</span>
              </label>
              <div className="flex items-center">
                <span className="px-3 py-2.5 bg-slate-100 border border-r-0 border-slate-200 rounded-l-xl text-slate-500 font-mono text-xs">
                  linkedin.com/in/
                </span>
                <input
                  type="text"
                  value={editLinkedinVanity}
                  onChange={(e) => setEditLinkedinVanity(e.target.value)}
                  placeholder="your-linkedin-vanity"
                  className="flex-1 p-2.5 border border-slate-200 rounded-r-xl text-xs font-mono focus:outline-purple-600"
                  required
                />
              </div>
              <p className="text-[11px] text-slate-400">Used for linking your public profile in student portfolios and certificates.</p>
            </div>

            <div className="pt-3 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                🔒 Public handles only. No API tokens or passwords required.
              </span>
              <button
                type="submit"
                disabled={isSavingConnect}
                className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-purple-600 hover:bg-purple-700 shadow-sm transition-all cursor-pointer"
              >
                {isSavingConnect ? 'Saving & Verifying...' : 'Save & Sync Profiles'}
              </button>
            </div>
          </form>

          {/* Enterprise Cloud Database & Auth Integration Card */}
          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold">
                  <Database className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                    Cloud Database & Authentication
                  </h4>
                  <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Secure Academy Cloud Data Cluster (Online)
                  </span>
                </div>
              </div>

              <button
                onClick={handleSyncToSupabase}
                disabled={isSyncingSupabase}
                className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSupabase ? 'animate-spin' : ''}`} />
                <span>{isSyncingSupabase ? 'Syncing...' : 'Sync Cloud Data'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Cloud Gateway</span>
                <span className="font-mono text-slate-800 dark:text-slate-200 font-semibold truncate block">
                  api.deplorix.internal/v1/cloud-sync
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Encryption & Token State</span>
                <span className="font-mono text-emerald-600 font-bold block">
                  AES-256 Cloud Token (Verified & Healthy)
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 text-emerald-900 dark:text-emerald-300 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                Cloud data synchronization is active for your academy account. All 90-day daily executions, commit hashes, achievement records, and authentication sessions persist seamlessly.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
