import React, { useState, useEffect } from 'react';
import { api } from '../../../services/api.ts';
import { useAuth } from '../../../context/AuthContext.tsx';
import { useNotification } from '../../../context/NotificationContext.tsx';
import { StatusBadge } from '../../../components/common/StatusBadge.tsx';
import { Modal } from '../../../components/common/Modal.tsx';
import { DeploriXQRCode } from '../../../components/common/DeploriXQRCode.tsx';
import { generateAndDownloadBookingReceiptPdf, shareOnWhatsAppWithPdf } from '../../../utils/deplorixPdfBrandKit.ts';
import { openExternalUrl } from '../../../utils/safeLinks.ts';
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  Users,
  Search,
  RefreshCw,
  CheckSquare,
  XCircle,
  Sparkles,
  Download,
  Share2,
  DollarSign
} from 'lucide-react';

export const AdminAdmissionsModule: React.FC = () => {
  const { user } = useAuth();
  const { success, error } = useNotification();

  const [overview, setOverview] = useState<any>({
    total_leads: 0,
    new_admissions: 0,
    pending_verification: 0,
    pending_quotation_approvals: 0,
    approved_quotations: 0,
    rejected_quotations: 0,
    successful_payments: 0,
  });

  const [admissions, setAdmissions] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'REQUESTS' | 'APPROVED'>('REQUESTS');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Selected Record Modal (Full Student Record & Verification)
  const [selectedAdmission, setSelectedAdmission] = useState<any | null>(null);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);

  // Payment Verification Modal State
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [adminRemarks, setAdminRemarks] = useState('');
  const [paymentVerificationStatus, setPaymentVerificationStatus] = useState<
    'PAYMENT_CONFIRMED' | 'PAYMENT_UNDER_INVESTIGATION' | 'PAYMENT_REJECTED'
  >('PAYMENT_CONFIRMED');
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);

  // Rejection Modal State
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [isSubmittingReject, setIsSubmittingReject] = useState(false);

  // Correction Request Modal State
  const [isCorrectionModalOpen, setIsCorrectionModalOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const [isSubmittingCorrection, setIsSubmittingCorrection] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [ovRes, admRes] = await Promise.all([
        api.getAdminAdmissionsOverview().catch(() => null),
        api.getAdminAdmissionRequests().catch(() => []),
      ]);

      if (ovRes) setOverview(ovRes);
      if (admRes) setAdmissions(admRes);
    } catch (err) {
      console.error('Failed to load admin admissions data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Verification actions
  const handleVerify = async (admissionId: string, type: 'student' | 'course' | 'both') => {
    try {
      const res = await api.verifyAdminAdmissionRequest(admissionId, type);
      success(`Verified ${type} for admission request ${admissionId}`);
      if (selectedAdmission && selectedAdmission.id === admissionId) {
        setSelectedAdmission(res.admission);
      }
      loadData();
    } catch (err: any) {
      error(err.message || 'Verification failed.');
    }
  };

  const openApproveModal = (admission: any) => {
    setSelectedAdmission(admission);
    setAdminRemarks(
      `Payment of ₹${(admission.quoted_amount || admission.final_payable_amount || 0).toLocaleString()} verified by Admin ${user?.name || ''}.`
    );
    setPaymentVerificationStatus('PAYMENT_CONFIRMED');
    setIsApproveModalOpen(true);
  };

  const handleVerifyPaymentAndSendToSuperAdmin = async (admission: any) => {
    setIsVerifyingPayment(true);
    try {
      const res = await api.adminVerifyBookingPayment(admission.id, {
        verification_status: paymentVerificationStatus,
        admin_notes: adminRemarks || `Payment receipt verified by Admin ${user?.name || ''}. Forwarded to Super Admin.`,
      });

      success(res.message || 'Payment confirmed and routed to Super Admin for Student ID & Password generation!');
      setIsApproveModalOpen(false);
      setIsRecordModalOpen(false);
      await loadData();
    } catch (err: any) {
      error(err.message || 'Payment verification failed.');
    } finally {
      setIsVerifyingPayment(false);
    }
  };

  const openRejectModal = (admission: any) => {
    setSelectedAdmission(admission);
    setRejectReason('');
    setIsRejectModalOpen(true);
  };

  const handleRejectQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdmission) return;
    if (!rejectReason.trim()) {
      error('Please provide a mandatory reason for rejection.');
      return;
    }

    setIsSubmittingReject(true);
    try {
      await api.rejectAdminQuotation(selectedAdmission.id, rejectReason.trim());
      success(`Admission request for ${selectedAdmission.student_name} rejected.`);
      setIsRejectModalOpen(false);
      loadData();
    } catch (err: any) {
      error(err.message || 'Rejection failed.');
    } finally {
      setIsSubmittingReject(false);
    }
  };

  const openCorrectionModal = (admission: any) => {
    setSelectedAdmission(admission);
    setCorrectionReason('');
    setIsCorrectionModalOpen(true);
  };

  const handleRequestCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdmission) return;
    if (!correctionReason.trim()) {
      error('Please provide a mandatory correction reason.');
      return;
    }

    setIsSubmittingCorrection(true);
    try {
      await api.requestCorrectionAdminQuotation(selectedAdmission.id, correctionReason.trim());
      success(`Correction requested from BDE for ${selectedAdmission.student_name}.`);
      setIsCorrectionModalOpen(false);
      loadData();
    } catch (err: any) {
      error(err.message || 'Failed to request correction.');
    } finally {
      setIsSubmittingCorrection(false);
    }
  };

  const filteredAdmissions = admissions
    .filter(a => {
      if (activeTab === 'APPROVED') {
        return (
          a.status === 'APPROVED' ||
          a.status === 'PENDING_SUPER_ADMIN_APPROVAL' ||
          a.status === 'ADMIN_APPROVED' ||
          a.status === 'FINAL_APPROVED' ||
          a.status === 'PAID'
        );
      }
      return (
        a.status === 'PENDING_ADMIN_APPROVAL' ||
        a.status === 'CORRECTION_REQUESTED' ||
        a.status === 'REJECTED'
      );
    })
    .filter(a => {
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        return (
          (a.student_name || '').toLowerCase().includes(q) ||
          (a.id || '').toLowerCase().includes(q) ||
          (a.lead_id || '').toLowerCase().includes(q) ||
          (a.course_title || '').toLowerCase().includes(q) ||
          (a.bde_name || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Overview Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-blue-500" />
            <span>Total Leads</span>
          </span>
          <div className="text-2xl font-black text-slate-900 tabular-nums">{overview.total_leads || 0}</div>
          <div className="text-[10px] text-slate-400">Paid enquiries logged</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-purple-500" />
            <span>New Admissions</span>
          </span>
          <div className="text-2xl font-black text-purple-700 tabular-nums">{overview.new_admissions || 0}</div>
          <div className="text-[10px] text-purple-500 font-semibold">Incoming BDE leads</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <CheckSquare className="w-3.5 h-3.5 text-amber-500" />
            <span>Pending Check</span>
          </span>
          <div className="text-2xl font-black text-amber-600 tabular-nums">{overview.pending_verification || 0}</div>
          <div className="text-[10px] text-amber-600 font-semibold">Student / Course review</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-orange-500" />
            <span>Pending Super Admin</span>
          </span>
          <div className="text-2xl font-black text-orange-600 tabular-nums">
            {admissions.filter(a => a.status === 'PENDING_SUPER_ADMIN_APPROVAL').length}
          </div>
          <div className="text-[10px] text-orange-600 font-semibold">Awaiting ID issuance</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
            <span>Verified Payments</span>
          </span>
          <div className="text-2xl font-black text-emerald-700 tabular-nums">{overview.successful_payments || 0}</div>
          <div className="text-[10px] text-emerald-600 font-semibold">Confirmed inflow</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5 text-rose-500" />
            <span>Rejected</span>
          </span>
          <div className="text-2xl font-black text-rose-600 tabular-nums">{overview.rejected_quotations || 0}</div>
          <div className="text-[10px] text-slate-400">Returned with reasons</div>
        </div>
      </div>

      {/* Main Tab Navigation & Search */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveTab('REQUESTS')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'REQUESTS'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span>Admission Verification Queue</span>
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] bg-purple-900/30 text-white">
                {admissions.filter(a => a.status === 'PENDING_ADMIN_APPROVAL').length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('APPROVED')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'APPROVED'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span>Super Admin Approval & Issued Credentials</span>
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-800">
                {
                  admissions.filter(
                    a =>
                      a.status === 'APPROVED' ||
                      a.status === 'PENDING_SUPER_ADMIN_APPROVAL' ||
                      a.status === 'ADMIN_APPROVED' ||
                      a.status === 'FINAL_APPROVED' ||
                      a.status === 'PAID'
                  ).length
                }
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search candidate, ID, course, BDE..."
                className="pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white w-64"
              />
            </div>

            <button
              onClick={loadData}
              disabled={isLoading}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
              title="Refresh admissions table"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* TAB 1: ADMISSION REQUESTS & VERIFICATION */}
        {activeTab === 'REQUESTS' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-3">Lead & Admission ID</th>
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Course Program</th>
                  <th className="py-3 px-3 text-right">Collected Amount</th>
                  <th className="py-3 px-3">Payment UTR</th>
                  <th className="py-3 px-3">Submitted By</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Verification & Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredAdmissions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      No admission requests pending verification. Post-payment BDE leads route directly to Super Admin approval.
                    </td>
                  </tr>
                ) : (
                  filteredAdmissions.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-mono font-bold text-purple-700 text-[11px]">{item.id}</div>
                        <div className="font-mono text-[10px] text-slate-400">{item.lead_id}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{item.student_name}</div>
                        <div className="text-[10px] text-slate-400">{item.student_phone}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 max-w-xs truncate">{item.course_title}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                        ₹{(item.quoted_amount || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                        {item.transaction_id || '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        <div className="font-semibold text-slate-800">{item.bde_name}</div>
                        <div className="text-[10px] text-slate-400">
                          {item.submission_timestamp
                            ? new Date(item.submission_timestamp).toLocaleDateString('en-IN')
                            : '—'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => {
                            setSelectedAdmission(item);
                            setIsRecordModalOpen(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] cursor-pointer"
                        >
                          Review Record
                        </button>

                        <button
                          onClick={() => openApproveModal(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                        >
                          Verify & Forward
                        </button>

                        <button
                          onClick={() => openCorrectionModal(item)}
                          className="px-2 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 font-bold text-[11px] cursor-pointer"
                        >
                          Correction
                        </button>

                        <button
                          onClick={() => openRejectModal(item)}
                          className="px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] cursor-pointer"
                        >
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: FORWARDED TO SUPER ADMIN & CREDENTIALS ISSUED */}
        {activeTab === 'APPROVED' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>Direct Super Admin Approval Workflow:</strong> BDEs log admissions only after payment collection. Leads route directly to Super Admin to generate the Student ID, Password (90-day access), and Tax Invoice.
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-3">Student Name</th>
                    <th className="py-3 px-3">Course</th>
                    <th className="py-3 px-3 text-right">Amount Paid</th>
                    <th className="py-3 px-3">UTR / Mode</th>
                    <th className="py-3 px-3">BDE Counselor</th>
                    <th className="py-3 px-3">Workflow Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {filteredAdmissions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No approved or pending Super Admin admissions yet.
                      </td>
                    </tr>
                  ) : (
                    filteredAdmissions.map(item => (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{item.student_name}</div>
                          <div className="font-mono text-[10px] text-purple-700">{item.id}</div>
                        </td>
                        <td className="py-3 px-3 text-slate-700 font-medium">{item.course_title}</td>
                        <td className="py-3 px-3 text-right font-mono font-black text-emerald-700 text-sm">
                          ₹{(item.final_payable_amount || item.approved_amount || item.quoted_amount || 0).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                          <div>{item.payment_mode || 'UPI'}</div>
                          <div className="text-[10px] text-slate-400">{item.transaction_id || 'VERIFIED'}</div>
                        </td>
                        <td className="py-3 px-3 text-slate-600">
                          <div className="font-bold text-slate-900">{item.bde_name || 'BDE'}</div>
                          <div className="text-[10px] text-slate-400">
                            {item.submission_timestamp
                              ? new Date(item.submission_timestamp).toLocaleDateString('en-IN')
                              : '—'}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap space-x-1.5">
                          <button
                            onClick={() => {
                              setSelectedAdmission(item);
                              setIsRecordModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] cursor-pointer"
                          >
                            Dossier
                          </button>
                          {item.whatsapp_share_url && (
                            <button
                              onClick={() => openExternalUrl(item.whatsapp_share_url)}
                              className="px-2.5 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[11px] cursor-pointer inline-flex items-center gap-1"
                            >
                              <span>WhatsApp</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: COMPLETE STUDENT RECORD & VERIFICATION */}
      {isRecordModalOpen && selectedAdmission && (
        <Modal
          isOpen={isRecordModalOpen}
          onClose={() => setIsRecordModalOpen(false)}
          title={`Admission Dossier: ${selectedAdmission.student_name}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5">
            <div className="bg-gradient-to-r from-purple-50 to-indigo-50 p-4 rounded-2xl border border-purple-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] font-bold text-purple-700 bg-white px-2.5 py-1 rounded-md border border-purple-200">
                  {selectedAdmission.id}
                </span>
                <h3 className="text-base font-extrabold text-slate-900 mt-1">{selectedAdmission.student_name}</h3>
                <p className="text-xs text-slate-500">
                  Enrolled Course: <strong className="text-slate-800">{selectedAdmission.course_title}</strong>
                </p>
              </div>

              <div className="text-right font-mono">
                <span className="text-xs text-slate-400">Collected Fee:</span>
                <div className="text-xl font-black text-emerald-700">
                  ₹{(selectedAdmission.quoted_amount || 0).toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-400">
                  UTR: {selectedAdmission.transaction_id || 'VERIFIED'}
                </div>
              </div>
            </div>

            {/* Verification Checklist */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
              <h4 className="text-xs font-extrabold uppercase text-slate-500">Academic Verification Controls</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-800">Student Identity</div>
                    <div className="text-[11px] text-slate-400">Mobile, email, and college credentials</div>
                  </div>
                  {selectedAdmission.student_verified ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Verified ✓</span>
                    </span>
                  ) : (
                    <button
                      onClick={() => handleVerify(selectedAdmission.id, 'student')}
                      className="px-3 py-1 bg-purple-50 text-purple-700 hover:bg-purple-100 font-bold text-xs rounded-lg cursor-pointer"
                    >
                      Verify Student
                    </button>
                  )}
                </div>

                <div className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-800">Course Fit</div>
                    <div className="text-[11px] text-slate-400">Curriculum track validation</div>
                  </div>
                  {selectedAdmission.course_verified ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Verified ✓</span>
                    </span>
                  ) : (
                    <button
                      onClick={() => handleVerify(selectedAdmission.id, 'course')}
                      className="px-3 py-1 bg-purple-50 text-purple-700 hover:bg-purple-100 font-bold text-xs rounded-lg cursor-pointer"
                    >
                      Verify Course
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Complete Student Info Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-white rounded-xl border border-slate-100 space-y-0.5">
                <span className="text-slate-400 font-bold text-[10px] uppercase">Mobile Number</span>
                <div className="font-mono font-semibold text-slate-800">{selectedAdmission.student_phone}</div>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-100 space-y-0.5">
                <span className="text-slate-400 font-bold text-[10px] uppercase">WhatsApp</span>
                <div className="font-mono font-semibold text-slate-800">
                  {selectedAdmission.student_whatsapp || selectedAdmission.student_phone}
                </div>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-100 space-y-0.5">
                <span className="text-slate-400 font-bold text-[10px] uppercase">Email</span>
                <div className="font-semibold text-slate-800 truncate">{selectedAdmission.student_email}</div>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-100 space-y-0.5">
                <span className="text-slate-400 font-bold text-[10px] uppercase">College</span>
                <div className="font-semibold text-slate-800">{selectedAdmission.college}</div>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-100 space-y-0.5">
                <span className="text-slate-400 font-bold text-[10px] uppercase">Qualification</span>
                <div className="font-semibold text-slate-800">
                  {selectedAdmission.qualification || 'B.Tech'} · {selectedAdmission.year || '2026'}
                </div>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-100 space-y-0.5">
                <span className="text-slate-400 font-bold text-[10px] uppercase">Submitted By BDE</span>
                <div className="font-semibold text-slate-800">{selectedAdmission.bde_name}</div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsRecordModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Close Dossier
              </button>
              {selectedAdmission.status === 'PENDING_ADMIN_APPROVAL' && (
                <button
                  type="button"
                  onClick={() => {
                    setIsRecordModalOpen(false);
                    openApproveModal(selectedAdmission);
                  }}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-all shadow-sm cursor-pointer"
                >
                  Verify Payment & Forward
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL: PAYMENT RECEIPT VERIFICATION & FORWARD TO SUPER ADMIN */}
      {isApproveModalOpen && selectedAdmission && (
        <Modal
          isOpen={isApproveModalOpen}
          onClose={() => setIsApproveModalOpen(false)}
          title={`Verify Payment Receipt: ${selectedAdmission.student_name}`}
          maxWidth="max-w-xl"
        >
          <div className="space-y-4">
            <div className="p-3.5 bg-gradient-to-br from-emerald-50 to-purple-50 rounded-2xl border border-emerald-200 space-y-2 text-xs">
              <div className="flex justify-between items-center text-slate-600">
                <span>Selected Course:</span>
                <span className="font-bold text-slate-900">{selectedAdmission.course_title}</span>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span>Payment Amount Collected:</span>
                <span className="font-mono font-extrabold text-emerald-700 text-sm">
                  ₹{(selectedAdmission.quoted_amount || selectedAdmission.final_payable_amount || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span>Payment Mode & Transaction UTR:</span>
                <span className="font-mono font-bold text-purple-700">
                  {selectedAdmission.payment_mode || 'UPI'} · {selectedAdmission.transaction_id || 'UTR_SUBMITTED'}
                </span>
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-3">
              <label className="block text-xs font-black uppercase tracking-wider text-slate-700">
                Admin Payment Verification Status *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { value: 'PAYMENT_CONFIRMED', label: 'Payment Confirmed' },
                  { value: 'PAYMENT_UNDER_INVESTIGATION', label: 'Under Investigation' },
                  { value: 'PAYMENT_REJECTED', label: 'Payment Rejected' },
                ].map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPaymentVerificationStatus(opt.value as any)}
                    className={`p-2.5 rounded-xl text-xs font-bold border text-center transition-all cursor-pointer ${
                      paymentVerificationStatus === opt.value
                        ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Admin Verification Notes</label>
                <textarea
                  rows={2}
                  value={adminRemarks}
                  onChange={e => setAdminRemarks(e.target.value)}
                  placeholder="Enter bank UTR verification notes..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl p-3 bg-white flex flex-col items-center text-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Dynamic Admission Verification QR
              </span>
              <DeploriXQRCode
                value={selectedAdmission.id}
                type="BOOKING"
                size={110}
                title="DeploriX Payment Verification"
                subtitle={selectedAdmission.student_name}
                details={{
                  admission_id: selectedAdmission.id,
                  student_name: selectedAdmission.student_name,
                  course: selectedAdmission.course_title,
                  amount: `INR ${selectedAdmission.quoted_amount || 0}`,
                  utr: selectedAdmission.transaction_id || 'VERIFIED',
                  admin_checker: user?.name,
                  verification_status: paymentVerificationStatus,
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    generateAndDownloadBookingReceiptPdf({
                      booking_id: selectedAdmission.id,
                      student_name: selectedAdmission.student_name,
                      student_phone: selectedAdmission.student_phone,
                      student_email: selectedAdmission.student_email,
                      course_title: selectedAdmission.course_title,
                      amount_paid: selectedAdmission.quoted_amount || 0,
                      payment_mode: selectedAdmission.payment_mode || 'UPI',
                      transaction_id: selectedAdmission.transaction_id || 'UTR_VERIFIED',
                      bde_name: selectedAdmission.bde_name || 'BDE Counselor',
                      booking_date: selectedAdmission.submission_timestamp || new Date().toISOString(),
                      status: paymentVerificationStatus,
                    });
                    success('Booking Receipt PDF downloaded!');
                  }}
                  className="px-3 py-2 text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    shareOnWhatsAppWithPdf(
                      selectedAdmission.student_phone,
                      selectedAdmission.student_name,
                      'BOOKING_RECEIPT',
                      `DeploriX_Booking_${selectedAdmission.id}.pdf`,
                      selectedAdmission.id,
                      selectedAdmission.course_title,
                      `Hello ${selectedAdmission.student_name}! Your course admission for ${selectedAdmission.course_title} has been verified and forwarded to Super Admin for official Student ID, Password (90-day access), and Tax Invoice issuance.`
                    );
                    success('Downloaded PDF & opened WhatsApp!');
                  }}
                  className="px-3 py-2 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-xl cursor-pointer flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share WhatsApp (PDF)</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsApproveModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isVerifyingPayment}
                  onClick={() => handleVerifyPaymentAndSendToSuperAdmin(selectedAdmission)}
                  className="px-5 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 rounded-xl transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                  {isVerifyingPayment ? 'Forwarding...' : 'Confirm Payment & Send to Super Admin'}
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL: REJECT ADMISSION */}
      {isRejectModalOpen && selectedAdmission && (
        <Modal
          isOpen={isRejectModalOpen}
          onClose={() => setIsRejectModalOpen(false)}
          title={`Reject Admission: ${selectedAdmission.student_name}`}
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleRejectQuotation} className="space-y-4">
            <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-xs text-rose-800">
              Rejecting this request will notify BDE <strong>{selectedAdmission.bde_name}</strong>.
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">Mandatory Rejection Reason *</label>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                placeholder="Enter reason for rejection..."
                className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsRejectModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingReject}
                className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl cursor-pointer"
              >
                {isSubmittingReject ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL: REQUEST CORRECTION */}
      {isCorrectionModalOpen && selectedAdmission && (
        <Modal
          isOpen={isCorrectionModalOpen}
          onClose={() => setIsCorrectionModalOpen(false)}
          title={`Request Correction: ${selectedAdmission.student_name}`}
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleRequestCorrection} className="space-y-4">
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800">
              Specify what details or UTR records the BDE must verify.
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">Correction Instructions for BDE *</label>
              <textarea
                rows={3}
                required
                value={correctionReason}
                onChange={e => setCorrectionReason(e.target.value)}
                placeholder="Enter correction instructions..."
                className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsCorrectionModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingCorrection}
                className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50 rounded-xl cursor-pointer"
              >
                {isSubmittingCorrection ? 'Sending...' : 'Send Correction to BDE'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
