import React, { useState, useEffect } from 'react';
import { Sidebar } from './Sidebar.tsx';
import { TopNavigation } from './TopNavigation.tsx';
import { NotificationsDrawer } from './NotificationsDrawer.tsx';
import { GlobalSearchModal } from './GlobalSearchModal.tsx';
import { ChangePasswordModal } from '../common/ChangePasswordModal.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { subscribeToNotifications, FirestoreNotification } from '../../services/firebase.ts';
import { Bell, X, ArrowRight, Zap, Radio } from 'lucide-react';

import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts.ts';
import { useNotification } from '../../context/NotificationContext.tsx';

interface AppShellProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentPath,
  onNavigate,
  children,
}) => {
  const { user } = useAuth();
  const { info } = useNotification();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  // Real-time Live Floating Role Alert State
  const [activeAlert, setActiveAlert] = useState<FirestoreNotification | null>(null);

  // Global Keyboard Shortcuts (Ctrl+K for search, Ctrl+D for dashboard, Ctrl+M for modules/courses, Ctrl+J for jobs, etc.)
  useKeyboardShortcuts([
    {
      key: 'k',
      ctrlOrMeta: true,
      action: () => setIsSearchOpen((prev) => !prev),
      description: 'Toggle Global Search',
      preventInInput: false,
    },
    {
      key: 'd',
      ctrlOrMeta: true,
      action: () => {
        if (!user) return;
        const dashMap: Record<string, string> = {
          STUDENT: '/student/dashboard',
          MENTOR: '/mentor/dashboard',
          BDE: '/bde/dashboard',
          ADMIN: '/admin/dashboard',
          SUPER_ADMIN: '/super-admin/dashboard',
        };
        const dest = dashMap[user.role] || '/';
        onNavigate(dest);
        info(`Navigated to ${user.role.replace('_', ' ')} Dashboard`, 'Navigation');
      },
      description: 'Quick Jump to Dashboard',
    },
    {
      key: 'm',
      ctrlOrMeta: true,
      action: () => {
        if (!user) return;
        if (user.role === 'STUDENT') onNavigate('/student/course');
        else if (user.role === 'MENTOR') onNavigate('/mentor/classes');
        else if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') onNavigate('/admin/courses');
      },
      description: 'Jump to Courses / Curriculum',
    },
    {
      key: 'j',
      ctrlOrMeta: true,
      action: () => {
        if (user?.role === 'STUDENT') {
          onNavigate('/student/jobs');
          info('Opened DeploriX Job Board', 'Career Hub');
        }
      },
      description: 'Open DeploriX Job Board',
    },
  ]);

  // Real-time Firestore Listener for Role Alerts (BDE, Mentor, Admin, Student)
  useEffect(() => {
    if (!user) return;

    const unsubscribe = subscribeToNotifications(
      user.id,
      user.role || 'STUDENT',
      () => {}, // general collection updates handled in TopNavigation
      (newAlert) => {
        // Trigger live floating push banner for the user's role
        setActiveAlert(newAlert);
        const timer = setTimeout(() => {
          setActiveAlert((current) => (current?.id === newAlert.id ? null : current));
        }, 7000);
        return () => clearTimeout(timer);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [user]);

  // If user has first_login flag set, force Change Password modal
  const requireFirstLoginPasswordChange = Boolean(user && user.first_login);

  return (
    <div className="min-h-screen bg-[#F3F4FA] dark:bg-slate-950 flex flex-col antialiased text-slate-800 dark:text-slate-100 transition-colors duration-200 relative">
      {/* Real-time Role Alert Live Toast Banner */}
      {activeAlert && (
        <div className="fixed top-20 right-4 sm:right-6 z-50 max-w-sm w-full bg-slate-900 text-white rounded-2xl p-4 shadow-2xl border border-indigo-500/30 animate-in slide-in-from-top-4 duration-300">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/30">
                {activeAlert.recipient_role || 'LIVE'} ALERT
              </span>
            </div>
            <button
              onClick={() => setActiveAlert(null)}
              className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-2.5 space-y-1">
            <h4 className="text-xs font-bold text-white tracking-tight">{activeAlert.title}</h4>
            <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">{activeAlert.message}</p>
          </div>

          {activeAlert.link && (
            <div className="mt-3 flex justify-end">
              <button
                onClick={() => {
                  onNavigate(activeAlert.link!);
                  setActiveAlert(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-[11px] font-bold text-white transition cursor-pointer"
              >
                <span>View & Action</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Sidebar Navigation */}
      <Sidebar
        currentPath={currentPath}
        onNavigate={onNavigate}
        isOpen={isSidebarOpen}
        onCloseMobile={() => setIsSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <TopNavigation
          currentPath={currentPath}
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          onOpenChangePassword={() => setIsChangePasswordOpen(true)}
          onNavigate={onNavigate}
        />

        {/* Content Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Modals & Drawers */}
      <NotificationsDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        onNavigate={onNavigate}
      />

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={onNavigate}
      />

      <ChangePasswordModal
        isOpen={isChangePasswordOpen || requireFirstLoginPasswordChange}
        onClose={() => setIsChangePasswordOpen(false)}
        isFirstLogin={requireFirstLoginPasswordChange}
      />
    </div>
  );
};
