export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'MENTOR' | 'BDE' | 'STUDENT';

export type AccountStatus = 'PENDING' | 'APPROVED' | 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';

export interface User {
  id: string;
  deplorix_id: string;
  role: Role;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  status: AccountStatus;
  first_login: boolean;
  avatar: string;
  bio?: string;
  title?: string;
  created_at: string;
  updated_at: string;
  last_login_at?: string;
  last_active_at?: string;
  is_online?: boolean;
  password_changed_at?: string;
  access_expires_at?: string;
  saved_job_ids?: string[];
  applied_job_ids?: string[];
}

export interface StudentProfile {
  id: string;
  user_id: string;
  deplorix_id: string;
  name?: string;
  email?: string;
  phone?: string;
  college: string;
  degree: string;
  year: string;
  career_goal: string;
  course_id: string;
  course_title?: string;
  batch_id: string;
  mentor_id: string;
  enrollment_date: string;
  completion_date?: string;
  valid_until?: string;
  validity_days?: number;
  price_paid?: number;
  enrolled_course_ids?: string[];
  course_progress: number;
  attendance_percentage: number;
  career_readiness_score: number;
  eesp_score?: number;
  status: 'ACTIVE' | 'SUSPENDED' | 'COMPLETED';
  completed_module_ids: string[];
  unlocked_module_ids: string[];
  completed_lesson_ids: string[];
  viewed_lesson_ids?: string[];
  xp: number;
  streak: number;
  longest_streak?: number;
  last_lesson_streak_date?: string;
  badges: string[];
  linkedin_url?: string;
  github_url?: string;
  leetcode_url?: string;
  leetcode_handle?: string;
  portfolio_url?: string;
  resume_url?: string;
  resume_name?: string;
  skills?: string[];
  bio?: string;
  custom_valid_until?: boolean;
  completed_scheduler_tasks?: string[];
}

export interface LeetCodeReviewRequest {
  id: string;
  problem_id: string;
  problem_day: number;
  problem_number: number;
  problem_title: string;
  student_id: string;
  student_name: string;
  student_deplorix_id: string;
  mentor_id: string;
  mentor_name: string;
  language: 'java' | 'python' | 'typescript' | 'cpp' | string;
  code: string;
  student_notes?: string;
  status: 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'FEEDBACK_PROVIDED' | 'CHANGES_REQUESTED';
  score?: number;
  feedback?: string;
  requested_at: string;
  reviewed_at?: string;
}

export interface MentorProfile {
  id: string;
  user_id: string;
  deplorix_id: string;
  name: string;
  email: string;
  phone: string;
  expertise: string[];
  experience: string;
  assigned_batch_ids: string[];
  availability: string;
  rating: number;
  classes_taken: number;
  projects_reviewed: number;
  linkedin_url?: string;
  github_url?: string;
  portfolio_url?: string;
  bio?: string;
  is_online?: boolean;
  last_active_at?: string | null;
}

export interface Expense {
  id: string;
  title: string;
  category: 'CLOUD_INFRASTRUCTURE' | 'FACULTY_HONORARIUM' | 'SOFTWARE_LICENSES' | 'MARKETING_ADS' | 'OFFICE_OPS' | 'LEGAL_COMPLIANCE' | 'OTHER';
  amount: number;
  date: string;
  vendor: string;
  payment_method: 'CREDIT_CARD' | 'NEFT_BANK_TRANSFER' | 'UPI' | 'NET_BANKING';
  receipt_ref: string;
  status: 'APPROVED' | 'PENDING' | 'RECONCILED';
  approved_by: string;
  notes?: string;
  created_at: string;
}

export interface BDEProfile {
  id: string;
  user_id: string;
  deplorix_id: string;
  name: string;
  monthly_target: number;
  current_revenue: number;
  conversions_count: number;
  active_leads_count: number;
  commission_rate?: number;
  active_hours_today?: number;
  last_active_at?: string;
  status?: string;
  target_bookings?: number;
  total_commission_earned?: number;
}

export interface CareerPathwayMilestone {
  id: string;
  phase: number;
  title: string;
  description: string;
  skills: string[];
  deliverable: string;
  completed: boolean;
}

export interface CareerRolePathway {
  role_id: string;
  role_name: string;
  tagline: string;
  badge: string;
  salary_range: string;
  target_companies: string[];
  description: string;
  core_skills: string[];
  readiness_score: number;
  milestones: CareerPathwayMilestone[];
  counselor_advice: string;
}

