import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNotification } from '../../context/NotificationContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { subscribeToNotifications, pushStudentCredentialsActivatedAlert } from '../../services/firebase.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { getNextSequentialStudentId } from '../../utils/studentId.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { fallbackSuperAdminDashboard } from '../../data/fallbackData.ts';
import {
  ShieldCheck,
  DollarSign,
  Activity,
  ArrowRight,
  CheckCircle2,
  X,
  Send,
  KeyRound,
  UserPlus,
  MessageSquare,
} from 'lucide-react';

interface SuperAdminDashboardProps {
  onNavigate: (path: string) => void;
}

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { success, error: toastError } = useNotification();

  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingBookings, setPendingBookings] = useState<any[]>([]);
  const [pendingOnboarding, setPendingOnboarding] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);

  // Credential issuance modal for queued lead
  const [selectedOnboardLead, setSelectedOnboardLead] = useState<any | null>(null);
  const [isCredentialModal, setIsCredentialModal] = useState(false);
  const [customDeplorixId, setCustomDeplorixId] = useState('');
  const [customTempPassword, setCustomTempPassword] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('crs_02');
  const [selectedMentorId, setSelectedMentorId] = useState('');
  const [credentialDispatchResult, setCredentialDispatchResult] = useState<any | null>(null);
  const [isIssuingCredentials, setIsIssuingCredentials] = useState(false);

  // Direct Issue Modal (No Payment Link)
  const [isDirectModal, setIsDirectModal] = useState(false);
  const [directForm, setDirectForm] = useState({
    name: '',
    phone: '',
    email: '',
    college: '',
    course_id: 'crs_03',
    price: '',
    mentor_id: '',
    student_id_custom: '',
    temp_password: '',
  });
  const [isDirectSubmitting, setIsDirectSubmitting] = useState(false);

  const [deskTab, setDeskTab] = useState<'OVERVIEW' | 'APPROVALS'>('OVERVIEW');

  useEffect(() => {
    fetchDashboard();
  }, []);

  useRealtimeRefresh(() => {
    fetchDashboard();
  }, ['USER', 'STUDENT', 'LEAD', 'PAYMENT', 'COURSE']);

  useEffect(() => {
    if (!user?.id) return;
    const unsub = subscribeToNotifications(
      user.id,
      user.role,
      () => {},
      () => {
        fetchDashboard();
      }
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [user?.id, user?.role]);

  const fetchDashboard = async () => {
    setIsLoading(true);
    try {
      const [dashRes, bookingsRes, onboardingRes, coursesRes, mentorsRes] = await Promise.all([
        api.getDashboard('SUPER_ADMIN').catch(() => null),
        api.getPendingBookings().catch(() => []),
        api.getPendingOnboardingAdmissions().catch(() => []),
        api.getCourses().catch(() => []),
        api.getMentors().catch(() => []),
      ]);
      setData(dashRes || fallbackSuperAdminDashboard);
      setPendingBookings(Array.isArray(bookingsRes) ? bookingsRes : []);
      setPendingOnboarding(Array.isArray(onboardingRes) ? onboardingRes : []);
      if (Array.isArray(coursesRes)) setCourses(coursesRes);
      if (Array.isArray(mentorsRes)) {
        setMentors(mentorsRes);
        if (mentorsRes[0]) {
          setSelectedMentorId((prev) => prev || mentorsRes[0].user_id || mentorsRes[0].id);
        }
      }
    } catch (err) {
      setData(fallbackSuperAdminDashboard);
    } finally {
      setIsLoading(false);
    }
  };

  const genId = () =>
    getNextSequentialStudentId((data?.recent_students || []).map((s: any) => s.deplorix_id));
  const genPwd = () => `DLX#${Math.floor(1000 + Math.random() * 9000)}@${new Date().getFullYear()}`;

  const handleOpenDirectModal = () => {
    const defCourse = courses.find((c) => c.id === 'crs_03') || courses[0];
    setDirectForm({
      name: '',
      phone: '',
      email: '',
      college: '',
      course_id: defCourse?.id || 'crs_03',
      price: defCourse?.fee ? String(defCourse.fee) : '',
      mentor_id: mentors[0]?.user_id || mentors[0]?.id || '',
      student_id_custom: genId(),
      temp_password: genPwd(),
    });
    setCredentialDispatchResult(null);
    setIsDirectModal(true);
  };

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsDirectSubmitting(true);
    try {
      const res = await api.directIssueCredentials({
        name: directForm.name.trim(),
        phone: directForm.phone.trim(),
        email: directForm.email.trim(),
        college: directForm.college.trim(),
        course_id: directForm.course_id,
        price: Number(directForm.price || 0),
        mentor_id: directForm.mentor_id || undefined,
        student_id_custom: directForm.student_id_custom.trim() || undefined,
        temp_password: directForm.temp_password.trim() || undefined,
      });

      await pushStudentCredentialsActivatedAlert(
        res.user_id,
        directForm.name.trim(),
        res.student_id,
        res.course_title,
        res.valid_until
      ).catch(() => {});

      setCredentialDispatchResult(res);
      success(`ID ${res.student_id} directly issued to ${directForm.name.trim()}`);
      await fetchDashboard();
    } catch (err: any) {
      toastError(err.message || 'Direct issuance failed');
    } finally {
      setIsDirectSubmitting(false);
    }
  };

  const handleRejectBooking = async (leadId: string) => {
    try {
      await api.rejectBooking(leadId, 'Payment reference verification required.');
      success('Returned lead to BDE.');
      await fetchDashboard();
    } catch (err: any) {
      toastError(err.message || 'Failed to return lead');
    }
  };

  const handleOpenCredentialModal = (lead: any) => {
    setSelectedOnboardLead(lead);
    setCustomDeplorixId(genId());
    setCustomTempPassword(genPwd());
    const ci = (lead.course_interest || lead.booking_details?.course_title || '').toLowerCase();
    setSelectedCourseId(
      lead.booking_details?.course_id ||
        (ci.includes('python') && (ci.includes('data') || ci.includes('science'))
          ? 'crs_03'
          : ci.includes('python')
          ? 'crs_01'
          : ci.includes('java')
          ? 'crs_02'
          : ci.includes('ui') || ci.includes('ux') || ci.includes('design')
          ? 'crs_06'
          : 'crs_01')
    );
    setSelectedMentorId(lead.booking_details?.mentor_id || mentors[0]?.user_id || mentors[0]?.id || '');
    setCredentialDispatchResult(null);
    setIsCredentialModal(true);
  };

  const handleIssueCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOnboardLead) return;
    setIsIssuingCredentials(true);
    try {
      const res = await api.superAdminIssueCredentialsAndInvoice(selectedOnboardLead.id, {
        student_id_custom: customDeplorixId.trim(),
        temp_password: customTempPassword.trim(),
        course_id: selectedCourseId,
        mentor_id: selectedMentorId || undefined,
      });
      await pushStudentCredentialsActivatedAlert(
        res.user_id,
        selectedOnboardLead.name,
        res.student_id,
        res.course_title,
        res.valid_until
      ).catch(() => {});
      setCredentialDispatchResult(res);
      success(`Approved & issued ID ${res.student_id}!`);
      await fetchDashboard();
    } catch (err: any) {
      toastError(err.message || 'Failed to issue credentials');
    } finally {
      setIsIssuingCredentials(false);
    }
  };

  if (isLoading || !data) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-semibold text-slate-500">Loading executive console...</p>
      </div>
    );
  }

  const { metrics, recentLogs = [], recentPayments = [] } = data;
  const combinedQueue = Array.from(
    new Map([...pendingBookings, ...pendingOnboarding].map((item) => [item.id, item])).values()
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 text-center md:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Master Governance Authority</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Executive Console: <span className="text-purple-600">{user?.name}</span>
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Approve post-payment BDE leads or directly issue 90-day Student ID, Password &amp; Tax Invoices without payment links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleOpenDirectModal}
            className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-600/20 flex items-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Direct Issue ID &amp; Password</span>
          </button>

          <button
            onClick={() => onNavigate('/super-admin/approvals')}
            className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-purple-50 text-purple-700 hover:bg-purple-100 flex items-center gap-2 cursor-pointer"
          >
            <span>Approvals Queue ({combinedQueue.length})</span>
          </button>

          <button
            onClick={() => onNavigate('/super-admin/credentials')}
            className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center gap-2 cursor-pointer"
          >
            <span>Credentials &amp; Invoices</span>
          </button>
        </div>
      </div>

      {/* Desk Switcher Tabs */}
      <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-slate-100 shadow-2xs">
        <button
          onClick={() => setDeskTab('OVERVIEW')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            deskTab === 'OVERVIEW' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Overview &amp; Telemetry
        </button>

        <button
          onClick={() => setDeskTab('APPROVALS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            deskTab === 'APPROVALS' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <span>Post-Payment BDE Approvals</span>
          {combinedQueue.length > 0 && (
            <span className="w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
              {combinedQueue.length}
            </span>
          )}
        </button>
      </div>

      {/* POST-PAYMENT APPROVAL & DIRECT CREDENTIAL ISSUANCE DESK */}
      {(deskTab === 'APPROVALS' || (deskTab === 'OVERVIEW' && combinedQueue.length > 0)) && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-purple-200 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Post-Payment BDE Queue · Ready for ID &amp; Password Issuance
              </h3>
              <p className="text-xs text-slate-500">
                Verify collected fee details and directly generate the student's 90-day login ID, password, and Tax Invoice.
              </p>
            </div>
            <span className="text-xs font-bold text-purple-700 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
              {combinedQueue.length} Pending
            </span>
          </div>

          <div className="space-y-3">
            {combinedQueue.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No pending post-payment BDE leads right now.
              </div>
            ) : (
              combinedQueue.map((lead: any) => {
                const booking = lead.booking_details || {};
                const amt = Number(booking.final_amount || booking.payment_amount || lead.budget || 0);
                return (
                  <div
                    key={lead.id}
                    className="p-5 rounded-2xl bg-purple-50/40 border border-purple-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-extrabold text-slate-900">{lead.name}</h4>
                        <span className="font-mono text-xs text-slate-600">{lead.phone}</span>
                        <span className="text-xs text-slate-500">{lead.email}</span>
                      </div>
                      <p className="text-xs font-bold text-purple-900">
                        {booking.course_title || lead.course_interest} · ₹{amt.toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-600">
                        College: {lead.college || 'Not specified'} · BDE: {booking.bde_name || lead.assigned_bde_name || 'BDE'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleRejectBooking(lead.id)}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Return</span>
                      </button>

                      <button
                        onClick={() => handleOpenCredentialModal(lead)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md flex items-center gap-1.5 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>Approve &amp; Issue ID + Password</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Primary Metrics Grid */}
      {deskTab === 'OVERVIEW' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            <div
              onClick={() => onNavigate('/super-admin/finance')}
              className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Enrolled Revenue</span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 tabular-nums">
                  ₹{Number(metrics?.totalRevenue || 0).toLocaleString()}
                </span>
                <span className="text-xs text-emerald-600 font-semibold">Verified</span>
              </div>
            </div>

            <div
              onClick={() => onNavigate('/super-admin/users')}
              className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Platform Users</span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-purple-700 tabular-nums">{metrics?.totalUsers || 0}</span>
                <span className="text-xs text-purple-600 font-semibold">Active</span>
              </div>
            </div>

            <div
              onClick={() => onNavigate('/super-admin/approvals')}
              className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Admissions Leads</span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-blue-700 tabular-nums">{metrics?.totalLeads || 0}</span>
                <span className="text-xs text-blue-600 font-semibold">{metrics?.conversions || 0} Enrolled</span>
              </div>
            </div>

            <div
              onClick={() => onNavigate('/admin/courses')}
              className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1 hover:border-purple-200 transition-all cursor-pointer"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Average Completion</span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-emerald-700 tabular-nums">{metrics?.avgCompletionRate || 0}%</span>
                <span className="text-xs text-emerald-600 font-semibold">Retention</span>
              </div>
            </div>
          </div>

          {/* Audit Telemetry & Recent Payments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <Activity className="w-4 h-4 text-purple-600" />
                  <span>Audit Telemetry</span>
                </h3>
                <button
                  onClick={() => onNavigate('/super-admin/audit')}
                  className="text-xs font-semibold text-purple-600 hover:text-purple-700 flex items-center gap-1 cursor-pointer"
                >
                  <span>Full Logs</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                {recentLogs.length === 0 ? (
                  <p className="py-6 text-center text-slate-400">No audit events recorded yet.</p>
                ) : (
                  recentLogs.map((log: any) => (
                    <div key={log.id} className="py-3 space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-slate-900">{log.action}</span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(log.created_at).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-slate-600 text-[11px]">{log.details}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  <span>Recent Enrolled Transactions</span>
                </h3>
                <button
                  onClick={() => onNavigate('/super-admin/finance')}
                  className="text-xs font-semibold text-purple-600 hover:text-purple-700 flex items-center gap-1 cursor-pointer"
                >
                  <span>Invoices</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                {recentPayments.length === 0 ? (
                  <p className="py-6 text-center text-slate-400">No transactions yet.</p>
                ) : (
                  recentPayments.map((p: any) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <span className="font-bold text-slate-900 block">{p.student_name}</span>
                        <span className="text-[11px] text-slate-500">{p.course_title}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-emerald-700 block tabular-nums">
                          ₹{Number(p.paid_amount || p.amount || 0).toLocaleString()}
                        </span>
                        <StatusBadge status={p.status} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* DIRECT ISSUE MODAL (NO PAYMENT LINK) */}
      <Modal
        isOpen={isDirectModal}
        onClose={() => setIsDirectModal(false)}
        title="Direct Issue Student ID & Password"
        subtitle="Create account, 90-day access & Tax Invoice directly (no payment link)"
        maxWidth="max-w-xl"
      >
        {credentialDispatchResult ? (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="flex items-center gap-2 font-bold text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>Issued &amp; Valid for 90 Days!</span>
              </div>
              <p>Student ID: <strong className="font-mono">{credentialDispatchResult.student_id}</strong></p>
              <p>Password: <strong className="font-mono">{credentialDispatchResult.temp_password}</strong></p>
              <p>Invoice: <strong className="font-mono">{credentialDispatchResult.invoice_number}</strong></p>
            </div>

            <div className="flex items-center gap-2">
              {credentialDispatchResult.whatsapp_share_url && (
                <button
                  type="button"
                  onClick={() => openExternalUrl(credentialDispatchResult.whatsapp_share_url)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Send on WhatsApp</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsDirectModal(false)}
                className="px-4 py-2 rounded-xl bg-purple-600 text-white font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleDirectSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Student Name *"
                value={directForm.name}
                onChange={(e) => setDirectForm({ ...directForm, name: e.target.value })}
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
              <input
                type="tel"
                required
                placeholder="Mobile Number *"
                value={directForm.phone}
                onChange={(e) => setDirectForm({ ...directForm, phone: e.target.value })}
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
              <input
                type="email"
                required
                placeholder="Registered Email *"
                value={directForm.email}
                onChange={(e) => setDirectForm({ ...directForm, email: e.target.value })}
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
              <input
                type="text"
                required
                placeholder="College *"
                value={directForm.college}
                onChange={(e) => setDirectForm({ ...directForm, college: e.target.value })}
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
              <select
                value={directForm.course_id}
                onChange={(e) => {
                  const cid = e.target.value;
                  const c = courses.find((x) => x.id === cid);
                  setDirectForm({ ...directForm, course_id: cid, price: c?.fee ? String(c.fee) : directForm.price });
                }}
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                min={0}
                placeholder="Course Price (₹) *"
                value={directForm.price}
                onChange={(e) => setDirectForm({ ...directForm, price: e.target.value })}
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
              <input
                type="text"
                required
                value={directForm.student_id_custom}
                onChange={(e) => setDirectForm({ ...directForm, student_id_custom: e.target.value })}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-purple-700"
              />
              <input
                type="text"
                required
                value={directForm.temp_password}
                onChange={(e) => setDirectForm({ ...directForm, temp_password: e.target.value })}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsDirectModal(false)}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isDirectSubmitting}
                className="px-5 py-2 rounded-xl bg-purple-600 text-white font-bold cursor-pointer"
              >
                {isDirectSubmitting ? 'Issuing...' : 'Issue ID & Password'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Approve BDE Lead Modal */}
      {selectedOnboardLead && (
        <Modal
          isOpen={isCredentialModal}
          onClose={() => setIsCredentialModal(false)}
          title={`Approve & Issue ID: ${selectedOnboardLead.name}`}
          subtitle="90-Day Course Access + Tax Invoice"
          maxWidth="max-w-xl"
        >
          <div className="space-y-4 text-xs">
            {credentialDispatchResult ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
                  <h4 className="font-extrabold text-emerald-950">Credentials &amp; Invoice Dispatched!</h4>
                  <p>Student ID: <strong className="font-mono">{credentialDispatchResult.student_id}</strong></p>
                  <p>Password: <strong className="font-mono">{credentialDispatchResult.temp_password}</strong></p>
                  <p>Valid Until: <strong>{new Date(credentialDispatchResult.valid_until).toLocaleDateString()}</strong></p>
                </div>
                <div className="flex items-center gap-2">
                  {credentialDispatchResult.whatsapp_share_url && (
                    <button
                      type="button"
                      onClick={() => openExternalUrl(credentialDispatchResult.whatsapp_share_url)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Send via WhatsApp</span>
                    </button>
                  )}
                  <button
                    onClick={() => setIsCredentialModal(false)}
                    className="px-5 py-2 rounded-xl font-bold text-white bg-purple-600 cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleIssueCredentials} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Student ID</label>
                    <input
                      type="text"
                      value={customDeplorixId}
                      onChange={(e) => setCustomDeplorixId(e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Password (90-Day)</label>
                    <input
                      type="text"
                      value={customTempPassword}
                      onChange={(e) => setCustomTempPassword(e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Course</label>
                    <select
                      value={selectedCourseId}
                      onChange={(e) => setSelectedCourseId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Mentor</label>
                    <select
                      value={selectedMentorId}
                      onChange={(e) => setSelectedMentorId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                    >
                      {mentors.map((m) => (
                        <option key={m.user_id || m.id} value={m.user_id || m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCredentialModal(false)}
                    className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isIssuingCredentials}
                    className="px-5 py-2 rounded-xl bg-purple-600 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{isIssuingCredentials ? 'Issuing...' : 'Issue ID, Password & Invoice'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
export default SuperAdminDashboard;
