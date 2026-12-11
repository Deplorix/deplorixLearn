import React, { useState } from 'react';
import { Modal } from '../../components/common/Modal.tsx';
import { api } from '../../services/api.ts';
import { CheckSquare, Square, Linkedin, Github, Globe, Sparkles, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

interface CareerChecklistModalProps {
  isOpen: boolean;
  onClose: () => void;
  moduleId: string;
  moduleTitle?: string;
  onUnlockedSuccess: (nextModule: any) => void;
}

export const CareerChecklistModal: React.FC<CareerChecklistModalProps> = ({
  isOpen,
  onClose,
  moduleId,
  moduleTitle = 'Current Module',
  onUnlockedSuccess,
}) => {
  const { refreshUser } = useAuth();
  const [linkedinDone, setLinkedinDone] = useState(false);
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [githubDone, setGithubDone] = useState(false);
  const [githubUrl, setGithubUrl] = useState('');
  const [portfolioDone, setPortfolioDone] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = linkedinDone && githubDone && portfolioDone;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setError(null);
    setIsSubmitting(true);
    try {
      const res = await api.submitCareerChecklist({
        module_id: moduleId,
        linkedin_completed: true,
        linkedin_url: linkedinUrl,
        github_completed: true,
        github_url: githubUrl,
        portfolio_completed: true,
      });

      await refreshUser();
      onUnlockedSuccess(res.unlocked_module);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to submit checklist.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Module Completed — Career Checklist"
      subtitle={`Congratulations on passing the module assessment! Complete your career activities to unlock the next module.`}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 flex items-center gap-3">
          <Sparkles className="w-6 h-6 text-purple-600 shrink-0" />
          <div className="text-xs text-purple-900">
            <span className="font-bold block">Career Advancement Policy</span>
            <span>
              Every DeploriX module connects code directly to industry visibility. Verify all 3 milestones to unlock next module access (+150 XP).
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {/* Milestone 1: LinkedIn */}
          <div
            onClick={() => setLinkedinDone(!linkedinDone)}
            className={`p-4 rounded-2xl border transition-all cursor-pointer ${
              linkedinDone
                ? 'bg-emerald-50/50 border-emerald-200'
                : 'bg-slate-50/60 border-slate-200/80 hover:bg-slate-100/60'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 text-purple-600">
                {linkedinDone ? (
                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                ) : (
                  <Square className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Linkedin className="w-4 h-4 text-blue-600" />
                  <span>LinkedIn Professional Learning Post</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Published a key takeaway post discussing lessons learned from this module.
                </p>
                {linkedinDone && (
                  <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="url"
                      value={linkedinUrl}
                      onChange={(e) => setLinkedinUrl(e.target.value)}
                      placeholder="Paste your LinkedIn post link (optional)"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Milestone 2: GitHub */}
          <div
            onClick={() => setGithubDone(!githubDone)}
            className={`p-4 rounded-2xl border transition-all cursor-pointer ${
              githubDone
                ? 'bg-emerald-50/50 border-emerald-200'
                : 'bg-slate-50/60 border-slate-200/80 hover:bg-slate-100/60'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 text-purple-600">
                {githubDone ? (
                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                ) : (
                  <Square className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Github className="w-4 h-4 text-slate-900" />
                  <span>GitHub Repository Commit & Documentation</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Committed this module's practical code with a polished README and unit tests.
                </p>
                {githubDone && (
                  <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="url"
                      value={githubUrl}
                      onChange={(e) => setGithubUrl(e.target.value)}
                      placeholder="Paste repository URL (e.g. github.com/username/lab)"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Milestone 3: Portfolio */}
          <div
            onClick={() => setPortfolioDone(!portfolioDone)}
            className={`p-4 rounded-2xl border transition-all cursor-pointer ${
              portfolioDone
                ? 'bg-emerald-50/50 border-emerald-200'
                : 'bg-slate-50/60 border-slate-200/80 hover:bg-slate-100/60'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 text-purple-600">
                {portfolioDone ? (
                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                ) : (
                  <Square className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Globe className="w-4 h-4 text-purple-600" />
                  <span>Update Developer Portfolio</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Updated skills list and featured project summary on your DeploriX portfolio.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-2 flex items-center justify-between">
          <span className="text-[11px] text-slate-400 font-medium">
            {!canSubmit ? 'Complete all 3 checklist items to enable submission' : 'All milestones confirmed'}
          </span>
          <button
            type="submit"
            disabled={!canSubmit || isSubmitting}
            className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-purple-600/20 transition-all"
          >
            {isSubmitting ? 'Unlocking Next Module...' : 'Submit Checklist & Unlock Next Module'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
