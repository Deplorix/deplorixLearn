import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { OfferLetter, Course } from '../../types/index.ts';
import { downloadOfferLetterPdf } from '../../utils/generateOfferLetterPdf.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import {
  FileCheck2,
  Mail,
  Share2,
  Download,
  Printer,
  Sparkles,
  CheckCircle2,
  Clock,
  User,
  Calendar,
  Building,
  Layers,
  Search,
  Plus,
  Edit3,
  Trash2,
  Check,
  Send,
  Eye,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  Award,
  RefreshCw,
  Phone,
  Filter,
  Building2,
  Copy,
  Briefcase
} from 'lucide-react';
import { Modal } from '../../components/common/Modal.tsx';
import { PurpleOfferLetterDocument } from '../../components/documents/PurpleOfferLetterDocument.tsx';

interface AdminOfferLettersPageProps {
  onNavigate?: (path: string) => void;
}

export const AdminOfferLettersPage: React.FC<AdminOfferLettersPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'DIRECTORY' | 'EDITOR'>('DIRECTORY');
  const [offerLetters, setOfferLetters] = useState<OfferLetter[]>([]);
  const [paidCandidates, setPaidCandidates] = useState<any[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ISSUED' | 'SENT_EMAIL' | 'SENT_WHATSAPP' | 'ACCEPTED'>('ALL');

  // Currently Editing / Selected Offer Letter Form State
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [confirmDeleteOfferId, setConfirmDeleteOfferId] = useState<string | null>(null);
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [deplorixId, setDeplorixId] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [position, setPosition] = useState('Web Development Intern');
  const [department, setDepartment] = useState('Software / Development Team');
  const [courseId, setCourseId] = useState('crs_01');
  const [courseTitle, setCourseTitle] = useState('Web Development Internship Program');
  const [issueDate, setIssueDate] = useState(() =>
    new Date().toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  );
  const [commencementDate, setCommencementDate] = useState('');
  const [duration, setDuration] = useState('1 Month');
  const [mode, setMode] = useState('on-site/offline');

  // Action Modals State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [actionTargetOffer, setActionTargetOffer] = useState<OfferLetter | null>(null);
  const [whatsAppUrl, setWhatsAppUrl] = useState<string>('');
  const [whatsAppText, setWhatsAppText] = useState<string>('');
  const [isDispatching, setIsDispatching] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  // Custom Company Logo Branding
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomLogoUrl(reader.result as string);
        showToast('Custom company logo updated on letterhead!');
      };
      reader.readAsDataURL(file);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [letters, candidates, courseList] = await Promise.all([
        api.getOfferLetters().catch(() => []),
        api.getOfferCandidates().catch(() => []),
        api.getCourses().catch(() => []),
      ]);
      setOfferLetters(letters || []);
      setPaidCandidates(candidates || []);
      setCourses(courseList || []);
    } catch (err) {
      console.error('Failed to load offer letters data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Prefill candidate from selection
  const handleSelectCandidate = (candidate: any) => {
    setStudentId(candidate.student_id);
    setStudentName(candidate.name);
    setStudentEmail(candidate.email || '');
    setStudentPhone(candidate.phone || '');
    setDeplorixId(candidate.deplorix_id || 'DLX-STU-' + Math.floor(100000 + Math.random() * 900000));
    setCourseId(candidate.course_id || 'crs_01');
    setCourseTitle(candidate.course_title || 'Web Development Internship');
    
    // Auto-derive position from course or default to Web Development Intern
    if (candidate.course_title?.toLowerCase().includes('java')) {
      setPosition('Java Full-Stack Developer Intern');
    } else if (candidate.course_title?.toLowerCase().includes('cloud')) {
      setPosition('Cloud Software Engineering Intern');
    } else {
      setPosition('Web Development Intern');
    }

    setCommencementDate('May 20, 2026');
    setDuration('1 Month');
    setMode('on-site/offline');
    showToast(`Template prefilled for ${candidate.name}`);
  };

  const handleResetForm = () => {
    setSelectedOfferId(null);
    setStudentId('');
    setStudentName('');
    setDeplorixId('');
    setStudentEmail('');
    setStudentPhone('');
    setPosition('Web Development Intern');
    setDepartment('Software / Development Team');
    setCommencementDate('May 20, 2026');
    setDuration('1 Month');
    setMode('on-site/offline');
    setIssueDate(new Date().toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }));
  };

  const handleEditOffer = (offer: OfferLetter) => {
    setSelectedOfferId(offer.id);
    setStudentId(offer.student_id);
    setStudentName(offer.student_name);
    setDeplorixId(offer.deplorix_id || '');
    setStudentEmail(offer.student_email);
    setStudentPhone(offer.student_phone);
    setPosition(offer.degree || 'Web Development Intern');
    setDepartment('Software / Development Team');
    setCourseId(offer.course_id);
    setCourseTitle(offer.course_title);
    setIssueDate(offer.issue_date);
    setCommencementDate(offer.commencement_date);
    setDuration(offer.duration || '1 Month');
    setMode(offer.mode || 'on-site/offline');
    setActiveTab('EDITOR');
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload: Partial<OfferLetter> = {
        student_id: studentId || `stu_${Date.now()}`,
        student_name: studentName,
        deplorix_id: deplorixId,
        student_email: studentEmail,
        student_phone: studentPhone,
        college: 'DeploriX Institute of Technology',
        degree: position, // Store position in degree field for clean persistence
        course_id: courseId,
        course_title: courseTitle,
        batch_id: '',
        batch_name: 'Individual Mentored Track',
        issue_date: issueDate,
        commencement_date: commencementDate,
        duration: duration,
        mode: mode,
        tuition_fee: 0, // No fee mentioned as requested
        payment_reference: 'VERIFIED_ENROLLMENT',
        payment_amount_paid: 0,
        payment_status: 'PAID',
        status: 'ISSUED',
        issued_by_name: 'HR Team',
        issued_by_title: 'Admissions & Talent Acquisition',
        authorized_signatory_name: 'Kiran Shetty',
        authorized_signatory_title: 'Founder, DeploriX Technologies',
        terms_and_conditions: [
          'You are required to maintain strict confidentiality of company and employee information',
          'You must adhere to company policies and maintain professional conduct at all times'
        ],
        learning_outcomes: [
          'Lead and manage a team of interns/employees to ensure timely project delivery',
          'Assign tasks, track progress, and maintain accountability within the team',
          'Coordinate with different departments to align project goals',
          'Conduct regular meetings, performance reviews, and feedback sessions'
        ]
      };

      if (selectedOfferId) {
        await api.updateOfferLetter(selectedOfferId, payload);
        showToast('Offer letter updated successfully!');
      } else {
        await api.createOfferLetter(payload);
        showToast('Official offer letter generated & registered!');
      }

      await loadData();
      setActiveTab('DIRECTORY');
      handleResetForm();
    } catch (err: any) {
      showToast(err.message || 'Failed to save offer letter');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteOffer = async (id: string, offerNumber: string) => {
    if (confirmDeleteOfferId !== id) {
      setConfirmDeleteOfferId(id);
      return;
    }
    try {
      await api.deleteOfferLetter(id);
      setConfirmDeleteOfferId(null);
      showToast(`Offer letter ${offerNumber} removed`);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete offer letter');
    }
  };

  // WhatsApp Share Modal
  const handleOpenWhatsAppModal = (offer: OfferLetter) => {
    setActionTargetOffer(offer);
    const pos = offer.degree || 'Web Development Intern';
    const directUrl = `${window.location.origin}/student/offer-letter?id=${offer.id || offer.offer_number}`;
    const message = 
`🎓 *OFFICIAL OFFER LETTER — DEPLORIX TECHNOLOGIES PVT. LTD.*

Dear *${offer.student_name}*,

We are pleased to inform you that you have been selected for the position of *${pos}* at *Deplorix Technologies Pvt. Ltd.*

Based on your profile, leadership potential, and performance during the selection process, we believe you will play a key role in driving team success and contributing to the company's growth.

🔑 *OFFER DETAILS:*
• Company Name: DeploriX Technologies pvt.ltd
• Candidate Name: ${offer.student_name}
• Candidate ID: ${offer.deplorix_id || offer.offer_number}
• Position: ${pos}
• Department: Software / Development Team
• Start Date: ${offer.commencement_date || 'May 20, 2026'}
• Duration: ${offer.duration || '1 Month'}
• Work Mode: ${offer.mode || 'on-site/offline'}

🎯 *ROLES & RESPONSIBILITIES:*
• Lead and manage a team of interns/employees to ensure timely project delivery
• Assign tasks, track progress, and maintain accountability within the team
• Coordinate with different departments to align project goals
• Conduct regular meetings, performance reviews, and feedback sessions

🎁 *BENEFITS:*
• Offer Letter & Experience Certificate
• Internship / Employment Completion Certificate
• Mentorship and Real-Time Project Exposure
• Letter of Recommendation (based on performance)

🔗 *ACCESS YOUR SECURED OFFER LETTER:*
${directUrl}

📜 *Terms & Conditions:*
• You are required to maintain strict confidentiality of company and employee information
• You must adhere to company policies and maintain professional conduct at all times

Kindly confirm your acceptance of this offer by replying to this message or email.

*HR Team, DEPLORIX TECHNOLOGIES*
✉️ deplorixtechnologies@gmail.com | 📞 +91 9945831090
🌐 www.deplorixtechnologies.site`;

    const cleanPhone = (offer.student_phone || '').replace(/\D/g, '');
    const phoneParam = cleanPhone.length >= 10 ? `phone=${cleanPhone}&` : '';
    const url = `https://api.whatsapp.com/send?${phoneParam}text=${encodeURIComponent(message)}`;

    setWhatsAppText(message);
    setWhatsAppUrl(url);
    setIsWhatsAppModalOpen(true);
  };

  const handleConfirmSendWhatsApp = async () => {
    if (!actionTargetOffer) return;
    setIsDispatching(true);
    try {
      openExternalUrl(whatsAppUrl);
      await api.sendOfferLetterWhatsApp(actionTargetOffer.id);
      showToast(`Offer shared via WhatsApp to ${actionTargetOffer.student_name}`);
      setIsWhatsAppModalOpen(false);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Dispatched successfully');
    } finally {
      setIsDispatching(false);
    }
  };

  // Email Share Modal
  const handleOpenEmailModal = (offer: OfferLetter) => {
    setActionTargetOffer(offer);
    setIsEmailModalOpen(true);
  };

  const handleConfirmSendEmail = async () => {
    if (!actionTargetOffer) return;
    setIsDispatching(true);
    try {
      await api.sendOfferLetterEmail(actionTargetOffer.id);
      showToast(`Official Offer Letter emailed to ${actionTargetOffer.student_email}`);
      setIsEmailModalOpen(false);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Dispatched email successfully');
    } finally {
      setIsDispatching(false);
    }
  };

  const handleDownloadPdf = async (offer: OfferLetter) => {
    showToast(`Generating clean A4 PDF for ${offer.student_name}...`);
    try {
      const letterheadEl = document.getElementById('offer-letter-letterhead');
      if (letterheadEl) {
        // @ts-ignore
        const html2pdfModule: any = await import('html2pdf.js');
        const html2pdf: any = html2pdfModule.default || html2pdfModule;
        const safeName = (offer.student_name || 'Candidate').replace(/[^a-zA-Z0-9]/g, '_');
        const opt = {
          margin: [8, 8, 8, 8] as [number, number, number, number],
          filename: `DeploriX_Offer_Letter_${safeName}_${offer.offer_number || '2026'}.pdf`,
          image: { type: 'jpeg' as const, quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, letterRendering: true, logging: false },
          jsPDF: { unit: 'mm' as const, format: 'a4', orientation: 'portrait' as const },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
        };
        await (html2pdf as any)().set(opt).from(letterheadEl).save();
        showToast(`A4 PDF exported cleanly!`);
        return;
      }
    } catch (err) {
      console.warn('html2pdf export fallback to vector jsPDF:', err);
    }

    // High quality vector jsPDF fallback
    downloadOfferLetterPdf(offer);
    showToast(`Official Offer Letter downloaded for ${offer.student_name}`);
  };

  // Filtered List
  const filteredOffers = offerLetters.filter((o) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !searchQuery ||
      o.student_name?.toLowerCase().includes(q) ||
      o.student_email?.toLowerCase().includes(q) ||
      o.deplorix_id?.toLowerCase().includes(q) ||
      o.offer_number?.toLowerCase().includes(q) ||
      o.degree?.toLowerCase().includes(q);

    const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Current preview object for Editor
  const currentPreviewOffer: OfferLetter = {
    id: selectedOfferId || 'preview_id',
    offer_number: selectedOfferId ? offerLetters.find(o => o.id === selectedOfferId)?.offer_number || 'DLX-OFR-NEW' : 'DLX-OFR-NEW',
    student_id: studentId || 'usr_stu_preview',
    student_name: studentName || 'Candidate Name',
    deplorix_id: deplorixId || 'DLX-STU-000000',
    student_email: studentEmail || 'candidate@example.com',
    student_phone: studentPhone || '',
    college: 'DeploriX Technologies',
    degree: position,
    course_id: courseId,
    course_title: courseTitle,
    batch_id: '',
    batch_name: 'Individual Mentored Track',
    issue_date: issueDate || new Date().toLocaleDateString('en-GB'),
    commencement_date: commencementDate || 'TBD',
    duration: duration || '1 Month',
    mode: mode || 'on-site/offline',
    tuition_fee: 0,
    payment_status: 'PAID',
    status: 'ISSUED',
    issued_by_name: 'HR Team',
    issued_by_title: 'Admissions & Talent Acquisition',
    authorized_signatory_name: 'Kiran Shetty',
    authorized_signatory_title: 'Founder, DeploriX Technologies',
    terms_and_conditions: [
      'You are required to maintain strict confidentiality of company and employee information',
      'You must adhere to company policies and maintain professional conduct at all times'
    ],
    learning_outcomes: [
      'Lead and manage a team of interns/employees to ensure timely project delivery',
      'Assign tasks, track progress, and maintain accountability within the team',
      'Coordinate with different departments to align project goals',
      'Conduct regular meetings, performance reviews, and feedback sessions'
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Notice */}
      {toastMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-emerald-700 hover:text-emerald-950 font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-1.5 text-center md:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Official Corporate Offer Letter Desk</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            DeploriX Technologies <span className="text-indigo-600">Offer Letters</span>
          </h1>
          <p className="text-xs text-slate-500 font-medium max-w-2xl">
            Generate and customize corporate offer letters for selected candidates, and share directly to their Mail or WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              handleResetForm();
              setActiveTab('EDITOR');
            }}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/25 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Offer Letter</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-200/80 rounded-2xl w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('DIRECTORY')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'DIRECTORY'
              ? 'bg-white text-indigo-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Building className="w-4 h-4 text-indigo-600" />
          <span>Issued Offers Directory ({offerLetters.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('EDITOR')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'EDITOR'
              ? 'bg-white text-indigo-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Edit3 className="w-4 h-4 text-indigo-600" />
          <span>Template Editor & Live Preview</span>
        </button>
      </div>

      {/* TAB 1: DIRECTORY TABLE */}
      {activeTab === 'DIRECTORY' && (
        <div className="space-y-4">
          {/* Confirmed Candidates Bar */}
          {paidCandidates.length > 0 && (
            <div className="bg-indigo-50/60 rounded-2xl p-4 border border-indigo-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                  {paidCandidates.length}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-indigo-950">Selected Candidates Ready for Offer Letter</h4>
                  <p className="text-[11px] text-indigo-700">Click any candidate to prefill the official offer letter template.</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {paidCandidates.slice(0, 4).map((c) => (
                  <button
                    key={c.student_id + c.name}
                    type="button"
                    onClick={() => {
                      handleSelectCandidate(c);
                      setActiveTab('EDITOR');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-xs font-semibold text-indigo-900 hover:bg-indigo-100 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer"
                  >
                    <span>{c.name}</span>
                    <ArrowRight className="w-3 h-3 text-indigo-500" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Directory Filter Bar */}
          <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by candidate name, DeploriX ID, email, or role..."
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e: any) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ISSUED">Issued</option>
                  <option value="SENT_WHATSAPP">Sent via WhatsApp</option>
                  <option value="SENT_EMAIL">Sent via Email</option>
                  <option value="ACCEPTED">Accepted</option>
                </select>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-100">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-100 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3.5 px-4">Offer Ref & Date</th>
                    <th className="py-3.5 px-4">Candidate Details</th>
                    <th className="py-3.5 px-4">Position / Role</th>
                    <th className="py-3.5 px-4">Department & Duration</th>
                    <th className="py-3.5 px-4">Joining Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Direct Share Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {filteredOffers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No offer letters found. Click "New Offer Letter" to generate one.
                      </td>
                    </tr>
                  ) : (
                    filteredOffers.map((offer) => {
                      const isSentEmail = (offer.sent_email_count || 0) > 0 || offer.status === 'SENT_EMAIL';
                      const isSentWhatsApp = (offer.sent_whatsapp_count || 0) > 0 || offer.status === 'SENT_WHATSAPP';
                      const pos = offer.degree || 'Web Development Intern';

                      return (
                        <tr key={offer.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3.5 px-4">
                            <span className="font-mono font-bold text-indigo-700 block">{offer.offer_number}</span>
                            <span className="text-[11px] text-slate-400">{offer.issue_date}</span>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-900 block">{offer.student_name}</span>
                            <span className="text-[11px] text-slate-500 block truncate max-w-[180px]">{offer.student_email}</span>
                            {offer.deplorix_id && (
                              <span className="text-[10px] font-mono text-slate-400">{offer.deplorix_id}</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-slate-900 block">{pos}</span>
                            <span className="text-[10px] text-slate-500">{offer.mode || 'on-site/offline'}</span>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="text-slate-800 block">Software / Development Team</span>
                            <span className="text-[10px] text-indigo-600 font-semibold">{offer.duration || '1 Month'}</span>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-slate-900 block">{offer.commencement_date || 'May 20, 2026'}</span>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="space-y-1">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                offer.status === 'ACCEPTED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : isSentWhatsApp
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : isSentEmail
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-indigo-50 text-indigo-700'
                              }`}>
                                {offer.status}
                              </span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* WhatsApp Share Button */}
                              <button
                                type="button"
                                onClick={() => handleOpenWhatsAppModal(offer)}
                                title="Share Offer via WhatsApp"
                                className="p-2 rounded-xl text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors cursor-pointer"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>

                              {/* Email Dispatch Button */}
                              <button
                                type="button"
                                onClick={() => handleOpenEmailModal(offer)}
                                title="Send Offer Letter to Email"
                                className="p-2 rounded-xl text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </button>

                              {/* Download PDF */}
                              <button
                                type="button"
                                onClick={() => handleDownloadPdf(offer)}
                                title="Download Official Letterhead PDF"
                                className="p-2 rounded-xl text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>

                              {/* Edit Offer */}
                              <button
                                type="button"
                                onClick={() => handleEditOffer(offer)}
                                title="Edit Offer Template"
                                className="p-2 rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              {/* Delete Offer */}
                              <button
                                type="button"
                                onClick={() => handleDeleteOffer(offer.id, offer.offer_number)}
                                title={confirmDeleteOfferId === offer.id ? 'Click again to confirm deletion' : 'Delete Offer Record'}
                                className={`p-2 rounded-xl transition-colors cursor-pointer text-[10px] font-bold flex items-center gap-1 ${
                                  confirmDeleteOfferId === offer.id
                                    ? 'bg-red-600 text-white px-2.5'
                                    : 'text-red-600 bg-red-50 hover:bg-red-100'
                                }`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {confirmDeleteOfferId === offer.id && <span>Confirm</span>}
                              </button>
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

      {/* TAB 2: TEMPLATE CUSTOMIZER & LIVE LETTERHEAD PREVIEW */}
      {activeTab === 'EDITOR' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Form Customizer (5 cols) */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {selectedOfferId ? 'Edit Offer Letter' : 'Customize Offer Letter'}
                </h2>
                <p className="text-[11px] text-slate-500">
                  Fill in candidate ID, name, email, phone, and joining date.
                </p>
              </div>

              {selectedOfferId && (
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  New Offer
                </button>
              )}
            </div>

            <form onSubmit={handleSaveOffer} className="space-y-4">
              {/* Quick Candidate Selector */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Prefill From Selected Candidate
                </label>
                <select
                  value={studentId}
                  onChange={(e) => {
                    const c = paidCandidates.find(p => p.student_id === e.target.value);
                    if (c) handleSelectCandidate(c);
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                >
                  <option value="">Select a student or type manually below</option>
                  {paidCandidates.map((c) => (
                    <option key={c.student_id + c.name} value={c.student_id}>
                      {c.name} ({c.deplorix_id || 'ID on file'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Company Logo Customizer */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Company Logo Branding</span>
                  </label>
                  {customLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setCustomLogoUrl(null)}
                      className="text-[10px] text-rose-600 hover:underline cursor-pointer"
                    >
                      Reset to Default
                    </button>
                  )}
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                />
              </div>

              {/* Candidate Full Name & ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Candidate Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g. P Prasad"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Candidate ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={deplorixId}
                    onChange={(e) => setDeplorixId(e.target.value)}
                    placeholder="e.g. DLX-STU-000005"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold text-indigo-700 focus:bg-white"
                  />
                </div>
              </div>

              {/* Email & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Candidate Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    placeholder="prasad@gmail.com"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    WhatsApp Phone Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    placeholder="+91 98450 11223"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white"
                  />
                </div>
              </div>

              {/* Position & Department */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Position *
                  </label>
                  <input
                    type="text"
                    required
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="Web Development Intern"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Software / Development Team"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
                  />
                </div>
              </div>

              {/* Start Date / Joining Date & Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Start Date (Joining Date) *
                  </label>
                  <input
                    type="text"
                    required
                    value={commencementDate}
                    onChange={(e) => setCommencementDate(e.target.value)}
                    placeholder="May 20, 2026"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-indigo-700"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Duration
                  </label>
                  <input
                    type="text"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="1 Month"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
                  />
                </div>
              </div>

              {/* Work Mode & Issue Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Work Mode
                  </label>
                  <input
                    type="text"
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                    placeholder="on-site/offline"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Issue Date Text
                  </label>
                  <input
                    type="text"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    placeholder="Tuesday, 15 May 2026"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
                  />
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-3 px-4 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>{selectedOfferId ? 'Update Offer Letter' : 'Save & Issue Official Offer'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right Live Letterhead Preview (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Direct Sharing Top Bar */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">Direct Share:</span>
                <span className="text-[10px] font-mono text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded font-bold">
                  {currentPreviewOffer.offer_number}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Share WhatsApp */}
                <button
                  type="button"
                  onClick={() => handleOpenWhatsAppModal(currentPreviewOffer)}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>WhatsApp</span>
                </button>

                {/* Send Email */}
                <button
                  type="button"
                  onClick={() => handleOpenEmailModal(currentPreviewOffer)}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Mail className="w-3.5 h-3.5 text-blue-600" />
                  <span>Email</span>
                </button>

                {/* Download PDF */}
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(currentPreviewOffer)}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Download PDF</span>
                </button>

                {/* Print */}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </div>
            </div>

            {/* Official Modern Purple Corporate Offer Letterhead */}
            <PurpleOfferLetterDocument
              id="offer-letter-letterhead"
              offer={currentPreviewOffer}
              positionOverride={position}
              departmentOverride={department}
              customLogoUrl={customLogoUrl || undefined}
            />
          </div>
        </div>
      )}

      {/* WHATSAPP SHARE MODAL */}
      {isWhatsAppModalOpen && actionTargetOffer && (
        <Modal
          isOpen={isWhatsAppModalOpen}
          onClose={() => setIsWhatsAppModalOpen(false)}
          title="Share Offer Letter via WhatsApp"
          subtitle={`Send official offer directly to ${actionTargetOffer.student_name} (${actionTargetOffer.student_phone})`}
          maxWidth="max-w-lg"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-900">
              <span className="font-bold block mb-1">Pre-formatted WhatsApp Message (Zero Fee Mention)</span>
              <p className="text-[11px] text-emerald-800">
                Opening WhatsApp will populate this exact message for instant sending.
              </p>
            </div>

            <div className="bg-slate-900 text-slate-100 p-4 rounded-xl font-mono text-[11px] max-h-56 overflow-y-auto whitespace-pre-wrap leading-relaxed">
              {whatsAppText}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(whatsAppText);
                  setCopiedText(true);
                  setTimeout(() => setCopiedText(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200 font-semibold cursor-pointer"
              >
                {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedText ? 'Copied' : 'Copy Text'}</span>
              </button>

              <button
                type="button"
                disabled={isDispatching}
                onClick={handleConfirmSendWhatsApp}
                className="px-5 py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <Share2 className="w-4 h-4" />
                <span>Open WhatsApp & Send</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* EMAIL SHARE MODAL */}
      {isEmailModalOpen && actionTargetOffer && (
        <Modal
          isOpen={isEmailModalOpen}
          onClose={() => setIsEmailModalOpen(false)}
          title="Send Offer Letter to Email"
          subtitle={`Dispatch official offer letter to ${actionTargetOffer.student_email}`}
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-blue-50 rounded-xl border border-blue-200 text-blue-900">
              <p className="text-xs font-semibold">Recipient: {actionTargetOffer.student_name}</p>
              <p className="text-[11px] text-blue-700 font-mono mt-0.5">{actionTargetOffer.student_email}</p>
            </div>

            <p className="text-slate-600">
              The recipient will receive an official notification email containing the corporate Offer Letter, roles and responsibilities, joining date, and HR contact credentials.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                className="px-4 py-2 rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDispatching}
                onClick={handleConfirmSendEmail}
                className="px-5 py-2.5 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 transition flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <Mail className="w-4 h-4" />
                <span>{isDispatching ? 'Sending...' : 'Dispatch Email Now'}</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
