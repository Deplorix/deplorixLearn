import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNotification } from '../../context/NotificationContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { subscribeToNotifications, pushStudentCredentialsActivatedAlert } from '../../services/firebase.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { DeploriXQRCode } from '../../components/common/DeploriXQRCode.tsx';
import {
  generateAndDownloadInvoicePdf,
  generateAndDownloadAdmissionConfirmationPdf,
} from '../../utils/deplorixPdfBrandKit.ts';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  Phone,
  Building,
  MessageSquare,
  FileCheck2,
  ArrowRight,
  KeyRound,
  Download,
  Copy,
  UserPlus,
  DollarSign,
} from 'lucide-react';

interface SuperAdminApprovalsPageProps {
  onNavigate?: (path: string) => void;
}

export const SuperAdminApprovalsPage: React.FC<SuperAdminApprovalsPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { success, error: toastError } = useNotification();

  const [pendingLeads, setPendingLeads] = useState<any[]>([]);
  const [coursesList, setCoursesList] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedLead, setSelectedLead] = useState<any | null>(null);

  // Reject modal
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('Payment reference requires verification.');
  const [isProcessing, setIsProcessing] = useState(false);

  // Direct Issue ID & Password Modal (No Payment Link)
  const [directModalOpen, setDirectModalOpen] = useState(false);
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
    transaction_id: '',
  });
  const [isDirectSubmitting, setIsDirectSubmitting] = useState(false);

  // Approve & Issue Credentials Modal for BDE Post-Payment Lead
  const [credentialModalOpen, setCredentialModalOpen] = useState(false);
  const [credentialSuccessModalOpen, setCredentialSuccessModalOpen] = useState(false);
  const [customStudentId, setCustomStudentId] = useState('');
  const [customTempPassword, setCustomTempPassword] = useState('');
  const [selectedCourseForIssuance, setSelectedCourseForIssuance] = useState('crs_02');
  const [selectedMentor, setSelectedMentor] = useState('');
  const [credentialResult, setCredentialResult] = useState<any | null>(null);
  const [isIssuingCredentials, setIsIssuingCredentials] = useState(false);

  useEffect(() => {
    fetchPendingApprovals();
  }, []);

  useRealtimeRefresh(() => {
    fetchPendingApprovals();
  }, ['LEAD', 'PAYMENT', 'STUDENT', 'USER']);

  // Real-time Firestore listener so newly created post-payment BDE leads appear live
  useEffect(() => {
    if (!user?.id) return;
    const unsub = subscribeToNotifications(
      user.id,
      user.role,
      () => {},
      () => {
        fetchPendingApprovals();
      }
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [user?.id, user?.role]);

  const fetchPendingApprovals = async () => {
    setIsLoading(true);
    try {
      const [pending, coursesData, mentorsData] = await Promise.all([
        api.getPendingBookings().catch(() => []),
        api.getCourses().catch(() => []),
        api.getMentors().catch(() => []),
      ]);
      setPendingLeads(Array.isArray(pending) ? pending : []);
      if (Array.isArray(coursesData) && coursesData.length > 0) {
        setCoursesList(coursesData);
      }
      if (Array.isArray(mentorsData) && mentorsData.length > 0) {
        setMentors(mentorsData);
        setSelectedMentor((prev) => prev || mentorsData[0].user_id || mentorsData[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const genStudentId = () =>
    `DLX-STU-${new Date().getFullYear()}-${String(Math.floor(10000 + Math.random() * 90000))}`;
  const genPassword = () =>
    `DLX#${Math.floor(1000 + Math.random() * 9000)}@${new Date().getFullYear()}`;

  const handleOpenDirectModal = () => {
    const defCourse = coursesList.find((c) => c.id === 'crs_03') || coursesList[0];
    setDirectForm({
      name: '',
      phone: '',
      email: '',
      college: '',
      course_id: defCourse?.id || 'crs_03',
      price: defCourse?.fee ? String(defCourse.fee) : '',
      mentor_id: mentors[0]?.user_id || mentors[0]?.id || '',
      student_id_custom: genStudentId(),
      temp_password: genPassword(),
      transaction_id: '',
    });
    setDirectModalOpen(true);
  };

  const handleSubmitDirectIssue = async (e: React.FormEvent) => {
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
        transaction_id: directForm.transaction_id.trim() || undefined,
      });

      await pushStudentCredentialsActivatedAlert(
        res.user_id,
        directForm.name.trim(),
        res.student_id,
        res.course_title,
        res.valid_until
      ).catch(() => {});

      setDirectModalOpen(false);
      setCredentialResult({
        ...res,
        lead: res.lead || {
          name: directForm.name.trim(),
          phone: res.phone_dispatched_to || directForm.phone.trim(),
          email: res.email_dispatched_to || directForm.email.trim(),
          college: directForm.college.trim(),
          course_interest: res.course_title,
        },
      });
      setCredentialSuccessModalOpen(true);
      success(`Student ID ${res.student_id} issued for ${directForm.name.trim()}!`);
      await fetchPendingApprovals();
    } catch (err: any) {
      toastError(err.message || 'Failed to issue credentials directly.');
    } finally {
      setIsDirectSubmitting(false);
    }
  };

  const handleOpenIssueCredentials = (lead: any) => {
    setSelectedLead(lead);
    setCustomStudentId(genStudentId());
    setCustomTempPassword(genPassword());
    setSelectedMentor(lead.booking_details?.mentor_id || mentors[0]?.user_id || mentors[0]?.id || '');

    const ci = (lead.course_interest || lead.booking_details?.course_title || '').toLowerCase();
    const targetCrs =
      lead.booking_details?.course_id ||
      (ci.includes('python') ? 'crs_03' :
       ci.includes('java') ? 'crs_02' :
       ci.includes('ui') || ci.includes('ux') ? 'crs_06' :
       ci.includes('marketing') ? 'crs_04' :
       ci.includes('human') || ci.includes('hr') ? 'crs_05' : 'crs_01');
    setSelectedCourseForIssuance(targetCrs);
    setCredentialModalOpen(true);
  };

  const handleExecuteIssueCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) return;
    setIsIssuingCredentials(true);
    try {
      const res = await api.superAdminIssueCredentialsAndInvoice(selectedLead.id, {
        student_id_custom: customStudentId.trim(),
        temp_password: customTempPassword.trim(),
        mentor_id: selectedMentor || undefined,
        course_id: selectedCourseForIssuance,
      });

      await pushStudentCredentialsActivatedAlert(
        res.user_id,
        selectedLead.name,
        res.student_id,
        res.course_title,
        res.valid_until
      ).catch(() => {});

      setCredentialModalOpen(false);
      setCredentialResult({
        ...res,
        lead: selectedLead,
      });
      setCredentialSuccessModalOpen(true);
      success(`Approved & issued ID ${res.student_id} for ${selectedLead.name}!`);
      await fetchPendingApprovals();
    } catch (err: any) {
      toastError(err.message || 'Failed to issue student credentials and invoice.');
    } finally {
      setIsIssuingCredentials(false);
    }
  };

  const executeReject = async () => {
    if (!selectedLead) return;
    setIsProcessing(true);
    try {
      await api.rejectBooking(selectedLead.id, rejectReason);
      setRejectModalOpen(false);
      success(`Returned lead ${selectedLead.name} to BDE.`);
      await fetchPendingApprovals();
    } catch (err: any) {
      toastError(err.message || 'Failed to return lead.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadInvoicePdf = async (inv: any, lead: any) => {
    if (!inv) return;
    try {
      await generateAndDownloadInvoicePdf({
        invoice_number: inv.invoice_number,
        student_name: inv.student_name || lead?.name || 'Enrolled Student',
        deplorix_id: inv.deplorix_id || credentialResult?.student_id || 'DLX-STU',
        student_email: inv.student_email || lead?.email,
        student_phone: inv.student_phone || lead?.phone,
        course_title: inv.course_title || credentialResult?.course_title || 'Enrolled Course',
        amount: inv.amount || Math.round((inv.total || 0) * 0.82),
        tax: inv.tax || Math.round((inv.total || 0) * 0.18),
        total: inv.total || 0,
        payment_mode: inv.payment_mode || lead?.booking_details?.payment_mode || 'Direct Admission',
        transaction_id: inv.transaction_id || 'SUPER_ADMIN_VERIFIED',
        issued_at: inv.issued_at || new Date().toISOString(),
        status: 'PAID',
      });
    } catch (e: any) {
      toastError('Error downloading invoice PDF: ' + e.message);
    }
  };

  const handleDownloadAdmissionLetterPdf = async (lead: any, studentId: string, courseTitle: string) => {
    try {
      await generateAndDownloadAdmissionConfirmationPdf({
        deplorix_id: studentId,
        name: lead?.name || 'Student',
        email: lead?.email || '',
        phone: lead?.phone || '',
        college: lead?.college || 'Partner Campus',
        course_title: courseTitle,
        enrollment_date: new Date().toISOString().split('T')[0],
        mentor_name: mentors.find((m) => (m.user_id || m.id) === selectedMentor)?.name || 'Assigned Mentor',
      });
    } catch (e: any) {
      toastError('Error downloading admission letter: ' + e.message);
    }
  };

  const handleWhatsAppDispatch = () => {
    if (!credentialResult) return;
    if (credentialResult.whatsapp_share_url) {
      openExternalUrl(credentialResult.whatsapp_share_url);
      return;
    }
    const clean = String(credentialResult.lead?.phone || '').replace(/\D/g, '');
    const phoneNum = clean.length === 10 ? `91${clean}` : clean;
    const msg =
      credentialResult.whatsapp_message ||
      `Hello ${credentialResult.lead?.name}, Student ID: ${credentialResult.student_id}, Password: ${credentialResult.temp_password}. Valid 90 days.`;
    openExternalUrl(`https://wa.me/${phoneNum}?text=${encodeURIComponent(msg)}`);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <Clock className="w-3.5 h-3.5" />
            <span>Super Admin Direct Approvals &amp; Credential Desk</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Post-Payment Approvals &amp; Direct ID Issuance
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            BDEs submit leads after payment collection directly to this queue. Approve any lead to generate their 90-day Student ID, Password &amp; Tax Invoice — or issue credentials directly for walk-in/direct admissions with zero payment links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={handleOpenDirectModal}
            className="px-5 py-2.5 rounded-2xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-all flex items-center gap-2 shadow-md shadow-purple-600/20 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Direct Issue ID &amp; Password</span>
          </button>

          {onNavigate && (
            <button
              onClick={() => onNavigate('/super-admin/credentials')}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-all flex items-center gap-2 cursor-pointer"
            >
              <span>Credentials Ledger</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Pending Approvals Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-purple-600" />
            <h2 className="text-sm font-extrabold text-slate-900">
              Post-Payment BDE Leads Awaiting Approval ({pendingLeads.length})
            </h2>
          </div>
          <span className="text-[11px] text-slate-500">
            Real-time sync enabled · No payment links sent
          </span>
        </div>

        {isLoading ? (
          <div className="py-20 bg-white rounded-3xl border border-slate-100 text-center">
            <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-400">Loading pending leads...</p>
          </div>
        ) : pendingLeads.length === 0 ? (
          <div className="p-8 bg-white rounded-3xl border border-slate-100 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">All Post-Payment Leads Cleared</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              New paid leads submitted by BDEs arrive here automatically. You can also use <strong>Direct Issue ID &amp; Password</strong> above anytime.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {pendingLeads.map((lead) => {
              const b = lead.booking_details || {};
              const amt = Number(b.final_amount || b.payment_amount || lead.budget || 0);
              return (
                <div
                  key={lead.id}
                  className="bg-white rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 hover:border-purple-200 transition-all space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="flex items-start sm:items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center font-black text-base border border-purple-100">
                        {(lead.name || 'S').charAt(0)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold text-slate-900">{lead.name}</h3>
                          <StatusBadge status={lead.status} />
                          <span className="font-mono text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded font-bold">
                            {lead.id}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Submitted by BDE: <strong>{b.bde_name || lead.assigned_bde_name || 'BDE Team'}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setSelectedLead(lead);
                          setRejectModalOpen(true);
                        }}
                        disabled={isProcessing}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Return to BDE</span>
                      </button>

                      <button
                        onClick={() => handleOpenIssueCredentials(lead)}
                        className="px-4 py-2 rounded-xl text-xs font-extrabold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/20 transition-all flex items-center gap-2 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>Approve &amp; Issue ID + Password</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <Phone className="w-3 h-3 text-purple-600" /> Contact
                      </span>
                      <p className="font-semibold text-slate-800">{lead.phone}</p>
                      <p className="text-slate-500 truncate">{lead.email || 'No email'}</p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <Building className="w-3 h-3 text-purple-600" /> College
                      </span>
                      <p className="font-semibold text-slate-800">{lead.college || 'Not specified'}</p>
                      <p className="text-slate-500">Individual Mentored Track</p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Chosen Course
                      </span>
                      <p className="font-bold text-slate-900">{b.course_title || lead.course_interest}</p>
                      <p className="text-emerald-700 font-bold">Valid 90 Days</p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                        <DollarSign className="w-3 h-3" /> Paid Amount
                      </span>
                      <p className="text-base font-black text-emerald-900">₹{amt.toLocaleString()}</p>
                      <p className="text-[10px] text-emerald-700 font-bold">
                        {b.payment_mode || 'UPI / Bank'} {b.transaction_id ? `· UTR: ${b.transaction_id}` : ''}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* DIRECT ISSUE MODAL (NO PAYMENT LINK) */}
      <Modal
        isOpen={directModalOpen}
        onClose={() => setDirectModalOpen(false)}
        title="Direct Issue Student ID & Password"
        subtitle="Enter student details & course fee to directly create 90-day login credentials + Tax Invoice"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmitDirectIssue} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Student Name *</label>
              <input
                type="text"
                required
                value={directForm.name}
                onChange={(e) => setDirectForm({ ...directForm, name: e.target.value })}
                placeholder="Full student name"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Mobile Number *</label>
              <input
                type="tel"
                required
                value={directForm.phone}
                onChange={(e) => setDirectForm({ ...directForm, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={directForm.email}
                onChange={(e) => setDirectForm({ ...directForm, email: e.target.value })}
                placeholder="student@domain.com"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">College / Institution *</label>
              <input
                type="text"
                required
                value={directForm.college}
                onChange={(e) => setDirectForm({ ...directForm, college: e.target.value })}
                placeholder="College name"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Course *</label>
              <select
                value={directForm.course_id}
                onChange={(e) => {
                  const cid = e.target.value;
                  const c = coursesList.find((x) => x.id === cid);
                  setDirectForm({
                    ...directForm,
                    course_id: cid,
                    price: c?.fee ? String(c.fee) : directForm.price,
                  });
                }}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
              >
                {coursesList.length > 0 ? (
                  coursesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="crs_01">Full-Stack Modern Cloud Software Engineering</option>
                    <option value="crs_02">Java Full-Stack Developer Course</option>
                    <option value="crs_03">Python &amp; Data Science Developer Course</option>
                    <option value="crs_04">Digital Marketing &amp; Growth Course</option>
                    <option value="crs_05">Human Resources &amp; Talent Management Course</option>
                    <option value="crs_06">UI/UX Design &amp; Product Experience Course</option>
                    <option value="crs_07">Cloud Computing &amp; Databases</option>
                    <option value="crs_08">Data Analytics</option>
                    <option value="crs_09">Embedded Systems &amp; IoT Development</option>
                    <option value="crs_10">Artificial Intelligence &amp; Machine Learning</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Price (₹) *</label>
              <input
                type="number"
                min={0}
                required
                value={directForm.price}
                onChange={(e) => setDirectForm({ ...directForm, price: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Assign Mentor</label>
              <select
                value={directForm.mentor_id}
                onChange={(e) => setDirectForm({ ...directForm, mentor_id: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 font-medium focus:outline-none focus:ring-1 focus:ring-purple-500"
              >
                {mentors.map((m) => (
                  <option key={m.user_id || m.id} value={m.user_id || m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">UTR / Receipt Ref (Optional)</label>
              <input
                type="text"
                value={directForm.transaction_id}
                onChange={(e) => setDirectForm({ ...directForm, transaction_id: e.target.value })}
                placeholder="Direct payment reference"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Student ID</label>
              <input
                type="text"
                required
                value={directForm.student_id_custom}
                onChange={(e) => setDirectForm({ ...directForm, student_id_custom: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-purple-700"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Password (90-Day Access)</label>
              <input
                type="text"
                required
                value={directForm.temp_password}
                onChange={(e) => setDirectForm({ ...directForm, temp_password: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setDirectModalOpen(false)}
              className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isDirectSubmitting}
              className="px-6 py-2.5 rounded-xl font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{isDirectSubmitting ? 'Issuing...' : 'Issue ID, Password & Invoice'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Approve BDE Lead & Issue Credentials Modal */}
      {selectedLead && (
        <Modal
          isOpen={credentialModalOpen}
          onClose={() => setCredentialModalOpen(false)}
          title={`Approve & Issue Credentials: ${selectedLead.name}`}
          subtitle={`Lead ID: ${selectedLead.id} · 90-Day Course Access`}
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleExecuteIssueCredentials} className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-purple-50/80 border border-purple-200 text-purple-900 space-y-1">
              <p className="font-extrabold text-slate-900 text-sm">{selectedLead.name}</p>
              <p className="text-slate-600 text-[11px]">
                {selectedLead.email} · {selectedLead.phone} · {selectedLead.college || 'College'}
              </p>
              <p className="text-emerald-800 font-bold text-[11px] pt-1">
                Collected Fee: ₹{Number(selectedLead.booking_details?.payment_amount || selectedLead.booking_details?.final_amount || selectedLead.budget || 0).toLocaleString()}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Student ID</label>
                <input
                  type="text"
                  value={customStudentId}
                  onChange={(e) => setCustomStudentId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-purple-700 text-xs"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Password</label>
                <input
                  type="text"
                  value={customTempPassword}
                  onChange={(e) => setCustomTempPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-xs"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Course Curriculum</label>
                <select
                  value={selectedCourseForIssuance}
                  onChange={(e) => setSelectedCourseForIssuance(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                >
                  {coursesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Assign Individual Mentor</label>
                <select
                  value={selectedMentor}
                  onChange={(e) => setSelectedMentor(e.target.value)}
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

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCredentialModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isIssuingCredentials}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md flex items-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>{isIssuingCredentials ? 'Generating...' : 'Approve & Issue ID + Password'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Return to BDE Modal */}
      {selectedLead && (
        <Modal
          isOpen={rejectModalOpen}
          onClose={() => setRejectModalOpen(false)}
          title={`Return Lead to BDE: ${selectedLead.name}`}
          subtitle="Provide a reason for verification revision."
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-xs">
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setRejectModalOpen(false)}
                className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={executeReject}
                disabled={isProcessing}
                className="px-5 py-2 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 cursor-pointer"
              >
                Confirm Return
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Credentials Issued Success Modal */}
      {credentialResult && (
        <Modal
          isOpen={credentialSuccessModalOpen}
          onClose={() => setCredentialSuccessModalOpen(false)}
          title="Student Credentials & Tax Invoice Issued!"
          subtitle={`Activated for ${credentialResult.lead?.name || 'Student'} · Valid 90 Days`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-purple-50/70 border border-purple-200">
              <div>
                <span className="text-[10px] font-bold text-purple-700 uppercase">Student ID</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-base font-black text-purple-950">{credentialResult.student_id}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(credentialResult.student_id);
                      success('Student ID copied!');
                    }}
                    className="p-1 rounded bg-white border border-purple-200 text-purple-700 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-purple-700 uppercase">Password</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-base font-black text-purple-950">{credentialResult.temp_password}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(credentialResult.temp_password);
                      success('Password copied!');
                    }}
                    className="p-1 rounded bg-white border border-purple-200 text-purple-700 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2 pt-2 border-t border-purple-200/60 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span>Course: <strong>{credentialResult.course_title}</strong></span>
                <span>Email Sent To: <strong>{credentialResult.email_dispatched_to || credentialResult.lead?.email}</strong></span>
                <span className="font-mono text-purple-800 font-bold bg-white px-2 py-0.5 rounded border border-purple-200">
                  {credentialResult.invoice_number}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h5 className="font-bold text-slate-900">Scannable Student Verification QR</h5>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Displays Student Name, DeploriX ID, Course, Mentor &amp; 90-day expiry upon scan.
                </p>
              </div>
              <DeploriXQRCode type="STUDENT" value={credentialResult.student_id} size={96} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleWhatsAppDispatch}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Send Exact Message via WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadInvoicePdf(credentialResult.invoice, credentialResult.lead)}
                className="px-3.5 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tax Invoice PDF</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleDownloadAdmissionLetterPdf(
                    credentialResult.lead,
                    credentialResult.student_id,
                    credentialResult.course_title
                  )
                }
                className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Admission Letter PDF</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
export default SuperAdminApprovalsPage;
