import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { api } from '../../services/api.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { buildPublicPortfolioUrl } from '../../utils/publicPortfolioUrl.ts';
import { CircularProgress } from '../../components/common/CircularProgress.tsx';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  Briefcase,
  Linkedin,
  Github,
  Share2,
  Award,
  FileText,
  Globe,
  Sparkles,
  TrendingUp,
  CheckCircle2,
  Flame,
  Clock,
  Camera,
  Copy,
  ExternalLink,
  Target,
  ArrowRight,
  ShieldCheck,
  Calendar,
  Building2,
  CheckSquare,
  Lock,
  Unlock,
  Layers,
  Code,
  BarChart3,
  UserCheck,
  Check,
  Zap,
  Info
} from 'lucide-react';
import { Modal } from '../../components/common/Modal.tsx';

interface CareerHubPageProps {
  onNavigate: (path: string) => void;
}

export const CareerHubPage: React.FC<CareerHubPageProps> = ({ onNavigate }) => {
  const { user, roleData, refreshUser } = useAuth();
  const [avatarNotice, setAvatarNotice] = useState<string | null>(null);
  const [student, setStudent] = useState<any>(null);
  const [course, setCourse] = useState<any>(null);
  const [socialMonitor, setSocialMonitor] = useState<any>(null);
  const [portfolio, setPortfolio] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Tab filter: 'ALL' | 'EESP' | 'LINKEDIN_SHARE' | 'PROFILE_AVATAR' | 'RESUME' | 'PORTFOLIO' | 'CERTIFICATE'
  const [activeTab, setActiveTab] = useState<'ALL' | 'EESP' | 'LINKEDIN_SHARE' | 'PROFILE_AVATAR' | 'TOOLS'>('ALL');

  // 3-Day Consistency Share State
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [copiedBioUrl, setCopiedBioUrl] = useState(false);
  const [profileSharedNotice, setProfileSharedNotice] = useState(false);

  // Profile Image State & Brand Ambassador
  const [customAvatar, setCustomAvatar] = useState(
    user?.avatar || '/assets/images/avatar_student_lead_1790700069051.jpg'
  );
  const [isChangingAvatar, setIsChangingAvatar] = useState(false);
  const [newAvatarUrl, setNewAvatarUrl] = useState('');
  const [isProfileShareModal, setIsProfileShareModal] = useState(false);

  // 90-Day Certificate Tenure
  const [tenureDays, setTenureDays] = useState(1);

  const avatarPresets = [
    '/assets/images/avatar_student_lead_1790700069051.jpg',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=250&q=80',
    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
  ];

  useEffect(() => {
    fetchCareerData();
  }, []);

  const fetchCareerData = async () => {
    setIsLoading(true);
    try {
      const [stuRes, socialRes, portRes] = await Promise.all([
        api.getStudentById(user?.id || '').catch(() => null),
        api.getSocialMonitor().catch(() => null),
        api.getPortfolio().catch(() => null),
      ]);
      setStudent(stuRes?.student || { streak: 0, eesp_score: 0, career_readiness_score: 0, name: user?.name || 'Student' });
      setCourse(stuRes?.course || { title: 'Enrolled Course' });
      setSocialMonitor(socialRes);
      setPortfolio(portRes);
    } catch (err) {
      console.error('Failed to load career data:', err);
      setStudent({ streak: 0, eesp_score: 0, career_readiness_score: 0, name: user?.name || 'Student' });
      setCourse({ title: 'Enrolled Course' });
    } finally {
      setIsLoading(false);
    }
  };

  const publicSlug =
    roleData?.public_slug ||
    student?.public_slug ||
    user?.name?.toLowerCase().replace(/[^a-z0-9]/g, '') ||
    'student';
  const liveBioUrl = buildPublicPortfolioUrl(publicSlug);

  // 3-Day Consistency Post Content
  const consistencyPostText = `Learning Sprint Update at DeploriX Academy!\n\nMaintaining a ${student?.streak ?? 0}-day active learning streak in ${course?.title || 'my DeploriX course'}.\n\nExplore my portfolio:\n${liveBioUrl}\n\n#DeploriXLearn #Consistency #BuildInPublic #EESP`;

  const brandProfilePostText = `Started my 90-Day journey at @DeploriX Academy (${course?.title || 'DeploriX Track'})!\n\nPortfolio: ${liveBioUrl}\n\n#DeploriXLearn #BuildInPublic`;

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
    const xText = `Day ${student?.streak ?? 0} in ${course?.title || 'DeploriX Learn'}! Verified 90-day portfolio & projects live at ${liveBioUrl} #DeploriXLearn #BuildInPublic`;
    openExternalUrl(`https://twitter.com/intent/tweet?text=${encodeURIComponent(xText.slice(0, 280))}`);
  };

  const handleShareProfileToLinkedIn = () => {
    navigator.clipboard.writeText(brandProfilePostText);
    setProfileSharedNotice(true);
    const linkedInUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(brandProfilePostText)}`;
    openExternalUrl(linkedInUrl);
    setIsProfileShareModal(false);
  };

  const handleSaveAvatar = async (url: string) => {
    setCustomAvatar(url);
    setIsChangingAvatar(false);
    try {
      await api.updateProfile({ avatar: url });
      await refreshUser();
      setAvatarNotice('Profile avatar saved to backend!');
      setTimeout(() => setAvatarNotice(null), 2500);
    } catch (err: any) {
      console.error('Failed to persist avatar:', err);
      setAvatarNotice(err?.message || 'Failed to save avatar to database.');
    }
  };

  if (isLoading) {
    return (
      <LoadingProgressScreen
        title="Loading Career Hub & Industry Readiness..."
        subtitle="Syncing EESP profile, bio links, and career tools"
      />
    );
  }

  const readinessScore = student?.career_readiness_score ?? 0;
  const overallEesp = student?.eesp_score ?? 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Hero Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="space-y-2 relative z-10 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
            <Briefcase className="w-3.5 h-3.5" />
            <span>Placement & Career Advancement Accelerator</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Career Hub & Industry Readiness
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed font-medium">
            Your centralized control room for technical resume generation, drag-and-drop portfolio deployment, 3-day LinkedIn consistency sharing, and campus hiring pipelines.
          </p>
        </div>

        {/* Readiness Pill & EESP Snapshot */}
        <div className="flex items-center gap-4 p-4 rounded-3xl bg-slate-50 border border-slate-100 shrink-0 relative z-10">
          <CircularProgress value={readinessScore} size={84} strokeWidth={8} color="#7C3AED" />
          <div className="text-xs space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Placement Readiness
            </span>
            <span className="text-lg font-black text-purple-900">{readinessScore}/100</span>
            <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Tier-1 Ready
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-100 shadow-2xs">
        <button
          onClick={() => setActiveTab('ALL')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'ALL' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          All Hub Features
        </button>
        <button
          onClick={() => setActiveTab('LINKEDIN_SHARE')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'LINKEDIN_SHARE' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Linkedin className="w-3.5 h-3.5" />
          <span>3-Day LinkedIn Broadcast</span>
        </button>
        <button
          onClick={() => setActiveTab('PROFILE_AVATAR')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'PROFILE_AVATAR' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Brand Fellow Avatar</span>
        </button>
        <button
          onClick={() => setActiveTab('EESP')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'EESP' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>EESP Matrix</span>
        </button>
        <button
          onClick={() => setActiveTab('TOOLS')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'TOOLS' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Career Tools & Pipelines</span>
        </button>
      </div>

      {/* Grid: 3-Day Consistency Share & Profile Brand Ambassador */}
      {(activeTab === 'ALL' || activeTab === 'LINKEDIN_SHARE' || activeTab === 'PROFILE_AVATAR') && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Cols: 3-Day LinkedIn Consistency Auto-Sharer */}
          {(activeTab === 'ALL' || activeTab === 'LINKEDIN_SHARE') && (
            <div className={`${activeTab === 'LINKEDIN_SHARE' ? 'lg:col-span-3' : 'lg:col-span-2'} bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-5`}>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold uppercase mb-1">
                    <Linkedin className="w-3 h-3 text-blue-600" />
                    <span>3-Day Public Consistency Protocol</span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Share Your 3-Day Learning Milestones on LinkedIn
                  </h3>
                  <p className="text-xs text-slate-500">
                    Broadcast your accomplishments every three days with pre-filled engineering updates and 1-click LinkedIn redirection.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    <span>Day {student?.streak ?? 0} Streak</span>
                  </span>
                </div>
              </div>

              {/* Pre-filled Message Card */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3 font-sans text-xs">
                <div className="flex items-center justify-between text-slate-400 text-[11px] font-medium pb-2 border-b border-slate-200">
                  <span className="flex items-center gap-1.5 text-slate-700 font-bold">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    <span>Auto-Generated 3-Day Milestone Post</span>
                  </span>
                  <span className="font-mono text-purple-700 font-bold">Sprint Cycle #16</span>
                </div>

                <p className="text-slate-700 whitespace-pre-line leading-relaxed font-normal bg-white p-3.5 rounded-xl border border-slate-100 shadow-2xs font-mono text-[11px]">
                  {consistencyPostText}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-[11px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Globe className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span className="font-bold text-slate-600 shrink-0">Bio URL (LinkedIn / Instagram):</span>
                    <span className="font-mono font-bold text-purple-700 truncate">{liveBioUrl}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyBioUrl}
                    className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedBioUrl ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    onClick={handleCopyPost}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedNotice ? 'Copied to Clipboard! ✓' : 'Copy Post Text'}</span>
                  </button>

                  <div className="flex items-center gap-2">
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
          )}

          {/* Right Col: Student Profile Image & DeploriX Brand Ambassador */}
          {(activeTab === 'ALL' || activeTab === 'PROFILE_AVATAR') && (
            <div className={`${activeTab === 'PROFILE_AVATAR' ? 'lg:col-span-3' : 'lg:col-span-1'} bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-5`}>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Award className="w-4 h-4 text-purple-600" />
                  <span>DeploriX Fellow Identity & Avatar</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Change your profile picture and share your verified fellow identity on LinkedIn to showcase your work and amplify brand presence.
                </p>
              </div>

              {/* Avatar with Overlay Badge */}
              <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-purple-50/50 border border-purple-100/80 text-center space-y-3">
                <div className="relative group">
                  <img
                    src={customAvatar}
                    alt={user?.name}
                    className="w-24 h-24 rounded-full object-cover border-4 border-white shadow-md ring-4 ring-purple-600/30"
                  />
                  {/* Official Brand Fellow Ring */}
                  <span className="absolute bottom-0 right-0 bg-purple-700 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full border-2 border-white shadow-xs">
                    Fellow
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-slate-900">{user?.name}</h4>
                  <p className="text-[11px] font-mono text-purple-700 font-bold">{user?.deplorix_id || 'DX-2026-F089'}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{course?.title || 'Software Engineering Fellow'}</p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    onClick={() => setIsChangingAvatar(!isChangingAvatar)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-purple-700 bg-white border border-purple-200 hover:bg-purple-50 transition-colors flex items-center gap-1.5 shadow-2xs"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Change Image</span>
                  </button>

                  <button
                    onClick={() => setIsProfileShareModal(true)}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#0A66C2] hover:bg-[#004182] transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Linkedin className="w-3.5 h-3.5 fill-white" />
                    <span>Share on LinkedIn</span>
                  </button>
                </div>
                {avatarNotice && (
                  <p className="text-[11px] font-bold text-purple-700 pt-1">{avatarNotice}</p>
                )}
              </div>

              {/* Change Avatar Selector */}
              {isChangingAvatar && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 animate-in fade-in text-xs">
                  <span className="font-bold text-slate-700 block text-[11px]">Select Preset Avatar:</span>
                  <div className="flex gap-2 justify-center">
                    {avatarPresets.map((p, idx) => (
                      <img
                        key={idx}
                        src={p}
                        alt="Preset"
                        onClick={() => handleSaveAvatar(p)}
                        className="w-9 h-9 rounded-full object-cover cursor-pointer hover:ring-2 hover:ring-purple-600 transition-all border border-slate-200"
                      />
                    ))}
                  </div>
                  <div className="pt-1">
                    <span className="text-[11px] text-slate-500 block mb-1">Or paste image URL:</span>
                    <div className="flex gap-1.5">
                      <input
                        type="url"
                        value={newAvatarUrl}
                        onChange={(e) => setNewAvatarUrl(e.target.value)}
                        placeholder="https://..."
                        className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                      <button
                        onClick={() => newAvatarUrl && handleSaveAvatar(newAvatarUrl)}
                        className="px-3 py-1.5 font-bold text-white bg-purple-600 rounded-lg text-xs"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* EESP Performance Matrix Section */}
      {(activeTab === 'ALL' || activeTab === 'EESP') && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold uppercase mb-1">
                <BarChart3 className="w-3 h-3 text-purple-600" />
                <span>Employability & Engineering Score Profile (EESP)</span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                Institutional Performance & Employability Matrix
              </h3>
              <p className="text-xs text-slate-500">
                Calibrated across technical defense scores, Git commits, attendance integrity, and communication.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => onNavigate('/student/achievements')}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors flex items-center gap-1.5"
              >
                <span>View Full Matrix & XP</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {(() => {
              const techMastery = Number(student?.course_progress ?? 0);
              const attendanceScore = Number(student?.attendance_percentage ?? 0);
              const gitConsistency = Number(socialMonitor?.github?.audit_score ?? (student?.github_commits ? Math.min(100, student.github_commits * 5) : 0));
              const milestoneScore = Number(student?.eesp_score ?? 0);
              const commScore = Number(socialMonitor?.linkedin?.profile_score ?? 0);
              return (
                <>
                  <div className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100 text-center space-y-1">
                    <span className="text-[10px] font-bold text-purple-700 uppercase block">Technical Mastery</span>
                    <span className="text-lg font-black text-purple-900">{techMastery}%</span>
                    <ProgressBar value={techMastery} height="h-1" color="bg-purple-600" />
                  </div>

                  <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-100 text-center space-y-1">
                    <span className="text-[10px] font-bold text-emerald-700 uppercase block">Attendance & Integrity</span>
                    <span className="text-lg font-black text-emerald-900">{attendanceScore}%</span>
                    <ProgressBar value={attendanceScore} height="h-1" color="bg-emerald-600" />
                  </div>

                  <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-100 text-center space-y-1">
                    <span className="text-[10px] font-bold text-amber-700 uppercase block">Git Consistency</span>
                    <span className="text-lg font-black text-amber-900">{gitConsistency}%</span>
                    <ProgressBar value={gitConsistency} height="h-1" color="bg-amber-600" />
                  </div>

                  <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-100 text-center space-y-1">
                    <span className="text-[10px] font-bold text-blue-700 uppercase block">Milestone Reviews</span>
                    <span className="text-lg font-black text-blue-900">{milestoneScore}%</span>
                    <ProgressBar value={milestoneScore} height="h-1" color="bg-blue-600" />
                  </div>

                  <div className="p-3.5 rounded-2xl bg-pink-50/60 border border-pink-100 text-center space-y-1">
                    <span className="text-[10px] font-bold text-pink-700 uppercase block">Communication / Soft Skills</span>
                    <span className="text-lg font-black text-pink-900">{commScore}%</span>
                    <ProgressBar value={commScore} height="h-1" color="bg-pink-600" />
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* 4 Pillars of Career Readiness Navigation Cards */}
      {(activeTab === 'ALL' || activeTab === 'TOOLS') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-purple-600" />
              <span>Dedicated Career Engines & Tools</span>
            </h3>
            <span className="text-xs text-slate-400 font-medium">5 Distinct Portals</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Pillar 0: AI Mock Interview Simulator */}
            <div
              onClick={() => onNavigate('/student/ai-interview')}
              className="bg-white rounded-3xl p-6 shadow-sm border border-purple-200 hover:border-purple-400 hover:shadow-md transition-all cursor-pointer group space-y-3 relative overflow-hidden"
            >
              <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold">
                Daily 8 Qs · Live Camera
              </div>
              <div className="w-10 h-10 rounded-2xl bg-purple-600 text-white flex items-center justify-center font-bold shadow-xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 group-hover:text-purple-700 transition-colors">
                  AI Technical Mock Interview
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Practice live with camera on (local video presence, no server recording). AI asks 5-10 tailored questions with instant evaluation.
                </p>
              </div>
              <div className="pt-2 text-xs font-bold text-purple-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                <span>Start AI Practice Session</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Pillar 1: Resume Builder */}
            <div
              onClick={() => onNavigate('/student/resume')}
              className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 hover:border-purple-300 hover:shadow-md transition-all cursor-pointer group space-y-3"
            >
              <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 group-hover:text-purple-700 transition-colors">
                  5-Template Resume Builder
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Fill form, pre-fill academic records, toggle checkboxes, select 1 of 5 templates, and download PDF.
                </p>
              </div>
              <div className="pt-2 text-xs font-bold text-purple-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                <span>Open Resume Builder</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Pillar 2: Drag & Drop Portfolio & Deployer */}
            <div
              onClick={() => onNavigate('/student/portfolio')}
              className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group space-y-3"
            >
              <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                  Portfolio & Deployer Link
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Paste external URL to generate Deployer link, or visually drag and drop modular website blocks.
                </p>
              </div>
              <div className="pt-2 text-xs font-bold text-blue-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                <span>Open Portfolio Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Pillar 3: Certificates (90-Day Lock) */}
            <div
              onClick={() => onNavigate('/student/certificates')}
              className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 hover:border-emerald-300 hover:shadow-md transition-all cursor-pointer group space-y-3"
            >
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                    Academic Certificate
                  </h4>
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                    Day {tenureDays}/90
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Locked and blurred till day 89. Unlocks for full PDF download on day 90 graduation.
                </p>
              </div>
              <div className="pt-2 text-xs font-bold text-emerald-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                <span>View Certificate Status</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Pillar 4: Achievements & XP */}
            <div
              onClick={() => onNavigate('/student/achievements')}
              className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 hover:border-pink-300 hover:shadow-md transition-all cursor-pointer group space-y-3"
            >
              <div className="w-10 h-10 rounded-2xl bg-pink-50 text-pink-700 flex items-center justify-center font-bold">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 group-hover:text-pink-700 transition-colors">
                  Achievements & EESP
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Earn XP for sprint consistency, capstone defenses, and GitHub contribution streaks.
                </p>
              </div>
              <div className="pt-2 text-xs font-bold text-pink-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                <span>Inspect Badges & XP</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Share Profile Picture & Fellow Badge on LinkedIn */}
      <Modal
        isOpen={isProfileShareModal}
        onClose={() => setIsProfileShareModal(false)}
        title="Share DeploriX Fellow Identity on LinkedIn"
        subtitle="Amplify DeploriX Learn's brand image and showcase your engineering fellowship to recruiters."
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center gap-3 p-3 bg-purple-50 rounded-2xl border border-purple-100">
            <img
              src={customAvatar}
              alt="Avatar"
              className="w-16 h-16 rounded-full object-cover border-2 border-white shadow-md ring-2 ring-purple-600"
            />
            <div>
              <h4 className="text-sm font-bold text-slate-900">{user?.name}</h4>
              <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full inline-block mt-0.5">
                Official Engineering Fellow
              </span>
              <p className="text-[11px] text-slate-500 mt-1">DeploriX Academy of Cloud Software Engineering</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-700 block">Pre-Filled LinkedIn Post Announcement:</label>
            <p className="p-3 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px] text-slate-700 whitespace-pre-line leading-relaxed">
              {brandProfilePostText}
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              onClick={() => setIsProfileShareModal(false)}
              className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold"
            >
              Cancel
            </button>
            <button
              onClick={handleShareProfileToLinkedIn}
              className="px-5 py-2.5 rounded-xl font-bold text-white bg-[#0A66C2] hover:bg-[#004182] transition-colors flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Linkedin className="w-4 h-4 fill-white" />
              <span>Open & Post on LinkedIn</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