export interface WhatsAppDispatchRecord {
  id: string;
  to_phone: string;
  sender_phone?: string;
  to_name: string;
  template_type: 'CREDENTIALS_INVOICE' | 'CLASS_REMINDER' | 'PAYMENT_LINK' | 'MILESTONE_POST' | 'ATTENDANCE_ALERT' | 'CUSTOM' | string;
  message: string;
  status: 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';
  dispatched_at: string;
  actor_name: string;
  [key: string]: any;
}

export interface Course {
  id: string;
  title: string;
  slug: string;
  description: string;
  duration: string;
  level: string;
  status: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';
  modules_count: number;
  lessons_count: number;
  total_enrolled: number;
  fee: number;
  thumbnail?: string;
  created_at: string;
}

export interface CourseModule {
  id: string;
  course_id: string;
  order: number;
  title: string;
  description: string;
  objectives: string[];
  quiz_id?: string;
  has_career_checklist: boolean;
  lessons_count: number;
}

export interface Lesson {
  id: string;
  module_id: string;
  course_id: string;
  order: number;
  day_number?: number;
  title: string;
  duration: string;
  type: 'VIDEO' | 'PRACTICAL' | 'ARTICLE' | 'ASSIGNMENT';
  content: string;
  video_url?: string;
  resources?: { title: string; url: string; type: string }[];
  practical_prompt?: string;
  day_schedule?: string;
  code_starter?: string;
  language?: string;
  scheduled_date?: string;
  scheduled_time?: string;
  published_at?: string;
  updated_at?: string;
}

export interface QuizQuestion {
  id: string;
  type: 'MCQ' | 'MULTIPLE' | 'TRUE_FALSE';
  question: string;
  options: string[];
  correctAnswers: number[];
  explanation: string;
}

export interface Quiz {
  id: string;
  module_id: string;
  course_id: string;
  title: string;
  passing_score: number;
  time_limit_minutes: number;
  questions: QuizQuestion[];
}

export interface QuizAttempt {
  id: string;
  student_id: string;
  quiz_id: string;
  module_id: string;
  score: number;
  percentage?: number;
  passed: boolean;
  answers: Record<string, number[]>;
  completed_at: string;
}

export interface CareerChecklist {
  id: string;
  student_id: string;
  module_id: string;
  linkedin_completed: boolean;
  linkedin_url?: string;
  github_completed: boolean;
  github_url?: string;
  portfolio_completed: boolean;
  submitted_at: string;
}

export interface Assignment {
  id: string;
  course_id: string;
  module_id: string;
  title: string;
  description: string;
  introduction?: string;
  tasks?: string[];
  requirements?: string[];
  deliverables?: string[];
  rubric?: { criteria: string; weight: string }[];
  deadline: string;
  max_score: number;
  prerequisite_project_id?: string;
  prerequisite_project_title?: string;
  is_unlocked?: boolean;
  unlock_requirement?: string;
}

export interface AssignmentSubmission {
  id: string;
  assignment_id: string;
  student_id: string;
  student_name: string;
  submission_type: 'GITHUB' | 'FILE' | 'TEXT';
  content: string;
  file_url?: string;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'REVIEWED' | 'RESUBMISSION_REQUIRED';
  score?: number;
  feedback?: string;
  reviewed_by?: string;
  submitted_at: string;
  reviewed_at?: string;
}

export interface Assessment {
  id: string;
  course_id: string;
  title: string;
  description: string;
  introduction?: string;
  included_topics?: string[];
  tasks?: string[];
  format_breakdown?: { section: string; marks: number; details: string }[];
  preparation_checklist?: string[];
  duration_minutes: number;
  total_marks: number;
  passing_marks?: number;
  status: 'UPCOMING' | 'ACTIVE' | 'COMPLETED';
  due_date: string;
  prerequisite_assignment_id?: string;
  prerequisite_assignment_title?: string;
  is_unlocked?: boolean;
  unlock_requirement?: string;
}

export interface AssessmentAttempt {
  id: string;
  assessment_id: string;
  student_id: string;
  score: number;
  percentage?: number;
  status: 'EVALUATED' | 'PENDING';
  feedback?: string;
  submitted_at: string;
}

export interface Project {
  id: string;
  course_id: string;
  title: string;
  description: string;
  introduction?: string;
  objectives: string[];
  requirements: string[];
  tasks?: string[];
  deliverables?: string[];
  rubric?: { criteria: string; weight: string }[];
  technology: string[];
  deadline: string;
  prerequisite_assessment_id?: string;
  prerequisite_assessment_title?: string;
  prerequisite_project_id?: string;
  is_unlocked?: boolean;
  unlock_requirement?: string;
}

export interface ProjectSubmission {
  id: string;
  project_id: string;
  student_id: string;
  student_name: string;
  project_title: string;
  github_url: string;
  live_url: string;
  documentation: string;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED';
  score?: number;
  feedback?: string;
  reviewed_by?: string;
  submitted_at: string;
  reviewed_at?: string;
}

