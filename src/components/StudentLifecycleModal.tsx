import React, { useState, useEffect } from 'react';
import { api } from '../services/api.ts';
import { buildPublicPortfolioUrl, formatPublicPortfolioLabel } from '../utils/publicPortfolioUrl.ts';
import { Modal } from './common/Modal.tsx';
import { StatusBadge } from './common/StatusBadge.tsx';
import { ProgressBar } from './common/ProgressBar.tsx';
import {
  User,
  GraduationCap,
  Layers,
  FileCheck2,
  HelpCircle,
  Github,
  Linkedin,
  FileText,
  CalendarCheck,
  Video,
  Clock,
  ExternalLink,
  Award,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Briefcase,
  Lock
} from 'lucide-react';

interface StudentLifecycleModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
  onScheduleMeeting?: (student: any) => void;
}

export const StudentLifecycleModal: React.FC<StudentLifecycleModalProps> = ({
  isOpen,
  onClose,
  studentId,
  onScheduleMeeting,
}) => {
  const [data, setData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'PROJECTS' | 'ASSIGNMENTS' | 'ASSESSMENTS' | 'SOCIAL' | 'CAREER' | 'ATTENDANCE'>('PROJECTS');
  const [reviewingReqId, setReviewingReqId] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && studentId) {
      fetchLifecycle();
    }
  }, [isOpen, studentId]);

  const fetchLifecycle = async () => {
    setIsLoading(true);
    try {
      const res = await api.getStudentLifecycle(studentId);
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReviewAttendance = async (requestId: string, status: 'APPROVED' | 'REJECTED') => {
    setReviewingReqId(requestId);
    try {
      await api.reviewAttendanceRequest(requestId, {
        status,
        reviewer_remark: status === 'APPROVED' ? 'Approved upon faculty review.' : 'Insufficient justification provided.',
      });
      setActionSuccess(`Attendance request ${status.toLowerCase()} successfully.`);
      setTimeout(() => setActionSuccess(null), 3000);
      await fetchLifecycle();
    } catch (err) {
      console.error(err);
    } finally {
      setReviewingReqId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={data ? `Student Fellow Dossier: ${data.user.name}` : 'Student Dossier'}
      subtitle={data ? `${data.student.deplorix_id} · ${data.course?.title || 'Engineering Cohort'}` : 'Loading...'}
      maxWidth="max-w-4xl"
    >
      {isLoading || !data ? (
        <div className="py-20 text-center">
          <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs text-slate-500 font-medium">Aggregating complete student lifecycle history...</p>
        </div>
      ) : (
        <div className="space-y-6 text-xs animate-in fade-in">
          {actionSuccess && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{actionSuccess}</span>
            </div>
          )}

          {/* Student Dossier Header Card */}
          <div className="p-5 rounded-3xl bg-slate-50 border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <img
                src={data.user.avatar || '/assets/images/avatar_student_lead_1790700069051.jpg'}
                alt={data.user.name}
                className="w-14 h-14 rounded-2xl object-cover border-2 border-white shadow-sm"
              />
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold text-slate-900">{data.user.name}</h3>
                  <span className="font-mono text-[10px] text-purple-700 bg-purple-100 font-bold px-2 py-0.5 rounded-md">
                    {data.student.deplorix_id}
                  </span>
                  <StatusBadge status={data.student.status} />
                </div>
                <p className="text-slate-500 text-[11px]">
                  {data.student.college} · {data.student.degree} ({data.student.year})
                </p>
                <p className="text-purple-700 font-medium text-[11px]">
                  Career Target: <span className="font-bold">{data.student.career_goal || 'Tier-1 Cloud Engineer'}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto justify-end">
              <button
                onClick={() => {
                  onClose();
                  if (onScheduleMeeting) onScheduleMeeting(data.user);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors shadow-xs flex items-center gap-1.5"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Schedule 1-on-1 Meeting</span>
              </button>
            </div>
          </div>

          {/* Key Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-100">
              <span className="text-[10px] text-slate-500 uppercase font-semibold block">Course Progress</span>
              <span className="text-lg font-black text-purple-700 tabular-nums">{data.student.course_progress}%</span>
              <ProgressBar value={data.student.course_progress} height="h-1" color="bg-purple-600" />
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100">
              <span className="text-[10px] text-slate-500 uppercase font-semibold block">Attendance Health</span>
              <span className="text-lg font-black text-emerald-700 tabular-nums">{data.student.attendance_percentage}%</span>
              <ProgressBar value={data.student.attendance_percentage} height="h-1" color={data.student.attendance_percentage < 75 ? 'bg-rose-500' : 'bg-emerald-600'} />
            </div>

            <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-100">
              <span className="text-[10px] text-slate-500 uppercase font-semibold block">Career Readiness</span>
              <span className="text-lg font-black text-blue-700 tabular-nums">{data.student.career_readiness_score}/100</span>
              <ProgressBar value={data.student.career_readiness_score} height="h-1" color="bg-blue-600" />
            </div>

            <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100">
              <span className="text-[10px] text-slate-500 uppercase font-semibold block">Streak & Activity</span>
              <span className="text-lg font-black text-amber-600 tabular-nums">{data.student.streak} Days 🔥</span>
              <span className="text-[10px] text-slate-400 font-semibold">{data.student.xp} Total XP</span>
            </div>
          </div>

          {/* Lifecycle Milestones Visual Bar */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
            <span className="font-bold text-[11px] text-slate-700 uppercase tracking-wider block">
              Curriculum & Placement Lifecycle Journey
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-1.5 text-center text-[10px]">
              <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold">1. Enrolled</div>
              <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold">2. Module 01</div>
              <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold">3. Project 01</div>
              <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold">4. Mid-Term</div>
              <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold">5. Project 02</div>
              <div className="p-1.5 rounded-lg bg-purple-100 text-purple-800 font-bold">6. Project 03 (Current)</div>
              <div className="p-1.5 rounded-lg bg-blue-100 text-blue-800 font-bold">7. Portfolio</div>
              <div className="p-1.5 rounded-lg bg-slate-200 text-slate-600 font-bold">8. Placed</div>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-2">
            <button
              onClick={() => setActiveTab('PROJECTS')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 ${
                activeTab === 'PROJECTS' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Projects ({data.projects?.length || 0})</span>
            </button>

            <button
              onClick={() => setActiveTab('ASSIGNMENTS')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 ${
                activeTab === 'ASSIGNMENTS' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Assignments ({data.assignments?.length || 0})</span>
            </button>

            <button
              onClick={() => setActiveTab('ASSESSMENTS')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 ${
                activeTab === 'ASSESSMENTS' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Assessments ({data.assessments?.length || 0})</span>
            </button>

            <button
              onClick={() => setActiveTab('SOCIAL')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 ${
                activeTab === 'SOCIAL' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Github className="w-3.5 h-3.5" />
              <span>GitHub & LinkedIn</span>
            </button>

            <button
              onClick={() => setActiveTab('CAREER')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 ${
                activeTab === 'CAREER' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Resume & Portfolio</span>
            </button>

            <button
              onClick={() => setActiveTab('ATTENDANCE')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 ${
                activeTab === 'ATTENDANCE' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Attendance & Leave Requests</span>
            </button>
          </div>

          {/* Tab 1: Projects */}
          {activeTab === 'PROJECTS' && (
            <div className="space-y-3">
              {data.projects?.map((proj: any) => {
                const sub = proj.submission;
                return (
                  <div key={proj.id} className="p-4 rounded-2xl bg-white border border-slate-100 space-y-3 hover:border-purple-200 transition-all">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div>
                        <span className="font-extrabold text-slate-900 block text-sm">{proj.title}</span>
                        <p className="text-slate-500 text-[11px] mt-0.5">{proj.description}</p>
                      </div>
                      <div>
                        {sub ? <StatusBadge status={sub.status} /> : <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 font-bold text-[10px]">NOT SUBMITTED</span>}
                      </div>
                    </div>

                    {sub ? (
                      <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-100 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-3">
                            <a
                              href={sub.github_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold text-purple-700 hover:underline flex items-center gap-1"
                            >
                              <Github className="w-3.5 h-3.5" />
                              <span>Code Repo</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            {sub.live_url && (
                              <a
                                href={sub.live_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-bold text-emerald-700 hover:underline flex items-center gap-1"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Live Demo</span>
                              </a>
                            )}
                          </div>
                          <span className="font-bold text-slate-700">
                            Score: <span className="text-purple-700 font-black">{sub.score || 'Pending'}/100</span>
                          </span>
                        </div>
                        {sub.feedback && (
                          <p className="text-[11px] text-slate-600 italic bg-white p-2 rounded-lg border border-purple-100">
                            " {sub.feedback} "
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">No deliverable submitted by student yet.</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 2: Assignments */}
          {activeTab === 'ASSIGNMENTS' && (
            <div className="space-y-3">
              {data.assignments?.map((asg: any) => {
                const sub = asg.submission;
                return (
                  <div key={asg.id} className="p-3.5 rounded-2xl bg-white border border-slate-100 flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <span className="font-bold text-slate-900 block">{asg.title}</span>
                      <span className="text-slate-400 text-[11px]">{asg.description}</span>
                      {sub?.content && (
                        <a
                          href={sub.content}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-purple-600 font-semibold block text-[11px] hover:underline"
                        >
                          Submission Link: {sub.content}
                        </a>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      {sub ? <StatusBadge status={sub.status} /> : <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 font-bold text-[10px]">PENDING</span>}
                      {sub?.score !== undefined && (
                        <span className="block text-[11px] font-bold text-purple-700 mt-1">{sub.score}/100 pts</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 3: Assessments */}
          {activeTab === 'ASSESSMENTS' && (
            <div className="space-y-3">
              {data.assessments?.map((asm: any) => {
                const att = asm.attempt;
                return (
                  <div key={asm.id} className="p-4 rounded-2xl bg-white border border-slate-100 flex items-center justify-between gap-3">
                    <div className="space-y-1">
                      <span className="font-bold text-slate-900 block text-sm">{asm.title}</span>
                      <p className="text-slate-500 text-[11px]">{asm.description}</p>
                      {att && (
                        <p className="text-emerald-700 font-medium text-[11px]">
                          Evaluation Remarks: {att.feedback || 'Passing standard verified.'}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      {att ? (
                        <div>
                          <span className="text-base font-black text-purple-700 block">{att.score}/100</span>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                            EVALUATED
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                          UPCOMING
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 4: GitHub & LinkedIn Daily Monitor */}
          {activeTab === 'SOCIAL' && data.social && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Github className="w-5 h-5 text-slate-900" />
                      <span className="font-bold text-xs text-slate-900">GitHub Monitoring</span>
                    </div>
                    <span className="font-mono text-[10px] text-purple-700 font-bold">
                      @{data.social.github.username}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-white border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-semibold">Commits Today</span>
                      <span className="text-sm font-black text-slate-900">{data.social.github.commits_today}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-white border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-semibold">7-Day Pushes</span>
                      <span className="text-sm font-black text-purple-700">{data.social.github.commits_this_week}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-white border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-semibold">Repo Audit</span>
                      <span className="text-sm font-black text-emerald-700">{data.social.github.audit_score}%</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Linkedin className="w-5 h-5 text-blue-600" />
                      <span className="font-bold text-xs text-slate-900">LinkedIn Optimization</span>
                    </div>
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md">
                      Profile Health {data.social.linkedin.profile_score}%
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-white border border-blue-100">
                      <span className="text-[10px] text-slate-400 block font-semibold">Network</span>
                      <span className="text-sm font-black text-slate-900">{data.social.linkedin.connections_count}+</span>
                    </div>
                    <div className="p-2 rounded-xl bg-white border border-blue-100">
                      <span className="text-[10px] text-slate-400 block font-semibold">Weekly Posts</span>
                      <span className="text-sm font-black text-blue-700">{data.social.linkedin.weekly_posts_count}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-white border border-blue-100">
                      <span className="text-[10px] text-slate-400 block font-semibold">Reach Index</span>
                      <span className="text-sm font-black text-emerald-700">{data.social.linkedin.recruiter_reach_index}/100</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Consistency heatmap */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                <span className="font-bold text-slate-700 block">Recent Activity Log (Last 7 Days)</span>
                <div className="flex items-center justify-between gap-2">
                  {data.social.daily_consistency?.map((d: any, idx: number) => (
                    <div key={idx} className="flex-1 text-center p-2 rounded-xl bg-white border border-slate-100 space-y-1">
                      <span className="text-[10px] text-slate-400 block">{d.date.split('-').slice(1).join('/')}</span>
                      <span className="font-black text-xs text-slate-900 block">{d.github_commits}c</span>
                      <span className={`text-[9px] font-bold px-1 rounded block ${d.linkedin_active ? 'bg-blue-100 text-blue-700' : 'text-slate-400'}`}>
                        {d.linkedin_active ? 'Active' : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 5: Resume & Portfolio */}
          {activeTab === 'CAREER' && (
            <div className="space-y-4">
              {/* EESP Performance Matrix for Faculty Review */}
              <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-purple-700" />
                    <span className="font-bold text-slate-900 text-xs">
                      Faculty EESP Matrix & Employability Calibration
                    </span>
                  </div>
                  <span className="font-mono text-xs font-black text-purple-900 bg-white px-2.5 py-0.5 rounded-lg border border-purple-200">
                    EESP: 88/100 (Tier-1 Ready)
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-[10px]">
                  <div className="p-2 rounded-xl bg-white border border-purple-100">
                    <span className="text-slate-400 block font-semibold">Technical</span>
                    <span className="font-black text-purple-900 text-xs">92%</span>
                  </div>
                  <div className="p-2 rounded-xl bg-white border border-purple-100">
                    <span className="text-slate-400 block font-semibold">Attendance</span>
                    <span className="font-black text-emerald-700 text-xs">95%</span>
                  </div>
                  <div className="p-2 rounded-xl bg-white border border-purple-100">
                    <span className="text-slate-400 block font-semibold">Git Streak</span>
                    <span className="font-black text-amber-600 text-xs">86%</span>
                  </div>
                  <div className="p-2 rounded-xl bg-white border border-purple-100">
                    <span className="text-slate-400 block font-semibold">Defenses</span>
                    <span className="font-black text-blue-700 text-xs">84%</span>
                  </div>
                  <div className="p-2 rounded-xl bg-white border border-purple-100 col-span-2 sm:col-span-1">
                    <span className="text-slate-400 block font-semibold">Soft Skills</span>
                    <span className="font-black text-pink-700 text-xs">83%</span>
                  </div>
                </div>
              </div>

              {/* 90-Day Academic Certificate Status */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">90-Day Certificate Tenure Tracker</h4>
                    <p className="text-[11px] text-slate-500">Day 48 of 90 Days Completed · Locked & blurred until Day 90 graduation</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                  42 Days Remaining
                </span>
              </div>

              {/* 3-Day Consistency Broadcast Status */}
              <div className="p-4 rounded-2xl bg-blue-50/40 border border-blue-100 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                    <Linkedin className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">3-Day Public LinkedIn Consistency</h4>
                    <p className="text-[11px] text-slate-500">Sprint Cycle #16 active · Regular public engineering broadcasts enabled</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-blue-700 bg-white border border-blue-200 px-2 py-0.5 rounded-md">
                  Active Sharer ✓
                </span>
              </div>

              {/* Resume */}
              <div className="p-4 rounded-2xl bg-white border border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-purple-600" />
                    <span className="font-bold text-slate-900 text-sm">Student 5-Template Resume Profile</span>
                  </div>
                  {data.resume && (
                    <span className="text-[10px] text-slate-400">Updated {new Date(data.resume.updated_at).toLocaleDateString()}</span>
                  )}
                </div>

                {data.resume ? (
                  <div className="space-y-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div>
                      <span className="font-bold text-slate-900 block">{data.resume.personal?.name || data.user.name}</span>
                      <span className="text-slate-500 text-[11px]">{data.resume.personal?.title || 'Full-Stack Developer'}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed italic">{data.resume.personal?.summary}</p>
                    <div className="flex flex-wrap gap-1">
                      {data.resume.skills?.map((sk: string, idx: number) => (
                        <span key={idx} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[10px]">
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-400 italic">Student has not compiled their resume yet.</p>
                )}
              </div>

              {/* Portfolio */}
              <div className="p-4 rounded-2xl bg-white border border-slate-100 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 text-sm">Verified Bio &amp; Portfolio Link</span>
                  {data.portfolio?.public_slug && (
                    <div className="flex items-center gap-2">
                      <a
                        href={`/p/${data.portfolio.public_slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1 rounded-xl text-purple-700 bg-purple-50 font-bold hover:bg-purple-100 transition-colors flex items-center gap-1"
                      >
                        <span>Preview Portfolio</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={buildPublicPortfolioUrl(data.portfolio.public_slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1 rounded-xl text-blue-700 bg-blue-50 font-bold hover:bg-blue-100 transition-colors flex items-center gap-1 font-mono text-[11px]"
                      >
                        <span>{formatPublicPortfolioLabel(data.portfolio.public_slug)}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
                {data.portfolio ? (
                  <p className="text-slate-600 text-[11px]">Headline: &ldquo;{data.portfolio.headline}&rdquo;</p>
                ) : (
                  <p className="text-slate-400 italic">Portfolio unpublished.</p>
                )}
              </div>
            </div>
          )}

          {/* Tab 6: Attendance & Leave Applications */}
          {activeTab === 'ATTENDANCE' && (
            <div className="space-y-4">
              <div>
                <span className="font-bold text-slate-900 text-sm block mb-2">
                  Student Leave & Attendance Regularization Requests
                </span>
                {data.attendanceRequests?.length === 0 ? (
                  <p className="text-slate-400 italic p-4 rounded-2xl bg-slate-50 text-center">
                    No pending or past leave requests submitted by this student.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {data.attendanceRequests?.map((req: any) => (
                      <div key={req.id} className="p-4 rounded-2xl bg-white border border-slate-100 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-bold text-slate-900 text-xs">{req.date} · {req.session_type}</span>
                            <span className="text-[10px] text-purple-700 font-semibold block">Requested: {req.requested_status}</span>
                          </div>
                          <StatusBadge status={req.status} />
                        </div>

                        <p className="text-slate-600 text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                          <span className="font-semibold text-slate-800">Student Reason:</span> {req.reason}
                        </p>

                        {req.status === 'PENDING' && (
                          <div className="flex justify-end gap-2 pt-1 border-t border-slate-100">
                            <button
                              onClick={() => handleReviewAttendance(req.id, 'REJECTED')}
                              disabled={reviewingReqId === req.id}
                              className="px-3 py-1 rounded-xl text-rose-700 bg-rose-50 hover:bg-rose-100 font-bold transition-colors"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => handleReviewAttendance(req.id, 'APPROVED')}
                              disabled={reviewingReqId === req.id}
                              className="px-3 py-1 rounded-xl text-emerald-700 bg-emerald-50 hover:bg-emerald-100 font-bold transition-colors"
                            >
                              Approve Attendance Regularization
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Footer Close */}
          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              Close Dossier
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};
