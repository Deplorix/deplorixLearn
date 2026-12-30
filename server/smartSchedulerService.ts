import { db } from './db.ts';
import type { CourseModule, Quiz, StudentProfile, User } from './types.ts';
import type { HydratedLesson } from './lessonUnlockService.ts';
import {
  toUtcYmd,
  ymdToUtcMs,
  addDaysToYmd,
  isWeekendYmd,
  getUtcWeekdayLabel,
  computeResidencyMetrics,
  getNextWeekdayYmd,
  MINIMUM_ATTENDANCE_SESSION_SECONDS,
} from './attendanceSync.ts';

export type SchedulerDayStatus =
  | 'WEEKEND'
  | 'ABSENT'
  | 'PRESENT'
  | 'LATE'
  | 'TODAY'
  | 'UPCOMING'
  | 'OUTSIDE_WINDOW';

export interface SmartSchedulerMakeupTask {
  id: string;
  task_type:
    | 'OPEN_LESSON'
    | 'OPEN_ASSIGNMENT'
    | 'OPEN_QUIZ'
    | 'OPEN_PRACTICE'
    | 'REGULARIZE_ATTENDANCE';
  title: string;
  subtitle: string;
  estimated_minutes: number;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  target_date: string;
  study_day_number: number | null;
  route: string;
  lesson_id?: string;
  quiz_id?: string;
  assignment_id?: string;
  is_unlocked?: boolean;
  completed: boolean;
}

export interface SmartSchedulerLessonRef {
  id: string;
  module_id: string;
  module_title: string;
  title: string;
  day_number: number;
  duration: string;
  type: string;
  video_url?: string;
  description?: string;
  code_starter?: string;
  language?: string;
  unlock_date: string;
  is_unlocked: boolean;
  is_completed: boolean;
  is_viewed: boolean;
  lock_reason: string;
}

export interface SmartSchedulerDay {
  date: string;
  day_of_month: number;
  day_of_week: string;
  is_weekend: boolean;
  is_today: boolean;
  in_residency_window: boolean;
  study_day_number: number | null;
  status: SchedulerDayStatus;
  attendance_remark: string;
  scheduled_lesson: SmartSchedulerLessonRef | null;
  scheduled_lessons?: SmartSchedulerLessonRef[];
  makeup_tasks: SmartSchedulerMakeupTask[];
}

export interface SmartSchedulerPayload {
  month: string;
  month_label: string;
  available_months: string[];
  summary: {
    enrollment_date: string;
    first_study_date: string;
    valid_until: string;
    validity_days: number;
    elapsed_study_days: number;
    remaining_study_days: number;
    current_study_day: number;
    present_days: number;
    late_days: number;
    absent_days: number;
    weekend_days_in_month: number;
    attendance_percentage: number;
    total_makeup_tasks: number;
    completed_makeup_tasks: number;
    excluded_weekends_rule: 'SAT_SUN_EXCLUDED';
    is_today_weekend: boolean;
  };
  month_days: SmartSchedulerDay[];
  absent_days: SmartSchedulerDay[];
}

function matchesStudentRecord(
  entry: { student_id?: string; deplorix_id?: string },
  student: StudentProfile
): boolean {
  const stuDid = (student.deplorix_id || '').trim().toUpperCase();
  const entryDid = (entry.deplorix_id || '').trim().toUpperCase();
  return (
    entry.student_id === student.user_id ||
    entry.student_id === student.id ||
    (Boolean(stuDid) && entryDid === stuDid)
  );
}

function resolveRequestedMonth(monthInput?: string | null, fallbackYmd?: string): { year: number; month: number; ym: string } {
  if (monthInput && /^\d{4}-\d{2}$/.test(monthInput.trim())) {
    const [y, m] = monthInput.trim().split('-').map(Number);
    if (y >= 2020 && y <= 2040 && m >= 1 && m <= 12) {
      return {
        year: y,
        month: m,
        ym: `${y}-${String(m).padStart(2, '0')}`,
      };
    }
  }
  const ref = toUtcYmd(fallbackYmd);
  const [y, m] = ref.split('-').map(Number);
  return {
    year: y,
    month: m,
    ym: `${y}-${String(m).padStart(2, '0')}`,
  };
}

function listAvailableMonths(startYmd: string, endYmd: string, currentYmd: string): string[] {
  const minYmd = startYmd < currentYmd ? startYmd : currentYmd;
  const maxYmd = endYmd > currentYmd ? endYmd : currentYmd;
  const [sy, sm] = minYmd.split('-').map(Number);
  const [ey, em] = maxYmd.split('-').map(Number);

  const months: string[] = [];
  let y = sy;
  let m = sm;
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard < 36) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
    guard++;
  }
  return months;
}