export interface Batch {
  id: string;
  name: string;
  code: string;
  course_id: string;
  course_title: string;
  mentor_id: string;
  mentor_name: string;
  start_date: string;
  end_date: string;
  schedule_timing: string;
  status: 'UPCOMING' | 'ACTIVE' | 'COMPLETED';
  student_ids: string[];
}

export interface ScheduledClass {
  id: string;
  batch_id: string;
  course_id?: string;
  course_title?: string;
  module_id?: string;
  lesson_id?: string;
  topic: string;
  date: string;
  time: string;
  duration: string;
  meeting_link: string;
  youtube_url?: string;
  video_url?: string;
  mentor_id: string;
  mentor_name: string;
  scheduled_at?: string;
  created_at?: string;
  updated_at?: string;
  status: 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED';
}

export interface AttendanceRecord {
  id: string;
  class_id: string;
  batch_id: string;
  date: string;
  records: {
    student_id: string;
    student_name: string;
    deplorix_id: string;
    status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';
    remark?: string;
  }[];
}

export interface AttendanceSession {
  id: string;
  student_id: string;
  session_date: string;
  start_time: string;
  end_time?: string;
  duration_seconds: number;
  is_active: boolean;
  last_heartbeat: string;
}

export interface AttendanceRequest {
  id: string;
  student_id: string;
  student_name: string;
  deplorix_id: string;
  date: string;
  session_type: string;
  requested_status: 'PRESENT' | 'EXCUSED';
  reason: string;
  supporting_doc?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewed_by?: string;
  reviewed_at?: string;
  reviewer_remark?: string;
  created_at: string;
}

export interface DailyGoalMilestone {
  id: string;
  category: 'LESSON' | 'ASSIGNMENT' | 'QUIZ' | 'PRACTICE' | 'CUSTOM';
  title: string;
  subtitle: string;
  estimated_minutes: number;
  xp_reward: number;
  completed: boolean;
  completed_at?: string | null;
  xp_awarded?: boolean;
  lesson_id?: string;
  quiz_id?: string;
  assignment_id?: string;
  route?: string;
  is_custom?: boolean;
}

export interface StudentDailyGoal {
  student_id: string;
  date: string;
  target_hours?: number;
  completed_hours?: number;
  target_minutes: number;
  completed_minutes: number;
  study_minutes?: number;
  target_lessons: number;
  completed_lessons: number;
  target_projects: number;
  completed_projects: number;
  streak_count: number;
  sessions?: {
    id: string;
    title: string;
    duration_minutes: number;
    duration_hours?: number;
    timestamp: string;
  }[];
  milestones?: DailyGoalMilestone[];
  bonus_xp_awarded?: boolean;
  milestone_progress?: {
    completed_count: number;
    total_count: number;
    percentage: number;
  };
  goal_met: boolean;
  last_active_at: string;
}

export interface SocialMonitorProfile {
  student_id: string;
  github: {
    username: string;
    connected: boolean;
    commits_today: number;
    commits_this_week: number;
    total_repos: number;
    streak_days: number;
    last_commit_at: string;
    audit_score: number;
    active_prs: number;
    repo_names: string[];
  };
  linkedin: {
    profile_url: string;
    connected: boolean;
    profile_score: number;
    headline_optimized: boolean;
    connections_count: number;
    weekly_posts_count: number;
    last_post_at: string;
    endorsements_count: number;
    recruiter_reach_index: number;
  };
  daily_consistency: {
    date: string;
    github_commits: number;
    linkedin_active: boolean;
  }[];
  last_synced_at: string;
}

export interface LeadHistoryItem {
  timestamp: string;
  from_status: string;
  to_status: string;
  note: string;
  actor_name: string;
  actor_role: string;
}

