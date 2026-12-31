import React, { useState, useEffect, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { NotificationProvider } from './context/NotificationContext.tsx';
import { AppShell } from './components/layout/AppShell.tsx';
import { LoginPage } from './pages/auth/LoginPage.tsx';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { LoadingProgressScreen } from './components/common/LoadingProgressScreen.tsx';
import { AttendanceSessionProvider } from './context/AttendanceSessionContext.tsx';

function lazyNamed<T extends React.ComponentType<any>>(
  loader: () => Promise<Record<string, any>>,
  exportName: string
) {
  return lazy(() => loader().then((m) => ({ default: m[exportName] as T })));
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('UI ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md">
            <h2 className="text-lg font-bold text-slate-900">Something went wrong loading this view</h2>
            <p className="text-xs text-slate-500 font-mono break-words">{this.state.message}</p>
          </div>
          <button
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.reload();
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors cursor-pointer"
          >
            Reload Workspace
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const ProfilePage = lazyNamed(() => import('./pages/profile/ProfilePage.tsx'), 'ProfilePage');

// Student Pages
const StudentDashboard = lazyNamed(() => import('./pages/student/StudentDashboard.tsx'), 'StudentDashboard');
const MyCoursePage = lazyNamed(() => import('./pages/student/MyCoursePage.tsx'), 'MyCoursePage');
const ProjectsPage = lazyNamed(() => import('./pages/student/ProjectsPage.tsx'), 'ProjectsPage');
const AssignmentsPage = lazyNamed(() => import('./pages/student/AssignmentsPage.tsx'), 'AssignmentsPage');
const AttendancePage = lazyNamed(() => import('./pages/student/AttendancePage.tsx'), 'AttendancePage');
const ResumeBuilderPage = lazyNamed(() => import('./pages/student/ResumeBuilderPage.tsx'), 'ResumeBuilderPage');
const CareerHubPage = lazyNamed(() => import('./pages/student/CareerHubPage.tsx'), 'CareerHubPage');
const PortfolioEditorPage = lazyNamed(() => import('./pages/student/PortfolioEditorPage.tsx'), 'PortfolioEditorPage');
const CertificatesPage = lazyNamed(() => import('./pages/student/CertificatesPage.tsx'), 'CertificatesPage');
const AchievementsPage = lazyNamed(() => import('./pages/student/AchievementsPage.tsx'), 'AchievementsPage');
const LinkedInPostGeneratorPage = lazyNamed(() => import('./pages/student/LinkedInPostGeneratorPage.tsx'), 'LinkedInPostGeneratorPage');
const SocialOptimizerRoadmapPage = lazyNamed(() => import('./pages/student/SocialOptimizerRoadmapPage.tsx'), 'SocialOptimizerRoadmapPage');
const StudentChatPage = lazyNamed(() => import('./pages/student/StudentChatPage.tsx'), 'StudentChatPage');
const StudentMeetingsPage = lazyNamed(() => import('./pages/student/StudentMeetingsPage.tsx'), 'StudentMeetingsPage');
const AIAssistantPage = lazyNamed(() => import('./pages/student/AIAssistantPage.tsx'), 'AIAssistantPage');
const AIInterviewPage = lazyNamed(() => import('./pages/student/AIInterviewPage.tsx'), 'AIInterviewPage');
const LeetCodeArenaPage = lazyNamed(() => import('./pages/student/LeetCodeArenaPage.tsx'), 'LeetCodeArenaPage');
const StudentProfilePage = lazyNamed(() => import('./pages/student/StudentProfilePage.tsx'), 'StudentProfilePage');
const StudentLedger = lazyNamed(() => import('./pages/student/components/StudentLedger.tsx'), 'StudentLedger');
const StudentProgressDashboard = lazyNamed(() => import('./components/dashboard/StudentProgressDashboard.tsx'), 'StudentProgressDashboard');
const StudentJobBoardPage = lazyNamed(() => import('./pages/student/StudentJobBoardPage.tsx'), 'StudentJobBoardPage');
const QuizModal = lazyNamed(() => import('./pages/student/QuizModal.tsx'), 'QuizModal');
const CareerChecklistModal = lazyNamed(() => import('./pages/student/CareerChecklistModal.tsx'), 'CareerChecklistModal');
const StudentOfferLetterPage = lazyNamed(() => import('./pages/student/StudentOfferLetterPage.tsx'), 'StudentOfferLetterPage');
const StudentCareerPathwayPage = lazyNamed(() => import('./pages/student/StudentCareerPathwayPage.tsx'), 'StudentCareerPathwayPage');

// Mentor Pages
const MentorDashboard = lazyNamed(() => import('./pages/mentor/MentorDashboard.tsx'), 'MentorDashboard');
const MentorStudentsPage = lazyNamed(() => import('./pages/mentor/MentorStudentsPage.tsx'), 'MentorStudentsPage');
const MentorReviewsPage = lazyNamed(() => import('./pages/mentor/MentorReviewsPage.tsx'), 'MentorReviewsPage');
const MentorClassesPage = lazyNamed(() => import('./pages/mentor/MentorClassesPage.tsx'), 'MentorClassesPage');

// BDE Pages
const BDEDashboard = lazyNamed(() => import('./pages/bde/BDEDashboard.tsx'), 'BDEDashboard');
const BDELeadsPage = lazyNamed(() => import('./pages/bde/BDELeadsPage.tsx'), 'BDELeadsPage');
const BDECommissionDashboard = lazyNamed(() => import('./pages/bde/BDECommissionDashboard.tsx'), 'BDECommissionDashboard');
const BDEWhatsAppChatPage = lazyNamed(() => import('./pages/bde/BDEWhatsAppChatPage.tsx'), 'BDEWhatsAppChatPage');

// Admin Pages
const AdminDashboard = lazyNamed(() => import('./pages/admin/AdminDashboard.tsx'), 'AdminDashboard');
const AdminStudentsPage = lazyNamed(() => import('./pages/admin/AdminStudentsPage.tsx'), 'AdminStudentsPage');
const AdminOfferLettersPage = lazyNamed(() => import('./pages/admin/AdminOfferLettersPage.tsx'), 'AdminOfferLettersPage');
const AdminMentorsPage = lazyNamed(() => import('./pages/admin/AdminMentorsPage.tsx'), 'AdminMentorsPage');
const AdminCoursesPage = lazyNamed(() => import('./pages/admin/AdminCoursesPage.tsx'), 'AdminCoursesPage');
const AdminExpenseTracker = lazyNamed(() => import('./pages/admin/components/ExpenseTracker.tsx'), 'AdminExpenseTracker');
const InvoiceGenerator = lazyNamed(() => import('./pages/admin/components/InvoiceGenerator.tsx'), 'InvoiceGenerator');

// Super Admin Pages
const SuperAdminDashboard = lazyNamed(() => import('./pages/superadmin/SuperAdminDashboard.tsx'), 'SuperAdminDashboard');
const SuperAdminApprovalsPage = lazyNamed(() => import('./pages/superadmin/SuperAdminApprovalsPage.tsx'), 'SuperAdminApprovalsPage');
const SuperAdminCredentialsPage = lazyNamed(() => import('./pages/superadmin/SuperAdminCredentialsPage.tsx'), 'SuperAdminCredentialsPage');
const SuperAdminUsersPage = lazyNamed(() => import('./pages/superadmin/SuperAdminUsersPage.tsx'), 'SuperAdminUsersPage');
const SuperAdminPermissionsPage = lazyNamed(() => import('./pages/superadmin/SuperAdminPermissionsPage.tsx'), 'SuperAdminPermissionsPage');
const SuperAdminFinancePage = lazyNamed(() => import('./pages/superadmin/SuperAdminFinancePage.tsx'), 'SuperAdminFinancePage');
const SuperAdminReportsPage = lazyNamed(() => import('./pages/superadmin/SuperAdminReportsPage.tsx'), 'SuperAdminReportsPage');
const SuperAdminAuditLogsPage = lazyNamed(() => import('./pages/superadmin/SuperAdminAuditLogsPage.tsx'), 'SuperAdminAuditLogsPage');
const SuperAdminSettingsPage = lazyNamed(() => import('./pages/superadmin/SuperAdminSettingsPage.tsx'), 'SuperAdminSettingsPage');
const DataBackupRecovery = lazyNamed(() => import('./pages/superadmin/components/DataBackupRecovery.tsx'), 'DataBackupRecovery');
const CourseMaterialsRepository = lazyNamed(() => import('./components/materials/CourseMaterialsRepository.tsx'), 'CourseMaterialsRepository');
const SuperAdminPaymentDashboard = lazyNamed(() => import('./pages/superadmin/SuperAdminPaymentDashboard.tsx'), 'SuperAdminPaymentDashboard');

// Public Pages
const PublicPortfolioPage = lazyNamed(() => import('./pages/public/PublicPortfolioPage.tsx'), 'PublicPortfolioPage');
const InstitutionalVerificationPage = lazyNamed(() => import('./pages/public/InstitutionalVerificationPage.tsx'), 'InstitutionalVerificationPage');

const MainApp: React.FC = () => {
  const { user, isLoading } = useAuth();
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/'
  );

  // Global modals for quiz & checklist triggering
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [activeChecklistModuleId, setActiveChecklistModuleId] = useState<string | null>(null);

  // Sync initial path or history
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(`${window.location.pathname}${window.location.search}`);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (path: string) => {
    setCurrentPath(path);
    window.history.pushState({}, '', path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Derive default home path for the user's role
  const getDefaultHome = () => {
    if (!user) return '/login';
    switch (user.role) {
      case 'STUDENT': return '/student/dashboard';
      case 'MENTOR': return '/mentor/dashboard';
      case 'BDE': return '/bde/dashboard';
      case 'ADMIN': return '/admin/dashboard';
      case 'SUPER_ADMIN': return '/super-admin/dashboard';
      default: return '/login';
    }
  };

  // RBAC Access Control Guard
  const isAuthorized = (path: string) => {
    if (!user) return false;
    if (user.role === 'SUPER_ADMIN') return true;
    if (path.startsWith('/profile') || path.startsWith('/settings')) return true;
    if (path.startsWith('/student') && user.role !== 'STUDENT') return false;
    if (path.startsWith('/mentor') && user.role !== 'MENTOR') return false;
    if (path.startsWith('/bde') && user.role !== 'BDE') return false;
    if (path.startsWith('/admin') && user.role !== 'ADMIN') return false;
    if (path.startsWith('/super-admin')) return false;
    return true;
  };

  const cleanCurrentPath = currentPath.split('?')[0] || '/';

  const resolvePublicPortfolioSlug = (): string | null => {
    if (typeof window !== 'undefined') {
      const host = (window.location.hostname || '').toLowerCase();
      for (const baseDomain of ['.deplorixtechnologies.site', '.deployrextechnologies.site']) {
        if (host.endsWith(baseDomain)) {
          const sub = host.slice(0, -baseDomain.length).split('.')[0];
          if (sub && !['www', 'app', 'learn', 'api', 'admin'].includes(sub)) {
            return sub;
          }
        }
      }
    }
    if (cleanCurrentPath.startsWith('/public/portfolio/')) {
      return decodeURIComponent(cleanCurrentPath.replace('/public/portfolio/', '').split('/')[0] || '');
    }
    if (cleanCurrentPath.startsWith('/p/')) {
      return decodeURIComponent(cleanCurrentPath.replace('/p/', '').split('/')[0] || '');
    }
    if (cleanCurrentPath.startsWith('/u/')) {
      return decodeURIComponent(cleanCurrentPath.replace('/u/', '').split('/')[0] || '');
    }
    return null;
  };

  const publicPortfolioSlug = resolvePublicPortfolioSlug();

  // Ensure activeRoute is always authorized for the logged-in user (never hijack public portfolio URLs)
  const effectiveRoute = user && !publicPortfolioSlug
    ? (cleanCurrentPath === '/student/modules'
      ? '/student/course'
      : cleanCurrentPath === '/' || !isAuthorized(cleanCurrentPath)
      ? getDefaultHome()
      : currentPath)
    : currentPath;

  // Seamlessly sync window location if path needed role normalization or logout
  useEffect(() => {
    if (user && !publicPortfolioSlug && currentPath !== effectiveRoute) {
      navigate(effectiveRoute);
    } else if (
      !isLoading &&
      !user &&
      !publicPortfolioSlug &&
      !cleanCurrentPath.startsWith('/verify') &&
      !cleanCurrentPath.startsWith('/verification') &&
      cleanCurrentPath !== '/' &&
      cleanCurrentPath !== '/login'
    ) {
      window.history.replaceState({}, '', '/login');
      setCurrentPath('/login');
    }
  }, [isLoading, user, currentPath, effectiveRoute, publicPortfolioSlug, cleanCurrentPath]);

  if (publicPortfolioSlug) {
    return (
      <Suspense fallback={<LoadingProgressScreen fullScreen title="Loading portfolio..." />}>
        <PublicPortfolioPage
          slug={publicPortfolioSlug}
          onBack={() => navigate(user ? getDefaultHome() : '/')}
        />
      </Suspense>
    );
  }

  if (isLoading) {
    return (
      <LoadingProgressScreen
        fullScreen
        title="Initializing DeploriX Learn"
        stages={[
          'Verifying session credentials...',
          'Loading curriculum & workspace...',
          'Syncing mentor & attendance data...',
          'Finalizing student dashboard...',
          '100% loaded',
        ]}
      />
    );
  }

  // Institutional Verification QR Route (Publicly accessible to any camera scan without login!)
  if (cleanCurrentPath.startsWith('/verify') || cleanCurrentPath.startsWith('/verification')) {
    return (
      <Suspense fallback={<LoadingProgressScreen fullScreen title="Loading verification..." />}>
        <InstitutionalVerificationPage onBack={() => navigate('/')} />
      </Suspense>
    );
  }

  // Unauthenticated -> Login Page
  if (!user) {
    return <LoginPage onLoginSuccess={(target) => navigate(target || getDefaultHome())} />;
  }

  const activeRoute = effectiveRoute.split('?')[0] || '/';

  // Router renderer
  const renderContent = () => {
    // Universal routes
    if (activeRoute === '/profile') {
      if (user?.role === 'STUDENT') {
        return <StudentProfilePage onNavigate={navigate} />;
      }
      return <ProfilePage />;
    }
    if (activeRoute === '/settings') {
      return user.role === 'SUPER_ADMIN' ? <SuperAdminSettingsPage /> : <ProfilePage />;
    }

    // Student Routes
    if (activeRoute === '/student/dashboard') {
      return (
        <StudentDashboard
          onNavigate={navigate}
          onOpenQuizModal={(quizId) => setActiveQuizId(quizId)}
        />
      );
    }
    if (activeRoute === '/student/course' || activeRoute === '/student/courses' || activeRoute === '/student/my-course') {
      return <MyCoursePage initialTab="course" onNavigate={navigate} />;
    }
    if (activeRoute === '/student/projects') {
      return <ProjectsPage />;
    }
    if (activeRoute === '/student/materials' || activeRoute === '/student/course-materials' || activeRoute === '/student/repository') {
      return <CourseMaterialsRepository onNavigate={navigate} allowUpload={false} />;
    }
    if (activeRoute === '/student/leetcode' || activeRoute === '/student/dsa' || activeRoute === '/student/coding-arena') {
      return <LeetCodeArenaPage />;
    }
    if (activeRoute === '/student/assignments' || activeRoute === '/student/assessments') {
      return <AssignmentsPage />;
    }
    if (activeRoute === '/student/progress' || activeRoute === '/student/curriculum-progress' || activeRoute === '/student/analytics') {
      return (
        <div className="space-y-6">
          <StudentProgressDashboard onNavigate={navigate} />
        </div>
      );
    }
    if (activeRoute === '/student/attendance') {
      return <AttendancePage />;
    }
    if (activeRoute === '/student/ledger' || activeRoute === '/student/academic-ledger') {
      return <StudentLedger onNavigate={navigate} />;
    }
    if (activeRoute === '/student/offer-letter' || activeRoute === '/student/offer-letters') {
      return <StudentOfferLetterPage onNavigate={navigate} />;
    }
    if (activeRoute === '/student/career' || activeRoute === '/student/career-hub') {
      return <CareerHubPage onNavigate={navigate} />;
    }
    if (activeRoute === '/student/jobs' || activeRoute === '/student/job-board' || activeRoute === '/student/linkedin-jobs') {
      return <StudentJobBoardPage onNavigate={navigate} />;
    }
    if (activeRoute === '/student/resume') {
      return <ResumeBuilderPage />;
    }
    if (activeRoute === '/student/portfolio') {
      return <PortfolioEditorPage onNavigate={navigate} />;
    }
    if (activeRoute === '/student/certificates') {
      return <CertificatesPage onNavigate={navigate} />;
    }
    if (activeRoute === '/student/achievements') {
      return <AchievementsPage onNavigate={navigate} />;
    }
    if (activeRoute === '/student/linkedin-generator' || activeRoute === '/student/linkedin') {
      return <LinkedInPostGeneratorPage onNavigate={navigate} />;
    }
    if (activeRoute === '/student/social-optimizer' || activeRoute === '/student/roadmap' || activeRoute === '/student/linkedin-github') {
      return <SocialOptimizerRoadmapPage onNavigate={navigate} />;
    }
    if (activeRoute === '/student/messages' || activeRoute === '/student/mentor') {
      return <StudentChatPage />;
    }
    if (activeRoute === '/student/meetings') {
      return <StudentMeetingsPage />;
    }
    if (activeRoute === '/student/ai') {
      return <AIAssistantPage />;
    }
    if (activeRoute === '/student/ai-interview') {
      return <AIInterviewPage onNavigate={navigate} />;
    }
    if (activeRoute === '/student/profile') {
      return <StudentProfilePage onNavigate={navigate} />;
    }

    // Mentor Routes
    if (activeRoute === '/mentor/dashboard') {
      return <MentorDashboard onNavigate={navigate} />;
    }
    if (activeRoute === '/mentor/students' || activeRoute.startsWith('/mentor/students/')) {
      return <MentorStudentsPage />;
    }
    if (activeRoute === '/mentor/materials' || activeRoute === '/mentor/batch-materials') {
      return <CourseMaterialsRepository onNavigate={navigate} allowUpload={true} />;
    }
    if (activeRoute === '/mentor/reviews') {
      return <MentorReviewsPage />;
    }
    if (activeRoute === '/mentor/classes') {
      return <MentorClassesPage />;
    }
    if (activeRoute === '/mentor/messages') {
      return <StudentChatPage />;
    }
    if (activeRoute === '/mentor/meetings') {
      return <StudentMeetingsPage />;
    }

    // BDE Routes
    if (activeRoute === '/bde/dashboard') {
      return <BDEDashboard onNavigate={navigate} />;
    }
    if (activeRoute === '/bde/commissions' || activeRoute === '/bde/conversions') {
      return <BDECommissionDashboard onNavigate={navigate} />;
    }
    if (activeRoute === '/bde/leads' || activeRoute === '/bde/payments' || activeRoute === '/bde/payment-links') {
      return <BDELeadsPage />;
    }
    if (activeRoute === '/bde/chats' || activeRoute === '/bde/whatsapp') {
      return <BDEWhatsAppChatPage onNavigate={navigate} />;
    }

    // Admin Routes
    if (activeRoute === '/admin/dashboard') {
      return <AdminDashboard onNavigate={navigate} />;
    }
    if (activeRoute === '/admin/students' || activeRoute === '/admin/batches') {
      return <AdminStudentsPage />;
    }
    if (activeRoute === '/admin/offer-letters' || activeRoute === '/admin/offer-letter') {
      return <AdminOfferLettersPage onNavigate={navigate} />;
    }
    if (activeRoute === '/admin/mentors' || activeRoute === '/admin/faculty') {
      return <AdminMentorsPage />;
    }
    if (activeRoute === '/admin/courses') {
      return <AdminCoursesPage onNavigate={navigate} />;
    }
    if (activeRoute === '/admin/materials' || activeRoute === '/admin/course-materials') {
      return <CourseMaterialsRepository onNavigate={navigate} allowUpload={true} />;
    }
    if (activeRoute === '/admin/classes') {
      return <MentorClassesPage />;
    }
    if (activeRoute === '/admin/meetings') {
      return <StudentMeetingsPage />;
    }
    if (activeRoute === '/admin/expenses' || activeRoute === '/admin/expense-tracker') {
      return <AdminExpenseTracker onNavigate={navigate} standalone />;
    }
    if (activeRoute === '/admin/finance' || activeRoute === '/admin/financial-overview') {
      return <SuperAdminFinancePage />;
    }
    if (activeRoute === '/admin/backups') {
      return <DataBackupRecovery onNavigate={navigate} standalone />;
    }
    if (activeRoute === '/admin/invoices' || activeRoute === '/admin/invoice-generator') {
      // Invoices restricted exclusively to Super Admin
      return <AdminDashboard onNavigate={navigate} />;
    }
    if (activeRoute === '/admin/reports') {
      return <SuperAdminReportsPage />;
    }

    // Super Admin Routes
    if (activeRoute === '/super-admin/dashboard') {
      return <SuperAdminDashboard onNavigate={navigate} />;
    }
    if (activeRoute === '/super-admin/approvals') {
      return <SuperAdminApprovalsPage onNavigate={navigate} />;
    }
    if (activeRoute === '/super-admin/credentials' || activeRoute === '/super-admin/onboarding') {
      return <SuperAdminCredentialsPage />;
    }
    if (activeRoute === '/super-admin/users') {
      return <SuperAdminUsersPage />;
    }
    if (activeRoute === '/super-admin/permissions') {
      return <SuperAdminPermissionsPage />;
    }
    if (activeRoute === '/super-admin/finance') {
      return <SuperAdminFinancePage />;
    }
    if (activeRoute === '/super-admin/payments' || activeRoute === '/superadmin/payments' || activeRoute === '/super-admin/admissions') {
      return <SuperAdminPaymentDashboard onNavigate={navigate} />;
    }
    if (activeRoute === '/super-admin/invoices' || activeRoute === '/super-admin/invoice-generator') {
      return <InvoiceGenerator onNavigate={navigate} />;
    }
    if (activeRoute === '/super-admin/backups' || activeRoute === '/super-admin/backup-recovery') {
      return <DataBackupRecovery onNavigate={navigate} standalone />;
    }
    if (activeRoute === '/super-admin/audit') {
      return <SuperAdminAuditLogsPage />;
    }
    if (activeRoute === '/super-admin/reports') {
      return <SuperAdminReportsPage />;
    }
    if (activeRoute === '/super-admin/settings') {
      return <SuperAdminSettingsPage />;
    }
    if (activeRoute === '/profile' || activeRoute.startsWith('/profile')) {
      if (user?.role === 'STUDENT') {
        return <StudentProfilePage onNavigate={navigate} />;
      }
      return <ProfilePage />;
    }

    // Fallback to role home
    return <StudentDashboard onNavigate={navigate} />;
  };

  return (
    <AppShell currentPath={activeRoute} onNavigate={navigate}>
      <AppErrorBoundary>
        <Suspense fallback={<LoadingProgressScreen title="Loading view..." />}>
          {renderContent()}
        </Suspense>
      </AppErrorBoundary>

      {/* Global Quiz Modal */}
      {activeQuizId && (
        <Suspense fallback={null}>
          <QuizModal
            isOpen={!!activeQuizId}
            onClose={() => setActiveQuizId(null)}
            quizId={activeQuizId}
            onQuizPassed={(qId, modId) => {
              setActiveChecklistModuleId(modId);
            }}
          />
        </Suspense>
      )}

      {/* Global Career Checklist Modal */}
      {activeChecklistModuleId && (
        <Suspense fallback={null}>
          <CareerChecklistModal
            isOpen={!!activeChecklistModuleId}
            onClose={() => setActiveChecklistModuleId(null)}
            moduleId={activeChecklistModuleId}
            onUnlockedSuccess={(nextMod) => {
              navigate('/student/course');
            }}
          />
        </Suspense>
      )}
    </AppShell>
  );
};

export function App() {
  return (
    <ThemeProvider>
      <NotificationProvider>
        <AuthProvider>
          <AttendanceSessionProvider>
            <MainApp />
          </AttendanceSessionProvider>
        </AuthProvider>
      </NotificationProvider>
    </ThemeProvider>
  );
}

export default App;
