import { db } from './db.ts';
import type { Batch, Course, MentorProfile, StudentPortfolio, StudentProfile, User } from './types.ts';

export const PUBLIC_PORTFOLIO_DOMAIN = 'deployrextechnologies.site';
const LEGACY_PORTFOLIO_DOMAIN = 'deployer.deplorix.app';

const STUDY_PLAN_BATCH_TEMPLATES: Record<
  string,
  { id: string; code: string; name: string; timing: string; keywords: string[] }
> = {
  crs_01: {
    id: 'bat_crs_01',
    code: 'DLX-WEB-2026',
    name: 'Full-Stack Web & Cloud Engineering Cohort',
    timing: 'Mon, Wed, Fri · 07:00 PM IST',
    keywords: ['full-stack', 'typescript', 'react', 'node', 'web', 'system design'],
  },
  crs_02: {
    id: 'bat_crs_02',
    code: 'DLX-JAVA-2026',
    name: 'Java Full-Stack & Spring Boot Cohort',
    timing: 'Mon - Fri · 07:30 PM IST',
    keywords: ['java', 'spring', 'microservices', 'system design'],
  },
  crs_03: {
    id: 'bat_crs_03',
    code: 'DLX-PY-2026',
    name: 'Python & Data Science Engineering Cohort',
    timing: 'Mon - Fri · 08:00 PM IST',
    keywords: ['python', 'data science', 'django', 'fastapi', 'ml'],
  },
  crs_04: {
    id: 'bat_crs_04',
    code: 'DLX-DM-2026',
    name: 'Digital Marketing & Growth Accelerator Cohort',
    timing: 'Tue, Thu, Sat · 06:30 PM IST',
    keywords: ['marketing', 'growth', 'seo', 'performance'],
  },
  crs_05: {
    id: 'bat_crs_05',
    code: 'DLX-HR-2026',
    name: 'HR & Talent Acquisition Leadership Cohort',
    timing: 'Tue, Thu, Sat · 07:00 PM IST',
    keywords: ['hr', 'talent', 'people', 'recruitment'],
  },
  crs_06: {
    id: 'bat_crs_06',
    code: 'DLX-UX-2026',
    name: 'UI/UX Design & Product Systems Cohort',
    timing: 'Mon, Wed, Fri · 06:30 PM IST',
    keywords: ['ui', 'ux', 'design', 'figma', 'product'],
  },
  crs_07: {
    id: 'bat_crs_07',
    code: 'DLX-CLOUD-2026',
    name: 'Cloud Computing & Databases Cohort',
    timing: 'Mon, Wed, Fri · 07:30 PM IST',
    keywords: ['aws', 'cloud', 'docker', 'ci/cd', 'sql', 'nosql', 'database'],
  },
  crs_08: {
    id: 'bat_crs_08',
    code: 'DLX-DA-2026',
    name: 'Data Analytics & BI Cohort',
    timing: 'Tue, Thu, Sat · 07:00 PM IST',
    keywords: ['excel', 'sql', 'power bi', 'tableau', 'analytics', 'bi'],
  },
  crs_09: {
    id: 'bat_crs_09',
    code: 'DLX-IOT-2026',
    name: 'Embedded Systems & IoT Cohort',
    timing: 'Mon, Wed, Fri · 08:00 PM IST',
    keywords: ['arduino', 'esp32', 'raspberry pi', 'iot', 'embedded', 'sensors'],
  },
  crs_10: {
    id: 'bat_crs_10',
    code: 'DLX-AIML-2026',
    name: 'Artificial Intelligence & ML Cohort',
    timing: 'Tue, Thu, Sat · 08:00 PM IST',
    keywords: ['ai', 'ml', 'numpy', 'pandas', 'machine learning', 'fault detection'],
  },
};

export function toBioSubdomainSlug(rawInput?: string | null, fallbackId?: string): string {
  const cleaned = String(rawInput || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 44);
  if (cleaned && cleaned.length >= 2) {
    return cleaned;
  }
  const fb = String(fallbackId || 'learner')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '');
  return fb || `learner-${Date.now().toString(36).slice(-4)}`;
}

