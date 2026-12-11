import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNotification } from '../../context/NotificationContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { api } from '../../services/api.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { CircularProgress } from '../../components/common/CircularProgress.tsx';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { SocialMonitorWidget } from '../../components/SocialMonitorWidget.tsx';
import { AttendanceSessionTracker } from '../../components/AttendanceSessionTracker.tsx';
import { MentorProfileModal } from '../../components/MentorProfileModal.tsx';
import { AttendanceRequestModal } from '../../components/AttendanceRequestModal.tsx';
import { RealtimeActivityStreamWidget } from '../../components/dashboard/RealtimeActivityStreamWidget.tsx';
import { StudentProgressDashboard } from '../../components/dashboard/StudentProgressDashboard.tsx';
import { LearningPathRoadmap } from '../../components/dashboard/LearningPathRoadmap.tsx';
import { SmartScheduler } from '../../components/dashboard/SmartScheduler.tsx';
import { DailyGoalsWidget } from '../../components/dashboard/DailyGoalsWidget.tsx';
import { LessonViewModal } from './LessonViewModal.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { DeploriXVideoPlayer } from '../../components/common/DeploriXVideoPlayer.tsx';
import { formatExactDate, formatScheduledSlot } from '../../utils/dateTime.ts';
import { fallbackStudentDashboard } from '../../data/fallbackData.ts';
import { DeploriXQRCode } from '../../components/common/DeploriXQRCode.tsx';
import {
  generateAndDownloadStudentIdCardPdf,
  generateAndDownloadInvoicePdf,
} from '../../utils/deplorixPdfBrandKit.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ArrowRight,
  Video,
  MessageSquare,
  Sparkles,
  Flame,
  Layers,
  FileCheck2,
  HelpCircle,
  CalendarCheck,
  FileText,
  TrendingUp,
  LayoutDashboard,
  Download,
  Code2,
  Terminal,
  Palette,
  Megaphone,
  BarChart3,
  Globe,
  Cpu,
  PenTool,
  Target,
  PlayCircle,
  Clock,
  Copy,
  Check,
  ExternalLink,
  Award,
  Briefcase,
} from 'lucide-react';

interface StudentDashboardProps {
  onNavigate: (path: string) => void;
  onOpenQuizModal?: (quizId: string) => void;
}

type CourseTrackKey = 'PYTHON' | 'JAVA' | 'UIUX' | 'MARKETING';

interface CourseWorkspaceMeta {
  key: CourseTrackKey;
  label: string;
  tagline: string;
  badgeClass: string;
  accentGradient: string;
  icon: React.ReactNode;
  pillars: { title: string; subtitle: string; route: string }[];
  isCodingTrack: boolean;
  deliverableCardTitle: string;
  deliverableCardSubtitle: string;
  deliverableItems: { label: string; detail: string; route: string }[];
}

function resolveCourseTrack(courseId?: string, courseTitle?: string): CourseTrackKey {
  const id = (courseId || '').toLowerCase();
  const title = (courseTitle || '').toLowerCase();
  if (id === 'crs_03' || title.includes('python') || title.includes('data science')) {
    return 'PYTHON';
  }
  if (id === 'crs_06' || title.includes('ui/ux') || title.includes('uiux') || title.includes('design')) {
    return 'UIUX';
  }
  if (id === 'crs_04' || title.includes('marketing') || title.includes('growth')) {
    return 'MARKETING';
  }
  return 'JAVA';
}

