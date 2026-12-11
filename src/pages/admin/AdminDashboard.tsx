import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { fallbackAdminDashboard } from '../../data/fallbackData.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  ArrowRight,
  UserCheck,
  Sparkles,
  Receipt,
  Database,
  FileCheck2,
  BarChart3,
  CreditCard
} from 'lucide-react';
import { AdminExecutiveAnalytics } from '../../components/dashboard/AdminExecutiveAnalytics.tsx';
import { AdminAdmissionsModule } from './components/AdminAdmissionsModule.tsx';

interface AdminDashboardProps {
  onNavigate: (path: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dashboardSection, setDashboardSection] = useState<'ADMISSIONS' | 'ANALYTICS'>('ADMISSIONS');

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    setIsLoading(true);
    try {
      const dashRes = await api.getDashboard('ADMIN').catch(() => null);
      setData(dashRes || fallbackAdminDashboard);
    } catch (err) {
      console.error('Failed to load admin dashboard, using fallback:', err);
      setData(fallbackAdminDashboard);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading || !data) {
    return (
      <LoadingProgressScreen
        title="Loading Administrative Console"
        subtitle="Compiling enrollment metrics, batches & operational reports..."
      />
    );
  }

  const { metrics, recentStudents = [] } = data;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 text-center md:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Academic Dean Operations</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Welcome, <span className="text-purple-600">{user?.name}</span>
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Supervising individual student mentorship, academic curriculums, payment verification, and graduation standards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onNavigate('/admin/offer-letters')}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-indigo-600" />
            <span>Offer Letters Desk</span>
          </button>

          <button
            onClick={() => onNavigate('/admin/expenses')}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5 text-emerald-600" />
            <span>Expense Tracker</span>
          </button>

          <button
            onClick={() => onNavigate('/admin/mentors')}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <UserCheck className="w-3.5 h-3.5 text-purple-600" />
            <span>Faculty Mentors</span>
          </button>

          <button
            onClick={() => onNavigate('/admin/students')}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/25 transition-all flex items-center gap-2 cursor-pointer"
          >
            <span>Student Directory</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div
          onClick={() => onNavigate('/admin/students')}
          className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Enrolled Students</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 tabular-nums">{metrics?.totalStudents ?? 0}</span>
            <span className="text-xs text-emerald-600 font-semibold">{metrics?.activeStudents ?? 0} Active</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('/admin/mentors')}
          className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Faculty Mentors</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-purple-700 tabular-nums">{metrics?.totalMentors ?? 0}</span>
            <span className="text-xs text-purple-600 font-semibold">1-on-1 Tracking</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('/admin/courses')}
          className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Active Courses</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-blue-700 tabular-nums">{metrics?.totalCourses ?? 0}</span>
            <span className="text-xs text-blue-600 font-semibold">Course Tracks</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('/admin/students?filter=risk')}
          className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">At-Risk Alerts</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-rose-600 tabular-nums">{metrics?.atRiskStudents ?? 0}</span>
            <span className="text-xs text-rose-600 font-semibold">Low Attendance</span>
          </div>
        </div>
      </div>

      {/* SECTION VIEW SWITCHER: ADMISSIONS VS EXECUTIVE ANALYTICS */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-200/80 rounded-2xl w-fit">
        <button
          type="button"
          onClick={() => setDashboardSection('ADMISSIONS')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            dashboardSection === 'ADMISSIONS'
              ? 'bg-white text-purple-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CreditCard className="w-4 h-4 text-purple-600" />
          <span>Admissions & Payment Verification</span>
        </button>

        <button
          type="button"
          onClick={() => setDashboardSection('ANALYTICS')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            dashboardSection === 'ANALYTICS'
              ? 'bg-white text-indigo-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="w-4 h-4 text-indigo-600" />
          <span>Executive Analytics & Reporting</span>
        </button>
      </div>

      {dashboardSection === 'ADMISSIONS' && <AdminAdmissionsModule />}

      {dashboardSection === 'ANALYTICS' && <AdminExecutiveAnalytics onNavigate={onNavigate} />}

      {/* Split Section: Recent Students & Quick Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Recently Enrolled Students</h3>
            <button
              onClick={() => onNavigate('/admin/students')}
              className="text-xs font-semibold text-purple-600 hover:text-purple-700 flex items-center gap-1 cursor-pointer"
            >
              <span>Student Directory</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentStudents.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No enrolled students yet. Super Admin can directly issue Student ID & Password or approve BDE leads.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {recentStudents.slice(0, 5).map((stu: any) => (
                <div
                  key={stu.id}
                  onClick={() => onNavigate('/admin/students')}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/60 p-2 rounded-2xl transition-all cursor-pointer"
                >
                  <div>
                    <span className="font-bold text-slate-900 block">{stu.name || stu.deplorix_id}</span>
                    <span className="text-slate-500 text-[11px]">
                      {stu.deplorix_id} · {stu.college}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-purple-600 font-semibold block">{stu.course_progress ?? 0}% Done</span>
                    <StatusBadge status={stu.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div
            onClick={() => onNavigate('/admin/expenses')}
            className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-3 hover:border-emerald-200 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Receipt className="w-4 h-4" />
              </div>
              <span className="text-[10px] uppercase font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                Operational Outflow
              </span>
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                Expense Tracker & Disbursements
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Monitor faculty honorariums, cloud infrastructure bills, and institutional expense categories.
              </p>
            </div>
          </div>

          <div
            onClick={() => onNavigate('/admin/backups')}
            className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-3 hover:border-blue-200 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Database className="w-4 h-4" />
              </div>
              <span className="text-[10px] uppercase font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                Disaster Recovery
              </span>
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                Database Snapshots & Disaster Recovery
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Export and import verified database backups for courses, mentors, students, and attendance records.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
