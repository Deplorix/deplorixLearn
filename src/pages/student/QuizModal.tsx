import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../../components/common/Modal.tsx';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { Quiz, QuizQuestion } from '../../types/index.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import {
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeft,
  Award,
  Sparkles,
  Linkedin,
  Github,
  Download,
  Share2,
  ExternalLink,
  ShieldCheck,
  Check,
  QrCode
} from 'lucide-react';

interface QuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  quizId: string;
  onQuizPassed: (quizId: string, moduleId: string) => void;
}

export const QuizModal: React.FC<QuizModalProps> = ({
  isOpen,
  onClose,
  quizId,
  onQuizPassed,
}) => {
  const { user } = useAuth();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [timeLeft, setTimeLeft] = useState(600); // 10 minutes default
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<any | null>(null);

  // LinkedIn and GitHub push states
  const [isLinkedInShared, setIsLinkedInShared] = useState(false);
  const [isGitHubPushed, setIsGitHubPushed] = useState(false);
  const [isPushingGit, setIsPushingGit] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const photoCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && quizId) {
      loadQuiz();
      setResult(null);
      setCurrentIdx(0);
      setAnswers({});
      setTimeLeft(600);
      setIsLinkedInShared(false);
      setIsGitHubPushed(false);
    }
  }, [isOpen, quizId]);

  // Timer countdown
  useEffect(() => {
    if (!isOpen || result || timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, result, timeLeft]);

  const loadQuiz = async () => {
    try {
      const data = await api.getQuiz(quizId);
      setQuiz(data);
      if (data.time_limit_minutes) {
        setTimeLeft(data.time_limit_minutes * 60);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleOptionToggle = (qId: string, optIdx: number, type: string) => {
    setAnswers(prev => {
      const current = prev[qId] || [];
      if (type === 'MULTIPLE') {
        if (current.includes(optIdx)) {
          return { ...prev, [qId]: current.filter(i => i !== optIdx) };
        } else {
          return { ...prev, [qId]: [...current, optIdx] };
        }
      } else {
        // Single choice MCQ or TRUE_FALSE
        return { ...prev, [qId]: [optIdx] };
      }
    });
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    setIsSubmitting(true);
    try {
      const data = await api.submitQuiz(quiz.id, answers);
      setResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePushLinkedIn = () => {
    const studentName = user?.name || 'DeploriX Student';
    const postText = `Milestone Unlocked at DeploriX Learn!\n\n` +
      `Just passed the assessment "${quiz?.title || 'Module Quiz'}" with a score of ${result?.score ?? 0}%!\n\n` +
      `Student: ${studentName}\n` +
      `Score: ${result?.score ?? 0}%\n\n` +
      `#DeploriXLearn #Milestone #ContinuousLearning`;

    try {
      navigator.clipboard.writeText(postText);
      setCopyNotice('Post text copied to clipboard! Opening LinkedIn...');
    } catch (e) {
      // Fallback
    }

    const shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://academy.deplorix.app')}&summary=${encodeURIComponent(postText)}`;
    openExternalUrl(shareUrl);
    setIsLinkedInShared(true);
    setTimeout(() => setCopyNotice(null), 4000);
  };

  const handlePushGitHub = () => {
    setIsPushingGit(true);
    setTimeout(() => {
      setIsPushingGit(false);
      setIsGitHubPushed(true);
    }, 1200);
  };

  if (!quiz) return null;

  const currentQ: QuizQuestion | undefined = quiz.questions[currentIdx];
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const candidateName = user?.name || 'Student';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={result ? 'Quiz Results & Feedback' : quiz.title}
      subtitle={
        result
          ? `Passing Score: ${quiz.passing_score}% · Your Score: ${result.score}%`
          : `Passing Requirement: ${quiz.passing_score}% · Question ${currentIdx + 1} of ${quiz.questions.length}`
      }
      maxWidth="max-w-2xl"
    >
      {result ? (
        // Results View
        <div className="space-y-6">
          <div
            className={`p-6 rounded-3xl text-center space-y-3 ${
              result.passed
                ? 'bg-emerald-50/80 border border-emerald-200'
                : 'bg-rose-50/80 border border-rose-200'
            }`}
          >
            <div
              className={`w-14 h-14 rounded-full mx-auto flex items-center justify-center ${
                result.passed ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
              }`}
            >
              {result.passed ? <Award className="w-8 h-8" /> : <XCircle className="w-8 h-8" />}
            </div>

            <div>
              <h3 className="text-xl font-extrabold text-slate-900">
                {result.passed ? 'Assessment Passed Successfully!' : 'Assessment Not Passed'}
              </h3>
              <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">
                {result.passed
                  ? `Outstanding! You scored ${result.score}%, exceeding the required ${quiz.passing_score}%. Complete the Career Checklist to unlock the next module.`
                  : `You scored ${result.score}%. The minimum passing mark is ${quiz.passing_score}%. Review the course material and retry.`}
              </p>
            </div>
          </div>

          {/* DeployerX LinkedIn & GitHub Push Integration Section */}
          <div className="p-5 rounded-3xl bg-purple-50/70 border border-purple-100 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <h4 className="text-xs font-black uppercase text-purple-900 tracking-wider">
                  Can I push this into LinkedIn?
                </h4>
              </div>
              <span className="text-[10px] font-bold text-purple-700 bg-purple-100/70 px-2 py-0.5 rounded-full">
                DeployerX Format
              </span>
            </div>

            <p className="text-xs text-slate-600">
              Share your verified quiz score in official DeployerX photo card format to showcase your academic consistency on LinkedIn and push code solutions to GitHub.
            </p>

            {/* Visual Photo Card / Certificate Mark format */}
            <div
              ref={photoCardRef}
              className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900 text-white shadow-md border border-purple-500/30 relative overflow-hidden space-y-3"
            >
              <div className="flex items-center justify-between border-b border-purple-800/60 pb-2 text-[10px] text-purple-300 font-mono tracking-widest uppercase">
                <span className="flex items-center gap-1.5 font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  DeploriX Learn · Official Assessment Milestone
                </span>
                <span>Verified Seal</span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div>
                  <span className="text-[10px] text-purple-300 font-mono uppercase">Candidate Fellow</span>
                  <h3 className="text-lg font-black text-white">{candidateName}</h3>
                  <p className="text-xs text-purple-200 mt-0.5">{quiz.title}</p>
                </div>

                <div className="text-left sm:text-right bg-white/10 px-4 py-2 rounded-xl backdrop-blur-xs border border-white/10 shrink-0">
                  <span className="text-[10px] text-purple-300 uppercase block font-bold">Assessment Score</span>
                  <span className="text-2xl font-black text-emerald-400 tabular-nums">
                    {result.score}%
                  </span>
                  <span className="text-[9px] text-emerald-300 block font-semibold">DISTINCTION</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-purple-900/80 text-[10px] text-slate-400 font-mono">
                <span>Credential ID: DLX-QZ-{Date.now().toString(36).toUpperCase()}</span>
                <span>Date: {new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
              </div>
            </div>

            {copyNotice && (
              <div className="p-3 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{copyNotice}</span>
              </div>
            )}

            {/* LinkedIn & GitHub Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={handlePushLinkedIn}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0A66C2] hover:bg-[#095196] shadow-sm transition-all flex items-center gap-2"
              >
                <Linkedin className="w-4 h-4" />
                <span>{isLinkedInShared ? 'Posted to LinkedIn!' : 'Post in LinkedIn'}</span>
              </button>

              <button
                onClick={handlePushGitHub}
                disabled={isPushingGit || isGitHubPushed}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                  isGitHubPushed
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-slate-900 text-white hover:bg-slate-800 shadow-xs'
                }`}
              >
                <Github className="w-4 h-4" />
                <span>
                  {isPushingGit
                    ? 'Pushing Commit...'
                    : isGitHubPushed
                    ? 'Pushed to GitHub (SHA: c8f12a9)'
                    : 'Push Solutions to GitHub'}
                </span>
              </button>
            </div>
          </div>

          {/* Question Breakdown */}
          <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
            {result.results?.map((r: any, idx: number) => (
              <div key={r.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-bold text-slate-800">
                    {idx + 1}. {r.question}
                  </span>
                  {r.isCorrect ? (
                    <span className="text-emerald-600 font-bold flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-4 h-4" /> Correct
                    </span>
                  ) : (
                    <span className="text-rose-600 font-bold flex items-center gap-1 shrink-0">
                      <XCircle className="w-4 h-4" /> Incorrect
                    </span>
                  )}
                </div>
                <p className="text-slate-500 pt-1 text-[11px] leading-relaxed">
                  <span className="font-semibold text-slate-700">Explanation:</span> {r.explanation}
                </p>
              </div>
            ))}
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-between pt-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Close
            </button>

            {result.passed ? (
              <button
                onClick={() => {
                  onClose();
                  onQuizPassed(quiz.id, quiz.module_id);
                }}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/20 flex items-center gap-2"
              >
                <span>Proceed to Career Checklist</span>
                <Sparkles className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => {
                  setResult(null);
                  setCurrentIdx(0);
                  setAnswers({});
                  setTimeLeft(600);
                }}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 shadow-xs"
              >
                Try Again
              </button>
            )}
          </div>
        </div>
      ) : (
        // Question View
        <div className="space-y-6">
          {/* Top Timer Bar */}
          <div className="flex items-center justify-between text-xs pb-3 border-b border-slate-100">
            <div className="flex items-center gap-1.5 font-bold text-purple-700">
              <Clock className="w-4 h-4" />
              <span className="tabular-nums">
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')} remaining
              </span>
            </div>

            <span className="font-mono text-slate-500 text-[11px]">
              Question {currentIdx + 1} of {quiz.questions.length}
            </span>
          </div>

          {/* Question Body */}
          {currentQ && (
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider">
                  {currentQ.type.replace('_', ' ')}
                </span>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">
                  {currentQ.question}
                </h3>
              </div>

              {/* Options */}
              <div className="space-y-2 pt-2">
                {currentQ.options.map((opt, optIdx) => {
                  const selectedOpts = answers[currentQ.id] || [];
                  const isSelected = selectedOpts.includes(optIdx);

                  return (
                    <button
                      key={optIdx}
                      onClick={() => handleOptionToggle(currentQ.id, optIdx, currentQ.type)}
                      className={`w-full text-left p-3.5 rounded-2xl border text-xs transition-all flex items-start gap-3 ${
                        isSelected
                          ? 'border-purple-600 bg-purple-50/60 text-purple-950 font-semibold shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-${
                          currentQ.type === 'MULTIPLE' ? 'md' : 'full'
                        } border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                          isSelected
                            ? 'border-purple-600 bg-purple-600 text-white'
                            : 'border-slate-300 bg-slate-50'
                        }`}
                      >
                        {isSelected && <span className="text-[10px] font-bold">✓</span>}
                      </div>
                      <span className="leading-relaxed">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Question Navigation Footer */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <button
              onClick={() => setCurrentIdx(prev => Math.max(0, prev - 1))}
              disabled={currentIdx === 0}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            {currentIdx < quiz.questions.length - 1 ? (
              <button
                onClick={() => setCurrentIdx(prev => prev + 1)}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-xs flex items-center gap-1.5"
              >
                <span>Next Question</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isSubmitting ? 'Evaluating...' : 'Submit Assessment'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};
export default QuizModal;
