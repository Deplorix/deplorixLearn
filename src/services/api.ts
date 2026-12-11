import {
  setCachedApiResponse,
  getCachedApiResponse,
  isQueueableOfflineEndpoint,
  queueOfflineMutation,
  getOfflineOutbox,
  removeOfflineMutation,
} from './offlineStore.ts';

const API_BASE = (
  (typeof import.meta !== 'undefined' && (import.meta as any)?.env?.VITE_API_BASE_URL) ||
  (typeof process !== 'undefined' && process?.env?.VITE_API_BASE_URL) ||
  '/api'
).replace(/\/$/, '');

export function getAuthToken(): string | null {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem('dlx_token') || localStorage.getItem('deplorix_token');
}

export function setAuthToken(token: string) {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem('dlx_token', token);
  localStorage.setItem('deplorix_token', token);
}

export function removeAuthToken() {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem('dlx_token');
  localStorage.removeItem('deplorix_token');
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const executeFetch = () =>
    fetch(`${API_BASE}${endpoint}`, {
      ...options,
      credentials: 'include', // Send session cookies seamlessly across Vercel & local origins
      headers,
    });

  const handleOfflineFallback = (networkErr?: any): T => {
    if (method === 'GET') {
      const cached = getCachedApiResponse<T>(endpoint);
      if (cached) {
        return cached.data;
      }
    } else if (isQueueableOfflineEndpoint(endpoint, method)) {
      queueOfflineMutation({
        endpoint,
        method,
        body: typeof options.body === 'string' ? options.body : undefined,
      });
      return {
        offline_queued: true,
        message: 'Saved offline — changes will auto-sync once you are back online.',
      } as unknown as T;
    }
    const err = new Error(
      networkErr?.message || 'Unable to connect to the server. You are currently offline.'
    );
    (err as any).status = 0;
    (err as any).isOffline = true;
    throw err;
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine && endpoint !== '/auth/logout') {
    return handleOfflineFallback();
  }

  let response: Response;
  try {
    response = await executeFetch();
    // Smooth recovery from transient Vercel serverless cold-start 502/503/504 responses
    if (response.status === 502 || response.status === 503 || response.status === 504) {
      await new Promise((r) => setTimeout(r, 450));
      response = await executeFetch();
    }
  } catch (networkErr: any) {
    // One transient retry for intermittent cold-start / mobile network glitches
    try {
      await new Promise((r) => setTimeout(r, 400));
      response = await executeFetch();
    } catch {
      return handleOfflineFallback(networkErr);
    }
  }

  const rawText = await response.text().catch(() => '');
  let data: any = {};
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = rawText;
    }
  }

  if (!response.ok) {
    const fallbackStatusMsg =
      response.status === 401
        ? 'Your session has expired. Please sign in again.'
        : response.status >= 500
        ? 'Server is temporarily unavailable. Please try again in a moment.'
        : `Request failed with status ${response.status}`;

    const errorMsg =
      (typeof data?.error === 'string' && data.error) ||
      (typeof data?.message === 'string' && data.message) ||
      (typeof data?.details === 'string' && data.details) ||
      (typeof data === 'string' && !data.trim().startsWith('<') ? data.slice(0, 180) : '') ||
      fallbackStatusMsg;

    const err = new Error(errorMsg);
    (err as any).status = response.status;
    (err as any).code = data?.code;
    throw err;
  }

  if (method === 'GET' && data !== undefined) {
    setCachedApiResponse(endpoint, data);
  }

  return data as T;
}

