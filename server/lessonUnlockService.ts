import type { Course, CourseModule, Lesson, Quiz, StudentProfile } from './types.ts';
import {
  toUtcYmd,
  countWeekdaysInclusive,
  addWeekdaysToYmd,
  getNextWeekdayYmd,
  isWeekendYmd,
} from './attendanceSync.ts';

function formatReadableDate(isoYmd: string): string {
  const [y, m, d] = isoYmd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export interface HydratedLesson extends Lesson {
  day_number: number;
  day_schedule: string;
  unlock_date: string;
  is_unlocked: boolean;
  is_date_unlocked: boolean;
  is_previous_completed: boolean;
  lock_reason: string;
}

export interface CourseProgressionMeta {
  enrollment_date: string;
  today_date: string;
  current_calendar_day: number;
  total_days: number;
  unlocked_days_count: number;
  completed_days_count: number;
  next_locked_day?: number;
  next_unlock_date?: string;
  next_lock_reason?: string;
}

/**
 * Orders lessons sequentially across a course's modules (order ascending, then lesson order ascending)
 * and computes strict Day 1 -> Day 2 -> Day 3 unlocking based on Mon–Fri study days (Sat & Sun excluded):
 *   1) Working days elapsed from student.enrollment_date (Day N requires workingDaysElapsed >= N - 1)
 *   2) Previous day's class viewed or completed (Day N requires Day N-1 viewed/completed)
 */
export function hydrateCourseForStudent(params: {
  course: Course;
  modules: CourseModule[];
  lessons: Lesson[];
  quizzes: Quiz[];
  student?: StudentProfile | null;
}) {
  const { course, modules, lessons, quizzes, student } = params;
  const sortedModules = [...modules].sort((a, b) => (a.order || 0) - (b.order || 0));
  const moduleOrderMap = new Map<string, number>();
  sortedModules.forEach((m, idx) => moduleOrderMap.set(m.id, m.order || idx + 1));

  const sortedLessons = [...lessons].sort((a, b) => {
    const modDiff = (moduleOrderMap.get(a.module_id) ?? 999) - (moduleOrderMap.get(b.module_id) ?? 999);
    if (modDiff !== 0) return modDiff;
    if ((a.day_number || 0) !== (b.day_number || 0)) {
      return (a.day_number || 0) - (b.day_number || 0);
    }
    return (a.order || 0) - (b.order || 0);
  });

  const enrollmentYmd = toUtcYmd(student?.enrollment_date);
  const firstStudyYmd = getNextWeekdayYmd(enrollmentYmd);
  const todayYmd = toUtcYmd(new Date());
  const weekdaysCounted = todayYmd < enrollmentYmd
    ? 0
    : countWeekdaysInclusive(firstStudyYmd, todayYmd);
  const daysElapsed = Math.max(0, weekdaysCounted - 1);
  const currentCalendarDay = Math.max(1, weekdaysCounted || 1);

  const completedIds = new Set(student?.completed_lesson_ids || []);
  const viewedIds = new Set(student?.viewed_lesson_ids || []);

  // Track cumulative sequential chain so Day N requires ALL Days 1..N-1 to have been seen/completed
  let previousChainSatisfied = true;

  const hydratedLessons: HydratedLesson[] = sortedLessons.map((les, index) => {
    const dayNumber = les.day_number && les.day_number > 0 ? les.day_number : index + 1;
    const unlockDate = addWeekdaysToYmd(firstStudyYmd, dayNumber - 1);
    const daySchedule =
      les.day_schedule && les.day_schedule.toLowerCase().includes('day')
        ? les.day_schedule
        : `Day ${String(dayNumber).padStart(2, '0')}${les.day_schedule ? ` · ${les.day_schedule}` : ''}`;

    // Admin / Mentor / Guest preview gets all unlocked; Students follow strict Date + Previous-Day logic
    if (!student) {
      return {
        ...les,
        day_number: dayNumber,
        day_schedule: daySchedule,
        unlock_date: unlockDate,
        is_unlocked: true,
        is_date_unlocked: true,
        is_previous_completed: true,
        lock_reason: '',
      };
    }

    const isDateUnlocked = dayNumber === 1 || daysElapsed >= dayNumber - 1;
    const isPrevDone = dayNumber === 1 || previousChainSatisfied;
    const isUnlocked = dayNumber === 1 || (isDateUnlocked && isPrevDone);

    let lockReason = '';
    if (!isUnlocked) {
      if (!isPrevDone && !isDateUnlocked) {
        lockReason = `Complete Day ${dayNumber - 1} class first. Scheduled to unlock on ${formatReadableDate(unlockDate)} (Study Day ${dayNumber}, Mon–Fri).`;
      } else if (!isPrevDone) {
        lockReason = `Watch and complete Day ${dayNumber - 1} class first to unlock Day ${dayNumber}.`;
      } else if (!isDateUnlocked) {
        lockReason = `Locked by schedule · Unlocks on ${formatReadableDate(unlockDate)} (Study Day ${dayNumber}, Sat & Sun excluded).`;
      }
    }

    // Current lesson satisfies "seen" for Day N+1 if it is either completed or viewed
    const currentSatisfied = completedIds.has(les.id) || viewedIds.has(les.id);
    previousChainSatisfied = previousChainSatisfied && currentSatisfied;

    return {
      ...les,
      day_number: dayNumber,
      day_schedule: daySchedule,
      unlock_date: unlockDate,
      is_unlocked: isUnlocked,
      is_date_unlocked: isDateUnlocked,
      is_previous_completed: isPrevDone,
      lock_reason: lockReason,
    };
  });

  // Unlock any module that contains at least one unlocked lesson (or is module 0)
  const unlockedModuleIds = new Set<string>(student?.unlocked_module_ids || []);
  if (sortedModules[0]) unlockedModuleIds.add(sortedModules[0].id);
  for (const hl of hydratedLessons) {
    if (hl.is_unlocked) unlockedModuleIds.add(hl.module_id);
  }

  const nextLocked = hydratedLessons.find((l) => !l.is_unlocked);
  const progression: CourseProgressionMeta = {
    enrollment_date: enrollmentYmd,
    today_date: todayYmd,
    current_calendar_day: Math.min(Math.max(1, hydratedLessons.length || 1), currentCalendarDay),
    total_days: hydratedLessons.length,
    unlocked_days_count: hydratedLessons.filter((l) => l.is_unlocked).length,
    completed_days_count: hydratedLessons.filter((l) => completedIds.has(l.id)).length,
    next_locked_day: nextLocked?.day_number,
    next_unlock_date: nextLocked?.unlock_date,
    next_lock_reason: nextLocked?.lock_reason,
  };

  return {
    course,
    modules: sortedModules.map((m, idx) => ({
      ...m,
      is_unlocked: !student || idx === 0 || unlockedModuleIds.has(m.id),
    })),
    lessons: hydratedLessons,
    quizzes,
    unlocked_module_ids: Array.from(unlockedModuleIds),
    progression,
  };
}
