import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { api } from '../../services/api.ts';
import {
  realtimeNotificationService,
  RealtimeNotificationPayload,
  RealtimeNotificationType,
} from '../../services/realtimeNotifications.ts';
import { subscribeToNotifications } from '../../services/firebase.ts';
import { formatExactDateTime } from '../../utils/dateTime.ts';
import {
  Bell,
  Check,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Megaphone,
  TrendingUp,
  FileCheck2,
  Layers,
  CalendarClock,
  ChevronRight,
} from 'lucide-react';

interface NotificationDropdownProps {
  onNavigate: (path: string) => void;
  onOpenFullDrawer: () => void;
}

export type DropdownTab =
  | 'ALL'
  | 'DEADLINES'
  | 'FEEDBACK'
  | 'MENTOR'
  | 'PROGRESS'
  | 'ANNOUNCEMENTS';

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({
  onNavigate,
  onOpenFullDrawer,
}) => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DropdownTab>('ALL');
  const [notifications, setNotifications] = useState<RealtimeNotificationPayload[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let unsubscribeFirestore = () => {};
    let unsubscribeRealtime = () => {};

    const loadNotifications = async () => {
      try {
        const data = await api.getNotifications();
        if (Array.isArray(data)) {
          const mapped: RealtimeNotificationPayload[] = data
            .map((item: any) => ({
              id: item.id,
              type: normalizeNotificationType(item.type),
              title: item.title || 'Notification',
              message: item.message || item.body || '',
              link: item.link || '/student/dashboard',
              priority: item.priority || 'NORMAL',
              sender_name: item.sender_name || 'DeploriX Academic Hub',
              is_read: Boolean(item.is_read),
              created_at: item.created_at || item.timestamp || new Date().toISOString(),
            }))
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          setNotifications(mapped);
          setUnreadCount(mapped.filter((n) => !n.is_read).length);
        } else {
          setNotifications([]);
          setUnreadCount(0);
        }
      } catch {
        setNotifications([]);
        setUnreadCount(0);
      }
    };

    if (user) {
      loadNotifications();
    }

    const handleRealtimeRefresh = (evt: Event) => {
      const detail = (evt as CustomEvent).detail;
      if (detail?.entity === 'NOTIFICATION' || detail?.event === 'notification_created') {
        loadNotifications();
      }
    };

    const handleLocalSync = () => {
      loadNotifications();
    };

    window.addEventListener('dlx:realtime', handleRealtimeRefresh);
    window.addEventListener('dlx:notifications:updated', handleLocalSync);

    unsubscribeRealtime = realtimeNotificationService.subscribe((incoming) => {
      setNotifications((prev) => {
        if (prev.some((n) => n.id === incoming.id)) return prev;
        const next = [
          {
            ...incoming,
            type: normalizeNotificationType(incoming.type),
          },
          ...prev,
        ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setUnreadCount(next.filter((n) => !n.is_read).length);
        return next;
      });
    });

    if (user) {
      unsubscribeFirestore = subscribeToNotifications(
        user.id,
        user.role || 'STUDENT',
        (liveFirestoreNotifs) => {
          if (liveFirestoreNotifs && liveFirestoreNotifs.length > 0) {
            setNotifications((prev) => {
              const combined = [...prev];
              liveFirestoreNotifs.forEach((fn) => {
                const idx = combined.findIndex((c) => c.id === fn.id);
                const item: RealtimeNotificationPayload = {
                  id: fn.id,
                  type: normalizeNotificationType(fn.type),
                  title: fn.title,
                  message: fn.message,
                  link: fn.link || '/student/dashboard',
                  priority: fn.priority || 'NORMAL',
                  sender_name: fn.sender_name || 'DeploriX Faculty',
                  is_read: fn.is_read,
                  created_at: fn.created_at,
                };
                if (idx >= 0) {
                  combined[idx] = item;
                } else {
                  combined.unshift(item);
                }
              });
              combined.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
              setUnreadCount(combined.filter((n) => !n.is_read).length);
              return combined;
            });
          }
        }
      );
    }

    return () => {
      unsubscribeRealtime();
      unsubscribeFirestore();
      window.removeEventListener('dlx:realtime', handleRealtimeRefresh);
      window.removeEventListener('dlx:notifications:updated', handleLocalSync);
    };
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleToggle = () => {
    setIsOpen((prev) => !prev);
  };

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount(updated.filter((n) => !n.is_read).length);
      return updated;
    });
    try {
      await api.markNotificationRead(id);
      window.dispatchEvent(new CustomEvent('dlx:notifications:updated'));
    } catch {
      // quiet fallback
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    try {
      await api.markAllNotificationsRead();
      window.dispatchEvent(new CustomEvent('dlx:notifications:updated'));
    } catch {
      // quiet fallback
    }
  };

  const handleNotificationClick = (item: RealtimeNotificationPayload) => {
    if (!item.is_read) {
      handleMarkAsRead(item.id);
    }
    setIsOpen(false);
    if (item.link) {
      onNavigate(item.link);
    }
  };

  const filteredList = notifications.filter((notif) => {
    if (activeTab === 'ALL') return true;
    if (activeTab === 'DEADLINES') return notif.type === 'DEADLINE' || notif.type === 'ASSIGNMENT';
    if (activeTab === 'FEEDBACK') return notif.type === 'FEEDBACK';
    if (activeTab === 'MENTOR') return notif.type === 'MENTOR_UPDATE' || notif.type === 'MENTOR_MESSAGE';
    if (activeTab === 'PROGRESS') return notif.type === 'STUDENT_PROGRESS';
    if (activeTab === 'ANNOUNCEMENTS') {
      return (
        notif.type === 'ADMIN_ANNOUNCEMENT' ||
        notif.type === 'BATCH_UPDATE' ||
        notif.type === 'COURSE_MATERIAL'
      );
    }
    return true;
  });

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        onClick={handleToggle}
        className={`relative p-2 rounded-full transition-all border cursor-pointer ${
          isOpen
            ? 'bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700'
            : 'text-slate-600 dark:text-slate-300 hover:text-purple-700 dark:hover:text-purple-400 hover:bg-slate-100 dark:hover:bg-slate-800 border-transparent hover:border-slate-200 dark:hover:border-slate-700'
        }`}
        aria-label="View notifications"
        title="Notifications Hub"
      >
        <Bell className="w-5 h-5" />

        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-full bg-purple-600 text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white dark:border-slate-900 shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Floating Dropdown Panel */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 sm:w-[440px] max-w-[94vw] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 overflow-hidden flex flex-col max-h-[85vh]">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black text-slate-900 dark:text-white tracking-tight">
                  Notifications Hub
                </h3>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 text-[10px] font-extrabold">
                    {unreadCount} unread
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                Live updates with exact date &amp; time
              </p>
            </div>

            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="px-2.5 py-1 rounded-xl text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/60 transition-colors cursor-pointer whitespace-nowrap"
                title="Mark all notifications as read"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'ALL', label: 'All' },
                { id: 'DEADLINES', label: 'Deadlines' },
                { id: 'FEEDBACK', label: 'Feedback' },
                { id: 'MENTOR', label: 'Appointments' },
                { id: 'PROGRESS', label: 'Progress' },
                { id: 'ANNOUNCEMENTS', label: 'Updates' },
              ] as const
            ).map((tab) => {
              const count = notifications.filter((n) => {
                if (tab.id === 'ALL') return true;
                if (tab.id === 'DEADLINES') return n.type === 'DEADLINE' || n.type === 'ASSIGNMENT';
                if (tab.id === 'FEEDBACK') return n.type === 'FEEDBACK';
                if (tab.id === 'MENTOR') return n.type === 'MENTOR_UPDATE' || n.type === 'MENTOR_MESSAGE';
                if (tab.id === 'PROGRESS') return n.type === 'STUDENT_PROGRESS';
                if (tab.id === 'ANNOUNCEMENTS') {
                  return (
                    n.type === 'ADMIN_ANNOUNCEMENT' ||
                    n.type === 'BATCH_UPDATE' ||
                    n.type === 'COURSE_MATERIAL'
                  );
                }
                return true;
              }).length;

              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1 ${
                    isSelected
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  {count > 0 && (
                    <span
                      className={`text-[9px] px-1 rounded-full ${
                        isSelected
                          ? 'bg-purple-700 text-purple-100'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Notifications Scroll List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 max-h-[420px]">
            {filteredList.length === 0 ? (
              <div className="py-12 text-center px-4 space-y-2">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                  <Bell className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  No notifications yet
                </h4>
                <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                  Real notifications for uploaded course materials, YouTube lectures, mentor appointments, and evaluations will appear here in real time.
                </p>
              </div>
            ) : (
              filteredList.map((item) => {
                const iconMeta = getNotificationIconMeta(item.type);
                const IconComponent = iconMeta.icon;

                return (
                  <div
                    key={item.id}
                    onClick={() => handleNotificationClick(item)}
                    className={`p-3.5 sm:p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer flex items-start gap-3 relative group ${
                      !item.is_read ? 'bg-purple-50/30 dark:bg-purple-950/20' : ''
                    }`}
                  >
                    {!item.is_read && (
                      <span className="absolute top-4 left-1.5 w-1.5 h-1.5 rounded-full bg-purple-600" />
                    )}

                    <div
                      className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 border ${iconMeta.color}`}
                    >
                      <IconComponent className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                          {iconMeta.label}
                        </span>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {item.priority === 'URGENT' && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 font-extrabold">
                              URGENT
                            </span>
                          )}
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{formatExactDateTime(item.created_at)}</span>
                        </div>
                      </div>

                      <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                        {item.title}
                      </h4>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {item.message}
                      </p>

                      {item.sender_name && (
                        <div className="text-[10px] text-slate-400 font-medium pt-0.5">
                          From: {item.sender_name}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 self-center opacity-0 group-hover:opacity-100 transition-opacity">
                      {!item.is_read && (
                        <button
                          onClick={(e) => handleMarkAsRead(item.id, e)}
                          className="p-1 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                          title="Mark as read"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex items-center justify-between text-xs">
            <button
              onClick={() => {
                setIsOpen(false);
                onOpenFullDrawer();
              }}
              className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Open Full Notification Center</span>
              <ExternalLink className="w-3 h-3" />
            </button>

            <span className="text-[10px] text-slate-400 font-medium">
              Verified Server Stream
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

function normalizeNotificationType(rawType: string): RealtimeNotificationType {
  const t = (rawType || '').toUpperCase();
  if (t.includes('DEADLINE')) return 'DEADLINE';
  if (t.includes('FEEDBACK') || t.includes('GRADE') || t.includes('REVIEW')) return 'FEEDBACK';
  if (t.includes('MENTOR_UPDATE') || t.includes('MEETING') || t.includes('APPOINTMENT')) return 'MENTOR_UPDATE';
  if (t.includes('MENTOR_MESSAGE') || t.includes('CHAT')) return 'MENTOR_MESSAGE';
  if (t.includes('PROGRESS') || t.includes('STREAK') || t.includes('XP') || t.includes('QUIZ')) return 'STUDENT_PROGRESS';
  if (t.includes('MATERIAL')) return 'COURSE_MATERIAL';
  if (t.includes('BATCH') || t.includes('CLASS')) return 'BATCH_UPDATE';
  if (t.includes('ANNOUNCEMENT') || t.includes('SYSTEM')) return 'ADMIN_ANNOUNCEMENT';
  return 'ASSIGNMENT';
}

function getNotificationIconMeta(type: RealtimeNotificationType) {
  switch (type) {
    case 'DEADLINE':
      return {
        label: 'Deadline',
        icon: AlertCircle,
        color: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800',
      };
    case 'FEEDBACK':
      return {
        label: 'Evaluation',
        icon: CheckCircle2,
        color: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
      };
    case 'MENTOR_UPDATE':
    case 'MENTOR_MESSAGE':
      return {
        label: 'Mentor & Appointment',
        icon: CalendarClock,
        color: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
      };
    case 'STUDENT_PROGRESS':
      return {
        label: 'Progress',
        icon: TrendingUp,
        color: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800',
      };
    case 'ADMIN_ANNOUNCEMENT':
    case 'BATCH_UPDATE':
      return {
        label: 'Class & Announcement',
        icon: Megaphone,
        color: 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800',
      };
    case 'COURSE_MATERIAL':
      return {
        label: 'Course Material',
        icon: Layers,
        color: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800',
      };
    default:
      return {
        label: 'Assignment',
        icon: FileCheck2,
        color: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800',
      };
  }
}
