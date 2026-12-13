-- =============================================================================
-- DeploriX Learn — Production Supabase PostgreSQL Schema, Storage & Realtime
-- Project ID: xtgitpxvtpczgyxlyqjd
-- Execute this script in the Supabase Dashboard -> SQL Editor
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USERS (Super Admin, Admin, Mentor, BDE, Student with 90-Day Access Expiry)
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  deplorix_id TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('SUPER_ADMIN', 'ADMIN', 'MENTOR', 'BDE', 'STUDENT')),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  password_hash TEXT NOT NULL,
  status TEXT DEFAULT 'ACTIVE',
  first_login BOOLEAN DEFAULT TRUE,
  access_expires_at TIMESTAMPTZ,
  avatar TEXT,
  title TEXT,
  bio TEXT,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_deplorix_id ON public.users (deplorix_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users (email);
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users (role);

-- 2. COURSES
CREATE TABLE IF NOT EXISTS public.courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT,
  description TEXT,
  duration TEXT,
  level TEXT,
  status TEXT DEFAULT 'PUBLISHED',
  modules_count INTEGER DEFAULT 0,
  lessons_count INTEGER DEFAULT 0,
  total_enrolled INTEGER DEFAULT 0,
  fee NUMERIC DEFAULT 0,
  thumbnail TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. STUDENTS (1-on-1 Mentored Profiles, Zero-Start Metrics & 90-Day Validity)
CREATE TABLE IF NOT EXISTS public.students (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  deplorix_id TEXT UNIQUE NOT NULL,
  name TEXT DEFAULT '',
  email TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  college TEXT DEFAULT '',
  degree TEXT DEFAULT '',
  year TEXT DEFAULT '',
  career_goal TEXT DEFAULT '',
  course_id TEXT NOT NULL,
  course_title TEXT DEFAULT '',
  enrolled_course_ids JSONB DEFAULT '[]'::jsonb,
  mentor_id TEXT DEFAULT 'usr_mnt_01',
  enrollment_date TEXT,
  validity_days INTEGER DEFAULT 90,
  valid_until TEXT,
  price_paid NUMERIC DEFAULT 0,
  course_progress NUMERIC DEFAULT 0,
  attendance_percentage NUMERIC DEFAULT 0,
  career_readiness_score NUMERIC DEFAULT 0,
  eesp_score NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'ACTIVE',
  bio TEXT DEFAULT '',
  skills JSONB DEFAULT '[]'::jsonb,
  linkedin_url TEXT DEFAULT '',
  github_url TEXT DEFAULT '',
  leetcode_url TEXT DEFAULT '',
  portfolio_url TEXT DEFAULT '',
  completed_module_ids JSONB DEFAULT '[]'::jsonb,
  unlocked_module_ids JSONB DEFAULT '[]'::jsonb,
  completed_lesson_ids JSONB DEFAULT '[]'::jsonb,
  xp INTEGER DEFAULT 0,
  streak INTEGER DEFAULT 0,
  badges JSONB DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS name TEXT DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS course_title TEXT DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS eesp_score NUMERIC DEFAULT 0;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS skills JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS linkedin_url TEXT DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS github_url TEXT DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS leetcode_url TEXT DEFAULT '';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS portfolio_url TEXT DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_students_user_id ON public.students (user_id);
CREATE INDEX IF NOT EXISTS idx_students_deplorix_id ON public.students (deplorix_id);

-- 4. LEADS (Post-Payment BDE Leads & Super Admin Direct Issuance)
CREATE TABLE IF NOT EXISTS public.leads (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  whatsapp_number TEXT DEFAULT '',
  college TEXT DEFAULT '',
  course_id TEXT,
  course_interest TEXT DEFAULT '',
  budget NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'NEW',
  source TEXT DEFAULT 'DIRECT',
  assigned_bde_id TEXT,
  assigned_bde_name TEXT,
  booking_details JSONB DEFAULT '{}'::jsonb,
  welcome_kit JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. PAYMENTS
CREATE TABLE IF NOT EXISTS public.payments (
  id TEXT PRIMARY KEY,
  admission_id TEXT,
  lead_id TEXT,
  student_id TEXT,
  deplorix_id TEXT,
  student_name TEXT NOT NULL,
  student_phone TEXT DEFAULT '',
  student_email TEXT DEFAULT '',
  course_id TEXT,
  course_title TEXT,
  bde_id TEXT,
  bde_name TEXT,
  amount NUMERIC DEFAULT 0,
  discount NUMERIC DEFAULT 0,
  final_amount NUMERIC DEFAULT 0,
  paid_amount NUMERIC DEFAULT 0,
  balance_amount NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'PAID',
  provider TEXT DEFAULT 'DIRECT_SUPER_ADMIN',
  transaction_id TEXT,
  activation_status TEXT DEFAULT 'ACTIVATED',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);

-- 6. INVOICES
CREATE TABLE IF NOT EXISTS public.invoices (
  id TEXT PRIMARY KEY,
  invoice_number TEXT UNIQUE NOT NULL,
  payment_id TEXT,
  student_name TEXT NOT NULL,
  deplorix_id TEXT NOT NULL,
  course_title TEXT,
  amount NUMERIC DEFAULT 0,
  tax NUMERIC DEFAULT 0,
  total NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'PAID',
  college TEXT DEFAULT '',
  student_email TEXT DEFAULT '',
  student_phone TEXT DEFAULT '',
  issued_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. CERTIFICATES
CREATE TABLE IF NOT EXISTS public.certificates (
  id TEXT PRIMARY KEY,
  certificate_id TEXT UNIQUE NOT NULL,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  deplorix_id TEXT NOT NULL,
  course_id TEXT,
  course_title TEXT,
  issue_date TEXT,
  status TEXT DEFAULT 'ISSUED',
  verification_hash TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT DEFAULT 'SYSTEM',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  link TEXT,
  priority TEXT DEFAULT 'NORMAL',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications (user_id);

-- 9. CHAT MESSAGES
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  receiver_id TEXT NOT NULL,
  content TEXT NOT NULL,
  code_snippet TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  deplorix_id TEXT,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  details TEXT,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. OFFICIAL EMAIL DISPATCH LOGS (deplorixtechnologies@gmail.com)
CREATE TABLE IF NOT EXISTS public.email_logs (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  sender_email TEXT DEFAULT 'deplorixtechnologies@gmail.com',
  recipient_name TEXT,
  subject TEXT NOT NULL,
  template TEXT,
  status TEXT DEFAULT 'SENT',
  metadata JSONB DEFAULT '{}'::jsonb,
  dispatched_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. OFFICIAL WHATSAPP DISPATCH LOGS (9945831090)
CREATE TABLE IF NOT EXISTS public.whatsapp_logs (
  id TEXT PRIMARY KEY,
  to_phone TEXT NOT NULL,
  sender_phone TEXT DEFAULT '+91 9945831090',
  to_name TEXT,
  template_type TEXT,
  message TEXT NOT NULL,
  status TEXT DEFAULT 'SENT',
  actor_name TEXT,
  dispatched_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. 90-DAY SOCIAL & GITHUB AUTOPILOT EXECUTIONS
CREATE TABLE IF NOT EXISTS public.social_autopilot_executions (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  day INTEGER NOT NULL,
  date TEXT,
  phase INTEGER DEFAULT 1,
  phase_name TEXT,
  linkedin_status TEXT,
  linkedin_post_text TEXT,
  linkedin_hook TEXT,
  linkedin_image_url TEXT,
  github_status TEXT,
  github_commit_hash TEXT,
  github_commit_message TEXT,
  github_repo TEXT,
  executed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. STUDENT PROGRESS / PORTFOLIO / ROADMAP / LEETCODE BLOB STORE
CREATE TABLE IF NOT EXISTS public.student_progress (
  student_id TEXT PRIMARY KEY,
  leetcode_progress JSONB DEFAULT '{}'::jsonb,
  roadmap_states JSONB DEFAULT '[]'::jsonb,
  autopilot_settings JSONB DEFAULT '{}'::jsonb,
  portfolio_data JSONB DEFAULT '{}'::jsonb,
  resume_data JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14B. STUDENT ATTENDANCE LEDGER (Zero-Initialized via PostgreSQL Trigger)
CREATE TABLE IF NOT EXISTS public.student_attendance (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  deplorix_id TEXT NOT NULL,
  total_sessions INTEGER NOT NULL DEFAULT 0,
  attended_sessions INTEGER NOT NULL DEFAULT 0,
  absent_sessions INTEGER NOT NULL DEFAULT 0,
  excused_sessions INTEGER NOT NULL DEFAULT 0,
  attendance_percentage NUMERIC NOT NULL DEFAULT 0,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  records JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_checkin_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_student_attendance_user_id ON public.student_attendance (user_id);

-- 14C. STUDENT PROGRESS ANALYTICS (Zero-Initialized via PostgreSQL Trigger)
CREATE TABLE IF NOT EXISTS public.student_progress_analytics (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  deplorix_id TEXT NOT NULL,
  overall_progress NUMERIC NOT NULL DEFAULT 0,
  xp INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  eesp_score NUMERIC NOT NULL DEFAULT 0,
  career_readiness_score NUMERIC NOT NULL DEFAULT 0,
  leetcode_solved INTEGER NOT NULL DEFAULT 0,
  assessments_completed INTEGER NOT NULL DEFAULT 0,
  projects_submitted INTEGER NOT NULL DEFAULT 0,
  assignments_submitted INTEGER NOT NULL DEFAULT 0,
  linkedin_posts_count INTEGER NOT NULL DEFAULT 0,
  github_commits_count INTEGER NOT NULL DEFAULT 0,
  tenure_day INTEGER NOT NULL DEFAULT 1,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  daily_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_student_progress_analytics_user_id ON public.student_progress_analytics (user_id);

-- 14D. STUDENT CURRICULUM STATUS (Zero-Initialized via PostgreSQL Trigger)
CREATE TABLE IF NOT EXISTS public.student_curriculum_status (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  deplorix_id TEXT NOT NULL,
  course_id TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'NOT_STARTED',
  current_module_id TEXT,
  current_lesson_id TEXT,
  completed_modules_count INTEGER NOT NULL DEFAULT 0,
  completed_lessons_count INTEGER NOT NULL DEFAULT 0,
  completed_module_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_module_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_lesson_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  completion_percentage NUMERIC NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_student_curriculum_status_user_id ON public.student_curriculum_status (user_id);

-- 14E. POSTGRESQL TRIGGER FUNCTION: AUTO-INITIALIZE ZERO RECORDS FOR NEW STUDENT USERS
CREATE OR REPLACE FUNCTION public.initialize_zero_state_for_student()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF UPPER(COALESCE(NEW.role, '')) = 'STUDENT' THEN
    -- 1. Empty Attendance Record (0 sessions, 0% attendance, 0 streak)
    INSERT INTO public.student_attendance (
      id, user_id, deplorix_id,
      total_sessions, attended_sessions, absent_sessions, excused_sessions,
      attendance_percentage, current_streak, longest_streak, records,
      created_at, updated_at
    )
    VALUES (
      'att_' || NEW.id, NEW.id, NEW.deplorix_id,
      0, 0, 0, 0,
      0, 0, 0, '[]'::jsonb,
      NOW(), NOW()
    )
    ON CONFLICT (user_id) DO NOTHING;

    -- 2. Empty Progress Analytics Record (all metrics 0, Day 1)
    INSERT INTO public.student_progress_analytics (
      id, user_id, deplorix_id,
      overall_progress, xp, streak, eesp_score, career_readiness_score,
      leetcode_solved, assessments_completed, projects_submitted, assignments_submitted,
      linkedin_posts_count, github_commits_count, tenure_day,
      badges, daily_metrics, created_at, updated_at
    )
    VALUES (
      'pa_' || NEW.id, NEW.id, NEW.deplorix_id,
      0, 0, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 1,
      '[]'::jsonb, '{}'::jsonb, NOW(), NOW()
    )
    ON CONFLICT (user_id) DO NOTHING;

    -- 3. Empty Curriculum Status Record (NOT_STARTED, 0% completion, empty module/lesson arrays)
    INSERT INTO public.student_curriculum_status (
      id, user_id, deplorix_id,
      course_id, status,
      completed_modules_count, completed_lessons_count,
      completed_module_ids, unlocked_module_ids, completed_lesson_ids,
      completion_percentage, updated_at
    )
    VALUES (
      'cur_' || NEW.id, NEW.id, NEW.deplorix_id,
      '', 'NOT_STARTED',
      0, 0,
      '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
      0, NOW()
    )
    ON CONFLICT (user_id) DO NOTHING;

    -- 4. Empty Student Progress Blob (LeetCode Day 1, 0 Roadmap Days Completed)
    INSERT INTO public.student_progress (
      student_id, leetcode_progress, roadmap_states, autopilot_settings,
      portfolio_data, resume_data, updated_at
    )
    VALUES (
      NEW.id,
      '{"current_day":1,"solved_ids":[],"solved_count":0}'::jsonb,
      '[]'::jsonb,
      '{"enabled":true,"current_day":1,"completed_days":0}'::jsonb,
      '{}'::jsonb,
      '{}'::jsonb,
      NOW()
    )
    ON CONFLICT (student_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_initialize_zero_state_for_student ON public.users;
CREATE TRIGGER trg_initialize_zero_state_for_student
AFTER INSERT OR UPDATE OF role ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.initialize_zero_state_for_student();

-- Sync course assignment from public.students into student_curriculum_status
CREATE OR REPLACE FUNCTION public.sync_student_curriculum_course()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.student_curriculum_status
  SET
    course_id = COALESCE(NEW.course_id, course_id),
    completed_modules_count = COALESCE(jsonb_array_length(NEW.completed_module_ids), 0),
    completed_lessons_count = COALESCE(jsonb_array_length(NEW.completed_lesson_ids), 0),
    completed_module_ids = COALESCE(NEW.completed_module_ids, '[]'::jsonb),
    unlocked_module_ids = COALESCE(NEW.unlocked_module_ids, '[]'::jsonb),
    completed_lesson_ids = COALESCE(NEW.completed_lesson_ids, '[]'::jsonb),
    completion_percentage = COALESCE(NEW.course_progress, 0),
    updated_at = NOW()
  WHERE user_id = NEW.user_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_student_curriculum_course ON public.students;
CREATE TRIGGER trg_sync_student_curriculum_course
AFTER INSERT OR UPDATE ON public.students
FOR EACH ROW
EXECUTE FUNCTION public.sync_student_curriculum_course();

-- 14.5 CORPORATE OFFER LETTERS TABLE
CREATE TABLE IF NOT EXISTS public.offer_letters (
  id TEXT PRIMARY KEY,
  offer_number TEXT UNIQUE NOT NULL,
  student_id TEXT,
  student_name TEXT NOT NULL,
  deplorix_id TEXT,
  student_email TEXT NOT NULL,
  student_phone TEXT DEFAULT '',
  college TEXT DEFAULT '',
  degree TEXT DEFAULT 'Web Development Intern',
  course_id TEXT,
  course_title TEXT DEFAULT '',
  issue_date TEXT,
  commencement_date TEXT,
  duration TEXT DEFAULT '1 Month',
  mode TEXT DEFAULT 'On-site / Offline',
  status TEXT DEFAULT 'ISSUED',
  issued_by_name TEXT DEFAULT 'HR Team',
  authorized_signatory_name TEXT DEFAULT 'Founder / HR Team',
  terms_and_conditions JSONB DEFAULT '[]'::jsonb,
  learning_outcomes JSONB DEFAULT '[]'::jsonb,
  sent_email_count INTEGER DEFAULT 0,
  sent_whatsapp_count INTEGER DEFAULT 0,
  last_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14.6 FULL DATABASE SNAPSHOT STORE (Cross-Lambda Serverless Persistence for Vercel)
CREATE TABLE IF NOT EXISTS public.deplorix_snapshots (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14.7 STUDENT RESUMES (JD-Tailored Role-Rearranged Resumes)
CREATE TABLE IF NOT EXISTS public.resumes (
  id TEXT PRIMARY KEY,
  student_id TEXT UNIQUE NOT NULL,
  template_id TEXT DEFAULT 'MODERN_ATS',
  course_id TEXT DEFAULT '',
  course_title TEXT DEFAULT '',
  section_order JSONB DEFAULT '[]'::jsonb,
  personal JSONB DEFAULT '{}'::jsonb,
  education JSONB DEFAULT '[]'::jsonb,
  skills JSONB DEFAULT '[]'::jsonb,
  skills_sections JSONB DEFAULT '{}'::jsonb,
  projects JSONB DEFAULT '[]'::jsonb,
  raw_projects JSONB DEFAULT '[]'::jsonb,
  experience JSONB DEFAULT '[]'::jsonb,
  raw_experiences JSONB DEFAULT '[]'::jsonb,
  coursework JSONB DEFAULT '[]'::jsonb,
  certifications JSONB DEFAULT '[]'::jsonb,
  jd_tailoring JSONB DEFAULT '{}'::jsonb,
  include_contact JSONB DEFAULT '{}'::jsonb,
  is_published BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14.8 STUDENT PORTFOLIOS
CREATE TABLE IF NOT EXISTS public.portfolios (
  id TEXT PRIMARY KEY,
  student_id TEXT UNIQUE NOT NULL,
  student_name TEXT DEFAULT '',
  public_slug TEXT UNIQUE,
  is_published BOOLEAN DEFAULT TRUE,
  headline TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  skills JSONB DEFAULT '[]'::jsonb,
  featured_projects JSONB DEFAULT '[]'::jsonb,
  contact_email TEXT DEFAULT '',
  socials JSONB DEFAULT '{}'::jsonb,
  theme TEXT DEFAULT 'modern_lavender',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 15. SUPABASE STORAGE BUCKETS
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('materials', 'materials', true),
  ('resumes', 'resumes', false),
  ('certificates', 'certificates', true)
ON CONFLICT (id) DO NOTHING;

-- 16. ROLE GRANTS & ROW LEVEL SECURITY (Server-side service_role only)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_autopilot_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_curriculum_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deplorix_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'users','courses','students','leads','payments','invoices',
      'certificates','notifications','chat_messages','audit_logs',
      'email_logs','whatsapp_logs','social_autopilot_executions','student_progress',
      'student_attendance','student_progress_analytics','student_curriculum_status',
      'offer_letters','deplorix_snapshots','resumes','portfolios'
    ])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "deplorix_api_full_access_%I" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "deplorix_api_full_access_%I" ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true);', tbl, tbl);
  END LOOP;
END $$;

-- 17. SUPABASE REALTIME PUBLICATION
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'users','students','leads','payments','invoices',
      'notifications','chat_messages','email_logs','whatsapp_logs','social_autopilot_executions',
      'student_attendance','student_progress_analytics','student_curriculum_status',
      'offer_letters','deplorix_snapshots','resumes','portfolios'
    ])
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END $$;
