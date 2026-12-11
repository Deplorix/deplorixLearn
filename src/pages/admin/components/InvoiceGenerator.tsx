import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../../services/api.ts';
import { InvoiceService, formatINR, numberToWordsINR } from '../../../services/invoiceService.ts';
import { Invoice, Course, StudentProfile } from '../../../types/index.ts';
import {
  FileText,
  Download,
  Mail,
  Printer,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Share2,
  Sparkles,
  RefreshCw,
  Building,
  User,
  CreditCard,
  QrCode,
  ShieldCheck,
  Check,
  Send,
  Eye,
  Calendar,
  Layers,
  ArrowRight
} from 'lucide-react';
import { PurpleInvoiceDocument } from '../../../components/documents/PurpleInvoiceDocument.tsx';

interface InvoiceGeneratorProps {
  onNavigate?: (path: string) => void;
  initialStudentId?: string;
  onInvoiceCreated?: (invoice: Invoice) => void;
}

interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
}

export const InvoiceGenerator: React.FC<InvoiceGeneratorProps> = ({
  onNavigate,
  initialStudentId,
  onInvoiceCreated
}) => {
  const [activeTab, setActiveTab] = useState<'GENERATOR' | 'DIRECTORY'>('GENERATOR');
  const [students, setStudents] = useState<any[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form Fields
  const [selectedStudentId, setSelectedStudentId] = useState<string>(initialStudentId || '');
  const [studentName, setStudentName] = useState('');
  const [deplorixId, setDeplorixId] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [college, setCollege] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [batchName, setBatchName] = useState('Individual Mentored Track');
  const [invoiceNumber, setInvoiceNumber] = useState(InvoiceService.generateDraftNumber());
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PENDING'>('PAID');
  const [paymentMethod, setPaymentMethod] = useState('DIRECT_TRANSFER');
  const [gstin, setGstin] = useState('29AABCE1234F1Z8');
  const [notes, setNotes] = useState('Official enrollment fee receipt. 90-day course credentials active upon Super Admin issuance.');

  // Line Items
  const [lineItems, setLineItems] = useState<LineItem[]>([
    {
      id: 'li_1',
      description: '90-Day Course Enrollment Tuition',
      quantity: 1,
      unit_price: 0,
      amount: 0
    }
  ]);

  const [discount, setDiscount] = useState<number>(0);
  const [taxRatePercent, setTaxRatePercent] = useState<number>(18);

  // Actions state
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Email Modal
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [customEmailSubject, setCustomEmailSubject] = useState('');
  const [customEmailBody, setCustomEmailBody] = useState('');
  const [lastSavedInvoice, setLastSavedInvoice] = useState<Invoice | null>(null);

  const printableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    setIsLoading(true);
    try {
      const [stuRes, courseRes, invRes] = await Promise.all([
        api.getStudents().catch(() => []),
        api.getCourses().catch(() => []),
        api.getInvoices().catch(() => [])
      ]);
      setStudents(stuRes || []);
      setCourses(courseRes || []);
      setInvoices(invRes || []);

      if (stuRes && stuRes.length > 0 && !selectedStudentId) {
        populateStudent(stuRes[0]);
      }
    } catch (err) {
      console.error('Failed to load invoice generator data', err);
    } finally {
      setIsLoading(false);
    }
  };

  const populateStudent = (stu: any) => {
    if (!stu) return;
    setSelectedStudentId(stu.id);
    setStudentName(stu.name || '');
    setDeplorixId(stu.deplorix_id || '');
    setStudentEmail(stu.email || '');
    setStudentPhone(stu.phone || '');
    setCollege(stu.college || '');
    if (stu.course_title) {
      setCourseTitle(stu.course_title);
    }
    setBatchName('Individual Mentored Track');
  };

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 4500);
  };

  // Line Items Handlers
  const handleAddLineItem = () => {
    const newItem: LineItem = {
      id: `li_${Date.now()}`,
      description: 'Career Defense & Placement Assurance Program',
      quantity: 1,
      unit_price: 0,
      amount: 0
    };
    setLineItems([...lineItems, newItem]);
  };

  const handleUpdateLineItem = (id: string, field: keyof LineItem, val: any) => {
    setLineItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const updated = { ...item, [field]: val };
      if (field === 'quantity' || field === 'unit_price') {
        const qty = Number(field === 'quantity' ? val : item.quantity) || 0;
        const rate = Number(field === 'unit_price' ? val : item.unit_price) || 0;
        updated.amount = qty * rate;
      }
      return updated;
    }));
  };

  const handleRemoveLineItem = (id: string) => {
    if (lineItems.length <= 1) return;
    setLineItems(lineItems.filter(item => item.id !== id));
  };

  // Financial Calculations
  const grossAmount = lineItems.reduce((acc, curr) => acc + curr.amount, 0);
  const safeDiscount = Math.min(grossAmount, Math.max(0, Number(discount) || 0));
  const subtotal = Math.max(0, grossAmount - safeDiscount);
  const taxAmount = Math.round(subtotal * (taxRatePercent / 100));
  const cgstAmount = Math.round(taxAmount / 2);
  const sgstAmount = taxAmount - cgstAmount;
  const grandTotal = subtotal + taxAmount;
  const totalInWords = numberToWordsINR(grandTotal);

  // Actions
  const handleSaveInvoice = async (): Promise<Invoice | null> => {
    setErrorNotice(null);
    if (!studentName.trim() || !courseTitle.trim()) {
      setErrorNotice('Student Name and Course Title are required.');
      return null;
    }

    setIsSaving(true);
    try {
      const invoiceData = {
        invoice_number: invoiceNumber,
        student_name: studentName.trim(),
        deplorix_id: deplorixId.trim(),
        student_email: studentEmail.trim(),
        student_phone: studentPhone.trim(),
        college: college.trim(),
        course_title: courseTitle.trim(),
        batch_name: batchName.trim(),
        amount: subtotal,
        discount: safeDiscount,
        tax: taxAmount,
        cgst: cgstAmount,
        sgst: sgstAmount,
        total: grandTotal,
        status: paymentStatus,
        due_date: dueDate,
        payment_method: paymentMethod,
        gstin,
        notes,
        line_items: lineItems.map(l => ({
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unit_price,
          amount: l.amount
        }))
      };

      const created = await InvoiceService.createEnrollmentInvoice(invoiceData as any);
      setLastSavedInvoice(created);
      showToast(`Tax invoice ${created.invoice_number} saved & registered into academy finance ledger!`);
      if (onInvoiceCreated) onInvoiceCreated(created);

      // Refresh invoice directory
      const refreshedInvoices = await api.getInvoices();
      setInvoices(refreshedInvoices);

      return created;
    } catch (err: any) {
      setErrorNotice(err.message || 'Failed to save invoice.');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadPDF = async () => {
    // Save first if not saved
    let inv = lastSavedInvoice;
    if (!inv) {
      inv = await handleSaveInvoice();
    }

    showToast('Formatting official printable PDF layout...');
    setTimeout(() => {
      InvoiceService.printInvoiceDocument(`${studentName.replace(/\s+/g, '_')}_Tax_Invoice_${invoiceNumber}`);
    }, 500);
  };

  const handleOpenEmailModal = async () => {
    let inv = lastSavedInvoice;
    if (!inv) {
      inv = await handleSaveInvoice();
    }
    if (!inv) return;

    setCustomEmailSubject(`Official Tax Invoice & Enrollment Receipt: ${inv.invoice_number} - DeploriX Academy`);
    setCustomEmailBody(`Dear ${studentName},\n\nWe are pleased to confirm your enrollment in ${courseTitle}. Please find attached your verified Tax Invoice ${inv.invoice_number} for ₹${grandTotal.toLocaleString()} (inclusive of 18% GST).\n\nStudent DeploriX ID: ${deplorixId}\nBatch: ${batchName}\nStatus: ${paymentStatus}\n\nYou can access your student portal and start coursework at: https://academy.deplorix.app\n\nSincerely,\nAdmissions & Academic Finance Board\nDeploriX Academy`);
    setIsEmailModalOpen(true);
  };

  const handleSendEmailDispatch = async () => {
    const inv = lastSavedInvoice;
    if (!inv) return;

    setIsSendingEmail(true);
    try {
      await InvoiceService.sendInvoiceEmail(inv.id, studentEmail, customEmailSubject);
      showToast(`Automated tax invoice email successfully dispatched to ${studentEmail}!`);
      setIsEmailModalOpen(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to dispatch email.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleSendWhatsApp = async () => {
    let inv = lastSavedInvoice;
    if (!inv) {
      inv = await handleSaveInvoice();
    }
    if (!inv) return;

    setIsSendingWhatsApp(true);
    try {
      const res = await InvoiceService.sendInvoiceWhatsApp(inv.id, studentPhone);
      showToast(`Dispatched official WhatsApp invoice voucher to ${studentPhone}.`);
      if (res?.whatsapp_url) {
        // Create anchor tag and trigger click safely without window.open
        const link = document.createElement('a');
        link.href = res.whatsapp_url;
        link.target = '_blank';
        link.rel = 'noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to dispatch WhatsApp message.');
    } finally {
      setIsSendingWhatsApp(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 text-center space-y-3">
        <div className="w-10 h-10 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs font-semibold text-slate-500">Loading student directory and invoice generation engine...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Print-specific style block */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #invoice-printable-doc, #invoice-printable-doc * {
            visibility: visible;
          }
          #invoice-printable-doc {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 24px;
            background: white !important;
            color: black !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Toast Feedback */}
      {successToast && (
        <div className="no-print p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-xs flex items-center justify-between shadow-xs animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successToast}</span>
          </div>
          <button
            onClick={() => setSuccessToast(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold px-2 py-0.5 rounded cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Banner & Tab Switcher */}
      <div className="no-print bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold">
            <FileText className="w-3.5 h-3.5" />
            <span>Certified Academic Billing & Invoicing</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Enrollment Invoice Generator
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl font-medium">
            Issue verified, branded GST tax invoices for student admissions with automated email dispatch, WhatsApp delivery, and downloadable PDF receipts.
          </p>
        </div>

        <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-2xl">
          <button
            onClick={() => setActiveTab('GENERATOR')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'GENERATOR' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Invoice Studio
          </button>
          <button
            onClick={() => setActiveTab('DIRECTORY')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'DIRECTORY' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Invoice Ledger ({invoices.length})
          </button>
        </div>
      </div>

      {activeTab === 'DIRECTORY' ? (
        /* INVOICE DIRECTORY TAB */
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden space-y-4">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Registered Tax Invoices</h3>
              <p className="text-xs text-slate-400">All student enrollment vouchers registered across cohorts</p>
            </div>
            <button
              onClick={() => setActiveTab('GENERATOR')}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Invoice</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-[10px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Student Fellow</th>
                  <th className="py-3 px-4">DeploriX ID</th>
                  <th className="py-3 px-4">Enrolled Program</th>
                  <th className="py-3 px-4">Issued Date</th>
                  <th className="py-3 px-4 text-right">Amount (INR)</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                {invoices.map(inv => (
                  <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-blue-700">{inv.invoice_number}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{inv.student_name}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">{inv.deplorix_id}</td>
                    <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">{inv.course_title}</td>
                    <td className="py-3.5 px-4 text-slate-500">{inv.issued_at ? inv.issued_at.split('T')[0] : '2026-10-06'}</td>
                    <td className="py-3.5 px-4 text-right font-black text-slate-900">₹{inv.total.toLocaleString()}</td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        inv.status === 'PAID' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => {
                            setInvoiceNumber(inv.invoice_number);
                            setStudentName(inv.student_name);
                            setDeplorixId(inv.deplorix_id);
                            setCourseTitle(inv.course_title);
                            setLastSavedInvoice(inv);
                            setActiveTab('GENERATOR');
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          Load in Studio
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* INVOICE STUDIO TAB */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Configuration & Inputs Panel */}
          <div className="no-print lg:col-span-5 bg-white rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">Invoice Configuration</h3>
                <p className="text-xs text-slate-400">Select enrolled student or configure billing</p>
              </div>
              <button
                onClick={() => setInvoiceNumber(InvoiceService.generateDraftNumber())}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                title="Regenerate Invoice Number"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>New Invoice #</span>
              </button>
            </div>

            {errorNotice && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorNotice}</span>
              </div>
            )}

            <div className="space-y-4 text-xs">
              {/* Quick Select Student */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Preload Enrolled Student</label>
                <select
                  value={selectedStudentId}
                  onChange={e => {
                    const st = students.find(s => s.id === e.target.value);
                    if (st) populateStudent(st);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Choose Student Fellow --</option>
                  {students.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.deplorix_id}) - {s.college}
                    </option>
                  ))}
                </select>
              </div>

              {/* Student Metadata Inputs */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Student Name *</label>
                  <input
                    type="text"
                    value={studentName}
                    onChange={e => setStudentName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">DeploriX ID *</label>
                  <input
                    type="text"
                    value={deplorixId}
                    onChange={e => setDeplorixId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Email Address</label>
                  <input
                    type="email"
                    value={studentEmail}
                    onChange={e => setStudentEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={studentPhone}
                    onChange={e => setStudentPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">College / University</label>
                <input
                  type="text"
                  value={college}
                  onChange={e => setCollege(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                />
              </div>

              {/* Course Selection */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Course Curriculum *</label>
                <select
                  value={courseTitle}
                  onChange={e => setCourseTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold"
                >
                  <option value="Java Full-Stack Developer Course (5 Modules · 60 Videos)">Java Full-Stack Developer Course (5 Modules · 60 Videos)</option>
                  <option value="Python AI, Data Science & Machine Learning Specialization">Python AI, Data Science & Machine Learning Specialization</option>
                  <option value="Full-Stack Cloud DevOps, Kubernetes & CI/CD Specialization">Full-Stack Cloud DevOps, Kubernetes & CI/CD Specialization</option>
                  <option value="DSA Masterclass & Technical Interview Placement Defense">DSA Masterclass & Technical Interview Placement Defense</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Issue Date</label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={e => setIssueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Payment Status</label>
                  <select
                    value={paymentStatus}
                    onChange={e => setPaymentStatus(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-bold"
                  >
                    <option value="PAID">PAID (Verified Inflow)</option>
                    <option value="PENDING">PENDING (Payment Due)</option>
                  </select>
                </div>
              </div>

              {/* Line Items Editor */}
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Itemized Fee Breakdown</span>
                  <button
                    type="button"
                    onClick={handleAddLineItem}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {lineItems.map((item, idx) => (
                    <div key={item.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={item.description}
                          onChange={e => handleUpdateLineItem(item.id, 'description', e.target.value)}
                          placeholder="Item Description"
                          className="w-full px-2 py-1 bg-white rounded-lg border border-slate-200 text-xs font-semibold"
                        />
                        {lineItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveLineItem(item.id)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        <div>
                          <span className="text-slate-400 block mb-0.5">Quantity</span>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={e => handleUpdateLineItem(item.id, 'quantity', e.target.value)}
                            className="w-full px-2 py-1 bg-white rounded-lg border border-slate-200"
                          />
                        </div>
                        <div>
                          <span className="text-slate-400 block mb-0.5">Unit Rate (₹)</span>
                          <input
                            type="number"
                            min="0"
                            value={item.unit_price}
                            onChange={e => handleUpdateLineItem(item.id, 'unit_price', e.target.value)}
                            className="w-full px-2 py-1 bg-white rounded-lg border border-slate-200 font-bold"
                          />
                        </div>
                        <div className="text-right">
                          <span className="text-slate-400 block mb-0.5">Row Total</span>
                          <span className="font-black text-slate-800 text-xs pt-1 block">
                            ₹{item.amount.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Discount & GST Controls */}
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Scholarship / Discount (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={discount}
                      onChange={e => setDiscount(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">GST Tax Rate (%)</label>
                    <select
                      value={taxRatePercent}
                      onChange={e => setTaxRatePercent(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold"
                    >
                      <option value="18">18% GST (9% CGST + 9% SGST)</option>
                      <option value="0">0% (GST Exempt / Academic Subsidy)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-100 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleSaveInvoice}
                  disabled={isSaving}
                  className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Registering into Ledger...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Save & Register to Academy Ledger</span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadPDF}
                    className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-blue-600" />
                    <span>Print PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenEmailModal}
                    className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-purple-600" />
                    <span>Email</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSendWhatsApp}
                    disabled={isSendingWhatsApp}
                    className="py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>WhatsApp</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Live Branded Modern Purple Printable Document Preview */}
          <div className="lg:col-span-7">
            <PurpleInvoiceDocument
              id="invoice-printable-doc"
              invoiceNumber={invoiceNumber}
              issueDate={issueDate}
              dueDate={dueDate}
              status={paymentStatus}
              studentName={studentName || 'Student Name'}
              studentEmail={studentEmail}
              studentPhone={studentPhone}
              studentAddress={college || 'DeploriX Academy Learner'}
              referenceId={deplorixId || 'DLX-STUDENT'}
              paymentTerms={paymentStatus === 'PAID' ? 'Paid / Verified Inflow' : 'Net 7 Days'}
              courseTitle={courseTitle || '90-Day Course Program'}
              duration="90 Days"
              subtotal={grossAmount}
              discount={safeDiscount}
              tax={taxAmount}
              taxRateLabel={`GST (${taxRatePercent}%)`}
              total={grandTotal}
              lineItems={lineItems.map((item) => ({
                description: item.description,
                subDescription: courseTitle,
                duration: '90 Days',
                unit_price: item.unit_price,
                amount: item.amount,
              }))}
              signatoryName="Authorized Signatory"
            />
          </div>
        </div>
      )}

      {/* Email Dispatch Modal */}
      {isEmailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-purple-600" />
                <h3 className="text-base font-bold text-slate-900">Automated Invoice Email Dispatch</h3>
              </div>
              <button
                onClick={() => setIsEmailModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xs font-bold"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Recipient Student Email</label>
                <input
                  type="email"
                  value={studentEmail}
                  onChange={e => setStudentEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Subject</label>
                <input
                  type="text"
                  value={customEmailSubject}
                  onChange={e => setCustomEmailSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Message Body</label>
                <textarea
                  rows={6}
                  value={customEmailBody}
                  onChange={e => setCustomEmailBody(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendEmailDispatch}
                disabled={isSendingEmail}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSendingEmail ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Dispatching Email...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Dispatch Official Invoice Email</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