export function extractBioSlugFromUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = String(url).trim();
  const subMatch = trimmed.match(/^(?:https?:\/\/)?([a-z0-9-]+)\.deployrextechnologies\.site(?:\/.*)?$/i);
  if (subMatch && subMatch[1] && subMatch[1].toLowerCase() !== 'www') {
    return toBioSubdomainSlug(subMatch[1]);
  }
  const pathMatch = trimmed.match(/\/(?:p|u|public\/portfolio)\/([a-z0-9-]+)\/?$/i);
  if (pathMatch && pathMatch[1]) {
    return toBioSubdomainSlug(pathMatch[1]);
  }
  return null;
}

export function buildPublicBioUrl(slug: string): string {
  const safeSlug = toBioSubdomainSlug(slug);
  return `https://${safeSlug}.${PUBLIC_PORTFOLIO_DOMAIN}`;
}

export function ensureUniqueBioSlug(preferredSlugOrName?: string | null, excludeStudentUserId?: string): string {
  const baseSlug = toBioSubdomainSlug(preferredSlugOrName, excludeStudentUserId);
  const portfolios = db.get('portfolios') || [];
  const students = db.get('students') || [];

  const isSlugTaken = (candidate: string): boolean => {
    const portClash = portfolios.some(
      (p) => p && p.student_id !== excludeStudentUserId && toBioSubdomainSlug(p.public_slug) === candidate
    );
    if (portClash) return true;
    const stuClash = students.some((s) => {
      if (!s || s.user_id === excludeStudentUserId) return false;
      const existingSlug = extractBioSlugFromUrl(s.portfolio_url);
      return existingSlug === candidate;
    });
    return stuClash;
  };

  if (!isSlugTaken(baseSlug)) return baseSlug;

  let counter = 2;
  while (isSlugTaken(`${baseSlug}-${counter}`) && counter < 999) {
    counter++;
  }
  return `${baseSlug}-${counter}`;
}

export function ensureStudentBioPortfolio(
  student: StudentProfile,
  user?: User | null
): { slug: string; url: string; portfolio: StudentPortfolio } {
  const portfolios = db.get('portfolios') || [];
  const courses = db.get('courses') || [];
  const course = courses.find((c) => c.id === student.course_id);
  const displayName = user?.name || student.name || 'DeploriX Learner';

  let portfolio = portfolios.find((p) => p && p.student_id === student.user_id);

  if (!portfolio) {
    const explicitSlug = extractBioSlugFromUrl(student.portfolio_url);
    const uniqueSlug = ensureUniqueBioSlug(explicitSlug || displayName, student.user_id);
    const liveUrl = buildPublicBioUrl(uniqueSlug);
    portfolio = {
      id: `port_${student.user_id.replace(/^usr_/, '')}`,
      student_id: student.user_id,
      student_name: displayName,
      is_published: true,
      public_slug: uniqueSlug,
      headline: user?.title || `${course?.title || student.career_goal || 'Software Engineering'} Fellow`,
      bio:
        student.bio ||
        user?.bio ||
        `Verified DeploriX Learn scholar building real-world ${course?.title || 'engineering'} systems.`,
      skills: Array.isArray(student.skills) ? [...student.skills] : [],
      featured_projects: [],
      contact_email: user?.email || student.email || '',
      socials: {
        github: student.github_url || '',
        linkedin: student.linkedin_url || '',
      },
      theme: 'modern_lavender',
      updated_at: new Date().toISOString(),
    };
    portfolios.push(portfolio);
    if (!student.portfolio_url || student.portfolio_url.includes(LEGACY_PORTFOLIO_DOMAIN)) {
      student.portfolio_url = liveUrl;
    }
    return { slug: uniqueSlug, url: liveUrl, portfolio };
  }

  const sanitized = ensureUniqueBioSlug(portfolio.public_slug || displayName, student.user_id);
  if (portfolio.public_slug !== sanitized) {
    portfolio.public_slug = sanitized;
    portfolio.updated_at = new Date().toISOString();
  }
  if (!portfolio.student_name && displayName) {
    portfolio.student_name = displayName;
  }
  const liveUrl = buildPublicBioUrl(portfolio.public_slug);
  if (
    !student.portfolio_url ||
    student.portfolio_url.includes(LEGACY_PORTFOLIO_DOMAIN) ||
    student.portfolio_url.includes(PUBLIC_PORTFOLIO_DOMAIN)
  ) {
    student.portfolio_url = liveUrl;
  }
  return { slug: portfolio.public_slug, url: liveUrl, portfolio };
}

