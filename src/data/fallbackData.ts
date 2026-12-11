// Clean zeroed fallback shapes (no server imports, no mock non-zero analytics or mock BD records)

export const fallbackCourseData = {
  course: {
    id: 'crs_02',
    title: 'Java Full-Stack & Spring Microservices Masterclass',
    slug: 'java-full-stack-microservices',
    description: 'Master enterprise-grade backend architecture with Java 21, Spring Boot 3, Spring Data JPA, Microservices, and Docker containerization.',
    duration: '90 Days',
    level: 'Professional',
    status: 'PUBLISHED',
    modules_count: 0,
    lessons_count: 0,
    total_enrolled: 0,
    fee: 45000,
    thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
  },
  modules: [] as any[],
  lessons: [] as any[],
  quizzes: [] as any[],
};

export const fallbackStudentDashboard = {
  student: {
    id: '',
    user_id: '',
    deplorix_id: '',
    name: 'Student',
    course_id: '',
    college: '',
    course_progress: 0,
    attendance_percentage: 0,
    xp: 0,
    streak: 0,
    career_goal: '',
    unlocked_module_ids: [] as string[],
    completed_module_ids: [] as string[],
    completed_lesson_ids: [] as string[],
  },
  course: fallbackCourseData.course,
  mentor: null as any,
  upcomingClass: null as any,
  currentModule: null as any,
  nextMeeting: null as any,
  performance: {
    quizzesTaken: 0,
    avgQuizScore: 0,
    assignmentsSubmitted: 0,
    projectsApproved: 0,
  },
};

export const fallbackMentorDashboard = {
  mentor: {
    id: '',
    name: 'Faculty Mentor',
    deplorix_id: '',
    title: 'Faculty Mentor',
  },
  studentsCount: 0,
  students: [] as any[],
  todayClasses: [] as any[],
  pendingProjectReviews: [] as any[],
  pendingAssignmentReviews: [] as any[],
  atRiskStudents: [] as any[],
  upcomingMeetings: [] as any[],
  unreadMessagesCount: 0,
};

export const fallbackAdminDashboard = {
  metrics: {
    totalStudents: 0,
    activeStudents: 0,
    totalMentors: 0,
    activeBatches: 0,
    totalCourses: 0,
    monthlyRevenue: 0,
    placementRate: 0,
    avgAttendance: 0,
  },
  recentStudents: [] as any[],
};

export const fallbackBDEDashboard = {
  bde: {
    id: '',
    name: 'Admissions BDE',
    deplorix_id: '',
    target: 0,
  },
  metrics: {
    revenue: 0,
    target: 0,
    totalLeads: 0,
    convertedLeads: 0,
    hotLeads: 0,
    conversionRate: 0,
  },
  myLeads: [] as any[],
  unassignedPool: 0,
};

export const fallbackCareerPathway = {
  student: {
    career_goal: '',
    selected_path_id: '',
  },
  availablePaths: [] as any[],
  selectedPath: null as any,
};

export const fallbackProjects: any[] = [];
export const fallbackAssignments: any[] = [];
export const fallbackAssessments: any[] = [];

export const fallbackRoadmapData = {
  total_days: 90,
  current_day: 1,
  completed_count: 0,
  progress_percentage: 0,
  days: Array.from({ length: 90 }, (_, i) => {
    const d = i + 1;
    const phase: 1 | 2 | 3 = d <= 30 ? 1 : d <= 60 ? 2 : 3;
    const phase_name =
      phase === 1
        ? 'Phase 1: Foundations & Daily Habit'
        : phase === 2
        ? 'Phase 2: Deep Architecture & Applied Execution'
        : 'Phase 3: Production Capstone & Recruiter Visibility';
    return {
      day: d,
      phase,
      phase_name,
      title: `Day ${d}: Daily Milestone & Practice`,
      github_task: `Complete Day ${d} practical task and push verified work.`,
      commit_message: `feat(day-${d}): complete daily engineering milestone`,
      linkedin_post: {
        hook: `Day ${d}/90 in my DeploriX Residency!`,
        post_text: `Documenting Day ${d} progress on my curriculum track.`,
        post_type: 'PROGRESS_UPDATE',
        hashtags: ['#DeploriX', '#90DayChallenge'],
      },
      completed: false,
      completed_at: undefined,
    };
  }),
};

export const fallbackSocialProfile = {
  student_id: '',
  github_handle: '',
  linkedin_vanity: '',
  headline: '',
  about: '',
};

export const fallbackAutoPilotData = {
  current_day: 1,
  linkedin_auto_post_enabled: false,
  github_auto_commit_enabled: false,
  email_summary_enabled: false,
  github_repo: 'deplorix-learning-journey',
  last_executed_day: 0,
  last_executed_at: undefined,
};

export const fallbackSuperAdminDashboard = {
  metrics: {
    totalStudents: 0,
    activeStudents: 0,
    totalMentors: 0,
    activeBatches: 0,
    totalCourses: 0,
    monthlyRevenue: 0,
    placementRate: 0,
    avgAttendance: 0,
  },
  recentLogs: [] as any[],
  recentPayments: [] as any[],
};
