import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { api } from '../../services/api.ts';
import { downloadResumePdfFile } from '../../utils/generateResumePdf.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import { Avatar } from '../../components/common/Avatar.tsx';
import { ProfilePhotoModal } from '../../components/common/ProfilePhotoModal.tsx';
import {
  DEFAULT_MENTOR_AVATAR,
  DEFAULT_STUDENT_AVATAR,
  isValidExternalUrl,
  normalizeExternalUrl,
} from '../../utils/assetUrl.ts';
import {
  buildPublicPortfolioPath,
  buildPublicPortfolioUrl,
  formatPublicPortfolioLabel,
  toPublicPortfolioSlug,
} from '../../utils/publicPortfolioUrl.ts';
import {
  User,
  Camera,
  Linkedin,
  Github,
  Code,
  Globe,
  FileText,
  ExternalLink,
  Edit3,
  Save,
  X,
  CheckCircle2,
  Calendar,
  Building,
  GraduationCap,
  Sparkles,
  Flame,
  Award,
  ShieldCheck,
  TrendingUp,
  MessageSquare,
  Video,
  Copy,
  Check,
  Phone,
  Mail,
  Compass,
  Layers,
  ArrowRight,
  Download,
  AlertCircle,
} from 'lucide-react';

interface StudentProfilePageProps {
  onNavigate: (path: string) => void;
}