export function createSeedStudyPlanBatches(mentors: MentorProfile[], courses?: Course[]): Batch[] {
  const defaultMentor = mentors[0];
  const mentorId = defaultMentor?.user_id || 'usr_mnt_01';
  const mentorName = defaultMentor?.name || 'Vikram Malhotra';
  const courseList = courses || [];
  const startDate = new Date().toISOString().split('T')[0];
  const endDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  return Object.entries(STUDY_PLAN_BATCH_TEMPLATES).map(([courseId, tpl]) => {
    const matchedCourse = courseList.find((c) => c.id === courseId);
    const assignedMentor = resolveMentorForCourse(courseId, mentors, mentorId);
    return {
      id: tpl.id,
      name: tpl.name,
      code: tpl.code,
      course_id: courseId,
      course_title: matchedCourse?.title || tpl.name.replace(/ Cohort$/, ' Course'),
      mentor_id: assignedMentor?.user_id || mentorId,
      mentor_name: assignedMentor?.name || mentorName,
      start_date: startDate,
      end_date: endDate,
      schedule_timing: tpl.timing,
      status: 'ACTIVE',
      student_ids: [],
    };
  });
}

export function resolveMentorForCourse(
  courseId: string,
  mentors: MentorProfile[],
  explicitMentorId?: string
): MentorProfile | null {
  if (!Array.isArray(mentors) || mentors.length === 0) return null;

  if (explicitMentorId) {
    const exact = mentors.find(
      (m) => m && (m.user_id === explicitMentorId || m.id === explicitMentorId || m.deplorix_id === explicitMentorId)
    );
    if (exact) return exact;
  }

  // Prefer existing batch mentor for this course
  let batches: Batch[] = [];
  try {
    batches = db.get('batches') || [];
  } catch {
    batches = [];
  }
  const existingBatch = batches.find((b) => b && b.course_id === courseId && b.status !== 'COMPLETED');
  if (existingBatch?.mentor_id) {
    const batchMentor = mentors.find(
      (m) => m && (m.user_id === existingBatch.mentor_id || m.id === existingBatch.mentor_id)
    );
    if (batchMentor) return batchMentor;
  }

  // Match mentor expertise keywords to course study plan
  const template = STUDY_PLAN_BATCH_TEMPLATES[courseId];
  let courseKeywords: string[] = template?.keywords || [];
  if (courseKeywords.length === 0) {
    try {
      const course = (db.get('courses') || []).find((c) => c.id === courseId);
      if (course) {
        courseKeywords = `${course.title} ${course.slug} ${course.description}`
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length >= 3);
      }
    } catch {}
  }

  let bestMentor: MentorProfile | null = null;
  let bestScore = -1;
  for (const m of mentors) {
    if (!m) continue;
    const expertiseText = [...(m.expertise || []), m.bio || ''].join(' ').toLowerCase();
    let score = 0;
    for (const kw of courseKeywords) {
      if (expertiseText.includes(kw)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMentor = m;
    }
  }

  return bestMentor || mentors[0];
}

