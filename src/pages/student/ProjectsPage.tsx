import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { downloadProjectBriefPdf } from '../../utils/generateAcademicBriefPdf.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { fallbackProjects } from '../../data/fallbackData.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  FolderGit2,
  Github,
  Globe,
  FileText,
  CheckCircle2,
  Clock,
  Send,
  AlertCircle,
  Award,
  Lock,
  Download,
  ListChecks,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export const ProjectsPage: React.FC = () => {
  const { user, roleData } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedBriefIds, setExpandedBriefIds] = useState<Record<string, boolean>>({});

  // Submission modal state
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [githubUrl, setGithubUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [documentation, setDocumentation] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    try {
      const data = await api.getProjects().catch(() => []);
      setProjects(Array.isArray(data) && data.length > 0 ? data : fallbackProjects);
    } catch (err) {
      console.error('Failed to load projects, using fallback:', err);
      setProjects(fallbackProjects);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    fetchProjects();
  }, [fetchProjects]);

  useRealtimeRefresh(fetchProjects, ['PROJECT', 'ASSESSMENT']);

  const handleOpenSubmit = (project: any) => {
    setSelectedProject(project);
    setGithubUrl(project.submission?.github_url || '');
    setLiveUrl(project.submission?.live_url || '');
    setDocumentation(project.submission?.documentation || '');
    setError(null);
    setSubmitSuccess(false);
    setIsSubmitModalOpen(true);
  };

  const handleDownloadBrief = (proj: any) => {
    downloadProjectBriefPdf(proj, {
      name: user?.name,
      deplorix_id: user?.deplorix_id,
      course_title: roleData?.course_title || 'Engineering Curriculum',
    });
  };

  const toggleBriefPreview = (projId: string) => {
    setExpandedBriefIds((prev) => ({ ...prev, [projId]: !prev[projId] }));
  };

  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!githubUrl.trim() || !liveUrl.trim()) {
      setError('Both GitHub repository URL and Live Demo Deployment URL are mandatory.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await api.submitProject({
        project_id: selectedProject.id,
        github_url: githubUrl.trim(),
        live_url: liveUrl.trim(),
        documentation: documentation.trim(),
      });
      setSubmitSuccess(true);
      await fetchProjects();
      setTimeout(() => {
        setIsSubmitModalOpen(false);
        setSubmitSuccess(false);
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Submission failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <LoadingProgressScreen
        title="Loading Project Deliverables"
        subtitle="Preparing capstone specifications & mentor evaluation status..."
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-purple-700 mb-1 flex items-center gap-1.5">
            <FolderGit2 className="w-3.5 h-3.5" />
            <span>Capstone Engineering · Exact Project Specifications</span>
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Industry Capstone Projects
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-xl">
            Download each project&apos;s exact specification PDF—including introduction, step-by-step build tasks, requirements, and grading rubric—before submitting for faculty review.
          </p>
        </div>

        <div className="p-3 px-5 rounded-2xl bg-purple-50/80 border border-purple-100/80 text-center shrink-0">
          <span className="text-[10px] font-bold uppercase text-purple-700 block">Required for Certificate</span>
          <span className="text-lg font-extrabold text-purple-800 tabular-nums">Minimum 3 Approved</span>
        </div>
      </div>

      {/* Projects List */}
      <div className="grid grid-cols-1 gap-6">
        {projects.map((proj, idx) => {
          const sub = proj.submission;
          const isUnlocked = proj.is_unlocked !== false;
          const isExpanded = !!expandedBriefIds[proj.id];
          const tasksList: string[] = proj.tasks || [];
          const reqList: string[] = proj.requirements || [];
          const deliverablesList: string[] = proj.deliverables || [];

          return (
            <div
              key={proj.id}
              className={`bg-white rounded-3xl p-6 sm:p-8 shadow-sm border transition-all ${
                isUnlocked ? 'border-slate-100/90 hover:border-purple-200' : 'border-slate-200/80 bg-slate-50/50'
              } space-y-5`}
            >
              {/* Top Meta */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm tabular-nums ${
                    isUnlocked ? 'bg-purple-50 text-purple-700' : 'bg-slate-200 text-slate-500'
                  }`}>
                    {idx + 1}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{proj.title}</h3>
                      {!isUnlocked && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                          <Lock className="w-3 h-3 text-amber-600" />
                          <span>Locked</span>
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span>Deadline: {proj.deadline}</span>
                      <span aria-hidden="true">·</span>
                      <span>{(proj.technology || []).join(' · ')}</span>
                    </div>
                  </div>
                </div>

                <div>
                  {isUnlocked ? (
                    <StatusBadge status={sub?.status || 'NOT_SUBMITTED'} />
                  ) : (
                    <span className="text-[11px] font-bold text-slate-500">
                      Prerequisite Assessment Required
                    </span>
                  )}
                </div>
              </div>

              {/* Brief Introduction & Description */}
              <div className="space-y-2">
                {proj.introduction && (
                  <p className="text-xs text-slate-700 leading-relaxed font-medium">
                    {proj.introduction}
                  </p>
                )}
                <p className="text-xs text-slate-600 leading-relaxed">{proj.description}</p>
              </div>

              {/* Exact Tasks & Requirements Preview */}
              {(tasksList.length > 0 || reqList.length > 0) && (
                <div className="rounded-2xl bg-slate-50/90 border border-slate-200/70 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                      <ListChecks className="w-4 h-4 text-purple-600" />
                      <span>Exact Tasks &amp; Deliverables ({tasksList.length || reqList.length} Items)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleBriefPreview(proj.id)}
                      className="text-[11px] font-bold text-purple-700 hover:text-purple-800 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <span>{isExpanded ? 'Hide Details' : 'View Full Specification'}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <ol className="space-y-1.5 text-xs text-slate-700">
                    {(isExpanded ? tasksList : tasksList.slice(0, 2)).map((task, tIdx) => (
                      <li key={tIdx} className="flex items-start gap-2">
                        <span className="font-mono font-bold text-purple-700 text-[11px] mt-0.5 tabular-nums">
                          {String(tIdx + 1).padStart(2, '0')}.
                        </span>
                        <span>{task}</span>
                      </li>
                    ))}
                  </ol>

                  {isExpanded && reqList.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/70 space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-700 block">Technical Requirements:</span>
                      <ul className="space-y-1 text-xs text-slate-600">
                        {reqList.map((req, rIdx) => (
                          <li key={rIdx} className="flex items-start gap-2">
                            <span className="text-purple-600 font-bold">•</span>
                            <span>{req}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {isExpanded && deliverablesList.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/70 space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-700 block">Submission Deliverables:</span>
                      <ul className="space-y-1 text-xs text-slate-600">
                        {deliverablesList.map((del, dIdx) => (
                          <li key={dIdx} className="flex items-start gap-2">
                            <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{del}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Prerequisite warning banner if locked */}
              {!isUnlocked && (
                <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-900 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Capstone Lock: Complete Prerequisite Assessment</span>
                    <span className="text-amber-800 text-[11px] mt-0.5 block">
                      {proj.unlock_requirement || `Complete the prior technical assessment (${proj.prerequisite_assessment_title || 'prerequisite examination'}) to unlock submission.`}
                    </span>
                  </div>
                </div>
              )}

              {/* Mentor Feedback Box if evaluated */}
              {sub && sub.status === 'APPROVED' && (
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-800 flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-emerald-600" />
                      <span>Approved by {sub.reviewed_by}</span>
                    </span>
                    <span className="text-xs font-extrabold text-emerald-700 tabular-nums">
                      Score: {sub.score}/100
                    </span>
                  </div>
                  <p className="text-slate-700 italic">"{sub.feedback}"</p>
                  <div className="flex items-center gap-4 pt-1 font-mono text-[11px] text-emerald-700 font-semibold">
                    {sub.github_url && (
                      <a href={sub.github_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 hover:underline">
                        <Github className="w-3.5 h-3.5" /> Repository
                      </a>
                    )}
                    {sub.live_url && (
                      <a href={sub.live_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 hover:underline">
                        <Globe className="w-3.5 h-3.5" /> Live Demo
                      </a>
                    )}
                  </div>
                </div>
              )}

              {sub && sub.status === 'UNDER_REVIEW' && (
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                  <div className="flex items-center gap-2 font-bold text-amber-800">
                    <Clock className="w-4 h-4" />
                    <span>Submission Received · Awaiting Faculty Code Review</span>
                  </div>
                  <p className="text-slate-600">
                    Your code and documentation are currently in the mentor evaluation queue.
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleDownloadBrief(proj)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200/80 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Project Brief PDF</span>
                </button>

                {isUnlocked ? (
                  <button
                    onClick={() => handleOpenSubmit(proj)}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-sm transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sub ? 'Update Submission' : 'Submit Project'}</span>
                  </button>
                ) : (
                  <button
                    disabled
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-400 bg-slate-100 cursor-not-allowed flex items-center gap-2 whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Locked (Complete Assessment First)</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Submission Modal */}
      {selectedProject && (
        <Modal
          isOpen={isSubmitModalOpen}
          onClose={() => setIsSubmitModalOpen(false)}
          title={`Submit: ${selectedProject.title}`}
          subtitle="Provide your production repository and deployment links for evaluation."
          maxWidth="max-w-lg"
        >
          {submitSuccess ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-800">Project Submitted for Review</h4>
              <p className="text-xs text-slate-500">Your faculty mentor has been notified.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmitProject} className="space-y-4 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  GitHub Repository URL <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    required
                    placeholder="https://github.com/your-username/project-repo"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 font-mono"
                  />
                  <Github className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Live Deployment URL (Live Demo) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={liveUrl}
                    onChange={(e) => setLiveUrl(e.target.value)}
                    required
                    placeholder="https://my-project.deplorix.app or https://vercel.app/..."
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 font-mono"
                  />
                  <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Architectural Documentation & Defense Notes
                </label>
                <textarea
                  value={documentation}
                  onChange={(e) => setDocumentation(e.target.value)}
                  rows={4}
                  placeholder="Outline your architectural choices, how requirements were met, and test results..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 rounded-xl shadow-xs"
                >
                  {isSubmitting ? 'Uploading...' : 'Confirm Submission'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
};
