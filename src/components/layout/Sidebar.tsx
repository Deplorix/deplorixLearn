import React from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { Avatar } from '../common/Avatar.tsx';
import { DEFAULT_STUDENT_AVATAR } from '../../utils/assetUrl.ts';
import {
  LayoutDashboard,
  BookOpen,
  CalendarCheck,
  FolderGit2,
  FileCheck2,
  GraduationCap,
  MessageSquare,
  Video,
  Sparkles,
  Briefcase,
  FileText,
  Award,
  Users,
  UserCheck,
  DollarSign,
  TrendingUp,
  Settings,
  ShieldCheck,
  Activity,
  CheckSquare,
  BarChart3,
  HelpCircle,
  KeyRound,
  Compass,
  Share2,
  Calculator,
  Code,
  Receipt,
  Database,
  User,
  CreditCard,
  PanelLeftClose,
} from 'lucide-react';

interface SidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  isOpen: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPath,
  onNavigate,
  isOpen,
  isCollapsed = false,
  onToggleCollapse,
  onCloseMobile,
}) => {
  const { user, roleData } = useAuth();
  if (!user) return null;

  // Build role-specific navigation menu
  const getNavItems = () => {
    switch (user.role) {
      case 'STUDENT': {
        const courseId = (roleData?.course_id || '').toLowerCase();
        const courseTitle = (roleData?.course_title || '').toLowerCase();
        const careerGoal = (roleData?.career_goal || '').toLowerCase();

        // 5 distinct tracks: Java, Python, HR, Digital Marketing, UI/UX Design
        const isHR = courseId.includes('05') || courseTitle.includes('human resources') || courseTitle.includes('hr') || careerGoal.includes('hr');
        const isDigitalMarketing = courseId.includes('04') || courseTitle.includes('digital marketing') || courseTitle.includes('marketing') || careerGoal.includes('marketing');
        const isUIUX = courseId.includes('06') || courseTitle.includes('ui/ux') || courseTitle.includes('design') || careerGoal.includes('design');
        const isNonTech = isHR || isDigitalMarketing || isUIUX;

        // Build career items tailored by role (No GitHub plan for HR, Marketing, UI/UX)
        const careerItems = [
          { label: 'DeploriX Job Board', path: '/student/jobs', icon: Briefcase },
          { label: 'Student Profile & Dossier', path: '/student/profile', icon: User },
          { label: 'LinkedIn Post Generator', path: '/student/linkedin-generator', icon: Share2 },
          // Only show 90-Day GitHub Plan to technical full-stack developers (Java & Python)
          ...(!isNonTech ? [{ label: 'LinkedIn & GitHub 90-Day Plan', path: '/student/social-optimizer', icon: Sparkles }] : []),
          { label: 'Career Hub', path: '/student/career', icon: Briefcase },
          { label: 'AI Mock Interview', path: '/student/ai-interview', icon: Sparkles },
          { label: 'Resume Builder', path: '/student/resume', icon: FileText },
          { label: 'Portfolio Editor', path: '/student/portfolio', icon: FolderGit2 },
          { label: 'Certificates', path: '/student/certificates', icon: Award },
          { label: 'Achievements & XP', path: '/student/achievements', icon: BarChart3 },
        ];

        // Core learning items: LeetCode only for Java / Python coding students (HR/Marketing/UIUX don't want LeetCode DSAs)
        const coreLearningItems = [
          { label: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
          { label: 'Progress Analytics', path: '/student/progress', icon: TrendingUp },
          { label: 'My Course', path: '/student/course', icon: BookOpen },
          { label: 'My Offer Letter', path: '/student/offer-letter', icon: FileCheck2 },
          { label: 'Academics Ledger', path: '/student/ledger', icon: FileText },
          { label: 'Course Materials', path: '/student/materials', icon: FolderGit2 },
          ...(!isNonTech ? [{ label: 'LeetCode', path: '/student/leetcode', icon: Code }] : []),
          { label: 'Assignments', path: '/student/assignments', icon: FileCheck2 },
          { label: 'Projects', path: '/student/projects', icon: FolderGit2 },
        ];

        return [
          { group: 'Core Learning', items: coreLearningItems },
          { group: 'Mentorship & Live', items: [
            { label: 'Attendance', path: '/student/attendance', icon: CalendarCheck },
            { label: 'Mentor & Schedule', path: '/student/mentor', icon: UserCheck },
            { label: 'Meetings', path: '/student/meetings', icon: Video },
            { label: 'AI Assistant', path: '/student/ai', icon: Sparkles },
          ]},
          { group: 'Career & Growth', items: careerItems }
        ];
      }

      case 'MENTOR':
        return [
          { group: 'Faculty Portal', items: [
            { label: 'Dashboard', path: '/mentor/dashboard', icon: LayoutDashboard },
            { label: 'My Students', path: '/mentor/students', icon: Users },
            { label: 'Course Materials', path: '/mentor/materials', icon: FolderGit2 },
            { label: 'Classes & Attendance', path: '/mentor/classes', icon: CalendarCheck },
            { label: 'Reviews Queue', path: '/mentor/reviews', icon: FileCheck2 },
            { label: 'Student Messages', path: '/mentor/messages', icon: MessageSquare },
            { label: 'Scheduled Meetings', path: '/mentor/meetings', icon: Video },
          ]}
        ];

      case 'BDE':
        return [
          { group: 'Sales & Admissions', items: [
            { label: 'CRM Dashboard', path: '/bde/dashboard', icon: LayoutDashboard },
            { label: 'Leads Pipeline & Create Lead', path: '/bde/leads', icon: Users },
            { label: 'Partner / BD Earnings', path: '/bde/commissions', icon: Calculator },
            { label: 'Conversions', path: '/bde/conversions', icon: TrendingUp },
          ]}
        ];

      case 'ADMIN':
        return [
          { group: 'Academic Administration', items: [
            { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
            { label: 'Student Management', path: '/admin/students', icon: Users },
            { label: 'Offer Letters & Admissions', path: '/admin/offer-letters', icon: FileCheck2 },
            { label: 'Mentor Faculty', path: '/admin/mentors', icon: UserCheck },
            { label: 'Courses & LMS', path: '/admin/courses', icon: BookOpen },
            { label: 'Course Materials', path: '/admin/materials', icon: FolderGit2 },
            { label: 'Classes & YouTube Lectures', path: '/admin/classes', icon: Video },
            { label: 'Mentor Appointments', path: '/admin/meetings', icon: CalendarCheck },
            { label: 'Finance & P&L', path: '/admin/finance', icon: DollarSign },
            { label: 'Expense Tracker', path: '/admin/expenses', icon: Receipt },
            { label: 'Academic Reports', path: '/admin/reports', icon: BarChart3 },
            { label: 'Data Backups', path: '/admin/backups', icon: Database },
          ]}
        ];

      case 'SUPER_ADMIN':
        return [
          { group: 'Organization Management', items: [
            { label: 'Master Dashboard', path: '/super-admin/dashboard', icon: LayoutDashboard },
            { label: 'Approvals Queue', path: '/super-admin/approvals', icon: FileCheck2 },
            { label: 'Offer Letters Desk', path: '/admin/offer-letters', icon: FileCheck2 },
            { label: 'Issue ID & Password', path: '/super-admin/credentials', icon: KeyRound },
            { label: 'User Directory', path: '/super-admin/users', icon: Users },
            { label: 'RBAC Permissions', path: '/super-admin/permissions', icon: ShieldCheck },
            { label: 'Finance Overview', path: '/super-admin/finance', icon: DollarSign },
            { label: 'Payments & Admissions', path: '/super-admin/payments', icon: CreditCard },
            { label: 'Invoice Studio', path: '/super-admin/invoices', icon: FileText },
            { label: 'Data Backups & Recovery', path: '/super-admin/backups', icon: Database },
            { label: 'Audit Logs', path: '/super-admin/audit', icon: Activity },
            { label: 'Reports & Export', path: '/super-admin/reports', icon: BarChart3 },
            { label: 'System Settings', path: '/super-admin/settings', icon: Settings },
          ]},
          { group: 'Academic Operations', items: [
            { label: 'Courses & LMS', path: '/admin/courses', icon: BookOpen },
            { label: 'Course Materials', path: '/admin/materials', icon: FolderGit2 },
            { label: 'Classes & YouTube Lectures', path: '/admin/classes', icon: Video },
            { label: 'Mentor Appointments', path: '/admin/meetings', icon: CalendarCheck },
          ]}
        ];

      default:
        return [];
    }
  };

  const navGroups = getNavItems();

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-64 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-r border-[#EDE9FE] dark:border-slate-800 flex flex-col transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${isCollapsed ? 'lg:-translate-x-full' : 'lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-18 flex items-center justify-between px-6 border-b border-[#EDE9FE]/80 dark:border-slate-800/80">
          <button
            onClick={() => onNavigate('/')}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#6D28D9] text-white flex items-center justify-center font-black text-lg shadow-md shadow-purple-600/25 group-hover:scale-105 transition-all">
              D
            </div>
            <div>
              <div className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>DeploriX</span>
                <span className="text-[#7C3AED] dark:text-purple-400 font-bold">Learn</span>
              </div>
              <div className="text-[10px] font-semibold text-slate-400 dark:text-slate-400 uppercase tracking-widest">
                Academy OS
              </div>
            </div>
          </button>
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:inline-flex p-1.5 rounded-xl text-slate-400 hover:text-purple-700 hover:bg-purple-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Slide sidebar closed"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Scrollable Navigation */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
          {navGroups.map((group, idx) => (
            <div key={idx} className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 px-3 block mb-2">
                {group.group}
              </span>
              {group.items.map((item) => {
                const Icon = item.icon;
                const activeBase = currentPath.split('?')[0];
                const isActive = activeBase === item.path || activeBase.startsWith(item.path + '/');
                return (
                  <button
                    key={item.path}
                    onClick={() => {
                      onNavigate(item.path);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white shadow-[0_8px_18px_-4px_rgba(124,58,237,0.38)]'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#6D28D9] dark:hover:text-purple-400 hover:bg-[#F5F3FF] dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400 dark:text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Bottom User Quick Info Card */}
        <div className="p-4 border-t border-[#EDE9FE]/80 dark:border-slate-800/80">
          <div className="p-3 rounded-2xl bg-[#F8F5FF] dark:bg-slate-800/80 border border-[#EDE9FE] dark:border-slate-700/60 flex items-center gap-3">
            <Avatar
              src={user.avatar}
              name={user.name}
              fallbackSrc={DEFAULT_STUDENT_AVATAR}
              className="w-8 h-8 rounded-full object-cover"
              initialsClassName="text-[11px] font-extrabold"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-800 dark:text-white truncate">{user.name}</div>
              <div className="text-[10px] font-mono text-purple-700 dark:text-purple-400 font-semibold">{user.deplorix_id}</div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
