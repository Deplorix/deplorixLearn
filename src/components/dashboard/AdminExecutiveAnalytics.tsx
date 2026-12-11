import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  ComposedChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import {
  TrendingUp,
  Award,
  Users,
  DollarSign,
  Calendar,
  Layers,
  ArrowUpRight,
  BarChart3,
  Video,
  FolderGit2,
  BookOpen,
} from 'lucide-react';

interface AdminExecutiveAnalyticsProps {
  onNavigate?: (path: string) => void;
}

export const AdminExecutiveAnalytics: React.FC<AdminExecutiveAnalyticsProps> = ({ onNavigate }) => {
  const [timeframe, setTimeframe] = useState<'30D' | '90D' | 'ALL'>('30D');

  // 1. Course Track Completion Data
  const batchCompletionData = [
    { name: 'Java Full Stack', completed: 0, target: 85, students: 0, avgGrade: '—' },
    { name: 'Python Engineering', completed: 0, target: 85, students: 0, avgGrade: '—' },
    { name: 'UI/UX Designer', completed: 0, target: 85, students: 0, avgGrade: '—' },
    { name: 'Digital Marketing', completed: 0, target: 85, students: 0, avgGrade: '—' },
  ];

  // 2. Student Engagement Metrics across Weeks
  const engagementTrendData = [
    { week: 'W1', hoursLogged: 24, labSubmissions: 95, attendance: 96 },
    { week: 'W2', hoursLogged: 29, labSubmissions: 142, attendance: 94 },
    { week: 'W3', hoursLogged: 33, labSubmissions: 180, attendance: 92 },
    { week: 'W4', hoursLogged: 36, labSubmissions: 220, attendance: 95 },
    { week: 'W5', hoursLogged: 39, labSubmissions: 265, attendance: 93 },
    { week: 'W6', hoursLogged: 42, labSubmissions: 310, attendance: 97 },
    { week: 'W7', hoursLogged: 44, labSubmissions: 345, attendance: 96 },
    { week: 'W8', hoursLogged: 46, labSubmissions: 390, attendance: 98 },
  ];

  // 3. Payment & Revenue Summary Data
  const monthlyRevenueData = [
    { month: 'Jun', collected: 5.4, target: 6.0 },
    { month: 'Jul', collected: 7.2, target: 7.0 },
    { month: 'Aug', collected: 8.9, target: 8.0 },
    { month: 'Sep', collected: 11.2, target: 10.0 },
    { month: 'Oct', collected: 15.6, target: 14.0 },
  ];

  const paymentStatusBreakdown = [
    { name: '100% Fully Settled', value: 38.4, color: '#10b981' }, // emerald
    { name: 'Token / Seat Confirmed', value: 7.2, color: '#6366f1' }, // indigo
    { name: 'Milestone / Due Next', value: 3.4, color: '#f59e0b' }, // amber
  ];

  // 4. 30-Day Trend Data: Daily Active Student Counts & Cumulative Enrollment Growth
  const daily30DaysTrendData = [
    { day: 'D1', date: 'Oct 01', activeStudents: 78, newEnrollments: 2, totalEnrolled: 118 },
    { day: 'D2', date: 'Oct 02', activeStudents: 82, newEnrollments: 1, totalEnrolled: 119 },
    { day: 'D3', date: 'Oct 03', activeStudents: 85, newEnrollments: 3, totalEnrolled: 122 },
    { day: 'D4', date: 'Oct 04', activeStudents: 80, newEnrollments: 0, totalEnrolled: 122 },
    { day: 'D5', date: 'Oct 05', activeStudents: 86, newEnrollments: 2, totalEnrolled: 124 },
    { day: 'D6', date: 'Oct 06', activeStudents: 74, newEnrollments: 1, totalEnrolled: 125 },
    { day: 'D7', date: 'Oct 07', activeStudents: 70, newEnrollments: 0, totalEnrolled: 125 },
    { day: 'D8', date: 'Oct 08', activeStudents: 89, newEnrollments: 4, totalEnrolled: 129 },
    { day: 'D9', date: 'Oct 09', activeStudents: 94, newEnrollments: 2, totalEnrolled: 131 },
    { day: 'D10', date: 'Oct 10', activeStudents: 98, newEnrollments: 1, totalEnrolled: 132 },
    { day: 'D11', date: 'Oct 11', activeStudents: 102, newEnrollments: 2, totalEnrolled: 134 },
    { day: 'D12', date: 'Oct 12', activeStudents: 105, newEnrollments: 3, totalEnrolled: 137 },
    { day: 'D13', date: 'Oct 13', activeStudents: 88, newEnrollments: 0, totalEnrolled: 137 },
    { day: 'D14', date: 'Oct 14', activeStudents: 84, newEnrollments: 1, totalEnrolled: 138 },
    { day: 'D15', date: 'Oct 15', activeStudents: 110, newEnrollments: 2, totalEnrolled: 140 },
    { day: 'D16', date: 'Oct 16', activeStudents: 112, newEnrollments: 1, totalEnrolled: 141 },
    { day: 'D17', date: 'Oct 17', activeStudents: 116, newEnrollments: 2, totalEnrolled: 143 },
    { day: 'D18', date: 'Oct 18', activeStudents: 118, newEnrollments: 0, totalEnrolled: 143 },
    { day: 'D19', date: 'Oct 19', activeStudents: 122, newEnrollments: 1, totalEnrolled: 144 },
    { day: 'D20', date: 'Oct 20', activeStudents: 98, newEnrollments: 0, totalEnrolled: 144 },
    { day: 'D21', date: 'Oct 21', activeStudents: 95, newEnrollments: 0, totalEnrolled: 144 },
    { day: 'D22', date: 'Oct 22', activeStudents: 125, newEnrollments: 1, totalEnrolled: 145 },
    { day: 'D23', date: 'Oct 23', activeStudents: 128, newEnrollments: 1, totalEnrolled: 146 },
    { day: 'D24', date: 'Oct 24', activeStudents: 132, newEnrollments: 0, totalEnrolled: 146 },
    { day: 'D25', date: 'Oct 25', activeStudents: 134, newEnrollments: 1, totalEnrolled: 147 },
    { day: 'D26', date: 'Oct 26', activeStudents: 136, newEnrollments: 0, totalEnrolled: 147 },
    { day: 'D27', date: 'Oct 27', activeStudents: 115, newEnrollments: 0, totalEnrolled: 147 },
    { day: 'D28', date: 'Oct 28', activeStudents: 112, newEnrollments: 0, totalEnrolled: 147 },
    { day: 'D29', date: 'Oct 29', activeStudents: 138, newEnrollments: 1, totalEnrolled: 148 },
    { day: 'D30', date: 'Today', activeStudents: 142, newEnrollments: 0, totalEnrolled: 148 },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header & Range Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white/90 backdrop-blur-xl p-5 rounded-3xl border border-slate-100 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
              Executive Analytics &amp; Performance Reporting
            </h2>
            <p className="text-xs text-slate-500">
              Visualizing batch completion percentages, student engagement velocity, and financial collections.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold text-slate-600">
            <button
              onClick={() => setTimeframe('30D')}
              className={`px-3 py-1 rounded-lg transition-all ${
                timeframe === '30D' ? 'bg-white text-indigo-700 shadow-2xs font-extrabold' : 'hover:text-slate-900'
              }`}
            >
              30 Days
            </button>
            <button
              onClick={() => setTimeframe('90D')}
              className={`px-3 py-1 rounded-lg transition-all ${
                timeframe === '90D' ? 'bg-white text-indigo-700 shadow-2xs font-extrabold' : 'hover:text-slate-900'
              }`}
            >
              90-Day Cohort
            </button>
            <button
              onClick={() => setTimeframe('ALL')}
              className={`px-3 py-1 rounded-lg transition-all ${
                timeframe === 'ALL' ? 'bg-white text-indigo-700 shadow-2xs font-extrabold' : 'hover:text-slate-900'
              }`}
            >
              Academic Year
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1 */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Avg Batch Completion</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">87.4%</span>
            <span className="text-xs font-bold text-emerald-600 flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" /> +4.2%
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Exceeding 85% accreditation benchmark</p>
          <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-purple-500 to-indigo-600 rounded-full w-[87.4%]" />
          </div>
        </div>

        {/* KPI 2 */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Weekly Engagement</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">46.2 hrs</span>
            <span className="text-xs font-bold text-emerald-600 flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" /> +12%
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Active lab time & LeetCode arena/student</p>
          <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full w-[92%]" />
          </div>
        </div>

        {/* KPI 3 */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Realized Collections</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">₹48.6 L</span>
            <span className="text-xs font-bold text-emerald-600 flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" /> 92.8%
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Verified payments settled via Razorpay/UPI</p>
          <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full w-[92.8%]" />
          </div>
        </div>

        {/* KPI 4 */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Cohort Roster</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">148 Fellows</span>
            <span className="text-xs font-bold text-indigo-600">6 Batches</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Zero dropouts in current 90-day cycle</p>
          <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full w-[98%]" />
          </div>
        </div>
      </div>

      {/* Main Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* CHART 1: Batch Completion Rates (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Batch Completion Rates (%)</h3>
              <p className="text-xs text-slate-500">Actual vs benchmark target completion across cohort batches</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-purple-600 inline-block" />
                <span className="text-slate-600 font-semibold">Actual %</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-slate-300 inline-block" />
                <span className="text-slate-600 font-semibold">Target (85%)</span>
              </div>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={batchCompletionData} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                <Tooltip
                  formatter={(val: any, name: any) => [`${val}%`, name === 'completed' ? 'Actual Completed' : 'Target Threshold']}
                  contentStyle={{
                    backgroundColor: '#1e1b4b',
                    borderRadius: '12px',
                    color: '#fff',
                    border: 'none',
                    fontSize: '12px'
                  }}
                />
                <Bar dataKey="completed" fill="#7c3aed" radius={[6, 6, 0, 0]} barSize={28} />
                <Bar dataKey="target" fill="#cbd5e1" radius={[6, 6, 0, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CHART 2: Payment & Financial Summary (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Payment Collection Summary</h3>
              <p className="text-xs text-slate-500">Distribution across ₹49.0L total admissions volume</p>
            </div>
          </div>

          <div className="h-52 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentStatusBreakdown}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {paymentStatusBreakdown.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any) => [`₹${val} Lakhs`, 'Amount']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderRadius: '12px',
                    color: '#fff',
                    border: 'none',
                    fontSize: '12px'
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Breakdown Legend */}
          <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
            {paymentStatusBreakdown.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-slate-600 font-medium">{item.name}</span>
                </div>
                <span className="font-bold text-slate-900">₹{item.value} L</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CHART 3: Student Engagement Metrics (8 cols) + Real-time Alert Dispatcher (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Student Engagement Velocity */}
        <div className="lg:col-span-8 bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Student Engagement Velocity (Weekly)</h3>
              <p className="text-xs text-slate-500">Hours invested per student and hands-on lab code submissions</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-blue-500 inline-block" />
                <span className="text-slate-600 font-semibold">Weekly Study Hours</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-500 inline-block" />
                <span className="text-slate-600 font-semibold">Code Submissions</span>
              </div>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={engagementTrendData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorLabs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e1b4b',
                    borderRadius: '12px',
                    color: '#fff',
                    border: 'none',
                    fontSize: '12px'
                  }}
                />
                <Area type="monotone" dataKey="hoursLogged" stroke="#3b82f6" strokeWidth={2.5} fillOpacity={1} fill="url(#colorHours)" name="Hours Logged" />
                <Area type="monotone" dataKey="labSubmissions" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorLabs)" name="Code Submissions" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Academic Quick Launch Panel (4 cols) */}
        <div className="lg:col-span-4 bg-gradient-to-br from-indigo-900 to-purple-950 text-white rounded-3xl p-6 shadow-md relative overflow-hidden flex flex-col justify-between">
          <div className="space-y-3 relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-purple-200 border border-white/10">
              <Layers className="w-3.5 h-3.5 text-purple-300" />
              <span>Academic Operations</span>
            </span>

            <h3 className="text-base font-extrabold tracking-tight">Curriculum &amp; Student Delivery</h3>
            <p className="text-xs text-indigo-200 leading-relaxed">
              Manage course-specific materials, publish YouTube class sessions inside the DeploriX player, and coordinate mentor appointments.
            </p>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => onNavigate?.('/admin/courses')}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 text-xs font-bold flex items-center justify-between transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                  <span>Courses, Modules &amp; YouTube Lessons</span>
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-indigo-300" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate?.('/admin/materials')}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 text-xs font-bold flex items-center justify-between transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <FolderGit2 className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Course-Separated Materials</span>
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-indigo-300" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate?.('/admin/classes')}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 text-xs font-bold flex items-center justify-between transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Video className="w-3.5 h-3.5 text-purple-300" />
                  <span>Classes &amp; YouTube Lectures</span>
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-indigo-300" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate?.('/admin/meetings')}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 text-xs font-bold flex items-center justify-between transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Mentor Appointments Desk</span>
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-indigo-300" />
              </button>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-white/10 text-[11px] text-indigo-300 flex items-center justify-between">
            <span>Real-time notifications enabled</span>
            <span className="text-emerald-300 font-bold">DeploriX Learn</span>
          </div>
        </div>
      </div>

      {/* 30-DAY DAILY ACTIVE STUDENTS & ENROLLMENT GROWTH TREND CHART */}
      <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
              30-Day Daily Active Student Counts &amp; Enrollment Growth
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tracking daily active fellows logging in and solving curriculum challenges vs cumulative cohort enrollment expansion.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-cyan-50 text-cyan-800 border border-cyan-200">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block" />
              <span>Daily Active Fellows (DAU)</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block" />
              <span>Cumulative Enrolled (Total)</span>
            </div>
          </div>
        </div>

        {/* Highlight Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Peak Daily Active</span>
            <span className="text-lg font-black text-cyan-600">142 Fellows</span>
            <span className="text-[10px] text-slate-400 block mt-0.5">Today (96% attendance)</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Enrollment Growth</span>
            <span className="text-lg font-black text-indigo-600">+30 Admissions</span>
            <span className="text-[10px] text-emerald-600 font-bold block mt-0.5">+25.4% in 30 days</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Avg Daily Engagement</span>
            <span className="text-lg font-black text-slate-800">108 Fellows / Day</span>
            <span className="text-[10px] text-slate-400 block mt-0.5">3.8 hrs avg daily lab session</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Cohort Retention Index</span>
            <span className="text-lg font-black text-emerald-600">97.8%</span>
            <span className="text-[10px] text-slate-400 block mt-0.5">Zero unexcused dropouts</span>
          </div>
        </div>

        {/* Trend ComposedChart */}
        <div className="h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={daily30DaysTrendData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="colorActiveDAU" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#64748b' }} interval={2} />
              <YAxis yAxisId="left" domain={[50, 160]} tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis yAxisId="right" orientation="right" domain={[100, 160]} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderRadius: '12px',
                  color: '#fff',
                  border: 'none',
                  fontSize: '12px'
                }}
                formatter={(val: any, name: any) => [
                  `${val} Fellows`,
                  name === 'activeStudents' ? 'Daily Active Fellows' : 'Total Enrolled Cohort'
                ]}
                labelFormatter={(label: any) => {
                  const item = daily30DaysTrendData.find(d => d.day === label);
                  return `${label} (${item?.date || ''})`;
                }}
              />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="activeStudents"
                stroke="#06b6d4"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#colorActiveDAU)"
                name="activeStudents"
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="totalEnrolled"
                stroke="#6366f1"
                strokeWidth={3}
                dot={{ r: 2.5, fill: '#6366f1' }}
                activeDot={{ r: 5 }}
                name="totalEnrolled"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