export interface LeadBookingDetails {
  booking_id?: string; // e.g. DLX-BOOK-2026-00001
  course_id: string;
  course_title: string;
  batch_id?: string;
  mentor_id?: string;
  quoted_amount: number;
  discount: number;
  final_amount: number;
  course_start_date?: string;
  course_end_date?: string;
  validity_days?: number;
  bde_id: string;
  bde_name: string;
  booking_date: string;
  remarks?: string;
  // External payment declaration by BDE (Post-Payment only)
  payment_received?: boolean;
  payment_amount?: number;
  payment_amount_paise?: number;
  payment_mode?: 'UPI' | 'BANK_TRANSFER' | 'CASH' | 'CHEQUE' | 'OTHER';
  transaction_id?: string; // UTR or IMPS reference
  payment_date?: string;
  payment_proof_url?: string;
  payment_proof_notes?: string;
  bde_declaration_confirmed?: boolean;
  bde_declared_at?: string;
  // Admin manual payment check & verification
  payment_verification_status?:
    | 'NOT_CHECKED'
    | 'VERIFICATION_PENDING'
    | 'PENDING_VERIFICATION'
    | 'PAYMENT_CONFIRMED'
    | 'PAYMENT_NOT_RECEIVED'
    | 'PAYMENT_MISMATCH'
    | 'NEEDS_CLARIFICATION'
    | 'PAYMENT_UNDER_INVESTIGATION'
    | 'PAYMENT_REJECTED';
  payment_verified_by_admin?: boolean;
  admin_verified_at?: string;
  admin_verified_by?: string;
  admin_verified_notes?: string;
  admin_approved?: boolean;
  admin_approved_by?: string;
  admin_approved_at?: string;
  admin_remarks?: string;
  // Super Admin activation & credential issuance
  superadmin_approved: boolean;
  superadmin_approved_at?: string;
  superadmin_approved_by?: string;
  superadmin_remarks?: string;
  generated_student_id?: string;
  generated_invoice_number?: string;
  generated_temp_password?: string;
  payment_link?: string;
  whatsapp_share_url?: string;
  approved_at?: string;
  approved_by?: string;
}

export interface LeadDisposition {
  disposed_today: boolean;
  disposition_type: 'CONVERTED' | 'IN_FOLLOWUP' | 'LOST' | 'CONTACTED';
  disposed_at: string;
  disposed_by: string;
  lost_reason?: string;
  followup_note?: string;
  next_followup_date?: string;
}

export interface LeadWelcomeKit {
  issued_at: string;
  issued_by: string;
  student_id: string;
  deplorix_id: string;
  email: string;
  temp_password: string;
  whatsapp_status: 'SENT' | 'FAILED' | 'PENDING';
  email_status: 'SENT' | 'FAILED' | 'PENDING';
  whatsapp_preview: string;
  email_preview: string;
}

export interface BDEWhatsAppMessage {
  id: string;
  lead_id: string;
  sender_type: 'LEAD' | 'BDE';
  sender_name: string;
  phone: string;
  content: string;
  timestamp: string;
  status: 'SENT' | 'DELIVERED' | 'READ';
  quick_action?: string;
}

export interface Lead {
  id: string; // e.g. DLX-LEAD-2026-00001
  name: string;
  phone: string;
  whatsapp_number?: string;
  email: string;
  source: 'WEBSITE' | 'LINKEDIN' | 'CAMPUS_DRIVE' | 'REFERRAL' | 'DIRECT';
  course_interest: string;
  course_id?: string;
  college: string;
  qualification?: string;
  year: string;
  city?: string;
  learning_mode?: 'ONLINE' | 'OFFLINE' | 'HYBRID';
  expected_joining_date?: string;
  remarks?: string;
  budget: number;
  quality_score: number;
  status:
    | 'NEW'
    | 'UNASSIGNED'
    | 'ASSIGNED'
    | 'CONTACTED'
    | 'INTERESTED'
    | 'COUNSELLING'
    | 'BOOKING_DONE'
    | 'BOOKING_PENDING_APPROVAL'
    | 'BOOKING_APPROVED'
    | 'PENDING_SUPER_ADMIN_APPROVAL'
    | 'SUPER_ADMIN_REVIEW'
    | 'ADMIN_APPROVED'
    | 'PAYMENT_PENDING'
    | 'PAYMENT_LINK_SENT'
    | 'PAID'
    | 'PAID_PENDING_ONBOARDING'
    | 'ENROLLED'
    | 'IN_FOLLOWUP'
    | 'LOST'
    | 'DEAD'
    | 'WASTE';
  assigned_bde_id?: string;
  assigned_bde_name?: string;
  counselling_notes?: string;
  next_followup_at?: string;
  admission_request_id?: string;
  booking_details?: LeadBookingDetails;
  disposition?: LeadDisposition;
  welcome_kit?: LeadWelcomeKit;
  history?: LeadHistoryItem[];
  in_deletion_queue?: boolean;
  deletion_queue_flagged_at?: string;
  purge_eligible?: boolean;
  inactive_hours?: number;
  hours_until_purge?: number;
  created_at: string;
  updated_at: string;
}

export interface QuotationRevision {
  revision_number: number;
  quoted_amount_paise: number;
  quoted_amount: number;
  discount_paise: number;
  discount: number;
  remarks: string;
  submitted_by: string;
  submitted_by_name: string;
  timestamp: string;
  action: 'INITIAL_SUBMISSION' | 'ADMIN_CORRECTION_REQUESTED' | 'RESUBMITTED' | 'ADMIN_APPROVED' | 'ADMIN_REJECTED';
  admin_reason?: string;
}

