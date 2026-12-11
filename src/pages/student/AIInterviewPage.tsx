import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../services/api.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  RotateCcw,
  CheckCircle2,
  Sparkles,
  Award,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Linkedin,
  HelpCircle,
  BookOpen,
  AlertCircle,
  Loader2,
  History,
  Play,
  SlidersHorizontal
} from 'lucide-react';

interface AIInterviewPageProps {
  onNavigate?: (path: string) => void;
}

interface InterviewQuestion {
  id: number;
  category: string;
  question: string;
  hints: string;
}

interface InterviewEvaluation {
  question_id: number;
  answer: string;
  score: number;
  technicalDepth: string;
  communication: string;
  tip: string;
  missingConcepts?: string[];
  evaluated_at?: string;
}

interface InterviewSession {
  id: string;
  course_id: string;
  course_title: string;
  difficulty: 'Starter' | 'Intermediate' | 'Senior';
  round_number: number;
  questions: InterviewQuestion[];
  answers: Record<number, string>;
  evaluations: Record<number, InterviewEvaluation>;
  status: 'IN_PROGRESS' | 'COMPLETED';
  overall_score: number;
  readiness_label: string;
  xp_awarded: number;
  created_at: string;
  completed_at?: string;
}

interface EnrolledCourse {
  id: string;
  title: string;
  category?: string;
  description?: string;
}

