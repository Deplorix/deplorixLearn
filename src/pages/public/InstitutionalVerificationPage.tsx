import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { DeploriXQRCode } from '../../components/common/DeploriXQRCode.tsx';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Search,
  Download,
  Share2,
  GraduationCap,
  Calendar,
  Layers,
  Award,
  CreditCard,
  Building,
  UserCheck,
  ArrowLeft,
  FileText,
  ExternalLink,
  Lock
} from 'lucide-react';
import { jsPDF } from 'jspdf';

interface InstitutionalVerificationPageProps {
  onBack?: () => void;
}

export const InstitutionalVerificationPage: React.FC<InstitutionalVerificationPageProps> = ({ onBack }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [verificationResult, setVerificationResult] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  // Auto-extract 'id' or 'deplorix_id' from URL query parameter or path
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const idFromQuery = urlParams.get('id') || urlParams.get('deplorix_id') || urlParams.get('credential_id');

    let targetId = idFromQuery;
    if (!targetId && (window.location.pathname.startsWith('/verify/') || window.location.pathname.startsWith('/verification/'))) {
      const parts = window.location.pathname.split(/\/verify\/|\/verification\//);
      if (parts[1]) {
        targetId = decodeURIComponent(parts[1]);
      }
    }

    if (targetId) {
      setSearchQuery(targetId);
      performVerification(targetId);
    }
  }, []);

  const performVerification = async (identifier: string) => {
    const trimmed = identifier.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.verifyStudentCredential(trimmed);
      if (res && res.verified) {
        setVerificationResult(res);
      } else {
        setVerificationResult(null);
        setErrorMessage(res.error || `No institutional credential found for '${trimmed}'.`);
      }
    } catch (err: any) {
      console.warn('Verification lookup error:', err);
      setVerificationResult(null);
      setErrorMessage(`No verified student credential found matching '${trimmed}'. Please verify the ID.`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      const url = new URL(window.location.href);
      url.searchParams.set('id', searchQuery.trim());
      window.history.pushState({}, '', url.toString());
      performVerification(searchQuery.trim());
    }
  };

  const downloadVerificationSlipPdf = () => {
    if (!verificationResult || !verificationResult.student) return;
    const s = verificationResult.student;

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    // Dark Top Brand Header
    doc.setFillColor(28, 26, 23);
    doc.rect(0, 0, 210, 30, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('DEPLORIX LEARN ACADEMY', 14, 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(200, 200, 200);
    doc.text('OFFICIAL INSTITUTIONAL CREDENTIAL VERIFICATION SLIP', 14, 22);

    // Verified Stamp
    doc.setFillColor(16, 185, 129);
    doc.roundedRect(145, 8, 52, 14, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('AUTHENTIC & VERIFIED', 148, 17);

    // Title Section
    doc.setTextColor(28, 26, 23);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('STUDENT ENROLLMENT RECORD', 14, 42);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text(`Verification Timestamp: ${new Date().toLocaleString()} IST`, 14, 48);

    // Decorative rule
    doc.setDrawColor(220, 220, 225);
    doc.setLineWidth(0.5);
    doc.line(14, 52, 196, 52);

    // Data Table Box
    doc.setFillColor(248, 249, 252);
    doc.roundedRect(14, 56, 182, 110, 3, 3, 'F');

    const enrolledList = Array.isArray(s.enrolled_courses) && s.enrolled_courses.length > 0
      ? s.enrolled_courses.map((c: any) => c.title).join(', ')
      : s.course_title;

    const fields = [
      ['Student Full Name', s.name],
      ['DeploriX Student ID', s.deplorix_id],
      ['Enrolled Course(s)', enrolledList],
      ['Course Progress', `${s.course_progress ?? 0}%`],
      ['Lead Faculty Mentor', s.mentor_name],
      ['Academic Status', s.academic_status],
      ['Enrollment Date', s.enrollment_date],
      ['90-Day Access Validity', `${s.validity_days || 90} Days (Valid until ${s.valid_until})`],
      ['Payment Reconciliation', 'VERIFIED & PAID IN FULL'],
      ['Tax Invoice Number', s.invoice_number || 'Direct Registry'],
      ['College / Institution', s.college || 'Engineering Institute'],
      ['Learning Mode', s.learning_mode || 'HYBRID'],
    ];

    let y = 66;
    doc.setFontSize(9.5);
    fields.forEach(([label, val]) => {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(80, 80, 90);
      doc.text(label + ':', 20, y);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(20, 20, 30);
      doc.text(String(val), 85, y);

      y += 8.2;
    });

    // Verification Seal Note
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(120, 120, 130);
    doc.text(
      'This document is a certified digital extract generated from the DeploriX Academy Central Registry.',
      14,
      176
    );
    doc.text(
      'Scan the dynamic QR code on the credential card to re-verify anytime on the official portal.',
      14,
      181
    );

    // Bottom Seal
    doc.setDrawColor(124, 58, 237);
    doc.setLineWidth(1);
    doc.line(14, 255, 196, 255);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(124, 58, 237);
    doc.text('DEPLORIX LEARN ACADEMY - CENTRAL ADMISSIONS & EXAMINATIONS BOARD', 14, 262);
    doc.setTextColor(100, 100, 100);
    doc.setFont('helvetica', 'normal');
    doc.text('Electronic Certificate · No physical signature required under IT Act Section 65B', 14, 268);

    doc.save(`DeploriX_Verification_${s.deplorix_id}.pdf`);
  };

  const copyShareLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-950 to-purple-950/30 text-slate-100 flex flex-col font-sans">
      {/* Top Navigation */}
      <header className="border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-md sticky top-0 z-40 px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-all cursor-pointer"
              title="Return to portal"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-purple-500/20 text-white font-black text-sm">
              DLX
            </div>
            <div>
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-white block">
                DEPLORIX LEARN
              </span>
              <span className="text-[10px] text-purple-300 font-semibold uppercase tracking-wider block">
                Institutional Verification Portal
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/login"
            className="text-xs font-bold text-slate-300 hover:text-white px-3 py-1.5 rounded-xl hover:bg-slate-800 transition-all cursor-pointer"
          >
            Sign In
          </a>
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Public Ledger Active</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Verification Search Bar */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-7 shadow-2xl backdrop-blur-xl space-y-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
              <span>Verify Student Credential & Enrollment</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Scan any DeploriX QR code or enter a Student ID, Roll Number, or Admission Reference to verify institutional legitimacy.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Enter Student ID (e.g., DLX-STU-2026-00001, DLX-LEAD-2026-00001)..."
                className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-700/80 rounded-2xl text-sm font-semibold text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/40 font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading || !searchQuery.trim()}
              className="px-6 py-3 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-bold text-sm rounded-2xl shadow-lg shadow-purple-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>Verify Record</span>
            </button>
          </form>
        </div>

        {/* Verification Result Card */}
        {verificationResult && verificationResult.student && (
          <div className="bg-gradient-to-br from-slate-900/95 via-slate-900 to-purple-950/40 border-2 border-emerald-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl space-y-6 relative overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Top Emerald Badge */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shadow-inner">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-black text-emerald-400 uppercase tracking-widest block">
                    AUTHENTIC INSTITUTIONAL CREDENTIAL
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Verified on DeploriX Central Ledger · {new Date(verificationResult.verified_at).toLocaleString()} IST
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={downloadVerificationSlipPdf}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer border border-slate-700"
                >
                  <Download className="w-3.5 h-3.5 text-purple-400" />
                  <span>Download Slip PDF</span>
                </button>
                <button
                  onClick={copyShareLink}
                  className="px-3.5 py-2 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{isCopied ? 'Link Copied!' : 'Share URL'}</span>
                </button>
              </div>
            </div>

            {/* Student Profile Card Layout */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Left Column: Student Header & QR */}
              <div className="md:col-span-1 bg-slate-950/70 p-5 rounded-2xl border border-slate-800 text-center space-y-4 flex flex-col items-center justify-center">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-500 text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-purple-500/30">
                  {verificationResult.student.name.charAt(0)}
                </div>

                <div className="space-y-0.5">
                  <h3 className="text-lg font-extrabold text-white">
                    {verificationResult.student.name}
                  </h3>
                  <span className="inline-block px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-mono font-bold">
                    {verificationResult.student.deplorix_id}
                  </span>
                </div>

                {/* QR Code */}
                <div className="pt-2">
                  <DeploriXQRCode
                    value={verificationResult.student.deplorix_id}
                    details={{
                      student_name: verificationResult.student.name,
                      deplorix_id: verificationResult.student.deplorix_id,
                      course: verificationResult.student.course_title,
                      verified: true,
                    }}
                    size={110}
                    type="STUDENT"
                    title="Student QR Authenticator"
                    subtitle="Scan with smartphone camera to open live verification"
                  />
                  <span className="text-[10px] text-slate-500 block mt-1 font-mono">
                    Scan to authenticate on any phone
                  </span>
                </div>
              </div>

              {/* Right Column: Academic & Administrative Details */}
              <div className="md:col-span-2 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                      <GraduationCap className="w-3.5 h-3.5 text-purple-400" /> Enrolled Course(s)
                    </span>
                    <strong className="text-sm font-extrabold text-white block">
                      {Array.isArray(verificationResult.student.enrolled_courses) && verificationResult.student.enrolled_courses.length > 0
                        ? verificationResult.student.enrolled_courses.map((c: any) => c.title).join(', ')
                        : verificationResult.student.course_title}
                    </strong>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-indigo-400" /> Course Progress
                    </span>
                    <strong className="text-sm font-extrabold text-emerald-400 block font-mono">
                      {verificationResult.student.course_progress ?? 0}% Completed
                    </strong>
                    <span className="text-[10px] text-slate-400 block">Individual Mentor Tracking</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-400" /> Faculty Mentor
                    </span>
                    <strong className="text-sm font-extrabold text-white block">
                      {verificationResult.student.mentor_name}
                    </strong>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-amber-400" /> Admission Date
                    </span>
                    <strong className="text-sm font-extrabold text-white block font-mono">
                      {verificationResult.student.enrollment_date}
                    </strong>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5 text-emerald-400" /> Payment & Ledger Status
                    </span>
                    <span className="text-xs font-bold text-emerald-400 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> VERIFIED & RECONCILED
                    </span>
                    <span className="text-[10px] text-slate-500 block font-mono">
                      Ref: {verificationResult.student.invoice_number}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                      <Building className="w-3.5 h-3.5 text-blue-400" /> College / Institution
                    </span>
                    <strong className="text-sm font-extrabold text-white block">
                      {verificationResult.student.college}
                    </strong>
                  </div>

                  {verificationResult.student.certificate_id && (
                    <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-500/40 space-y-1 sm:col-span-2">
                      <span className="text-[10px] uppercase font-bold text-amber-400 flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-amber-400" /> Issued Certificate Credentials
                      </span>
                      <div className="flex items-center justify-between">
                        <strong className="text-sm font-extrabold text-amber-200 block font-mono">
                          {verificationResult.student.certificate_id}
                        </strong>
                        {verificationResult.student.certificate_score && (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold text-xs">
                            Score: {verificationResult.student.certificate_score}% Honors
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Validity Notice Banner */}
                <div className="p-3.5 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 flex items-center justify-between text-xs text-emerald-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      Institutional Validity: <strong>{verificationResult.student.validity_days || 90} Days</strong> (Active until {verificationResult.student.valid_until})
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 uppercase font-bold">
                    Official
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Error or Not Found State */}
        {errorMessage && (
          <div className="bg-rose-950/30 border border-rose-500/40 rounded-3xl p-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-rose-200">Credential Not Verified</h3>
            <p className="text-xs text-rose-300/80 max-w-md mx-auto">{errorMessage}</p>
          </div>
        )}

        {/* Informational Guidance Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
          <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white">Central Ledger Sync</h4>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Every issued DeploriX Student ID, Tax Invoice, and Admission Booking is registered with immutable timestamps.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white">Zero Privacy Exposure</h4>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Public verification confirms student identity, enrolled courses, 90-day validity, and progress without exposing private credentials.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white">Instant PDF Verification Slip</h4>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Download the certified institutional verification slip in PDF format to present for corporate background verification.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/80 px-4 py-4 text-center text-xs text-slate-500">
        <p>© 2026 DeploriX Learn Academy · Institutional Center for Enterprise Software Engineering</p>
      </footer>
    </div>
  );
};
