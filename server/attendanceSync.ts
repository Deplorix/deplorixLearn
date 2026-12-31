import { db } from './db.ts';
import type { AttendanceRecord, StudentProfile, User } from './types.ts';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const PORTAL_LOGIN_CLASS_ID = 'daily_portal_login';
export const MINIMUM_ATTENDANCE_SESSION_SECONDS = 5 * 60;

export function hasMinimumAttendanceSession(seconds: number): boolean {
  return Number.isFinite(seconds) && seconds >= MINIMUM_ATTENDANCE_SESSION_SECONDS;
}

/**
 * Normalizes any ISO/date input into a canonical UTC YYYY-MM-DD string.
 */
export function toUtcYmd(dateInput?: string | Date | null): string {
  if (!dateInput) {
    return new Date().toISOString().split('T')[0];
  }
  if (dateInput instanceof Date) {
    return isNaN(dateInput.getTime())
      ? new Date().toISOString().split('T')[0]
      : dateInput.toISOString().split('T')[0];
  }
  const str = String(dateInput).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return new Date().toISOString().split('T')[0];
}

export function ymdToUtcMs(ymd: string): number {
  const clean = toUtcYmd(ymd);
  const [y, m, d] = clean.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function addDaysToYmd(ymd: string, days: number): string {
  const baseMs = ymdToUtcMs(ymd);
  return new Date(baseMs + days * MS_PER_DAY).toISOString().split('T')[0];
}

/**
 * Returns true if the UTC calendar date is Saturday (6) or Sunday (0).
 * Per calendar policy, Saturday and Sunday do not count toward the 90-day residency,
 * daily attendance absence sweeps, or scheduled study day numbers.
 */
export function isWeekendYmd(ymd: string): boolean {
  const day = new Date(ymdToUtcMs(ymd)).getUTCDay();
  return day === 0 || day === 6;
}

export function getUtcWeekdayLabel(ymd: string): string {
  return new Date(ymdToUtcMs(ymd)).toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  });
}

/**
 * Returns `ymd` if it is a Monday–Friday weekday, or advances to the next Monday.
 */
export function getNextWeekdayYmd(ymd: string): string {
  let cursor = toUtcYmd(ymd);
  let guard = 0;
  while (isWeekendYmd(cursor) && guard < 7) {
    cursor = addDaysToYmd(cursor, 1);
    guard++;
  }
  return cursor;
}

/**
 * Counts Monday–Friday working days strictly within [startYmd, endYmd] inclusive.
 * Returns 0 if endYmd < startYmd.
 */
export function countWeekdaysInclusive(startYmd: string, endYmd: string): number {
  const start = toUtcYmd(startYmd);
  const end = toUtcYmd(endYmd);
  if (end < start) return 0;

  const startMs = ymdToUtcMs(start);
  const endMs = ymdToUtcMs(end);
  const totalCalDays = Math.min(2000, Math.floor((endMs - startMs) / MS_PER_DAY) + 1);
  let weekdays = 0;
  for (let i = 0; i < totalCalDays; i++) {
    const cur = addDaysToYmd(start, i);
    if (!isWeekendYmd(cur)) weekdays++;
  }
  return weekdays;
}

/**
 * Advances `weekdayOffset` Monday–Friday counting days after Day 1 (`getNextWeekdayYmd(startYmd)`).
 * For example, `addWeekdaysToYmd(joinYmd, 0)` returns Day 1 (the join date if Mon–Fri, else Monday);
 * `addWeekdaysToYmd(joinYmd, 89)` returns Day 90 (90th counting Mon–Fri study day).
 */
export function addWeekdaysToYmd(startYmd: string, weekdayOffset: number): string {
  let cursor = getNextWeekdayYmd(startYmd);
  let remaining = Math.max(0, Math.floor(weekdayOffset));
  let guard = 0;
  while (remaining > 0 && guard < 2000) {
    cursor = addDaysToYmd(cursor, 1);
    if (!isWeekendYmd(cursor)) {
      remaining--;
    }
    guard++;
  }
  return cursor;
}

