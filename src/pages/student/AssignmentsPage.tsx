import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { downloadAssignmentBriefPdf } from '../../utils/generateAcademicBriefPdf.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { fallbackAssignments } from '../../data/fallbackData.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  FileCheck2,
  Send,
  AlertCircle,
  Clock,
  Lock,
  Download,
  ListChecks,
} from 'lucide-react';

export const AssignmentsPage: React.FC = () => {
  const { user, roleData } = useAuth();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Assignment submission modal
  const [selectedAsg, setSelectedAsg] = useState<any>(null);
  const [isSubmitModal, setIsSubmitModal] = useState(false);
  const [codeRepoUrl, setCodeRepoUrl] = useState('');
  const [liveDemoUrl, setLiveDemoUrl] = useState('');
  const [notesContent, setNotesContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const asgData = await api.getAssignments().catch(() => []);
      setAssignments(Array.isArray(asgData) && asgData.length > 0 ? asgData : fallbackAssignments);
    } catch (err) {
      console.error('Failed to load assignments, using fallback:', err);
      setAssignments(fallbackAssignments);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    fetchData();
  }, [fetchData]);

  useRealtimeRefresh(fetchData, ['ASSIGNMENT', 'PROJECT']);

  const studentContext = {
    name: user?.name,
    deplorix_id: user?.deplorix_id,
    course_title: roleData?.course_title || 'Engineering Curriculum',
  };

  const handleOpenSubmit = (asg: any) => {
    if (asg.is_unlocked === false) return;
    setSelectedAsg(asg);
    setCodeRepoUrl(asg.submission?.github_url || '');
    setLiveDemoUrl(asg.submission?.live_url || '');
    setNotesContent(asg.submission?.notes || '');
    setError(null);
    setIsSubmitModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeRepoUrl.trim() || !liveDemoUrl.trim()) {
      setError('Both Live Demo URL and Code Repository URL are mandatory to submit.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await api.submitAssignment({
        assignment_id: selectedAsg.id,
        submission_type: 'GITHUB',
        content: `Repo: ${codeRepoUrl.trim()} | Live: ${liveDemoUrl.trim()}`,
        github_url: codeRepoUrl.trim(),
        live_url: liveDemoUrl.trim(),
        notes: notesContent.trim(),
      });
      await fetchData();
      setIsSubmitModal(false);
    } catch (err: any) {
      setError(err.message || 'Submission failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <LoadingProgressScreen
        title="Loading Academic Coursework"
        subtitle="Syncing practical assignments & mentor grades..."
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100">
        <div>
          <p className="text-xs font-bold text-purple-700 mb-1 flex items-center gap-1.5">
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Academic Progression · Downloadable Preparation Briefs</span>
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Practical Assignments
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-xl">
            Review practical tasks, track mentor feedback, and submit your project links.
          </p>
        </div>
      </div>

      {/* Practical Assignments */}
      <div className="grid grid-cols-1 gap-4">
          {assignments.map((asg, idx) => {
            const sub = asg.submission;
            const isUnlocked = asg.is_unlocked !== false;
            const tasks: string[] = asg.tasks || [];

            return (
              <div
                key={asg.id}
                className={`bg-white rounded-3xl p-6 shadow-sm border transition-all ${
                  isUnlocked ? 'border-slate-100 hover:border-purple-200' : 'border-slate-200/80 bg-slate-50/50'
                } space-y-4`}
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-2xl flex items-center justify-center font-bold text-xs tabular-nums ${
                      isUnlocked ? 'bg-purple-50 text-purple-700' : 'bg-slate-200 text-slate-500'
                    }`}>
                      {idx + 1}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{asg.title}</h3>
                        {!isUnlocked && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                            <Lock className="w-3 h-3 text-amber-600" />
                            <span>Locked</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 tabular-nums">
                        <span>Deadline: {asg.deadline}</span>
                        <span aria-hidden="true">·</span>
                        <span>Max Score: {asg.max_score} pts</span>
                      </div>
                    </div>
                  </div>

                  {isUnlocked ? (
                    <StatusBadge status={sub?.status || 'PENDING'} />
                  ) : (
                    <span className="text-[11px] font-bold text-slate-500">
                      Prerequisite Project Required
                    </span>
                  )}
                </div>

                {asg.introduction && (
                  <p className="text-xs text-slate-700 font-medium leading-relaxed">{asg.introduction}</p>
                )}
                <p className="text-xs text-slate-600 leading-relaxed">{asg.description}</p>

                {tasks.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                      <ListChecks className="w-3.5 h-3.5 text-purple-600" />
                      <span>Exact Tasks Included:</span>
                    </span>
                    <ul className="space-y-1 text-xs text-slate-600">
                      {tasks.slice(0, 3).map((t, tIdx) => (
                        <li key={tIdx} className="flex items-start gap-2">
                          <span className="font-mono font-bold text-purple-700 text-[11px] tabular-nums">{tIdx + 1}.</span>
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Prerequisite notice */}
                {!isUnlocked && (
                  <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-900 flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Progression Lock: Complete Prerequisite Project</span>
                      <span className="text-amber-800 text-[11px] mt-0.5 block">
                        {asg.unlock_requirement || `Submit ${asg.prerequisite_project_title || 'prerequisite capstone project'} to unlock submission clearance for this assignment.`}
                      </span>
                    </div>
                  </div>
                )}

                {sub && sub.status === 'REVIEWED' && (
                  <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-800">
                        Graded by {sub.reviewed_by}
                      </span>
                      <span className="font-extrabold text-emerald-700 tabular-nums">
                        Score: {sub.score}/{asg.max_score}
                      </span>
                    </div>
                    <p className="text-slate-700 italic">"{sub.feedback}"</p>
                  </div>
                )}

                {sub && sub.status === 'UNDER_REVIEW' && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>Submitted on {new Date(sub.submitted_at).toLocaleDateString()} · In Mentor Review Queue</span>
                  </div>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => downloadAssignmentBriefPdf(asg, studentContext)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200/80 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Assignment Brief PDF</span>
                  </button>

                  {isUnlocked ? (
                    <button
                      onClick={() => handleOpenSubmit(asg)}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors flex items-center gap-2 shadow-xs cursor-pointer whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{sub ? 'Update Submission' : 'Submit Assignment'}</span>
                    </button>
                  ) : (
                    <button
                      disabled
                      className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-400 bg-slate-100 cursor-not-allowed flex items-center gap-2 whitespace-nowrap"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Locked (Complete Project First)</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
      </div>

      {/* Assignment Submit Modal */}
      {selectedAsg && (
        <Modal
          isOpen={isSubmitModal}
          onClose={() => setIsSubmitModal(false)}
          title={`Submit: ${selectedAsg.title}`}
          subtitle="Provide your repository or solution link."
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center justify-between">
                <span>Code Repository URL (GitHub)</span>
                <span className="text-[10px] text-purple-700 font-bold uppercase">Mandatory</span>
              </label>
              <input
                type="url"
                value={codeRepoUrl}
                onChange={(e) => setCodeRepoUrl(e.target.value)}
                required
                placeholder="https://github.com/username/repository"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center justify-between">
                <span>Live Demo Deployment URL</span>
                <span className="text-[10px] text-purple-700 font-bold uppercase">Mandatory</span>
              </label>
              <input
                type="url"
                value={liveDemoUrl}
                onChange={(e) => setLiveDemoUrl(e.target.value)}
                required
                placeholder="https://demo.deplorix.app or https://vercel.app/..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Engineering Notes / Architectural Highlights (Optional)
              </label>
              <textarea
                value={notesContent}
                onChange={(e) => setNotesContent(e.target.value)}
                rows={2}
                placeholder="Key patterns implemented, test coverage details..."
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsSubmitModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl"
              >
                {isSubmitting ? 'Submitting...' : 'Confirm Submit'}
              </button>
            </div>
          </form>
        </Modal>
      )}

    </div>
  );
};