export function buildSmartSchedulerForStudent(params: {
  student: StudentProfile;
  user?: User | null;
  modules?: CourseModule[];
  hydratedLessons?: HydratedLesson[];
  quizzes?: Quiz[];
  requestedMonth?: string | null;
}): SmartSchedulerPayload {
  const {
    student,
    user,
    modules = [],
    hydratedLessons = [],
    quizzes = [],
    requestedMonth,
  } = params;

  const metrics = computeResidencyMetrics(
    student.enrollment_date || user?.created_at,
    student.validity_days || 90,
    student.valid_until
  );
  const todayYmd = metrics.today_ymd;
  const firstStudyDate = getNextWeekdayYmd(metrics.enrollment_date);

  const completedLessonSet = new Set(student.completed_lesson_ids || []);
  const viewedLessonSet = new Set(student.viewed_lesson_ids || []);
  const completedSchedulerSet = new Set(student.completed_scheduler_tasks || []);
  const moduleTitleMap = new Map<string, string>(modules.map((m) => [m.id, m.title]));

  // Map study day number (1..90) <-> YYYY-MM-DD (Mon–Fri only)
  const dateToStudyDayMap = new Map<string, number>();
  const studyDayToDateMap = new Map<number, string>();
  let cursor = firstStudyDate;
  let studyDay = 1;
  let guard = 0;
  while (cursor <= metrics.valid_until && studyDay <= Math.max(metrics.validity_days, 120) && guard < 600) {
    if (!isWeekendYmd(cursor)) {
      dateToStudyDayMap.set(cursor, studyDay);
      studyDayToDateMap.set(studyDay, cursor);
      studyDay++;
    }
    cursor = addDaysToYmd(cursor, 1);
    guard++;
  }

  // Index hydrated lessons by exact scheduled_date/unlock_date (all classes for each day)
  // and keep a day_number fallback for older datasets.
  const lessonByDayMap = new Map<number, SmartSchedulerLessonRef>();
  const lessonsByDateMap = new Map<string, SmartSchedulerLessonRef[]>();
  for (const les of hydratedLessons) {
    const lessonDate = (les as { scheduled_date?: string }).scheduled_date || les.unlock_date;
    const ref: SmartSchedulerLessonRef = {
      id: les.id,
      module_id: les.module_id,
      module_title: moduleTitleMap.get(les.module_id) || 'Course Module',
      title: les.title,
      day_number: Number(les.day_number || 1),
      duration: les.duration || '45m',
      type: les.type || 'VIDEO',
      video_url: les.video_url,
      description: (les as { description?: string }).description,
      code_starter: les.code_starter,
      language: les.language,
      unlock_date: les.unlock_date || lessonDate || '',
      is_unlocked: les.is_unlocked !== false,
      is_completed: completedLessonSet.has(les.id),
      is_viewed: viewedLessonSet.has(les.id),
      lock_reason: les.lock_reason || '',
    };
    if (!lessonByDayMap.has(ref.day_number)) {
      lessonByDayMap.set(ref.day_number, ref);
    }
    if (lessonDate) {
      const dateKey = toUtcYmd(lessonDate);
      const bucket = lessonsByDateMap.get(dateKey) || [];
      bucket.push(ref);
      lessonsByDateMap.set(dateKey, bucket);
    }
  }

  // Collect real weekday attendance records for the student
  const attendanceRecords = db.get('attendanceRecords') || [];
  const attendanceSessions = db.get('attendanceSessions') || [];
  const dayStatusMap = new Map<string, { status: 'PRESENT' | 'LATE' | 'ABSENT'; remark: string }>();
  const priority = { PRESENT: 3, LATE: 2, ABSENT: 1 } as const;

  for (const group of attendanceRecords) {
    const dYmd = toUtcYmd(group.date);
    if (dYmd < metrics.enrollment_date || dYmd > metrics.valid_until) continue;
    if (isWeekendYmd(dYmd)) continue; // Saturday & Sunday do not count
    const match = (group.records || []).find((r) => matchesStudentRecord(r, student));
    if (!match) continue;
    const normalized: 'PRESENT' | 'LATE' | 'ABSENT' =
      match.status === 'EXCUSED' ? 'PRESENT' : match.status;
    const prev = dayStatusMap.get(dYmd);
    if (!prev || priority[normalized] > priority[prev.status]) {
      dayStatusMap.set(dYmd, {
        status: normalized,
        remark: match.remark || (normalized === 'PRESENT' ? 'Attendance verified' : 'Marked absent'),
      });
    }
  }

  const sessionSecondsByDay = new Map<string, number>();
  for (const sess of attendanceSessions) {
    if (sess.student_id !== student.user_id && sess.student_id !== student.id) continue;
    const dYmd = toUtcYmd(sess.session_date || sess.start_time);
    if (dYmd < metrics.enrollment_date || dYmd > metrics.valid_until) continue;
    if (isWeekendYmd(dYmd)) continue;
    sessionSecondsByDay.set(dYmd, (sessionSecondsByDay.get(dYmd) || 0) + (sess.duration_seconds || 0));
  }
  for (const [dYmd, totalSeconds] of sessionSecondsByDay) {
    if (totalSeconds >= MINIMUM_ATTENDANCE_SESSION_SECONDS) {
      dayStatusMap.set(dYmd, {
        status: 'PRESENT',
        remark: 'Verified website session (5+ minutes)',
      });
    }
  }

  // Pending assignments & quizzes for realistic makeup task suggestions
  const courseAssignments = (db.get('assignments') || []).filter((a) => a && a.course_id === student.course_id);
  const submittedAssignmentIds = new Set(
    (db.get('assignmentSubmissions') || [])
      .filter((s) => s && s.student_id === student.user_id)
      .map((s) => s.assignment_id)
  );
  const pendingAssignments = courseAssignments.filter((a) => !submittedAssignmentIds.has(a.id));

  const attemptedQuizIds = new Set(
    (db.get('quizAttempts') || [])
      .filter((q) => q && q.student_id === student.user_id && (q.percentage || 0) >= 60)
      .map((q) => q.quiz_id)
  );
  const pendingQuizzes = quizzes.filter((q) => q && !attemptedQuizIds.has(q.id));

  const nextUnlockedIncompleteLesson =
    hydratedLessons.find((l) => l.is_unlocked && !completedLessonSet.has(l.id)) ||
    hydratedLessons[0] ||
    null;

  const isCodingTrack = student.course_id !== 'crs_06';

  const buildMakeupTasksForDay = (
    dateYmd: string,
    studyDayNum: number | null,
    status: SchedulerDayStatus,
    scheduledLesson: SmartSchedulerLessonRef | null
  ): SmartSchedulerMakeupTask[] => {
    const needsRecovery =
      status === 'ABSENT' ||
      Boolean(
        scheduledLesson &&
          scheduledLesson.is_unlocked &&
          !scheduledLesson.is_completed &&
          dateYmd < todayYmd
      );

    if (!needsRecovery) return [];

    const tasks: SmartSchedulerMakeupTask[] = [];
    const targetLesson =
      scheduledLesson && scheduledLesson.is_unlocked
        ? scheduledLesson
        : nextUnlockedIncompleteLesson
        ? {
            id: nextUnlockedIncompleteLesson.id,
            module_id: nextUnlockedIncompleteLesson.module_id,
            module_title: moduleTitleMap.get(nextUnlockedIncompleteLesson.module_id) || 'Course Module',
            title: nextUnlockedIncompleteLesson.title,
            day_number: Number(nextUnlockedIncompleteLesson.day_number || 1),
            duration: nextUnlockedIncompleteLesson.duration || '45m',
            type: nextUnlockedIncompleteLesson.type || 'VIDEO',
            is_unlocked: nextUnlockedIncompleteLesson.is_unlocked !== false,
            is_completed: completedLessonSet.has(nextUnlockedIncompleteLesson.id),
          }
        : null;

    if (targetLesson) {
      tasks.push({
        id: `mk_lesson_${dateYmd}_${targetLesson.id}`,
        task_type: 'OPEN_LESSON',
        title: `Catch-Up Lesson: ${targetLesson.title}`,
        subtitle: `Day ${String(targetLesson.day_number).padStart(2, '0')} · ${targetLesson.module_title} (${targetLesson.duration})`,
        estimated_minutes: 35,
        priority: 'HIGH',
        target_date: dateYmd,
        study_day_number: studyDayNum,
        route: '/student/course',
        lesson_id: targetLesson.id,
        is_unlocked: targetLesson.is_unlocked,
        completed: targetLesson.is_completed,
      });
    }

    const assignmentIdx = studyDayNum ? (studyDayNum - 1) % Math.max(1, pendingAssignments.length) : 0;
    const matchedAssignment = pendingAssignments[assignmentIdx];
    if (matchedAssignment) {
      tasks.push({
        id: `mk_assign_${dateYmd}_${matchedAssignment.id}`,
        task_type: 'OPEN_ASSIGNMENT',
        title: `Submit Makeup Deliverable: ${matchedAssignment.title}`,
        subtitle: `Pending course assignment · Mentor-reviewed recovery credit`,
        estimated_minutes: 40,
        priority: 'MEDIUM',
        target_date: dateYmd,
        study_day_number: studyDayNum,
        route: '/student/assignments',
        assignment_id: matchedAssignment.id,
        completed: submittedAssignmentIds.has(matchedAssignment.id),
      });
    } else if (pendingQuizzes.length > 0) {
      const qIdx = studyDayNum ? (studyDayNum - 1) % pendingQuizzes.length : 0;
      const quiz = pendingQuizzes[qIdx];
      tasks.push({
        id: `mk_quiz_${dateYmd}_${quiz.id}`,
        task_type: 'OPEN_QUIZ',
        title: `Complete Checkpoint Quiz: ${quiz.title}`,
        subtitle: `Score 60%+ to verify module mastery and recover study pace`,
        estimated_minutes: 20,
        priority: 'MEDIUM',
        target_date: dateYmd,
        study_day_number: studyDayNum,
        route: '/student/modules',
        quiz_id: quiz.id,
        completed: attemptedQuizIds.has(quiz.id),
      });
    }

    const drillId = `mk_drill_${dateYmd}`;
    tasks.push({
      id: drillId,
      task_type: 'OPEN_PRACTICE',
      title: isCodingTrack
        ? `Solve 1 Track Coding Drill / Mock Interview Prep`
        : `Complete 1 Applied Portfolio Case Exercise / Mock Interview`,
      subtitle: `20-min focused recovery sprint to rebuild your Mon–Fri streak`,
      estimated_minutes: 20,
      priority: 'MEDIUM',
      target_date: dateYmd,
      study_day_number: studyDayNum,
      route: isCodingTrack ? '/student/leetcode' : '/student/ai-interview',
      completed: completedSchedulerSet.has(drillId),
    });

    if (status === 'ABSENT') {
      tasks.push({
        id: `mk_reg_${dateYmd}`,
        task_type: 'REGULARIZE_ATTENDANCE',
        title: `Apply Attendance Regularization for ${dateYmd}`,
        subtitle: `Attended offline or had an academic conflict? Request mentor sign-off.`,
        estimated_minutes: 5,
        priority: 'LOW',
        target_date: dateYmd,
        study_day_number: studyDayNum,
        route: '/student/attendance',
        completed: false,
      });
    }

    return tasks;
  };

  const evaluateDate = (dateYmd: string): SmartSchedulerDay => {
    const [, , dd] = dateYmd.split('-').map(Number);
    const isWeekend = isWeekendYmd(dateYmd);
    const isToday = dateYmd === todayYmd;
    const studyDayNum = !isWeekend ? (dateToStudyDayMap.get(dateYmd) ?? null) : null;
    const inResidencyWindow =
      dateYmd >= metrics.enrollment_date && dateYmd <= metrics.valid_until;

    const scheduledLessonsForDay = !isWeekend ? (lessonsByDateMap.get(dateYmd) || []) : [];
    const scheduledLesson =
      scheduledLessonsForDay[0] ||
      (studyDayNum ? lessonByDayMap.get(studyDayNum) : undefined) ||
      null;
    const effectiveLessons =
      scheduledLessonsForDay.length > 0
        ? scheduledLessonsForDay
        : scheduledLesson
        ? [scheduledLesson]
        : [];

    if (isWeekend) {
      return {
        date: dateYmd,
        day_of_month: dd,
        day_of_week: getUtcWeekdayLabel(dateYmd),
        is_weekend: true,
        is_today: isToday,
        in_residency_window: false,
        study_day_number: null,
        status: 'WEEKEND',
        attendance_remark: 'Saturday & Sunday are excluded — does not count toward batch residency or absences.',
        scheduled_lesson: null,
        scheduled_lessons: [],
        makeup_tasks: [],
      };
    }

    const attEntry = dayStatusMap.get(dateYmd);
    let status: SchedulerDayStatus = 'OUTSIDE_WINDOW';
    let remark = '';

    if (!inResidencyWindow) {
      status = 'OUTSIDE_WINDOW';
      remark =
        dateYmd < metrics.enrollment_date
          ? `Before enrollment (${metrics.enrollment_date})`
          : `After 90-day window (${metrics.valid_until})`;
    } else if (attEntry) {
      status = attEntry.status;
      remark = attEntry.remark;
    } else if (isToday) {
      status = 'TODAY';
      remark = 'Current active study day (Mon–Fri)';
    } else if (dateYmd > todayYmd) {
      status = 'UPCOMING';
      remark = studyDayNum
        ? `Scheduled Study Day ${studyDayNum} of ${metrics.validity_days}`
        : 'Scheduled study day';
    } else {
      status = 'ABSENT';
      remark = 'Absent — No login recorded on this study weekday';
    }

    const makeupTasks = buildMakeupTasksForDay(dateYmd, studyDayNum, status, scheduledLesson);

    return {
      date: dateYmd,
      day_of_month: dd,
      day_of_week: getUtcWeekdayLabel(dateYmd),
      is_weekend: false,
      is_today: isToday,
      in_residency_window: inResidencyWindow,
      study_day_number: studyDayNum,
      status,
      attendance_remark: remark,
      scheduled_lesson: scheduledLesson,
      scheduled_lessons: effectiveLessons,
      makeup_tasks: makeupTasks,
    };
  };

  // Build month grid entries for requestedMonth (Mon–Fri weekdays only; Saturday & Sunday removed)
  const defaultMonthAnchor =
    todayYmd < metrics.enrollment_date ? metrics.enrollment_date : todayYmd;
  const targetMonth = resolveRequestedMonth(requestedMonth, defaultMonthAnchor);
  const daysInMonth = new Date(Date.UTC(targetMonth.year, targetMonth.month, 0)).getUTCDate();
  const monthDays: SmartSchedulerDay[] = [];
  let weekendDaysInMonth = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dateYmd = `${targetMonth.ym}-${String(d).padStart(2, '0')}`;
    if (isWeekendYmd(dateYmd)) {
      weekendDaysInMonth++;
      continue;
    }
    monthDays.push(evaluateDate(dateYmd));
  }

  // Build full absent-days list across the entire 90-day residency window
  const absentDays: SmartSchedulerDay[] = [];
  let presentCount = 0;
  let lateCount = 0;

  for (const [, studyDate] of Array.from(studyDayToDateMap.entries())) {
    if (studyDate > todayYmd) continue;
    const evaluated = evaluateDate(studyDate);
    if (evaluated.status === 'ABSENT') {
      absentDays.push(evaluated);
    } else if (evaluated.status === 'PRESENT') {
      presentCount++;
    } else if (evaluated.status === 'LATE') {
      lateCount++;
    }
  }

  // Sort absent days most recent first so student sees immediate recovery targets first
  absentDays.sort((a, b) => b.date.localeCompare(a.date));

  const monthLabel = new Date(
    Date.UTC(targetMonth.year, targetMonth.month - 1, 1)
  ).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const totalCountedDays = presentCount + lateCount + absentDays.length;
  const computedAttPct =
    totalCountedDays > 0
      ? Math.round(((presentCount + lateCount * 0.8) / totalCountedDays) * 100)
      : student.attendance_percentage ?? 0;

  const allActionableTasks = absentDays.flatMap((d) =>
    d.makeup_tasks.filter((t) => t.task_type !== 'REGULARIZE_ATTENDANCE')
  );
  const completedTasksCount = allActionableTasks.filter((t) => t.completed).length;

  return {
    month: targetMonth.ym,
    month_label: monthLabel,
    available_months: listAvailableMonths(metrics.enrollment_date, metrics.valid_until, todayYmd),
    summary: {
      enrollment_date: metrics.enrollment_date,
      first_study_date: firstStudyDate,
      valid_until: metrics.valid_until,
      validity_days: metrics.validity_days,
      elapsed_study_days: metrics.elapsed_days,
      remaining_study_days: metrics.days_remaining,
      current_study_day: Math.min(metrics.validity_days, Math.max(1, metrics.elapsed_days || 1)),
      present_days: presentCount,
      late_days: lateCount,
      absent_days: absentDays.length,
      weekend_days_in_month: weekendDaysInMonth,
      attendance_percentage: computedAttPct,
      total_makeup_tasks: allActionableTasks.length,
      completed_makeup_tasks: completedTasksCount,
      excluded_weekends_rule: 'SAT_SUN_EXCLUDED',
      is_today_weekend: metrics.is_today_weekend,
    },
    month_days: monthDays,
    absent_days: absentDays,
  };
}