/**
 * Computes validity strictly anchored to the student's join date (`enrollment_date`).
 * Saturdays and Sundays do NOT count: `valid_until` falls on the 90th counting weekday (Mon–Fri).
 */
export function computeAnchoredValidUntil(
  enrollmentDateInput?: string | Date | null,
  validityDays: number = 90
): {
  enrollment_date: string;
  first_study_date: string;
  validity_days: number;
  valid_until: string;
  valid_until_iso: string;
} {
  const safeDays = Math.max(1, Number(validityDays) || 90);
  const enrollmentYmd = toUtcYmd(enrollmentDateInput);
  const firstStudyDate = getNextWeekdayYmd(enrollmentYmd);
  const validUntilYmd = addWeekdaysToYmd(firstStudyDate, safeDays - 1);
  const validUntilIso = `${validUntilYmd}T23:59:59.999Z`;
  return {
    enrollment_date: enrollmentYmd,
    first_study_date: firstStudyDate,
    validity_days: safeDays,
    valid_until: validUntilYmd,
    valid_until_iso: validUntilIso,
  };
}

export interface ResidencyMetrics {
  enrollment_date: string;
  first_study_date: string;
  valid_until: string;
  validity_days: number;
  elapsed_days: number;
  days_remaining: number;
  is_expired: boolean;
  is_today_weekend: boolean;
  today_ymd: string;
  excluded_weekend_days: string[];
}