export interface AdmissionRequest {
  id: string; // e.g. DLX-ADM-2026-00001
  lead_id: string;
  student_name: string;
  student_phone: string;
  student_whatsapp?: string;
  student_email: string;
  college: string;
  qualification?: string;
  year?: string;
  city?: string;
  learning_mode?: 'ONLINE' | 'OFFLINE' | 'HYBRID';
  course_id: string;
  course_title: string;
  standard_fee: number; // in INR
  standard_fee_paise: number; // in paise
  quoted_amount: number; // e.g. 3800, 4000, 4500, 5000
  quoted_amount_paise: number; // in paise: 380000
  discount: number; // standard_fee - quoted_amount
  discount_paise: number; // in paise
  final_payable_amount: number;
  final_payable_amount_paise: number;
  remarks: string;
  bde_id: string;
  bde_name: string;
  submission_timestamp: string;
  status:
    | 'PENDING_ADMIN_APPROVAL'
    | 'PENDING_SUPER_ADMIN_APPROVAL'
    | 'ADMIN_APPROVED'
    | 'SUPER_ADMIN_REVIEW'
    | 'PAYMENT_UNDER_INVESTIGATION'
    | 'BOOKING_DONE'
    | 'FINAL_APPROVED'
    | 'APPROVED'
    | 'REJECTED'
    | 'CORRECTION_REQUESTED'
    | 'PAYMENT_LINK_GENERATED'
    | 'PAYMENT_QR_SENT'
    | 'PAID'
    | 'ENROLLED';
  admin_approved?: boolean;
  admin_approved_by?: string;
  admin_approved_at?: string;
  superadmin_approved?: boolean;
  superadmin_approved_by?: string;
  superadmin_approved_at?: string;
  admin_remarks?: string;
  admin_action_reason?: string;
  approved_by?: string;
  approved_at?: string;
  approved_amount?: number;
  approved_amount_paise?: number;
  student_verified?: boolean;
  course_verified?: boolean;
  revisions: QuotationRevision[];
  payment_link_id?: string;
  payment_status?: 'PENDING' | 'SUCCESSFUL' | 'FAILED' | 'PARTIALLY_PAID' | 'EXPIRED' | 'CANCELLED' | 'REFUNDED';
  created_at: string;
  updated_at: string;
}

export interface RazorpayPaymentLinkRecord {
  id: string; // Razorpay payment link ID e.g. plink_xxx
  reference_id: string; // unique admission reference ID
  admission_id: string;
  lead_id: string;
  student_name: string;
  student_phone: string;
  student_email: string;
  course_id: string;
  course_title: string;
  bde_id?: string;
  bde_name?: string;
  approved_amount: number; // INR
  amount_paise: number; // integer paise
  payment_url: string;
  short_url?: string;
  whatsapp_share_url?: string;
  whatsapp_message?: string;
  qr_code_url?: string;
  payment_method?: 'LINK' | 'QR';
  upi_id?: string;
  status: 'PENDING' | 'SUCCESSFUL' | 'FAILED' | 'PARTIALLY_PAID' | 'EXPIRED' | 'CANCELLED' | 'REFUNDED';
  created_at: string;
  expires_at: string;
  cancelled_at?: string;
  paid_at?: string;
  razorpay_payment_id?: string;
  attempts?: number;
}

export interface NotificationLogRecord {
  id: string;
  lead_id?: string;
  admission_id?: string;
  student_id?: string;
  channel: 'EMAIL' | 'WHATSAPP';
  recipient: string;
  recipient_name: string;
  template_type: 'PAYMENT_LINK' | 'PAYMENT_SUCCESS' | 'STUDENT_ACTIVATION' | 'QUOTATION_ALERT' | 'CREDENTIALS';
  subject?: string;
  content: string;
  provider_message_id: string;
  delivery_status: 'SENT' | 'DELIVERED' | 'FAILED';
  error_response?: string;
  retry_count: number;
  timestamp: string;
}

