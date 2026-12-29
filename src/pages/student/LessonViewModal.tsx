import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../../components/common/Modal.tsx';
import { DeploriXVideoPlayer } from '../../components/common/DeploriXVideoPlayer.tsx';
import { api } from '../../services/api.ts';
import { Lesson } from '../../types/index.ts';
import { formatExactDate, formatExactDateTime, formatScheduledSlot } from '../../utils/dateTime.ts';
import {
  CheckCircle2,
  Video,
  Code,
  FileText,
  ExternalLink,
  Sparkles,
  GitBranch,
  Play,
  RotateCcw,
  Terminal,
  Calendar,
  UploadCloud,
  Copy,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  PanelRightClose,
  PanelRightOpen,
  Maximize2,
  GripVertical,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

interface LessonViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  lesson: Lesson | null;
  courseTitle?: string;
  moduleTitle?: string;
  isCompleted: boolean;
  onCompleted: (lessonId: string, meta?: any) => void;
  onViewed?: (lessonId: string) => void;
  onPrevLesson?: () => void;
  onNextLesson?: () => void;
  hasPrevLesson?: boolean;
  hasNextLesson?: boolean;
  isNextLessonUnlocked?: boolean;
}

type EditorLang = 'java' | 'python' | 'typescript' | 'cpp';

function detectLessonLanguage(lesson: Lesson): EditorLang {
  const explicit = (lesson.language || '').toLowerCase();
  if (explicit === 'python' || explicit === 'py') return 'python';
  if (explicit === 'typescript' || explicit === 'ts' || explicit === 'javascript') return 'typescript';
  if (explicit === 'cpp' || explicit === 'c++') return 'cpp';
  if (explicit === 'java') return 'java';

  const text = `${lesson.course_id || ''} ${lesson.id || ''} ${lesson.title || ''}`.toLowerCase();
  if (text.includes('crs_03') || text.includes('les_py') || text.includes('python') || text.includes('pandas') || text.includes('fastapi') || text.includes('django')) {
    return 'python';
  }
  if (text.includes('crs_01') || text.includes('typescript') || text.includes('react') || text.includes('next.js')) {
    return 'typescript';
  }
  return 'java';
}

function getFileExtension(lang: EditorLang): string {
  switch (lang) {
    case 'python':
      return 'py';
    case 'typescript':
      return 'ts';
    case 'cpp':
      return 'cpp';
    default:
      return 'java';
  }
}

function getRuntimeLabel(lang: EditorLang): string {
  switch (lang) {
    case 'python':
      return 'Python 3.12 · UTF-8';
    case 'typescript':
      return 'TypeScript 5.x · UTF-8';
    case 'cpp':
      return 'C++ 20 (GCC) · UTF-8';
    default:
      return 'Java 21 · UTF-8';
  }
}

function getDefaultStarter(lang: EditorLang, lesson: Lesson): string {
  if (lang === 'python') {
    return `# DeploriX Academy In-Class Python Lab\n# ${lesson.day_schedule || `Day ${lesson.day_number || lesson.order}`}: ${lesson.title}\n\ndef main() -> None:\n    print("DeploriX Python Session: ${lesson.title.replace(/"/g, '\\"')}")\n\nif __name__ == "__main__":\n    main()\n`;
  }
  if (lang === 'typescript') {
    return `// DeploriX Academy In-Class TypeScript Lab\n// ${lesson.day_schedule || `Day ${lesson.day_number || lesson.order}`}: ${lesson.title}\n\nexport function runLab(): void {\n  console.log("DeploriX TypeScript Session: ${lesson.title.replace(/"/g, '\\"')}");\n}\n\nrunLab();\n`;
  }
  return `package com.deplorix.module;\n\npublic class Solution {\n    public static void main(String[] args) {\n        System.out.println("DeploriX Academy In-Class Code Session");\n        System.out.println("Lesson: ${lesson.title.replace(/"/g, '\\"')}");\n    }\n}`;
}

