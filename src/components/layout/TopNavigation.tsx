import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { ProfileDropdown } from './ProfileDropdown.tsx';
import { NotificationDropdown } from './NotificationDropdown.tsx';
import { api } from '../../services/api.ts';
import { subscribeToNotifications } from '../../services/firebase.ts';
import { realtimeNotificationService } from '../../services/realtimeNotifications.ts';
import {
  Menu,
  Search,
  Sun,
  Moon,
  WifiOff,
  Download,
  RefreshCw,
  PanelLeftOpen,
} from 'lucide-react';

interface TopNavigationProps {
  onToggleSidebar: () => void;
  onToggleDesktopSidebar?: () => void;
  isDesktopSidebarCollapsed?: boolean;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenChangePassword: () => void;
  onNavigate: (path: string) => void;
  currentPath: string;
}

export const TopNavigation: React.FC<TopNavigationProps> = ({
  onToggleSidebar,
  onToggleDesktopSidebar,
  isDesktopSidebarCollapsed = false,
  onOpenSearch,
  onOpenNotifications,
  onOpenChangePassword,
  onNavigate,
  currentPath,
}) => {
  const { user, isOfflineMode, pendingSyncCount } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [unreadCount, setUnreadCount] = useState(0);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const handleInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    try {
      installPrompt.prompt();
      await installPrompt.userChoice;
    } catch {}
    setInstallPrompt(null);
  };

  useEffect(() => {
    let unsubscribe = () => {};
    let unsubscribeRealtime = () => {};

    const fetchUnread = async () => {
      try {
        const notifs = await api.getNotifications();
        setUnreadCount(Array.isArray(notifs) ? notifs.filter((n) => !n.is_read).length : 0);
      } catch {
        // quiet
      }
    };

    const handleRealtimeRefresh = (evt: Event) => {
      const detail = (evt as CustomEvent).detail;
      if (detail?.entity === 'NOTIFICATION' || detail?.event === 'notification_created') {
        fetchUnread();
      }
    };

    if (user) {
      fetchUnread();
      window.addEventListener('dlx:realtime', handleRealtimeRefresh);
      window.addEventListener('dlx:notifications:updated', fetchUnread);

      unsubscribe = subscribeToNotifications(
        user.id,
        user.role || 'STUDENT',
        (liveNotifs) => {
          if (liveNotifs) {
            setUnreadCount(liveNotifs.filter((n) => !n.is_read).length);
          }
        }
      );

      unsubscribeRealtime = realtimeNotificationService.subscribe(() => {
        fetchUnread();
      });
    }

    return () => {
      unsubscribe();
      unsubscribeRealtime();
      window.removeEventListener('dlx:realtime', handleRealtimeRefresh);
      window.removeEventListener('dlx:notifications:updated', fetchUnread);
    };
  }, [user, currentPath]);

  // Derive title from path
  const getPageTitle = () => {
    const parts = currentPath.split('/').filter(Boolean);
    if (parts.length === 0) return 'Dashboard';
    const last = parts[parts.length - 1];
    return last.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  };

  return (
    <header className="sticky top-0 z-30 h-18 bg-white/65 dark:bg-slate-900/90 backdrop-blur-xl border-b border-[#EDE9FE]/80 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 transition-colors duration-200">
      {/* Left: Mobile & Desktop Sidebar Toggle & Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleSidebar}
          className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden cursor-pointer"
          aria-label="Toggle Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        {onToggleDesktopSidebar && isDesktopSidebarCollapsed && (
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-2 text-slate-600 dark:text-slate-300 hover:text-purple-700 hover:bg-purple-50 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            aria-label="Slide sidebar open"
            title="Show sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        <div className="hidden sm:block min-w-0">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
            {getPageTitle()}
          </h2>
          <p className="text-[11px] font-medium text-slate-400 dark:text-slate-400 truncate">
            DeploriX Learn Operating System
          </p>
        </div>
      </div>

      {/* Middle: Search Box */}
      <div className="flex-1 max-w-md hidden md:block">
        <button
          onClick={onOpenSearch}
          className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-slate-400 dark:text-slate-400 bg-white/90 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 border border-[#E9D5FF]/80 dark:border-slate-700/60 rounded-full transition-all text-left shadow-[0_2px_12px_-3px_rgba(124,58,237,0.10)]"
        >
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-400" />
            <span>Search academy records...</span>
          </div>
          <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-400 dark:text-slate-400">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {isOfflineMode && (
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-200 text-[11px] font-bold"
            title="Working from verified offline cache. Changes auto-sync once back online."
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Offline Mode</span>
            {pendingSyncCount > 0 && (
              <span className="tabular-nums text-[10px] bg-amber-200/70 dark:bg-amber-800 px-1 rounded">
                {pendingSyncCount} queued
              </span>
            )}
          </div>
        )}

        {!isOfflineMode && pendingSyncCount > 0 && (
          <button
            onClick={() => api.flushOfflineOutbox().catch(() => {})}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-700/50 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold cursor-pointer"
            title="Sync queued offline actions"
          >
            <RefreshCw className="w-3 h-3 animate-spin" />
            <span className="tabular-nums">Syncing {pendingSyncCount}</span>
          </button>
        )}

        {installPrompt && (
          <button
            onClick={handleInstallClick}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install App</span>
          </button>
        )}

        {/* Global Dark / Light Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 text-slate-600 dark:text-amber-400 hover:text-purple-700 dark:hover:text-amber-300 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-all border border-slate-200/60 dark:border-slate-700"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Mobile Search Icon */}
        <button
          onClick={onOpenSearch}
          className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors md:hidden"
        >
          <Search className="w-5 h-5" />
        </button>

        {/* Centralized Notifications Dropdown */}
        <NotificationDropdown
          onNavigate={onNavigate}
          onOpenFullDrawer={onOpenNotifications}
        />

        {/* Profile Dropdown */}
        <ProfileDropdown
          onNavigate={onNavigate}
          onOpenChangePassword={onOpenChangePassword}
          onOpenNotifications={onOpenNotifications}
        />
      </div>
    </header>
  );
};
