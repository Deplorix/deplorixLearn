import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useNotification } from '../../context/NotificationContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { Course } from '../../types/index.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { DeploriXVideoPlayer } from '../../components/common/DeploriXVideoPlayer.tsx';
import { formatExactDateTime, formatScheduledSlot, getTodayYmd } from '../../utils/dateTime.ts';
import { isSafeEmbedOrVideoUrl, isValidYouTubeUrl } from '../../utils/youtube.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  BookOpen,
  Plus,
  Layers,
  Clock,
  Users,
  ArrowRight,
  Edit,
  Video,
  FileCheck2,
  Trash2,
  CheckCircle2,
  HelpCircle,
  PlayCircle,
  FolderGit2,
  Calendar,
  GripVertical,
} from 'lucide-react';
import { moveLessonToTarget } from '../../utils/lessonOrder.ts';

interface AdminCoursesPageProps {
  onNavigate?: (path: string) => void;
}

export const AdminCoursesPage: React.FC<AdminCoursesPageProps> = ({ onNavigate }) => {
  const { error: notifyError } = useNotification();
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [confirmDeleteCourseId, setConfirmDeleteCourseId] = useState<string | null>(null);
  const [confirmDeleteModuleId, setConfirmDeleteModuleId] = useState<string | null>(null);
  const [confirmDeleteLessonId, setConfirmDeleteLessonId] = useState<string | null>(null);

  // Create Course Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('16 Weeks');
  const [level, setLevel] = useState('Starter / Advanced');
  const [fee, setFee] = useState('4200');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit Course Modal
  const [selectedCourseForEdit, setSelectedCourseForEdit] = useState<Course | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editFee, setEditFee] = useState('');
  const [editLevel, setEditLevel] = useState('');
  const [editStatus, setEditStatus] = useState<any>('PUBLISHED');
  const [isSavingCourse, setIsSavingCourse] = useState(false);

  // Manage Curriculum Modal
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
  const [curriculumData, setCurriculumData] = useState<{
    course: Course;
    modules: any[];
    lessons: any[];
    quizzes: any[];
  } | null>(null);
  const [isCurriculumLoading, setIsCurriculumLoading] = useState(false);
  const [draggedLessonId, setDraggedLessonId] = useState<string | null>(null);
  const [isReorderingModuleId, setIsReorderingModuleId] = useState<string | null>(null);

  // Module Modal (Add / Edit)
  const [isModuleModalOpen, setIsModuleModalOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<any | null>(null);
  const [moduleTitle, setModuleTitle] = useState('');
  const [moduleDesc, setModuleDesc] = useState('');
  const [moduleOrder, setModuleOrder] = useState('1');
  const [moduleObjectives, setModuleObjectives] = useState('');
  const [isSavingModule, setIsSavingModule] = useState(false);

  // Lesson Modal (Add / Edit)
  const [isLessonModalOpen, setIsLessonModalOpen] = useState(false);
  const [targetModuleId, setTargetModuleId] = useState<string>('');
  const [editingLesson, setEditingLesson] = useState<any | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonDuration, setLessonDuration] = useState('45 mins');
  const [lessonType, setLessonType] = useState('VIDEO');
  const [lessonVideoUrl, setLessonVideoUrl] = useState('');
  const [lessonContent, setLessonContent] = useState('');
  const [lessonOrder, setLessonOrder] = useState('1');
  const [lessonScheduledDate, setLessonScheduledDate] = useState(getTodayYmd());
  const [lessonScheduledTime, setLessonScheduledTime] = useState('19:00');
  const [isSavingLesson, setIsSavingLesson] = useState(false);

  // Quiz Modal (Edit Module Quiz)
  const [isQuizModalOpen, setIsQuizModalOpen] = useState(false);
  const [targetQuizModule, setTargetQuizModule] = useState<any | null>(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizPassingScore, setQuizPassingScore] = useState('70');
  const [quizQuestion1, setQuizQuestion1] = useState('');
  const [quizOpt1A, setQuizOpt1A] = useState('');
  const [quizOpt1B, setQuizOpt1B] = useState('');
  const [quizOpt1C, setQuizOpt1C] = useState('');
  const [quizOpt1D, setQuizOpt1D] = useState('');
  const [quizCorrect1, setQuizCorrect1] = useState('0');
  const [existingQuizQuestions, setExistingQuizQuestions] = useState<any[]>([]);
  const [isSavingQuiz, setIsSavingQuiz] = useState(false);

  // Toast feedback
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchCourses();
  }, []);

  useRealtimeRefresh(() => {
    fetchCourses();
  }, ['COURSE']);

  const showToast = (msg: string) => {
    setFeedbackNotice(msg);
    setTimeout(() => setFeedbackNotice(null), 3500);
  };

  const fetchCourses = async () => {
    setIsLoading(true);
    try {
      const data = await api.getCourses();
      setCourses(data);
    } catch (err: any) {
      console.error(err);
      notifyError(err?.message || 'Failed to load courses.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCurriculum = async (courseId: string) => {
    setActiveCourseId(courseId);
    setIsCurriculumLoading(true);
    try {
      const data = await api.getCourseById(courseId);
      setCurriculumData(data);
    } catch (err: any) {
      console.error(err);
      notifyError(err?.message || 'Failed to load course curriculum.');
    } finally {
      setIsCurriculumLoading(false);
    }
  };

  const refreshCurriculum = async () => {
    if (!activeCourseId) return;
    try {
      const data = await api.getCourseById(activeCourseId);
      setCurriculumData(data);
      await fetchCourses();
    } catch (err: any) {
      console.error(err);
      notifyError(err?.message || 'Failed to refresh curriculum.');
    }
  };

  const handleLessonDrop = async (
    event: React.DragEvent<HTMLDivElement>,
    moduleId: string,
    targetLessonId: string,
    moduleLessons: any[]
  ) => {
    event.preventDefault();
    const movingLessonId = event.dataTransfer.getData('text/plain') || draggedLessonId;
    setDraggedLessonId(null);
    if (!movingLessonId || isReorderingModuleId) return;

    const reorderedLessons = moveLessonToTarget(moduleLessons, movingLessonId, targetLessonId);
    if (reorderedLessons === moduleLessons) return;

    setIsReorderingModuleId(moduleId);
    try {
      await api.reorderModuleLessons(moduleId, reorderedLessons.map((lesson) => lesson.id));
      showToast('Lesson order saved. The first video is now Day 1.');
      await refreshCurriculum();
    } catch (err: any) {
      console.error(err);
      notifyError(err?.message || 'Failed to save the new lesson order.');
    } finally {
      setIsReorderingModuleId(null);
    }
  };

  // Create Course
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSubmitting(true);
    try {
      await api.createCourse({
        title: title.trim(),
        description: description.trim(),
        duration,
        level,
        fee: Number(fee),
      });
      await fetchCourses();
      setIsCreateModalOpen(false);
      setTitle('');
      setDescription('');
      showToast('New course created and published successfully!');
    } catch (err: any) {
      console.error(err);
      notifyError(err?.message || 'Failed to create course.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Edit Course
  const handleOpenEditCourse = (course: Course) => {
    setSelectedCourseForEdit(course);
    setEditTitle(course.title);
    setEditDesc(course.description);
    setEditDuration(course.duration);
    setEditFee(String(course.fee || 4200));
    setEditLevel(course.level);
    setEditStatus(course.status);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseForEdit) return;

    setIsSavingCourse(true);
    try {
      await api.updateCourse(selectedCourseForEdit.id, {
        title: editTitle.trim(),
        description: editDesc.trim(),
        duration: editDuration.trim(),
        fee: Number(editFee),
        level: editLevel,
        status: editStatus,
      });
      await fetchCourses();
      if (curriculumData && curriculumData.course.id === selectedCourseForEdit.id) {
        await refreshCurriculum();
      }
      setSelectedCourseForEdit(null);
      showToast('Course details updated successfully!');
    } catch (err: any) {
      console.error(err);
      notifyError(err?.message || 'Failed to save course changes.');
    } finally {
      setIsSavingCourse(false);
    }
  };

  const [isDeletingCourse, setIsDeletingCourse] = useState(false);
  const handleDeleteCourse = async (courseId: string, courseTitle: string) => {
    if (confirmDeleteCourseId !== courseId) {
      setConfirmDeleteCourseId(courseId);
      showToast(`Click delete again to confirm removing "${courseTitle}".`);
      return;
    }
    setIsDeletingCourse(true);
    try {
      await api.deleteCourse(courseId);
      if (activeCourseId === courseId) {
        setActiveCourseId(null);
        setCurriculumData(null);
      }
      setConfirmDeleteCourseId(null);
      setSelectedCourseForEdit(null);
      await fetchCourses();
      showToast(`Course "${courseTitle}" deleted successfully.`);
    } catch (err: any) {
      console.error('Failed to delete course:', err);
      notifyError(err.message || 'Failed to delete course.');
    } finally {
      setIsDeletingCourse(false);
    }
  };

  // Module Add/Edit
  const handleOpenAddModule = () => {
    setEditingModule(null);
    setModuleTitle('');
    setModuleDesc('');
    setModuleOrder(String((curriculumData?.modules.length || 0) + 1));
    setModuleObjectives('');
    setIsModuleModalOpen(true);
  };

  const handleOpenEditModule = (mod: any) => {
    setEditingModule(mod);
    setModuleTitle(mod.title);
    setModuleDesc(mod.description);
    setModuleOrder(String(mod.order));
    setModuleObjectives((mod.objectives || []).join('\n'));
    setIsModuleModalOpen(true);
  };

  const handleSaveModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourseId) return;

    setIsSavingModule(true);
    try {
      const objectivesList = moduleObjectives.split('\n').map(s => s.trim()).filter(Boolean);
      if (editingModule) {
        await api.updateModule(editingModule.id, {
          title: moduleTitle.trim(),
          description: moduleDesc.trim(),
          order: Number(moduleOrder),
          objectives: objectivesList,
        });
        showToast('Module updated successfully!');
      } else {
        await api.addCourseModule(activeCourseId, {
          title: moduleTitle.trim(),
          description: moduleDesc.trim(),
          order: Number(moduleOrder),
          objectives: objectivesList,
        });
        showToast('New module added to course!');
      }
      setIsModuleModalOpen(false);
      await refreshCurriculum();
    } catch (err: any) {
      console.error(err);
      notifyError(err?.message || 'Failed to save module changes.');
    } finally {
      setIsSavingModule(false);
    }
  };

  const handleDeleteModule = async (modId: string) => {
    if (confirmDeleteModuleId !== modId) {
      setConfirmDeleteModuleId(modId);
      showToast('Click delete module again to confirm removal.');
      return;
    }
    try {
      await api.deleteModule(modId);
      setConfirmDeleteModuleId(null);
      showToast('Module removed.');
      await refreshCurriculum();
    } catch (err: any) {
      console.error(err);
      notifyError(err.message || 'Failed to delete module.');
    }
  };

  // Lesson Add/Edit
  const handleOpenAddLesson = (modId: string) => {
    setTargetModuleId(modId);
    setEditingLesson(null);
    setLessonTitle('');
    setLessonDuration('45 mins');
    setLessonType('VIDEO');
    setLessonVideoUrl('');
    setLessonContent('');
    setLessonScheduledDate(getTodayYmd());
    setLessonScheduledTime('19:00');
    const modLessons = curriculumData?.lessons.filter(l => l.module_id === modId) || [];
    setLessonOrder(String(modLessons.length + 1));
    setIsLessonModalOpen(true);
  };

  const handleOpenEditLesson = (lesson: any) => {
    setTargetModuleId(lesson.module_id);
    setEditingLesson(lesson);
    setLessonTitle(lesson.title);
    setLessonDuration(lesson.duration || '45 mins');
    setLessonType(lesson.type || 'VIDEO');
    setLessonVideoUrl(lesson.video_url || '');
    setLessonContent(lesson.content || '');
    setLessonOrder(String(lesson.order || 1));
    setLessonScheduledDate(lesson.scheduled_date || lesson.unlock_date || getTodayYmd());
    setLessonScheduledTime(/^\d{2}:\d{2}/.test(lesson.scheduled_time || '') ? lesson.scheduled_time.slice(0, 5) : '19:00');
    setIsLessonModalOpen(true);
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetModuleId) return;

    const trimmedVideo = lessonVideoUrl.trim();
    if (trimmedVideo && !isSafeEmbedOrVideoUrl(trimmedVideo)) {
      notifyError('Enter a valid Google Drive link, YouTube link, or Vimeo/MP4 URL.');
      return;
    }

    setIsSavingLesson(true);
    try {
      const payload = {
        title: lessonTitle.trim(),
        duration: lessonDuration.trim(),
        type: lessonType,
        video_url: trimmedVideo,
        content: lessonContent.trim(),
        order: Number(lessonOrder),
        scheduled_date: lessonScheduledDate || undefined,
        scheduled_time: lessonScheduledTime || undefined,
      };
      if (editingLesson) {
        await api.updateLesson(editingLesson.id, payload);
        showToast('Lesson video & exact class timing updated!');
      } else {
        await api.addModuleLesson(targetModuleId, payload);
        showToast('Lesson video published to module!');
      }
      setIsLessonModalOpen(false);
      await refreshCurriculum();
    } catch (err: any) {
      console.error(err);
      notifyError(err?.message || 'Failed to save lesson changes.');
    } finally {
      setIsSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (lessonId: string) => {
    if (confirmDeleteLessonId !== lessonId) {
      setConfirmDeleteLessonId(lessonId);
      showToast('Click delete lesson again to confirm removal.');
      return;
    }
    try {
      await api.deleteLesson(lessonId);
      setConfirmDeleteLessonId(null);
      showToast('Lesson deleted.');
      await refreshCurriculum();
    } catch (err: any) {
      console.error(err);
      notifyError(err.message || 'Failed to delete lesson.');
    }
  };

  // Quiz Add/Edit
  const handleOpenEditQuiz = (mod: any) => {
    setTargetQuizModule(mod);
    const existingQuiz = curriculumData?.quizzes.find(q => q.module_id === mod.id || q.id === mod.quiz_id);
    setQuizTitle(existingQuiz?.title || `${mod.title} Assessment Quiz`);
    setQuizPassingScore(String(existingQuiz?.passing_score || 70));
    const qs = Array.isArray(existingQuiz?.questions) ? existingQuiz.questions : [];
    setExistingQuizQuestions(qs);
    const firstQ = qs[0];
    setQuizQuestion1(firstQ?.question || `What is the core principle taught in ${mod.title}?`);
    setQuizOpt1A(firstQ?.options?.[0] || 'Modular encapsulation and high cohesion');
    setQuizOpt1B(firstQ?.options?.[1] || 'Monolithic tightly coupled dependencies');
    setQuizOpt1C(firstQ?.options?.[2] || 'Unvalidated external side-effects');
    setQuizOpt1D(firstQ?.options?.[3] || 'Synchronous blocking execution loops');
    setQuizCorrect1(String(firstQ?.correctAnswers?.[0] || 0));
    setIsQuizModalOpen(true);
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetQuizModule) return;

    setIsSavingQuiz(true);
    try {
      const updatedFirstQuestion = {
        id: existingQuizQuestions[0]?.id || ('q_' + targetQuizModule.id + '_01'),
        question: quizQuestion1.trim(),
        options: [quizOpt1A, quizOpt1B, quizOpt1C, quizOpt1D].filter(Boolean),
        correctAnswers: [Number(quizCorrect1)],
        explanation: existingQuizQuestions[0]?.explanation || 'Concept verified per official academic curriculum.',
      };
      const mergedQuestions = [updatedFirstQuestion, ...existingQuizQuestions.slice(1)];

      await api.updateModuleQuiz(targetQuizModule.id, {
        title: quizTitle.trim(),
        passing_score: Number(quizPassingScore),
        questions: mergedQuestions,
      });
      showToast('Quiz questions updated successfully!');
      setIsQuizModalOpen(false);
      await refreshCurriculum();
    } catch (err: any) {
      console.error(err);
      notifyError(err?.message || 'Failed to save quiz settings.');
    } finally {
      setIsSavingQuiz(false);
    }
  };

  if (isLoading && courses.length === 0) {
    return (
      <LoadingProgressScreen
        title="Loading Academic Curriculums"
        subtitle="Syncing course tracks, modules, Drive/YouTube classes & quizzes..."
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Notification */}
      {feedbackNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-xs flex items-center justify-between shadow-xs animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedbackNotice}</span>
          </div>
          <button
            onClick={() => setFeedbackNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Curriculum & LMS Control Center</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Academic Courses, Videos & Modules
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Author and configure all 5 core engineering programs, video lectures, modules, and quizzes.
          </p>
        </div>

        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-xs flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Course</span>
        </button>
      </div>

      {/* Courses Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {courses.map((course) => {
          const isSelected = activeCourseId === course.id;
          return (
            <div
              key={course.id}
              className={`bg-white rounded-3xl p-6 shadow-sm border transition-all flex flex-col justify-between ${
                isSelected ? 'border-purple-600 ring-2 ring-purple-600/20 shadow-md' : 'border-slate-100 hover:border-purple-200'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <StatusBadge status={course.status} />
                  <span className="font-extrabold text-slate-900 text-sm">
                    ₹{course.fee?.toLocaleString()}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-extrabold text-slate-900 line-clamp-1">
                    {course.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                    {course.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 font-medium pt-1">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-purple-600" />
                    {course.duration}
                  </span>
                  <span>·</span>
                  <span className="flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-purple-600" />
                    {course.modules_count ?? 0} Modules
                  </span>
                  <span>·</span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-purple-600" />
                    {course.total_enrolled ?? 0} Enrolled
                  </span>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleOpenEditCourse(course)}
                    className="p-2 rounded-xl text-slate-600 hover:text-purple-700 hover:bg-purple-50 transition-colors flex items-center gap-1 text-xs font-bold"
                    title="Edit course metadata & fee"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Edit Info</span>
                  </button>

                  <button
                    onClick={() => handleDeleteCourse(course.id, course.title)}
                    disabled={isDeletingCourse}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Delete Course"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate(`/admin/materials?courseId=${course.id}`)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      title="Upload materials strictly for this course"
                    >
                      <FolderGit2 className="w-3.5 h-3.5 text-purple-600" />
                      <span>Materials</span>
                    </button>
                  )}

                  <button
                    onClick={() => handleOpenCurriculum(course.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>{isSelected ? 'Curriculum Open' : 'Manage Curriculum'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* CURRICULUM MANAGEMENT PANEL */}
      {activeCourseId && curriculumData && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-purple-200/80 space-y-6 animate-in fade-in">
          {/* Header of Active Curriculum */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider block">
                Editing Curriculum &amp; In-App YouTube Lessons
              </span>
              <h2 className="text-xl font-extrabold text-slate-900">
                {curriculumData.course.title}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {curriculumData.modules.length} Modules · {curriculumData.lessons.length} Lessons &amp; Video Lectures
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate(`/admin/materials?courseId=${activeCourseId}`)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FolderGit2 className="w-3.5 h-3.5" />
                  <span>Course Materials</span>
                </button>
              )}
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/classes')}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Video className="w-3.5 h-3.5 text-purple-600" />
                  <span>Schedule Class Video</span>
                </button>
              )}
              <button
                onClick={handleOpenAddModule}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Module</span>
              </button>
              <button
                onClick={() => setActiveCourseId(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                Close Editor
              </button>
            </div>
          </div>

          {/* Modules List */}
          <div className="space-y-4">
            {curriculumData.modules.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No modules authored yet. Click "Add Module" above to start building the curriculum.
              </div>
            ) : (
              curriculumData.modules.map((mod: any, idx: number) => {
                const modLessons = curriculumData.lessons
                  .filter((l: any) => l.module_id === mod.id)
                  .sort((a: any, b: any) =>
                    (a.day_number || a.order || 0) - (b.day_number || b.order || 0) ||
                    (a.order || 0) - (b.order || 0)
                  );
                const modQuiz = curriculumData.quizzes.find((q: any) => q.module_id === mod.id || q.id === mod.quiz_id);

                return (
                  <div
                    key={mod.id}
                    className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4"
                  >
                    {/* Module Header Bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-xl bg-purple-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <h4 className="text-sm font-extrabold text-slate-900">{mod.title}</h4>
                          <p className="text-xs text-slate-500 line-clamp-1">{mod.description}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleOpenAddLesson(mod.id)}
                          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-purple-700 text-xs font-bold flex items-center gap-1 shadow-2xs cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 text-purple-600" />
                          <span>Add Lesson / Video</span>
                        </button>
                        <button
                          onClick={() => handleOpenEditQuiz(mod)}
                          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-purple-700 text-xs font-bold flex items-center gap-1 shadow-2xs cursor-pointer"
                        >
                          <HelpCircle className="w-3.5 h-3.5 text-amber-500" />
                          <span>{modQuiz ? 'Edit Quiz' : 'Add Quiz'}</span>
                        </button>
                        <button
                          onClick={() => handleOpenEditModule(mod)}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-purple-600 hover:bg-white"
                          title="Edit Module Details"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteModule(mod.id)}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-white"
                          title="Delete Module"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Lessons & Videos inside this module */}
                    <div className="space-y-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Lessons & Video Lectures ({modLessons.length})
                      </span>
                      {modLessons.length > 1 && (
                        <p className="text-[10px] text-slate-500">
                          Drag lessons within this module to set the Day 1, Day 2, and following video order.
                        </p>
                      )}

                      {modLessons.length === 0 ? (
                        <p className="text-xs text-slate-400 italic py-2">
                          No lessons added yet. Click "+ Add Lesson / Video".
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {modLessons.map((les: any, lessonIndex: number) => (
                            <div
                              key={les.id}
                              draggable={!isReorderingModuleId}
                              onDragStart={(event) => {
                                event.dataTransfer.effectAllowed = 'move';
                                event.dataTransfer.setData('text/plain', les.id);
                                setDraggedLessonId(les.id);
                              }}
                              onDragOver={(event) => {
                                event.preventDefault();
                                event.dataTransfer.dropEffect = 'move';
                              }}
                              onDrop={(event) => handleLessonDrop(event, mod.id, les.id, modLessons)}
                              onDragEnd={() => setDraggedLessonId(null)}
                              aria-label={`Day ${lessonIndex + 1}: ${les.title}. Drag to reorder within this module.`}
                              className={`p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-3 shadow-2xs hover:border-purple-200 transition-all ${
                                draggedLessonId === les.id ? 'opacity-50' : ''
                              } ${isReorderingModuleId ? 'cursor-wait' : 'cursor-grab active:cursor-grabbing'}`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <GripVertical className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                                <div className="p-2 rounded-lg bg-purple-50 text-purple-700 shrink-0">
                                  {les.type === 'VIDEO' ? (
                                    <Video className="w-3.5 h-3.5" />
                                  ) : (
                                    <FileCheck2 className="w-3.5 h-3.5" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <h5 className="text-xs font-bold text-slate-800 truncate">
                                    {les.title}
                                  </h5>
                                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 font-medium tabular-nums">
                                    <span className="font-bold text-slate-700">Day {String(lessonIndex + 1).padStart(2, '0')}</span>
                                    <span>·</span>
                                    <span>{les.duration || '45 mins'}</span>
                                    <span>·</span>
                                    <span className="uppercase text-purple-600 font-bold">{les.type}</span>
                                    {(les.scheduled_date || les.published_at) && (
                                      <>
                                        <span>·</span>
                                        <span className="inline-flex items-center gap-0.5">
                                          <Calendar className="w-3 h-3 text-purple-500" />
                                          {les.scheduled_date
                                            ? formatScheduledSlot(les.scheduled_date, les.scheduled_time, les.published_at)
                                            : formatExactDateTime(les.published_at)}
                                        </span>
                                      </>
                                    )}
                                    {les.video_url && (
                                      <>
                                        <span>·</span>
                                        <span className="text-emerald-600 font-bold flex items-center gap-0.5">
                                          <PlayCircle className="w-3 h-3" />
                                          In-App Video Linked
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => handleOpenEditLesson(les)}
                                  className="p-1 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-slate-50"
                                  title="Edit Lesson & Video URL"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteLesson(les.id)}
                                  className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-50"
                                  title="Delete Lesson"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* CREATE COURSE MODAL */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Author New Program"
        subtitle="Configure title, fee, and instructional duration."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Course Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="e.g. Distributed Cloud Systems Engineering"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Outline learning outcomes, technology stack, and objectives..."
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Duration</label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="16 Weeks"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Standard Fee (₹)</label>
              <input
                type="number"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Level</label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
            >
              <option value="Basic / Starter">Basic / Starter (~₹3,200)</option>
              <option value="Starter / Advanced">Medium / Starter (~₹4,200)</option>
              <option value="Professional Immersion">Advanced / Pro (~₹5,000)</option>
            </select>
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl"
            >
              {isSubmitting ? 'Creating...' : 'Publish Course'}
            </button>
          </div>
        </form>
      </Modal>

      {/* EDIT COURSE MODAL */}
      {selectedCourseForEdit && (
        <Modal
          isOpen={!!selectedCourseForEdit}
          onClose={() => setSelectedCourseForEdit(null)}
          title={`Edit Course: ${selectedCourseForEdit.title}`}
          subtitle="Modify pricing, duration, and course description."
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveCourse} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Course Title</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
                className="w-full px-3 py-2 text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-bold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={3}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Duration</label>
                <input
                  type="text"
                  value={editDuration}
                  onChange={(e) => setEditDuration(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tuition Fee (₹)</label>
                <input
                  type="number"
                  value={editFee}
                  onChange={(e) => setEditFee(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Level</label>
                <input
                  type="text"
                  value={editLevel}
                  onChange={(e) => setEditLevel(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full px-3 py-2 text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-semibold"
                >
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>
            </div>

            {/* Danger Zone: Delete Course */}
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
              <div>
                <span className="font-bold text-rose-900 block">Delete Entire Course</span>
                <span className="text-[11px] text-rose-600">Permanently remove curriculum and lessons</span>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteCourse(selectedCourseForEdit.id, selectedCourseForEdit.title)}
                disabled={isDeletingCourse}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingCourse ? 'Deleting...' : 'Delete'}</span>
              </button>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedCourseForEdit(null)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingCourse}
                className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs"
              >
                {isSavingCourse ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ADD / EDIT MODULE MODAL */}
      <Modal
        isOpen={isModuleModalOpen}
        onClose={() => setIsModuleModalOpen(false)}
        title={editingModule ? `Edit Module: ${editingModule.title}` : 'Add Course Module'}
        subtitle="Define module sequence, title, and key learning objectives."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveModule} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Module Title</label>
            <input
              type="text"
              value={moduleTitle}
              onChange={(e) => setModuleTitle(e.target.value)}
              required
              placeholder="e.g. Distributed Caching & Redis Pipelines"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-bold"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Sequence Order Number</label>
            <input
              type="number"
              value={moduleOrder}
              onChange={(e) => setModuleOrder(e.target.value)}
              required
              className="w-full px-3 py-2 text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              value={moduleDesc}
              onChange={(e) => setModuleDesc(e.target.value)}
              rows={2}
              placeholder="Overview of syllabus covered in this module..."
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Learning Objectives (One per line)
            </label>
            <textarea
              value={moduleObjectives}
              onChange={(e) => setModuleObjectives(e.target.value)}
              rows={3}
              placeholder="Master Redis data structures&#10;Implement write-through caching&#10;Optimize query latency"
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-mono text-[11px]"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsModuleModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingModule}
              className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl"
            >
              {isSavingModule ? 'Saving...' : 'Save Module'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ADD / EDIT LESSON & VIDEO MODAL */}
      <Modal
        isOpen={isLessonModalOpen}
        onClose={() => setIsLessonModalOpen(false)}
        title={editingLesson ? `Edit Lesson: ${editingLesson.title}` : 'Add Lesson / Video Lecture'}
        subtitle="Attach a Google Drive or YouTube link to play strictly inside the DeploriX Classroom with exact schedule date & time."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveLesson} className="admin-course-lesson-form space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Lesson Title</label>
            <input
              type="text"
              value={lessonTitle}
              onChange={(e) => setLessonTitle(e.target.value)}
              required
              placeholder="e.g. Asynchronous Event Loops & Concurrency"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-bold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Lesson Type</label>
              <select
                value={lessonType}
                onChange={(e) => setLessonType(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-semibold"
              >
                <option value="VIDEO">VIDEO (Lecture)</option>
                <option value="PRACTICAL">PRACTICAL (Hands-on)</option>
                <option value="ASSIGNMENT">ASSIGNMENT</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Duration</label>
              <input
                type="text"
                value={lessonDuration}
                onChange={(e) => setLessonDuration(e.target.value)}
                placeholder="50 mins"
                className="w-full px-3 py-2 text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Exact Class Date</label>
              <input
                type="date"
                value={lessonScheduledDate}
                onChange={(e) => setLessonScheduledDate(e.target.value)}
                className="w-full px-3 py-2 text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Exact Class Time</label>
              <input
                type="time"
                value={lessonScheduledTime}
                onChange={(e) => setLessonScheduledTime(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Google Drive / YouTube Video URL (Plays Strictly In-App)
            </label>
            <input
              type="url"
              value={lessonVideoUrl}
              onChange={(e) => setLessonVideoUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/.../view or https://www.youtube.com/watch?v=..."
              className="w-full px-3 py-2 text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-mono text-[11px]"
            />
            {lessonVideoUrl.trim() && isSafeEmbedOrVideoUrl(lessonVideoUrl) && (
              <div className="mt-2">
                <DeploriXVideoPlayer
                  title={lessonTitle || 'DeploriX Lesson Preview'}
                  videoUrl={lessonVideoUrl}
                  courseTitle={curriculumData?.course.title}
                  scheduledDate={lessonScheduledDate}
                  scheduledTime={lessonScheduledTime}
                  compact
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Lesson Notes &amp; Material</label>
            <textarea
              value={lessonContent}
              onChange={(e) => setLessonContent(e.target.value)}
              rows={3}
              placeholder="Summary of code snippets, repository links, or guidance..."
              className="w-full p-2.5 text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none text-[11px]"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsLessonModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingLesson}
              className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs cursor-pointer"
            >
              {isSavingLesson ? 'Saving...' : 'Save Lesson & Video'}
            </button>
          </div>
        </form>
      </Modal>

      {/* EDIT MODULE QUIZ MODAL */}
      <Modal
        isOpen={isQuizModalOpen}
        onClose={() => setIsQuizModalOpen(false)}
        title={targetQuizModule ? `Configure Quiz: ${targetQuizModule.title}` : 'Configure Quiz'}
        subtitle="Manage assessment questions, options, and passing score threshold."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveQuiz} className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Quiz Title</label>
              <input
                type="text"
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                required
                className="w-full px-3 py-2 text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Pass Score (%)</label>
              <input
                type="number"
                min="50"
                max="100"
                value={quizPassingScore}
                onChange={(e) => setQuizPassingScore(e.target.value)}
                required
                className="w-full px-3 py-2 text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-bold"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-100 space-y-2">
            <span className="text-[10px] font-bold text-purple-700 uppercase">Assessment Question #1</span>
            <input
              type="text"
              value={quizQuestion1}
              onChange={(e) => setQuizQuestion1(e.target.value)}
              required
              placeholder="Enter question statement..."
              className="w-full px-3 py-2 text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-white border border-slate-200 rounded-xl focus:outline-none font-semibold text-xs"
            />

            <div className="space-y-1.5 pt-1">
              <label className="block font-semibold text-slate-600 text-[11px]">Options:</label>
              <div className="grid grid-cols-1 gap-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctOpt"
                    checked={quizCorrect1 === '0'}
                    onChange={() => setQuizCorrect1('0')}
                  />
                  <input
                    type="text"
                    value={quizOpt1A}
                    onChange={(e) => setQuizOpt1A(e.target.value)}
                    placeholder="Option A"
                    required
                    className="flex-1 px-2.5 py-1.5 text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctOpt"
                    checked={quizCorrect1 === '1'}
                    onChange={() => setQuizCorrect1('1')}
                  />
                  <input
                    type="text"
                    value={quizOpt1B}
                    onChange={(e) => setQuizOpt1B(e.target.value)}
                    placeholder="Option B"
                    required
                    className="flex-1 px-2.5 py-1.5 text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctOpt"
                    checked={quizCorrect1 === '2'}
                    onChange={() => setQuizCorrect1('2')}
                  />
                  <input
                    type="text"
                    value={quizOpt1C}
                    onChange={(e) => setQuizOpt1C(e.target.value)}
                    placeholder="Option C"
                    className="flex-1 px-2.5 py-1.5 text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctOpt"
                    checked={quizCorrect1 === '3'}
                    onChange={() => setQuizCorrect1('3')}
                  />
                  <input
                    type="text"
                    value={quizOpt1D}
                    onChange={(e) => setQuizOpt1D(e.target.value)}
                    placeholder="Option D"
                    className="flex-1 px-2.5 py-1.5 text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>
              <span className="text-[10px] text-slate-400">Radio button indicates the correct answer.</span>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsQuizModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingQuiz}
              className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs"
            >
              {isSavingQuiz ? 'Saving...' : 'Save Quiz Settings'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