export function findOrCreateBatchForStudyPlan(
  courseId: string,
  explicitMentorId?: string,
  explicitBatchId?: string
): Batch | null {
  const batches = db.get('batches') || [];
  const mentors = db.get('mentors') || [];
  const courses = db.get('courses') || [];

  if (explicitBatchId) {
    const byId = batches.find((b) => b && (b.id === explicitBatchId || b.code === explicitBatchId));
    if (byId) {
      const targetCourseId = byId.course_id || courseId;
      const targetMentor = resolveMentorForCourse(targetCourseId, mentors, explicitMentorId || byId.mentor_id);
      if (targetMentor) {
        if (explicitMentorId && byId.mentor_id !== targetMentor.user_id) {
          byId.mentor_id = targetMentor.user_id;
          byId.mentor_name = targetMentor.name;
        }
        targetMentor.assigned_batch_ids = targetMentor.assigned_batch_ids || [];
        if (!targetMentor.assigned_batch_ids.includes(byId.id)) {
          targetMentor.assigned_batch_ids.push(byId.id);
        }
      }
      return byId;
    }
  }

  const targetCourse = courses.find((c) => c.id === courseId) || courses[0];
  const resolvedCourseId = targetCourse?.id || courseId || 'crs_02';
  const resolvedMentor = resolveMentorForCourse(resolvedCourseId, mentors, explicitMentorId);

  let matchedBatch = batches.find(
    (b) =>
      b &&
      b.course_id === resolvedCourseId &&
      b.status !== 'COMPLETED' &&
      (!explicitMentorId || !resolvedMentor || b.mentor_id === resolvedMentor.user_id)
  );

  if (!matchedBatch) {
    matchedBatch = batches.find((b) => b && b.course_id === resolvedCourseId && b.status !== 'COMPLETED');
  }

  if (matchedBatch) {
    if (resolvedMentor && explicitMentorId && matchedBatch.mentor_id !== resolvedMentor.user_id) {
      // Do not overwrite batch mentor for everyone silently unless no mentor set; bind mentor assignment cleanly
    }
    const batchOwner =
      mentors.find((m) => m.user_id === matchedBatch!.mentor_id || m.id === matchedBatch!.mentor_id) || resolvedMentor;
    if (batchOwner) {
      matchedBatch.mentor_id = batchOwner.user_id;
      matchedBatch.mentor_name = batchOwner.name;
      batchOwner.assigned_batch_ids = batchOwner.assigned_batch_ids || [];
      if (!batchOwner.assigned_batch_ids.includes(matchedBatch.id)) {
        batchOwner.assigned_batch_ids.push(matchedBatch.id);
      }
    }
    return matchedBatch;
  }

  // Create cohort batch automatically if missing for this study plan
  const tpl = STUDY_PLAN_BATCH_TEMPLATES[resolvedCourseId];
  const startDate = new Date().toISOString().split('T')[0];
  const endDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const newBatch: Batch = {
    id: tpl?.id && !batches.some((b) => b.id === tpl.id) ? tpl.id : `bat_${resolvedCourseId}_${Date.now().toString(36)}`,
    name: tpl?.name || `${targetCourse?.title || 'Study Plan'} Cohort`,
    code: tpl?.code || `DLX-${resolvedCourseId.toUpperCase()}-2026`,
    course_id: resolvedCourseId,
    course_title: targetCourse?.title || tpl?.name || 'DeploriX Program',
    mentor_id: resolvedMentor?.user_id || 'usr_mnt_01',
    mentor_name: resolvedMentor?.name || 'Assigned Faculty Mentor',
    start_date: startDate,
    end_date: endDate,
    schedule_timing: tpl?.timing || 'Mon, Wed, Fri · 07:00 PM IST',
    status: 'ACTIVE',
    student_ids: [],
  };
  batches.push(newBatch);

  if (resolvedMentor) {
    resolvedMentor.assigned_batch_ids = resolvedMentor.assigned_batch_ids || [];
    if (!resolvedMentor.assigned_batch_ids.includes(newBatch.id)) {
      resolvedMentor.assigned_batch_ids.push(newBatch.id);
    }
  }

  return newBatch;
}