export function computeResidencyMetrics(
  enrollmentDateInput?: string | Date | null,
  validityDays: number = 90,
  explicitValidUntil?: string | null
): ResidencyMetrics {
  const safeDays = Math.max(1, Number(validityDays) || 90);
  const anchored = computeAnchoredValidUntil(enrollmentDateInput, safeDays);
  const enrollmentYmd = anchored.enrollment_date;
  const validUntilYmd = explicitValidUntil
    ? toUtcYmd(explicitValidUntil)
    : anchored.valid_until;
  const todayYmd = toUtcYmd(new Date());
  const isTodayWeekend = isWeekendYmd(todayYmd);

  // Count only Monday–Friday study days since enrollment_date (Sat & Sun never count)
  const rawElapsed = todayYmd < enrollmentYmd
    ? 0
    : countWeekdaysInclusive(enrollmentYmd, todayYmd);
  const elapsedDays = Math.max(0, rawElapsed);

  const remainingStart =
    todayYmd < enrollmentYmd ? enrollmentYmd : addDaysToYmd(todayYmd, 1);
  const daysRemaining =
    todayYmd >= validUntilYmd
      ? 0
      : countWeekdaysInclusive(remainingStart, validUntilYmd);

  const isExpired = todayYmd > validUntilYmd;

  return {
    enrollment_date: enrollmentYmd,
    first_study_date: anchored.first_study_date,
    valid_until: validUntilYmd,
    validity_days: safeDays,
    elapsed_days: elapsedDays,
    days_remaining: daysRemaining,
    is_expired: isExpired,
    is_today_weekend: isTodayWeekend,
    today_ymd: todayYmd,
    excluded_weekend_days: ['Saturday', 'Sunday'],
  };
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

/**
 * Synchronizes a student's 90-day join-date residency, daily login presence,
 * and automatic ABSENT marking for missed Mon–Fri study days between `enrollment_date`
 * and yesterday. Saturdays and Sundays are NEVER counted and NEVER marked Absent.
 */
export function syncStudentLoginAttendance(
  student: StudentProfile,
  user?: User | null,
  options?: {
    resetPortalLogBeforeEnrollment?: boolean;
  }
): {
  metrics: ResidencyMetrics;
  present_count: number;
  late_count: number;
  absent_count: number;
  total_counted_days: number;
  attendance_percentage: number;
  changed: boolean;
} {
  let changed = false;

  // 1. Anchor join date & Mon–Fri 90-day validity strictly from enrollment_date
  const canonicalJoinYmd = toUtcYmd(student.enrollment_date || user?.created_at);
  if (student.enrollment_date !== canonicalJoinYmd) {
    student.enrollment_date = canonicalJoinYmd;
    changed = true;
  }

  const validityDays = Math.max(1, Number(student.validity_days) || 90);
  if (student.validity_days !== validityDays) {
    student.validity_days = validityDays;
    changed = true;
  }

  const anchored = computeAnchoredValidUntil(canonicalJoinYmd, validityDays);
  if (!student.custom_valid_until && student.valid_until !== anchored.valid_until) {
    student.valid_until = anchored.valid_until;
    changed = true;
  } else if (!student.valid_until) {
    student.valid_until = anchored.valid_until;
    changed = true;
  }

  const metrics = computeResidencyMetrics(canonicalJoinYmd, validityDays, student.valid_until);

  if (user && user.role === 'STUDENT' && !student.custom_valid_until) {
    const targetExp = `${metrics.valid_until}T23:59:59.999Z`;
    if (user.access_expires_at !== targetExp) {
      user.access_expires_at = targetExp;
      changed = true;
    }
  } else if (user && user.role === 'STUDENT' && !user.access_expires_at) {
    user.access_expires_at = `${metrics.valid_until}T23:59:59.999Z`;
    changed = true;
  }

  const attendanceRecords = db.get('attendanceRecords') || [];
  const attendanceSessions = db.get('attendanceSessions') || [];
  const studentDisplayName = student.name || user?.name || 'Student';

  // Clean up any pre-existing weekend portal records (Sat/Sun never count) and optional pre-enrollment logs
  for (const group of attendanceRecords) {
    if (group.class_id !== PORTAL_LOGIN_CLASS_ID) continue;
    const gYmd = toUtcYmd(group.date);
    const shouldStrip =
      isWeekendYmd(gYmd) ||
      (Boolean(options?.resetPortalLogBeforeEnrollment) && gYmd < canonicalJoinYmd);
    if (shouldStrip) {
      const beforeLen = group.records.length;
      group.records = group.records.filter((r) => !matchesStudentRecord(r, student));
      if (group.records.length !== beforeLen) changed = true;
    }
  }

  const upsertPortalDayStatus = (
    dateYmd: string,
    status: 'PRESENT' | 'LATE' | 'ABSENT',
    remark: string,
    onlyIfMissing: boolean
  ) => {
    // Safety guard: never write portal login absences/presence into counted Sat/Sun records
    if (isWeekendYmd(dateYmd)) return;

    let portalGroup: AttendanceRecord | undefined = attendanceRecords.find(
      (r) => r.class_id === PORTAL_LOGIN_CLASS_ID && toUtcYmd(r.date) === dateYmd
    );
    if (!portalGroup) {
      portalGroup = {
        id: `att_portal_${dateYmd}`,
        class_id: PORTAL_LOGIN_CLASS_ID,
        batch_id: '',
        date: dateYmd,
        records: [],
      };
      attendanceRecords.push(portalGroup);
      changed = true;
    }

    const existing = portalGroup.records.find((r) => matchesStudentRecord(r, student));
    if (existing) {
      if (!onlyIfMissing && existing.status !== status) {
        existing.status = status;
        existing.remark = remark;
        changed = true;
      }
    } else {
      portalGroup.records.push({
        student_id: student.user_id,
        student_name: studentDisplayName,
        deplorix_id: student.deplorix_id,
        status,
        remark,
      });
      changed = true;
    }
  };

  // Map existing daily attendance status across weekday classes, portal records, and sessions
  const dayStatusMap = new Map<string, 'PRESENT' | 'LATE' | 'ABSENT'>();
  const priority = { PRESENT: 3, LATE: 2, ABSENT: 1 } as const;

  for (const group of attendanceRecords) {
    const dYmd = toUtcYmd(group.date);
    if (dYmd < canonicalJoinYmd || dYmd > metrics.valid_until) continue;
    if (isWeekendYmd(dYmd)) continue; // Sat & Sun do not count
    const match = (group.records || []).find((r) => matchesStudentRecord(r, student));
    if (!match) continue;
    const normalizedStatus: 'PRESENT' | 'LATE' | 'ABSENT' =
      match.status === 'EXCUSED' ? 'PRESENT' : match.status;
    const current = dayStatusMap.get(dYmd);
    if (!current || priority[normalizedStatus] > priority[current]) {
      dayStatusMap.set(dYmd, normalizedStatus);
    }
  }

  // Count website sessions only after five accumulated, verified minutes.
  const sessionSecondsByDay = new Map<string, number>();
  for (const sess of attendanceSessions) {
    if (sess.student_id !== student.user_id && sess.student_id !== student.id) continue;
    const dYmd = toUtcYmd(sess.session_date || sess.start_time);
    if (dYmd < canonicalJoinYmd || dYmd > metrics.valid_until) continue;
    if (isWeekendYmd(dYmd)) continue;
    sessionSecondsByDay.set(dYmd, (sessionSecondsByDay.get(dYmd) || 0) + (sess.duration_seconds || 0));
  }
  for (const [dYmd, seconds] of sessionSecondsByDay) {
    if (!hasMinimumAttendanceSession(seconds)) continue;
    upsertPortalDayStatus(dYmd, 'PRESENT', 'Verified website session (5+ minutes)', false);
    dayStatusMap.set(dYmd, 'PRESENT');
  }

  // Auto-mark ABSENT for every past WEEKDAY (Mon–Fri) from enrollment_date up to yesterday (or valid_until)
  // Saturdays and Sundays are explicitly skipped.
  const yesterdayYmd = addDaysToYmd(metrics.today_ymd, -1);
  const cutoffEndYmd = yesterdayYmd < metrics.valid_until ? yesterdayYmd : metrics.valid_until;

  if (canonicalJoinYmd <= cutoffEndYmd) {
    const startMs = ymdToUtcMs(canonicalJoinYmd);
    const endMs = ymdToUtcMs(cutoffEndYmd);
    const totalPastSpanDays = Math.min(400, Math.floor((endMs - startMs) / MS_PER_DAY) + 1);

    for (let i = 0; i < totalPastSpanDays; i++) {
      const checkYmd = addDaysToYmd(canonicalJoinYmd, i);
      if (isWeekendYmd(checkYmd)) continue; // Saturday & Sunday won't count
      const existingStatus = dayStatusMap.get(checkYmd);
      if (!existingStatus) {
        upsertPortalDayStatus(
          checkYmd,
          'ABSENT',
          'Absent — No portal login recorded on this weekday',
          true
        );
        dayStatusMap.set(checkYmd, 'ABSENT');
      }
    }
  }

  // 4. Tally attendance strictly across counted Mon–Fri study days
  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;

  for (const [dYmd, st] of dayStatusMap.entries()) {
    if (dYmd < canonicalJoinYmd || dYmd > metrics.valid_until) continue;
    if (isWeekendYmd(dYmd)) continue;
    if (st === 'PRESENT') presentCount++;
    else if (st === 'LATE') lateCount++;
    else if (st === 'ABSENT') absentCount++;
  }

  const totalCountedDays = presentCount + lateCount + absentCount;
  const computedPct =
    totalCountedDays > 0
      ? Math.round(((presentCount + lateCount * 0.8) / totalCountedDays) * 100)
      : 0;

  if (student.attendance_percentage !== computedPct) {
    student.attendance_percentage = computedPct;
    changed = true;
  }

  if (changed) {
    try {
      db.save();
    } catch {}
  }

  return {
    metrics,
    present_count: presentCount,
    late_count: lateCount,
    absent_count: absentCount,
    total_counted_days: totalCountedDays,
    attendance_percentage: computedPct,
    changed,
  };
}

export interface MorningCheckInSummary {
  run_at: string;
  target_date: string;
  triggered_by: string;
  students_checked: number;
  marked_absent_today: number;
  verified_present_today: number;
  skipped_expired: number;
  skipped_weekend?: boolean;
  weekend_day?: string;
  absent_student_ids: string[];
}

/**
 * Automated Morning Attendance Check-In Sweep:
 * Evaluates every active student whose join-date residency covers `targetDateYmd`.
 * On Saturdays & Sundays, skips automatic check-in because weekends do NOT count.
 * On Monday–Friday, if the student has not logged in yet today, marks them as 'ABSENT'
 * in DB (`daily_portal_login`) and recalculates their 90-day metrics.
 */
export function runMorningAttendanceCheckInSweep(options?: {
  targetDateYmd?: string;
  triggeredBy?: string;
}): MorningCheckInSummary {
  const targetDateYmd = options?.targetDateYmd ? toUtcYmd(options.targetDateYmd) : toUtcYmd(new Date());
  const triggeredBy = options?.triggeredBy || 'MORNING_CRON';

  // Saturdays & Sundays do not count — never mark absent on weekends
  if (isWeekendYmd(targetDateYmd)) {
    const weekdayName = new Date(ymdToUtcMs(targetDateYmd)).toLocaleDateString('en-US', {
      weekday: 'long',
      timeZone: 'UTC',
    });
    return {
      run_at: new Date().toISOString(),
      target_date: targetDateYmd,
      triggered_by: triggeredBy,
      students_checked: 0,
      marked_absent_today: 0,
      verified_present_today: 0,
      skipped_expired: 0,
      skipped_weekend: true,
      weekend_day: weekdayName,
      absent_student_ids: [],
    };
  }

  const students = db.get('students') || [];
  const users = db.get('users') || [];
  const attendanceRecords = db.get('attendanceRecords') || [];
  const attendanceSessions = db.get('attendanceSessions') || [];

  let studentsChecked = 0;
  let markedAbsentToday = 0;
  let verifiedPresentToday = 0;
  let skippedExpired = 0;
  const absentStudentIds: string[] = [];
  let dbMutated = false;

  for (const stu of students) {
    if (!stu || stu.status === 'SUSPENDED') continue;
    const stuUser = users.find((u) => u && (u.id === stu.user_id || u.deplorix_id === stu.deplorix_id)) || null;
    if (stuUser && (stuUser.status === 'SUSPENDED' || stuUser.status === 'DEACTIVATED')) continue;

    // Step 1: Sync join-date residency & catch up any prior weekdays
    const baseSync = syncStudentLoginAttendance(stu, stuUser);
    if (
      baseSync.metrics.is_expired ||
      targetDateYmd < baseSync.metrics.enrollment_date ||
      targetDateYmd > baseSync.metrics.valid_until
    ) {
      skippedExpired++;
      continue;
    }

    studentsChecked++;

    // Step 2: Did the student already log in or attend a class/session today?
    const todayPositiveRecord = attendanceRecords.some((group) => {
      if (toUtcYmd(group.date) !== targetDateYmd) return false;
      const match = (group.records || []).find((r) => matchesStudentRecord(r, stu));
      return Boolean(match && (match.status === 'PRESENT' || match.status === 'LATE' || match.status === 'EXCUSED'));
    });

    if (todayPositiveRecord) {
      verifiedPresentToday++;
      continue;
    }

    // Step 3: Student has NOT logged in for today (Mon–Fri) -> mark ABSENT on today's portal record
    let portalGroup = attendanceRecords.find(
      (r) => r.class_id === PORTAL_LOGIN_CLASS_ID && toUtcYmd(r.date) === targetDateYmd
    );
    if (!portalGroup) {
      portalGroup = {
        id: `att_portal_${targetDateYmd}`,
        class_id: PORTAL_LOGIN_CLASS_ID,
        batch_id: '',
        date: targetDateYmd,
        records: [],
      };
      attendanceRecords.push(portalGroup);
      dbMutated = true;
    }

    const existing = portalGroup.records.find((r) => matchesStudentRecord(r, stu));
    const displayName = stu.name || stuUser?.name || 'Student';
    const absenceRemark = `Morning Auto Check-In (${targetDateYmd}): Not logged in — marked Absent (upgrades to Present on login)`;

    if (!existing) {
      portalGroup.records.push({
        student_id: stu.user_id,
        student_name: displayName,
        deplorix_id: stu.deplorix_id,
        status: 'ABSENT',
        remark: absenceRemark,
      });
      dbMutated = true;
      markedAbsentToday++;
      absentStudentIds.push(stu.deplorix_id || stu.user_id);
      db.addNotification(
        stu.user_id,
        'Morning Attendance Check-In: Marked Absent',
        `You have not logged in for ${targetDateYmd} morning check-in and were marked Absent in your 90-day progress report. Log in today to mark your attendance Present.`,
        'ACADEMIC',
        '/student/attendance'
      );
    } else if (existing.status === 'ABSENT') {
      markedAbsentToday++;
      absentStudentIds.push(stu.deplorix_id || stu.user_id);
    }

    syncStudentLoginAttendance(stu, stuUser);
  }

  if (dbMutated) {
    try {
      db.save();
    } catch {}
  }

  return {
    run_at: new Date().toISOString(),
    target_date: targetDateYmd,
    triggered_by: triggeredBy,
    students_checked: studentsChecked,
    marked_absent_today: markedAbsentToday,
    verified_present_today: verifiedPresentToday,
    skipped_expired: skippedExpired,
    skipped_weekend: false,
    absent_student_ids: absentStudentIds,
  };
}

/**
 * Advances a student's daily streak STRICTLY at most once per UTC calendar day (`YYYY-MM-DD`).
 * - If `last_lesson_streak_date >= todayYmd`, returns false with no change (logout/login, multiple
 *   lessons, multiple sessions, or LeetCode completions on the same day never double-increment).
 * - If `last_lesson_streak_date` is missing on an already non-zero streak, stamps `todayYmd`
 *   without incrementing (prevents spurious bumps like 5 -> 6 when metadata was lost).
 * - Weekends (Saturday & Sunday) never break the streak.
 */
export function advanceStudentDailyStreak(student: StudentProfile, todayYmdInput: string): boolean {
  const todayYmd = toUtcYmd(todayYmdInput);
  const prevRaw = student.last_lesson_streak_date;
  const prevDate = prevRaw ? toUtcYmd(prevRaw) : '';

  if (prevDate && prevDate >= todayYmd) {
    return false;
  }

  if (!prevDate) {
    student.last_lesson_streak_date = todayYmd;
    if ((student.streak || 0) >= 1) {
      student.longest_streak = Math.max(student.longest_streak || 0, student.streak || 0);
      return false;
    }
    student.streak = 1;
    student.longest_streak = Math.max(student.longest_streak || 0, 1);
    return true;
  }

  const prevUtc = Date.parse(`${prevDate}T00:00:00Z`);
  const todayUtc = Date.parse(`${todayYmd}T00:00:00Z`);
  const diffDays = Number.isFinite(prevUtc) && Number.isFinite(todayUtc)
    ? Math.round((todayUtc - prevUtc) / MS_PER_DAY)
    : 2;
  const missedWeekdaysInGap =
    diffDays > 1
      ? countWeekdaysInclusive(addDaysToYmd(prevDate, 1), addDaysToYmd(todayYmd, -1))
      : 0;

  student.streak = diffDays === 1 || missedWeekdaysInGap === 0 ? (student.streak || 0) + 1 : 1;
  student.last_lesson_streak_date = todayYmd;
  student.longest_streak = Math.max(student.longest_streak || 0, student.streak || 0);
  return true;
}
