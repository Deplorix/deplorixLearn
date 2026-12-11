import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  realtimeNotificationService,
  RealtimeNotificationPayload,
  RealtimeNotificationType,
} from '../../services/realtimeNotifications.ts';
import { formatExactDateTime } from '../../utils/dateTime.ts';
import {
  X,
  Check,
  Bell,
  ExternalLink,
  Clock,
  Send,
  CheckCircle2,
  MessageSquare,
  Megaphone,
  TrendingUp,
  Plus,
  Layers,
  FolderGit2,
  FileCheck2,
  CalendarClock,
} from 'lucide-react';

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (link: string) => void;
}

export type NotificationCategory =
  | 'ALL'
  | 'ASSIGNMENT'
  | 'BATCH_UPDATE'
  | 'MENTOR_MESSAGE'
  | 'COURSE_MATERIAL'
  | 'ADMIN_ANNOUNCEMENT'
  | 'STUDENT_PROGRESS';

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<RealtimeNotificationPayload[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<NotificationCategory>('ALL');
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState<string | null>(null);

  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastType, setBroadcastType] = useState<RealtimeNotificationType>('ADMIN_ANNOUNCEMENT');
  const [broadcastPriority, setBroadcastPriority] = useState<'NORMAL' | 'HIGH' | 'URGENT'>('HIGH');
  const [targetRole, setTargetRole] = useState<'ALL' | 'STUDENT' | 'MENTOR' | 'BDE'>('STUDENT');

  const canSendOfficialAlert =
    user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN' || user?.role === 'MENTOR';

  const loadNotifications = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const remote = await api.getNotifications();
      if (Array.isArray(remote)) {
        const adapted: RealtimeNotificationPayload[] = remote
          .map((r: any) => ({
            id: r.id,
            recipient_id: r.user_id || user?.id,
            recipient_role: user?.role || 'STUDENT',
            title: r.title,
            message: r.message,
            type: (r.type || 'ADMIN_ANNOUNCEMENT') as RealtimeNotificationType,
            link: r.link,
            is_read: Boolean(r.is_read),
            created_at: r.created_at || new Date().toISOString(),
            priority: r.priority || 'NORMAL',
            sender_name: r.sender_name || 'DeploriX Academic Hub',
          }))
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setNotifications(adapted);
      } else {
        setNotifications([]);
      }
    } catch {
      setNotifications([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && user) {
      loadNotifications();
    }
  }, [isOpen, user?.id]);

  useEffect(() => {
    const unsubscribe = realtimeNotificationService.subscribe((liveNotif) => {
      setNotifications((prev) => {
        if (prev.some((n) => n.id === liveNotif.id)) return prev;
        return [liveNotif, ...prev].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });
    });

    const handleRealtimeRefresh = (evt: Event) => {
      const detail = (evt as CustomEvent).detail;
      if (detail?.entity === 'NOTIFICATION' || detail?.event === 'notification_created') {
        loadNotifications();
      }
    };

    window.addEventListener('dlx:realtime', handleRealtimeRefresh);

    return () => {
      unsubscribe();
      window.removeEventListener('dlx:realtime', handleRealtimeRefresh);
    };
  }, [user?.id]);

  const handleMarkAsRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    try {
      await api.markNotificationRead(id);
      window.dispatchEvent(new CustomEvent('dlx:notifications:updated'));
    } catch {
      // quiet fallback
    }
  };

  const handleMarkAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    try {
      await api.markAllNotificationsRead();
      window.dispatchEvent(new CustomEvent('dlx:notifications:updated'));
    } catch {
      // quiet fallback
    }
  };

  const handleBroadcastSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) return;

    let targetLink = '/student/dashboard';
    if (broadcastType === 'ASSIGNMENT') targetLink = '/student/assignments';
    if (broadcastType === 'BATCH_UPDATE') targetLink = '/student/attendance';
    if (broadcastType === 'MENTOR_MESSAGE' || broadcastType === 'MENTOR_UPDATE') {
      targetLink = '/student/meetings';
    }
    if (broadcastType === 'COURSE_MATERIAL') targetLink = '/student/materials';

    setIsSendingBroadcast(true);
    setBroadcastFeedback(null);
    try {
      await realtimeNotificationService.broadcast({
        type: broadcastType,
        title: broadcastTitle.trim(),
        message: broadcastMessage.trim(),
        link: targetLink,
        priority: broadcastPriority,
        sender_name: user?.name || 'DeploriX Administration',
        recipient_role: targetRole,
      });

      setBroadcastTitle('');
      setBroadcastMessage('');
      setIsBroadcasting(false);
      setBroadcastFeedback(`Official notification dispatched at ${formatExactDateTime(new Date())}.`);
      setTimeout(() => setBroadcastFeedback(null), 5000);
    } catch (err: any) {
      setBroadcastFeedback(err?.message || 'Unable to dispatch notification.');
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  const filteredNotifications = notifications.filter((notif) => {
    if (activeTab === 'ALL') return true;
    if (activeTab === 'ASSIGNMENT') return notif.type === 'ASSIGNMENT' || notif.type === 'DEADLINE';
    if (activeTab === 'BATCH_UPDATE') return notif.type === 'BATCH_UPDATE';
    if (activeTab === 'MENTOR_MESSAGE') {
      return notif.type === 'MENTOR_MESSAGE' || notif.type === 'MENTOR_UPDATE';
    }
    if (activeTab === 'COURSE_MATERIAL') return notif.type === 'COURSE_MATERIAL';
    if (activeTab === 'ADMIN_ANNOUNCEMENT') return notif.type === 'ADMIN_ANNOUNCEMENT';
    if (activeTab === 'STUDENT_PROGRESS') return notif.type === 'STUDENT_PROGRESS';
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const getCategoryMeta = (type: RealtimeNotificationType) => {
    switch (type) {
      case 'ASSIGNMENT':
      case 'DEADLINE':
        return {
          label: 'Assignment',
          icon: FileCheck2,
          color: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
        };
      case 'BATCH_UPDATE':
        return {
          label: 'Class & Schedule',
          icon: Layers,
          color: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        };
      case 'MENTOR_UPDATE':
        return {
          label: 'Mentor Appointment',
          icon: CalendarClock,
          color: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
        };
      case 'MENTOR_MESSAGE':
        return {
          label: 'Mentor Message',
          icon: MessageSquare,
          color: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
        };
      case 'COURSE_MATERIAL':
        return {
          label: 'Course Material',
          icon: FolderGit2,
          color: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        };
      case 'STUDENT_PROGRESS':
        return {
          label: 'Progress',
          icon: TrendingUp,
          color: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        };
      default:
        return {
          label: 'Announcement',
          icon: Megaphone,
          color: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
        };
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md sm:max-w-lg bg-white dark:bg-slate-900 shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 transition-all">
          {/* Header */}
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 sticky top-0 z-10 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3 mb-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-xs">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Notifications &amp; Alerts</span>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 text-[11px] font-black rounded-full bg-purple-600 text-white">
                        {unreadCount} new
                      </span>
                    )}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Exact timestamps for classes, materials &amp; mentor appointments
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllAsRead}
                    className="p-1.5 text-xs text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 rounded-lg font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                    title="Mark all as read"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline text-[11px]">Mark Read</span>
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                  aria-label="Close drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {canSendOfficialAlert && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Official Cohort &amp; Student Broadcast
                </span>
                <button
                  onClick={() => setIsBroadcasting(!isBroadcasting)}
                  className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isBroadcasting ? 'Close Composer' : 'Send Official Announcement'}</span>
                </button>
              </div>
            )}

            {broadcastFeedback && (
              <div className="mt-2.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {broadcastFeedback}
              </div>
            )}

            {/* Official Broadcast Form */}
            {canSendOfficialAlert && isBroadcasting && (
              <form
                onSubmit={handleBroadcastSubmit}
                className="mt-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-purple-200 dark:border-purple-800/50 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                    <Megaphone className="w-3.5 h-3.5 text-purple-600" />
                    <span>Publish Official Notification</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsBroadcasting(false)}
                    className="text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
                <input
                  type="text"
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="Notification Headline"
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
                  required
                />
                <textarea
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="Write the exact announcement details..."
                  rows={2}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none"
                  required
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={broadcastType}
                    onChange={(e) => setBroadcastType(e.target.value as any)}
                    className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="ADMIN_ANNOUNCEMENT">Announcement</option>
                    <option value="BATCH_UPDATE">Class Schedule</option>
                    <option value="COURSE_MATERIAL">Course Material</option>
                    <option value="ASSIGNMENT">Assignment</option>
                    <option value="MENTOR_UPDATE">Appointment</option>
                  </select>
                  <select
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value as any)}
                    className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="STUDENT">Students</option>
                    <option value="MENTOR">Mentors</option>
                    <option value="BDE">BDE Team</option>
                    <option value="ALL">All Users</option>
                  </select>
                  <select
                    value={broadcastPriority}
                    onChange={(e) => setBroadcastPriority(e.target.value as any)}
                    className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSendingBroadcast}
                    className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSendingBroadcast ? 'Sending...' : 'Send Notification'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pt-3 scrollbar-none">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'COURSE_MATERIAL', label: 'Materials' },
                  { id: 'BATCH_UPDATE', label: 'Classes' },
                  { id: 'MENTOR_MESSAGE', label: 'Appointments' },
                  { id: 'ASSIGNMENT', label: 'Assignments' },
                  { id: 'ADMIN_ANNOUNCEMENT', label: 'Announcements' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Notifications List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {isLoading && notifications.length === 0 ? (
              <div className="py-20 text-center">
                <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="text-xs text-slate-400 font-medium">Loading notifications...</p>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="py-20 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6 text-slate-400" />
                </div>
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  No notifications in this category
                </h4>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  Real-time alerts from course material uploads, YouTube class schedules, and mentor appointments will appear here with exact timestamps.
                </p>
              </div>
            ) : (
              filteredNotifications.map((notif) => {
                const meta = getCategoryMeta(notif.type);
                const IconComponent = meta.icon;
                const isUnread = !notif.is_read;

                return (
                  <div
                    key={notif.id}
                    className={`p-4 rounded-2xl border transition-all relative group ${
                      isUnread
                        ? 'bg-purple-50/40 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800/80 shadow-xs'
                        : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800/80 hover:border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${meta.color}`}>
                          <IconComponent className="w-4 h-4" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide border ${meta.color}`}>
                              {meta.label}
                            </span>
                            {notif.priority === 'URGENT' && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-500 text-white">
                                Urgent
                              </span>
                            )}
                            {notif.priority === 'HIGH' && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-white">
                                High
                              </span>
                            )}
                            {isUnread && (
                              <span className="w-2 h-2 rounded-full bg-purple-600 inline-block" />
                            )}
                          </div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                            {notif.title}
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {notif.message}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            {notif.sender_name && (
                              <span className="font-semibold text-slate-600 dark:text-slate-300">
                                {notif.sender_name}
                              </span>
                            )}
                            <span className="flex items-center gap-1 tabular-nums">
                              <Clock className="w-3 h-3 text-purple-500" />
                              <span>{formatExactDateTime(notif.created_at)}</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        {isUnread && (
                          <button
                            onClick={() => handleMarkAsRead(notif.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/40 transition-colors cursor-pointer"
                            title="Mark as read"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {notif.link && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex justify-end">
                        <button
                          onClick={() => {
                            handleMarkAsRead(notif.id);
                            onNavigate(notif.link!);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-600 dark:text-purple-400 hover:text-purple-700 hover:underline cursor-pointer"
                        >
                          <span>Open Details</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between text-xs text-slate-400">
            <span>DeploriX Verified Notification Feed</span>
            <button
              onClick={loadNotifications}
              className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