export function bindStudentToStudyPlanAndBatch(
  student: StudentProfile,
  options?: {
    course_id?: string;
    batch_id?: string;
    mentor_id?: string;
    preserveExplicitMentor?: boolean;
  }
): { batch: Batch | null; mentor: MentorProfile | null; course_id: string } {
  const batches = db.get('batches') || [];
  const mentors = db.get('mentors') || [];
  const courses = db.get('courses') || [];

  const requestedBatchId = options?.batch_id !== undefined ? String(options.batch_id || '').trim() : undefined;
  const explicitBatch = requestedBatchId
    ? batches.find((b) => b.id === requestedBatchId || b.code === requestedBatchId)
    : undefined;

  let targetCourseId =
    options?.course_id ||
    (explicitBatch && !options?.course_id ? explicitBatch.course_id : undefined) ||
    student.course_id ||
    courses[0]?.id ||
    'crs_02';

  if (explicitBatch && !options?.course_id && explicitBatch.course_id) {
    targetCourseId = explicitBatch.course_id;
  }

  const targetCourse = courses.find((c) => c.id === targetCourseId) || courses[0];
  if (targetCourse) {
    targetCourseId = targetCourse.id;
    student.course_id = targetCourseId;
    student.course_title = targetCourse.title;
    const setIds = new Set(Array.isArray(student.enrolled_course_ids) ? student.enrolled_course_ids : []);
    setIds.add(targetCourseId);
    student.enrolled_course_ids = Array.from(setIds);
  }

  // Remove student from any non-target batch memberships first
  const stuIdentities = new Set([student.user_id, student.id].filter(Boolean));
  const targetBatch = findOrCreateBatchForStudyPlan(
    targetCourseId,
    options?.mentor_id,
    explicitBatch ? explicitBatch.id : options?.batch_id ? undefined : undefined
  );

  for (const b of batches) {
    if (!b || !Array.isArray(b.student_ids)) continue;
    if (!targetBatch || b.id !== targetBatch.id) {
      b.student_ids = b.student_ids.filter((id) => !stuIdentities.has(id));
    }
  }

  let resolvedMentor: MentorProfile | null = null;
  if (targetBatch) {
    targetBatch.student_ids = Array.isArray(targetBatch.student_ids) ? targetBatch.student_ids : [];
    if (!targetBatch.student_ids.includes(student.user_id)) {
      targetBatch.student_ids.push(student.user_id);
    }
    student.batch_id = targetBatch.id;

    // Bind student mentor strictly to batch mentor unless explicit mentor override was requested
    if (options?.preserveExplicitMentor && options?.mentor_id) {
      resolvedMentor = resolveMentorForCourse(targetCourseId, mentors, options.mentor_id);
      if (resolvedMentor) {
        targetBatch.mentor_id = resolvedMentor.user_id;
        targetBatch.mentor_name = resolvedMentor.name;
      }
    } else {
      resolvedMentor =
        mentors.find((m) => m.user_id === targetBatch.mentor_id || m.id === targetBatch.mentor_id) ||
        resolveMentorForCourse(targetCourseId, mentors, options?.mentor_id);
    }
  } else {
    resolvedMentor = resolveMentorForCourse(targetCourseId, mentors, options?.mentor_id || student.mentor_id);
  }

  if (resolvedMentor) {
    student.mentor_id = resolvedMentor.user_id;
    resolvedMentor.assigned_batch_ids = resolvedMentor.assigned_batch_ids || [];
    if (targetBatch && !resolvedMentor.assigned_batch_ids.includes(targetBatch.id)) {
      resolvedMentor.assigned_batch_ids.push(targetBatch.id);
    }
  }

  return { batch: targetBatch, mentor: resolvedMentor, course_id: targetCourseId };
}

