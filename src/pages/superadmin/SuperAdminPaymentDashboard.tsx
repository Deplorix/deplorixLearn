import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useNotification } from '../../context/NotificationContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { openExternalUrl, openWhatsAppDirect } from '../../utils/safeLinks.ts';
import {
  CreditCard,
  DollarSign,
  CheckCircle2,
  Clock,
  XCircle,
  UserCheck,
  Search,
  Download,
  Eye,
  Printer,
  ShieldCheck,
  MessageSquare,
  RefreshCw,
  User,
  Trash2,
} from 'lucide-react';

interface SuperAdminPaymentDashboardProps {
  onNavigate?: (path: string) => void;
}

export const SuperAdminPaymentDashboard: React.FC<SuperAdminPaymentDashboardProps> = () => {
  const { success, error: toastError, info } = useNotification();

  const [activeTab, setActiveTab] = useState<'PENDING_ACTIVATIONS' | 'PAYMENTS'>('PENDING_ACTIVATIONS');
  const [overview, setOverview] = useState<any | null>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [pendingActivations, setPendingActivations] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [bdeFilter, setBdeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('ALL');

  // Dossier modal
  const [selectedPayment, setSelectedPayment] = useState<any | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierDetails, setDossierDetails] = useState<any | null>(null);

  // Activation modal
  const [activatingPaymentId, setActivatingPaymentId] = useState<string | null>(null);
  const [activatedSuccessData, setActivatedSuccessData] = useState<any | null>(null);
  const [confirmDeletePaymentId, setConfirmDeletePaymentId] = useState<string | null>(null);

  useEffect(() => {
    loadAllData();
  }, []);

  useRealtimeRefresh(() => {
    loadAllData();
  }, ['PAYMENT', 'STUDENT', 'LEAD', 'USER']);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [ovData, payData, actData] = await Promise.all([
        api.getSuperAdminPaymentsOverview().catch(() => null),
        api.getSuperAdminPayments().catch(() => []),
        api.getPendingStudentActivations().catch(() => []),
      ]);

      setOverview(ovData);
      setPayments(Array.isArray(payData) ? payData : []);
      setPendingActivations(Array.isArray(actData) ? actData : []);
    } catch (err: any) {
      toastError(err.message || 'Failed to load payments data');
    } finally {
      setIsLoading(false);
    }
  };

  const openWhatsAppUrl = (phone: string, text?: string, directUrl?: string) => {
    if (directUrl) {
      openExternalUrl(directUrl);
      return;
    }
    openWhatsAppDirect(phone, text || 'Your DeploriX Learn enrollment credentials and invoice details.');
  };

  const openDossier = async (payment: any) => {
    setSelectedPayment(payment);
    setDossierLoading(true);
    try {
      const details = await api.getSuperAdminPaymentDetails(payment.id);
      setDossierDetails(details);
    } catch {
      setDossierDetails(payment);
    } finally {
      setDossierLoading(false);
    }
  };

  const handleActivateStudent = async (payment: any) => {
    const payId = payment.payment_id || payment.id;
    setActivatingPaymentId(payId);
    try {
      const res = await api.activateStudentAccount(payId);
      success(res.message || `Student account activated with ID ${res.student_id}!`);
      setActivatedSuccessData(res);
      await loadAllData();
    } catch (err: any) {
      toastError(err.message || 'Student activation failed');
    } finally {
      setActivatingPaymentId(null);
    }
  };

  const handleDeletePayment = async (paymentId: string) => {
    try {
      await api.deletePayment(paymentId);
      success('Payment record successfully deleted.');
      setConfirmDeletePaymentId(null);
      if (selectedPayment?.id === paymentId) {
        setSelectedPayment(null);
        setDossierDetails(null);
      }
      await loadAllData();
    } catch (err: any) {
      toastError(err.message || 'Failed to delete payment.');
    }
  };

  const handleExportCsv = () => {
    const rows = filteredPayments.map((p) => ({
      'Payment ID': p.id,
      'Date': p.created_at ? new Date(p.created_at).toLocaleDateString() : '',
      'Student Name': p.student_name || '',
      'Phone': p.student_phone || '',
      'Email': p.student_email || '',
      'Course': p.course_title || '',
      'Paid Amount (INR)': p.paid_amount || p.final_amount || p.amount || 0,
      'BDE Name': p.bde_name || '',
      'Payment Status': p.status || '',
      'Transaction Ref': p.transaction_id || p.gateway_payment_id || '',
      'Activation Status': p.activation_status || 'NOT_APPLICABLE',
    }));

    if (rows.length === 0) {
      info('No payment records to export with current filters');
      return;
    }

    const headers = Object.keys(rows[0]).join(',');
    const csvContent = [
      headers,
      ...rows.map((r) => Object.values(r).map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `DeploriX_Payments_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    success('Payments CSV report downloaded successfully');
  };

  const filteredPayments = payments.filter((p) => {
    const q = searchQuery.toLowerCase().trim();
    const matchSearch =
      !q ||
      (p.student_name || '').toLowerCase().includes(q) ||
      (p.student_email || '').toLowerCase().includes(q) ||
      (p.student_phone || '').includes(q) ||
      (p.transaction_id || '').toLowerCase().includes(q) ||
      (p.id || '').toLowerCase().includes(q);

    const matchCourse = courseFilter === 'ALL' || (p.course_title || '').includes(courseFilter) || p.course_id === courseFilter;
    const matchBde = bdeFilter === 'ALL' || (p.bde_name || '').includes(bdeFilter) || p.bde_id === bdeFilter;
    const matchStatus = statusFilter === 'ALL' || p.status === statusFilter;

    let matchDate = true;
    if (dateFilter !== 'ALL' && p.created_at) {
      const pDate = new Date(p.created_at);
      const now = new Date();
      if (dateFilter === 'TODAY') {
        matchDate = pDate.toDateString() === now.toDateString();
      } else if (dateFilter === 'THIS_WEEK') {
        matchDate = (now.getTime() - pDate.getTime()) / (1000 * 3600 * 24) <= 7;
      } else if (dateFilter === 'THIS_MONTH') {
        matchDate = pDate.getMonth() === now.getMonth() && pDate.getFullYear() === now.getFullYear();
      }
    }

    return matchSearch && matchCourse && matchBde && matchStatus && matchDate;
  });

  const coursesList = Array.from(new Set(payments.map((p) => p.course_title).filter(Boolean)));
  const bdesList = Array.from(new Set(payments.map((p) => p.bde_name).filter(Boolean)));

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner Header */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 font-bold text-xs mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Super Administrator Bureau · Paid Admissions &amp; Activations</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Payments &amp; <span className="text-purple-600">Admissions Hub</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl">
            Reconcile verified student tuition collections and directly activate 90-day Student IDs, Passwords &amp; Tax Invoices.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={loadAllData}
            disabled={isLoading}
            className="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={handleExportCsv}
            className="px-4 py-2.5 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-md shadow-purple-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Overview Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Records</div>
          <div className="text-2xl font-black text-slate-900">{payments.length}</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-emerald-100/60 shadow-xs space-y-1">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Verified Paid</div>
          <div className="text-2xl font-black text-emerald-600">
            {overview?.successful_payments ?? payments.filter((p) => p.status === 'PAID' || p.status === 'SUCCESSFUL').length}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-purple-100/60 shadow-xs space-y-1">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Revenue</div>
          <div className="text-2xl font-black text-purple-700">
            ₹{Number(overview?.total_revenue_collected || 0).toLocaleString()}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-indigo-100 shadow-xs space-y-1 bg-gradient-to-br from-indigo-50/50 to-white">
          <div className="text-[11px] font-bold text-indigo-900 uppercase tracking-wider">Pending Activation</div>
          <div className="text-2xl font-black text-indigo-700">{pendingActivations.length}</div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center gap-3 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('PENDING_ACTIVATIONS')}
          className={`pb-3.5 px-2 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'PENDING_ACTIVATIONS'
              ? 'border-b-2 border-purple-600 text-purple-700 font-black'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>Pending Student Activations ({pendingActivations.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('PAYMENTS')}
          className={`pb-3.5 px-2 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'PAYMENTS'
              ? 'border-b-2 border-purple-600 text-purple-700 font-black'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>All Settled Transactions ({payments.length})</span>
        </button>
      </div>

      {/* TAB 1: PENDING ACTIVATIONS */}
      {activeTab === 'PENDING_ACTIVATIONS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pendingActivations.length === 0 ? (
            <div className="col-span-full py-16 text-center bg-white rounded-3xl border border-slate-100 p-8">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3 opacity-60" />
              <h3 className="text-base font-bold text-slate-800">All Paid Students Activated</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                All paid admissions currently have active 90-day Student IDs and Tax Invoices.
              </p>
            </div>
          ) : (
            pendingActivations.map((item) => (
              <div
                key={item.payment_id || item.id}
                className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold mb-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Paid · ₹{Number(item.paid_amount || item.amount || 0).toLocaleString()}</span>
                      </div>
                      <h3 className="text-base font-black text-slate-900">{item.student_name}</h3>
                      <div className="text-xs text-slate-500">{item.student_email}</div>
                    </div>
                    <span className="p-2 rounded-xl bg-purple-50 text-purple-700">
                      <User className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 text-xs space-y-1.5 border border-slate-100">
                    <div className="flex justify-between text-slate-500">
                      <span>Course:</span>
                      <span className="font-bold text-slate-800">{item.course_title}</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>Phone:</span>
                      <span className="font-semibold text-slate-700">{item.student_phone}</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>BDE:</span>
                      <span className="font-semibold text-purple-700">{item.bde_name || 'Direct'}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-2">
                  <button
                    onClick={() => handleActivateStudent(item)}
                    disabled={activatingPaymentId === (item.payment_id || item.id)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>{activatingPaymentId === (item.payment_id || item.id) ? 'Issuing ID...' : 'Issue ID & Activate'}</span>
                  </button>
                  <button
                    onClick={() => openDossier(item)}
                    className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: ALL PAYMENTS TABLE */}
      {activeTab === 'PAYMENTS' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student, email, phone, or transaction ref..."
                className="w-full pl-9 pr-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
            >
              <option value="ALL">All Courses</option>
              {coursesList.map((c: any) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={bdeFilter}
              onChange={(e) => setBdeFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
            >
              <option value="ALL">All BDEs</option>
              {bdesList.map((b: any) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="PAID">PAID</option>
              <option value="PENDING">PENDING</option>
            </select>
          </div>

          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Course</th>
                    <th className="py-3 px-4 text-right">Amount Paid</th>
                    <th className="py-3 px-4">Source / BDE</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Activation</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        No payment records recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => {
                      const isPaid = p.status === 'PAID' || p.status === 'SUCCESSFUL';
                      const isActivated = p.activation_status === 'ACTIVATED';
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/60">
                          <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                            {p.created_at ? new Date(p.created_at).toLocaleDateString('en-IN') : '–'}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">{p.student_name}</div>
                            <div className="text-[11px] text-slate-400">{p.student_phone || p.student_email}</div>
                          </td>
                          <td className="py-3.5 px-4">{p.course_title}</td>
                          <td className="py-3.5 px-4 text-right font-black text-purple-700">
                            ₹{Number(p.paid_amount || p.final_amount || p.amount || 0).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4">{p.bde_name || 'Super Admin Direct'}</td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {isActivated ? (
                              <span className="font-mono text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                                {p.deplorix_id || 'ACTIVATED'}
                              </span>
                            ) : isPaid ? (
                              <button
                                onClick={() => handleActivateStudent(p)}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-600 text-white cursor-pointer"
                              >
                                Activate
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">Pending</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => openWhatsAppUrl(p.student_phone, p.whatsapp_message, p.whatsapp_share_url)}
                                className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 cursor-pointer"
                              >
                                <MessageSquare className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => openDossier(p)}
                                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {confirmDeletePaymentId === p.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => handleDeletePayment(p.id)}
                                    className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    onClick={() => setConfirmDeletePaymentId(null)}
                                    className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-bold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => setConfirmDeletePaymentId(p.id)}
                                  className="p-1.5 rounded-lg bg-rose-50 text-rose-600 cursor-pointer"
                                  title="Delete payment record"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* DOSSIER MODAL */}
      {selectedPayment && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase text-purple-600">Transaction Dossier</div>
                <h2 className="text-lg font-black text-slate-900">{selectedPayment.student_name}</h2>
              </div>
              <button
                onClick={() => {
                  setSelectedPayment(null);
                  setDossierDetails(null);
                }}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            {dossierLoading ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading details...</div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                  <p>Phone: <strong>{dossierDetails?.student_phone || selectedPayment.student_phone}</strong></p>
                  <p>Email: <strong>{dossierDetails?.student_email || selectedPayment.student_email}</strong></p>
                  <p>Course: <strong>{dossierDetails?.course_title || selectedPayment.course_title}</strong></p>
                  <p>Amount Paid: <strong className="text-emerald-700">₹{Number(selectedPayment.paid_amount || selectedPayment.amount || 0).toLocaleString()}</strong></p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STUDENT ACTIVATED SUCCESS POPUP */}
      {activatedSuccessData && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl space-y-5 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-black text-slate-900">Student Activated (90 Days)!</h3>
              <p className="text-xs text-slate-500">Credentials and Tax Invoice dispatched to registered email &amp; phone.</p>
            </div>
            <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 text-left space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Student ID:</span>
                <span className="font-mono font-bold text-purple-700">{activatedSuccessData.student_id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Password:</span>
                <span className="font-mono font-bold text-slate-900">{activatedSuccessData.temp_password}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Invoice:</span>
                <span className="font-mono font-bold text-slate-800">{activatedSuccessData.invoice_number}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activatedSuccessData.whatsapp_share_url && (
                <button
                  onClick={() => openExternalUrl(activatedSuccessData.whatsapp_share_url)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                >
                  Send WhatsApp
                </button>
              )}
              <button
                onClick={() => window.print()}
                className="py-2.5 px-4 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setActivatedSuccessData(null)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-purple-600 text-white text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default SuperAdminPaymentDashboard;
