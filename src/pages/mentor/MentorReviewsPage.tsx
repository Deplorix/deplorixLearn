import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { StudentLifecycleModal } from '../../components/StudentLifecycleModal.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  FileCheck2,
  Award,
  Github,
  Globe,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  User,
  FileText,
  ExternalLink,
  Sparkles,
  Eye,
  Linkedin,
  Code,
  CheckCheck,
} from 'lucide-react';

export const MentorReviewsPage: React.FC = () => {
  const [projectSubs, setProjectSubs] = useState<any[]>([]);
  const [assignmentSubs, setAssignmentSubs] = useState<any[]>([]);
  const [leetcodeReviews, setLeetcodeReviews] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'projects' | 'assignments' | 'leetcode'>('projects');
  const [isLoading, setIsLoading] = useState(true);

  // Review Modal state
  const [selectedSub, setSelectedSub] = useState<any>(null);
  const [reviewType, setReviewType] = useState<'project' | 'assignment' | 'leetcode'>('project');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [score, setScore] = useState<number>(90);
  const [feedback, setFeedback] = useState('');
  const [status, setStatus] = useState<'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED' | 'REVIEWED' | 'FEEDBACK_PROVIDED'>('APPROVED');
  const [isSaving, setIsSaving] = useState(false);

  // Student Complete Lifecycle / Portfolio Dossier modal
  const [dossierStudentId, setDossierStudentId] = useState<string | null>(null);
  const [isDossierOpen, setIsDossierOpen] = useState(false);

  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    setIsLoading(true);
    try {
      const [projData, asgData, lcData] = await Promise.all([
        api.getProjects(),
        api.getAssignments(),
        api.getLeetCodeReviews(),
      ]);
      setProjectSubs(projData.submissions || []);
      // flatten assignment submissions
      const allAsgSubs: any[] = [];
      (asgData || []).forEach((a: any) => {
        (a.submissions || []).forEach((s: any) => {
          allAsgSubs.push({ ...s, assignment_title: a.title, max_score: a.max_score });
        });
      });
      setAssignmentSubs(allAsgSubs);
      setLeetcodeReviews(lcData || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenReview = (sub: any, type: 'project' | 'assignment' | 'leetcode') => {
    setSelectedSub(sub);
    setReviewType(type);
    setScore(sub.score || 95);
    setFeedback(sub.feedback || '');
    if (type === 'project') {
      setStatus(sub.status === 'UNDER_REVIEW' ? 'APPROVED' : sub.status || 'APPROVED');
    } else if (type === 'assignment') {
      setStatus('REVIEWED');
    } else {
      setStatus(sub.status === 'PENDING' ? 'APPROVED' : sub.status || 'APPROVED');
    }
    setIsModalOpen(true);
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSub) return;

    setIsSaving(true);
    try {
      if (reviewType === 'project') {
        await api.reviewProject(selectedSub.id, {
          score,
          feedback,
          status,
        });
      } else if (reviewType === 'assignment') {
        await api.reviewAssignment(selectedSub.id, {
          score,
          feedback,
          status: 'REVIEWED',
        });
      } else if (reviewType === 'leetcode') {
        await api.evaluateLeetCodeReview(selectedSub.id, {
          score,
          feedback,
          status,
        });
      }
      await fetchReviews();
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <LoadingProgressScreen
        title="Loading Faculty Review Queue"
        subtitle="Gathering pending capstones, assignments & DSA evaluations..."
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-xs font-bold mb-2">
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Faculty Evaluations</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Academic Submissions & LeetCode Review Queue
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Grade projects and assignments, inspect flagged LeetCode DSA code solutions, and provide constructive feedback.
          </p>
        </div>

        {/* Tab switchers */}
        <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200/50 dark:border-slate-700">
          <button
            onClick={() => setActiveTab('projects')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'projects' ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Projects ({projectSubs.length})
          </button>
          <button
            onClick={() => setActiveTab('assignments')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'assignments' ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Assignments ({assignmentSubs.length})
          </button>
          <button
            onClick={() => setActiveTab('leetcode')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'leetcode' ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Code className="w-3.5 h-3.5 text-amber-500" />
            <span>LeetCode Queue ({leetcodeReviews.length})</span>
          </button>
        </div>
      </div>

      {/* 1. Projects Tab */}
      {activeTab === 'projects' && (
        <div className="grid grid-cols-1 gap-4">
          {projectSubs.map((sub) => (
            <div
              key={sub.id}
              className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-purple-200 transition-all"
            >
              <div className="space-y-1.5 max-w-xl">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setDossierStudentId(sub.student_id || 'usr_stu_01');
                      setIsDossierOpen(true);
                    }}
                    className="font-bold text-slate-900 dark:text-white hover:text-purple-700 hover:underline flex items-center gap-1.5 cursor-pointer text-left"
                    title="Click to view student full portfolio, resume, GitHub, and LinkedIn"
                  >
                    <User className="w-3.5 h-3.5 text-purple-600" />
                    <span>{sub.student_name}</span>
                    <span className="text-[10px] bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 px-1.5 py-0.5 rounded-md font-semibold">
                      Inspect Dossier ↗
                    </span>
                  </button>
                  <span className="text-slate-400">·</span>
                  <span className="text-xs text-slate-500">{new Date(sub.submitted_at).toLocaleDateString()}</span>
                  <StatusBadge status={sub.status} />
                </div>
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">{sub.project_title}</h4>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 pt-1">
                  {sub.github_url && (
                    <a
                      href={sub.github_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-slate-700 dark:text-slate-300 hover:text-purple-600 underline font-mono"
                    >
                      <Github className="w-3.5 h-3.5" />
                      <span>Code Repository</span>
                    </a>
                  )}
                  {sub.live_url && (
                    <a
                      href={sub.live_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-slate-700 dark:text-slate-300 hover:text-purple-600 underline"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Live Deployment</span>
                    </a>
                  )}
                  {sub.score && (
                    <span className="font-bold text-emerald-600">Score: {sub.score}/100</span>
                  )}
                </div>

                {sub.feedback && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl border border-slate-100 dark:border-slate-700 mt-2">
                    <strong>Feedback:</strong> {sub.feedback}
                  </p>
                )}
              </div>

              <button
                onClick={() => handleOpenReview(sub, 'project')}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors shadow-xs cursor-pointer shrink-0"
              >
                {sub.status === 'UNDER_REVIEW' ? 'Review & Grade' : 'Edit Evaluation'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 2. Assignments Tab */}
      {activeTab === 'assignments' && (
        <div className="grid grid-cols-1 gap-4">
          {assignmentSubs.map((sub) => (
            <div
              key={sub.id}
              className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-purple-200 transition-all"
            >
              <div className="space-y-1.5 max-w-xl">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{sub.student_name}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-xs text-slate-500">{new Date(sub.submitted_at).toLocaleDateString()}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sub.status === 'REVIEWED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                    {sub.status}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">{sub.assignment_title}</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{sub.notes || 'Student lab submission.'}</p>

                {sub.score && (
                  <span className="font-bold text-emerald-600 text-xs">Score: {sub.score} / {sub.max_score || 100}</span>
                )}
              </div>

              <button
                onClick={() => handleOpenReview(sub, 'assignment')}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors shadow-xs cursor-pointer shrink-0"
              >
                Evaluate Lab
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 3. LeetCode Solutions Tab (NEW!) */}
      {activeTab === 'leetcode' && (
        <div className="space-y-4">
          {leetcodeReviews.length === 0 ? (
            <div className="py-16 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 p-8 space-y-2">
              <Code className="w-10 h-10 text-amber-500 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">No Flagged LeetCode Reviews</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                When students flag their 90-day DSA solutions for faculty review, they will appear in this dedicated queue.
              </p>
            </div>
          ) : (
            leetcodeReviews.map((review) => {
              const isPending = review.status === 'PENDING';
              return (
                <div
                  key={review.id}
                  className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700 transition-all space-y-4"
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-xs font-bold bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 px-2.5 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                          Day {review.problem_day} · LeetCode #{review.problem_number}
                        </span>
                        <span className="font-mono text-[11px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded">
                          {review.language}
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                            isPending
                              ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200'
                              : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200'
                          }`}
                        >
                          {review.status.replace('_', ' ')}
                        </span>
                      </div>

                      <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <span>{review.problem_title}</span>
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Flagged by <strong>{review.student_name}</strong> ({review.student_deplorix_id}) · Requested {new Date(review.requested_at).toLocaleString()}
                      </p>
                    </div>

                    <button
                      onClick={() => handleOpenReview(review, 'leetcode')}
                      className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer shrink-0 ${
                        isPending
                          ? 'bg-amber-600 hover:bg-amber-700 text-white'
                          : 'bg-purple-600 hover:bg-purple-700 text-white'
                      }`}
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>{isPending ? 'Review Solution' : 'Update Feedback'}</span>
                    </button>
                  </div>

                  {/* Student Question / Notes */}
                  {review.student_notes && (
                    <div className="p-3 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 text-xs">
                      <span className="font-bold text-amber-900 dark:text-amber-200 block mb-0.5">
                        Student Inquiry / Focus Area:
                      </span>
                      <p className="text-amber-800 dark:text-amber-300">{review.student_notes}</p>
                    </div>
                  )}

                  {/* Code Box */}
                  <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 font-mono text-xs text-emerald-400 shadow-xs">
                    <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                      <span>StudentSubmitted.{review.language === 'java' ? 'java' : review.language === 'python' ? 'py' : review.language === 'cpp' ? 'cpp' : 'ts'}</span>
                      <span className="text-slate-500 font-sans">Read-Only Code Snapshot</span>
                    </div>
                    <pre className="p-4 text-emerald-300 text-xs leading-relaxed max-h-48 overflow-y-auto overflow-x-auto scrollbar-thin">
                      {review.code}
                    </pre>
                  </div>

                  {/* Existing Review Feedback (if reviewed) */}
                  {review.feedback && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-emerald-800 dark:text-emerald-300">
                          Mentor Evaluation Score: {review.score}/100
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Reviewed: {new Date(review.reviewed_at || Date.now()).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300">
                        {review.feedback}
                      </p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Review Evaluation Modal */}
      {isModalOpen && selectedSub && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={
            reviewType === 'leetcode'
              ? `Evaluate LeetCode Day ${selectedSub.problem_day}: ${selectedSub.problem_title}`
              : reviewType === 'project'
              ? `Evaluate Project: ${selectedSub.project_title}`
              : `Grade Assignment: ${selectedSub.assignment_title}`
          }
        >
          <form onSubmit={handleSaveEvaluation} className="space-y-4 text-xs">
            {/* Student metadata */}
            <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-800 flex items-center justify-between">
              <div>
                <span className="text-slate-500 block text-[10px]">Student Candidate</span>
                <strong className="text-purple-900 dark:text-purple-200 text-xs font-bold">
                  {selectedSub.student_name}
                </strong>
              </div>
              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                {selectedSub.student_deplorix_id || 'DLX-FELLOW'}
              </span>
            </div>

            {/* If LeetCode, show student notes and snippet */}
            {reviewType === 'leetcode' && (
              <div className="space-y-2">
                {selectedSub.student_notes && (
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-[11px] text-amber-900 dark:text-amber-200">
                    <strong>Student Note:</strong> {selectedSub.student_notes}
                  </div>
                )}
                <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 font-mono text-[11px] text-emerald-400 max-h-36 overflow-y-auto p-3">
                  <pre>{selectedSub.code}</pre>
                </div>
              </div>
            )}

            {/* Status Selection */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Evaluation Decision
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'APPROVED', label: 'Approved ✓' },
                  { id: 'FEEDBACK_PROVIDED', label: 'Feedback Provided' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatus(opt.id as any)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      status === opt.id ? 'bg-purple-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Score */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Score (out of 100)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={score}
                onChange={(e) => setScore(Number(e.target.value))}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 font-bold"
              />
            </div>

            {/* Feedback */}
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Faculty Feedback & Architectural Guidance
              </label>
              <textarea
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                rows={4}
                required
                placeholder="Highlight algorithmic correctness, time/space optimality, edge cases..."
                className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 leading-relaxed"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs cursor-pointer"
              >
                {isSaving ? 'Saving...' : 'Submit Evaluation & Notify'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Complete Student Lifecycle Dossier */}
      {dossierStudentId && (
        <StudentLifecycleModal
          isOpen={isDossierOpen}
          onClose={() => {
            setIsDossierOpen(false);
            setDossierStudentId(null);
          }}
          studentId={dossierStudentId}
        />
      )}
    </div>
  );
};