export function syncBatchMentorToStudents(
  batchId: string,
  newMentorId: string
): { batch: Batch | null; mentor: MentorProfile | null; updatedStudentsCount: number } {
  const batches = db.get('batches') || [];
  const mentors = db.get('mentors') || [];
  const students = db.get('students') || [];

  const batch = batches.find((b) => b.id === batchId || b.code === batchId) || null;
  const mentor = mentors.find((m) => m.user_id === newMentorId || m.id === newMentorId || m.deplorix_id === newMentorId) || null;
  if (!batch || !mentor) {
    return { batch, mentor, updatedStudentsCount: 0 };
  }

  // Remove batch from any previous mentor's assigned_batch_ids
  for (const m of mentors) {
    if (!m || !Array.isArray(m.assigned_batch_ids)) continue;
    if (m.user_id !== mentor.user_id) {
      m.assigned_batch_ids = m.assigned_batch_ids.filter((id) => id !== batch.id);
    }
  }

  batch.mentor_id = mentor.user_id;
  batch.mentor_name = mentor.name;
  batch.student_ids = Array.isArray(batch.student_ids) ? batch.student_ids : [];
  mentor.assigned_batch_ids = Array.isArray(mentor.assigned_batch_ids) ? mentor.assigned_batch_ids : [];
  if (!mentor.assigned_batch_ids.includes(batch.id)) {
    mentor.assigned_batch_ids.push(batch.id);
  }

  let updatedStudentsCount = 0;
  for (const s of students) {
    if (!s) continue;
    const inBatch =
      s.batch_id === batch.id ||
      batch.student_ids.includes(s.user_id) ||
      batch.student_ids.includes(s.id);
    if (inBatch) {
      s.batch_id = batch.id;
      if (!batch.student_ids.includes(s.user_id)) {
        batch.student_ids.push(s.user_id);
      }
      if (s.mentor_id !== mentor.user_id) {
        s.mentor_id = mentor.user_id;
        updatedStudentsCount++;
      }
    }
  }

  return { batch, mentor, updatedStudentsCount };
}

export function getBatchesForMentor(mentorRef?: string | MentorProfile | null): Batch[] {
  const batches = db.get('batches') || [];
  if (!mentorRef) return [];

  const mentors = db.get('mentors') || [];
  const mentorObj =
    typeof mentorRef === 'string'
      ? mentors.find((m) => m.user_id === mentorRef || m.id === mentorRef || m.deplorix_id === mentorRef)
      : mentorRef;

  const refIds = new Set(
    [
      typeof mentorRef === 'string' ? mentorRef : '',
      mentorObj?.user_id || '',
      mentorObj?.id || '',
    ].filter(Boolean)
  );
  const assignedBatchIds = new Set(mentorObj?.assigned_batch_ids || []);

  return batches.filter(
    (b) => b && (refIds.has(b.mentor_id) || assignedBatchIds.has(b.id))
  );
}

export function getStudentsForMentor(mentorRef?: string | MentorProfile | null): StudentProfile[] {
  const students = db.get('students') || [];
  if (!mentorRef) return [];

  const mentors = db.get('mentors') || [];
  const mentorObj =
    typeof mentorRef === 'string'
      ? mentors.find((m) => m.user_id === mentorRef || m.id === mentorRef || m.deplorix_id === mentorRef)
      : mentorRef;

  const refIds = new Set(
    [
      typeof mentorRef === 'string' ? mentorRef : '',
      mentorObj?.user_id || '',
      mentorObj?.id || '',
    ].filter(Boolean)
  );
  const mentorBatches = getBatchesForMentor(mentorObj || mentorRef);
  const mentorBatchIds = new Set(mentorBatches.map((b) => b.id));
  const batchStudentIds = new Set(mentorBatches.flatMap((b) => b.student_ids || []));

  return students.filter(
    (s) =>
      s &&
      (refIds.has(s.mentor_id) ||
        (s.batch_id && mentorBatchIds.has(s.batch_id)) ||
        batchStudentIds.has(s.user_id) ||
        batchStudentIds.has(s.id))
  );
}