export interface PaymentRecord {
  id: string;
  lead_id?: string;
  admission_id?: string;
  student_id?: string;
  student_name: string;
  student_phone?: string;
  student_email?: string;
  deplorix_id?: string;
  course_id: string;
  course_title: string;
  batch_id?: string;
  bde_id?: string;
  bde_name?: string;
  amount: number;
  discount: number;
  final_amount: number;
  amount_paise?: number;
  paid_amount: number;
  paid_amount_paise?: number;
  balance_amount: number;
  status: 'PENDING' | 'LINK_SENT' | 'PAID' | 'SUCCESSFUL' | 'FAILED' | 'REFUNDED' | 'EXPIRED' | 'CANCELLED' | 'PARTIALLY_PAID';
  payment_link?: string;
  payment_link_id?: string;
  provider: 'RAZORPAY' | 'STRIPE' | 'DEPLORIX_GATEWAY';
  transaction_id?: string;
  razorpay_payment_id?: string;
  raw_event_id?: string;
  verified_webhook_timestamp?: string;
  activation_status?: 'PENDING_ACTIVATION' | 'ACTIVATED' | 'PENDING_SUPER_ADMIN_ACTIVATION' | 'PAYMENT_DISCREPANCY';
  activated_at?: string;
  activated_by?: string;
  created_at: string;
  paid_at?: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  payment_id: string;
  student_name: string;
  deplorix_id: string;
  course_title: string;
  amount: number;
  tax: number;
  total: number;
  status: 'PAID' | 'VOID' | 'PENDING';
  issued_at: string;
  due_date?: string;
  student_email?: string;
  student_phone?: string;
  college?: string;
  batch_name?: string;
  discount?: number;
  subtotal?: number;
  cgst?: number;
  sgst?: number;
  payment_method?: string;
  gstin?: string;
  notes?: string;
  line_items?: Array<{
    description: string;
    amount: number;
    quantity?: number;
    unit_price?: number;
  }>;
}

export interface Certificate {
  id: string;
  certificate_id: string;
  student_id: string;
  student_name: string;
  deplorix_id: string;
  course_id: string;
  course_name: string;
  issue_date: string;
  score: number;
  status: 'ISSUED' | 'REVOKED';
  qr_data: string;
}

export interface ChatMessage {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_role: Role;
  receiver_id: string;
  content: string;
  attachment_url?: string;
  code_snippet?: string;
  is_read: boolean;
  created_at: string;
}

export interface Meeting {
  id: string;
  host_id: string;
  host_name: string;
  host_role: Role;
  attendee_id: string;
  attendee_name: string;
  student_id?: string;
  student_name?: string;
  mentor_id?: string;
  mentor_name?: string;
  mode?: 'VIDEO_CALL' | 'IN_PERSON' | 'AUDIO_REVIEW';
  topic: string;
  date: string;
  time: string;
  scheduled_at?: string;
  duration: string;
  meeting_link: string;
  status: 'PENDING_APPROVAL' | 'CONFIRMED' | 'RESCHEDULED' | 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'DECLINED';
  notes?: string;
  agenda_notes?: string;
  decision_note?: string;
  decided_by?: string;
  decided_at?: string;
  created_at?: string;
  updated_at?: string;
}

export type ResumeSectionKey =
  | 'SUMMARY'
  | 'SKILLS'
  | 'PROJECTS'
  | 'EXPERIENCE'
  | 'EDUCATION'
  | 'COURSEWORK'
  | 'CERTIFICATIONS';

export interface StudentResume {
  id: string;
  student_id: string;
  template_id?: string;
  course_id?: string;
  course_title?: string;
  include_contact?: boolean | Record<string, boolean>;
  section_order?: ResumeSectionKey[];
  personal: {
    name: string;
    email: string;
    phone: string;
    location: string;
    title: string;
    one_line_focus?: string;
    course_name?: string;
    summary: string;
    github_url?: string;
    linkedin_url?: string;
    portfolio_url?: string;
  };
  education: {
    institution: string;
    degree: string;
    field?: string;
    year?: string;
    start_year?: string;
    end_year?: string;
    grade?: string;
    score?: string;
    includeCgpa?: boolean;
  }[];
  skills: string[];
  skills_sections?: Record<string, string> | Array<{ category: string; items: string[] }>;
  coursework?: Array<{ name: string; included: boolean }> | string[];
  projects: {
    title: string;
    description: string;
    tech?: string[];
    technologies?: string[];
    link?: string;
    github_url?: string;
    live_url?: string;
  }[];
  raw_projects?: any[];
  experience: {
    company: string;
    role?: string;
    title?: string;
    duration: string;
    description: string;
  }[];
  raw_experiences?: any[];
  certifications: Array<string | { title: string; issuer?: string; date?: string; included?: boolean }>;
  jd_tailoring?: {
    target_role?: string;
    target_company?: string;
    job_description?: string;
    ats_match_score?: number;
    matched_keywords?: string[];
    missing_keywords?: string[];
    rearrangement_notes?: string;
    tailor_engine?: string;
    tailored_at?: string;
  };
  is_published?: boolean;
  resume_url?: string;
  file_name?: string;
  created_at?: string;
  updated_at: string;
}

