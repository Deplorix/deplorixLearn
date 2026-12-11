import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../../context/AuthContext.tsx';
import { api } from '../../../services/api.ts';
import {
  subscribeToActivityFeed,
  FirestoreActivity,
} from '../../../services/firebase.ts';
import { formatExactDateTime, formatScheduledSlot } from '../../../utils/dateTime.ts';
import {
  CheckCircle2,
  Clock,
  Calendar,
  BookOpen,
  Code2,
  Flame,
  Award,
  ArrowRight,
  ChevronRight,
  Video,
  CalendarClock,
} from 'lucide-react';

interface StudentActivityFeedProps {
  onNavigate?: (path: string) => void;
  courseTitle?: string;
}

interface UpcomingDeadlineItem {
  id: string;
  title: string;
  due: string;
  type: 'ASSIGNMENT' | 'PROJECT' | 'CLASS' | 'APPOINTMENT';
  urgent: boolean;
  link: string;
  sortTime: number;
}

export const StudentActivityFeed: React.FC<StudentActivityFeedProps> = ({
  onNavigate,
  courseTitle = 'Active Enrolled Track',
}) => {
  const { user } = useAuth();
  const [activities, setActivities] = useState<FirestoreActivity[]>([]);
  const [upcomingDeadlines, setUpcomingDeadlines] = useState<UpcomingDeadlineItem[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'PROGRESS' | 'MODULES' | 'DEADLINES'>('ALL');
  const [isLoading, setIsLoading] = useState(true);

  const loadBackendFeed = useCallback(async () => {
    if (!user) return;
    try {
      const [backendActivities, assignments, projectsResp, meetings, classes] = await Promise.all([
        api.getActivities(undefined, 25).catch(() => []),
        api.getAssignments().catch(() => []),
        api.getProjects().catch(() => ({ projects: [] })),
        api.getMeetings().catch(() => []),
        api.getClasses().catch(() => []),
      ]);

      const adaptedActivities: FirestoreActivity[] = (Array.isArray(backendActivities) ? backendActivities : []).map((a: any) => ({
        id: a.id,
        user_id: a.user_id || user.id,
        user_name: a.user_name || user.name,
        user_role: a.user_role || user.role,
        activity_type: a.activity_type || 'MODULE_COMPLETED',
        title: a.title,
        description: a.description || '',
        xp_awarded: a.xp_awarded,
        timestamp: a.timestamp || a.created_at || new Date().toISOString(),
      }));

      setActivities((prev) => {
        const merged = new Map<string, FirestoreActivity>();
        adaptedActivities.forEach((a) => merged.set(a.id, a));
        prev.forEach((p) => {
          if (!merged.has(p.id)) merged.set(p.id, p);
        });
        return Array.from(merged.values()).sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
      });

      const items: UpcomingDeadlineItem[] = [];
      const nowMs = Date.now();
      const twoDaysMs = 48 * 3600 * 1000;

      (Array.isArray(assignments) ? assignments : []).forEach((asgn: any) => {
        if (!asgn?.due_date) return;
        const dueMs = new Date(asgn.due_date).getTime();
        if (Number.isNaN(dueMs) || dueMs < nowMs - 24 * 3600 * 1000) return;
        items.push({
          id: `asgn_${asgn.id}`,
          title: asgn.title,
          due: formatExactDateTime(asgn.due_date),
          type: 'ASSIGNMENT',
          urgent: dueMs - nowMs <= twoDaysMs,
          link: '/student/assignments',
          sortTime: dueMs,
        });
      });

      const projectsList = Array.isArray(projectsResp?.projects)
        ? projectsResp.projects
        : Array.isArray(projectsResp)
        ? projectsResp
        : [];
      projectsList.forEach((proj: any) => {
        if (!proj?.deadline && !proj?.due_date) return;
        const rawDue = proj.deadline || proj.due_date;
        const dueMs = new Date(rawDue).getTime();
        if (Number.isNaN(dueMs) || dueMs < nowMs - 24 * 3600 * 1000) return;
        items.push({
          id: `proj_${proj.id}`,
          title: proj.title,
          due: formatExactDateTime(rawDue),
          type: 'PROJECT',
          urgent: dueMs - nowMs <= twoDaysMs,
          link: '/student/projects',
          sortTime: dueMs,
        });
      });

      (Array.isArray(classes) ? classes : []).forEach((cls: any) => {
        if (cls.status === 'COMPLETED' || cls.status === 'CANCELLED') return;
        const slotIso = cls.scheduled_at || (cls.date && cls.time ? `${cls.date}T${cls.time}` : cls.date);
        const slotMs = slotIso ? new Date(slotIso).getTime() : NaN;
        if (Number.isNaN(slotMs) || slotMs < nowMs - 6 * 3600 * 1000) return;
        items.push({
          id: `cls_${cls.id}`,
          title: cls.topic || cls.title || 'Scheduled Live Class',
          due: formatScheduledSlot(cls.date, cls.time, cls.scheduled_at),
          type: 'CLASS',
          urgent: slotMs - nowMs <= twoDaysMs,
          link: '/student/attendance',
          sortTime: slotMs,
        });
      });

      (Array.isArray(meetings) ? meetings : []).forEach((mtg: any) => {
        if (mtg.status === 'COMPLETED' || mtg.status === 'CANCELLED' || mtg.status === 'DECLINED') return;
        const slotIso = mtg.scheduled_at || (mtg.date && mtg.time ? `${mtg.date}T${mtg.time}` : mtg.date);
        const slotMs = slotIso ? new Date(slotIso).getTime() : NaN;
        if (Number.isNaN(slotMs) || slotMs < nowMs - 6 * 3600 * 1000) return;
        items.push({
          id: `mtg_${mtg.id}`,
          title: `${mtg.topic || 'Mentor Appointment'}${mtg.status === 'PENDING_APPROVAL' ? ' (Pending)' : ''}`,
          due: formatScheduledSlot(mtg.date, mtg.time, mtg.scheduled_at),
          type: 'APPOINTMENT',
          urgent: mtg.status === 'CONFIRMED' && slotMs - nowMs <= twoDaysMs,
          link: '/student/meetings',
          sortTime: slotMs,
        });
      });

      items.sort((a, b) => a.sortTime - b.sortTime);
      setUpcomingDeadlines(items.slice(0, 6));
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadBackendFeed();

    const handleRealtimeRefresh = (evt: Event) => {
      const detail = (evt as CustomEvent).detail;
      if (detail?.event && detail.event !== 'connected') {
        loadBackendFeed();
      }
    };
    window.addEventListener('dlx:realtime', handleRealtimeRefresh);

    const unsubscribe = subscribeToActivityFeed(
      user?.id || 'all',
      undefined,
      (liveActivities: FirestoreActivity[]) => {
        if (liveActivities && liveActivities.length > 0) {
          setActivities((prev) => {
            const merged = new Map<string, FirestoreActivity>();
            liveActivities.forEach((a: FirestoreActivity) => merged.set(a.id, a));
            prev.forEach((p) => {
              if (!merged.has(p.id)) merged.set(p.id, p);
            });
            return Array.from(merged.values()).sort(
              (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            );
          });
        }
      }
    );

    return () => {
      unsubscribe();
      window.removeEventListener('dlx:realtime', handleRealtimeRefresh);
    };
  }, [user?.id, loadBackendFeed]);

  const filteredActivities = activities.filter((act) => {
    if (filter === 'ALL') return true;
    if (filter === 'MODULES') {
      return act.activity_type === 'MODULE_COMPLETED' || act.activity_type === 'QUIZ_PASSED';
    }
    if (filter === 'DEADLINES') return act.activity_type === 'DEADLINE_ALERT';
    if (filter === 'PROGRESS') {
      return (
        act.activity_type === 'LEETCODE_SOLVED' ||
        act.activity_type === 'ASSIGNMENT_SUBMITTED' ||
        act.activity_type === 'STREAK_MILESTONE'
      );
    }
    return true;
  });

  const getActivityIcon = (type: FirestoreActivity['activity_type']) => {
    switch (type) {
      case 'MODULE_COMPLETED':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
      case 'DEADLINE_ALERT':
        return <Clock className="w-4 h-4 text-rose-500" />;
      case 'LEETCODE_SOLVED':
        return <Code2 className="w-4 h-4 text-purple-600" />;
      case 'QUIZ_PASSED':
        return <Award className="w-4 h-4 text-blue-600" />;
      case 'STREAK_MILESTONE':
        return <Flame className="w-4 h-4 text-amber-500" />;
      default:
        return <BookOpen className="w-4 h-4 text-slate-600" />;
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
            Learning Activity &amp; Upcoming Schedule
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Track real lesson completions, class lectures, mentor appointments, and deadlines for {courseTitle}.
          </p>
        </div>

        <button
          onClick={() => onNavigate?.('/student/meetings')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-all shadow-xs cursor-pointer shrink-0 whitespace-nowrap"
        >
          <CalendarClock className="w-4 h-4" />
          <span>Book Mentor Appointment</span>
        </button>
      </div>

      {/* Upcoming Deadlines & Scheduled Sessions Highlight Bar */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50/70 via-indigo-50/50 to-blue-50/70 border border-purple-100/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-purple-700" />
            <span className="text-xs font-bold uppercase tracking-wider text-purple-900">
              Upcoming Deadlines, Classes &amp; Appointments
            </span>
          </div>
          <span className="text-[11px] font-semibold text-purple-700 tabular-nums">
            {upcomingDeadlines.length} Scheduled
          </span>
        </div>

        {upcomingDeadlines.length === 0 ? (
          <p className="text-xs text-slate-600 bg-white/80 rounded-xl p-3 border border-purple-100/60">
            No upcoming assignments, live lectures, or mentor appointments scheduled right now.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {upcomingDeadlines.map((dl) => (
              <div
                key={dl.id}
                onClick={() => onNavigate?.(dl.link)}
                className="p-3 bg-white/90 rounded-xl border border-purple-100/60 shadow-2xs hover:border-purple-300 hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-1.5">
                  <h5 className="text-xs font-bold text-slate-900 line-clamp-1">{dl.title}</h5>
                  {dl.urgent && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-rose-100 text-rose-700 border border-rose-200 shrink-0">
                      Soon
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between mt-2 text-[11px] font-medium text-slate-600 tabular-nums">
                  <span className="flex items-center gap-1">
                    {dl.type === 'CLASS' ? (
                      <Video className="w-3 h-3 text-purple-600" />
                    ) : (
                      <Calendar className="w-3 h-3 text-purple-600" />
                    )}
                    <span>{dl.due}</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3 text-xs font-semibold text-slate-600">
        <button
          onClick={() => setFilter('ALL')}
          className={`py-1.5 px-3 rounded-lg transition-all cursor-pointer ${
            filter === 'ALL'
              ? 'bg-purple-100/70 text-purple-800 font-bold'
              : 'hover:bg-slate-100 text-slate-600'
          }`}
        >
          All Activity ({activities.length})
        </button>
        <button
          onClick={() => setFilter('MODULES')}
          className={`py-1.5 px-3 rounded-lg transition-all cursor-pointer ${
            filter === 'MODULES'
              ? 'bg-emerald-100/70 text-emerald-800 font-bold'
              : 'hover:bg-slate-100 text-slate-600'
          }`}
        >
          Completed Lessons &amp; Quizzes
        </button>
        <button
          onClick={() => setFilter('PROGRESS')}
          className={`py-1.5 px-3 rounded-lg transition-all cursor-pointer ${
            filter === 'PROGRESS'
              ? 'bg-blue-100/70 text-blue-800 font-bold'
              : 'hover:bg-slate-100 text-slate-600'
          }`}
        >
          Submissions &amp; Coding
        </button>
        <button
          onClick={() => setFilter('DEADLINES')}
          className={`py-1.5 px-3 rounded-lg transition-all cursor-pointer ${
            filter === 'DEADLINES'
              ? 'bg-rose-100/70 text-rose-800 font-bold'
              : 'hover:bg-slate-100 text-slate-600'
          }`}
        >
          Alerts
        </button>
      </div>

      {/* Activities Timeline List */}
      <div className="space-y-3">
        {isLoading && activities.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 font-medium">
            Loading your real-time activity log...
          </div>
        ) : filteredActivities.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400 font-medium">
            No learning activities logged in this view yet. Complete a lesson or submit an assignment to record your progress with exact timestamps.
          </div>
        ) : (
          filteredActivities.map((act) => (
            <div
              key={act.id}
              className="p-3.5 rounded-2xl bg-slate-50/70 hover:bg-slate-50 border border-slate-100/80 transition-all flex items-start gap-3.5 group"
            >
              <div className="w-9 h-9 rounded-xl bg-white shadow-2xs border border-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                {getActivityIcon(act.activity_type)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <h4 className="text-xs font-bold text-slate-900 group-hover:text-purple-700 transition-colors">
                    {act.title}
                  </h4>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    {act.xp_awarded && (
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                        +{act.xp_awarded} XP
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                      {formatExactDateTime(act.timestamp)}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {act.description}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Navigation Link */}
      <div className="pt-2 flex items-center justify-between text-xs font-semibold text-slate-500">
        <span className="text-[11px] text-slate-400">
          Verified activity ledger with exact date &amp; time records.
        </span>
        {onNavigate && (
          <button
            onClick={() => onNavigate('/student/course')}
            className="text-purple-600 hover:text-purple-700 font-bold inline-flex items-center gap-1 hover:underline cursor-pointer"
          >
            <span>View Syllabus Modules</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