export const StudentProfilePage: React.FC<StudentProfilePageProps> = ({ onNavigate }) => {
  const { user, refreshUser } = useAuth();
  const [profileData, setProfileData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Edit form state
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    bio: '',
    title: '',
    college: '',
    degree: '',
    year: '',
    career_goal: '',
    linkedin_url: '',
    github_url: '',
    leetcode_url: '',
    leetcode_handle: '',
    portfolio_url: '',
    resume_url: '',
    resume_name: '',
    skills: '',
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('edit') === '1' || params.get('tab') === 'personal') {
      setIsEditing(true);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [user?.id]);

  const loadProfile = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const data = await api.getStudentProfile().catch(() => null);
      if (data && (data.student || data.user)) {
        setProfileData(data);
        const st = data.student || {};
        const u = data.user || user || {};
        setFormData({
          name: u.name || st.name || user?.name || '',
          phone: u.phone || st.phone || user?.phone || '',
          bio: st.bio || u.bio || '',
          title: u.title || st.career_goal || '',
          college: st.college || '',
          degree: st.degree || '',
          year: st.year || '',
          career_goal: st.career_goal || '',
          linkedin_url: st.linkedin_url || '',
          github_url: st.github_url || '',
          leetcode_url: st.leetcode_url || '',
          leetcode_handle: st.leetcode_handle || '',
          portfolio_url: st.portfolio_url || '',
          resume_url: st.resume_url || '',
          resume_name: st.resume_name || '',
          skills: Array.isArray(st.skills) ? st.skills.join(', ') : st.skills || '',
        });
      } else {
        const fallbackStudent = {
          id: user?.id || '',
          name: user?.name || 'Student',
          email: user?.email || '',
          phone: user?.phone || '',
          deplorix_id: user?.deplorix_id || '',
          college: '',
          degree: '',
          year: '',
          career_goal: '',
          bio: '',
          linkedin_url: '',
          github_url: '',
          leetcode_url: '',
          leetcode_handle: '',
          portfolio_url: '',
          skills: [],
        };
        const defaultData = {
          student: fallbackStudent,
          user: user || fallbackStudent,
          course: { title: 'Enrolled Course' },
          mentor: null,
          leetcode_stats: {
            current_day: 1,
            total_solved: 0,
            current_streak: 0,
          },
        };
        setProfileData(defaultData);
        setFormData({
          name: fallbackStudent.name,
          phone: fallbackStudent.phone,
          bio: fallbackStudent.bio,
          title: fallbackStudent.career_goal,
          college: fallbackStudent.college,
          degree: fallbackStudent.degree,
          year: fallbackStudent.year,
          career_goal: fallbackStudent.career_goal,
          linkedin_url: '',
          github_url: '',
          leetcode_url: '',
          leetcode_handle: '',
          portfolio_url: '',
          resume_url: '',
          resume_name: '',
          skills: '',
        });
      }
    } catch (err) {
      console.error('Failed to load profile, using fallback:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    showToast(`Copied ${label} to clipboard!`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);

    const urlFields: Array<[string, string]> = [
      ['LinkedIn Profile URL', formData.linkedin_url],
      ['GitHub Profile URL', formData.github_url],
      ['LeetCode Profile URL', formData.leetcode_url],
      ['Personal Portfolio URL', formData.portfolio_url],
      ['Resume PDF URL', formData.resume_url],
    ];
    for (const [label, value] of urlFields) {
      if (value.trim() && !isValidExternalUrl(value)) {
        setSaveError(`${label} must be a valid http:// or https:// URL (e.g. https://example.com).`);
        return;
      }
    }

    setIsSaving(true);
    try {
      const skillsArray = formData.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await api.updateStudentProfile({
        ...formData,
        linkedin_url: normalizeExternalUrl(formData.linkedin_url),
        github_url: normalizeExternalUrl(formData.github_url),
        leetcode_url: normalizeExternalUrl(formData.leetcode_url),
        portfolio_url: normalizeExternalUrl(formData.portfolio_url),
        resume_url: normalizeExternalUrl(formData.resume_url),
        skills: skillsArray,
      });

      await loadProfile(true);
      await refreshUser();
      setIsEditing(false);
      showToast('Profile details, external URLs, and portfolios updated successfully!');
    } catch (err: any) {
      const message = err?.message || 'Failed to update profile.';
      setSaveError(message);
      showToast(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAvatar = async (avatarUrl: string) => {
    await api.updateStudentProfile({ avatar: avatarUrl });
    await loadProfile(true);
    await refreshUser();
    showToast('Profile photo updated successfully!');
  };

  const handleDownloadResumePdf = () => {
    const student = profileData?.student;
    downloadResumePdfFile({
      personal: {
        name: student?.name || user?.name || 'Student',
        title: student?.career_goal || user?.title || 'DeploriX Learner',
        email: student?.email || user?.email,
        phone: student?.phone || user?.phone || '',
        location: student?.location || 'India',
        github_url: student?.github_url,
        linkedin_url: student?.linkedin_url,
        portfolio_url: student?.portfolio_url,
        summary: student?.bio || 'Enrolled Learner at DeploriX Academy.',
      },
      skills: student?.skills || [],
      education: {
        institution: student?.college || 'Partner Institution',
        degree: student?.degree || 'Undergraduate Degree',
        year: student?.year || '2026',
        score: 'Verified',
      },
      projects: (profileData?.resume?.projects || []).map((p: any) => ({
        title: p.title,
        tech: Array.isArray(p.technologies || p.tech) ? (p.technologies || p.tech).join(', ') : (p.tech || ''),
        description: p.description || '',
        github: p.github_url || student?.github_url,
        live: p.live_url || student?.portfolio_url,
      })),
      certifications: [
        {
          title: course?.title ? `${course.title} Residency` : 'DeploriX Academy Fellowship',
          issuer: 'Academic Affairs Council',
          date: new Date().getFullYear().toString(),
        }
      ],
    });
    showToast('Ready PDF resume downloaded successfully!');
  };

  if (isLoading && !profileData) {
    return (
      <LoadingProgressScreen
        title="Loading Student Profile Dossier"
        subtitle="Syncing bio portfolio link, credentials & social pulse..."
      />
    );
  }

  const { student, course, batch, mentor, leetcode_stats } = profileData || {};
  const profileBioSlug = toPublicPortfolioSlug(
    profileData?.public_slug || student?.public_slug || student?.name || user?.name || 'fellow'
  );
  const liveBioUrl = buildPublicPortfolioUrl(profileBioSlug, profileData?.live_bio_url || student?.portfolio_url);
  const liveBioPath = buildPublicPortfolioPath(profileBioSlug);
  const liveBioLabel = formatPublicPortfolioLabel(profileBioSlug);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 border border-slate-700 animate-in slide-in-from-top-2">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Hero Profile Banner */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-slate-800 relative overflow-hidden">
        {/* Glow Accent */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-purple-100/50 dark:bg-purple-900/20 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
          {/* Avatar & Identification */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="relative group cursor-pointer shrink-0" onClick={() => setIsPhotoModalOpen(true)}>
              <Avatar
                src={student?.avatar || user?.avatar}
                name={student?.name || user?.name}
                fallbackSrc={DEFAULT_STUDENT_AVATAR}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-cover border-4 border-white dark:border-slate-800 shadow-md ring-4 ring-purple-100 dark:ring-purple-950"
                initialsClassName="text-3xl font-black"
              />
              <button
                type="button"
                aria-label="Upload real profile photo"
                title="Upload your real photo"
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-purple-600 hover:bg-purple-700 text-white border-2 border-white dark:border-slate-900 shadow-md flex items-center justify-center transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  {student?.name || user?.name || 'Student'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 font-mono text-xs font-bold border border-purple-200 dark:border-purple-800">
                  {student?.deplorix_id || user?.deplorix_id || 'Assigned'}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold flex items-center gap-1 border border-emerald-200 dark:border-emerald-800">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Enrolled Fellow</span>
                </span>
              </div>

              <p className="text-sm font-semibold text-purple-600 dark:text-purple-400">
                {student?.career_goal || course?.title || 'Enrolled Track'}
              </p>

              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed pt-1">
                {student?.bio || 'Add your bio & career goals by clicking Edit Profile.'}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-2 font-medium">
                <span className="flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-slate-400" />
                  {student?.college || user?.college || 'College Not Set'}
                </span>
                <span className="flex items-center gap-1">
                  <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                  {student?.degree || 'Program Track'} {student?.year ? `(${student.year})` : ''}
                </span>
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  {student?.email || user?.email || '—'}
                </span>
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {student?.phone || user?.phone || 'Not Registered'}
                </span>
              </div>

              {/* Prominent Clickable & Copyable Live Public Bio Link for LinkedIn, Instagram & Portfolio */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <a
                  href={liveBioPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open public profile page (anyone can view without login)"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 text-[11px] font-mono text-emerald-800 dark:text-emerald-300 max-w-full transition-colors"
                >
                  <Globe className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate underline decoration-emerald-400/60 underline-offset-2">{liveBioUrl}</span>
                  <ExternalLink className="w-3 h-3 text-emerald-600 shrink-0" />
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(liveBioUrl, 'Bio URL')}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copiedField === 'Bio URL' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'Bio URL' ? 'Copied for Bio!' : 'Copy Bio URL'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Action buttons: Upload Photo & Edit Profile */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0 self-stretch sm:self-auto">
            <button
              type="button"
              onClick={() => setIsPhotoModalOpen(true)}
              className="w-full sm:w-auto px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 transition-all cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Upload Photo</span>
            </button>
            <button
              onClick={() => setIsEditing(!isEditing)}
              className={`w-full sm:w-auto px-5 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${
                isEditing
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300'
                  : 'bg-purple-600 hover:bg-purple-700 text-white'
              }`}
            >
              {isEditing ? (
                <>
                  <X className="w-4 h-4" />
                  <span>Cancel Editing</span>
                </>
              ) : (
                <>
                  <Edit3 className="w-4 h-4" />
                  <span>Edit Profile & Portfolios</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* EDIT PROFILE FORM (Toggled by Edit button) */}
      {isEditing && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-sm border border-purple-200 dark:border-purple-800 space-y-6 animate-in slide-in-from-top-3"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-purple-600" />
                <span>Update Student Profile & Digital Links</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Update your verified LinkedIn, GitHub, LeetCode, portfolio, resume link, and academic details.
              </p>
            </div>
          </div>

          {saveError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            {/* Full Name */}
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
                required
              />
            </div>

            {/* Phone */}
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Phone Number
              </label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* LinkedIn Profile URL */}
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5 flex items-center gap-1.5">
                <Linkedin className="w-3.5 h-3.5 text-blue-600" />
                <span>LinkedIn Profile URL</span>
              </label>
              <input
                type="text"
                value={formData.linkedin_url}
                onChange={(e) => setFormData({ ...formData, linkedin_url: e.target.value })}
                placeholder="https://linkedin.com/in/username"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* GitHub Profile URL */}
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5 flex items-center gap-1.5">
                <Github className="w-3.5 h-3.5 text-slate-800 dark:text-slate-200" />
                <span>GitHub Profile URL</span>
              </label>
              <input
                type="text"
                value={formData.github_url}
                onChange={(e) => setFormData({ ...formData, github_url: e.target.value })}
                placeholder="https://github.com/username"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* LeetCode Handle & URL */}
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5 flex items-center gap-1.5">
                <Code className="w-3.5 h-3.5 text-amber-500" />
                <span>LeetCode Handle</span>
              </label>
              <input
                type="text"
                value={formData.leetcode_handle}
                onChange={(e) => setFormData({ ...formData, leetcode_handle: e.target.value })}
                placeholder="e.g. your_leetcode_handle"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5 flex items-center gap-1.5">
                <Code className="w-3.5 h-3.5 text-amber-500" />
                <span>LeetCode Profile URL</span>
              </label>
              <input
                type="text"
                value={formData.leetcode_url}
                onChange={(e) => setFormData({ ...formData, leetcode_url: e.target.value })}
                placeholder="https://leetcode.com/u/username"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Portfolio Website URL */}
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-emerald-600" />
                <span>Personal Portfolio Website URL</span>
              </label>
              <input
                type="text"
                value={formData.portfolio_url}
                onChange={(e) => setFormData({ ...formData, portfolio_url: e.target.value })}
                placeholder="https://yourportfolio.dev"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Resume PDF URL */}
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-rose-500" />
                <span>Resume Document / PDF URL</span>
              </label>
              <input
                type="text"
                value={formData.resume_url}
                onChange={(e) => setFormData({ ...formData, resume_url: e.target.value })}
                placeholder="https://example.com/my-resume.pdf"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* College */}
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                College / Institution
              </label>
              <input
                type="text"
                value={formData.college}
                onChange={(e) => setFormData({ ...formData, college: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Degree */}
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Degree / Program
              </label>
              <input
                type="text"
                value={formData.degree}
                onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
                placeholder="e.g. B.Tech / B.E. CSE"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Graduation Year */}
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Graduation Year
              </label>
              <input
                type="text"
                value={formData.year}
                onChange={(e) => setFormData({ ...formData, year: e.target.value })}
                placeholder="e.g. 2026"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Career Goal */}
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Career Target Goal
              </label>
              <input
                type="text"
                value={formData.career_goal}
                onChange={(e) => setFormData({ ...formData, career_goal: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Skills */}
            <div className="md:col-span-2">
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Technical Skills (Comma separated)
              </label>
              <input
                type="text"
                value={formData.skills}
                onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                placeholder="Java 21, Spring Boot 3, TypeScript, React 19, PostgreSQL, Docker, Microservices, DSA"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Bio */}
            <div className="md:col-span-2">
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                Bio & Career Statement
              </label>
              <textarea
                rows={3}
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Saving Changes...' : 'Save Profile Changes'}</span>
            </button>
          </div>
        </form>
      )}

      {/* 5 CORE DIGITAL PROFILES & PORTFOLIO SHOWCASE */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-600" />
              <span>External Profiles & Professional Portfolios Hub</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified digital presences for recruiters, hiring partners, and placement defense.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* 1. LinkedIn Profile Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 transition-all space-y-4 group">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center border border-blue-200 dark:border-blue-800">
                <Linkedin className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-black uppercase tracking-wider border border-blue-200 dark:border-blue-800">
                Verified
              </span>
            </div>

            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                LinkedIn Profile
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {student?.linkedin_url || 'Not linked yet — click Edit Profile to add'}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-[11px] space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Profile Status</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {student?.linkedin_url ? 'Connected' : 'Not Configured'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Career Optimizer</span>
                <button
                  onClick={() => onNavigate('/student/social-optimizer')}
                  className="font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Open Social Optimizer
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              {student?.linkedin_url && normalizeExternalUrl(student.linkedin_url) ? (
                <a
                  href={normalizeExternalUrl(student.linkedin_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <span>Open LinkedIn</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <span>Add LinkedIn URL</span>
                </button>
              )}
              <button
                onClick={() => student?.linkedin_url ? handleCopy(student.linkedin_url, 'LinkedIn URL') : setIsEditing(true)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
                title="Copy Link"
              >
                {copiedField === 'LinkedIn URL' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 2. GitHub Profile Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 transition-all space-y-4 group">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white flex items-center justify-center border border-slate-200 dark:border-slate-700">
                <Github className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase tracking-wider border border-emerald-200 dark:border-emerald-800">
                {student?.github_url ? 'Live Commits' : 'Setup Pending'}
              </span>
            </div>

            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                GitHub Repository & Commits
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {student?.github_url || 'Not linked yet — click Edit Profile to add'}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-[11px] space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Daily Commit Streak</span>
                <span className="font-bold text-emerald-600">{student?.streak ?? 0} Days Active</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Tracked Commits</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{student?.github_commits ?? 0} Commits</span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              {student?.github_url && normalizeExternalUrl(student.github_url) ? (
                <a
                  href={normalizeExternalUrl(student.github_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <span>Open GitHub</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <span>Add GitHub URL</span>
                </button>
              )}
              <button
                onClick={() => student?.github_url ? handleCopy(student.github_url, 'GitHub URL') : setIsEditing(true)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
                title="Copy Link"
              >
                {copiedField === 'GitHub URL' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 3. LeetCode Profile Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700 transition-all space-y-4 group">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center border border-amber-200 dark:border-amber-800">
                <Code className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-[10px] font-black uppercase tracking-wider border border-amber-200 dark:border-amber-800">
                Day {leetcode_stats?.current_day ?? 1} / 90
              </span>
            </div>

            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                LeetCode & DSA Challenge
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {student?.leetcode_handle ? `@${student.leetcode_handle}` : 'Handle not set'} {student?.leetcode_url ? `· ${student.leetcode_url}` : ''}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-[11px] space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">90-Day Challenge Mastered</span>
                <span className="font-bold text-purple-600 dark:text-purple-400">
                  {leetcode_stats?.total_solved ?? leetcode_stats?.completed_days ?? leetcode_stats?.learned_days_count ?? 0} / 90 Days Done
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Current Streak</span>
                <span className="font-bold text-amber-600">{leetcode_stats?.current_streak ?? 0} Days Active</span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => onNavigate('/student/leetcode')}
                className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <span>Open LeetCode Arena</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => student?.leetcode_url ? handleCopy(student.leetcode_url, 'LeetCode URL') : setIsEditing(true)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
                title="Copy Link"
              >
                {copiedField === 'LeetCode URL' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 4. Portfolio & Bio Website Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all space-y-4 group">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center border border-emerald-200 dark:border-emerald-800">
                <Globe className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase tracking-wider border border-emerald-200 dark:border-emerald-800">
                LinkedIn / IG Bio Live
              </span>
            </div>

            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Shareable Bio &amp; Portfolio Link
              </h3>
              <a
                href={liveBioPath}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-mono text-emerald-700 dark:text-emerald-400 hover:underline truncate mt-0.5 block"
              >
                {liveBioLabel}
              </a>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-[11px] space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Bio Readiness</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Public (Instagram &amp; LinkedIn Ready)
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Portfolio Editor</span>
                <button
                  onClick={() => onNavigate('/student/portfolio')}
                  className="font-bold text-purple-600 hover:underline cursor-pointer"
                >
                  Customize Portfolio
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <a
                href={liveBioPath}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <span>Open Public Profile</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                onClick={() => handleCopy(liveBioUrl, 'Bio Portfolio URL')}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
                title="Copy Bio Link for LinkedIn or Instagram"
              >
                {copiedField === 'Bio Portfolio URL' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 5. Resume Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-700 transition-all space-y-4 group">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center border border-rose-200 dark:border-rose-800">
                <FileText className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[10px] font-black uppercase tracking-wider border border-rose-200 dark:border-rose-800">
                ATS Ready
              </span>
            </div>

            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Official Resume PDF
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {student?.resume_name || `${(student?.name || user?.name || 'Student').replace(/\s+/g, '_')}_Resume.pdf`}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-[11px] space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Status</span>
                <span className="font-bold text-emerald-600">
                  {student?.resume_url ? 'URL Saved' : 'Ready to Export PDF'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Resume Builder</span>
                <button
                  onClick={() => onNavigate('/student/resume')}
                  className="font-bold text-purple-600 hover:underline cursor-pointer"
                >
                  Edit in Resume Studio
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={handleDownloadResumePdf}
                className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                title="Download verified student resume in PDF format"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Resume (PDF)</span>
              </button>
              <button
                onClick={() => student?.resume_url ? handleCopy(student.resume_url, 'Resume Link') : onNavigate('/student/resume')}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
                title="Copy Link"
              >
                {copiedField === 'Resume Link' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 6. Assigned Faculty Mentor Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Assigned Faculty Mentor
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 text-[10px] font-black uppercase tracking-wider">
                {batch?.code || 'Study Plan Linked'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <Avatar
                src={mentor?.avatar}
                name={mentor?.name || 'Mentor'}
                fallbackSrc={DEFAULT_MENTOR_AVATAR}
                className="w-12 h-12 rounded-2xl object-cover border border-purple-100 dark:border-purple-800 shadow-xs"
                initialsClassName="text-sm font-black"
              />
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {mentor?.name || 'Mentor Not Assigned Yet'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {mentor?.experience || mentor?.specialization || '1-on-1 Individual Mentorship'}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      mentor?.is_online ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  />
                  <span
                    className={`text-[10px] font-semibold ${
                      mentor?.is_online
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {!mentor
                      ? 'Awaiting Assignment'
                      : mentor.is_online
                      ? 'Online · Available for Code Reviews'
                      : 'Offline'}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => onNavigate('/student/messages')}
                className="py-2 px-3 rounded-xl text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Chat</span>
              </button>
              <button
                onClick={() => onNavigate('/student/meetings')}
                className="py-2 px-3 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>1-on-1 Sync</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ACADEMIC & COHORT CREDENTIALS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Academic Status & Progress Ledger */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 dark:border-slate-800 space-y-5">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-600" />
            <span>Academic Standing & Progress</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/60 space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">Course Progress</span>
              <h4 className="text-base font-black text-purple-700 dark:text-purple-300">
                {student?.course_progress ?? 0}%
              </h4>
              <p className="text-[10px] text-slate-500">Modules Cleared</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/60 space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">Attendance</span>
              <h4 className="text-base font-black text-emerald-700 dark:text-emerald-300">
                {student?.attendance_percentage ?? 0}%
              </h4>
              <p className="text-[10px] text-slate-500">Tracked Sessions</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/60 space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">Readiness Score</span>
              <h4 className="text-base font-black text-blue-700 dark:text-blue-300">
                {student?.career_readiness_score ?? 0}/100
              </h4>
              <p className="text-[10px] text-slate-500">Placement Index</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/60 space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">XP & Streak</span>
              <h4 className="text-base font-black text-amber-700 dark:text-amber-300">
                {student?.xp ?? 0} XP
              </h4>
              <p className="text-[10px] text-slate-500">{student?.streak ?? 0} Days Streak</p>
            </div>
          </div>

          {/* Enrolled Course & Validity Details */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Enrolled Program:</span>
              <strong className="text-slate-800 dark:text-slate-200">
                {course?.title || 'Enrolled Course'}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Bound Cohort Batch:</span>
              <strong className="text-purple-600 dark:text-purple-400">
                {batch ? `${batch.name} (${batch.code})` : 'Auto-Bound Study Plan Track'}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Access Validity:</span>
              <span className="text-slate-700 dark:text-slate-300">
                90 Days Active {student?.valid_until ? `(Until ${student.valid_until})` : ''}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Official DeploriX ID:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {student?.deplorix_id || user?.deplorix_id || 'Assigned'}
              </span>
            </div>
          </div>

          {/* Technical Skills Showcase */}
          <div>
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
              Verified Technical Competencies
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {Array.isArray(student?.skills) && student.skills.length > 0 ? (
                student.skills.map((skill: string) => (
                  <span
                    key={skill}
                    className="px-3 py-1 rounded-xl text-xs font-semibold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800"
                  >
                    {skill}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400 italic">
                  No skills added yet. Click Edit Profile & Portfolios to add your technical stack.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Badges & Placement Defense Clearance */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            <span>Earned Badges & Distinctions</span>
          </h3>

          <div className="space-y-2">
            {Array.isArray(student?.badges) && student.badges.length > 0 ? (
              student.badges.map((badge: string, idx: number) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 flex items-center gap-3 text-xs"
                >
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-amber-900 dark:text-amber-200">{badge}</h4>
                    <span className="text-[10px] text-amber-700 dark:text-amber-400">Verified by Academic Council</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs text-slate-500 text-center">
                No badges earned yet. Complete modules, quizzes, and streaks to unlock badges.
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={() => onNavigate('/student/certificates')}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>View Verified Certificates</span>
            </button>
          </div>
        </div>
      </div>

      <ProfilePhotoModal
        isOpen={isPhotoModalOpen}
        onClose={() => setIsPhotoModalOpen(false)}
        currentAvatar={student?.avatar || user?.avatar}
        userName={student?.name || user?.name || 'Student'}
        userRole={user?.role || 'STUDENT'}
        onSaveAvatar={handleSaveAvatar}
      />
    </div>
  );
};
