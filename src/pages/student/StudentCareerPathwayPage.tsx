import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import { fallbackCareerPathway } from '../../data/fallbackData.ts';
import {
  Compass,
  CheckCircle2,
  Circle,
  Briefcase,
  Sparkles,
  Award,
  ChevronRight,
  Building,
  DollarSign,
  Layers,
  ArrowRight,
  Code,
  ShieldCheck,
  Send,
  HelpCircle,
  Check
} from 'lucide-react';

interface StudentCareerPathwayPageProps {
  onNavigate: (path: string) => void;
}

export const StudentCareerPathwayPage: React.FC<StudentCareerPathwayPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [data, setData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSelectingRole, setIsSelectingRole] = useState(false);
  const [counselorFeedback, setCounselorFeedback] = useState<string | null>(null);
  const [isRequestingCounseling, setIsRequestingCounseling] = useState(false);
  const [counselingRequested, setCounselingRequested] = useState(false);

  useEffect(() => {
    fetchCareerPath();
  }, []);

  const fetchCareerPath = async () => {
    setIsLoading(true);
    try {
      const res = await api.getStudentCareerPath().catch(() => null);
      setData(res || fallbackCareerPathway);
    } catch (err) {
      console.error('Failed to load career path, using fallback:', err);
      setData(fallbackCareerPathway);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectRole = async (roleId: string) => {
    setIsSelectingRole(true);
    try {
      await api.selectStudentCareerPath(roleId);
      await fetchCareerPath();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSelectingRole(false);
    }
  };

  const handleToggleMilestone = async (milestoneId: string) => {
    try {
      await api.togglePathwayMilestone(milestoneId);
      await fetchCareerPath();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRequestCounseling = async () => {
    setIsRequestingCounseling(true);
    setCounselorFeedback(null);
    try {
      const targetDate = new Date(Date.now() + 86400000);
      if (targetDate.getDay() === 6) targetDate.setDate(targetDate.getDate() + 2);
      if (targetDate.getDay() === 0) targetDate.setDate(targetDate.getDate() + 1);
      const dateStr = targetDate.toISOString().split('T')[0];

      const res = await api.scheduleMeeting({
        topic: `Career Pathway 1-on-1: ${data?.active_track?.title || 'Role Readiness Guidance'}`,
        date: dateStr,
        time: '16:00',
        duration: '30 mins',
        mode: 'VIDEO_CALL',
        notes: `Requested from Personalized Career Roadmap (Current readiness: ${data?.active_track?.readiness_score ?? 0}%).`,
      });
      setCounselingRequested(true);
      setCounselorFeedback(
        `Session booked with ${res?.mentor_name || 'your assigned mentor'} for ${dateStr} at 4:00 PM.`
      );
    } catch (err: any) {
      setCounselorFeedback(err?.message || 'Unable to book mentor session right now. Please try from Meetings.');
    } finally {
      setIsRequestingCounseling(false);
    }
  };

  if (isLoading || !data) {
    return (
      <LoadingProgressScreen
        title="Generating your personalized career pathway..."
        subtitle="Aligning role tracks, defenses, and placement readiness"
      />
    );
  }

  const { active_track, available_tracks } = data;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header Card */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <Compass className="w-3.5 h-3.5" />
            <span>AI Career Guidance & Role Pathway Engine</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Personalized Engineering Career Roadmap
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Choose your specialized industry role, complete milestone defenses, and track your role-fit readiness score.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col items-start sm:items-end gap-1.5">
            <button
              onClick={handleRequestCounseling}
              disabled={isRequestingCounseling || counselingRequested}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-60"
            >
              {counselingRequested ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Sparkles className="w-3.5 h-3.5 text-purple-600" />}
              <span>
                {isRequestingCounseling
                  ? 'Booking with Mentor...'
                  : counselingRequested
                  ? 'Mentor Session Booked ✓'
                  : 'Book Mentor 1-on-1 Guidance'}
              </span>
            </button>
            {counselorFeedback && (
              <span className="text-[11px] font-semibold text-emerald-700">{counselorFeedback}</span>
            )}
          </div>

          <button
            onClick={() => onNavigate('/student/ai-interview')}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-all flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Briefcase className="w-4 h-4" />
            <span>Practice Role AI Interview</span>
          </button>
        </div>
      </div>

      {/* Role Selection Carousel / Tabs */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-600" />
            <span>Choose Your Target Engineering Role</span>
          </h3>
          <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
            Monitored by Faculty & Super Admin
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {available_tracks.map((track: any) => {
            const isSelected = active_track.role_id === track.role_id;
            return (
              <button
                key={track.role_id}
                onClick={() => handleSelectRole(track.role_id)}
                disabled={isSelectingRole}
                className={`p-4 rounded-2xl text-left border transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'border-purple-600 ring-2 ring-purple-500/20 shadow-md bg-purple-50/40'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                      {track.badge}
                    </span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0" />}
                  </div>
                  <h4 className="text-xs font-black text-slate-900 leading-snug">{track.role_name}</h4>
                  <p className="text-[11px] text-slate-500 line-clamp-2">{track.tagline}</p>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-semibold text-slate-600">
                  <span className="text-emerald-700 font-bold">{track.salary_range.split('–')[0]}</span>
                  <span className="text-purple-600 font-bold">{isSelected ? 'Active Track ✓' : 'Select Track →'}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ACTIVE TRACK DEEP DIVE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Role Details & Counselor Advice (4 Cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Readiness Card */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Role Fit Readiness</span>
              <span className="text-xl font-black text-purple-700 tabular-nums">{active_track.readiness_score}%</span>
            </div>

            <ProgressBar value={active_track.readiness_score} height="h-2.5" color="bg-purple-600" />

            <div className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-1 text-xs">
              <span className="font-extrabold text-purple-950 block">{active_track.role_name}</span>
              <p className="text-[11px] text-purple-800 leading-relaxed">{active_track.description}</p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span className="flex items-center gap-1.5 font-semibold">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-600" /> Target Compensation:
                </span>
                <span className="font-black text-slate-900">{active_track.salary_range}</span>
              </div>

              <div className="space-y-1 pt-2 border-t border-slate-100">
                <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-blue-600" /> Target Hiring Partners:
                </span>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {active_track.target_companies?.map((comp: string, i: number) => (
                    <span key={i} className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-700 text-[10px] font-semibold">
                      {comp}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Core Skills Checklist */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Code className="w-3.5 h-3.5 text-purple-600" />
              <span>Core Toolchain & Invariants</span>
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {active_track.core_skills?.map((sk: string, i: number) => (
                <span key={i} className="px-2.5 py-1 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 text-xs font-semibold">
                  {sk}
                </span>
              ))}
            </div>
          </div>

          {/* AI Career Counselor Advice */}
          <div className="bg-gradient-to-br from-slate-900 to-purple-950 rounded-3xl p-6 text-white space-y-3 shadow-md">
            <div className="flex items-center gap-2 text-purple-300 text-xs font-bold">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span>Academic Counselor Guidance</span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed italic">
              "{active_track.counselor_advice}"
            </p>
            <div className="pt-2 text-[10px] text-purple-300 font-mono">
              Assigned Mentor: {data?.assigned_mentor?.name || 'Assigned Faculty Mentor'} ({data?.assigned_mentor?.title || 'DeploriX Faculty'})
            </div>
          </div>
        </div>

        {/* Right Column: 4-Phase Pathway Milestones (8 Cols) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">4-Phase Pathway Milestones & Defenses</h3>
                <p className="text-xs text-slate-500">
                  Check off acquired competencies and defend capstones to increase your role readiness score.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {active_track.has_leetcode === false && (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                    DSA & Git Exempt · Portfolio Focused
                  </span>
                )}
                <span className="text-xs font-mono font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-lg">
                  {active_track.milestones?.filter((m: any) => m.completed).length} / {active_track.milestones?.length} Done
                </span>
              </div>
            </div>

            {active_track.has_leetcode === false ? (
              <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-emerald-900 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Role-Specific Curriculum:</strong> As requested by organizational policy, this track does not require LeetCode DSAs or GitHub daily streak commits. Your evaluation is 100% based on professional portfolios, case studies, and live strategy presentations.
                </span>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-100 text-purple-900 text-xs flex items-center gap-2">
                <Code className="w-4 h-4 text-purple-600 shrink-0" />
                <span>
                  <strong>Full Stack Engineering Track:</strong> Includes automated GitHub commit tracking, LeetCode algorithmic benchmarks, and cloud architecture defenses.
                </span>
              </div>
            )}

            <div className="space-y-4">
              {active_track.milestones?.map((milestone: any) => (
                <div
                  key={milestone.id}
                  className={`p-5 rounded-2xl border transition-all ${
                    milestone.completed
                      ? 'bg-slate-50/80 border-slate-200/90'
                      : 'bg-white border-purple-200/60 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => handleToggleMilestone(milestone.id)}
                        className="mt-0.5 text-purple-600 hover:text-purple-800 transition-colors cursor-pointer shrink-0"
                        title={milestone.completed ? 'Mark Incomplete' : 'Mark Completed'}
                      >
                        {milestone.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-400 hover:text-purple-600" />
                        )}
                      </button>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-700">
                            PHASE {milestone.phase}
                          </span>
                          <h4 className={`text-xs font-bold ${milestone.completed ? 'text-slate-800 line-through opacity-80' : 'text-slate-900'}`}>
                            {milestone.title}
                          </h4>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{milestone.description}</p>

                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                          <span className="font-semibold text-slate-700">Required Deliverable:</span>
                          <span className="font-mono font-bold text-purple-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {milestone.deliverable}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                        milestone.completed ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {milestone.completed ? 'Defended ✓' : 'In Progress'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