export const api = {
  flushOfflineOutbox: async (): Promise<{ synced: number; remaining: number }> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { synced: 0, remaining: getOfflineOutbox().length };
    }
    const queue = getOfflineOutbox();
    let synced = 0;
    for (const item of queue) {
      try {
        await request(item.endpoint, {
          method: item.method,
          body: item.body,
        });
        removeOfflineMutation(item.id);
        synced += 1;
      } catch (err: any) {
        if (err?.status === 0 || err?.isOffline) break;
        // Drop invalid 4xx item so queue never blocks indefinitely
        if (err?.status >= 400 && err?.status < 500) {
          removeOfflineMutation(item.id);
        }
      }
    }
    return { synced, remaining: getOfflineOutbox().length };
  },

  // Auth
  login: (deplorix_id: string, password: string, course_id?: string) =>
    request<{
      token: string;
      expires_at?: number;
      supabase_session?: { access_token: string; refresh_token: string; expires_at?: number } | null;
      user: any;
      roleData?: any;
      permissions?: string[];
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ deplorix_id, password, course_id }),
    }),

  refreshSession: (payload?: { supabase_access_token?: string; supabase_refresh_token?: string }) =>
    request<{
      token: string;
      expires_at?: number;
      supabase_session?: { access_token: string; refresh_token: string; expires_at?: number } | null;
      user: any;
      roleData: any;
      permissions: string[];
    }>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),

  getCurrentUser: () => request<{ user: any; roleData: any; permissions: string[] }>('/auth/me'),

  changePassword: async (data: { currentPassword?: string; newPassword: string; confirmPassword: string }) => {
    const res = await request<{ message: string; token?: string; user?: any }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res?.token) setAuthToken(res.token);
    return res;
  },

  logout: async () => {
    try {
      return await request<{ message: string }>('/auth/logout', {
        method: 'POST',
      });
    } finally {
      removeAuthToken();
      try {
        localStorage.removeItem('dlx_cached_session');
      } catch {}
    }
  },

  // Profile
  getProfile: () => request<{ user: any; roleDetails: any; recentLogs: any[] }>('/profile'),

  updateProfile: async (data: any) => {
    const res = await request<{ message: string; user: any; token?: string }>('/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (res?.token) setAuthToken(res.token);
    return res;
  },

  // Dashboard
  getDashboard: (role: string) => request<any>(`/dashboard/${role}`),

  // Students
  getStudents: (params: { search?: string; course?: string; batch?: string; status?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.search) q.set('search', params.search);
    if (params.course) q.set('course', params.course);
    if (params.batch) q.set('batch', params.batch);
    if (params.status) q.set('status', params.status);
    return request<any[]>(`/students?${q.toString()}`);
  },

  getStudentById: (id: string) => request<any>(`/students/${id}`),

  createStudent: (data: any) =>
    request<any>('/students', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateStudent: (id: string, data: any) =>
    request<any>(`/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  resetStudentPassword: (id: string) =>
    request<any>(`/students/${id}/reset-password`, {
      method: 'POST',
    }),
  deleteStudent: (id: string) =>
    request<any>(`/students/${id}`, {
      method: 'DELETE',
    }),

  // Mentors
  getMentors: () => request<any[]>('/mentors'),
  getMentorProfile: (id: string) => request<any>(`/mentors/${id}/profile`),
  getStudentLifecycle: (studentId: string) => request<any>(`/mentors/students/${studentId}/lifecycle`),

  createMentor: (data: any) =>
    request<any>('/mentors', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateMentor: (id: string, data: any) =>
    request<any>(`/mentors/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  assignMentorBatch: (id: string, batchId: string, action = 'assign') =>
    request<any>(`/mentors/${id}/assign-batch`, {
      method: 'POST',
      body: JSON.stringify({ batch_id: batchId, action }),
    }),

  // Master Users & Directory
  getUsers: () => request<any[]>('/admin/users'),
  createUser: (data: any) =>
    request<any>('/admin/users', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateUser: (id: string, data: any) =>
    request<any>(`/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteUser: (id: string) =>
    request<any>(`/admin/users/${id}`, {
      method: 'DELETE',
    }),

  // Courses & Modules & Lessons
  getCourses: () => request<any[]>('/courses'),
  getCourseById: (id: string) => request<any>(`/courses/${id}`),
  createCourse: (data: any) =>
    request<any>('/courses', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateCourse: (id: string, data: any) =>
    request<any>(`/courses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteCourse: (id: string) =>
    request<any>(`/courses/${id}`, {
      method: 'DELETE',
    }),
  addCourseModule: (courseId: string, data: any) =>
    request<any>(`/courses/${courseId}/modules`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateModule: (id: string, data: any) =>
    request<any>(`/modules/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteModule: (id: string) =>
    request<any>(`/modules/${id}`, {
      method: 'DELETE',
    }),
  addModuleLesson: (moduleId: string, data: any) =>
    request<any>(`/modules/${moduleId}/lessons`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateLesson: (id: string, data: any) =>
    request<any>(`/lessons/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteLesson: (id: string) =>
    request<any>(`/lessons/${id}`, {
      method: 'DELETE',
    }),
  updateModuleQuiz: (moduleId: string, data: any) =>
    request<any>(`/modules/${moduleId}/quizzes`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  markLessonViewed: (lessonId: string) =>
    request<any>(`/lessons/${lessonId}/view`, {
      method: 'POST',
    }),

  markLessonComplete: (lessonId: string) =>
    request<any>(`/lessons/${lessonId}/complete`, {
      method: 'POST',
    }),

  // Quizzes & Checklist
  getQuiz: (id: string) => request<any>(`/quizzes/${id}`),

  submitQuiz: (id: string, answers: Record<string, number[]>) =>
    request<any>(`/quizzes/${id}/attempt`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  submitCareerChecklist: (data: any) =>
    request<any>('/career-checklist/submit', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Assignments & Projects
  getAssignments: () => request<any[]>('/assignments'),
  submitAssignment: (data: any) =>
    request<any>('/assignments/submit', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  reviewAssignment: (id: string, data: any) =>
    request<any>(`/assignments/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getProjects: () => request<any>('/projects'),
  submitProject: (data: any) =>
    request<any>('/projects/submit', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  reviewProject: (id: string, data: any) =>
    request<any>(`/projects/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getAssessments: () => request<any[]>('/assessments'),
  submitAssessment: (id: string, answers: Record<string, string>) =>
    request<any>(`/assessments/${id}/attempt`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  getBatches: () => request<any[]>('/batches'),
  createBatch: (data: any) =>
    request<any>('/batches', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateBatch: (id: string, data: any) =>
    request<any>(`/batches/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteBatch: (id: string) =>
    request<any>(`/batches/${id}`, {
      method: 'DELETE',
    }),
  assignBatchMentor: (batchId: string, mentorId: string) =>
    request<any>(`/batches/${batchId}/assign-mentor`, {
      method: 'POST',
      body: JSON.stringify({ mentor_id: mentorId }),
    }),
  getBatchReport: (batchId: string) => request<any>(`/batches/${batchId}/report`),
  getBatchPerformanceOverview: () => request<any[]>('/batches/performance-overview'),

  // Course Materials & Batch File Repository
  getMaterials: (params?: { batch_id?: string; course_id?: string; file_type?: string }) => {
    const query = new URLSearchParams();
    if (params?.batch_id) query.append('batch_id', params.batch_id);
    if (params?.course_id) query.append('course_id', params.course_id);
    if (params?.file_type) query.append('file_type', params.file_type);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return request<any[]>(`/materials${qs}`);
  },
  createMaterial: (data: any) =>
    request<any>('/materials', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateMaterial: (id: string, data: any) =>
    request<any>(`/materials/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteMaterial: (id: string) =>
    request<any>(`/materials/${id}`, {
      method: 'DELETE',
    }),
  downloadMaterial: (id: string) =>
    request<any>(`/materials/${id}/download`, {
      method: 'POST',
    }),

  getClasses: () => request<any[]>('/classes'),
  scheduleClass: (data: any) =>
    request<any>('/classes', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateClass: (id: string, data: any) =>
    request<any>(`/classes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteClass: (id: string) =>
    request<any>(`/classes/${id}`, {
      method: 'DELETE',
    }),

  markAttendance: (classId: string, data: any) =>
    request<any>(`/classes/${classId}/attendance`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getAttendance: () => request<any[]>('/attendance'),

  // Attendance Live Sessions & Regularization
  startAttendanceSession: () =>
    request<any>('/attendance/session/start', { method: 'POST' }),
  heartbeatAttendanceSession: (elapsed_seconds?: number) =>
    request<any>('/attendance/session/heartbeat', {
      method: 'POST',
      body: JSON.stringify({ elapsed_seconds }),
    }),
  stopAttendanceSession: () =>
    request<any>('/attendance/session/stop', { method: 'POST' }),
  getActiveAttendanceSession: () =>
    request<any>('/attendance/session/active'),
  getAttendanceRequests: () =>
    request<any[]>('/attendance/regularization'),
  submitAttendanceRequest: (data: any) =>
    request<any>('/attendance/regularization', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  reviewAttendanceRequest: (id: string, data: any) =>
    request<any>(`/attendance/regularization/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Student Daily Goals
  getDailyGoal: () => request<any>('/student/daily-goal'),
  updateDailyGoal: (data: any) =>
    request<any>('/student/daily-goal', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  toggleDailyGoalMilestone: (data: { milestone_id: string; completed?: boolean }) =>
    request<any>('/student/daily-goal/milestones/toggle', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  addCustomDailyGoalMilestone: (data: { title: string; estimated_minutes?: number }) =>
    request<any>('/student/daily-goal/milestones', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  deleteCustomDailyGoalMilestone: (milestoneId: string) =>
    request<any>(`/student/daily-goal/milestones/${encodeURIComponent(milestoneId)}`, {
      method: 'DELETE',
    }),
  getCurriculumProgress: () => request<any>('/student/curriculum-progress'),

  // Social Monitor (GitHub & LinkedIn)
  getSocialMonitor: () => request<any>('/career/social-monitor'),
  refreshSocialMonitor: () =>
    request<any>('/career/social-monitor/refresh', { method: 'POST' }),

  // CRM & Leads
  getLeads: (pool?: string) => request<any[]>(`/crm/leads${pool ? `?pool=${pool}` : ''}`),
  createLead: (data: any) =>
    request<any>('/crm/leads', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  claimLead: (id: string) =>
    request<any>(`/crm/leads/${id}/claim`, {
      method: 'POST',
    }),
  updateLead: (id: string, data: any) =>
    request<any>(`/crm/leads/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteLead: (id: string) =>
    request<any>(`/crm/leads/${id}`, {
      method: 'DELETE',
    }),
  getBdeLeaderboard: () =>
    request<any>('/crm/bde/conversions-leaderboard'),
  submitLeadBooking: (id: string, data: any) =>
    request<any>(`/crm/leads/${id}/booking`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  disposeLead: (id: string, data: any) =>
    request<any>(`/crm/leads/${id}/dispose`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getLeadDispositionSummary: () =>
    request<any>('/crm/leads/disposition-summary'),

  // BDE WhatsApp CRM Chat Desk
  getBdeWhatsAppChats: () => request<any[]>('/crm/whatsapp/chats'),
  getBdeWhatsAppMessages: (leadId: string) => request<{ lead: any; messages: any[] }>(`/crm/whatsapp/chats/${leadId}`),
  sendBdeWhatsAppMessage: (leadId: string, content: string, quickAction?: string) =>
    request<any>(`/crm/whatsapp/chats/${leadId}/send`, {
      method: 'POST',
      body: JSON.stringify({ content, quick_action: quickAction }),
    }),
  simulateIncomingWhatsAppMessage: (leadId: string, content: string) =>
    request<any>(`/crm/whatsapp/chats/${leadId}/incoming-simulate`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  assignBdeChatLead: (leadId: string) =>
    request<any>(`/crm/whatsapp/chats/${leadId}/assign`, {
      method: 'POST',
    }),

  // Super Admin Booking Approvals & Onboarding
  getPendingBookings: () => request<any[]>('/crm/bookings/pending'),
  approveBooking: (id: string) =>
    request<any>(`/crm/bookings/${id}/approve`, { method: 'POST' }),
  rejectBooking: (id: string, reason?: string) =>
    request<any>(`/crm/bookings/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  getPendingOnboardingAdmissions: () =>
    request<any[]>('/crm/admissions/pending-onboarding'),
  issueStudentCredentials: (id: string, data: any) =>
    request<any>(`/crm/admissions/${id}/issue-credentials`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  createPaymentLink: (data: any) =>
    request<any>('/crm/payments/create-link', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Payment Webhook & Automation
  verifyPaymentWebhook: (data: { payment_id: string; transaction_id?: string; provider?: string }) =>
    request<any>('/payments/verify-webhook', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getPayments: () => request<any[]>('/finance/payments'),
  deletePayment: (id: string) =>
    request<any>(`/finance/payments/${id}`, {
      method: 'DELETE',
    }),
  getInvoices: () => request<any[]>('/finance/invoices'),
  createInvoice: (data: any) =>
    request<any>('/finance/invoices', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  sendInvoiceEmail: (id: string, data?: { email?: string; subject?: string }) =>
    request<any>(`/finance/invoices/${id}/send-email`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    }),
  sendInvoiceWhatsApp: (id: string, data?: { phone?: string }) =>
    request<any>(`/finance/invoices/${id}/send-whatsapp`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    }),
  voidInvoice: (id: string) =>
    request<any>(`/finance/invoices/${id}`, {
      method: 'DELETE',
    }),
  getFinanceOverview: () => request<any>('/finance/overview'),
  updateCommissionSettings: (data: any) =>
    request<any>('/finance/commission-settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  settleCommissionPayout: (id: string) =>
    request<any>(`/finance/settle-commission/${id}`, { method: 'POST' }),

  // BD Management
  getBdeManagementList: () => request<any[]>('/crm/bdes'),
  updateBdeDetails: (id: string, data: any) =>
    request<any>(`/crm/bdes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Student Career Role Pathway & Guidance
  getStudentCareerPath: () => request<any>('/student/career-path'),
  selectStudentCareerPath: (role_id: string) =>
    request<any>('/student/career-path/select', {
      method: 'POST',
      body: JSON.stringify({ role_id }),
    }),
  togglePathwayMilestone: (milestone_id: string) =>
    request<any>('/student/career-path/milestone/toggle', {
      method: 'POST',
      body: JSON.stringify({ milestone_id }),
    }),
  getAllStudentCareerPaths: () => request<any[]>('/admin/student-career-paths'),

  // WhatsApp Business Cloud API & Template Engine
  getWhatsAppStatus: () => request<any>('/notifications/whatsapp/status'),
  getWhatsAppTemplates: () => request<any[]>('/notifications/whatsapp/templates'),
  previewWhatsAppTemplate: (data: {
    template_type: string;
    student_id?: string;
    to_name?: string;
    variables?: Record<string, any>;
  }) =>
    request<any>('/notifications/whatsapp/preview', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  dispatchWhatsAppMessage: (data: {
    to_phone?: string;
    to_name?: string;
    template_type: string;
    message?: string;
    recipient_role?: string;
    student_id?: string;
    lead_id?: string;
    variables?: Record<string, any>;
    use_meta_template?: boolean;
  }) =>
    request<any>('/notifications/whatsapp/dispatch', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getWhatsAppLogs: () => request<any[]>('/notifications/whatsapp/logs'),

  // Chat & Meetings
  getMessages: () => request<any[]>('/messages'),
  sendMessage: (data: any) =>
    request<any>('/messages', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getMeetings: () => request<any[]>('/meetings'),
  scheduleMeeting: (data: any) =>
    request<any>('/meetings', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateMeeting: (id: string, data: any) =>
    request<any>(`/meetings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Real Activity Stream
  getActivities: (type?: string, limit?: number) => {
    const q = new URLSearchParams();
    if (type) q.set('type', type);
    if (limit) q.set('limit', String(limit));
    const qs = q.toString();
    return request<any[]>(`/activities${qs ? `?${qs}` : ''}`);
  },

  // Career
  getResume: () => request<any>('/career/resume'),
  updateResume: (data: any) =>
    request<any>('/career/resume', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  aiTailorResume: (data: {
    target_role?: string;
    target_company?: string;
    job_description: string;
    resume?: any;
  }) =>
    request<any>('/career/resume/ai-tailor', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getPortfolio: () => request<any>('/career/portfolio'),
  updatePortfolio: (data: any) =>
    request<any>('/career/portfolio', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  getPublicPortfolio: (slug: string) => request<any>(`/public/portfolio/${slug}`),
  verifyStudentCredential: (id: string) => request<any>(`/public/verify/student/${encodeURIComponent(id)}`),

  getCertificates: () => request<any[]>('/certificates'),
  issueCertificate: (data: any) =>
    request<any>('/certificates/issue', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Notifications
  getNotifications: () => request<any[]>('/notifications'),
  markNotificationRead: (id: string) =>
    request<any>(`/notifications/${id}/read`, {
      method: 'POST',
    }),
  markAllNotificationsRead: () =>
    request<any>('/notifications/read-all', {
      method: 'POST',
    }),
  createNotification: (data: {
    title: string;
    message: string;
    type?: string;
    link?: string;
    priority?: string;
    recipient_id?: string;
    recipient_role?: string;
    target_role?: string;
  }) =>
    request<any>('/notifications/dispatch-alert', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Search
  searchGlobal: (query: string) => request<{ results: any[] }>(`/search?q=${encodeURIComponent(query)}`),

  // Audit Logs & Settings
  getAuditLogs: () => request<any[]>('/audit-logs'),
  getSettings: () => request<any>('/settings'),
  updateSettings: (data: any) =>
    request<any>('/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  testIntegration: (provider: string) =>
    request<any>('/settings/test-integration', {
      method: 'POST',
      body: JSON.stringify({ provider }),
    }),

  // AI Assistant
  askAI: (data: {
    message: string;
    topic?: string;
    code?: string;
    history?: Array<{ role: 'user' | 'model'; text: string }>;
  }) =>
    request<{ reply: string; model?: string; course_title?: string }>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // BDE Commission Calculation Dashboard
  getBdeCommissions: (bdeId?: string) =>
    request<any>(`/crm/bde/commissions${bdeId ? `?bde_id=${bdeId}` : ''}`),

  // Student LinkedIn & Twitter(X) Post Generator & Simulator
  getStudentLinkedInSnapshot: () =>
    request<any>('/student/linkedin/performance-snapshot'),
  publishStudentLinkedInPost: (data: {
    post_text: string;
    template_type?: string;
    hashtags?: string[];
    target_audience?: string;
  }) =>
    request<any>('/student/linkedin/publish', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getStudentLinkedInHistory: () =>
    request<any[]>('/student/linkedin/published-history'),
  generateCustomLinkedInPost: (data: {
    prompt?: string;
    career_topic?: string;
    tone?: string;
    certificate_name?: string;
    has_attachment?: boolean;
    platform?: 'LINKEDIN' | 'TWITTER';
  }) =>
    request<{
      title: string;
      content: string;
      hashtags: string[];
      topic: string;
      tone: string;
      platform?: 'LINKEDIN' | 'TWITTER';
      character_count?: number;
      live_bio_url?: string;
    }>('/student/linkedin/generate-custom', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  generateLinkedInAIImage: (data: {
    prompt: string;
    style?: string;
    badge_text?: string;
  }) =>
    request<{
      message: string;
      image_url: string;
      banner_title: string;
      style: string;
      prompt: string;
      aspect_ratio: string;
    }>('/student/linkedin/generate-image', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Simulated WhatsApp Alerts
  pollWhatsAppAlerts: (since?: string, role?: string) =>
    request<any[]>(`/notifications/whatsapp/poll?${since ? `since=${encodeURIComponent(since)}&` : ''}${role ? `role=${role}` : ''}`),
  simulateTestWhatsAppAlert: (data: {
    to_phone?: string;
    to_name?: string;
    message?: string;
    template_type?: string;
    recipient_role?: string;
  }) =>
    request<any>('/notifications/whatsapp/simulate-test', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // 72-Hour Dead Leads Deletion Queue
  getDeadLeadsDeletionQueue: () =>
    request<any>('/crm/leads/deletion-queue'),
  purgeDeadLeads: (leadId?: string) =>
    request<any>('/crm/leads/deletion-queue/purge', {
      method: 'POST',
      body: JSON.stringify({ lead_id: leadId }),
    }),
  reviveDeadLead: (leadId: string) =>
    request<any>(`/crm/leads/${leadId}/revive`, {
      method: 'POST',
    }),
  run72hDeadLeadsScan: () =>
    request<any>('/crm/leads/run-72h-scan', {
      method: 'POST',
    }),

  // LinkedIn & GitHub 90-Day Social Optimizer
  getSocialOptimizerProfile: () =>
    request<any>('/student/social-optimizer/profile'),
  connectSocialProfiles: (data: { github_handle?: string; linkedin_vanity?: string }) =>
    request<any>('/student/social-optimizer/connect', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  generateOptimizedSocialProfile: () =>
    request<any>('/student/social-optimizer/generate-optimized', {
      method: 'POST',
    }),
  get90DayRoadmap: () =>
    request<any>('/student/social-optimizer/90-day-roadmap'),
  toggleRoadmapDay: (day: number) =>
    request<any>(`/student/social-optimizer/roadmap/${day}/toggle`, {
      method: 'POST',
    }),

  // Reset Dev Seed
  resetSeed: () => request<any>('/dev/reset-seed', { method: 'POST' }),

  // In-Class Code Notepad & GitHub Push
  pushCodeToGitHub: (data: {
    lesson_id?: string;
    file_name: string;
    code: string;
    commit_message: string;
    repo_name?: string;
    branch?: string;
  }) =>
    request<any>('/student/push-code', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // LeetCode Arena & DSA Sessions
  getLeetCodeProblems: () => request<any>('/leetcode/problems'),
  runLeetCodeCode: (data: {
    problem_id: string;
    code: string;
    language: string;
    custom_input?: string;
  }) =>
    request<any>('/leetcode/run', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  submitLeetCodeSolution: (data: {
    problem_id: string;
    code: string;
    language: string;
  }) =>
    request<any>('/leetcode/submit', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  pushLeetCodeToGitHub: (data: {
    problem_id: string;
    language: string;
    repo_name?: string;
  }) =>
    request<any>('/leetcode/push-github', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  learnDSAProblem: (day: number) =>
    request<any>('/leetcode/learn-day', {
      method: 'POST',
      body: JSON.stringify({ day }),
    }),
  setActiveDSADay: (day: number) =>
    request<any>('/leetcode/set-active-day', {
      method: 'POST',
      body: JSON.stringify({ day }),
    }),
  requestLeetCodeReview: (data: {
    problem_id: string;
    code: string;
    language: string;
    notes?: string;
  }) =>
    request<any>('/leetcode/request-review', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getLeetCodeReviews: () => request<any[]>('/leetcode/reviews'),
  evaluateLeetCodeReview: (
    id: string,
    data: { score: number; feedback: string; status?: string }
  ) =>
    request<any>(`/leetcode/reviews/${id}/evaluate`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Student Profile & Dossier
  getStudentProfile: () => request<any>('/student/profile'),
  updateStudentProfile: async (data: any) => {
    const res = await request<any>('/student/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (res?.token) setAuthToken(res.token);
    return res;
  },

  // Admin Student Audit & WhatsApp Reports
  getStudentAuditDossier: (studentId: string) =>
    request<any>(`/admin/students/${studentId}/audit-dossier`),
  sendStudentWhatsAppReport: (
    studentId: string,
    data: { report_type: 'WEEKLY' | 'MONTHLY' | '90_DAY'; custom_notes?: string }
  ) =>
    request<any>(`/admin/students/${studentId}/send-whatsapp-report`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Expense Tracking & Financial Outflow
  getExpenses: () => request<any>('/expenses'),
  createExpense: (data: {
    title: string;
    category: string;
    amount: number;
    date?: string;
    vendor: string;
    payment_method?: string;
    receipt_ref?: string;
    notes?: string;
  }) =>
    request<any>('/expenses', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateExpense: (id: string, data: any) =>
    request<any>(`/expenses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteExpense: (id: string) =>
    request<any>(`/expenses/${id}`, {
      method: 'DELETE',
    }),

  // Student Academic Ledger & Attendance Audit
  getStudentAcademicLedger: (studentId: string) =>
    request<any>(`/students/${studentId}/academic-ledger`),
  getStudentAttendanceAudit: (studentId: string) =>
    request<any>(`/students/${studentId}/attendance-audit`),

  // Customized Multi-Filter Downloads
  getCustomExport: (params: {
    school?: string;
    location?: string;
    course_id?: string;
    bde_id?: string;
    format?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.school) qs.append('school', params.school);
    if (params.location) qs.append('location', params.location);
    if (params.course_id) qs.append('course_id', params.course_id);
    if (params.bde_id) qs.append('bde_id', params.bde_id);
    if (params.format) qs.append('format', params.format);
    return request<any>(`/reports/custom-export?${qs.toString()}`);
  },

  // Administrator Data Redundancy & Disaster Recovery Backups
  exportBackup: (type: 'users' | 'courses' | 'all' = 'users', format: 'json' | 'csv' = 'json') =>
    request<any>(`/backup/export?type=${type}&format=${format}`),
  importBackup: (data: { type: 'users' | 'courses'; format: 'json' | 'csv'; mode?: 'merge' | 'replace'; rawData: string }) =>
    request<any>('/backup/import', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getBackupLogs: () => request<any[]>('/backup/logs'),

  // 90-Day Auto-Pilot & Social Acceleration Engine
  getAutoPilotStatus: () => request<any>('/student/social-optimizer/auto-pilot/status'),
  updateAutoPilotSettings: (data: any) =>
    request<any>('/student/social-optimizer/auto-pilot/settings', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  triggerAutoPilotDay: (day?: number) =>
    request<any>('/student/social-optimizer/auto-pilot/trigger', {
      method: 'POST',
      body: JSON.stringify({ day }),
    }),
  sendEmail90DaySummary: (email?: string) =>
    request<any>('/student/email-90day-summary', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  // Supabase Cloud Integration
  getSupabaseStatus: () => request<any>('/integrations/supabase/status'),
  getSupabaseSchema: () => request<{ sql: string }>('/integrations/supabase/schema'),
  syncAllToSupabase: () =>
    request<any>('/integrations/supabase/sync-all', {
      method: 'POST',
    }),

  // Email Notifications Center
  getEmailLogs: () => request<any[]>('/notifications/email/logs'),
  dispatchEmail: (data: {
    to: string;
    recipient_name?: string;
    subject: string;
    template?: string;
    html?: string;
  }) =>
    request<any>('/notifications/email/dispatch', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Admission Offer Letters
  getOfferLetters: (params: { search?: string; course?: string; status?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.search) q.set('search', params.search);
    if (params.course) q.set('course', params.course);
    if (params.status) q.set('status', params.status);
    const qs = q.toString();
    return request<any[]>(`/offer-letters${qs ? `?${qs}` : ''}`);
  },
  getOfferLetterById: (id: string) => request<any>(`/offer-letters/${id}`),
  getOfferCandidates: () => request<any[]>('/offer-letters/candidates'),
  createOfferLetter: (data: any) =>
    request<{ message: string; offer: any }>('/offer-letters', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateOfferLetter: (id: string, data: any) =>
    request<{ message: string; offer: any }>(`/offer-letters/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteOfferLetter: (id: string) =>
    request<{ message: string }>(`/offer-letters/${id}`, {
      method: 'DELETE',
    }),
  sendOfferLetterEmail: (id: string, email?: string) =>
    request<{ message: string; offer: any; sent_to: string; sent_at: string }>(
      `/offer-letters/${id}/send-email`,
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    ),
  sendOfferLetterWhatsApp: (id: string, phone?: string) =>
    request<{
      message: string;
      offer: any;
      whatsapp_url: string;
      whatsapp_text: string;
      sent_to_phone: string;
    }>(`/offer-letters/${id}/send-whatsapp`, {
      method: 'POST',
      body: JSON.stringify({ phone }),
    }),

  // ==========================================
  // MODULE 1: BDE DASHBOARD & MANUAL QUOTATION
  // ==========================================
  getBdeOverviewMetrics: () => request<any>('/bde/overview-metrics'),
  createBdeAdmissionLead: (data: any) =>
    request<{ message: string; lead: any }>('/bde/leads', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  submitBdeAdmissionRequest: (data: {
    lead_id: string;
    course_id: string;
    quoted_amount: number;
    remarks?: string;
  }) =>
    request<{ message: string; admission: any }>('/bde/admission-requests', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getBdePaymentTracking: () => request<any[]>('/bde/payment-tracking'),

  // ==========================================
  // MODULE 2: ADMIN ADMISSION & QUOTATION APPROVAL
  // ==========================================
  getAdminAdmissionsOverview: () => request<any>('/admin/admissions/overview'),
  getAdminAdmissionRequests: () => request<any[]>('/admin/admission-requests'),
  verifyAdminAdmissionRequest: (id: string, type: 'student' | 'course' | 'both') =>
    request<{ message: string; admission: any }>(`/admin/admission-requests/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ type }),
    }),
  approveAdminQuotation: (id: string, data: { approved_amount?: number; admin_remarks?: string }) =>
    request<{ message: string; admission: any }>(`/admin/admission-requests/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  rejectAdminQuotation: (id: string, reason: string) =>
    request<{ message: string; admission: any }>(`/admin/admission-requests/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  requestCorrectionAdminQuotation: (id: string, reason: string) =>
    request<{ message: string; admission: any }>(`/admin/admission-requests/${id}/request-correction`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // ==========================================
  // MODULE 3 & 4: RAZORPAY PAYMENT LINKS & NOTIFICATIONS
  // ==========================================
  generateAdminPaymentLink: (
    admissionId: string,
    options?: {
      regenerate?: boolean;
      payment_method?: 'LINK' | 'QR';
      custom_payment_url?: string;
      qr_code_url?: string;
      upi_id?: string;
    } | boolean
  ) => {
    const body = typeof options === 'boolean' ? { regenerate: options } : (options || {});
    return request<{
      message: string;
      payment_link: any;
      whatsapp_share_url?: string;
      whatsapp_message?: string;
    }>(`/admin/admission-requests/${admissionId}/generate-payment-link`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  getAdminPaymentLinks: () => request<any[]>('/admin/payment-links'),
  resendAdminPaymentLink: (id: string) =>
    request<{ message: string }>(`/admin/payment-links/${id}/resend`, {
      method: 'POST',
    }),
  cancelAdminPaymentLink: (id: string) =>
    request<{ message: string; payment_link: any }>(`/admin/payment-links/${id}/cancel`, {
      method: 'POST',
    }),

  // Super Admin Final Approval & Dual Dispatch (Link / QR)
  superAdminFinalApproveAdmission: (
    id: string,
    data: {
      student_id_custom?: string;
      temp_password?: string;
      mentor_id?: string;
      superadmin_remarks?: string;
    } = {}
  ) =>
    request<{
      message: string;
      admission?: any;
      student_id: string;
      user_id: string;
      invoice_number: string;
      course_title: string;
      temp_password: string;
      valid_until: string;
      validity_days: number;
      invoice: any;
      whatsapp_share_url?: string;
      whatsapp_message?: string;
      email_dispatched_to?: string;
      phone_dispatched_to?: string;
      qr_verify_url?: string;
      qr_code_data?: string;
    }>(`/superadmin/admission-requests/${id}/final-approve`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getPendingSuperAdminAdmissions: () =>
    request<any[]>('/superadmin/admission-requests/pending'),

  // ==========================================
  // MODULE 5: SUPER ADMIN DIRECT CREDENTIAL ISSUANCE
  // ==========================================
  directIssueCredentials: (data: {
    name: string;
    phone: string;
    email?: string;
    college?: string;
    course_id: string;
    price: number;
    mentor_id?: string;
    student_id_custom?: string;
    temp_password?: string;
    payment_mode?: string;
    transaction_id?: string;
  }) =>
    request<{
      message: string;
      student_id: string;
      user_id: string;
      invoice_number: string;
      course_id: string;
      course_title: string;
      temp_password: string;
      valid_until: string;
      validity_days: number;
      invoice: any;
      user: any;
      lead?: any;
      payment?: any;
      whatsapp_share_url?: string;
      whatsapp_message?: string;
      email_dispatched_to?: string;
      phone_dispatched_to?: string;
      qr_verify_url?: string;
      qr_code_data?: string;
    }>('/superadmin/direct-issue-credentials', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // ==========================================
  // MODULE 6: SUPER ADMIN PAYMENT DASHBOARD
  // ==========================================
  getSuperAdminPaymentsOverview: () => request<any>('/superadmin/payments/overview'),
  getSuperAdminPayments: (params: {
    search?: string;
    course_id?: string;
    bde_id?: string;
    status?: string;
    date_from?: string;
    date_to?: string;
  } = {}) => {
    const q = new URLSearchParams();
    if (params.search) q.set('search', params.search);
    if (params.course_id) q.set('course_id', params.course_id);
    if (params.bde_id) q.set('bde_id', params.bde_id);
    if (params.status) q.set('status', params.status);
    if (params.date_from) q.set('date_from', params.date_from);
    if (params.date_to) q.set('date_to', params.date_to);
    const qs = q.toString();
    return request<any[]>(`/superadmin/payments${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminPaymentDetails: (id: string) =>
    request<any>(`/superadmin/payments/${id}/details`),

  // ==========================================
  // MODULE 7: SUPER ADMIN STUDENT ACTIVATION
  // ==========================================
  getPendingStudentActivations: () =>
    request<any[]>('/superadmin/admissions/pending-activation'),
  activateStudentAccount: (paymentId: string, data: { mentor_id?: string; student_id_custom?: string; temp_password?: string } = {}) =>
    request<{
      message: string;
      student_id: string;
      user_id: string;
      invoice_number: string;
      course_title: string;
      temp_password: string;
      valid_until: string;
      validity_days: number;
      activation_status: string;
      whatsapp_share_url?: string;
      whatsapp_message?: string;
      email_dispatched_to?: string;
      phone_dispatched_to?: string;
      qr_verify_url?: string;
    }>(`/superadmin/admissions/${paymentId}/activate-student`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // 5-Step Structured Workflow Methods (Post-payment BDE -> Super Admin)
  bookAdmissionWithPayment: (data: any) =>
    request<{ message: string; lead: any; admission: any; payment: any }>('/bde/admissions/book-with-payment', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  adminVerifyBookingPayment: (id: string, data: { verification_status: string; admin_notes?: string; bank_reference?: string }) =>
    request<{ message: string; lead: any; admission: any }>(`/admin/bookings/${id}/verify-payment`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  superAdminIssueCredentialsAndInvoice: (id: string, data: { student_id_custom?: string; temp_password?: string; mentor_id?: string; course_id?: string; tier?: string } = {}) =>
    request<{
      message: string;
      student_id: string;
      user_id: string;
      invoice_number: string;
      course_title: string;
      temp_password: string;
      valid_until: string;
      validity_days: number;
      invoice: any;
      token?: string;
      user: any;
      qr_code_data: string;
      qr_verify_url?: string;
      whatsapp_share_url?: string;
      whatsapp_message?: string;
      email_dispatched_to?: string;
      phone_dispatched_to?: string;
    }>(`/superadmin/admissions/${id}/issue-credentials-and-invoice`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Daily-Updated Job Portal
  getJobs: (params?: { track?: string }) => {
    const q = new URLSearchParams();
    if (params?.track && params.track !== 'ALL') q.set('track', params.track);
    const qs = q.toString();
    return request<{
      jobs: any[];
      meta: any;
      saved_job_ids: string[];
      applied_job_ids: string[];
    }>(`/jobs${qs ? `?${qs}` : ''}`);
  },
  refreshDailyJobs: () =>
    request<{ jobs: any[]; meta: any; refreshed: boolean }>('/jobs/daily-refresh', {
      method: 'POST',
    }),
  createJob: (data: any) =>
    request<{ message: string; job: any }>('/jobs', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  deleteJob: (id: string) =>
    request<{ message: string; deletedId: string }>(`/jobs/${id}`, {
      method: 'DELETE',
    }),
  toggleJobBookmark: (id: string) =>
    request<{ saved_job_ids: string[]; is_saved: boolean }>(`/jobs/${id}/bookmark`, {
      method: 'POST',
    }),
  markJobApplied: (id: string) =>
    request<{ applied_job_ids: string[]; job: any }>(`/jobs/${id}/apply`, {
      method: 'POST',
    }),

  // Course-Specific Gemini AI Mock Interview
  getMockInterviewContext: () =>
    request<{
      primary_course_id: string;
      enrolled_courses: Array<{ id: string; title: string; category?: string; description?: string }>;
      sessions: any[];
      active_session: any | null;
      ai_configured: boolean;
    }>('/ai/interview/context'),
  startMockInterview: (data: { course_id?: string; difficulty?: 'Starter' | 'Intermediate' | 'Senior' }) =>
    request<{ session: any }>('/ai/interview/start', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  evaluateMockInterviewAnswer: (data: { session_id: string; question_id: number; answer: string }) =>
    request<{ evaluation: any; session: any }>('/ai/interview/evaluate', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  completeMockInterview: (data: { session_id: string }) =>
    request<{
      session: any;
      overall_score: number;
      readiness_label: string;
      xp_awarded: number;
      evaluated_count: number;
      total_questions: number;
    }>('/ai/interview/complete', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Automated Morning Attendance Check-In Cron
  getMorningCheckInStatus: () => request<any>('/attendance/morning-checkin/status'),
  runMorningAttendanceCheckIn: () =>
    request<any>('/attendance/morning-checkin/run', {
      method: 'POST',
    }),

  // Smart 90-Day Scheduler (Mon–Fri Calendar + Makeup Tasks)
  getSmartScheduler: (month?: string) => {
    const qs = month ? `?month=${encodeURIComponent(month)}` : '';
    return request<any>(`/student/smart-scheduler${qs}`);
  },
  completeSmartSchedulerTask: (data: { task_id: string; target_date?: string; month?: string }) =>
    request<{ completed: boolean; newly_completed: boolean; xp: number; message: string; smartScheduler: any }>(
      '/student/smart-scheduler/complete-task',
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    ),
};
