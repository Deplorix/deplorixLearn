import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { api } from '../../services/api.ts';
import { realtimeNotificationService } from '../../services/realtimeNotifications.ts';
import { formatExactDateTime, formatScheduledSlot } from '../../utils/dateTime.ts';
import {
  Clock,
  AlertCircle,
  BookOpen,
  ArrowRight,
  FileCheck2,
  CalendarClock,
  Video,
  FolderGit2,
} from 'lucide-react';

export type ActivityCategory = 'ALL' | 'COURSE_UPDATES' | 'COMPLETIONS' | 'MILESTONES';

export interface StreamActivityItem {
  id: string;
  category: 'COURSE_UPDATE' | 'PEER_COMPLETION' | 'MILESTONE_DEADLINE';
  title: string;
  description: string;
  author_name?: string;
  badge_label?: string;
  timestamp: string;
  due_date?: string;
  link?: string;
  urgency?: 'NORMAL' | 'HIGH' | 'URGENT';
}

interface RealtimeActivityStreamWidgetProps {
  onNavigate?: (path: string) => void;
  standalone?: boolean;
}

export const RealtimeActivityStreamWidget: React.FC<RealtimeActivityStreamWidgetProps> = ({
  onNavigate,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ActivityCategory>('ALL');
  const [activities, setActivities] = useState<StreamActivityItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadRealStream = useCallback(async () => {
    if (!user) return;
    try {
      const [backendActs, materials, classes, meetings] = await Promise.all([
        api.getActivities(undefined, 20).catch(() => []),
        api.getMaterials().catch(() => []),
        api.getClasses().catch(() => []),
        api.getMeetings().catch(() => []),
      ]);

      const stream: StreamActivityItem[] = [];

      (Array.isArray(backendActs) ? backendActs : []).forEach((act: any) => {
        stream.push({
          id: `act_${act.id}`,
          category:
            act.activity_type === 'DEADLINE_ALERT'
              ? 'MILESTONE_DEADLINE'
              : act.activity_type === 'COURSE_MATERIAL'
              ? 'COURSE_UPDATE'
              : 'PEER_COMPLETION',
          title: act.title,
          description: act.description || '',
          author_name: act.user_name,
          badge_label: String(act.activity_type || 'ACTIVITY').replace(/_/g, ' '),
          timestamp: act.timestamp || act.created_at || new Date().toISOString(),
          link: user.role === 'STUDENT' ? '/student/course' : '/mentor/courses',
          urgency: 'NORMAL',
        });
      });

      (Array.isArray(materials) ? materials : []).slice(0, 6).forEach((mat: any) => {
        stream.push({
          id: `mat_${mat.id}`,
          category: 'COURSE_UPDATE',
          title: `Material Uploaded: ${mat.title}`,
          description: mat.description || `${mat.course_title || 'Course'} · ${mat.file_type || 'PDF'}`,
          author_name: mat.uploaded_by || 'Academic Faculty',
          badge_label: mat.course_title || 'Course Material',
          timestamp: mat.created_at || new Date().toISOString(),
          link: user.role === 'STUDENT' ? '/student/materials' : '/admin/materials',
          urgency: 'NORMAL',
        });
      });

      const uniqueClasses = new Map<string, any>();
      (Array.isArray(classes) ? classes : []).forEach((cls: any) => {
        const title = String(cls.topic || cls.title || '').trim().toLowerCase();
        const scheduledSlot = String(cls.scheduled_at || `${cls.date || ''}T${cls.time || ''}`)
          .trim()
          .toLowerCase();
        const identityParts = [
          cls.batch_id,
          cls.course_id,
          cls.module_id,
          cls.lesson_id,
          title,
          scheduledSlot,
          cls.mentor_id || cls.mentor_name,
        ];
        const identity = title && scheduledSlot
          ? identityParts.map((value) => String(value || '').trim().toLowerCase()).join('|')
          : String(cls.id || `${title}|${scheduledSlot}`);
        if (!uniqueClasses.has(identity)) uniqueClasses.set(identity, cls);
      });

      Array.from(uniqueClasses.values()).slice(0, 6).forEach((cls: any) => {
        const slot = formatScheduledSlot(cls.date, cls.time, cls.scheduled_at);
        stream.push({
          id: `cls_${cls.id}`,
          category: 'MILESTONE_DEADLINE',
          title: `Class Session: ${cls.topic || cls.title}`,
          description: `${cls.course_title || 'Live Lecture'} with ${cls.mentor_name || 'Faculty Mentor'}`,
          author_name: cls.mentor_name || 'Faculty Mentor',
          badge_label: cls.youtube_url || cls.video_url ? 'In-App YouTube Class' : 'Live Class',
          timestamp: cls.created_at || cls.scheduled_at || new Date().toISOString(),
          due_date: slot,
          link: user.role === 'STUDENT' ? '/student/attendance' : '/mentor/classes',
          urgency: 'HIGH',
        });
      });

      (Array.isArray(meetings) ? meetings : []).slice(0, 6).forEach((mtg: any) => {
        const slot = formatScheduledSlot(mtg.date, mtg.time, mtg.scheduled_at);
        stream.push({
          id: `mtg_${mtg.id}`,
          category: 'MILESTONE_DEADLINE',
          title: `Mentor Appointment: ${mtg.topic || '1-on-1 Session'}`,
          description: `Status: ${mtg.status || 'CONFIRMED'} · ${mtg.student_name || 'Student'} with ${mtg.mentor_name || 'Mentor'}`,
          author_name: mtg.mentor_name || mtg.student_name,
          badge_label: `Appointment · ${mtg.status || 'Scheduled'}`,
          timestamp: mtg.updated_at || mtg.created_at || new Date().toISOString(),
          due_date: slot,
          link: user.role === 'STUDENT' ? '/student/meetings' : '/mentor/meetings',
          urgency: mtg.status === 'PENDING_APPROVAL' ? 'URGENT' : 'HIGH',
        });
      });

      const unique = new Map<string, StreamActivityItem>();
      stream.forEach((item) => {
        if (!unique.has(item.id)) unique.set(item.id, item);
      });

      const sorted = Array.from(unique.values()).sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      setActivities(sorted);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadRealStream();

    const handleRealtimeRefresh = (evt: Event) => {
      const detail = (evt as CustomEvent).detail;
      if (detail?.event && detail.event !== 'connected') {
        loadRealStream();
      }
    };
    window.addEventListener('dlx:realtime', handleRealtimeRefresh);

    const unsub = realtimeNotificationService.subscribe((notification) => {
      const newAct: StreamActivityItem = {
        id: `notif_${notification.id}`,
        category:
          notification.type === 'COURSE_MATERIAL' || notification.type === 'BATCH_UPDATE'
            ? 'COURSE_UPDATE'
            : notification.type === 'ASSIGNMENT' ||
              notification.type === 'DEADLINE' ||
              notification.type === 'MENTOR_UPDATE'
            ? 'MILESTONE_DEADLINE'
            : 'PEER_COMPLETION',
        title: notification.title,
        description: notification.message,
        author_name: notification.sender_name || 'DeploriX Academic Council',
        badge_label: 'Live Update',
        timestamp: notification.created_at || new Date().toISOString(),
        link: notification.link,
        urgency: notification.priority || 'NORMAL',
      };

      setActivities((prev) => {
        if (prev.some((a) => a.id === newAct.id)) return prev;
        return [newAct, ...prev];
      });
    });

    return () => {
      unsub();
      window.removeEventListener('dlx:realtime', handleRealtimeRefresh);
    };
  }, [loadRealStream]);

  const filteredActivities = activities.filter((item) => {
    if (activeTab === 'ALL') return true;
    if (activeTab === 'COURSE_UPDATES') return item.category === 'COURSE_UPDATE';
    if (activeTab === 'COMPLETIONS') return item.category === 'PEER_COMPLETION';
    if (activeTab === 'MILESTONES') return item.category === 'MILESTONE_DEADLINE';
    return true;
  });

  return (
    <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 dark:border-slate-800 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            Academy Updates &amp; Schedule Stream
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live updates from uploaded course materials, YouTube class schedules, mentor appointments, and milestones.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl overflow-x-auto scrollbar-none">
          {(
            [
              { id: 'ALL', label: 'All Updates' },
              { id: 'COURSE_UPDATES', label: 'Materials & Courses' },
              { id: 'MILESTONES', label: 'Classes & Appointments' },
              { id: 'COMPLETIONS', label: 'Progress' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stream Items List */}
      <div className="space-y-3">
        {isLoading && filteredActivities.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500">
            Loading live academy feed...
          </div>
        ) : filteredActivities.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500">
            No live updates recorded yet. Uploaded materials, scheduled classes, and mentor appointments will appear here automatically.
          </div>
        ) : (
          filteredActivities.slice(0, 12).map((item) => {
            const isCourse = item.category === 'COURSE_UPDATE';
            const isPeer = item.category === 'PEER_COMPLETION';

            return (
              <div
                key={item.id}
                className="group p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-800 hover:border-purple-200 dark:hover:border-purple-900/60 hover:shadow-xs transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                      isCourse
                        ? 'bg-purple-100/80 dark:bg-purple-950/60 border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400'
                        : isPeer
                        ? 'bg-emerald-100/80 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400'
                        : 'bg-blue-100/80 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400'
                    }`}
                  >
                    {isCourse ? (
                      <FolderGit2 className="w-5 h-5" />
                    ) : isPeer ? (
                      <FileCheck2 className="w-5 h-5" />
                    ) : item.title.startsWith('Class') ? (
                      <Video className="w-5 h-5" />
                    ) : item.title.startsWith('Mentor') ? (
                      <CalendarClock className="w-5 h-5" />
                    ) : (
                      <AlertCircle className="w-5 h-5" />
                    )}
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider ${
                          isCourse
                            ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                            : isPeer
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                            : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        {item.badge_label || item.category.replace('_', ' ')}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-purple-500" />
                        <span>{formatExactDateTime(item.timestamp)}</span>
                      </span>
                      {item.due_date && (
                        <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                          · Scheduled: {item.due_date}
                        </span>
                      )}
                    </div>

                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                      {item.title}
                    </h4>

                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.description}
                    </p>

                    {item.author_name && (
                      <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 pt-0.5">
                        By <strong className="text-slate-700 dark:text-slate-300">{item.author_name}</strong>
                      </p>
                    )}
                  </div>
                </div>

                {item.link && onNavigate && (
                  <button
                    onClick={() => onNavigate(item.link!)}
                    className="self-end sm:self-center shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900 border border-purple-200 dark:border-purple-800 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
