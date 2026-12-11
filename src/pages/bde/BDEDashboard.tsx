import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { pushSuperAdminLeadAlert } from '../../services/firebase.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNotification } from '../../context/NotificationContext.tsx';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { DeploriXQRCode } from '../../components/common/DeploriXQRCode.tsx';
import { generateAndDownloadBookingReceiptPdf, shareOnWhatsAppWithPdf } from '../../utils/deplorixPdfBrandKit.ts';
import {
  Users,
  DollarSign,
  Clock,
  Sparkles,
  ArrowRight,
  UserCheck,
  CheckCircle2,
  Plus,
  FileText,
  Lock,
  RefreshCw,
  CreditCard,
  Download,
  Share2,
  QrCode,
  ShieldCheck,
} from 'lucide-react';

interface BDEDashboardProps {
  onNavigate: (path: string) => void;
}

export const BDEDashboard: React.FC<BDEDashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { success, error } = useNotification();

  const [metrics, setMetrics] = useState<any>({
    total_leads: 0,
    new_leads: 0,
    contacted_leads: 0,
    followups_pending: 0,
    admission_requests_submitted: 0,
    approval_pending: 0,
    approved_quotations: 0,
    successful_payments: 0,
    total_admissions_converted: 0,
  });

  const [paymentTracking, setPaymentTracking] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Post-Payment Lead & Admission Form (BDE submits ONLY AFTER collecting payment -> routes directly to Super Admin)
  const [isNewAdmissionModal, setIsNewAdmissionModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    whatsapp_number: '',
    email: '',
    college: '',
    qualification: 'B.Tech / B.E.',
    year: String(new Date().getFullYear()),
    city: '',
    course_id: '',
    learning_mode: 'HYBRID',
    source: 'DIRECT',
    expected_joining_date: new Date().toISOString().split('T')[0],
    remarks: '',
    payment_amount: '',
    payment_mode: 'UPI',
    transaction_id: '',
    payment_date: new Date().toISOString().split('T')[0],
    payment_proof_notes: '',
    bde_declaration_confirmed: false,
  });
  const [isSubmittingLead, setIsSubmittingLead] = useState(false);

  // Receipt & QR Code Modals
  const [bookingReceiptData, setBookingReceiptData] = useState<any | null>(null);
  const [isBookingReceiptModal, setIsBookingReceiptModal] = useState(false);
  const [selectedLeadForQr, setSelectedLeadForQr] = useState<any | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [metricsRes, trackingRes, coursesRes, leadsRes] = await Promise.all([
        api.getBdeOverviewMetrics().catch(() => null),
        api.getBdePaymentTracking().catch(() => []),
        api.getCourses().catch(() => []),
        api.getLeads().catch(() => []),
      ]);

      if (metricsRes) {
        setMetrics({
          total_leads: Number(metricsRes.total_leads || 0),
          new_leads: Number(metricsRes.new_leads || 0),
          contacted_leads: Number(metricsRes.contacted_leads || 0),
          followups_pending: Number(metricsRes.followups_pending || 0),
          admission_requests_submitted: Number(metricsRes.admission_requests_submitted || 0),
          approval_pending: Number(metricsRes.approval_pending || 0),
          approved_quotations: Number(metricsRes.approved_quotations || 0),
          successful_payments: Number(metricsRes.successful_payments || 0),
          total_admissions_converted: Number(metricsRes.total_admissions_converted || 0),
        });
      }
      if (trackingRes) setPaymentTracking(trackingRes);
      if (coursesRes && coursesRes.length > 0) {
        setCourses(coursesRes);
        setFormData(prev => (prev.course_id ? prev : { ...prev, course_id: coursesRes[0].id }));
      }
      if (leadsRes) setLeads(leadsRes);
    } catch (err) {
      console.error('Failed to load BDE dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const selectedCourse = courses.find(c => c.id === formData.course_id) || courses[0];
  const standardFee = Number(selectedCourse?.fee || 0);
  const numericPayment = Number(formData.payment_amount || 0);
  const calculatedDiscount = standardFee > 0 && numericPayment > 0 ? Math.max(0, standardFee - numericPayment) : 0;

  const handleCreateAdmissionLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.phone.trim() || !formData.email.trim()) {
      error('Please complete Name, Mobile Number, and Email Address.');
      return;
    }

    const numAmt = Number(formData.payment_amount);
    if (!numAmt || numAmt <= 0) {
      error('Payment must be collected first before creating a lead. Enter the collected amount.');
      return;
    }

    if (!formData.transaction_id.trim()) {
      error('Please enter the Payment Transaction Reference / UTR Number.');
      return;
    }

    if (!formData.bde_declaration_confirmed) {
      error('Please confirm that payment has been collected prior to lead creation.');
      return;
    }

    setIsSubmittingLead(true);
    try {
      const res = await api.bookAdmissionWithPayment({
        ...formData,
        course_id: formData.course_id || courses[0]?.id,
      });

      const chosenCourseTitle = res.lead?.course_interest || selectedCourse?.title || 'DeploriX Program';
      await pushSuperAdminLeadAlert(formData.name.trim(), chosenCourseTitle, numAmt, user?.name);

      success(res.message || `Post-payment lead created for ${formData.name} and routed directly to Super Admin.`);
      setIsNewAdmissionModal(false);
      setBookingReceiptData({
        lead: res.lead,
        admission: res.admission,
        payment: res.payment,
      });
      setIsBookingReceiptModal(true);
      setFormData(prev => ({
        ...prev,
        name: '',
        phone: '',
        whatsapp_number: '',
        email: '',
        college: '',
        city: '',
        remarks: '',
        payment_amount: '',
        transaction_id: '',
        payment_proof_notes: '',
        bde_declaration_confirmed: false,
      }));
      await loadAllData();
    } catch (err: any) {
      error(err.message || 'Failed to submit post-payment admission lead.');
    } finally {
      setIsSubmittingLead(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner Header */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>BDE POST-PAYMENT ADMISSIONS DESK</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Admissions Pipeline, <span className="text-purple-600">{user?.name}</span>
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            DeploriX ID: <span className="font-mono font-bold text-slate-700">{user?.deplorix_id}</span> · Create leads after payment collection to route directly to Super Admin for ID & Password generation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setIsNewAdmissionModal(true)}
            className="px-5 py-3 rounded-2xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/25 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Paid Admission Lead</span>
          </button>

          <button
            onClick={loadAllData}
            className="p-3 rounded-2xl text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
            title="Refresh pipeline metrics"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Zero-Baseline Live Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-blue-500" />
            <span>Total Leads</span>
          </span>
          <div className="text-2xl font-black text-slate-900 tabular-nums">{metrics.total_leads}</div>
          <div className="text-[10px] text-slate-400">Paid leads created</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-orange-500" />
            <span>Super Admin Queue</span>
          </span>
          <div className="text-2xl font-black text-orange-600 tabular-nums">{metrics.approval_pending}</div>
          <div className="text-[10px] text-orange-600 font-semibold">Awaiting ID issuance</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-indigo-600" />
            <span>Submissions</span>
          </span>
          <div className="text-2xl font-black text-slate-900 tabular-nums">{metrics.admission_requests_submitted}</div>
          <div className="text-[10px] text-slate-400">Sent to Super Admin</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-teal-500" />
            <span>Paid Verified</span>
          </span>
          <div className="text-2xl font-black text-teal-600 tabular-nums">{metrics.successful_payments}</div>
          <div className="text-[10px] text-teal-600 font-semibold">Direct fee receipts</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>Approved</span>
          </span>
          <div className="text-2xl font-black text-emerald-600 tabular-nums">{metrics.approved_quotations}</div>
          <div className="text-[10px] text-emerald-600 font-semibold">Super Admin cleared</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            <span>Follow-ups</span>
          </span>
          <div className="text-2xl font-black text-amber-600 tabular-nums">{metrics.followups_pending}</div>
          <div className="text-[10px] text-amber-600 font-semibold">Scheduled</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-purple-500" />
            <span>New Today</span>
          </span>
          <div className="text-2xl font-black text-purple-700 tabular-nums">{metrics.new_leads}</div>
          <div className="text-[10px] text-purple-500 font-semibold">Logged entries</div>
        </div>

        <div className="bg-gradient-to-br from-purple-900 to-indigo-950 rounded-2xl p-4 text-white shadow-xs space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-purple-200 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>IDs Issued</span>
          </span>
          <div className="text-2xl font-black text-white tabular-nums">{metrics.total_admissions_converted}</div>
          <div className="text-[10px] text-emerald-300 font-semibold">90-day active students</div>
        </div>
      </div>

      {/* Post-Payment Leads Queue */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-purple-600" />
              <span>Post-Payment Leads Routed to Super Admin</span>
            </h2>
            <p className="text-xs text-slate-500">
              All leads created after fee collection bypass payment links and route directly to Super Admin for Student ID & Password issuance.
            </p>
          </div>

          <button
            onClick={() => onNavigate('/bde/leads')}
            className="text-xs font-bold text-purple-700 hover:text-purple-800 flex items-center gap-1.5 cursor-pointer"
          >
            <span>Open Full Leads CRM</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {leads.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            No post-payment leads submitted yet. Click &ldquo;New Paid Admission Lead&rdquo; after collecting payment to send an admission directly to Super Admin.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-3">Lead ID</th>
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Mobile & Email</th>
                  <th className="py-3 px-3">College</th>
                  <th className="py-3 px-3">Course</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {leads.slice(0, 8).map(lead => (
                  <tr key={lead.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-purple-700 text-[11px]">{lead.id}</td>
                    <td className="py-3 px-3 font-bold text-slate-900">{lead.name}</td>
                    <td className="py-3 px-3 font-mono text-slate-600">
                      <div>{lead.phone}</div>
                      <div className="text-[10px] text-slate-400 font-sans">{lead.email}</div>
                    </td>
                    <td className="py-3 px-3 text-slate-600">{lead.college || '—'}</td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{lead.course_interest}</td>
                    <td className="py-3 px-3">
                      <StatusBadge status={lead.status} />
                    </td>
                    <td className="py-3 px-3 text-right">
                      {lead.status === 'PENDING_SUPER_ADMIN_APPROVAL' || lead.status === 'BOOKING_DONE' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 text-amber-700 text-[11px] font-bold border border-amber-200">
                            <Lock className="w-3 h-3" />
                            <span>With Super Admin</span>
                          </span>
                          <button
                            onClick={() => {
                              setSelectedLeadForQr(lead);
                              setIsQrModalOpen(true);
                            }}
                            title="View Verification QR"
                            className="p-1.5 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 transition-colors cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              generateAndDownloadBookingReceiptPdf({
                                booking_id: lead.id,
                                student_name: lead.name,
                                student_phone: lead.phone,
                                student_email: lead.email,
                                course_title: lead.course_interest,
                                amount_paid: lead.booking_details?.final_amount || lead.budget || 0,
                                payment_mode: lead.booking_details?.payment_mode || 'UPI',
                                transaction_id: lead.booking_details?.transaction_id || 'VERIFIED',
                                bde_name: lead.assigned_bde_name || user?.name || 'BDE Counselor',
                                booking_date: lead.booking_details?.booking_date || lead.created_at,
                                status: lead.status,
                              });
                              success('Receipt PDF downloaded!');
                            }}
                            title="Download Receipt PDF"
                            className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              shareOnWhatsAppWithPdf(
                                lead.phone,
                                lead.name,
                                'BOOKING_RECEIPT',
                                `DeploriX_Receipt_${lead.id}.pdf`,
                                lead.id,
                                lead.course_interest,
                                `Hello ${lead.name}! Your paid admission for ${lead.course_interest} is queued with Super Admin for Student ID & Password issuance (Ref: ${lead.booking_details?.transaction_id || 'VERIFIED'}).`
                              );
                              success('WhatsApp notification ready for exact mobile number!');
                            }}
                            title="Share Receipt on WhatsApp"
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : lead.status === 'ENROLLED' || lead.status === 'PAID' || lead.status === 'ID_ISSUED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>ID Issued</span>
                        </span>
                      ) : (
                        <button
                          onClick={() => onNavigate('/bde/leads')}
                          className="px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 font-bold text-xs cursor-pointer"
                        >
                          Manage Lead
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* BDE Post-Payment Reconciliation Ledger */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <span>Submitted Paid Admissions & Approval Status</span>
            </h2>
            <p className="text-xs text-slate-500">
              Read-only audit of collected fees submitted to Super Admin for Student ID, Password, and Tax Invoice issuance.
            </p>
          </div>
          <span className="text-xs font-bold text-slate-400">Showing {paymentTracking.length} Records</span>
        </div>

        {paymentTracking.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            No submitted admissions yet (0 records).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-3">Admission ID</th>
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Course</th>
                  <th className="py-3 px-3 text-right">Fee Paid</th>
                  <th className="py-3 px-3">Super Admin Approval</th>
                  <th className="py-3 px-3">Payment Status</th>
                  <th className="py-3 px-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {paymentTracking.map((item, idx) => (
                  <tr key={item.admission_request_id || idx} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-purple-700 text-[11px]">{item.admission_request_id}</td>
                    <td className="py-3 px-3 font-bold text-slate-900">{item.student_name}</td>
                    <td className="py-3 px-3 text-slate-700">{item.course_title}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-purple-700 tabular-nums">
                      ₹{Number(item.approved_amount ?? item.quoted_amount ?? 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={item.approval_status || 'PENDING_SUPER_ADMIN_APPROVAL'} />
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={item.payment_status || 'PAID'} />
                    </td>
                    <td className="py-3 px-3 text-[11px] text-slate-500 font-mono">
                      {item.payment_date ? new Date(item.payment_date).toLocaleDateString('en-IN') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: NEW PAID ADMISSION LEAD */}
      {isNewAdmissionModal && (
        <Modal
          isOpen={isNewAdmissionModal}
          onClose={() => setIsNewAdmissionModal(false)}
          title="Register Post-Payment Admission Lead"
          maxWidth="max-w-2xl"
        >
          <form onSubmit={handleCreateAdmissionLead} className="space-y-4">
            <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-100 flex items-center justify-between text-xs text-purple-900">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0" />
                <span>Counselor: <strong>{user?.name}</strong> ({user?.deplorix_id})</span>
              </div>
              <span className="font-bold text-[11px] text-purple-700">Routes Directly to Super Admin</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Student Full Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Student legal name"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  placeholder="student@email.com"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mobile / WhatsApp Number *</label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={e => setFormData({ ...formData, phone: e.target.value, whatsapp_number: e.target.value })}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">College / Institute Name *</label>
                <input
                  type="text"
                  required
                  value={formData.college}
                  onChange={e => setFormData({ ...formData, college: e.target.value })}
                  placeholder="College name"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Course Selected *</label>
                <select
                  value={formData.course_id}
                  onChange={e => setFormData({ ...formData, course_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-medium"
                >
                  {courses.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.title} (Standard Fee: ₹{Number(c.fee || 0).toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  value={formData.city}
                  onChange={e => setFormData({ ...formData, city: e.target.value })}
                  placeholder="City"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>
            </div>

            {/* Mandatory Collected Payment Box */}
            <div className="bg-purple-50/70 rounded-2xl p-4 border border-purple-200/80 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-purple-700" />
                  <span className="text-xs font-black text-purple-950 uppercase tracking-wider">
                    Collected Fee Details *
                  </span>
                </div>
                <span className="text-[10px] font-bold text-emerald-700">Payment Collected Prior to Lead Creation</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">Fee Amount Collected (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.payment_amount}
                    onChange={e => setFormData({ ...formData, payment_amount: e.target.value })}
                    placeholder="Enter exact paid amount"
                    className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-white border border-purple-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/30"
                  />
                  <div className="flex items-center gap-1.5 mt-1.5">
                    {['3800', '4000', '4500', '5000'].map(preset => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setFormData({ ...formData, payment_amount: preset })}
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-lg transition-colors cursor-pointer ${
                          formData.payment_amount === preset
                            ? 'bg-purple-600 text-white'
                            : 'bg-white text-purple-700 border border-purple-200 hover:bg-purple-100'
                        }`}
                      >
                        ₹{Number(preset).toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">Payment Mode *</label>
                  <select
                    value={formData.payment_mode}
                    onChange={e => setFormData({ ...formData, payment_mode: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs font-bold bg-white border border-purple-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/30"
                  >
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="BANK_TRANSFER">Bank Transfer / IMPS / NEFT</option>
                    <option value="CASH">Cash Deposit</option>
                  </select>
                  <div className="text-[10px] text-slate-500 mt-1.5 flex justify-between">
                    <span>Course Standard: ₹{standardFee.toLocaleString()}</span>
                    <span className="font-bold text-emerald-700">Concession: ₹{calculatedDiscount.toLocaleString()}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">Transaction Ref / UTR Number *</label>
                  <input
                    type="text"
                    required
                    value={formData.transaction_id}
                    onChange={e => setFormData({ ...formData, transaction_id: e.target.value })}
                    placeholder="UTR or Receipt Ref"
                    className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-white border border-purple-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/30 uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">Payment Date *</label>
                  <input
                    type="date"
                    required
                    value={formData.payment_date}
                    onChange={e => setFormData({ ...formData, payment_date: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs font-mono bg-white border border-purple-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/30"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-purple-200/90 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={formData.bde_declaration_confirmed}
                  onChange={e => setFormData({ ...formData, bde_declaration_confirmed: e.target.checked })}
                  className="w-4 h-4 mt-0.5 text-purple-600 rounded focus:ring-purple-500 border-slate-300 cursor-pointer"
                />
                <span className="text-[11px] font-bold text-slate-800 leading-snug">
                  I confirm that full payment of ₹{numericPayment.toLocaleString()} has already been collected prior to submitting this lead to Super Admin.
                </span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsNewAdmissionModal(false)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingLead}
                className="px-5 py-2.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 rounded-xl transition-all shadow-md shadow-purple-600/20 cursor-pointer"
              >
                {isSubmittingLead ? 'Submitting to Super Admin...' : 'Submit Paid Lead to Super Admin'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL: RECEIPT & QR VERIFICATION */}
      {isBookingReceiptModal && bookingReceiptData && (
        <Modal
          isOpen={isBookingReceiptModal}
          onClose={() => setIsBookingReceiptModal(false)}
          title="Paid Lead Sent to Super Admin"
          maxWidth="max-w-xl"
        >
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="font-extrabold text-xs">Routed to Super Admin Queue</h4>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  Super Admin can now approve and directly generate Student ID, Password (valid 90 days), and Tax Invoice for {bookingReceiptData.lead.name}.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Lead ID:</span>
                <span className="font-mono font-bold text-purple-700">{bookingReceiptData.lead.id}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Student Name:</span>
                <span className="font-bold text-slate-900">{bookingReceiptData.lead.name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Course:</span>
                <span className="font-bold text-slate-900">{bookingReceiptData.lead.course_interest}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Amount Collected:</span>
                <span className="font-mono font-extrabold text-emerald-700">₹{Number(bookingReceiptData.payment?.paid_amount || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Mode & UTR:</span>
                <span className="font-mono font-bold text-slate-800">{bookingReceiptData.payment?.provider} · {bookingReceiptData.payment?.transaction_id}</span>
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl p-4 bg-white flex flex-col items-center text-center">
              <DeploriXQRCode
                value={bookingReceiptData.lead.id}
                type="BOOKING"
                size={140}
                title="DeploriX Academy Payment Record"
                subtitle={bookingReceiptData.lead.name}
                details={{
                  lead_id: bookingReceiptData.lead.id,
                  student_name: bookingReceiptData.lead.name,
                  course: bookingReceiptData.lead.course_interest,
                  amount_paid: `INR ${bookingReceiptData.payment?.paid_amount || 0}`,
                  transaction_id: bookingReceiptData.payment?.transaction_id || 'VERIFIED',
                  status: 'PENDING_SUPER_ADMIN_APPROVAL',
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  generateAndDownloadBookingReceiptPdf({
                    booking_id: bookingReceiptData.lead.id,
                    student_name: bookingReceiptData.lead.name,
                    student_phone: bookingReceiptData.lead.phone,
                    student_email: bookingReceiptData.lead.email,
                    course_title: bookingReceiptData.lead.course_interest,
                    amount_paid: bookingReceiptData.payment?.paid_amount || 0,
                    payment_mode: bookingReceiptData.payment?.provider || 'UPI',
                    transaction_id: bookingReceiptData.payment?.transaction_id || 'VERIFIED',
                    bde_name: user?.name || 'BDE Counselor',
                    booking_date: bookingReceiptData.lead.created_at,
                    status: 'PENDING_SUPER_ADMIN_APPROVAL',
                  });
                  success('Receipt PDF downloaded!');
                }}
                className="py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Receipt PDF</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  shareOnWhatsAppWithPdf(
                    bookingReceiptData.lead.phone,
                    bookingReceiptData.lead.name,
                    'BOOKING_RECEIPT',
                    `DeploriX_Receipt_${bookingReceiptData.lead.id}.pdf`,
                    bookingReceiptData.lead.id,
                    bookingReceiptData.lead.course_interest,
                    `Hello ${bookingReceiptData.lead.name}! Your paid admission for ${bookingReceiptData.lead.course_interest} (₹${Number(bookingReceiptData.payment?.paid_amount || 0).toLocaleString()}, Ref: ${bookingReceiptData.payment?.transaction_id || 'VERIFIED'}) has been submitted to Super Admin for Student ID & Password issuance.`
                  );
                  success('Opened WhatsApp dispatch for registered mobile number!');
                }}
                className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Send WhatsApp Confirmation</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL: DYNAMIC QR INSPECTOR */}
      {isQrModalOpen && selectedLeadForQr && (
        <Modal
          isOpen={isQrModalOpen}
          onClose={() => setIsQrModalOpen(false)}
          title={`Admission Verification · ${selectedLeadForQr.name}`}
          maxWidth="max-w-md"
        >
          <div className="flex flex-col items-center text-center p-2 space-y-3">
            <DeploriXQRCode
              value={selectedLeadForQr.id}
              type="BOOKING"
              size={180}
              title={selectedLeadForQr.name}
              subtitle={selectedLeadForQr.course_interest}
              details={{
                lead_id: selectedLeadForQr.id,
                name: selectedLeadForQr.name,
                course: selectedLeadForQr.course_interest,
                amount: `INR ${selectedLeadForQr.booking_details?.final_amount || selectedLeadForQr.budget || 0}`,
                utr: selectedLeadForQr.booking_details?.transaction_id || 'VERIFIED',
                status: selectedLeadForQr.status,
              }}
            />
            <button
              onClick={() => setIsQrModalOpen(false)}
              className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
            >
              Close Inspector
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};