export interface StudentPortfolio {
  id: string;
  student_id: string;
  student_name?: string;
  avatar_url?: string;
  is_published: boolean;
  public_slug: string;
  headline: string;
  bio: string;
  skills: string[];
  featured_projects: {
    title: string;
    description: string;
    live_url?: string;
    github_url?: string;
    tags: string[];
  }[];
  contact_email: string;
  external_url?: string;
  builder_mode?: string;
  linkedin_posts?: any[];
  socials: {
    github?: string;
    linkedin?: string;
    leetcode?: string;
    twitter?: string;
    website?: string;
  };
  theme: string;
  updated_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  link?: string;
  priority?: 'NORMAL' | 'HIGH' | 'URGENT';
  sender_name?: string;
  metadata?: any;
  created_at: string;
}

export interface ActivityItem {
  id: string;
  user_id: string;
  user_name: string;
  user_role?: Role;
  activity_type:
    | 'MODULE_COMPLETED'
    | 'ASSIGNMENT_SUBMITTED'
    | 'QUIZ_PASSED'
    | 'LEETCODE_SOLVED'
    | 'MEETING_SCHEDULED'
    | 'DEADLINE_ALERT'
    | 'STREAK_MILESTONE';
  title: string;
  description: string;
  course_id?: string;
  xp_awarded?: number;
  timestamp: string;
  due_date?: string;
  link?: string;
}

export interface AuditLog {
  id: string;
  user_id: string;
  deplorix_id: string;
  user_name: string;
  role: Role;
  actor_name?: string;
  actor_role?: string;
  timestamp?: string;
  action: string;
  entity: string;
  entity_id?: string;
  details: string;
  ip_address: string;
  created_at: string;
  status_code?: number;
  request_id?: string;
  method?: string;
  path?: string;
}

export interface SystemSettings {
  branding: {
    app_name: string;
    tagline: string;
    primary_color: string;
    logo_text: string;
  };
  integrations: {
    razorpay_configured: boolean;
    stripe_configured: boolean;
    smtp_email_configured: boolean;
    whatsapp_configured: boolean;
    google_meet_configured: boolean;
    github_app_configured: boolean;
    linkedin_app_configured: boolean;
    gemini_ai_configured: boolean;
  };
  academic: {
    minimum_quiz_pass_percentage: number;
    require_career_checklist_for_unlock: boolean;
    allow_self_enrollment: boolean;
  };
}

export interface AutoPilotSettings {
  enabled: boolean;
  github_username: string;
  github_repo: string;
  linkedin_handle: string;
  linkedin_auto_post_enabled: boolean;
  github_auto_commit_enabled: boolean;
  auto_post_on_login: boolean;
  preferred_post_time_utc: string;
  supabase_sync_enabled: boolean;
  email_summary_enabled: boolean;
  current_day: number;
  last_executed_at?: string;
  last_executed_day?: number;
}

export interface AutoPilotDayExecution {
  id: string;
  student_id: string;
  day: number;
  date: string;
  phase: number;
  phase_name: string;
  linkedin_status: 'AUTO_PUBLISHED' | 'SCHEDULED' | 'FAILED';
  linkedin_post_text: string;
  linkedin_hook: string;
  linkedin_hashtags: string[];
  linkedin_image_url?: string;
  github_status: 'COMMITTED' | 'PENDING' | 'FAILED';
  github_commit_hash: string;
  github_commit_message: string;
  github_repo: string;
  github_branch: string;
  github_files_changed: string[];
  synced_to_supabase: boolean;
  executed_at: string;
}

export interface EmailDispatchRecord {
  id: string;
  to: string;
  sender_email?: string;
  recipient_name: string;
  subject: string;
  template: 'WELCOME' | 'DAILY_90DAY_RECAP' | 'INVOICE' | 'CERTIFICATE' | 'SYSTEM_ALERT';
  content_html: string;
  status: 'SENT' | 'FAILED' | 'QUEUED';
  delivery_mode?: 'SMTP_GMAIL' | 'LOCAL_QUEUE';
  smtp_message_id?: string;
  smtp_error?: string;
  dispatched_at: string;
  metadata?: Record<string, any>;
}

export interface SupabaseStatus {
  connected: boolean;
  project_id: string;
  url: string;
  has_key: boolean;
  schema_ready?: boolean;
  missing_tables?: string[];
  buckets?: string[];
  active_tables?: string[];
  last_sync_at?: string;
  last_sync_error?: string;
  synced_records_count?: number;
  zero_state_trigger_tables?: {
    active: string[];
    missing: string[];
    ready: boolean;
  };
}