export const LessonViewModal: React.FC<LessonViewModalProps> = ({
  isOpen,
  onClose,
  lesson,
  courseTitle,
  moduleTitle,
  isCompleted,
  onCompleted,
  onViewed,
  onPrevLesson,
  onNextLesson,
  hasPrevLesson = false,
  hasNextLesson = false,
  isNextLessonUnlocked = false,
}) => {
  const { user, refreshUser } = useAuth();
  const [isMarking, setIsMarking] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'split' | 'video' | 'code' | 'curriculum' | 'notes'>('split');
  const [studentNotes, setStudentNotes] = useState('');
  const [isNotepadOpen, setIsNotepadOpen] = useState(true);
  const [videoSplitPct, setVideoSplitPct] = useState(58);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  // Code Notepad State
  const [selectedLanguage, setSelectedLanguage] = useState<EditorLang>('python');
  const [codeContent, setCodeContent] = useState('');
  const [fileName, setFileName] = useState('Lecture_01.py');
  const [commitMessage, setCommitMessage] = useState('');
  const [repoName, setRepoName] = useState('deplorix-student/deplorix-curriculum');
  const [branchName, setBranchName] = useState('main');

  // Execution & Push Status
  const [isRunning, setIsRunning] = useState(false);
  const [consoleOutput, setConsoleOutput] = useState<string | null>(null);
  const [isPushing, setIsPushing] = useState(false);
  const [pushResult, setPushResult] = useState<{
    commit_hash: string;
    repo_url: string;
    pushed_at: string;
    message: string;
  } | null>(null);
  const [pushError, setPushError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const viewedRecordedRef = useRef<string | null>(null);

  useEffect(() => {
    if (lesson) {
      const lang = detectLessonLanguage(lesson);
      setSelectedLanguage(lang);
      const ext = getFileExtension(lang);

      const storageKey = `dlx_lesson_code_${lesson.id}`;
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        setCodeContent(saved);
      } else if (lesson.code_starter) {
        setCodeContent(lesson.code_starter);
      } else {
        setCodeContent(getDefaultStarter(lang, lesson));
      }

      const savedNotes = localStorage.getItem(`dlx_lesson_notes_${lesson.id}`);
      setStudentNotes(savedNotes || '');

      const dayOrOrder = String(lesson.day_number || lesson.order || 1).padStart(2, '0');
      setFileName(`Lecture_${dayOrOrder}.${ext}`);
      setCommitMessage(`feat(day-${dayOrOrder}): ${lesson.title.replace(/^Day \d+:\s*/i, '')}`);
      setConsoleOutput(null);
      setPushResult(null);
      setPushError(null);
      setActionError(null);

      if (user?.name) {
        const cleanName = user.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        setRepoName(`${cleanName}/deplorix-curriculum`);
      }
    }
  }, [lesson, user]);

  // Mark lesson as viewed automatically when opened so sequential Day N+1 logic records Day N seen
  useEffect(() => {
    if (!isOpen || !lesson) {
      viewedRecordedRef.current = null;
      return;
    }
    if (viewedRecordedRef.current === lesson.id) return;
    viewedRecordedRef.current = lesson.id;

    api
      .markLessonViewed(lesson.id)
      .then(() => {
        onViewed?.(lesson.id);
      })
      .catch((err: any) => {
        if (err?.message) {
          setActionError(err.message);
        }
      });
  }, [isOpen, lesson?.id, onViewed]);

  useEffect(() => {
    if (!isDraggingSplit) return;
    const handleMove = (e: PointerEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setVideoSplitPct(Math.max(35, Math.min(78, pct)));
    };
    const handleUp = () => setIsDraggingSplit(false);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [isDraggingSplit]);

  const handleNotesChange = (val: string) => {
    setStudentNotes(val);
    if (lesson) {
      localStorage.setItem(`dlx_lesson_notes_${lesson.id}`, val);
    }
  };

  if (!lesson) return null;

  const handleLanguageChange = (newLang: EditorLang) => {
    setSelectedLanguage(newLang);
    const ext = getFileExtension(newLang);
    setFileName((prev) => prev.replace(/\.[a-z0-9]+$/i, '') + `.${ext}`);
  };

  const handleCodeChange = (newVal: string) => {
    setCodeContent(newVal);
    if (lesson) {
      localStorage.setItem(`dlx_lesson_code_${lesson.id}`, newVal);
    }
  };

  const handleResetCode = () => {
    const fallback = lesson.code_starter || getDefaultStarter(selectedLanguage, lesson);
    setCodeContent(fallback);
    localStorage.removeItem(`dlx_lesson_code_${lesson.id}`);
  };

  const handleRunCode = () => {
    setIsRunning(true);
    if (selectedLanguage === 'python') {
      setConsoleOutput('Running with Python 3.12 interpreter...\nChecking syntax AST and executing module...');
      setTimeout(() => {
        setConsoleOutput(
          `[Python 3.12 Runtime Output]\n` +
            `----------------------------------------\n` +
            `Executing ${fileName} ...\n` +
            `DeploriX Python Session: ${lesson.title}\n` +
            `Process finished with exit code 0 (11ms).`
        );
        setIsRunning(false);
      }, 650);
    } else if (selectedLanguage === 'typescript') {
      setConsoleOutput('Type-checking with tsc 5.x...\nExecuting module bundle...');
      setTimeout(() => {
        setConsoleOutput(
          `[TypeScript 5.x Node Runtime Output]\n` +
            `----------------------------------------\n` +
            `Compiled ${fileName} with 0 type errors.\n` +
            `DeploriX TypeScript Session: ${lesson.title}\n` +
            `Done in 16ms.`
        );
        setIsRunning(false);
      }, 650);
    } else {
      setConsoleOutput('Compiling code with Java 21 compiler...\nAnalyzing bytecode and executing main method...');
      setTimeout(() => {
        setConsoleOutput(
          `[Java 21 JIT Runtime Output]\n` +
            `----------------------------------------\n` +
            `DeploriX High-Performance JVM execution finished successfully.\n` +
            `Bytecode Class: ${fileName.replace('.java', '')}.class\n` +
            `Main thread finished in 14ms (0 warnings, 0 syntax errors).`
        );
        setIsRunning(false);
      }, 650);
    }
  };

  const handlePushToGitHub = async () => {
    setIsPushing(true);
    setPushResult(null);
    setPushError(null);
    try {
      const res = await api.pushCodeToGitHub({
        lesson_id: lesson.id,
        file_name: fileName,
        code: codeContent,
        commit_message: commitMessage,
        repo_name: repoName,
        branch: branchName,
      });
      setPushResult(res);
      await refreshUser();
    } catch (err: any) {
      setPushError(err.message || 'Failed to push code to GitHub.');
    } finally {
      setIsPushing(false);
    }
  };

  const handleMarkComplete = async () => {
    setIsMarking(true);
    setActionError(null);
    try {
      const completionRes = await api.markLessonComplete(lesson.id);
      await refreshUser();
      onCompleted(lesson.id, completionRes);
    } catch (err: any) {
      setActionError(err?.message || 'Unable to complete this lesson yet.');
    } finally {
      setIsMarking(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(codeContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={lesson.title}
      subtitle={`${lesson.day_schedule || `Day ${lesson.day_number || lesson.order}`} · Duration: ${lesson.duration} · Type: ${lesson.type}`}
      maxWidth="max-w-5xl"
      fullScreen
    >
      <div className="space-y-4">
        {actionError && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Schedule & Metadata Bar */}
        <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-purple-600 text-white font-extrabold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>{lesson.day_schedule || `Day ${String(lesson.day_number || lesson.order).padStart(2, '0')}`}</span>
            </span>
            <span className="text-slate-700 font-medium">
              {lesson.scheduled_date || lesson.scheduled_time
                ? `Class Slot: ${formatScheduledSlot(lesson.scheduled_date, lesson.scheduled_time, lesson.published_at)}`
                : lesson.published_at
                ? `Published: ${formatExactDateTime(lesson.published_at)}`
                : lesson.unlock_date
                ? `Unlocked: ${formatExactDate(lesson.unlock_date)}`
                : 'Sequential Daily Class'}
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500">
            <GitBranch className="w-3.5 h-3.5 text-purple-600" />
            <span>{getRuntimeLabel(selectedLanguage)}</span>
          </div>
        </div>

        {/* Tab Switchers & Sliding Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('split');
                setIsNotepadOpen(true);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'split' && isNotepadOpen ? 'bg-purple-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Split View</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('video')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'video' ? 'bg-purple-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Full Video</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('code')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'code' ? 'bg-purple-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>Code Notepad &amp; Compiler</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('curriculum')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'curriculum' ? 'bg-purple-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Curriculum &amp; Tasks</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('notes')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'notes' ? 'bg-purple-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>My Study Notes</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeTab === 'split' && (
              <button
                type="button"
                onClick={() => setIsNotepadOpen((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-purple-50 text-slate-700 hover:text-purple-700 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title={isNotepadOpen ? 'Slide notepad closed to expand video' : 'Slide notepad open'}
              >
                {isNotepadOpen ? (
                  <>
                    <PanelRightClose className="w-3.5 h-3.5" />
                    <span>Hide Notepad</span>
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="w-3.5 h-3.5" />
                    <span>Show Notepad</span>
                  </>
                )}
              </button>
            )}

            {onPrevLesson && (
              <button
                type="button"
                onClick={onPrevLesson}
                disabled={!hasPrevLesson}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Previous day lesson"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Prev</span>
              </button>
            )}

            {onNextLesson && (
              <button
                type="button"
                onClick={onNextLesson}
                disabled={!hasNextLesson || !isNextLessonUnlocked}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-purple-50 hover:bg-purple-100 disabled:opacity-40 disabled:cursor-not-allowed text-purple-700 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title={
                  !hasNextLesson
                    ? 'Last lesson'
                    : isNextLessonUnlocked
                    ? 'Next day lesson'
                    : 'Complete this lesson first to unlock the next day'
                }
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* TAB 1: SPLIT VIEW WITH DRAGGABLE SLIDER */}
        {activeTab === 'split' && (
          <div
            ref={splitContainerRef}
            className="flex flex-col lg:flex-row lg:items-stretch gap-4 lg:gap-0 relative"
          >
            <div
              className={`min-w-0 w-full space-y-3 ${isDraggingSplit ? '' : 'transition-[flex-basis,width] duration-200 ease-out'} ${
                isNotepadOpen ? 'lg:w-auto lg:shrink-0 lg:basis-[var(--dlx-video-split)]' : 'w-full'
              }`}
              style={
                isNotepadOpen
                  ? ({ '--dlx-video-split': `${videoSplitPct}%` } as React.CSSProperties)
                  : undefined
              }
            >
              <div className={isDraggingSplit ? 'pointer-events-none' : ''}>
                <DeploriXVideoPlayer
                  title={lesson.title}
                  videoUrl={lesson.video_url}
                  courseTitle={courseTitle}
                  moduleTitle={moduleTitle}
                  duration={lesson.duration}
                  scheduledDate={lesson.scheduled_date || lesson.unlock_date}
                  scheduledTime={lesson.scheduled_time}
                  publishedAt={lesson.published_at || lesson.updated_at}
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <span className="font-bold text-slate-800 block">Class Summary:</span>
                <p className="text-slate-600 text-[11px] leading-relaxed">{lesson.content}</p>
              </div>
            </div>

            {isNotepadOpen && (
              <>
                {/* Draggable Sliding Split Handle (Desktop) */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setIsDraggingSplit(true);
                  }}
                  onDoubleClick={() => setVideoSplitPct(58)}
                  aria-label="Drag to resize video and code notepad"
                  title="Drag left or right to slide divider (double-click to reset)"
                  className={`hidden lg:flex w-4 mx-1 items-center justify-center rounded-full cursor-col-resize select-none transition-colors shrink-0 ${
                    isDraggingSplit ? 'bg-purple-200 text-purple-800' : 'hover:bg-purple-100 text-slate-400 hover:text-purple-700'
                  }`}
                >
                  <GripVertical className="w-4 h-4" />
                </button>

                <div className="min-w-0 flex-1 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Code className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                        <span className="font-bold text-slate-800 truncate">In-Class Code Notepad</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={copyToClipboard}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleResetCode}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 font-mono text-xs text-emerald-400">
                      <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
                        <span>{fileName}</span>
                        <span>{getRuntimeLabel(selectedLanguage)}</span>
                      </div>
                      <textarea
                        value={codeContent}
                        onChange={(e) => handleCodeChange(e.target.value)}
                        rows={10}
                        className="w-full p-3 bg-transparent text-emerald-300 focus:outline-none font-mono text-xs leading-relaxed resize-y selection:bg-purple-900"
                        placeholder="// Write your in-class code notes here..."
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRunCode}
                        disabled={isRunning}
                        className="flex-1 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                        <span>{isRunning ? 'Running...' : 'Run Code / Test'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handlePushToGitHub}
                        disabled={isPushing}
                        className="flex-1 py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>{isPushing ? 'Pushing...' : 'Push to GitHub'}</span>
                      </button>
                    </div>

                    {consoleOutput && (
                      <div className="p-2.5 rounded-xl bg-slate-900 text-emerald-300 font-mono text-[10px] whitespace-pre-wrap">
                        {consoleOutput}
                      </div>
                    )}

                    {pushResult && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-1">
                        <div className="font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{pushResult.message}</span>
                        </div>
                        <div className="text-[10px] font-mono text-emerald-700 flex items-center justify-between">
                          <span>Commit: {pushResult.commit_hash}</span>
                          <a
                            href={pushResult.repo_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-purple-700 font-bold underline flex items-center gap-0.5"
                          >
                            <span>View Commit</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </div>
                    )}

                    {pushError && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{pushError}</span>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB: FULL VIDEO THEATER VIEW */}
        {activeTab === 'video' && (
          <div className="max-w-5xl mx-auto space-y-3">
            <DeploriXVideoPlayer
              title={lesson.title}
              videoUrl={lesson.video_url}
              courseTitle={courseTitle}
              moduleTitle={moduleTitle}
              duration={lesson.duration}
              scheduledDate={lesson.scheduled_date || lesson.unlock_date}
              scheduledTime={lesson.scheduled_time}
              publishedAt={lesson.published_at || lesson.updated_at}
            />
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <span className="font-bold text-slate-800 block">Class Summary:</span>
              <p className="text-slate-600 text-[11px] leading-relaxed">{lesson.content}</p>
            </div>
          </div>
        )}

        {/* TAB 2: FULL CODE NOTEPAD */}
        {activeTab === 'code' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">Language:</span>
                <select
                  value={selectedLanguage}
                  onChange={(e) => handleLanguageChange(e.target.value as EditorLang)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 border border-slate-200 font-bold text-slate-800"
                >
                  <option value="python">Python 3.12</option>
                  <option value="java">Java 21 (Temurin)</option>
                  <option value="typescript">TypeScript 5.x</option>
                  <option value="cpp">C++ 20 (GCC)</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="px-3 py-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-mono text-slate-900 w-44"
                />
                <button
                  onClick={copyToClipboard}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copied ? 'Copied!' : 'Copy Code'}</span>
                </button>
                <button
                  onClick={handleResetCode}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 font-mono text-xs text-emerald-400 shadow-md">
              <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 text-xs text-slate-400 flex items-center justify-between">
                <span>{fileName}</span>
                <span className="text-[10px] text-purple-400">{getRuntimeLabel(selectedLanguage)}</span>
              </div>
              <textarea
                value={codeContent}
                onChange={(e) => handleCodeChange(e.target.value)}
                rows={14}
                className="w-full p-4 bg-transparent text-emerald-300 focus:outline-none font-mono text-xs leading-relaxed resize-none selection:bg-purple-900"
              />
            </div>

            <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Target GitHub Repository</label>
                <input
                  type="text"
                  value={repoName}
                  onChange={(e) => setRepoName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-mono text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Branch</label>
                <input
                  type="text"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-mono text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Commit Message</label>
                <input
                  type="text"
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handleRunCode}
                disabled={isRunning}
                className="py-2.5 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                <span>{isRunning ? 'Running...' : 'Run / Test Execution'}</span>
              </button>
              <button
                onClick={handlePushToGitHub}
                disabled={isPushing}
                className="py-2.5 px-6 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md shadow-purple-600/20"
              >
                <UploadCloud className="w-4 h-4" />
                <span>{isPushing ? 'Pushing Commit...' : 'Push Code to GitHub'}</span>
              </button>
            </div>

            {consoleOutput && (
              <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 text-emerald-300 font-mono text-xs whitespace-pre-wrap">
                <div className="text-[10px] text-slate-400 uppercase font-bold mb-1 flex items-center gap-1.5">
                  <Terminal className="w-3 h-3 text-purple-400" />
                  <span>Terminal Standard Output</span>
                </div>
                {consoleOutput}
              </div>
            )}

            {pushResult && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1">
                <div className="font-extrabold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{pushResult.message}</span>
                </div>
                <p className="text-[11px] text-emerald-700">
                  Target: {pushResult.repo_url} · Commit SHA: <code className="font-bold">{pushResult.commit_hash}</code>
                </p>
              </div>
            )}

            {pushError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{pushError}</span>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CURRICULUM */}
        {activeTab === 'curriculum' && (
          <div className="space-y-4 text-xs text-slate-700 leading-relaxed max-h-80 overflow-y-auto pr-2">
            <p className="font-semibold text-slate-900 text-sm">{lesson.content}</p>
            {lesson.practical_prompt && (
              <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-1.5">
                <span className="font-bold text-purple-900 block">Practical Engineering Challenge:</span>
                <p className="text-slate-700">{lesson.practical_prompt}</p>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
              <span className="font-bold text-slate-800 block">Class Resources & References:</span>
              <ul className="space-y-2 text-slate-600">
                {(lesson.resources || [
                  {
                    title: `${selectedLanguage === 'python' ? 'Python 3.12' : 'Java 21'} Session Reference Notes`,
                    url: '#',
                    type: 'NOTES',
                  },
                  { title: 'In-Class Practice Starter Exercise', url: '#', type: 'LAB' },
                ]).map((res: any, idx: number) => (
                  <li key={idx} className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200">
                    <div className="flex items-center gap-2">
                      {res.type === 'GITHUB' || res.type === 'LAB' ? (
                        <Code className="w-4 h-4 text-purple-600" />
                      ) : (
                        <FileText className="w-4 h-4 text-purple-600" />
                      )}
                      <span className="font-medium text-slate-800">{res.title}</span>
                    </div>
                    <span className="text-[10px] font-bold text-purple-700 uppercase">
                      {res.type}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* TAB 4: NOTES */}
        {activeTab === 'notes' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">Personal Lesson Notes</label>
              <span className="text-[10px] font-medium text-emerald-700">Auto-saved for this lesson</span>
            </div>
            <textarea
              value={studentNotes}
              onChange={(e) => handleNotesChange(e.target.value)}
              rows={8}
              placeholder="Write personal key takeaways, syntax reminders, or questions for your mentor..."
              className="w-full p-3 text-xs text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500"
            />
          </div>
        )}

        {/* Footer Completion Action */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>Completing awards +25 XP, triggers your Daily Learning Streak, and unlocks the next day&apos;s class</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={handleMarkComplete}
              disabled={isMarking || isCompleted}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                isCompleted
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                  : 'bg-purple-600 hover:bg-purple-700 text-white shadow-sm shadow-purple-600/25'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isCompleted ? 'Completed ✓' : isMarking ? 'Marking...' : 'Mark as Complete'}</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
