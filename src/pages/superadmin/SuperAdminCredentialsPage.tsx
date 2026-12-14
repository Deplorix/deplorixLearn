import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNotification } from '../../context/NotificationContext.tsx';
import { subscribeToNotifications, pushStudentCredentialsActivatedAlert } from '../../services/firebase.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { Modal } from '../../components/common/Modal.tsx';
import { DeploriXQRCode } from '../../components/common/DeploriXQRCode.tsx';
import {
  generateAndDownloadInvoicePdf,
  generateAndDownloadAdmissionConfirmationPdf,
} from '../../utils/deplorixPdfBrandKit.ts';
import { PurpleInvoiceDocument } from '../../components/documents/PurpleInvoiceDocument.tsx';
import {
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  Send,
  Printer,
  UserPlus,
  Clock,
  MessageSquare,
  Download,
  FileText,
  Copy,
  Mail,
  Phone,
  Building,
  BookOpen,
  DollarSign,
} from 'lucide-react';

export const SuperAdminCredentialsPage: React.FC = () => {
  const { user } = useAuth();
  const { success, error: toastError } = useNotification();

  const [pendingOnboarding, setPendingOnboarding] = useState<any[]>([]);
  const [allLeads, setAllLeads] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Direct Issue ID & Password Modal (No Payment Link Required)
  const [isDirectModalOpen, setIsDirectModalOpen] = useState(false);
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
    payment_mode: 'DIRECT_CASH_UPI',
    transaction_id: '',
  });
  const [isDirectSubmitting, setIsDirectSubmitting] = useState(false);

  // Selected lead for issuance (from Post-Payment BDE queue)
  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const [isIssuingModal, setIsIssuingModal] = useState(false);
  const [customDeplorixId, setCustomDeplorixId] = useState('');
  const [customPassword, setCustomPassword] = useState('');
  const [selectedMentor, setSelectedMentor] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('crs_02');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Success dispatch preview
  const [dispatchResult, setDispatchResult] = useState<any | null>(null);
  const [isDispatchModal, setIsDispatchModal] = useState(false);

  // Invoice preview modal
  const [isInvoiceModal, setIsInvoiceModal] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<any | null>(null);

  useEffect(() => {
    fetchAdmissions();
  }, []);

  // Real-time Firestore listener so newly submitted BDE post-payment leads appear immediately
  useEffect(() => {
    if (!user?.id) return;
    const unsub = subscribeToNotifications(
      user.id,
      user.role,
      () => {},
      () => {
        fetchAdmissions();
      }
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [user?.id, user?.role]);

  const fetchAdmissions = async () => {
    setIsLoading(true);
    try {
      const [pending, leads, studentsData, invoicesData, coursesData, mentorsData] = await Promise.all([
        api.getPendingOnboardingAdmissions().catch(() => []),
        api.getLeads().catch(() => []),
        api.getStudents({}).catch(() => []),
        api.getInvoices().catch(() => []),
        api.getCourses().catch(() => []),
        api.getMentors().catch(() => []),
      ]);
      setPendingOnboarding(Array.isArray(pending) ? pending : []);
      setAllLeads(Array.isArray(leads) ? leads : []);
      setStudents(Array.isArray(studentsData) ? studentsData : []);
      setInvoices(Array.isArray(invoicesData) ? invoicesData : []);
      if (Array.isArray(coursesData) && coursesData.length > 0) {
        setCourses(coursesData);
      }
      if (Array.isArray(mentorsData) && mentorsData.length > 0) {
        setMentors(mentorsData);
        setSelectedMentor((prev) => prev || mentorsData[0].user_id || mentorsData[0].id);
        setDirectForm((prev) => ({
          ...prev,
          mentor_id: prev.mentor_id || mentorsData[0].user_id || mentorsData[0].id,
        }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const generateRandomPassword = () =>
    `DLX#${Math.floor(1000 + Math.random() * 9000)}@${new Date().getFullYear()}`;

  const generateStudentId = () =>
    `DLX-STU-${new Date().getFullYear()}-${String(Math.floor(10000 + Math.random() * 90000))}`;

  const handleOpenDirectIssueModal = () => {
    const defaultCourse = courses.find((c) => c.id === 'crs_03') || courses[0];
    setDirectForm({
      name: '',
      phone: '',
      email: '',
      college: '',
      course_id: defaultCourse?.id || 'crs_03',
      price: defaultCourse?.fee ? String(defaultCourse.fee) : '',
      mentor_id: mentors[0]?.user_id || mentors[0]?.id || '',
      student_id_custom: generateStudentId(),
      temp_password: generateRandomPassword(),
      payment_mode: 'DIRECT_ADMISSION',
      transaction_id: '',
    });
    setIsDirectModalOpen(true);
  };

  const handleDirectCourseChange = (courseId: string) => {
    const c = courses.find((item) => item.id === courseId);
    setDirectForm((prev) => ({
      ...prev,
      course_id: courseId,
      price: c?.fee ? String(c.fee) : prev.price,
    }));
  };

  const handleExecuteDirectIssuance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directForm.name.trim() || !directForm.phone.trim() || !directForm.course_id) {
      toastError('Name, Mobile Number, and Course are required.');
      return;
    }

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
        payment_mode: directForm.payment_mode,
        transaction_id: directForm.transaction_id.trim() || undefined,
      });

      await pushStudentCredentialsActivatedAlert(
        res.user_id,
        directForm.name.trim(),
        res.student_id,
        res.course_title,
        res.valid_until
      ).catch(() => {});

      setIsDirectModalOpen(false);
      setDispatchResult({
        ...res,
        deplorix_id: res.student_id,
        lead: res.lead || {
          name: directForm.name.trim(),
          phone: res.phone_dispatched_to || directForm.phone.trim(),
          email: res.email_dispatched_to || directForm.email.trim(),
          college: directForm.college.trim(),
          course_interest: res.course_title,
        },
      });
      setActiveInvoice(res.invoice);
      setIsDispatchModal(true);
      success(`ID ${res.student_id} issued for ${directForm.name.trim()} (90-day access)`);
      await fetchAdmissions();
    } catch (err: any) {
      toastError(err.message || 'Failed to issue credentials directly.');
    } finally {
      setIsDirectSubmitting(false);
    }
  };

  const handleOpenIssuance = (lead: any) => {
    setSelectedLead(lead);
    setCustomDeplorixId(generateStudentId());
    setCustomPassword(generateRandomPassword());
    setSelectedMentor(lead.booking_details?.mentor_id || mentors[0]?.user_id || mentors[0]?.id || '');

    const ci = (lead.course_interest || lead.booking_details?.course_title || '').toLowerCase();
    const matchedCourse =
      lead.booking_details?.course_id ||
      (ci.includes('python') ? 'crs_03' :
       ci.includes('java') ? 'crs_02' :
       ci.includes('ui') || ci.includes('ux') ? 'crs_06' :
       ci.includes('marketing') ? 'crs_04' :
       ci.includes('human') || ci.includes('hr') ? 'crs_05' : 'crs_01');
    setSelectedCourse(matchedCourse);
    setIsIssuingModal(true);
  };

  const handleExecuteIssuance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) return;

    setIsSubmitting(true);
    try {
      const res = await api.superAdminIssueCredentialsAndInvoice(selectedLead.id, {
        student_id_custom: customDeplorixId.trim(),
        temp_password: customPassword.trim(),
        mentor_id: selectedMentor || undefined,
        course_id: selectedCourse,
      });

      await pushStudentCredentialsActivatedAlert(
        res.user_id,
        selectedLead.name,
        res.student_id,
        res.course_title,
        res.valid_until
      ).catch(() => {});

      setIsIssuingModal(false);
      setDispatchResult({
        ...res,
        deplorix_id: res.student_id,
        lead: selectedLead,
      });
      setActiveInvoice(res.invoice);
      setIsDispatchModal(true);
      success(`Credentials issued for ${selectedLead.name} (${res.student_id})`);
      await fetchAdmissions();
    } catch (err: any) {
      toastError(err.message || 'Failed to issue student credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadInvoicePdf = async (inv: any, lead?: any) => {
    if (!inv) return;
    try {
      await generateAndDownloadInvoicePdf({
        invoice_number: inv.invoice_number || `DLX-INV-${new Date().getFullYear()}-0001`,
        student_name: inv.student_name || lead?.name || 'Enrolled Student',
        deplorix_id: inv.deplorix_id || lead?.welcome_kit?.deplorix_id || 'DLX-STU',
        student_email: inv.student_email || lead?.email,
        student_phone: inv.student_phone || lead?.phone,
        course_title: inv.course_title || lead?.course_interest || 'Enrolled Course',
        amount: inv.amount || Math.round((inv.total || 0) * 0.82),
        tax: inv.tax || Math.round((inv.total || 0) * 0.18),
        total: inv.total || 0,
        payment_mode: inv.payment_mode || 'Direct Admission',
        transaction_id: inv.transaction_id || 'SUPER_ADMIN_ISSUED',
        issued_at: inv.issued_at || new Date().toISOString(),
        status: 'PAID',
      });
    } catch (e: any) {
      toastError('Error downloading invoice PDF: ' + e.message);
    }
  };

  const handleDownloadAdmissionConfirmationPdf = async (lead: any, studentId: string, courseTitle: string) => {
    try {
      await generateAndDownloadAdmissionConfirmationPdf({
        deplorix_id: studentId,
        name: lead?.name || 'Student',
        email: lead?.email || '',
        phone: lead?.phone || '',
        college: lead?.college || 'Partner Institution',
        course_title: courseTitle,
        enrollment_date: new Date().toISOString().split('T')[0],
        mentor_name: mentors.find((m) => (m.user_id || m.id) === selectedMentor)?.name || 'Assigned Mentor',
      });
    } catch (e: any) {
      toastError('Error downloading admission letter: ' + e.message);
    }
  };

  const handleOpenWhatsAppWithCredentials = async (resultObj: any) => {
    if (!resultObj) return;
    const shareUrl = resultObj.whatsapp_share_url;
    if (shareUrl) {
      openExternalUrl(shareUrl);
      success(`WhatsApp opened for ${resultObj.phone_dispatched_to || resultObj.lead?.phone}`);
      return;
    }
    const clean = String(resultObj.lead?.phone || '').replace(/\D/g, '');
    const phoneNum = clean.length === 10 ? `91${clean}` : clean;
    const msg =
      resultObj.whatsapp_message ||
      `Hello ${resultObj.lead?.name || 'Student'}, your DeploriX ID is ${resultObj.student_id || resultObj.deplorix_id} and Password is ${resultObj.temp_password}. Valid for 90 days.`;
    openExternalUrl(`https://wa.me/${phoneNum}?text=${encodeURIComponent(msg)}`);
  };

  const copyText = (value: string, label: string) => {
    navigator.clipboard.writeText(value);
    success(`${label} copied to clipboard`);
  };

  const normalizeDlxKey = (val?: string | null) =>
    String(val || '')
      .replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-')
      .trim()
      .toUpperCase();

  const enrolledLeads = allLeads.filter((l) => l.welcome_kit || l.status === 'ENROLLED');

  // Merge enrolled leads with direct student profiles (deduplicated by deplorix_id) so EVERY issued student displays
  const issuedRecords = (() => {
    const byKey = new Map<string, any>();
    enrolledLeads.forEach((lead) => {
      const kit = lead.welcome_kit || {};
      const dlxId = kit.deplorix_id || lead.deplorix_id || lead.booking_details?.generated_student_id || '';
      const key = normalizeDlxKey(dlxId) || lead.id;
      const matchingStudent = students.find(
        (s) => (dlxId && normalizeDlxKey(s.deplorix_id) === normalizeDlxKey(dlxId)) || (lead.email && s.email === lead.email && s.name === lead.name)
      );
      byKey.set(key, {
        key,
        id: lead.id,
        name: lead.name || matchingStudent?.name || 'Student',
        deplorix_id: dlxId || matchingStudent?.deplorix_id || 'ISSUED',
        course_interest: lead.course_interest || matchingStudent?.course_title || 'Enrolled Course',
        phone: lead.phone || matchingStudent?.phone || '—',
        email: kit.email || lead.email || matchingStudent?.email || '—',
        college: lead.college || matchingStudent?.college || 'DeploriX Academy Learner',
        valid_until: kit.valid_until || matchingStudent?.valid_until || null,
        issued_at: kit.issued_at || matchingStudent?.enrollment_date || lead.updated_at || new Date().toISOString(),
        invoice_number: kit.invoice_number || lead.booking_details?.invoice_number || null,
        total_amount: Number(lead.booking_details?.final_amount || lead.budget || 0),
      });
    });

    students.forEach((stu) => {
      const dlxId = stu.deplorix_id || stu.id;
      const key = normalizeDlxKey(dlxId);
      if (!key || byKey.has(key)) return;
      const courseObj = courses.find((c) => c.id === stu.course_id);
      byKey.set(key, {
        key,
        id: stu.id,
        name: stu.name || 'Student',
        deplorix_id: stu.deplorix_id || stu.id,
        course_interest: stu.course_title || courseObj?.title || 'Enrolled Course',
        phone: stu.phone || '—',
        email: stu.email || '—',
        college: stu.college || 'DeploriX Academy Learner',
        valid_until: stu.valid_until || null,
        issued_at: stu.enrollment_date || stu.created_at || new Date().toISOString(),
        invoice_number: null,
        total_amount: Number(courseObj?.fee || 0),
      });
    });

    return Array.from(byKey.values());
  })();

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Direct Student ID & Password Issuance</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Generate Student ID, Password & Tax Invoice
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Issue a 90-day DeploriX Student ID & Password either directly by entering Name, Mobile, Email, College, Course, and Price, or by approving post-payment BDE leads. Credentials and invoices are dispatched directly to the registered email and WhatsApp number.
          </p>
        </div>

        <button
          onClick={handleOpenDirectIssueModal}
          className="px-5 py-3 rounded-2xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/20 transition-all flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Direct Issue ID & Password</span>
        </button>
      </div>

      {/* Pending Post-Payment BDE Leads Queue */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-purple-600" />
            <h2 className="text-sm font-extrabold text-slate-900">
              Post-Payment BDE Leads Awaiting ID & Password ({pendingOnboarding.length})
            </h2>
          </div>
          <span className="text-[11px] text-slate-500">
            Submitted after payment · Individual Mentor Track
          </span>
        </div>

        {isLoading ? (
          <div className="py-16 bg-white rounded-3xl border border-slate-100 text-center">
            <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-400">Loading admissions queue...</p>
          </div>
        ) : pendingOnboarding.length === 0 ? (
          <div className="p-8 bg-white rounded-3xl border border-slate-100 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">No Pending BDE Post-Payment Leads</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Paid leads created by BDEs appear here automatically in real time, or use <strong>Direct Issue ID & Password</strong> above to onboard any student immediately.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {pendingOnboarding.map((lead) => {
              const b = lead.booking_details || {};
              const paidAmount = b.final_amount || b.payment_amount || lead.budget || 0;
              return (
                <div
                  key={lead.id}
                  className="bg-white rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 hover:border-purple-200 transition-all space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="flex items-start sm:items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-black text-base border border-emerald-100">
                        {(lead.name || 'S').charAt(0)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold text-slate-900">{lead.name}</h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            PAID · ₹{Number(paidAmount).toLocaleString()}
                          </span>
                          <span className="font-mono text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded font-bold">
                            {lead.id}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Course: <strong>{b.course_title || lead.course_interest}</strong> · Submitted by {b.bde_name || lead.assigned_bde_name || 'BDE'}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleOpenIssuance(lead)}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/20 transition-all flex items-center gap-2 shrink-0 cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>Approve & Issue ID + Password</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Registered Contact
                      </span>
                      <p className="font-semibold text-slate-800">{lead.phone}</p>
                      <p className="text-slate-500 truncate">{lead.email || '—'}</p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        College / Institution
                      </span>
                      <p className="font-semibold text-slate-800">{lead.college || 'Not specified'}</p>
                      <p className="text-slate-500">{lead.year || 'Individual Mentored Track'}</p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Access Validity
                      </span>
                      <p className="font-semibold text-slate-800">Starts on Issuance</p>
                      <p className="text-emerald-700 font-bold">Valid for 90 Days</p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        Payment Collected
                      </span>
                      <p className="text-base font-black text-emerald-900">₹{Number(paidAmount).toLocaleString()}</p>
                      <p className="text-[10px] text-emerald-700 font-bold">
                        {b.payment_mode || 'UPI / Bank Transfer'} {b.transaction_id ? `· ${b.transaction_id}` : ''}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Enrolled Students Ledger */}
      <div className="space-y-4 pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-purple-600" />
            <h2 className="text-sm font-extrabold text-slate-900">
              Issued Student Credentials & Invoices ({issuedRecords.length})
            </h2>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 overflow-hidden">
          <div className="divide-y divide-slate-100 text-xs">
            {issuedRecords.length === 0 ? (
              <div className="py-10 text-center text-slate-400">No students enrolled yet.</div>
            ) : (
              issuedRecords.map((rec) => {
                const validUntil = rec.valid_until ? new Date(rec.valid_until).toLocaleDateString() : '90 Days';
                const storedInvoice = invoices.find(
                  (inv) =>
                    (rec.invoice_number && inv.invoice_number === rec.invoice_number) ||
                    (rec.deplorix_id && normalizeDlxKey(inv.deplorix_id) === normalizeDlxKey(rec.deplorix_id))
                );
                return (
                  <div
                    key={rec.key}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 p-2 rounded-2xl transition-all"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{rec.name}</span>
                        <span className="font-mono text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded font-bold">
                          {rec.deplorix_id}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          VALID UNTIL {validUntil}
                        </span>
                      </div>
                      <p className="text-slate-500 text-[11px]">
                        {rec.course_interest} · Phone: {rec.phone} · Email: {rec.email}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() =>
                          openExternalUrl(`/verify?id=${encodeURIComponent(rec.deplorix_id)}`)
                        }
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Verify QR</span>
                      </button>
                      <button
                        onClick={() => {
                          if (storedInvoice) {
                            setActiveInvoice(storedInvoice);
                          } else {
                            const totalAmt = Number(rec.total_amount || 0);
                            const base = Math.round(totalAmt / 1.18);
                            setActiveInvoice({
                              invoice_number: rec.invoice_number || `DLX-INV-${new Date().getFullYear()}-001`,
                              student_name: rec.name,
                              student_email: rec.email,
                              student_phone: rec.phone,
                              college: rec.college,
                              deplorix_id: rec.deplorix_id,
                              course_title: rec.course_interest,
                              total: totalAmt,
                              amount: base,
                              tax: totalAmt - base,
                              issued_at: rec.issued_at || new Date().toISOString(),
                              status: 'PAID',
                            });
                          }
                          setIsInvoiceModal(true);
                        }}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-purple-600" />
                        <span>View Invoice</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* DIRECT ISSUE ID & PASSWORD MODAL (NO PAYMENT LINK) */}
      <Modal
        isOpen={isDirectModalOpen}
        onClose={() => setIsDirectModalOpen(false)}
        title="Direct Issue Student ID & Password"
        subtitle="Create student account, 90-day course validity & Tax Invoice directly (no payment link)"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleExecuteDirectIssuance} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
              <input
                type="text"
                required
                value={directForm.name}
                onChange={(e) => setDirectForm({ ...directForm, name: e.target.value })}
                placeholder="e.g. Aarav Nair"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mobile / WhatsApp Number *</label>
              <input
                type="tel"
                required
                value={directForm.phone}
                onChange={(e) => setDirectForm({ ...directForm, phone: e.target.value })}
                placeholder="e.g. +91 98765 43210"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Registered Email Address *</label>
              <input
                type="email"
                required
                value={directForm.email}
                onChange={(e) => setDirectForm({ ...directForm, email: e.target.value })}
                placeholder="student@email.com"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">College / Institution *</label>
              <input
                type="text"
                required
                value={directForm.college}
                onChange={(e) => setDirectForm({ ...directForm, college: e.target.value })}
                placeholder="e.g. RV College of Engineering"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Course Track *</label>
              <select
                value={directForm.course_id}
                onChange={(e) => handleDirectCourseChange(e.target.value)}
                required
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-purple-500"
              >
                {courses.length > 0 ? (
                  courses.map((c) => (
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
              <label className="block font-semibold text-slate-700 mb-1">Course Price (₹) *</label>
              <input
                type="number"
                min={0}
                required
                value={directForm.price}
                onChange={(e) => setDirectForm({ ...directForm, price: e.target.value })}
                placeholder="e.g. 25000"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Assign Individual Mentor</label>
              <select
                value={directForm.mentor_id}
                onChange={(e) => setDirectForm({ ...directForm, mentor_id: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 font-medium focus:outline-none focus:ring-1 focus:ring-purple-500"
              >
                {mentors.map((m) => (
                  <option key={m.user_id || m.id} value={m.user_id || m.id}>
                    {m.name} {m.specialization ? `(${m.specialization})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Mode / Ref (Optional)</label>
              <input
                type="text"
                value={directForm.transaction_id}
                onChange={(e) => setDirectForm({ ...directForm, transaction_id: e.target.value })}
                placeholder="UTR / Cash / Direct Receipt Ref"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Generated Student ID</label>
              <input
                type="text"
                value={directForm.student_id_custom}
                onChange={(e) => setDirectForm({ ...directForm, student_id_custom: e.target.value })}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-purple-700"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Login Password (90-Day Access)</label>
              <input
                type="text"
                value={directForm.temp_password}
                onChange={(e) => setDirectForm({ ...directForm, temp_password: e.target.value })}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] space-y-1">
            <span className="font-bold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>90-Day Course Access + Zero Starting Analytics + Direct Dispatch</span>
            </span>
            <p>
              No payment link is generated. Student credentials, Tax Invoice, and individual mentor track are stored immediately and sent to the exact email &amp; WhatsApp number above.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsDirectModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isDirectSubmitting}
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{isDirectSubmitting ? 'Issuing Account...' : 'Issue ID, Password & Tax Invoice'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Post-Payment BDE Lead Issuance Modal */}
      {selectedLead && (
        <Modal
          isOpen={isIssuingModal}
          onClose={() => setIsIssuingModal(false)}
          title={`Approve & Issue Credentials: ${selectedLead.name}`}
          subtitle="Generate DeploriX Student ID & Password (90-Day Access)"
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleExecuteIssuance} className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-100 space-y-1">
              <span className="text-[10px] font-bold text-purple-700 uppercase">Paid Admission Overview</span>
              <p className="font-bold text-slate-900">{selectedLead.course_interest}</p>
              <p className="text-slate-600">
                {selectedLead.name} · {selectedLead.phone} · {selectedLead.email} · Paid: ₹
                {Number(selectedLead.booking_details?.final_amount || selectedLead.budget || 0).toLocaleString()}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">DeploriX Student ID</label>
                <input
                  type="text"
                  value={customDeplorixId}
                  onChange={(e) => setCustomDeplorixId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-purple-700"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Temporary Password</label>
                <input
                  type="text"
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Course Curriculum</label>
                <select
                  value={selectedCourse}
                  onChange={(e) => setSelectedCourse(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assign Individual Mentor</label>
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

            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] space-y-1">
              <span className="font-bold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>90-Day Course Access & Individual Mentor Tracking</span>
              </span>
              <p>
                Analytics start at 0%. Email and WhatsApp credentials + Tax Invoice are dispatched immediately to the registered mobile and email.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsIssuingModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{isSubmitting ? 'Issuing...' : 'Issue ID, Password & Invoice'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Dispatch Preview Modal */}
      {dispatchResult && (
        <Modal
          isOpen={isDispatchModal}
          onClose={() => setIsDispatchModal(false)}
          title="Credentials & Invoice Successfully Dispatched!"
          subtitle={`Issued for ${dispatchResult.lead?.name || 'Student'} · Valid 90 Days`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-emerald-700">Student Login ID</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-base font-black">{dispatchResult.student_id || dispatchResult.deplorix_id}</span>
                  <button
                    type="button"
                    onClick={() => copyText(dispatchResult.student_id || dispatchResult.deplorix_id, 'Student ID')}
                    className="p-1 rounded bg-white border border-emerald-200 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-emerald-700">Password</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-base font-black">{dispatchResult.temp_password}</span>
                  <button
                    type="button"
                    onClick={() => copyText(dispatchResult.temp_password, 'Password')}
                    className="p-1 rounded bg-white border border-emerald-200 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-emerald-200/70 flex flex-wrap justify-between gap-2 text-[11px]">
                <span>Course: <strong>{dispatchResult.course_title}</strong></span>
                <span>Valid Until: <strong>{dispatchResult.valid_until ? new Date(dispatchResult.valid_until).toLocaleDateString() : '90 Days'}</strong></span>
                <span>Invoice: <strong>{dispatchResult.invoice_number}</strong></span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div className="p-2.5 rounded-xl bg-slate-800 border border-slate-700">
                  <span className="text-slate-400 block text-[10px]">Registered Mobile (WhatsApp)</span>
                  <span className="font-mono font-bold text-white">{dispatchResult.phone_dispatched_to || dispatchResult.lead?.phone}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-800 border border-slate-700">
                  <span className="text-slate-400 block text-[10px]">Registered Email (Dispatched)</span>
                  <span className="font-mono font-bold text-emerald-300 truncate block">{dispatchResult.email_dispatched_to || dispatchResult.lead?.email || 'No email'}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenWhatsAppWithCredentials(dispatchResult)}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Send Exact Message on WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadInvoicePdf(activeInvoice, dispatchResult.lead)}
                className="px-4 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Tax Invoice PDF</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleDownloadAdmissionConfirmationPdf(
                    dispatchResult.lead,
                    dispatchResult.student_id || dispatchResult.deplorix_id,
                    dispatchResult.course_title || 'Enrolled Course'
                  )
                }
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Admission Letter PDF</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Structured Invoice Preview Modal (Modern Purple Template) */}
      {activeInvoice && (
        <Modal
          isOpen={isInvoiceModal}
          onClose={() => setIsInvoiceModal(false)}
          title="DeploriX Technologies Official Tax Invoice"
          subtitle={`Invoice #${activeInvoice.invoice_number}`}
          maxWidth="max-w-3xl"
        >
          <div className="space-y-4 text-xs">
            <div className="max-h-[68vh] overflow-y-auto pr-1">
              <PurpleInvoiceDocument
                id={`cred-invoice-${activeInvoice.invoice_number}`}
                invoiceNumber={activeInvoice.invoice_number}
                issueDate={activeInvoice.issued_at || new Date().toISOString()}
                dueDate={activeInvoice.due_date || activeInvoice.issued_at || new Date().toISOString()}
                status={activeInvoice.status || 'PAID'}
                studentName={activeInvoice.student_name}
                studentEmail={activeInvoice.student_email}
                studentPhone={activeInvoice.student_phone}
                studentAddress={activeInvoice.college || 'DeploriX Academy Learner'}
                referenceId={activeInvoice.deplorix_id}
                courseTitle={activeInvoice.course_title}
                subtotal={Number(activeInvoice.amount || Math.round(Number(activeInvoice.total || 0) * 0.82))}
                tax={Number(activeInvoice.tax || Math.round(Number(activeInvoice.total || 0) * 0.18))}
                total={Number(activeInvoice.total || 0)}
                lineItems={activeInvoice.line_items}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <DeploriXQRCode
                type="STUDENT"
                value={activeInvoice.deplorix_id}
                size={84}
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadInvoicePdf(activeInvoice)}
                  className="px-4 py-2 rounded-xl bg-purple-600 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default SuperAdminCredentialsPage;