function getCourseWorkspaceMeta(track: CourseTrackKey): CourseWorkspaceMeta {
  switch (track) {
    case 'PYTHON':
      return {
        key: 'PYTHON',
        label: 'Python & Data Engineering Workspace',
        tagline: 'Python Core, Async FastAPI, Pandas Pipelines & Applied Machine Learning',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
        accentGradient: 'from-sky-600/10 via-indigo-500/5 to-transparent',
        icon: <Terminal className="w-4 h-4 text-sky-600" />,
        pillars: [
          { title: 'Python Coding Arena', subtitle: 'Daily DSA & algorithmic drills', route: '/student/leetcode' },
          { title: 'Data & API Labs', subtitle: 'FastAPI, Pandas & ML notebooks', route: '/student/course' },
          { title: 'GitHub Portfolio Sync', subtitle: 'Push verified Python repositories', route: '/student/github-analyzer' },
          { title: 'Capstone Delivery', subtitle: 'End-to-end production ML/API builds', route: '/student/projects' },
        ],
        isCodingTrack: true,
        deliverableCardTitle: 'Python Engineering Deliverables',
        deliverableCardSubtitle: 'Track daily commits, notebooks & API capstones',
        deliverableItems: [],
      };
    case 'UIUX':
      return {
        key: 'UIUX',
        label: 'UI/UX Product Design Studio',
        tagline: 'User Research, Information Architecture, Figma Systems & Interactive Prototyping',
        badgeClass: 'bg-pink-50 text-pink-700 border-pink-200',
        accentGradient: 'from-pink-500/10 via-purple-500/5 to-transparent',
        icon: <Palette className="w-4 h-4 text-pink-600" />,
        pillars: [
          { title: 'Design Studio Modules', subtitle: 'Figma Auto-Layout, tokens & typography', route: '/student/course' },
          { title: 'Wireframes & Audits', subtitle: 'Submit UX critiques & heuristic studies', route: '/student/assignments' },
          { title: 'Case Study Portfolio', subtitle: 'Publish interactive UI/UX case studies', route: '/student/projects' },
          { title: '3D Design Showcase', subtitle: 'Share live portfolio link with recruiters', route: '/student/portfolio' },
        ],
        isCodingTrack: false,
        deliverableCardTitle: 'UI/UX Design Studio Deliverables',
        deliverableCardSubtitle: 'Focused on Figma design systems, user research & case study reviews with your mentor',
        deliverableItems: [
          { label: 'Design Critique Submissions', detail: 'Upload Figma frames & user flows for mentor feedback', route: '/student/assignments' },
          { label: 'End-to-End Product Case Studies', detail: 'Problem discovery, wireframes, prototypes & usability metrics', route: '/student/projects' },
          { label: 'Public Portfolio Showcase', detail: 'Publish curated UI/UX case studies for hiring partners', route: '/student/portfolio' },
          { label: 'LinkedIn Design Brand', detail: 'Share case study breakdowns & visual storytelling posts', route: '/student/linkedin-generator' },
        ],
      };
    case 'MARKETING':
      return {
        key: 'MARKETING',
        label: 'Digital Marketing & Growth Analytics Hub',
        tagline: 'Technical SEO, Meta/Google Paid Ads, Conversion Funnels & GA4 Attribution',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
        accentGradient: 'from-amber-500/10 via-orange-500/5 to-transparent',
        icon: <Megaphone className="w-4 h-4 text-amber-600" />,
        pillars: [
          { title: 'Growth Curriculum', subtitle: 'SEO, Performance Ads, Funnels & CRM', route: '/student/course' },
          { title: 'Campaign Briefs & Audits', subtitle: 'Submit keyword, ad copy & CRO audits', route: '/student/assignments' },
          { title: 'Live Growth Capstones', subtitle: 'Plan full-funnel acquisition campaigns', route: '/student/projects' },
          { title: 'Analytics & Readiness', subtitle: 'Measure ROAS, CAC & conversion metrics', route: '/student/assessments' },
        ],
        isCodingTrack: false,
        deliverableCardTitle: 'Growth & Campaign Deliverables',
        deliverableCardSubtitle: 'Focused on SEO audits, ad creatives, funnel analytics & live campaign reviews',
        deliverableItems: [
          { label: 'SEO & Funnel Audits', detail: 'Keyword maps, landing page CRO & technical checklists', route: '/student/assignments' },
          { label: 'Paid Acquisition Campaigns', detail: 'Meta & Google Ads targeting, budget & ROAS projections', route: '/student/projects' },
          { label: 'LinkedIn Growth Branding', detail: 'Publish campaign case studies & thought leadership posts', route: '/student/linkedin-generator' },
          { label: 'Performance Assessments', detail: 'Validate GA4 attribution & retention mastery', route: '/student/assessments' },
        ],
      };
    case 'JAVA':
    default:
      return {
        key: 'JAVA',
        label: 'Java Full Stack & Microservices Workspace',
        tagline: 'Java 21, Spring Boot 3, Distributed Microservices, React & Cloud Containers',
        badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
        accentGradient: 'from-purple-600/10 via-indigo-500/5 to-transparent',
        icon: <Cpu className="w-4 h-4 text-purple-600" />,
        pillars: [
          { title: 'Java & Spring Modules', subtitle: 'Core Java 21, Spring Boot & JPA', route: '/student/course' },
          { title: 'DSA Coding Arena', subtitle: 'Daily algorithmic problem solving', route: '/student/leetcode' },
          { title: 'GitHub Repo Audits', subtitle: 'Track production commits & PR hygiene', route: '/student/github-analyzer' },
          { title: 'Microservice Capstones', subtitle: 'Ship Dockerized full-stack builds', route: '/student/projects' },
        ],
        isCodingTrack: true,
        deliverableCardTitle: 'Java Full-Stack Deliverables',
        deliverableCardSubtitle: 'Track daily GitHub commits, DSA drills & microservice capstones',
        deliverableItems: [],
      };
  }
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  onNavigate,
  onOpenQuizModal,
}) => {
  const { user } = useAuth();
  const { error: notifyError, success: notifySuccess } = useNotification();
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isMentorModalOpen, setIsMentorModalOpen] = useState(false);
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [regularizationInitialDate, setRegularizationInitialDate] = useState<string | undefined>(undefined);
  const [dashboardTab, setDashboardTab] = useState<'overview' | 'progress_analytics'>('overview');
  const [selectedRoadmapLesson, setSelectedRoadmapLesson] = useState<any>(null);
  const [isRoadmapLessonOpen, setIsRoadmapLessonOpen] = useState(false);
  const [activeClassVideo, setActiveClassVideo] = useState<any>(null);
  const [streakTriggeredPulse, setStreakTriggeredPulse] = useState(false);
  const [copiedBioLink, setCopiedBioLink] = useState(false);

  const fetchDashboard = React.useCallback(async () => {
    try {
      const res = await api.getDashboard('STUDENT').catch(() => null);
      setData(res || fallbackStudentDashboard);
    } catch (err) {
      console.error('Failed to load student dashboard:', err);
      setData(fallbackStudentDashboard);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    fetchDashboard();
  }, [fetchDashboard]);

  useRealtimeRefresh(fetchDashboard, ['ACADEMIC', 'COURSE']);

  if (isLoading || !data) {
    return (
      <LoadingProgressScreen
        title="Loading Student Workspace"
        subtitle="Syncing 90-day curriculum, live schedule, daily goals & offline vault..."
      />
    );
  }

  const {
    student,
    course,
    enrolledCourses,
    mentor,
    batch,
    study_plan,
    bio_portfolio_url,
    public_slug,
    upcomingClass,
    currentModule,
    currentModuleProgress,
    todaysTasks,
    invoice,
    performance,
    nextMeeting,
    lectureMetrics,
  } = data;

  const canonicalBioSlug =
    public_slug ||
    (user?.name || student?.name || 'fellow')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') ||
    'fellow';
  const liveBioUrl = bio_portfolio_url || `https://${canonicalBioSlug}.deployrextechnologies.site`;

  const handleCopyBioLink = () => {
    navigator.clipboard.writeText(liveBioUrl);
    setCopiedBioLink(true);
    notifySuccess('Portfolio bio link copied for LinkedIn & Instagram bio!', 'Bio Link Copied');
    setTimeout(() => setCopiedBioLink(false), 2000);
  };

  const trackKey = resolveCourseTrack(course?.id || student?.course_id, course?.title);
  const workspaceMeta = getCourseWorkspaceMeta(trackKey);

  // Real 90-day residency countdown strictly anchored to student join date (`enrollment_date`)
  const validityDays = data.validity_days ?? student?.validity_days ?? 90;
  const enrollmentDate = data.enrollment_date || student?.enrollment_date || '';
  const validUntilRaw = data.valid_until || student?.valid_until || user?.access_expires_at || '';
  const validUntilDate = validUntilRaw ? validUntilRaw.split('T')[0] : '';
  const daysRemaining =
    typeof data.days_remaining === 'number'
      ? data.days_remaining
      : validUntilDate
      ? Math.max(0, Math.ceil((new Date(validUntilDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
      : validityDays;
  const elapsedDays =
    typeof data.elapsed_days === 'number'
      ? data.elapsed_days
      : Math.min(validityDays, Math.max(1, validityDays - daysRemaining + 1));

  // Zero-start metrics
  const courseProgress = student?.course_progress ?? 0;
  const attendancePct = student?.attendance_percentage ?? 0;
  const careerReadiness = student?.career_readiness_score ?? 0;
  const approvedProjectsCount = data.approvedProjectsCount ?? 0;
  const totalProjects = data.totalProjects ?? 0;
  const projectPercent = totalProjects > 0 ? Math.round((approvedProjectsCount / totalProjects) * 100) : 0;
  const streakCount = data.streakInfo?.current_streak ?? student?.streak ?? 0;
  const longestStreak = data.streakInfo?.longest_streak ?? Math.max(student?.longest_streak ?? 0, streakCount);
  const streakCompletedToday = Boolean(
    data.streakInfo?.completed_today ||
      (student?.last_lesson_streak_date &&
        student.last_lesson_streak_date === new Date().toISOString().split('T')[0])
  );
  const xpCount = student?.xp ?? 0;
  const quizAverage = performance?.quizAverage ?? 0;
  const assessmentAverage = performance?.assessmentAverage ?? 0;
  const projectScore = performance?.projectScore ?? 0;
  const completedLessonIds: string[] = student?.completed_lesson_ids || [];

  const handleRoadmapLessonCompleted = async (_lessonId: string, meta?: any) => {
    await fetchDashboard();
    if (meta?.streak_incremented) {
      setStreakTriggeredPulse(true);
      setTimeout(() => setStreakTriggeredPulse(false), 3500);
      notifySuccess(
        `Daily Learning Streak triggered! You are now on a ${meta.streak}-day streak (+25 XP).`,
        'Daily Streak Active'
      );
    } else if (meta?.message) {
      notifySuccess(meta.message, 'Lesson Completed');
    }
  };

  const courseDisplayTitle =
    (enrolledCourses && enrolledCourses.length > 1)
      ? enrolledCourses.map((c: any) => c.title).join(' + ')
      : course?.title || 'Enrolled Course';

  const handleDownloadStudentIdCard = async () => {
    try {
      await generateAndDownloadStudentIdCardPdf({
        deplorix_id: user?.deplorix_id || student?.deplorix_id || 'DLX-STU',
        name: user?.name || student?.name || 'Student',
        email: user?.email || '',
        phone: user?.phone || student?.phone || '',
        college: student?.college || 'Partner Institution',
        course_title: courseDisplayTitle,
        enrollment_date: student?.enrollment_date || new Date().toISOString().split('T')[0],
        mentor_name: mentor?.name || 'Assigned Faculty Mentor',
      });
    } catch (e: any) {
      notifyError('Error downloading ID card PDF: ' + (e?.message || 'Unknown error'), 'PDF Error');
    }
  };

  const handleDownloadTaxInvoice = async () => {
    try {
      const paidTotal = invoice?.total ?? student?.tuition_paid ?? 0;
      const baseAmount = invoice?.amount ?? (paidTotal > 0 ? Math.round(paidTotal / 1.18) : 0);
      const gstTax = invoice?.tax ?? Math.max(0, paidTotal - baseAmount);

      await generateAndDownloadInvoicePdf({
        invoice_number: invoice?.invoice_number || `DLX-INV-${(user?.deplorix_id || '0001').slice(-4)}`,
        student_name: user?.name || student?.name || 'Student',
        deplorix_id: user?.deplorix_id || student?.deplorix_id || 'DLX-STU',
        student_email: user?.email,
        student_phone: user?.phone || student?.phone,
        course_title: courseDisplayTitle,
        amount: baseAmount,
        tax: gstTax,
        total: paidTotal,
        payment_mode: invoice?.payment_mode || 'Direct Enrollment',
        transaction_id: invoice?.transaction_id || 'VERIFIED',
        issued_at: invoice?.issued_at || student?.enrollment_date || new Date().toISOString(),
        status: invoice?.status || 'PAID',
      });
    } catch (e: any) {
      notifyError('Error downloading invoice PDF: ' + (e?.message || 'Unknown error'), 'Invoice Error');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Real-Time Attendance Active Session & Regularization Action */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex-1">
          <AttendanceSessionTracker />
        </div>
        <button
          onClick={() => {
            setRegularizationInitialDate(undefined);
            setIsAttendanceModalOpen(true);
          }}
          className="px-4 py-3 rounded-2xl text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors flex items-center justify-center gap-2 shadow-xs shrink-0 cursor-pointer"
        >
          <CalendarCheck className="w-4 h-4 text-emerald-600" />
          <span>Apply Attendance Changes</span>
        </button>
      </div>

      {/* Hero Welcome Card */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-center md:items-start justify-between gap-6 relative overflow-hidden">
        <div className={`absolute inset-0 bg-gradient-to-br ${workspaceMeta.accentGradient} pointer-events-none`} />

        <div className="space-y-2 text-center md:text-left relative z-10">
          <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold ${workspaceMeta.badgeClass}`}>
            {workspaceMeta.icon}
            <span>{workspaceMeta.label}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Welcome, <span className="text-purple-600">{user?.name || student?.name || 'Learner'}</span>
          </h1>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 text-xs text-slate-500 font-medium">
            {user?.deplorix_id && (
              <>
                <span className="font-mono font-bold text-purple-700 bg-purple-50/80 px-2 py-0.5 rounded-md">
                  {user.deplorix_id}
                </span>
                <span>·</span>
              </>
            )}
            <span className="font-semibold text-slate-700">{courseDisplayTitle}</span>
            <span>·</span>
            <span className="text-emerald-600 font-bold flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              {streakCount} Day Streak
            </span>
          </div>
          <p className="text-[11px] text-slate-500 max-w-2xl">{workspaceMeta.tagline}</p>
        </div>

        {/* Daily Learning Streak Counter, Total XP & Header Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3 relative z-10 shrink-0">
          {/* Daily Learning Streak Counter */}
          <div
            data-testid="daily-learning-streak-counter"
            className={`px-4 py-2.5 rounded-2xl border transition-all flex items-center gap-3 ${
              streakCompletedToday
                ? 'bg-orange-50/90 border-orange-300 shadow-xs'
                : 'bg-slate-50 border-slate-200/80'
            } ${streakTriggeredPulse ? 'ring-2 ring-orange-400 scale-[1.02]' : ''}`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                streakCount > 0 ? 'bg-orange-500 text-white' : 'bg-slate-200 text-slate-500'
              }`}
            >
              <Flame className="w-5 h-5" />
            </div>
            <div className="text-left">
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-black text-slate-900 tabular-nums">{streakCount}</span>
                <span className="text-xs font-extrabold text-slate-700">
                  Day{streakCount === 1 ? '' : 's'} Streak
                </span>
              </div>
              <span
                className={`text-[10px] font-bold block ${
                  streakCompletedToday ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {streakCompletedToday
                  ? `Active Today · Best ${longestStreak}d`
                  : 'Complete a lesson to ignite today'}
              </span>
            </div>
          </div>

          <div className="p-2.5 px-4 rounded-2xl bg-amber-50/80 border border-amber-200/60 text-center">
            <span className="text-[10px] font-bold uppercase text-amber-700 block">Total XP</span>
            <span className="text-xl font-extrabold text-amber-600 tabular-nums">{xpCount}</span>
          </div>
          <button
            onClick={() => onNavigate('/student/ledger')}
            className="px-4 py-3 rounded-2xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-all flex items-center gap-2 cursor-pointer shadow-2xs whitespace-nowrap"
          >
            <FileText className="w-4 h-4 text-purple-600" />
            <span>Academics Ledger (PDF)</span>
          </button>
          <button
            onClick={() => onNavigate('/student/course')}
            className="px-5 py-3 rounded-2xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/25 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <span>Start Course</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Course-Specific 4-Pillar Quick Workspace Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {workspaceMeta.pillars.map((pillar) => (
          <button
            key={pillar.title}
            onClick={() => onNavigate(pillar.route)}
            className="bg-white rounded-2xl p-4 border border-slate-100 hover:border-purple-300 shadow-xs hover:shadow-sm transition-all text-left group cursor-pointer flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <h4 className="text-xs font-extrabold text-slate-900 group-hover:text-purple-700 truncate">
                {pillar.title}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{pillar.subtitle}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-purple-600 group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>
        ))}
      </div>

      {/* Official Student Digital Pass & Scannable QR Identity Badge */}
      <div className="bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 text-white rounded-3xl p-5 sm:p-6 shadow-md border border-purple-900/60 flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
          <div className="p-2 bg-white rounded-2xl shadow-md shrink-0">
            <DeploriXQRCode
              type="STUDENT"
              value={user?.deplorix_id || student?.deplorix_id || 'DLX-STU'}
              size={84}
              details={{
                name: user?.name || student?.name,
                deplorix_id: user?.deplorix_id || student?.deplorix_id,
                course: courseDisplayTitle,
                college: student?.college,
                mentor: mentor?.name,
                valid_until: validUntilDate,
              }}
            />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-purple-500/30 text-purple-200 text-[10px] font-bold border border-purple-400/40 uppercase tracking-wider">
                Verified Enrolled Student
              </span>
              <span className="text-[10px] text-emerald-400 font-bold">
                ● Day {Math.min(validityDays, elapsedDays)} of {validityDays} ({daysRemaining} days left{enrollmentDate ? ` · Joined ${enrollmentDate}` : ''}{validUntilDate ? ` · Until ${validUntilDate}` : ''})
              </span>
            </div>
            <h3 className="text-base font-black text-white">{user?.name || student?.name}</h3>
            <p className="text-xs text-purple-200/90 font-medium">
              ID: <span className="font-mono font-bold text-white">{user?.deplorix_id || student?.deplorix_id || 'Assigned'}</span> · Course: {courseDisplayTitle}
            </p>
            <p className="text-[11px] text-slate-300">
              {student?.college ? `College: ${student.college} · ` : ''}
              Mentor: {mentor?.name || 'Individual Mentor Track'} · Scan QR to verify student ID & enrolled courses
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
          <button
            onClick={handleCopyBioLink}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-emerald-200 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 transition-all flex items-center gap-2 cursor-pointer"
            title={liveBioUrl}
          >
            {copiedBioLink ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Globe className="w-3.5 h-3.5 text-emerald-300" />}
            <span>{copiedBioLink ? 'Bio URL Copied!' : 'Copy Bio URL'}</span>
          </button>
          <button
            onClick={() => onNavigate('/student/offer-letter')}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 border border-indigo-400/30 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Offer Letter</span>
          </button>
          <button
            onClick={handleDownloadStudentIdCard}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-sm transition-all flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ID Card (PDF)</span>
          </button>
          <button
            onClick={handleDownloadTaxInvoice}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-purple-200 bg-white/10 hover:bg-white/20 border border-white/15 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Invoice (PDF)</span>
          </button>
        </div>
      </div>

      {/* Top View Selector Tabs: Overview vs Curriculum Progress Analytics */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-3 pt-1">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setDashboardTab('overview')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              dashboardTab === 'overview'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/25'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Overview & Learning Tasks</span>
          </button>

          <button
            onClick={() => setDashboardTab('progress_analytics')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              dashboardTab === 'progress_analytics'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/25'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Progress & Assignments Analytics</span>
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden sm:flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Access Day {elapsedDays} of {validityDays}{validUntilDate ? ` · Valid until ${formatExactDate(validUntilDate)}` : ''}</span>
        </div>
      </div>

      {/* Visual Learning Path Roadmap (Progress, Missed Lessons, Upcoming Unlocks) */}
      <LearningPathRoadmap
        learningPath={data.learningPath}
        courseTitle={course?.title}
        onOpenLesson={(les) => {
          setSelectedRoadmapLesson(les);
          setIsRoadmapLessonOpen(true);
        }}
        onNavigateCourse={() => onNavigate('/student/course')}
      />

      {/* Smart 90-Day Scheduler (Calendar Sync, Absent Highlights, Sat/Sun Excluded & Makeup Tasks) */}
      <SmartScheduler
        initialData={data.smartScheduler}
        onOpenLesson={(les) => {
          setSelectedRoadmapLesson(les);
          setIsRoadmapLessonOpen(true);
        }}
        onNavigate={onNavigate}
        onOpenQuizModal={onOpenQuizModal}
        onOpenRegularization={(dateYmd) => {
          setRegularizationInitialDate(dateYmd);
          setIsAttendanceModalOpen(true);
        }}
        onRefreshDashboard={fetchDashboard}
      />

      {/* Visual Daily Goals Widget (Active Milestones + Mark Complete Tracking) */}
      <DailyGoalsWidget
        initialGoal={data.dailyGoal}
        streakCount={data.streakInfo?.current_streak ?? student?.streak ?? 0}
        courseTitle={course?.title}
        onOpenLesson={(lessonId) => {
          const matched =
            data.learningPath?.items?.find((item: any) => item.id === lessonId) ||
            (data.todaysTasks?.lesson?.id === lessonId ? data.todaysTasks.lesson : null);
          if (matched) {
            setSelectedRoadmapLesson(matched);
            setIsRoadmapLessonOpen(true);
          } else {
            onNavigate('/student/course');
          }
        }}
        onOpenQuizModal={onOpenQuizModal}
        onNavigate={onNavigate}
        onGoalUpdated={fetchDashboard}
      />

      {/* Progress & Analytics View or Main Overview */}
      {dashboardTab === 'progress_analytics' ? (
        <div className="space-y-6">
          <StudentProgressDashboard onNavigate={onNavigate} courseTitle={course?.title} />
        </div>
      ) : (
        <>
          {/* Grid of Key Progress Indicators (Zero-Start for New Students) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div
              onClick={() => setDashboardTab('progress_analytics')}
              className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-3xl p-5 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-between text-center hover:border-purple-200 dark:hover:border-purple-800 hover:shadow-md transition-all cursor-pointer group"
            >
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
                Course Progress
              </span>
              <CircularProgress value={courseProgress} size={110} strokeWidth={8} color="#7C3AED" />
              <div className="text-[11px] font-semibold text-slate-400 mt-2 group-hover:text-purple-600 transition-colors flex items-center gap-1">
                <span>View Analytics</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </div>

            <div
              onClick={() => onNavigate('/student/attendance')}
              className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-3xl p-5 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-between text-center hover:border-purple-200 dark:hover:border-purple-800 hover:shadow-md transition-all cursor-pointer group"
            >
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
                Attendance Rate
              </span>
              <CircularProgress value={attendancePct} size={110} strokeWidth={8} color="#10B981" />
              <div className="text-[11px] font-semibold text-slate-400 mt-2 group-hover:text-emerald-600 transition-colors flex items-center gap-1">
                <span>Attendance & Regularization</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </div>

            <div
              onClick={() => onNavigate('/student/career')}
              className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-3xl p-5 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-between text-center hover:border-purple-200 dark:hover:border-purple-800 hover:shadow-md transition-all cursor-pointer group"
            >
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
                Career Readiness
              </span>
              <CircularProgress value={careerReadiness} size={110} strokeWidth={8} color="#3B82F6" />
              <div className="text-[11px] font-semibold text-slate-400 mt-2 group-hover:text-blue-600 transition-colors flex items-center gap-1">
                <span>Resume & Portfolio</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </div>

            <div
              onClick={() => onNavigate('/student/projects')}
              className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-3xl p-5 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-between text-center hover:border-purple-200 dark:hover:border-purple-800 hover:shadow-md transition-all cursor-pointer group"
            >
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
                {trackKey === 'UIUX' ? 'Design Case Studies' : trackKey === 'MARKETING' ? 'Growth Campaigns' : 'Capstone Projects'}
              </span>
              <CircularProgress
                value={projectPercent}
                label={`${approvedProjectsCount}/${totalProjects}`}
                sublabel="Completed"
                size={110}
                strokeWidth={8}
                color="#EC4899"
              />
              <div className="text-[11px] font-semibold text-slate-400 mt-2 group-hover:text-pink-600 transition-colors flex items-center gap-1">
                <span>Deliverables Hub</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </div>
          </div>

          {/* Course-Tailored Progress Analytics Dashboard */}
          <StudentProgressDashboard onNavigate={onNavigate} courseTitle={course?.title} />

          {/* Course-Specific Activity & Deliverable Section */}
          {workspaceMeta.isCodingTrack ? (
            <SocialMonitorWidget />
          ) : (
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase mb-1 ${workspaceMeta.badgeClass}`}>
                    {trackKey === 'UIUX' ? <PenTool className="w-3 h-3" /> : <BarChart3 className="w-3 h-3" />}
                    <span>{trackKey === 'UIUX' ? 'Design Deliverables' : 'Growth & Campaign Deliverables'}</span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">
                    {workspaceMeta.deliverableCardTitle}
                  </h3>
                  <p className="text-xs text-slate-500">{workspaceMeta.deliverableCardSubtitle}</p>
                </div>
                <button
                  onClick={() => onNavigate('/student/projects')}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors cursor-pointer shrink-0"
                >
                  Open Workspace
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {workspaceMeta.deliverableItems.map((item) => (
                  <div
                    key={item.label}
                    onClick={() => onNavigate(item.route)}
                    className="p-4 rounded-2xl bg-slate-50/80 hover:bg-purple-50/50 border border-slate-100 hover:border-purple-200 transition-all cursor-pointer flex items-start justify-between gap-3"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">{item.label}</h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.detail}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Middle Grid: Current Module & Today's Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Today's Learning & Current Module */}
        <div className="lg:col-span-2 space-y-6">
          {/* Current Active Module Banner */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-purple-600 bg-purple-50 px-3 py-1 rounded-full">
                Current Module {String(currentModuleProgress?.order || 1).padStart(2, '0')}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {currentModuleProgress?.completedLessons ?? 0} of {currentModuleProgress?.totalLessons ?? 0} Lessons Done
              </span>
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900">
                {currentModule?.title || `${course?.title || 'Course'} — Module 1`}
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {currentModule?.description || 'Open your first curriculum module to begin structured lessons and mentor-reviewed exercises.'}
              </p>
            </div>

            <ProgressBar value={currentModuleProgress?.percentage ?? 0} height="h-2.5" color="bg-purple-600" />

            {lectureMetrics && (
              <div className="grid grid-cols-3 gap-2.5 pt-1 text-center">
                <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Lectures Done</span>
                  <strong className="text-xs font-black text-slate-900 tabular-nums">
                    {lectureMetrics.completed_lectures ?? 0} / {lectureMetrics.total_lectures ?? 0}
                  </strong>
                </div>
                <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Lecture Hours</span>
                  <strong className="text-xs font-black text-purple-700 tabular-nums">
                    {lectureMetrics.completed_lecture_hours ?? 0} / {lectureMetrics.total_lecture_hours ?? 0} hrs
                  </strong>
                </div>
                <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Live Classes</span>
                  <strong className="text-xs font-black text-emerald-700 tabular-nums">
                    {lectureMetrics.scheduled_classes_count ?? 0} Scheduled
                  </strong>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="line-clamp-1">
                  {currentModuleProgress?.nextLessonTitle
                    ? `Next up: ${currentModuleProgress.nextLessonTitle}`
                    : 'Open Modules to start Lesson 1'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => onNavigate('/student/jobs')}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Briefcase className="w-3.5 h-3.5 text-purple-600" />
                  <span>Daily Jobs</span>
                </button>
                <button
                  onClick={() => onNavigate('/student/course')}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors cursor-pointer"
                >
                  Open Module
                </button>
              </div>
            </div>
          </div>

          {/* Today's Tasks Grid */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">Recommended Next Actions</h3>
              <span className="text-xs text-purple-600 font-semibold cursor-pointer" onClick={() => onNavigate('/student/assignments')}>
                View Queue
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                onClick={() => onNavigate('/student/course')}
                className="p-4 rounded-2xl bg-slate-50/80 hover:bg-purple-50/60 border border-slate-100 hover:border-purple-200 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-7 h-7 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-xs">
                    <BookOpen className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Lesson</span>
                </div>
                <h4 className="text-xs font-bold text-slate-800 group-hover:text-purple-700 line-clamp-1">
                  {todaysTasks?.lesson?.title || 'Start First Course Lesson'}
                </h4>
                <p className="text-[11px] text-slate-500 mt-1">
                  {todaysTasks?.lesson?.duration || 'Video & guided exercise'}
                </p>
              </div>

              <div
                onClick={() => onNavigate('/student/assignments')}
                className="p-4 rounded-2xl bg-slate-50/80 hover:bg-purple-50/60 border border-slate-100 hover:border-purple-200 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xs">
                    <FileCheck2 className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Assignment</span>
                </div>
                <h4 className="text-xs font-bold text-slate-800 group-hover:text-purple-700 line-clamp-1">
                  {todaysTasks?.assignment?.title || 'Browse Course Assignments'}
                </h4>
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  {todaysTasks?.assignment?.due_date ? `Due ${formatExactDate(todaysTasks.assignment.due_date)}` : 'Individual mentor review'}
                </p>
              </div>

              <div
                onClick={() => {
                  if (todaysTasks?.quiz?.id && onOpenQuizModal) onOpenQuizModal(todaysTasks.quiz.id);
                  else onNavigate('/student/modules');
                }}
                className="p-4 rounded-2xl bg-slate-50/80 hover:bg-purple-50/60 border border-slate-100 hover:border-purple-200 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
                    <HelpCircle className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Milestone Quiz</span>
                </div>
                <h4 className="text-xs font-bold text-slate-800 group-hover:text-purple-700 line-clamp-1">
                  {todaysTasks?.quiz?.title || 'Module Checkpoint Quiz'}
                </h4>
                <p className="text-[11px] text-slate-500 mt-1">Pass to unlock next milestone</p>
              </div>

              <div
                onClick={() => onNavigate('/student/projects')}
                className="p-4 rounded-2xl bg-slate-50/80 hover:bg-purple-50/60 border border-slate-100 hover:border-purple-200 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-7 h-7 rounded-xl bg-pink-100 text-pink-700 flex items-center justify-center font-bold text-xs">
                    <Layers className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Capstone</span>
                </div>
                <h4 className="text-xs font-bold text-slate-800 group-hover:text-purple-700 line-clamp-1">
                  {todaysTasks?.project?.title || 'View Course Projects'}
                </h4>
                <p className="text-[11px] text-slate-500 mt-1">
                  {approvedProjectsCount > 0 ? `${approvedProjectsCount} approved` : 'Submit deliverable for review'}
                </p>
              </div>
            </div>
          </div>

          {/* Real-Time Learning Activity Feed & Upcoming Deadlines */}
          <RealtimeActivityStreamWidget onNavigate={onNavigate} />
        </div>

        {/* Right Col: Mentor Card & Upcoming Live Session */}
        <div className="space-y-6">
          {/* Upcoming Live / 1-on-1 Class Video & Mentor Appointment Card */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Live Class & Appointments</span>
              <span className={`w-2 h-2 rounded-full ${upcomingClass || nextMeeting ? 'bg-emerald-500' : 'bg-slate-300'}`} />
            </div>

            {upcomingClass ? (
              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-extrabold text-purple-700 mb-1 tabular-nums flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{formatScheduledSlot(upcomingClass.date, upcomingClass.time, upcomingClass.created_at)}</span>
                  </h4>
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">{upcomingClass.topic}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Instructor: {upcomingClass.mentor_name || mentor?.name || 'Assigned Faculty Mentor'}
                  </p>
                </div>

                {(upcomingClass.youtube_url || upcomingClass.video_url) && (
                  <button
                    onClick={() => setActiveClassVideo(upcomingClass)}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <PlayCircle className="w-4 h-4 text-purple-100" />
                    <span>Watch Class in DeploriX Player</span>
                  </button>
                )}

                {upcomingClass.meeting_link ? (
                  <button
                    onClick={() => openExternalUrl(upcomingClass.meeting_link)}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer whitespace-nowrap"
                  >
                    <Video className="w-4 h-4 text-emerald-400" />
                    <span>Join Live Session</span>
                  </button>
                ) : !(upcomingClass.youtube_url || upcomingClass.video_url) && (
                  <button
                    onClick={() => onNavigate('/student/attendance')}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>View Class Schedule</span>
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                No batch class video scheduled yet. You can book a 1-on-1 mentor appointment or open your daily course modules.
              </p>
            )}

            {/* Next Mentor Appointment Summary */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Mentor Appointment</span>
                {nextMeeting?.status && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                    {nextMeeting.status.replace('_', ' ')}
                  </span>
                )}
              </div>
              {nextMeeting ? (
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                  <p className="text-xs font-bold text-slate-900 line-clamp-1">{nextMeeting.topic || nextMeeting.title}</p>
                  <p className="text-[11px] font-semibold text-purple-700 tabular-nums">
                    {formatScheduledSlot(nextMeeting.date, nextMeeting.time, nextMeeting.updated_at || nextMeeting.created_at)}
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">Need 1-on-1 doubt clearing or career guidance?</p>
              )}
              <button
                onClick={() => onNavigate('/student/meetings')}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Calendar className="w-4 h-4" />
                <span>{nextMeeting ? 'Manage Appointments' : 'Book Mentor Appointment'}</span>
              </button>
            </div>
          </div>

          {/* Assigned Mentor & Study Plan Batch Card */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Assigned Faculty Mentor
              </span>
              <button
                onClick={() => setIsMentorModalOpen(true)}
                className="text-[11px] font-bold text-purple-600 hover:text-purple-700 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>Full Profile</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div
              onClick={() => setIsMentorModalOpen(true)}
              className="flex items-center gap-3 cursor-pointer group hover:opacity-90 transition-opacity"
            >
              <img
                src={mentor?.avatar || '/src/assets/images/avatar_mentor_lead_1790700055705.jpg'}
                alt={mentor?.name || 'Mentor'}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border border-purple-100 shadow-xs group-hover:ring-2 group-hover:ring-purple-400 transition-all"
              />
              <div>
                <h4 className="text-sm font-bold text-slate-900 group-hover:text-purple-700 transition-colors">
                  {mentor?.name || 'Mentor Auto-Binding'}
                </h4>
                <p className="text-xs text-slate-500">{mentor?.experience || mentor?.title || 'Faculty Mentor'}</p>
                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-[10px] text-emerald-700 font-semibold">
                    {batch?.name ? `${batch.name} (${batch.code})` : study_plan?.course_title || 'Study Plan Linked'}
                  </span>
                </div>
              </div>
            </div>

            {(batch || study_plan) && (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-[11px] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Study Plan</span>
                  <span className="font-bold text-slate-800 truncate max-w-[170px]">
                    {study_plan?.course_title || course?.title}
                  </span>
                </div>
                {batch?.schedule_timing && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Cohort Timing</span>
                    <span className="font-semibold text-purple-700 truncate max-w-[170px]">
                      {batch.schedule_timing}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => onNavigate('/student/messages')}
                className="w-full py-2 px-3 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Chat</span>
              </button>
              <button
                onClick={() => onNavigate('/student/meetings')}
                className="w-full py-2 px-3 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>1-on-1</span>
              </button>
            </div>
          </div>

          {/* Shareable LinkedIn & Instagram Bio Portfolio Card */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                <span>Bio &amp; Portfolio Link</span>
              </span>
              <button
                onClick={() => onNavigate('/student/portfolio')}
                className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
              >
                Customize
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 block">
                For LinkedIn &amp; Instagram Bio
              </span>
              <p className="font-mono text-[11px] font-bold text-slate-900 break-all">
                {canonicalBioSlug}.deployrextechnologies.site
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleCopyBioLink}
                className="py-2 px-3 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedBioLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedBioLink ? 'Copied' : 'Copy Bio URL'}</span>
              </button>
              <a
                href={`/p/${canonicalBioSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Preview</span>
              </a>
            </div>
          </div>

          {/* Performance Summary (Zero-Start) */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
              Performance Averages
            </span>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Quiz Average</span>
                <span className="font-bold text-slate-800 tabular-nums">{quizAverage}%</span>
              </div>
              <ProgressBar value={quizAverage} height="h-1.5" color="bg-purple-600" />

              <div className="flex justify-between items-center pt-1">
                <span className="text-slate-500">Assessment Average</span>
                <span className="font-bold text-slate-800 tabular-nums">{assessmentAverage}%</span>
              </div>
              <ProgressBar value={assessmentAverage} height="h-1.5" color="bg-blue-600" />

              <div className="flex justify-between items-center pt-1">
                <span className="text-slate-500">Project Score Average</span>
                <span className="font-bold text-slate-800 tabular-nums">{projectScore}%</span>
              </div>
              <ProgressBar value={projectScore} height="h-1.5" color="bg-emerald-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Mentor Profile Modal */}
      <MentorProfileModal
        isOpen={isMentorModalOpen}
        onClose={() => setIsMentorModalOpen(false)}
        mentorId={mentor?.user_id || mentor?.id || ''}
        onNavigate={onNavigate}
      />

      {/* Attendance Regularization Modal */}
      <AttendanceRequestModal
        isOpen={isAttendanceModalOpen}
        onClose={() => {
          setIsAttendanceModalOpen(false);
          setRegularizationInitialDate(undefined);
        }}
        onSubmitted={fetchDashboard}
        initialDate={regularizationInitialDate}
      />

      {/* Roadmap Direct Lesson Player & Daily Streak Completion Modal */}
      <LessonViewModal
        isOpen={isRoadmapLessonOpen}
        onClose={() => setIsRoadmapLessonOpen(false)}
        lesson={selectedRoadmapLesson}
        courseTitle={course?.title}
        moduleTitle={selectedRoadmapLesson?.module_title}
        isCompleted={selectedRoadmapLesson ? completedLessonIds.includes(selectedRoadmapLesson.id) : false}
        onCompleted={handleRoadmapLessonCompleted}
        onViewed={() => fetchDashboard()}
      />

      {/* In-App Branded DeploriX Class Video Modal */}
      <Modal
        isOpen={!!activeClassVideo}
        onClose={() => setActiveClassVideo(null)}
        title={activeClassVideo?.topic || 'DeploriX Classroom'}
        maxWidth="max-w-3xl"
      >
        {activeClassVideo && (
          <div className="space-y-4">
            <DeploriXVideoPlayer
              title={activeClassVideo.topic}
              videoUrl={activeClassVideo.youtube_url || activeClassVideo.video_url}
              courseTitle={course?.title}
              mentorName={activeClassVideo.mentor_name || mentor?.name}
              duration={activeClassVideo.duration}
              scheduledDate={activeClassVideo.date}
              scheduledTime={activeClassVideo.time}
              publishedAt={activeClassVideo.created_at}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};
