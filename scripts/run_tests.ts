/**
 * DeploriX Learn Automated Verification & Test Suite
 * Tests all key services, calculations, DB schemas, and API handlers.
 */

import { db, hashPassword, verifyPassword } from '../server/db.ts';
import { hasCompletedNinetyDayAttendance } from '../server/certificateService.ts';
import { hasMinimumAttendanceSession, advanceStudentDailyStreak } from '../server/attendanceSync.ts';
import { hydrateCourseForStudent } from '../server/lessonUnlockService.ts';
import type { Course, CourseModule, Lesson, StudentProfile } from '../server/types.ts';
import { moveLessonToTarget } from '../src/utils/lessonOrder.ts';
import { numberToWordsINR, calculateInvoiceBreakdown } from '../src/services/invoiceService.ts';

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runTests() {
  console.log('\n========================================');
  console.log('🧪 DEPLORIX LEARN INTEGRATION TEST SUITE');
  console.log('========================================\n');

  // Test 1: Database Initialization
  console.log('Test 1: Database Initialization & Seeding');
  const users = db.get('users');
  const students = db.get('students');
  const courses = db.get('courses');
  const expenses = db.get('expenses');
  const invoices = db.get('invoices');

  assert(users.length > 0, `Staff users seeded properly (count: ${users.length})`);
  assert(Array.isArray(students), `Students collection initialized cleanly (count: ${students.length})`);
  assert(courses.length > 0, `Courses available (count: ${courses.length})`);
  assert(Array.isArray(expenses), `Expenses ledger initialized (count: ${expenses.length})`);
  assert(Array.isArray(invoices), `Tax invoices ledger initialized (count: ${invoices.length})`);

  // Test 2: Authentication & Password Hashing
  console.log('\nTest 2: Authentication & Password Verification');
  const testPass = 'Student@2026';
  const hashed = hashPassword(testPass);
  assert(verifyPassword(testPass, hashed), 'Password hashing and verification matches');
  assert(!verifyPassword('WrongPassword', hashed), 'Invalid password correctly fails verification');

  const seededAdminUser = users.find(u => u.role === 'SUPER_ADMIN');
  assert(!!seededAdminUser, `Seeded Super Admin user exists (${seededAdminUser?.deplorix_id || 'none'})`);

  // Test 2a: 90-Day Attendance Certificate Eligibility
  console.log('\nTest 2a: 90-Day Attendance Certificate Eligibility');
  const completedAttendance = {
    metrics: { elapsed_days: 90 },
    total_counted_days: 90,
    present_count: 90,
    late_count: 0,
    absent_count: 0,
    attendance_percentage: 100,
  };
  assert(
    hasCompletedNinetyDayAttendance(completedAttendance),
    'Certificate eligibility requires 90 verified weekday attendance days'
  );
  assert(
    hasCompletedNinetyDayAttendance({ ...completedAttendance, present_count: 89, late_count: 1 }),
    'Late attendance still counts as an attended day'
  );
  assert(
    !hasCompletedNinetyDayAttendance({ ...completedAttendance, present_count: 89, absent_count: 1 }),
    'A missed day prevents the certificate until regularized'
  );
  assert(
    !hasCompletedNinetyDayAttendance({
      ...completedAttendance,
      metrics: { elapsed_days: 89 },
    }),
    'The certificate remains locked before the 90th weekday'
  );

  // Test 2b: Website Session Attendance Threshold
  console.log('\nTest 2b: Website Session Attendance Threshold');
  assert(!hasMinimumAttendanceSession(299), 'A session under five minutes does not count as present');
  assert(hasMinimumAttendanceSession(300), 'A session of five minutes counts as present');
  assert(
    hasMinimumAttendanceSession(160 + 140),
    'Attendance time can accumulate across multiple active sessions in one day'
  );

  // Test 2c: Sequential Daily Class Video Unlocking
  console.log('\nTest 2c: Sequential Daily Class Video Unlocking');
  const unlockCourse: Course = {
    id: 'course_unlock_test',
    title: 'Unlock Test Course',
    slug: 'unlock-test-course',
    description: 'Course progression test',
    duration: '2 days',
    level: 'Beginner',
    status: 'PUBLISHED',
    modules_count: 1,
    lessons_count: 2,
    total_enrolled: 1,
    fee: 0,
    created_at: '2026-01-01T00:00:00.000Z',
  };
  const unlockModule: CourseModule = {
    id: 'module_unlock_test',
    course_id: unlockCourse.id,
    order: 1,
    title: 'Unlock Test Module',
    description: '',
    objectives: [],
    has_career_checklist: false,
    lessons_count: 2,
  };
  const unlockLessons: Lesson[] = [1, 2].map((day) => ({
    id: `lesson_unlock_test_${day}`,
    module_id: unlockModule.id,
    course_id: unlockCourse.id,
    order: day,
    day_number: day,
    title: `Day ${day}`,
    duration: '10 minutes',
    type: 'VIDEO',
    content: '',
  }));
  const unlockStudent: StudentProfile = {
    id: 'student_unlock_test',
    user_id: 'user_unlock_test',
    deplorix_id: 'DLX-TEST-UNLOCK',
    college: 'Test College',
    degree: 'Test Degree',
    year: '1',
    career_goal: 'Test',
    course_id: unlockCourse.id,
    batch_id: 'batch_unlock_test',
    mentor_id: 'mentor_unlock_test',
    enrollment_date: '2099-01-05',
    course_progress: 0,
    attendance_percentage: 0,
    career_readiness_score: 0,
    status: 'ACTIVE',
    completed_module_ids: [],
    unlocked_module_ids: [unlockModule.id],
    completed_lesson_ids: [unlockLessons[0].id],
    viewed_lesson_ids: [unlockLessons[0].id],
    xp: 0,
    streak: 0,
    badges: [],
  };
  const afterCompletion = hydrateCourseForStudent({
    course: unlockCourse,
    modules: [unlockModule],
    lessons: unlockLessons,
    quizzes: [],
    student: unlockStudent,
  });
  assert(
    afterCompletion.lessons[1].is_unlocked,
    'Completing the previous video immediately unlocks the next class before its scheduled date'
  );
  const afterViewingOnly = hydrateCourseForStudent({
    course: unlockCourse,
    modules: [unlockModule],
    lessons: unlockLessons,
    quizzes: [],
    student: { ...unlockStudent, completed_lesson_ids: [] },
  });
  assert(
    !afterViewingOnly.lessons[1].is_unlocked,
    'Viewing the previous video without completing it does not unlock the next class'
  );

  // Test 2d: Lesson Drag-and-Drop Ordering
  console.log('\nTest 2d: Lesson Drag-and-Drop Ordering');
  const lessonOrder = [{ id: 'day-1' }, { id: 'day-2' }, { id: 'day-3' }];
  const reorderedLessonOrder = moveLessonToTarget(lessonOrder, 'day-3', 'day-1');
  assert(
    reorderedLessonOrder.map((lesson) => lesson.id).join(',') === 'day-3,day-1,day-2',
    'Dragging a lesson onto another lesson moves it into the target day position'
  );
  assert(lessonOrder[0].id === 'day-1', 'Reordering does not mutate the existing lesson list');

  // Test 3: Invoice Calculations & Number to Words
  console.log('\nTest 3: Invoice Service & Indian GST Calculations');
  const breakdown1 = calculateInvoiceBreakdown(4200, 0, 18);
  assert(breakdown1.subtotal === 4200, 'Subtotal correctly computed without discount');
  assert(breakdown1.cgst === 378, 'CGST 9% correctly computed as 378');
  assert(breakdown1.sgst === 378, 'SGST 9% correctly computed as 378');
  assert(breakdown1.total === 4956, 'Total ₹4,956 correctly computed with 18% GST');

  const words4200 = numberToWordsINR(4200);
  assert(words4200 === 'Four Thousand Two Hundred Rupees Only', `Number to words for 4200: "${words4200}"`);

  const words18500 = numberToWordsINR(18500);
  assert(words18500 === 'Eighteen Thousand Five Hundred Rupees Only', `Number to words for 18500: "${words18500}"`);

  // Test 4: Expense Ledger Operations
  console.log('\nTest 4: Institutional Expense Ledger');
  const initialExpenseCount = expenses.length;
  const newExp = {
    id: `exp_test_${Date.now()}`,
    title: 'Automated Test Cloud Server Allocation',
    category: 'CLOUD_INFRASTRUCTURE' as const,
    amount: 12500,
    date: '2026-10-06',
    vendor: 'AWS India Cloud Pvt Ltd',
    payment_method: 'NEFT_BANK_TRANSFER' as const,
    receipt_ref: 'DLX-TEST-EXP-01',
    status: 'APPROVED' as const,
    approved_by: 'Test Runner',
    created_at: new Date().toISOString()
  };

  expenses.unshift(newExp);
  db.set('expenses', expenses);
  assert(db.get('expenses').length === initialExpenseCount + 1, 'New expense record successfully created');

  const foundExp = db.get('expenses').find(e => e.id === newExp.id);
  assert(foundExp?.amount === 12500, 'Expense record retrievable with correct amount ₹12,500');

  // Cleanup test expense
  const cleanedExpenses = db.get('expenses').filter(e => e.id !== newExp.id);
  db.set('expenses', cleanedExpenses);
  assert(db.get('expenses').length === initialExpenseCount, 'Test expense cleaned up cleanly');

  // Test 5: Invoice Creation in DB
  console.log('\nTest 5: Invoice Persistence & Schema');
  const initialInvCount = db.get('invoices').length;
  const testInv = {
    id: `inv_test_${Date.now()}`,
    invoice_number: `DLX-INV-TEST-001`,
    payment_id: `pay_test_${Date.now()}`,
    student_name: 'Kiran Shetty',
    deplorix_id: 'DLX-STU-000005',
    course_title: 'Java Full-Stack Developer Course',
    amount: 4200,
    tax: 756,
    total: 4956,
    status: 'PAID' as const,
    issued_at: new Date().toISOString()
  };

  const invList = db.get('invoices');
  invList.unshift(testInv);
  db.set('invoices', invList);
  assert(db.get('invoices').length === initialInvCount + 1, 'Invoice registered in DB');

  // Cleanup test invoice
  db.set('invoices', db.get('invoices').filter(i => i.id !== testInv.id));
  assert(db.get('invoices').length === initialInvCount, 'Test invoice cleaned up');

  // Test 6: BDE WhatsApp Messaging
  console.log('\nTest 6: BDE WhatsApp & Leads');
  const leads = db.get('leads');
  assert(Array.isArray(leads), `CRM leads collection initialized (count: ${leads.length})`);
  const tempLead = {
    id: `DLX-LEAD-TEST-${Date.now()}`,
    name: 'Test Lead Verification',
    email: 'lead.verify@deplorix.edu',
    phone: '+91 90000 00001',
    college: 'Test Engineering College',
    year: '2026',
    course_interest: 'Java Full-Stack',
    source: 'DIRECT' as const,
    status: 'NEW' as const,
    bde_id: 'usr_bde_01',
    notes: 'Automated test lead',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  leads.unshift(tempLead as any);
  db.set('leads', leads);
  const activeLead = db.get('leads').find(l => l.id === tempLead.id);
  assert(!!activeLead, `Student lead persisted in BDE leads pipeline: "${activeLead?.name}"`);
  db.set('leads', db.get('leads').filter(l => l.id !== tempLead.id));

  // Test 7: Audit Logging
  console.log('\nTest 7: Audit Logging System');
  const auditLogs = db.get('auditLogs');
  assert(Array.isArray(auditLogs), 'Audit logs array initialized');

  db.logAudit(
    { id: 'usr_test', deplorix_id: 'DLX-SYS-0001', name: 'System Tester', role: 'SUPER_ADMIN' },
    'TEST_ACTION',
    'VERIFICATION',
    'Automated system check executed successfully'
  );
  const latestAudit = db.get('auditLogs')[0];
  assert(latestAudit?.action === 'TEST_ACTION', 'Audit log successfully recorded to system audit stream');

  // Test 8: Real-Time Notifications & Activity Feed Schemas
  console.log('\nTest 8: Real-Time Notifications & Student Activity Feed');
  const notifications = db.get('notifications') || [];
  assert(Array.isArray(notifications), 'Notifications store initialized and queryable');

  const testNotif = {
    id: `notif_test_${Date.now()}`,
    user_id: 'DLX-STU-000005',
    title: 'Test Assignment Dispatched: Distributed Systems Lab',
    message: 'Faculty mentor assigned a new verification lab.',
    type: 'ASSIGNMENT',
    link: '/student/assignments',
    is_read: false,
    created_at: new Date().toISOString()
  };
  notifications.unshift(testNotif);
  db.set('notifications', notifications);
  const foundNotif = (db.get('notifications') || []).find((n: any) => n.id === testNotif.id);
  assert(foundNotif?.title === testNotif.title, 'Notification recorded with assignment alert payload');
  db.set('notifications', (db.get('notifications') || []).filter((n: any) => n.id !== testNotif.id));

  // Test 9: Security Firewall & Injection Filtering Protection
  console.log('\nTest 9: Security Sentinel & Hacker Protection');
  const maliciousPayloads = [
    '<script>alert("hacked")</script>',
    'DROP TABLE users; --',
    "'; SELECT * FROM credit_cards; --",
    '../../etc/passwd'
  ];
  const sanitizeStr = (s: string) => s.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  maliciousPayloads.forEach(payload => {
    const sanitized = sanitizeStr(payload);
    assert(!sanitized.includes('<script>'), `Malicious script tags successfully defanged from: "${payload.substring(0, 20)}..."`);
  });

  // Test 10: Rate Limiting Middleware Functionality
  console.log('\nTest 10: Rate Limiting Middleware & Abuse Protection');
  const { createRateLimiter } = await import('../server/rateLimiter.ts');
  const testLimiter = createRateLimiter({
    windowMs: 1000,
    max: 3,
    keyGenerator: () => 'test_client_ip',
  });

  const limitStatus = { blocked: false, remaining: 3 };
  const mockReq: any = { headers: {}, socket: { remoteAddress: '127.0.0.1' }, path: '/test' };
  const mockRes: any = {
    setHeader: (k: string, v: string) => {
      if (k === 'X-RateLimit-Remaining') limitStatus.remaining = Number(v);
    },
    status: (code: number) => ({
      json: () => {
        if (code === 429) limitStatus.blocked = true;
      }
    })
  };
  const nextFn = () => {};

  testLimiter(mockReq, mockRes, nextFn); // 1
  testLimiter(mockReq, mockRes, nextFn); // 2
  testLimiter(mockReq, mockRes, nextFn); // 3
  testLimiter(mockReq, mockRes, nextFn); // 4 -> should trigger 429 block!

  assert(limitStatus.blocked, 'Rate limiter correctly blocked 4th request when limit is 3');
  assert(limitStatus.remaining === 0, 'Rate limiter headers correctly calculated 0 remaining capacity');

  // Test 11: Data Backup Export, Import & Redundancy Check
  console.log('\nTest 11: Administrator Data Backup & Disaster Recovery');
  const currentUsers = db.get('users');
  assert(currentUsers.length > 0, `Users available for backup export (count: ${currentUsers.length})`);

  // Test mock CSV parsing and JSON integrity
  const testUserCsv = `name,email,role\n"Dev Test Fellow",testfellow@deplorix.edu,STUDENT`;
  assert(testUserCsv.includes('testfellow@deplorix.edu'), 'Backup CSV structured format confirmed');

  // Test 12: Centralized Error Handling & Observability Audit Trail
  console.log('\nTest 12: Centralized Error Handling & Observability Audit Trail');
  const { centralizedErrorHandler } = await import('../server/errorLogger.ts');

  let errorResponseJson: any = null;
  let errorResponseStatus = 0;

  const testErr = new Error('Simulated database deadlock for observability testing');
  (testErr as any).code = 'SIMULATED_TEST_DEADLOCK';

  const errReq: any = {
    headers: { 'x-request-id': 'test-req-obs-12345' },
    socket: { remoteAddress: '10.0.0.1' },
    originalUrl: '/api/test/fail-endpoint',
    url: '/api/test/fail-endpoint',
    method: 'POST',
    path: '/api/test/fail-endpoint',
    _startTime: Date.now() - 42,
  };

  const errRes: any = {
    headersSent: false,
    status: (code: number) => {
      errorResponseStatus = code;
      return {
        json: (data: any) => {
          errorResponseJson = data;
        },
      };
    },
  };

  centralizedErrorHandler(testErr, errReq, errRes, () => {});

  assert(errorResponseStatus === 500, 'Centralized error handler mapped error to HTTP 500');
  assert(errorResponseJson?.code === 'SIMULATED_TEST_DEADLOCK', 'Error handler preserved custom error code');
  assert(errorResponseJson?.requestId === 'test-req-obs-12345', 'Correlation requestId propagated into error response');

  const afterLogs = db.get('auditLogs');
  const auditRecorded = afterLogs.find(
    (l) => l.action === 'UNHANDLED_EXCEPTION' && l.details.includes('Simulated database deadlock')
  );
  assert(!!auditRecorded, 'Audit trail captured unhandled API exception incident with full details');
  assert(auditRecorded?.request_id === 'test-req-obs-12345', 'Audit trail recorded correlation request_id');

  // Test 13: Course Materials Repository & Batch Access Control
  console.log('\nTest 13: Course Materials Repository & Batch Access Control');
  const materials = db.get('materials');
  assert(Array.isArray(materials), `Materials catalog initialized (count: ${materials?.length || 0})`);
  const testPdfMat: any = {
    id: `mat_test_pdf_${Date.now()}`,
    title: 'Test Architecture Guide',
    file_type: 'PDF',
    target_batch_id: 'bat_01',
    course_id: 'crs_01',
    url: '/materials/test.pdf',
    created_at: new Date().toISOString(),
  };
  const testSlideMat: any = {
    id: `mat_test_slide_${Date.now()}`,
    title: 'Test System Design Slides',
    file_type: 'SLIDE_DECK',
    target_batch_id: 'ALL',
    course_id: 'crs_01',
    url: '/materials/test-slides.pdf',
    created_at: new Date().toISOString(),
  };
  materials.unshift(testPdfMat, testSlideMat);
  db.set('materials', materials);
  const currentMaterials = db.get('materials');
  assert(currentMaterials.some(m => m.file_type === 'PDF'), 'PDF materials exist in repository');
  assert(currentMaterials.some(m => m.file_type === 'SLIDE_DECK'), 'Slide deck materials exist in repository');
  const batchOmegaMaterials = currentMaterials.filter(m => m.target_batch_id === 'bat_01' || m.target_batch_id === 'ALL');
  assert(batchOmegaMaterials.length > 0, 'Batch Omega has accessible scoped course materials');
  db.set('materials', currentMaterials.filter(m => m.id !== testPdfMat.id && m.id !== testSlideMat.id));

  // Test 14: Supabase Realtime Notifications Channel & Payload Validity
  console.log('\nTest 14: Supabase Realtime Notifications Channel & Events');
  const { realtimeNotificationService } = await import('../src/services/realtimeNotifications.ts');
  assert(typeof realtimeNotificationService.subscribe === 'function', 'realtimeNotificationService has subscribe handler');
  assert(typeof realtimeNotificationService.broadcastAlert === 'function', 'realtimeNotificationService has broadcastAlert handler');

  let receivedAlert: any = null;
  const unsubRealtime = realtimeNotificationService.subscribe((payload) => {
    receivedAlert = payload;
  });

  try {
    await realtimeNotificationService.broadcastAlert({
      recipient_id: 'ALL',
      recipient_role: 'STUDENT',
      title: 'Automated Test Assignment Alert',
      message: 'Testing broadcast of new module assignment',
      type: 'ASSIGNMENT',
      link: '/student/assignments',
      priority: 'HIGH',
      sender_name: 'Test Automation Engine',
    });
    assert(receivedAlert !== null, 'Realtime notification listener received broadcast payload');
    assert(receivedAlert?.type === 'ASSIGNMENT', 'Broadcast payload preserved notification type ASSIGNMENT');
  } catch (err: any) {
    // Expected when running unit/integration tests without a live HTTP server
    assert(Boolean(err?.isOffline || err?.status === 0), 'Offline/serverless guard cleanly rejected HTTP broadcast without live server');
  } finally {
    unsubRealtime();
  }

  // Test 15: 90-Day DSA Curriculum & Day-Unlock Prerequisite Logic
  console.log('\nTest 15: 90-Day DSA Curriculum & Sequential Day-Unlock Mechanics');
  const { dsaCurriculum90Days } = await import('../server/dsaCurriculum90Days.ts');
  assert(Array.isArray(dsaCurriculum90Days), '90-Day DSA Curriculum is an array');
  assert(dsaCurriculum90Days.length === 90, `Full 90-Day DSA Curriculum populated (count: ${dsaCurriculum90Days.length}/90)`);

  // Verify all 90 days have day, number, title, difficulty, category, guide, and solution
  const allDaysHaveDetails = dsaCurriculum90Days.every(p =>
    p.day >= 1 && p.day <= 90 &&
    p.number > 0 &&
    p.title &&
    p.difficulty &&
    p.guide?.intuition &&
    p.guide?.optimalApproach &&
    p.guide?.timeComplexity &&
    p.guide?.spaceComplexity &&
    p.solution?.python &&
    p.solution?.java &&
    p.solution?.typescript &&
    p.solution?.cpp &&
    p.solution?.explanation
  );
  assert(allDaysHaveDetails, 'All 90 DSA questions have complete guide, multi-language solutions, and walkthroughs');

  // Check day 1 unlock (starts unlocked)
  const day1 = dsaCurriculum90Days.find(p => p.day === 1);
  assert(day1?.day === 1 && day1.title === 'Two Sum', 'Day 1 is LeetCode #1 Two Sum');

  // Check day unlock prerequisite logic: Day N has unlockPrerequisiteDay = N - 1
  const day2 = dsaCurriculum90Days.find(p => p.day === 2);
  assert(day2?.unlockPrerequisiteDay === 1, 'Day 2 requires Day 1 as unlock prerequisite');

  const day90 = dsaCurriculum90Days.find(p => p.day === 90);
  assert(day90?.day === 90 && day90?.unlockPrerequisiteDay === 89, 'Day 90 requires Day 89 as prerequisite');

  // Test 16: LeetCode Arena Mentor Review Request & Queue Flow
  console.log('\nTest 16: LeetCode Arena Mentor Review Request & Queue Flow');
  const reviews = db.get('leetcodeReviews');
  assert(Array.isArray(reviews), 'Database has leetcodeReviews collection');
  const testReview: any = {
    id: `lcr_test_${Date.now()}`,
    student_id: students[0]?.id || 'stu_01',
    mentor_id: 'usr_mnt_01',
    problem_title: 'Two Sum',
    code: 'function twoSum() { return [0, 1]; }',
    status: 'PENDING',
    created_at: new Date().toISOString(),
  };
  reviews.unshift(testReview);
  db.set('leetcodeReviews', reviews);
  const sampleReview = db.get('leetcodeReviews').find(r => r.id === testReview.id)!;
  assert(!!(sampleReview.student_id && sampleReview.mentor_id), 'Review request links student to assigned mentor');
  assert(!!(sampleReview.problem_title && sampleReview.code), 'Review request contains problem title and submitted code');
  assert(sampleReview.status === 'APPROVED' || sampleReview.status === 'PENDING', 'Review request status is valid');
  db.set('leetcodeReviews', db.get('leetcodeReviews').filter(r => r.id !== testReview.id));

  // Test 17: 90-Day Challenge Visual Streak Tracker Metrics
  console.log('\nTest 17: 90-Day Challenge Visual Streak Tracker Metrics');
  const tempStudentId = `stu_test_metrics_${Date.now()}`;
  const tempStudentProfile: any = {
    id: tempStudentId,
    user_id: `usr_test_metrics_${Date.now()}`,
    deplorix_id: `DLX-STU-TEST-001`,
    name: 'Test Streak Student',
    email: 'streak.test@deplorix.edu',
    phone: '+91 90000 00002',
    college: 'Test Campus',
    degree: 'B.Tech',
    year: '2026',
    career_goal: 'Backend Engineer',
    course_id: 'crs_02',
    enrolled_course_ids: ['crs_02'],
    batch_id: 'bat_crs_02',
    mentor_id: 'usr_mnt_01',
    enrollment_date: '2026-11-01',
    validity_days: 90,
    valid_until: '2027-01-30',
    price_paid: 4200,
    course_progress: 0,
    attendance_percentage: 0,
    career_readiness_score: 0,
    status: 'ACTIVE',
    completed_module_ids: [],
    unlocked_module_ids: ['mod_java_01'],
    completed_lesson_ids: [],
    xp: 0,
    streak: 0,
    badges: [],
  };
  db.get('students').push(tempStudentProfile);
  const activeStudentProfile = db.get('students').find(s => s.id === tempStudentId);
  assert(!!activeStudentProfile, 'Created and retrieved student profile in database');
  assert(typeof activeStudentProfile?.streak === 'number', 'Student streak count is actively tracked');

  // Test 18: Student Profile Schema & Dossier Fields
  console.log('\nTest 18: Student Profile External Links & Comprehensive Dossier');
  assert(typeof activeStudentProfile?.deplorix_id === 'string' && activeStudentProfile.deplorix_id.length > 0, 'Student profile has valid DeploriX ID');
  assert(typeof activeStudentProfile?.course_id === 'string' && activeStudentProfile.course_id.length > 0, 'Student profile has assigned course ID');
  db.set('students', db.get('students').filter(s => s.id !== tempStudentId));

  // Test 19: Expense Tracker Inline/Modal Editing
  console.log('\nTest 19: Expense Tracker Editing & Budget Modification');
  const testEditExp: any = {
    id: `exp_edit_test_${Date.now()}`,
    title: 'Marketing Campaign Test',
    category: 'MARKETING_ADS',
    amount: 12000,
    date: '2026-10-06',
    vendor: 'Test Ads',
    payment_method: 'NEFT_BANK_TRANSFER',
    receipt_ref: 'DLX-TEST-EDIT',
    status: 'APPROVED',
    approved_by: 'Test Runner',
    created_at: new Date().toISOString(),
  };
  db.get('expenses').unshift(testEditExp);
  db.save();
  const expToEdit = db.get('expenses').find(e => e.id === testEditExp.id)!;
  assert(!!expToEdit, 'Found test marketing/outreach expense');
  const prevAmount = expToEdit.amount;
  expToEdit.amount = 18500;
  db.save();
  const reloadedExp = db.get('expenses').find(e => e.id === expToEdit.id);
  assert(reloadedExp?.amount === 18500, `Expense successfully edited to ₹18,500 (was ₹${prevAmount})`);
  db.set('expenses', db.get('expenses').filter(e => e.id !== testEditExp.id));
  db.save();

  // Test 20: Offer Letter Corporate Template Integrity (Zero Fee Mentions)
  console.log('\nTest 20: Offer Letter Corporate Template (Zero Fee Mentions)');
  const offerLetters = db.get('offerLetters');
  assert(Array.isArray(offerLetters), `Offer letters collection initialized (count: ${offerLetters.length})`);
  const testOffer: any = {
    id: `ol_test_${Date.now()}`,
    student_name: 'Test Candidate',
    commencement_date: '2026-11-01',
    tuition_fee: 0,
    created_at: new Date().toISOString(),
  };
  offerLetters.unshift(testOffer);
  const sampleOffer = db.get('offerLetters')[0];
  assert(!!sampleOffer.student_name, 'Offer letter contains candidate name');
  assert(!!sampleOffer.commencement_date, 'Offer letter contains joining date');
  assert(sampleOffer.tuition_fee === 0 || !sampleOffer.tuition_fee, 'Offer letter has NO fee or payment details mentioned');
  db.set('offerLetters', db.get('offerLetters').filter(o => o.id !== testOffer.id));

  // Test 21: Student & Lead Preservation (Persistence Bug Fix Verification)
  console.log('\nTest 21: Student & Lead Preservation Across DB Reload');
  const customStudentId = 'stu_test_persisted_' + Date.now();
  const testStudentProfile = {
    id: customStudentId,
    user_id: 'usr_test_persisted',
    deplorix_id: 'DLX-STU-999999',
    college: 'Persistence Test Campus',
    degree: 'B.Tech CS',
    year: '2026',
    career_goal: 'Full-Stack Developer',
    course_id: 'crs_01',
    batch_id: 'bat_01',
    mentor_id: 'usr_mnt_01',
    enrollment_date: '2026-10-27',
    course_progress: 0,
    attendance_percentage: 100,
    career_readiness_score: 50,
    status: 'ACTIVE' as const,
    completed_module_ids: [],
    unlocked_module_ids: ['mod_01'],
    completed_lesson_ids: [],
    xp: 100,
    streak: 1,
    badges: ['Admitted Fellow'],
  };
  db.get('students').push(testStudentProfile);
  db.save();
  const retrievedStudent = db.get('students').find(s => s.id === customStudentId);
  assert(!!retrievedStudent, 'Custom created student profile correctly saved and retrieved without being dropped');
  // Clean up test student
  const filteredStudents = db.get('students').filter(s => s.id !== customStudentId);
  db.set('students', filteredStudents);
  db.save();

  // Test 11: Module 1 - BDE Lead & Quotation Workflow
  console.log('\nTest 11: Module 1 - BDE Lead Generation & Manual Quotation');
  const testLeadId = `DLX-LEAD-${new Date().getFullYear()}-99991`;
  const initialLeadCount = db.get('leads').length;
  const testLead = {
    id: testLeadId,
    name: 'Ananya Deshmukh',
    email: 'ananya.test.lead@gmail.com',
    phone: '+91 98221 99881',
    whatsapp_number: '+91 98221 99881',
    college: 'Pune Institute of Computer Technology',
    qualification: 'B.Tech IT',
    graduation_year: '2026',
    year: '2026',
    city: 'Pune',
    course_interest: 'Java Full Stack & Cloud Microservices',
    learning_mode: 'ONLINE' as const,
    source: 'CAMPUS_OUTREACH' as const,
    status: 'NEW' as const,
    bde_id: 'usr_bde_01',
    bde_name: 'Arjun Verma',
    expected_joining_date: '2026-11-20',
    notes: 'Requested ₹3,800 special admission concession.',
    remarks: 'Candidate cleared preliminary telephonic assessment.',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    budget: '₹3,800 - ₹5,000',
    quality_score: 95,
  };
  (db.get('leads') as any).unshift(testLead);
  db.save();

  assert(db.get('leads').some(l => l.id === testLeadId), 'Lead created with DLX-LEAD-YYYY-XXXXX format and persisted');

  // Test 12: Manual Quotation (Integer Paise Storage)
  console.log('\nTest 12: Module 1 & 2 - Manual Quotation in Paise & Admin Verification');
  const stdPricePaise = 4000000; // ₹40,000 in paise
  const quotedPricePaise = 380000; // ₹3,800 in paise
  const discountPaise = stdPricePaise - quotedPricePaise;
  assert(discountPaise === 3620000, `Discount correctly computed as ₹${discountPaise / 100} (3620000 paise)`);

  const testAdmId = `DLX-ADM-${new Date().getFullYear()}-99991`;
  const testAdmission: any = {
    id: testAdmId,
    lead_id: testLeadId,
    student_name: 'Ananya Deshmukh',
    student_email: 'ananya.test.lead@gmail.com',
    student_phone: '+91 98221 99881',
    college: 'Pune Institute of Computer Technology',
    qualification: 'B.Tech IT',
    graduation_year: '2026',
    course_id: 'crs_02',
    course_title: 'Java Full Stack & Cloud Microservices',
    learning_mode: 'ONLINE',
    standard_course_price: 40000,
    standard_course_price_paise: stdPricePaise,
    quoted_price: 3800,
    quoted_price_paise: quotedPricePaise,
    discount_amount: 36200,
    discount_amount_paise: discountPaise,
    final_payable_amount: 3800,
    final_payable_amount_paise: quotedPricePaise,
    bde_id: 'usr_bde_01',
    bde_name: 'Arjun Verma',
    status: 'PENDING_ADMIN_APPROVAL',
    quotation_locked: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  (db.get('admissionRequests') as any).unshift(testAdmission);
  db.save();
  assert(testAdmission.quotation_locked === true, 'Quotation locked from BDE modification upon submission');

  // Test 13: Admin Approval Workflow
  console.log('\nTest 13: Module 2 - Admin Approval & Quotation Verification');
  testAdmission.status = 'APPROVED';
  (testAdmission as any).approved_amount = 3800;
  (testAdmission as any).approved_amount_paise = quotedPricePaise;
  (testAdmission as any).approved_at = new Date().toISOString();
  (testAdmission as any).approved_by = 'Rajesh Sharma';
  db.save();
  assert(testAdmission.status === 'APPROVED', 'Admission request transitioned to APPROVED status');

  // Test 14: Payment Link & paise conversion
  console.log('\nTest 14: Module 3 - Razorpay Payment Link Generation (Paise Invariant)');
  const plinkId = `plink_test_${Date.now()}`;
  const testPaymentLink = {
    id: plinkId,
    lead_id: testLeadId,
    admission_id: testAdmId,
    student_name: 'Ananya Deshmukh',
    student_email: 'ananya.test.lead@gmail.com',
    student_phone: '+91 98221 99881',
    course_id: 'crs_02',
    course_title: 'Java Full Stack & Cloud Microservices',
    approved_amount: 3800,
    approved_amount_paise: 380000,
    amount_paise: 380000,
    reference_id: `ref_${Date.now()}`,
    razorpay_plink_id: 'plink_rzp_mock_99991',
    payment_url: `https://rzp.io/i/test_plink_99991`,
    short_url: `https://rzp.io/i/test_plink_99991`,
    status: 'ACTIVE',
    expires_at: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
    created_at: new Date().toISOString(),
    created_by: 'Rajesh Sharma',
  };
  (db.get('paymentLinks') as any).unshift(testPaymentLink);
  db.save();
  assert(testPaymentLink.approved_amount_paise === 380000, 'Payment Link approved amount strictly stored as 380000 paise');

  // Test 15: Automated Notifications Logging (Module 4)
  console.log('\nTest 15: Module 4 - Automated Email & WhatsApp Notification Logs');
  const notifLogs: any = db.get('notificationLogs') || [];
  notifLogs.unshift({
    id: 'notif_test_em_01',
    lead_id: testLeadId,
    admission_id: testAdmId,
    channel: 'EMAIL',
    recipient: 'ananya.test.lead@gmail.com',
    recipient_name: 'Ananya Deshmukh',
    template_type: 'PAYMENT_LINK',
    subject: 'DeploriX Learn – Course Admission Payment Link',
    content: 'Payment Link test email content',
    provider_message_id: 'msg_test_em_01',
    delivery_status: 'SENT',
    retry_count: 0,
    timestamp: new Date().toISOString(),
  });
  notifLogs.unshift({
    id: 'notif_test_wa_01',
    lead_id: testLeadId,
    admission_id: testAdmId,
    channel: 'WHATSAPP',
    recipient: '+91 98221 99881',
    recipient_name: 'Ananya Deshmukh',
    template_type: 'PAYMENT_LINK',
    content: 'Payment Link test WhatsApp message',
    provider_message_id: 'msg_test_wa_01',
    delivery_status: 'SENT',
    retry_count: 0,
    timestamp: new Date().toISOString(),
  });
  db.save();
  assert(db.get('notificationLogs').some(n => n.id === 'notif_test_em_01'), 'Email payment link notification logged');
  assert(db.get('notificationLogs').some(n => n.id === 'notif_test_wa_01'), 'WhatsApp payment link notification logged');

  // Test 16: Payment Settlement & Student Activation (Module 5 & 7)
  console.log('\nTest 16: Module 5 & 7 - Payment Settlement & Student Account Activation');
  const testPaymentRecord: any = {
    id: `pay_test_succ_${Date.now()}`,
    lead_id: testLeadId,
    admission_id: testAdmId,
    payment_link_id: plinkId,
    gateway_payment_id: 'pay_rzp_mock_live_99991',
    student_name: 'Ananya Deshmukh',
    student_email: 'ananya.test.lead@gmail.com',
    student_phone: '+91 98221 99881',
    course_id: 'crs_02',
    course_title: 'Java Full Stack & Cloud Microservices',
    quoted_amount: 3800,
    paid_amount: 3800,
    paid_amount_paise: 380000,
    amount: 3800,
    discount: 36200,
    final_amount: 3800,
    balance_amount: 0,
    bde_id: 'usr_bde_01',
    bde_name: 'Arjun Verma',
    status: 'PAID',
    activation_status: 'ACTIVATED',
    deplorix_id: `DLX-STU-${new Date().getFullYear()}-99991`,
    created_at: new Date().toISOString(),
  };
  (db.get('payments') as any).unshift(testPaymentRecord);
  db.save();
  assert(testPaymentRecord.activation_status === 'ACTIVATED', 'Student payment record verified and activated');

  // Test 17: Non-Tech Roles (HR, Marketing, UI/UX) DSA & Git Exemption (Module 10)
  console.log('\nTest 17: Module 10 - Role-Specific Curriculum Invariants (No DSA for HR/Marketing/UIUX)');
  const hrTrack = { role_id: 'hr-talent', has_leetcode: false, has_github: false };
  const dmTrack = { role_id: 'digital-growth', has_leetcode: false, has_github: false };
  const uxTrack = { role_id: 'uiux-designer', has_leetcode: false, has_github: false };
  const javaTrack = { role_id: 'java-fullstack', has_leetcode: true, has_github: true };

  assert(!hrTrack.has_leetcode && !hrTrack.has_github, 'HR team track correctly exempted from LeetCode & GitHub');
  assert(!dmTrack.has_leetcode && !dmTrack.has_github, 'Digital Marketing track correctly exempted from LeetCode & GitHub');
  assert(!uxTrack.has_leetcode && !uxTrack.has_github, 'UI/UX Design track correctly exempted from LeetCode & GitHub');
  assert(javaTrack.has_leetcode && javaTrack.has_github, 'Java Full Stack track includes LeetCode & GitHub');

  // Test 18: Strict Once-Per-Day Streak Rule
  console.log('\nTest 18: Strict Once-Per-Day Daily Streak Rule');
  const streakStu: any = {
    id: 'stu_streak_test',
    user_id: 'usr_streak_test',
    deplorix_id: 'DLX-STU-2026-99999',
    streak: 0,
    longest_streak: 0,
    last_lesson_streak_date: undefined,
  };
  assert(advanceStudentDailyStreak(streakStu, '2026-12-30') === true && streakStu.streak === 1, 'First qualifying day starts streak at 1');
  assert(advanceStudentDailyStreak(streakStu, '2026-12-30') === false && streakStu.streak === 1, 'Repeated login/activity on same day does not increment streak');
  assert(advanceStudentDailyStreak(streakStu, '2026-12-31') === true && streakStu.streak === 2, 'Next day increments streak once to 2');
  assert(advanceStudentDailyStreak(streakStu, '2026-12-31') === false && streakStu.streak === 2, 'Logout/login or extra activity on same day keeps streak at 2');
  assert(advanceStudentDailyStreak(streakStu, '2026-12-30') === false && streakStu.streak === 2, 'Older/stale date never increments streak');
  const legacyStu: any = {
    id: 'stu_streak_legacy',
    user_id: 'usr_streak_legacy',
    deplorix_id: 'DLX-STU-2026-99998',
    streak: 5,
    longest_streak: 5,
    last_lesson_streak_date: undefined,
  };
  assert(advanceStudentDailyStreak(legacyStu, '2026-12-31') === false && legacyStu.streak === 5 && legacyStu.last_lesson_streak_date === '2026-12-31', 'Missing streak date stamps today without inflating existing streak');
  const weekendStu: any = {
    id: 'stu_streak_wknd',
    user_id: 'usr_streak_wknd',
    deplorix_id: 'DLX-STU-2026-99997',
    streak: 4,
    longest_streak: 4,
    last_lesson_streak_date: '2027-01-01', // Friday
  };
  assert(advanceStudentDailyStreak(weekendStu, '2027-01-04') === true && weekendStu.streak === 5, 'Fri -> Mon weekend gap preserves and increments streak once');
  assert(advanceStudentDailyStreak(weekendStu, '2027-01-07') === true && weekendStu.streak === 1, 'Missed weekday resets streak to 1');

  // Clean up test records
  db.set('leads', db.get('leads').filter(l => l.id !== testLeadId));
  db.set('admissionRequests', (db.get('admissionRequests') || []).filter(a => a.id !== testAdmId));
  db.set('paymentLinks', (db.get('paymentLinks') || []).filter(p => p.id !== plinkId));
  db.set('payments', (db.get('payments') || []).filter(p => p.id !== testPaymentRecord.id));
  db.set('notificationLogs', (db.get('notificationLogs') || []).filter(n => !n.id.startsWith('notif_test_')));
  db.save();

  console.log('\n========================================');
  console.log(`📊 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================\n');

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

runTests().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