export const AIInterviewPage: React.FC<AIInterviewPageProps> = ({ onNavigate }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const recognitionRef = useRef<any>(null);

  // Camera & voice controls
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isSpeakingQuestion, setIsSpeakingQuestion] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  // Dynamic AI Interview context & session state
  const [loadingContext, setLoadingContext] = useState(true);
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [difficulty, setDifficulty] = useState<'Starter' | 'Intermediate' | 'Senior'>('Intermediate');
  const [aiConfigured, setAiConfigured] = useState(true);
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [activeSession, setActiveSession] = useState<InterviewSession | null>(null);

  // Active question navigation & interaction
  const [currentIdx, setCurrentIdx] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [isStartingRound, setIsStartingRound] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [linkedInShared, setLinkedInShared] = useState(false);

  useEffect(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setSpeechSupported(Boolean(SpeechRec));
    loadInterviewContext();
    startCamera();
  }, []);

  // Load course context & past rounds
  const loadInterviewContext = async () => {
    setLoadingContext(true);
    setActionError(null);
    try {
      const ctx = await api.getMockInterviewContext();
      setEnrolledCourses(ctx.enrolled_courses || []);
      setSelectedCourseId((prev) => prev || ctx.primary_course_id || ctx.enrolled_courses?.[0]?.id || '');
      setSessions(ctx.sessions || []);
      setAiConfigured(Boolean(ctx.ai_configured));

      if (ctx.active_session) {
        setActiveSession(ctx.active_session);
        setSelectedCourseId(ctx.active_session.course_id);
        setDifficulty(ctx.active_session.difficulty || 'Intermediate');
        const firstUnanswered = (ctx.active_session.questions || []).findIndex(
          (q: InterviewQuestion) => !ctx.active_session.answers?.[q.id]
        );
        const startIdx = firstUnanswered >= 0 ? firstUnanswered : 0;
        setCurrentIdx(startIdx);
        const targetQ = ctx.active_session.questions?.[startIdx];
        setUserAnswer(targetQ ? ctx.active_session.answers?.[targetQ.id] || '' : '');
      }
    } catch (err: any) {
      setActionError(err?.message || 'Unable to load mock interview profile.');
    } finally {
      setLoadingContext(false);
    }
  };

  // Start Camera (real hardware camera only, optional practice fallback when unavailable)
  const startCamera = async () => {
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is unavailable in this browser context. Voice dictation and typed practice remain active.');
      setIsCameraOn(false);
      return;
    }
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 } },
        audio: true,
      });
      setStream(mediaStream);
      setIsCameraOn(true);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch {
      setCameraError('Camera access was not granted or no camera device was found. You can practice via voice or keyboard.');
      setIsCameraOn(false);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    setIsCameraOn(false);
  };

  useEffect(() => {
    if (isCameraOn && stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [isCameraOn, stream]);

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, [stream]);

  const speakQuestion = (text: string) => {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onstart = () => setIsSpeakingQuestion(true);
    utterance.onend = () => setIsSpeakingQuestion(false);
    utterance.onerror = () => setIsSpeakingQuestion(false);
    window.speechSynthesis.speak(utterance);
  };

  const toggleVoiceDictation = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;

    if (isDictating && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsDictating(false);
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event: any) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcript += event.results[i][0].transcript + ' ';
        }
      }
      if (transcript.trim()) {
        setUserAnswer((prev) => (prev ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
      }
    };
    recognition.onerror = () => setIsDictating(false);
    recognition.onend = () => setIsDictating(false);
    recognitionRef.current = recognition;
    recognition.start();
    setIsDictating(true);
  };

  const handleStartNewRound = async (overrideCourseId?: string) => {
    const targetCourseId = overrideCourseId || selectedCourseId;
    if (!targetCourseId) {
      setActionError('Please select your enrolled course to begin.');
      return;
    }

    setIsStartingRound(true);
    setActionError(null);
    setLinkedInShared(false);
    try {
      const res = await api.startMockInterview({
        course_id: targetCourseId,
        difficulty,
      });
      const newSession = res.session as InterviewSession;
      setActiveSession(newSession);
      setSessions((prev) => [newSession, ...prev.filter((s) => s.id !== newSession.id)]);
      setCurrentIdx(0);
      setUserAnswer('');
      if (newSession.questions?.[0]?.question) {
        speakQuestion(newSession.questions[0].question);
      }
    } catch (err: any) {
      setActionError(
        err?.message || 'Unable to generate fresh course-specific interview questions right now. Please try again.'
      );
    } finally {
      setIsStartingRound(false);
    }
  };

  const questions = activeSession?.questions || [];
  const currentQ = questions[currentIdx];
  const currentEvaluation = currentQ ? activeSession?.evaluations?.[currentQ.id] : undefined;

  const handleEvaluateAnswer = async () => {
    if (!activeSession || !currentQ || !userAnswer.trim()) return;
    setIsEvaluating(true);
    setActionError(null);
    try {
      const res = await api.evaluateMockInterviewAnswer({
        session_id: activeSession.id,
        question_id: currentQ.id,
        answer: userAnswer.trim(),
      });
      const updatedSession = res.session as InterviewSession;
      setActiveSession(updatedSession);
      setSessions((prev) => prev.map((s) => (s.id === updatedSession.id ? updatedSession : s)));
    } catch (err: any) {
      setActionError(err?.message || 'Unable to evaluate your answer right now. Please try again.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleFinishRound = async () => {
    if (!activeSession) return;
    setIsCompleting(true);
    setActionError(null);
    try {
      const res = await api.completeMockInterview({ session_id: activeSession.id });
      const completedSession = res.session as InterviewSession;
      setActiveSession(completedSession);
      setSessions((prev) => prev.map((s) => (s.id === completedSession.id ? completedSession : s)));
    } catch (err: any) {
      setActionError(err?.message || 'Unable to finalize this interview session.');
    } finally {
      setIsCompleting(false);
    }
  };

  const handleNext = () => {
    if (!activeSession) return;
    if (currentIdx < questions.length - 1) {
      const next = currentIdx + 1;
      setCurrentIdx(next);
      const nextQ = questions[next];
      setUserAnswer(nextQ ? activeSession.answers?.[nextQ.id] || '' : '');
      if (nextQ?.question) speakQuestion(nextQ.question);
    } else {
      handleFinishRound();
    }
  };

  const handlePrev = () => {
    if (!activeSession || currentIdx <= 0) return;
    const prev = currentIdx - 1;
    setCurrentIdx(prev);
    const prevQ = questions[prev];
    setUserAnswer(prevQ ? activeSession.answers?.[prevQ.id] || '' : '');
  };

  const handleSelectSession = (session: InterviewSession) => {
    setActiveSession(session);
    setSelectedCourseId(session.course_id);
    setDifficulty(session.difficulty || 'Intermediate');
    setCurrentIdx(0);
    const firstQ = session.questions?.[0];
    setUserAnswer(firstQ ? session.answers?.[firstQ.id] || '' : '');
    setActionError(null);
    setLinkedInShared(false);
  };

  const handleShareLinkedIn = () => {
    const courseName = activeSession?.course_title || selectedCourse?.title || 'DeploriX Track';
    const scoreText = activeSession?.overall_score ? `${activeSession.overall_score}/10` : 'Completed';
    const text = encodeURIComponent(
      `Just completed Round #${activeSession?.round_number || 1} of my ${courseName} Technical Mock Interview (${activeSession?.difficulty || difficulty} · ${scoreText}) at DeploriX Learn!\n\n` +
      `Practiced domain-specific architecture, problem-solving, and live technical communication.\n\n` +
      `#DeploriXLearn #MockInterview #CareerGrowth`
    );
    openExternalUrl(`https://www.linkedin.com/sharing/share-offsite/?url=https://academy.deplorix.app&summary=${text}`);
    setLinkedInShared(true);
  };

  const selectedCourse =
    enrolledCourses.find((c) => c.id === selectedCourseId) || enrolledCourses[0] || null;
  const evaluatedCount = activeSession ? Object.keys(activeSession.evaluations || {}).length : 0;
  const answeredCount = activeSession ? Object.keys(activeSession.answers || {}).length : 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="bg-white/90 dark:bg-slate-900 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-xs font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Career & Growth · Course-Specific AI Interview Panel</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Course-Specific AI Mock Interview
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Every round generates 8 fresh, non-repeating technical questions tailored exclusively to your enrolled course curriculum, evaluates your answers in real time, and tracks your placement readiness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isCameraOn ? (
            <button
              onClick={startCamera}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Video className="w-4 h-4 text-purple-600" />
              <span>Turn On Camera</span>
            </button>
          ) : (
            <button
              onClick={stopCamera}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all flex items-center gap-2 cursor-pointer"
            >
              <VideoOff className="w-4 h-4 text-slate-500" />
              <span>Turn Off Camera</span>
            </button>
          )}

          <button
            onClick={() => handleStartNewRound()}
            disabled={isStartingRound || loadingContext || !selectedCourseId}
            className="px-5 py-2.5 rounded-2xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isStartingRound ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>{isStartingRound ? 'Generating Questions...' : 'Start New Practice Round'}</span>
          </button>
        </div>
      </div>

      {/* Course & Difficulty Configuration Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Enrolled Course Focus
            </span>
            {enrolledCourses.length > 1 ? (
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-purple-500"
              >
                {enrolledCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {selectedCourse?.title || (loadingContext ? 'Loading course...' : 'Assigned Course')}
                </span>
                {selectedCourse?.category && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                    {selectedCourse.category}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1 mr-1">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Difficulty:
          </span>
          {(['Starter', 'Intermediate', 'Senior'] as const).map((level) => (
            <button
              key={level}
              onClick={() => setDifficulty(level)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                difficulty === level
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      {/* Explicit Error Banner (no fake/simulated fallback) */}
      {(actionError || !aiConfigured) && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold block">
                {actionError ? 'AI Interview Service Notice' : 'AI Interview Service Not Configured'}
              </strong>
              <span>
                {actionError ||
                  'Live AI question generation requires GEMINI_API_KEY to be configured on the server.'}
              </span>
            </div>
          </div>
          <button
            onClick={() => handleStartNewRound()}
            disabled={isStartingRound || !selectedCourseId}
            className="px-3.5 py-1.5 rounded-xl font-bold bg-rose-600 text-white hover:bg-rose-700 shrink-0 cursor-pointer disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Grid: Left Camera / Progress / History & Right Question Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Live Camera Card */}
          <div className="bg-slate-900 rounded-3xl p-4 shadow-sm border border-slate-800 flex flex-col items-center justify-center relative overflow-hidden">
            {isCameraOn && stream ? (
              <div className="w-full relative aspect-video rounded-2xl overflow-hidden bg-black shadow-inner">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                  style={{ transform: 'scaleX(-1)' }}
                />
                <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-600/90 text-white text-[10px] font-bold tracking-wider backdrop-blur-xs shadow-md">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  <span>CAMERA LIVE</span>
                </div>
              </div>
            ) : (
              <div className="py-8 px-5 text-center space-y-3">
                <div className="w-14 h-14 rounded-3xl bg-slate-800 text-slate-400 mx-auto flex items-center justify-center border border-slate-700">
                  <VideoOff className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-white">Camera Optional · Audio & Text Ready</h3>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto">
                    Enable your camera to rehearse interview presence, or practice directly with voice dictation and typed explanations.
                  </p>
                </div>
                {cameraError && (
                  <p className="text-[11px] text-amber-300 bg-amber-950/60 p-2.5 rounded-xl border border-amber-800/60 max-w-xs mx-auto">
                    {cameraError}
                  </p>
                )}
                <button
                  onClick={startCamera}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors cursor-pointer"
                >
                  Enable Camera
                </button>
              </div>
            )}

            <div className="w-full mt-3 p-3 rounded-2xl bg-slate-800/80 border border-slate-700/60 text-[11px] text-slate-300 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block font-semibold">Local Privacy Guarantee</strong>
                <span>
                  Your webcam stream stays strictly inside your browser and is never uploaded or stored on any server.
                </span>
              </div>
            </div>
          </div>

          {/* Active Session Progress Card */}
          {activeSession && questions.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Round #{activeSession.round_number} Progress
                </span>
                <span className="font-mono font-bold text-purple-700 dark:text-purple-400">
                  {evaluatedCount} of {questions.length} Evaluated
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-purple-600 h-full rounded-full transition-all duration-300"
                  style={{ width: `${(Math.max(answeredCount, evaluatedCount) / questions.length) * 100}%` }}
                />
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 pt-1">
                {questions.map((q, idx) => {
                  const isEval = Boolean(activeSession.evaluations?.[q.id]);
                  const isAns = Boolean(activeSession.answers?.[q.id]);
                  return (
                    <button
                      key={q.id}
                      onClick={() => {
                        setCurrentIdx(idx);
                        setUserAnswer(activeSession.answers?.[q.id] || '');
                      }}
                      className={`py-1.5 rounded-lg text-[10px] font-bold text-center transition-all cursor-pointer ${
                        idx === currentIdx
                          ? 'bg-purple-600 text-white shadow-2xs'
                          : isEval
                          ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                          : isAns
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      Q{idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Practice History */}
          {sessions.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-purple-600" />
                  <span>Practice Rounds History ({sessions.length})</span>
                </span>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {sessions.map((sess) => {
                  const isSelected = activeSession?.id === sess.id;
                  return (
                    <button
                      key={sess.id}
                      onClick={() => handleSelectSession(sess)}
                      className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-purple-50/80 dark:bg-purple-950/40 border-purple-300 dark:border-purple-700'
                          : 'bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 hover:border-purple-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          Round #{sess.round_number} · {sess.course_title}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            sess.status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {sess.status === 'COMPLETED'
                            ? `${sess.overall_score}/10`
                            : 'In Progress'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                        <span>{sess.difficulty} Level</span>
                        <span>{new Date(sess.created_at).toLocaleDateString()}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Question Console or Start / Completed Card (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {loadingContext ? (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center text-center gap-3 min-h-[380px]">
              <Loader2 className="w-7 h-7 animate-spin text-purple-600" />
              <p className="text-xs font-semibold text-slate-500">Loading your enrolled course interview workspace...</p>
            </div>
          ) : !activeSession ? (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 sm:p-10 shadow-sm border border-slate-100 dark:border-slate-800 text-center space-y-5 min-h-[380px] flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-3xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <Sparkles className="w-8 h-8" />
              </div>
              <div className="space-y-2 max-w-md">
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Ready for Your {selectedCourse?.title || 'Course'} Mock Interview?
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Click below to generate 8 fresh, non-repeating interview questions tailored specifically to{' '}
                  <strong>{selectedCourse?.title || 'your enrolled course'}</strong> at the{' '}
                  <strong>{difficulty}</strong> level.
                </p>
              </div>
              <button
                onClick={() => handleStartNewRound()}
                disabled={isStartingRound || !selectedCourseId}
                className="px-6 py-3 rounded-2xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isStartingRound ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                <span>{isStartingRound ? 'Generating Course Questions...' : 'Start New Practice Round'}</span>
              </button>
            </div>
          ) : activeSession.status !== 'COMPLETED' && currentQ ? (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 dark:border-slate-800 space-y-5">
              {/* Question Header & Category */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-2.5 py-1 rounded-lg">
                    Q{currentIdx + 1} / {questions.length}
                  </span>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{currentQ.category}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                    {activeSession.course_title} · {activeSession.difficulty}
                  </span>
                </div>

                <button
                  onClick={() => speakQuestion(currentQ.question)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    isSpeakingQuestion
                      ? 'bg-purple-600 text-white animate-pulse'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {isSpeakingQuestion ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  )}
                  <span>{isSpeakingQuestion ? 'Speaking...' : 'Read Aloud'}</span>
                </button>
              </div>

              {/* Question Statement */}
              <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-slate-800/80 border border-purple-100/80 dark:border-slate-700">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                  &ldquo;{currentQ.question}&rdquo;
                </h3>
                <p className="text-xs text-purple-800 dark:text-purple-300 font-medium mt-2 flex items-start gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                  <span>Focus topics: {currentQ.hints}</span>
                </p>
              </div>

              {/* Answer Input Area */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-slate-700 dark:text-slate-200">Your Answer & Explanation</label>
                  <div className="flex items-center gap-2">
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={toggleVoiceDictation}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                          isDictating
                            ? 'bg-rose-100 text-rose-700 border border-rose-200'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {isDictating ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                        <span>{isDictating ? 'Stop Voice Input' : 'Voice Input'}</span>
                      </button>
                    )}
                    <span className="text-[11px] text-slate-400">{userAnswer.length} chars</span>
                  </div>
                </div>
                <textarea
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  rows={5}
                  className="w-full p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-purple-500 font-sans leading-relaxed"
                  placeholder={`Answer in depth for ${activeSession.course_title}. Explain core concepts, trade-offs, and a real example...`}
                />
              </div>

              {/* Instant AI Evaluation Card */}
              {currentEvaluation && (
                <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between font-bold text-emerald-900 dark:text-emerald-300">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>AI Panel Evaluation</span>
                    </span>
                    <span className="font-mono text-xs bg-emerald-100 dark:bg-emerald-900/60 px-2.5 py-0.5 rounded-lg text-emerald-800 dark:text-emerald-300">
                      Score: {currentEvaluation.score}/10
                    </span>
                  </div>
                  <p className="text-emerald-900 dark:text-emerald-200 text-[11px] leading-relaxed">
                    <strong>Technical Depth:</strong> {currentEvaluation.technicalDepth}
                  </p>
                  <p className="text-emerald-900 dark:text-emerald-200 text-[11px] leading-relaxed">
                    <strong>Communication:</strong> {currentEvaluation.communication}
                  </p>
                  <p className="text-emerald-900 dark:text-emerald-200 text-[11px] leading-relaxed">
                    <strong>Coach Tip:</strong> {currentEvaluation.tip}
                  </p>
                  {currentEvaluation.missingConcepts && currentEvaluation.missingConcepts.length > 0 && (
                    <div className="pt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300">
                        Topics to strengthen:
                      </span>
                      {currentEvaluation.missingConcepts.map((concept, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700 text-[10px] font-semibold text-emerald-800 dark:text-emerald-200"
                        >
                          {concept}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Navigation Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={handlePrev}
                  disabled={currentIdx === 0}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleEvaluateAnswer}
                    disabled={!userAnswer.trim() || isEvaluating}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isEvaluating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    )}
                    <span>{isEvaluating ? 'Evaluating...' : 'Evaluate Answer'}</span>
                  </button>

                  <button
                    onClick={handleNext}
                    disabled={isCompleting}
                    className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <span>
                      {isCompleting
                        ? 'Finalizing...'
                        : currentIdx === questions.length - 1
                        ? 'Finish Round'
                        : 'Next Question'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            // Completion Scorecard (100% real server-computed values)
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 shadow-sm border border-slate-100 dark:border-slate-800 text-center space-y-6 animate-in fade-in">
              <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
                <Award className="w-8 h-8" />
              </div>

              <div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white">
                  Round #{activeSession.round_number} Mock Interview Completed!
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  Completed {evaluatedCount} of {questions.length} evaluated questions on{' '}
                  <strong>{activeSession.course_title}</strong> ({activeSession.difficulty} level).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-lg mx-auto text-xs">
                <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-800">
                  <span className="text-[10px] font-bold uppercase text-purple-700 dark:text-purple-300 block">
                    Overall Score
                  </span>
                  <span className="text-2xl font-black text-purple-900 dark:text-white">
                    {activeSession.overall_score || 0} / 10
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-800">
                  <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300 block">
                    EESP Bonus XP
                  </span>
                  <span className="text-2xl font-black text-emerald-800 dark:text-emerald-200">
                    +{activeSession.xp_awarded || 0} XP
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                  <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 block">
                    Placement Readiness
                  </span>
                  <span className="text-lg font-black text-slate-800 dark:text-white">
                    {activeSession.readiness_label || 'Evaluated'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  onClick={() => handleStartNewRound(activeSession.course_id)}
                  disabled={isStartingRound}
                  className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isStartingRound ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                  <span>{isStartingRound ? 'Generating New Round...' : 'Start Fresh Practice Round'}</span>
                </button>

                <button
                  onClick={handleShareLinkedIn}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0A66C2] hover:bg-[#095196] shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Linkedin className="w-4 h-4" />
                  <span>{linkedInShared ? 'Shared on LinkedIn!' : 'Share Milestone'}</span>
                </button>

                {onNavigate && (
                  <button
                    onClick={() => onNavigate('/student/career')}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 border border-purple-200 dark:border-purple-800 cursor-pointer"
                  >
                    Return to Career Hub
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AIInterviewPage;
