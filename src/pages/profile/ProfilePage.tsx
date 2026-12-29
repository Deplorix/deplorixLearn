import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { api } from '../../services/api.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import {
  User as UserIcon,
  Shield,
  Bell,
  Activity,
  Briefcase,
  Lock,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Mail,
  Phone,
  Save,
  Clock,
  KeyRound,
  FileText,
  Camera,
  Upload,
  Linkedin,
  ExternalLink,
  Share2,
  Sparkles,
  Globe,
  GitBranch
} from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'personal' | 'professional' | 'security' | 'notifications' | 'activity'>('overview');
  const [profileData, setProfileData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Form states for personal info editing
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [title, setTitle] = useState('');
  const [bio, setBio] = useState('');
  const [college, setCollege] = useState('');
  const [careerGoal, setCareerGoal] = useState('');

  // Mentor-specific editable fields
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [mentorExpertise, setMentorExpertise] = useState('');
  const [mentorExperience, setMentorExperience] = useState('');
  const [mentorAvailability, setMentorAvailability] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Security tab state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPass, setIsChangingPass] = useState(false);
  const [passMessage, setPassMessage] = useState<string | null>(null);
  const [passError, setPassError] = useState<string | null>(null);

  // Notifications preferences state
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [chatAlerts, setChatAlerts] = useState(true);
  const [classReminders, setClassReminders] = useState(true);
  const [marketingUpdates, setMarketingUpdates] = useState(false);

  // Profile Photo Change & LinkedIn Sharing State
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [selectedAvatarPreview, setSelectedAvatarPreview] = useState<string>('');
  const [customAvatarUrl, setCustomAvatarUrl] = useState('');
  const [isUpdatingAvatar, setIsUpdatingAvatar] = useState(false);
  const [avatarSuccessNotice, setAvatarSuccessNotice] = useState<string | null>(null);
  const [isLinkedInPhotoShared, setIsLinkedInPhotoShared] = useState(false);

  const presetAvatars = [
    { label: 'Engineering Fellow', url: '/src/assets/images/avatar_student_lead_1790700069051.jpg' },
    { label: 'Lead Faculty', url: '/src/assets/images/avatar_mentor_lead_1790700055705.jpg' },
    { label: 'Admissions Lead', url: '/src/assets/images/avatar_bde_lead_1790700087661.jpg' },
    { label: 'Executive Platform', url: '/src/assets/images/avatar_super_admin_1790700041372.jpg' },
    { label: 'Cloud Architect', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80' },
    { label: 'DevOps Specialist', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80' },
  ];

  const handleOpenPhotoModal = () => {
    setSelectedAvatarPreview(user?.avatar || presetAvatars[0].url);
    setCustomAvatarUrl('');
    setAvatarSuccessNotice(null);
    setIsLinkedInPhotoShared(false);
    setIsPhotoModalOpen(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setAvatarSuccessNotice('Please choose an image smaller than 2 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setSelectedAvatarPreview(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveAvatar = async () => {
    if (!selectedAvatarPreview) return;
    setIsUpdatingAvatar(true);
    try {
      await api.updateProfile({ avatar: selectedAvatarPreview });
      await refreshUser();
      await fetchProfile();
      setAvatarSuccessNotice('Profile photo updated successfully!');
      setTimeout(() => {
        setAvatarSuccessNotice(null);
        setIsPhotoModalOpen(false);
      }, 1500);
    } catch (err: any) {
      setAvatarSuccessNotice(err.message || 'Failed to update avatar photo.');
    } finally {
      setIsUpdatingAvatar(false);
    }
  };

  const linkedInShareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://academy.deplorix.app')}&summary=${encodeURIComponent(
    `🌟 Excited to update my professional identity as a verified ${
      user?.role === 'STUDENT'
        ? 'Engineering Fellow'
        : user?.role === 'MENTOR'
        ? 'Lead Faculty Mentor'
        : user?.role === 'BDE'
        ? 'Admissions Specialist'
        : user?.role === 'ADMIN'
        ? 'Academic Dean'
        : 'Platform Director'
    } at DeploriX Learn! #DeploriXLearn #TechCareers`
  )}`;

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    setIsLoading(true);
    try {
      const data = await api.getProfile();
      setProfileData(data);
      setName(data.user.name || '');
      setPhone(data.user.phone || '');
      setTitle(data.user.title || '');
      setBio(data.user.bio || '');
      if (data.roleDetails) {
        setCollege(data.roleDetails.college || '');
        setCareerGoal(data.roleDetails.career_goal || '');
        setLinkedinUrl(data.roleDetails.linkedin_url || '');
        setGithubUrl(data.roleDetails.github_url || '');
        setPortfolioUrl(data.roleDetails.portfolio_url || '');
        setMentorExperience(data.roleDetails.experience || '');
        setMentorAvailability(data.roleDetails.availability || '');
        if (Array.isArray(data.roleDetails.expertise)) {
          setMentorExpertise(data.roleDetails.expertise.join(', '));
        } else {
          setMentorExpertise(data.roleDetails.expertise || '');
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePersonalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      await api.updateProfile({
        name,
        phone,
        title,
        bio,
        college,
        career_goal: careerGoal,
        linkedin_url: linkedinUrl,
        github_url: githubUrl,
        portfolio_url: portfolioUrl,
        experience: mentorExperience,
        availability: mentorAvailability,
        expertise: mentorExpertise,
      });
      setSaveSuccess(true);
      await refreshUser();
      await fetchProfile();
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassMessage(null);

    if (newPassword.length < 8) {
      setPassError('New password must be at least 8 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPassError('New password and confirmation password do not match.');
      return;
    }

    setIsChangingPass(true);
    try {
      await api.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setPassMessage('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPassMessage(null), 3000);
    } catch (err: any) {
      setPassError(err.message || 'Failed to update password.');
    } finally {
      setIsChangingPass(false);
    }
  };

  if (!user || isLoading) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-semibold text-slate-500">Loading user profile...</p>
      </div>
    );
  }

  const role = user.role;
  const roleData = profileData?.roleDetails;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Profile Header Card */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
        <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          <div className="relative group cursor-pointer" onClick={handleOpenPhotoModal}>
            <img
              src={user.avatar || '/src/assets/images/avatar_student_lead_1790700069051.jpg'}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-24 h-24 rounded-full object-cover border-4 border-purple-50 shadow-md group-hover:opacity-90 transition-opacity"
            />
            <button
              type="button"
              className="absolute inset-0 rounded-full bg-slate-900/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity backdrop-blur-2xs"
            >
              <Camera className="w-5 h-5 mb-0.5" />
              <span className="text-[9px] font-bold uppercase">Change</span>
            </button>
            <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white" />
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {user.name}
              </h1>
              <StatusBadge status={user.status} />
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-slate-500 font-medium">
              <span className="font-mono font-bold text-purple-600 bg-purple-50 px-2.5 py-0.5 rounded-md">
                {user.deplorix_id}
              </span>
              <span>·</span>
              <span className="font-semibold capitalize text-slate-700">
                {user.role.replace('_', ' ').toLowerCase()}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Last Login: {user.last_login_at ? new Date(user.last_login_at).toLocaleDateString() : 'Today'}
              </span>
            </div>

            <p className="text-xs text-slate-600 max-w-lg mt-1">
              {user.title || 'Platform Member'} — {user.bio || 'Academy member active on DeploriX Learn.'}
            </p>
          </div>
        </div>

        {/* Quick Profile Completion Metric */}
        <div className="w-full md:w-56 p-4 rounded-2xl bg-purple-50/60 border border-purple-100 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
            <span>Profile Completion</span>
            <span className="font-bold text-purple-700">92%</span>
          </div>
          <ProgressBar value={92} height="h-2" color="bg-purple-600" />
          <p className="text-[10px] text-slate-500 mt-2">Personal & security records verified.</p>
        </div>
      </div>

      {/* Tabs Navigation Bar */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-100/80 rounded-2xl border border-slate-200/60 overflow-x-auto">
        {[
          { key: 'overview', label: 'Overview', icon: UserIcon },
          { key: 'personal', label: 'Personal Information', icon: FileText },
          { key: 'professional', label: 'Professional Info', icon: Briefcase },
          { key: 'security', label: 'Security & Access', icon: Lock },
          { key: 'notifications', label: 'Preferences', icon: Bell },
          { key: 'activity', label: 'Audit Activity', icon: Activity },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-white text-purple-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-purple-600' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-6">
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-purple-600" />
                <span>Role Operational Summary</span>
              </h3>

              {role === 'STUDENT' && roleData && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Course Progress</span>
                    <span className="text-lg font-bold text-purple-700 tabular-nums">{roleData.course_progress}%</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Attendance</span>
                    <span className="text-lg font-bold text-slate-800 tabular-nums">{roleData.attendance_percentage}%</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Career Readiness</span>
                    <span className="text-lg font-bold text-slate-800 tabular-nums">{roleData.career_readiness_score}/100</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Experience XP</span>
                    <span className="text-lg font-bold text-amber-600 tabular-nums">{roleData.xp} XP</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Study Streak</span>
                    <span className="text-lg font-bold text-emerald-600 tabular-nums">{roleData.streak} Days</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Enrolled Date</span>
                    <span className="text-sm font-bold text-slate-700">{roleData.enrollment_date}</span>
                  </div>
                </div>
              )}

              {role === 'MENTOR' && roleData && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Assigned Batches</span>
                    <span className="text-lg font-bold text-purple-700">{roleData.assigned_batch_ids?.length || 2}</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Classes Taken</span>
                    <span className="text-lg font-bold text-slate-800 tabular-nums">{roleData.classes_taken}</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Projects Reviewed</span>
                    <span className="text-lg font-bold text-slate-800 tabular-nums">{roleData.projects_reviewed}</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Student Rating</span>
                    <span className="text-lg font-bold text-amber-600 tabular-nums">★ {roleData.rating}</span>
                  </div>
                </div>
              )}

              {role === 'BDE' && roleData && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Active Leads</span>
                    <span className="text-lg font-bold text-purple-700 tabular-nums">{roleData.active_leads_count}</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Conversions</span>
                    <span className="text-lg font-bold text-emerald-600 tabular-nums">{roleData.conversions_count}</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Revenue Generated</span>
                    <span className="text-lg font-bold text-slate-800 tabular-nums">₹{roleData.current_revenue.toLocaleString()}</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-500 block">Monthly Target</span>
                    <span className="text-lg font-bold text-slate-800 tabular-nums">₹{roleData.monthly_target.toLocaleString()}</span>
                  </div>
                </div>
              )}

              {(role === 'ADMIN' || role === 'SUPER_ADMIN') && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">Platform Governance Clearance</p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Full administrative privileges enabled over student rosters, faculty batches, institutional ledgers, course curriculums, and audit telemetry.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Account Details Box */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">System Account Meta</h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">DeploriX ID</span>
                <span className="font-mono font-bold text-purple-700">{user.deplorix_id}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Email</span>
                <span className="font-semibold text-slate-800">{user.email}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Phone</span>
                <span className="font-semibold text-slate-800">{user.phone || 'Not configured'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Account Status</span>
                <StatusBadge status={user.status} />
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Account Role</span>
                <span className="font-semibold text-slate-800 uppercase">{user.role}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Personal Information Form */}
      {activeTab === 'personal' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 max-w-3xl space-y-6">
          <div>
            <h3 className="text-base font-bold text-slate-900">Personal & Contact Profile</h3>
            <p className="text-xs text-slate-500 mt-0.5">Keep your personal contact details current.</p>
          </div>

          {saveSuccess && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Personal details updated and saved to database successfully.</span>
            </div>
          )}

          {saveError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>{saveError}</span>
            </div>
          )}

          <form onSubmit={handlePersonalSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Legal Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Professional Headline / Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Full-Stack Software Fellow"
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bio / Profile Summary</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                placeholder="Share your background and current pursuits..."
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
              />
            </div>

            {role === 'STUDENT' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">University / College</label>
                  <input
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Target Career Goal</label>
                  <input
                    type="text"
                    value={careerGoal}
                    onChange={(e) => setCareerGoal(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                  />
                </div>
              </div>
            )}

            {role === 'MENTOR' && (
              <div className="space-y-4 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-purple-700 uppercase tracking-wider">Faculty Professional Links & Showcase</span>
                  <span className="text-[11px] text-slate-400">Displayed on student dashboard & verified profiles</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                      <Linkedin className="w-3.5 h-3.5 text-blue-600" />
                      <span>LinkedIn URL</span>
                    </label>
                    <input
                      type="url"
                      value={linkedinUrl}
                      onChange={(e) => setLinkedinUrl(e.target.value)}
                      placeholder="https://linkedin.com/in/username"
                      className="w-full px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                      <GitBranch className="w-3.5 h-3.5 text-slate-800" />
                      <span>GitHub URL</span>
                    </label>
                    <input
                      type="url"
                      value={githubUrl}
                      onChange={(e) => setGithubUrl(e.target.value)}
                      placeholder="https://github.com/username"
                      className="w-full px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Portfolio Website URL</span>
                    </label>
                    <input
                      type="url"
                      value={portfolioUrl}
                      onChange={(e) => setPortfolioUrl(e.target.value)}
                      placeholder="https://vikrammalhotra.dev"
                      className="w-full px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Years of Experience</label>
                    <input
                      type="text"
                      value={mentorExperience}
                      onChange={(e) => setMentorExperience(e.target.value)}
                      placeholder="e.g. 12+ Years (Ex-Amazon Staff)"
                      className="w-full px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Office Hours / Availability</label>
                    <input
                      type="text"
                      value={mentorAvailability}
                      onChange={(e) => setMentorAvailability(e.target.value)}
                      placeholder="e.g. Mon - Fri · 06:00 PM - 10:00 PM"
                      className="w-full px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Core Technical Expertise</label>
                    <input
                      type="text"
                      value={mentorExpertise}
                      onChange={(e) => setMentorExpertise(e.target.value)}
                      placeholder="Java, Spring Boot, Microservices, AWS"
                      className="w-full px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="pt-3 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 rounded-xl shadow-sm transition-all flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Saving Changes...' : 'Save Profile'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 3: Professional Info */}
      {activeTab === 'professional' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 max-w-3xl space-y-4">
          <h3 className="text-base font-bold text-slate-900">Academic & Professional Credentials</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {role === 'STUDENT' && roleData && (
              <>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500 font-medium">Enrolled Degree</span>
                  <span className="font-semibold text-slate-800">{roleData.degree} ({roleData.year})</span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500 font-medium">Institution</span>
                  <span className="font-semibold text-slate-800">{roleData.college}</span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500 font-medium">Career Target</span>
                  <span className="font-semibold text-slate-800">{roleData.career_goal}</span>
                </div>
              </>
            )}
            {role === 'MENTOR' && roleData && (
              <>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500 font-medium">Faculty Experience</span>
                  <span className="font-semibold text-slate-800">{roleData.experience}</span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500 font-medium">Core Expertise</span>
                  <span className="font-semibold text-slate-800">{roleData.expertise?.join(', ')}</span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500 font-medium">Office Hours Availability</span>
                  <span className="font-semibold text-slate-800">{roleData.availability}</span>
                </div>
                <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-slate-500 font-medium">Professional Showcase Links</span>
                  <div className="flex items-center gap-2">
                    {roleData.linkedin_url ? (
                      <a
                        href={roleData.linkedin_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-[11px] flex items-center gap-1"
                      >
                        <Linkedin className="w-3 h-3" />
                        <span>LinkedIn</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ) : (
                      <span className="text-slate-400 text-[11px]">No LinkedIn</span>
                    )}
                    {roleData.github_url ? (
                      <a
                        href={roleData.github_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 hover:bg-slate-200 font-bold text-[11px] flex items-center gap-1"
                      >
                        <GitBranch className="w-3 h-3" />
                        <span>GitHub</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ) : (
                      <span className="text-slate-400 text-[11px]">No GitHub</span>
                    )}
                    {roleData.portfolio_url ? (
                      <a
                        href={roleData.portfolio_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-[11px] flex items-center gap-1"
                      >
                        <Globe className="w-3 h-3" />
                        <span>Portfolio</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ) : (
                      <span className="text-slate-400 text-[11px]">No Portfolio</span>
                    )}
                  </div>
                </div>
              </>
            )}
            <div className="py-3 flex justify-between">
              <span className="text-slate-500 font-medium">DeploriX Verified Status</span>
              <span className="text-emerald-700 font-bold">Institutionally Verified</span>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Security */}
      {activeTab === 'security' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Password Update Form */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-purple-600" />
                <span>Update Password</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Ensure passwords contain at least 8 characters.</p>
            </div>

            {passMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">
                {passMessage}
              </div>
            )}
            {passError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {passError}
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current Password</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  placeholder="Enter current password"
                  className="w-full px-3 py-2 text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="At least 8 characters"
                  className="w-full px-3 py-2 text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Confirm New Password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Confirm new password"
                  className="w-full px-3 py-2 text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isChangingPass}
                className="w-full py-2.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs transition-colors"
              >
                {isChangingPass ? 'Updating...' : 'Save New Password'}
              </button>
            </form>
          </div>

          {/* Active Sessions */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-600" />
              <span>Active Security Sessions</span>
            </h3>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-start gap-3">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0" />
              <div className="text-xs space-y-0.5">
                <span className="font-bold text-slate-800 block">Current Web Browser Session</span>
                <span className="text-slate-500 block font-mono">Token: dlx_sess_active</span>
                <span className="text-[11px] text-slate-400">Authenticated via DeploriX ID · IP 127.0.0.1</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Notifications Preferences */}
      {activeTab === 'notifications' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 max-w-2xl space-y-6">
          <h3 className="text-base font-bold text-slate-900">Notification Preferences</h3>
          <div className="space-y-4">
            {[
              {
                id: 'email',
                label: 'Email Notifications',
                desc: 'Receive critical assignment reviews, meeting invites, and invoice receipts via email.',
                state: emailAlerts,
                setter: setEmailAlerts,
              },
              {
                id: 'chat',
                label: 'Direct Mentorship Messages',
                desc: 'Notify when your faculty mentor or assigned peer messages you in real time.',
                state: chatAlerts,
                setter: setChatAlerts,
              },
              {
                id: 'classes',
                label: 'Class & Schedule Reminders',
                desc: 'Get reminder alerts 15 minutes before scheduled classes and live reviews.',
                state: classReminders,
                setter: setClassReminders,
              },
              {
                id: 'marketing',
                label: 'Platform Bulletins & Webinars',
                desc: 'Stay informed on guest industry lectures, hackathons, and enterprise hiring drives.',
                state: marketingUpdates,
                setter: setMarketingUpdates,
              },
            ].map((pref) => (
              <div key={pref.id} className="flex items-start justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">{pref.label}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">{pref.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => pref.setter(!pref.state)}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                    pref.state ? 'bg-purple-600' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      pref.state ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 6: Activity & Audit Trail */}
      {activeTab === 'activity' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
          <h3 className="text-base font-bold text-slate-900">User Activity Audit History</h3>
          <div className="divide-y divide-slate-100">
            {profileData?.recentLogs?.length ? (
              profileData.recentLogs.map((log: any) => (
                <div key={log.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                  <div className="space-y-0.5">
                    <span className="font-bold text-slate-800 block">{log.action}</span>
                    <p className="text-slate-600">{log.details}</p>
                  </div>
                  <div className="text-right text-[11px] text-slate-400 font-mono shrink-0">
                    <div>{new Date(log.created_at).toLocaleTimeString()}</div>
                    <div>{new Date(log.created_at).toLocaleDateString()}</div>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">No activity logs recorded yet.</div>
            )}
          </div>
        </div>
      )}

      {/* Change Profile Photo & LinkedIn Sharing Modal */}
      <Modal
        isOpen={isPhotoModalOpen}
        onClose={() => setIsPhotoModalOpen(false)}
        title="Update Profile Photo & Brand Presence"
        subtitle={`Role: ${user.role.replace('_', ' ')} · ${user.name}`}
        maxWidth="max-w-lg"
      >
        <div className="space-y-5 text-xs">
          {avatarSuccessNotice && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{avatarSuccessNotice}</span>
            </div>
          )}

          {/* Current / Selected Preview */}
          <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
            <div className="relative">
              <img
                src={selectedAvatarPreview || user.avatar || '/src/assets/images/avatar_student_lead_1790700069051.jpg'}
                alt="Avatar Preview"
                className="w-24 h-24 rounded-full object-cover border-4 border-purple-500 shadow-md"
              />
              <span className="absolute bottom-0 right-0 px-2 py-0.5 rounded-full bg-purple-600 text-white font-bold text-[9px] uppercase tracking-wider">
                DeploriX
              </span>
            </div>
            <p className="text-[11px] text-slate-500 text-center">
              Selected avatar with official DeploriX Academy verified institutional badge.
            </p>
          </div>

          {/* Preset Avatars Selection */}
          <div className="space-y-2">
            <label className="block font-semibold text-slate-700">Choose from Preset Avatars</label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {presetAvatars.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedAvatarPreview(preset.url)}
                  className={`p-1.5 rounded-xl border transition-all flex flex-col items-center gap-1 ${
                    selectedAvatarPreview === preset.url
                      ? 'border-purple-600 bg-purple-50/60 ring-2 ring-purple-600/30'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <img src={preset.url} alt={preset.label} className="w-10 h-10 rounded-full object-cover" />
                  <span className="text-[9px] text-slate-600 truncate w-full text-center">{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Custom File Upload */}
          <div className="space-y-2">
            <label className="block font-semibold text-slate-700">Upload Your Own Image File</label>
            <div className="p-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center">
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-purple-600 file:text-white hover:file:bg-purple-700 cursor-pointer"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <a
              href={linkedInShareUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => setIsLinkedInPhotoShared(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0A66C2] hover:bg-[#095196] shadow-sm transition-all flex items-center justify-center gap-1.5"
            >
              <Linkedin className="w-3.5 h-3.5" />
              <span>{isLinkedInPhotoShared ? 'Opening LinkedIn...' : 'Share to LinkedIn'}</span>
            </a>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPhotoModalOpen(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveAvatar}
                disabled={isUpdatingAvatar}
                className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isUpdatingAvatar ? 'Saving...' : 'Save Profile Photo'}</span>
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};