export interface CourseMaterial {
  id: string;
  title: string;
  description: string;
  file_type: 'PDF' | 'SLIDE_DECK' | 'CODE_LAB' | 'DOCUMENT';
  file_url: string;
  file_data_url?: string;
  file_name?: string;
  mime_type?: string;
  file_size?: string;
  course_id: string;
  course_title: string;
  module_id?: string;
  module_title?: string;
  target_batch_id: string; // Specific batch id like 'bat_01' or 'ALL'
  target_batch_name: string;
  uploaded_by_id: string;
  uploaded_by_name: string;
  uploaded_by_role: 'ADMIN' | 'SUPER_ADMIN' | 'MENTOR';
  created_at: string;
  updated_at?: string;
  downloads_count: number;
  tags?: string[];
}

export type JobTrack = 'JAVA' | 'PYTHON' | 'FULLSTACK' | 'HR' | 'DIGITAL_MARKETING' | 'UI_UX';

export interface JobPosting {
  id: string;
  track: JobTrack;
  title: string;
  hiring_company: string;
  location: string;
  work_mode: 'Remote' | 'Hybrid' | 'On-site';
  experience: string;
  salary_range: string;
  skills: string[];
  posted_date: string; // YYYY-MM-DD
  posted_time: string;
  deadline?: string;
  apply_url: string;
  description: string;
  highlights: string[];
  applicants_count: number;
  is_verified_cohort_partner: boolean;
  priority_tier: 'TOP_TIER' | 'FEATURED' | 'STANDARD';
  is_new_today?: boolean;
  source?: 'DAILY_SYNC' | 'ADMIN_POSTED';
  created_at: string;
  updated_at?: string;
}

export interface JobDailySyncMeta {
  last_sync_date: string; // YYYY-MM-DD
  last_sync_at: string;
  total_new_today: number;
  sync_note: string;
}

export interface OfferLetter {
  id: string;
  offer_number: string;
  student_id: string;
  student_name: string;
  deplorix_id?: string;
  student_email: string;
  student_phone: string;
  college?: string;
  degree?: string;
  course_id: string;
  course_title: string;
  batch_id?: string;
  batch_name?: string;
  issue_date: string;
  commencement_date: string;
  duration: string;
  mode: string;
  stipend_or_grant?: string;
  tuition_fee: number;
  payment_reference?: string;
  payment_amount_paid?: number;
  payment_status: 'PAID' | 'VERIFIED' | 'TOKEN_RECEIVED';
  status: 'DRAFT' | 'ISSUED' | 'SENT_EMAIL' | 'SENT_WHATSAPP' | 'ACCEPTED';
  issued_by_name: string;
  issued_by_title: string;
  authorized_signatory_name: string;
  authorized_signatory_title: string;
  terms_and_conditions: string[];
  learning_outcomes: string[];
  custom_notes?: string;
  created_at: string;
  updated_at: string;
  last_sent_at?: string;
  sent_email_count?: number;
  sent_whatsapp_count?: number;
}

export interface CareerPathSelectionRecord {
  role_id: string;
  completed_milestones: string[];
  custom_goal?: string;
  updated_at?: string;
}

export interface SimulatedLinkedInPostRecord {
  id: string;
  student_id?: string;
  student_name?: string;
  author_handle?: string;
  day?: number;
  hook?: string;
  post_text?: string;
  content?: string;
  post_type?: string;
  hashtags?: string[];
  image_url?: string;
  status?: string;
  posted_at?: string;
  created_at?: string;
  likes_count?: number;
  comments_count?: number;
  [key: string]: any;
}

export interface SocialOptimizerProfileRecord {
  linkedin_connected?: boolean;
  github_connected?: boolean;
  github_handle?: string;
  linkedin_handle?: string;
  github_repo?: string;
  connected_at?: string;
  [key: string]: any;
}

export interface LeetCodeUserProgressRecord {
  solvedProblemIds: string[];
  learnedDays: number[];
  currentDay: number;
  lastSubmissionDate?: string;
  lastSubmittedProblemId?: string;
  updated_at?: string;
}

export interface InterviewQuestionItem {
  id: number;
  category: string;
  question: string;
  hints: string;
}

export interface InterviewAnswerEvaluation {
  question_id: number;
  answer: string;
  score: number;
  technicalDepth: string;
  communication: string;
  tip: string;
  missingConcepts: string[];
  evaluated_at: string;
}

export interface InterviewSession {
  id: string;
  student_id: string;
  deplorix_id: string;
  course_id: string;
  course_title: string;
  difficulty: 'Starter' | 'Intermediate' | 'Senior';
  round_number: number;
  questions: InterviewQuestionItem[];
  answers: Record<number, string>;
  evaluations: Record<number, InterviewAnswerEvaluation>;
  status: 'IN_PROGRESS' | 'COMPLETED';
  overall_score: number;
  readiness_label: string;
  xp_awarded: number;
  created_at: string;
  completed_at?: string;
}

