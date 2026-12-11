import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Briefcase,
  ExternalLink,
  Search,
  Building2,
  MapPin,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  BadgeCheck,
  Zap,
  Sparkles,
  RefreshCw,
  Plus,
  Trash2,
  FileText,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNotification } from '../../context/NotificationContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { api } from '../../services/api.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { Modal } from '../../components/common/Modal.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import type { JobPosting, JobDailySyncMeta, JobTrack } from '../../types/index.ts';

interface StudentJobBoardPageProps {
  onNavigate?: (path: string) => void;
}

export const StudentJobBoardPage: React.FC<StudentJobBoardPageProps> = ({ onNavigate }) => {
  const { user, roleData } = useAuth();
  const { success, info, error: notifyError } = useNotification();
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  // Detect student's track based on enrolled course / career goal
  const studentTrack = useMemo<JobTrack>(() => {
    const cId = (roleData?.course_id || '').toLowerCase();
    const cTitle = (roleData?.course_title || '').toLowerCase();
    const goal = (roleData?.career_goal || '').toLowerCase();

    if (cId.includes('05') || cTitle.includes('human resources') || cTitle.includes('hr') || goal.includes('hr')) {
      return 'HR';
    }
    if (cId.includes('04') || cTitle.includes('digital marketing') || cTitle.includes('marketing') || goal.includes('marketing')) {
      return 'DIGITAL_MARKETING';
    }
    if (cId.includes('06') || cTitle.includes('ui/ux') || cTitle.includes('design') || goal.includes('design')) {
      return 'UI_UX';
    }
    if (cId.includes('03') || cTitle.includes('python') || goal.includes('python')) {
      return 'PYTHON';
    }
    if (cId.includes('01') || cTitle.includes('fullstack') || cTitle.includes('typescript')) {
      return 'FULLSTACK';
    }
    return 'JAVA';
  }, [roleData]);

  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [meta, setMeta] = useState<JobDailySyncMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const [activeTrackFilter, setActiveTrackFilter] = useState<JobTrack | 'ALL'>(isAdmin ? 'ALL' : studentTrack);
  const [filterMode, setFilterMode] = useState<'ALL' | 'Remote' | 'Hybrid' | 'On-site'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [savedJobIds, setSavedJobIds] = useState<string[]>([]);
  const [appliedJobIds, setAppliedJobIds] = useState<string[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobPosting | null>(null);

  // Admin Create Job Modal
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [jobForm, setJobForm] = useState({
    title: '',
    hiring_company: '',
    track: 'JAVA' as JobTrack,
    location: 'Bengaluru / Remote',
    work_mode: 'Hybrid' as 'Remote' | 'Hybrid' | 'On-site',
    experience: '0–1 Year / Fresher',
    salary_range: '₹8,00,000 – ₹14,00,000 LPA',
    skills: '',
    apply_url: 'https://',
    description: '',
  });

  const loadJobs = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.getJobs();
      setJobs(res.jobs || []);
      setMeta(res.meta || null);
      setSavedJobIds(res.saved_job_ids || []);
      setAppliedJobIds(res.applied_job_ids || []);
    } catch (err: any) {
      console.error('Failed to load jobs:', err);
      notifyError(err?.message || 'Unable to load daily job openings.');
    } finally {
      setIsLoading(false);
    }
  }, [notifyError]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  useRealtimeRefresh(loadJobs, ['JOB']);

  const handleDailyRefresh = async () => {
    setIsSyncing(true);
    try {
      const res = await api.refreshDailyJobs();
      setJobs(res.jobs || []);
      setMeta(res.meta || null);
      success(`Daily job feed refreshed · ${res.meta?.total_new_today || 0} updated openings for today.`);
    } catch (err: any) {
      notifyError(err?.message || 'Daily sync failed.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Filter jobs by Track, Work Mode, and Search Query
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (activeTrackFilter !== 'ALL' && job.track !== activeTrackFilter) return false;
      if (filterMode !== 'ALL' && job.work_mode !== filterMode) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = job.title.toLowerCase().includes(q);
        const matchComp = job.hiring_company.toLowerCase().includes(q);
        const matchSkill = (job.skills || []).some((s) => s.toLowerCase().includes(q));
        if (!matchTitle && !matchComp && !matchSkill) return false;
      }
      return true;
    });
  }, [jobs, activeTrackFilter, filterMode, searchQuery]);

  // Keep selectedJob synced
  useEffect(() => {
    if (filteredJobs.length === 0) {
      setSelectedJob(null);
      return;
    }
    if (!selectedJob) {
      setSelectedJob(filteredJobs[0]);
      return;
    }
    const updated = filteredJobs.find((j) => j.id === selectedJob.id);
    setSelectedJob(updated || filteredJobs[0]);
  }, [filteredJobs, selectedJob]);

  const handleToggleSave = async (jobId: string) => {
    try {
      const res = await api.toggleJobBookmark(jobId);
      setSavedJobIds(res.saved_job_ids || []);
      if (res.is_saved) {
        success('Job saved to your career bookmarks.');
      } else {
        info('Removed job from saved bookmarks.');
      }
    } catch (err: any) {
      notifyError(err?.message || 'Unable to update bookmark.');
    }
  };

  const handleApplyRedirect = async (job: JobPosting) => {
    try {
      const res = await api.markJobApplied(job.id);
      setAppliedJobIds(res.applied_job_ids || []);
      if (res.job) {
        setJobs((prev) => prev.map((j) => (j.id === res.job.id ? res.job : j)));
      }
      success(`Opening ${job.hiring_company} application portal.`);
    } catch {
      // Still open external link cleanly
    }
    openExternalUrl(job.apply_url);
  };

  const handleTailorResume = (job: JobPosting) => {
    const formattedJd = [
      `Role: ${job.title}`,
      `Company: ${job.hiring_company} (${job.location} · ${job.work_mode})`,
      `Required Skills: ${(job.skills || []).join(', ')}`,
      `Overview: ${job.description}`,
      ...(job.highlights && job.highlights.length > 0
        ? [`Key Expectations:\n- ${job.highlights.join('\n- ')}`]
        : []),
    ].join('\n\n');

    try {
      localStorage.setItem(
        'dlx_prefill_jd',
        JSON.stringify({
          target_role: job.title,
          target_company: job.hiring_company,
          job_description: formattedJd,
        })
      );
    } catch {}

    if (onNavigate) {
      onNavigate('/student/resume');
    } else {
      window.location.href = '/student/resume';
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobForm.title.trim() || !jobForm.hiring_company.trim() || !jobForm.apply_url.trim()) {
      notifyError('Title, company, and https:// apply URL are required.');
      return;
    }
    setIsPosting(true);
    try {
      await api.createJob({
        ...jobForm,
        skills: jobForm.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      await loadJobs();
      setIsPostModalOpen(false);
      setJobForm({
        title: '',
        hiring_company: '',
        track: 'JAVA',
        location: 'Bengaluru / Remote',
        work_mode: 'Hybrid',
        experience: '0–1 Year / Fresher',
        salary_range: '₹8,00,000 – ₹14,00,000 LPA',
        skills: '',
        apply_url: 'https://',
        description: '',
      });
      success('New job opening published to the daily feed.');
    } catch (err: any) {
      notifyError(err?.message || 'Failed to create job posting.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    try {
      await api.deleteJob(jobId);
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      info('Job posting removed.');
    } catch (err: any) {
      notifyError(err?.message || 'Failed to delete job posting.');
    }
  };

  const getTrackBadge = (t: JobTrack) => {
    switch (t) {
      case 'JAVA':
        return { label: 'Java Full Stack', color: 'text-orange-700' };
      case 'PYTHON':
        return { label: 'Python Full Stack', color: 'text-blue-700' };
      case 'FULLSTACK':
        return { label: 'TypeScript Full Stack', color: 'text-indigo-700' };
      case 'HR':
        return { label: 'HR & Talent', color: 'text-emerald-700' };
      case 'DIGITAL_MARKETING':
        return { label: 'Digital Marketing', color: 'text-purple-700' };
      case 'UI_UX':
        return { label: 'UI/UX Design', color: 'text-pink-700' };
      default:
        return { label: t, color: 'text-slate-700' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Header: DeploriX Job Board */}
      <div className="bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden border border-slate-800">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-purple-500/10 to-transparent pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-3xl space-y-2.5">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-purple-300">
              <BadgeCheck className="w-4 h-4 text-purple-400" />
              <span>DeploriX Daily Hiring Network · Updated Daily</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Daily Placement & Job Portal
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Verified daily openings tailored for Java, Python, Full-Stack, HR, Digital Marketing, and UI/UX cohorts — complete with one-click JD-to-Resume tailoring.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-4 text-xs text-slate-300 font-semibold">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>Last Sync: {meta?.last_sync_date || new Date().toISOString().split('T')[0]}</span>
              </span>
              <span className="flex items-center gap-1.5 text-cyan-300">
                <Zap className="w-4 h-4" />
                <span>{meta?.total_new_today ?? jobs.filter((j) => j.is_new_today).length} New Openings Today</span>
              </span>
              <span className="flex items-center gap-1.5 text-purple-300 tabular-nums">
                <Building2 className="w-4 h-4" />
                <span>
                  Your Track: {getTrackBadge(studentTrack).label} ({jobs.filter((j) => j.track === studentTrack).length} Daily Roles)
                </span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDailyRefresh}
              disabled={isSyncing}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold flex items-center gap-2 cursor-pointer transition whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing Feed...' : "Sync Today's Feed"}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsPostModalOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer transition whitespace-nowrap shadow-md"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Post Daily Opening</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Role Tracks Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-white rounded-2xl p-2.5 border border-slate-200 shadow-xs">
        <span className="text-xs font-bold text-slate-500 px-2 uppercase tracking-wider">Tracks:</span>
        {!isAdmin && (
          <button
            onClick={() => setActiveTrackFilter(studentTrack)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTrackFilter === studentTrack
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>My Track ({getTrackBadge(studentTrack).label})</span>
          </button>
        )}

        {(['JAVA', 'PYTHON', 'FULLSTACK', 'HR', 'DIGITAL_MARKETING', 'UI_UX'] as JobTrack[]).map((tr) => (
          <button
            key={tr}
            onClick={() => setActiveTrackFilter(tr)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              activeTrackFilter === tr
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {getTrackBadge(tr).label}
          </button>
        ))}

        <button
          onClick={() => setActiveTrackFilter('ALL')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
            activeTrackFilter === 'ALL'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          All Roles ({jobs.length})
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-100 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search roles, hiring companies (e.g. Razorpay, Postman, CRED), or skills..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 font-medium"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(['ALL', 'Remote', 'Hybrid', 'On-site'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setFilterMode(mode)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer whitespace-nowrap ${
                filterMode === mode
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {mode === 'ALL' ? 'All Modes' : mode}
            </button>
          ))}
        </div>
      </div>

      {/* Main Jobs Layout: Left Cards (5 cols), Right Details (7 cols) */}
      {isLoading ? (
        <LoadingProgressScreen
          title="Syncing Daily Course Job Feed"
          stages={[
            'Matching openings to your enrolled course...',
            'Verifying partner recruiters & JD specs...',
            'Updating daily salaries & work modes...',
            'Finalizing 12+ track-matched roles...',
            '100% loaded',
          ]}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Jobs List (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between px-1 text-xs font-bold text-slate-500 uppercase tracking-wider">
              <span>Verified Openings ({filteredJobs.length})</span>
              <span>{meta?.sync_note ? 'Daily Auto-Sync Active' : 'Live Feed'}</span>
            </div>

            <div className="space-y-3 max-h-[720px] overflow-y-auto pr-1">
              {filteredJobs.length === 0 ? (
                <div className="bg-white rounded-3xl p-8 text-center text-slate-500 border border-slate-100">
                  <Briefcase className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-700">No jobs match your current filters.</p>
                  <p className="text-xs text-slate-400 mt-1">Try resetting search terms or selecting All Roles.</p>
                </div>
              ) : (
                filteredJobs.map((job) => {
                  const isSelected = selectedJob?.id === job.id;
                  const isSaved = savedJobIds.includes(job.id);
                  const isApplied = appliedJobIds.includes(job.id);
                  const trackInfo = getTrackBadge(job.track);

                  return (
                    <div
                      key={job.id}
                      onClick={() => setSelectedJob(job)}
                      className={`bg-white rounded-2xl p-4 border transition-all cursor-pointer relative group ${
                        isSelected
                          ? 'border-purple-600 shadow-md ring-1 ring-purple-600/30'
                          : 'border-slate-200/80 hover:border-purple-300 shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 text-[11px] font-bold">
                          <span className={trackInfo.color}>{trackInfo.label}</span>
                          {job.is_new_today && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="text-emerald-600 font-extrabold">Updated Today</span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleSave(job.id);
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-purple-600 transition cursor-pointer"
                            title={isSaved ? 'Remove Bookmark' : 'Save Job'}
                          >
                            {isSaved ? (
                              <BookmarkCheck className="w-4 h-4 text-purple-600 fill-purple-600" />
                            ) : (
                              <Bookmark className="w-4 h-4" />
                            )}
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteJob(job.id);
                              }}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 transition cursor-pointer"
                              title="Delete Posting"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-purple-600 transition-colors">
                        {job.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-slate-600 font-medium">
                        <span className="text-slate-900 font-bold">{job.hiring_company}</span>
                        <span>·</span>
                        <span className="flex items-center gap-1 text-slate-500">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          {job.location}
                        </span>
                      </div>

                      <div className="mt-2 text-[11px] text-slate-600 font-medium">
                        <span className="font-bold text-emerald-700">{job.salary_range}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span>{job.work_mode}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span>{job.experience}</span>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 font-medium flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {job.posted_time}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleApplyRedirect(job);
                          }}
                          className={`font-bold flex items-center gap-1 transition cursor-pointer ${
                            isApplied ? 'text-emerald-600' : 'text-purple-600 hover:text-purple-700'
                          }`}
                        >
                          <span>{isApplied ? 'Applied ✓' : `Apply at ${job.hiring_company}`}</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Job Details View (7 cols) */}
          {selectedJob && (
            <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 sticky top-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="text-purple-700">{getTrackBadge(selectedJob.track).label}</span>
                    {selectedJob.is_verified_cohort_partner && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="text-emerald-700 flex items-center gap-1">
                          <BadgeCheck className="w-3.5 h-3.5" /> DeploriX Verified Partner
                        </span>
                      </>
                    )}
                    {selectedJob.is_new_today && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="text-indigo-700">Synced {selectedJob.posted_date}</span>
                      </>
                    )}
                  </div>

                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    {selectedJob.title}
                  </h2>

                  <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600 font-medium">
                    <span className="font-bold text-slate-900 text-sm">{selectedJob.hiring_company}</span>
                    <span>·</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" /> {selectedJob.location}
                    </span>
                    <span>·</span>
                    <span className="text-emerald-700 font-bold">{selectedJob.salary_range}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => handleToggleSave(selectedJob.id)}
                    className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition cursor-pointer"
                    title="Bookmark Role"
                  >
                    <Bookmark
                      className={`w-4 h-4 ${
                        savedJobIds.includes(selectedJob.id) ? 'fill-purple-600 text-purple-600' : ''
                      }`}
                    />
                  </button>

                  {user?.role === 'STUDENT' && (
                    <button
                      type="button"
                      onClick={() => handleTailorResume(selectedJob)}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-purple-50 text-purple-700 border border-purple-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Tailor Resume to JD</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleApplyRedirect(selectedJob)}
                    className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {appliedJobIds.includes(selectedJob.id)
                        ? `Applied · Reopen Portal`
                        : `Apply at ${selectedJob.hiring_company}`}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Quick Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Work Mode</div>
                  <div className="text-xs font-extrabold text-slate-800 mt-0.5">{selectedJob.work_mode}</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Experience</div>
                  <div className="text-xs font-extrabold text-slate-800 mt-0.5">{selectedJob.experience}</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Compensation</div>
                  <div className="text-xs font-extrabold text-emerald-600 mt-0.5">{selectedJob.salary_range}</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Cohort Applicants</div>
                  <div className="text-xs font-extrabold text-purple-600 mt-0.5">{selectedJob.applicants_count} Fellows</div>
                </div>
              </div>

              {/* Role Overview */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">About The Opportunity</h3>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  {selectedJob.description}
                </p>
              </div>

              {/* Required Skills */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Core Track Competencies</h3>
                <div className="flex flex-wrap gap-1.5">
                  {(selectedJob.skills || []).map((skill, i) => (
                    <span
                      key={i}
                      className="px-3 py-1 rounded-xl bg-purple-50 text-purple-700 text-xs font-bold border border-purple-100"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Placement Perks */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">DeploriX Placement Advantages</h3>
                <div className="space-y-2">
                  {(selectedJob.highlights || []).map((h, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Employer Link Redirection Notice */}
              <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100 flex items-start gap-3 text-xs text-purple-900 leading-relaxed">
                <Sparkles className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Daily Sync Note:</span> {meta?.sync_note || 'Job board refreshes daily with verified partner and public openings.'} Use &ldquo;Tailor Resume to JD&rdquo; to automatically rearrange your resume before applying.
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ADMIN POST JOB MODAL */}
      <Modal
        isOpen={isPostModalOpen}
        onClose={() => setIsPostModalOpen(false)}
        title="Publish Daily Job Opening"
        subtitle="Add a verified company role directly to the daily-updated placement board."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateJob} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Role Title</label>
              <input
                type="text"
                required
                value={jobForm.title}
                onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                placeholder="e.g. Junior Python Backend Engineer"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Hiring Company</label>
              <input
                type="text"
                required
                value={jobForm.hiring_company}
                onChange={(e) => setJobForm({ ...jobForm, hiring_company: e.target.value })}
                placeholder="e.g. Razorpay / Postman"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Course Track</label>
              <select
                value={jobForm.track}
                onChange={(e) => setJobForm({ ...jobForm, track: e.target.value as JobTrack })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
              >
                <option value="JAVA">Java Full Stack</option>
                <option value="PYTHON">Python Full Stack</option>
                <option value="FULLSTACK">TypeScript Full Stack</option>
                <option value="HR">HR & Talent</option>
                <option value="DIGITAL_MARKETING">Digital Marketing</option>
                <option value="UI_UX">UI/UX Design</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Work Mode</label>
              <select
                value={jobForm.work_mode}
                onChange={(e) => setJobForm({ ...jobForm, work_mode: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
              >
                <option value="Hybrid">Hybrid</option>
                <option value="Remote">Remote</option>
                <option value="On-site">On-site</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Location</label>
              <input
                type="text"
                value={jobForm.location}
                onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Salary Range</label>
              <input
                type="text"
                value={jobForm.salary_range}
                onChange={(e) => setJobForm({ ...jobForm, salary_range: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Official Apply URL (https://)</label>
            <input
              type="url"
              required
              value={jobForm.apply_url}
              onChange={(e) => setJobForm({ ...jobForm, apply_url: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[11px]"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Required Skills (Comma Separated)</label>
            <input
              type="text"
              value={jobForm.skills}
              onChange={(e) => setJobForm({ ...jobForm, skills: e.target.value })}
              placeholder="Python, FastAPI, PostgreSQL, Docker"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Role Description</label>
            <textarea
              rows={3}
              value={jobForm.description}
              onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
              placeholder="Role responsibilities and tech stack expectations..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none resize-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsPostModalOpen(false)}
              className="px-4 py-2 rounded-xl font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPosting}
              className="px-5 py-2 rounded-xl font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer disabled:opacity-60"
            >
              {isPosting ? 'Publishing...' : 'Publish Opening'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default StudentJobBoardPage;
