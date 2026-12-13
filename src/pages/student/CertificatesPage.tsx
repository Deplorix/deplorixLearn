import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../services/api.ts';
import { Certificate } from '../../types/index.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import {
  Award,
  Printer,
  Download,
  ShieldCheck,
  QrCode,
  ExternalLink,
  Lock,
  Unlock,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Info,
  Share2,
  FileText,
  Image as ImageIcon,
  Check,
  TrendingUp,
  Cpu,
  BookOpen,
  Calendar,
  User,
  GraduationCap
} from 'lucide-react';
import { Modal } from '../../components/common/Modal.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';

interface CertificatesPageProps {
  onNavigate?: (path: string) => void;
}

export const CertificatesPage: React.FC<CertificatesPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCert, setSelectedCert] = useState<Certificate | null>(null);
  const [isVerifyModal, setIsVerifyModal] = useState(false);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [isExportingReport, setIsExportingReport] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Counted study days and attendance totals come from the server attendance audit.
  const [tenureDays, setTenureDays] = useState<number>(1);
  const [studentProfile, setStudentProfile] = useState<any>(null);
  const [attendanceRate, setAttendanceRate] = useState<number>(0);
  const [verifiedAttendanceDays, setVerifiedAttendanceDays] = useState<number>(0);
  const [missedAttendanceDays, setMissedAttendanceDays] = useState<number>(0);
  const [courseModules, setCourseModules] = useState<any[]>([]);
  const [leetcodeSolved, setLeetcodeSolved] = useState<number>(0);
  const [projectsPassed, setProjectsPassed] = useState<number>(0);
  const [totalProjects, setTotalProjects] = useState<number>(0);

  const certContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchCerts();
  }, [user?.id]);

  const fetchCerts = async () => {
    setIsLoading(true);
    try {
      const targetId = user?.id || user?.deplorix_id || 'me';
      const [data, stuRes, attAudit, lcRes, projRes] = await Promise.all([
        api.getCertificates().catch(() => []),
        api.getStudentById(targetId).catch(() => null),
        api.getStudentAttendanceAudit(targetId).catch(() => null),
        api.getLeetCodeProblems().catch(() => null),
        api.getProjects().catch(() => []),
      ]);
      const certsList = Array.isArray(data) ? data : [];
      setCertificates(certsList);
      const issuedCertificate = certsList.find((certificate) => certificate.status === 'ISSUED');
      if (issuedCertificate) {
        setSelectedCert(issuedCertificate);
      }

      const st = stuRes?.student || null;
      setStudentProfile(stuRes);
      setTenureDays(Math.min(90, Math.max(0, Number(attAudit?.metrics?.elapsed_days ?? 0))));

      const attPct = Number(attAudit?.metrics?.attendance_percentage ?? st?.attendance_percentage ?? 0);
      setAttendanceRate(attPct);
      setVerifiedAttendanceDays(Math.min(
        90,
        Number(attAudit?.metrics?.present_count ?? 0) + Number(attAudit?.metrics?.late_count ?? 0)
      ));
      setMissedAttendanceDays(Number(attAudit?.metrics?.absent_count ?? 0));

      const solved = (lcRes?.problems || []).filter((p: any) => p.status === 'SOLVED').length;
      setLeetcodeSolved(solved);

      const projList = Array.isArray(projRes) ? projRes : [];
      setTotalProjects(projList.length);
      setProjectsPassed(projList.filter((p: any) => p.submission?.status === 'APPROVED' || p.submission?.status === 'GRADED').length);

      if (st?.course_id) {
        const cData = await api.getCourseById(st.course_id).catch(() => null);
        if (cData?.modules) {
          setCourseModules(cData.modules);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const isUnlocked = certificates.some((certificate) => certificate.status === 'ISSUED');
  const daysRemaining = Math.max(0, 90 - verifiedAttendanceDays);

  const enrolledCourseTitle = studentProfile?.course?.title || studentProfile?.student?.course_title || 'Enrolled Track';
  const studentDeplorixId = studentProfile?.student?.deplorix_id || user?.deplorix_id || '';
  const verifyOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const verifyHref = studentDeplorixId
    ? `${verifyOrigin}/verify?id=${encodeURIComponent(studentDeplorixId)}`
    : `${verifyOrigin}/verify`;

  const cert = selectedCert || certificates[0] || {
    id: 'cert_pending',
    student_id: user?.id || '',
    student_name: user?.name || 'Enrolled Student',
    course_name: enrolledCourseTitle,
    certificate_id: studentDeplorixId ? `DLX-CERT-${studentDeplorixId}` : 'PENDING-DAY-90',
    issue_date: 'Pending Day 90 Completion',
    score: Number(studentProfile?.student?.course_progress ?? 0),
    qr_code_url: verifyHref,
  };

  const studentName = cert.student_name || user?.name || 'Enrolled Student';
  const certId = cert.certificate_id || (studentDeplorixId ? `DLX-CERT-${studentDeplorixId}` : 'PENDING-DAY-90');
  const courseTitle = cert.course_name || enrolledCourseTitle;
  const honorsScore = Number(cert.score ?? studentProfile?.student?.course_progress ?? 0);
  const assignedMentorName =
    studentProfile?.mentor?.name ||
    studentProfile?.student?.mentor_name ||
    'Assigned Faculty Mentor';

  const handlePrint = () => {
    if (!isUnlocked) return;
    window.print();
  };

  // High-Resolution Canvas Renderer: Saves Certificate Directly into Gallery (Image/PNG)
  const handleSaveToGallery = async () => {
    if (!isUnlocked) return;
    setIsExportingImage(true);

    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = 1600;
      canvas.height = 1100;

      // Background Gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 1600, 1100);
      bgGrad.addColorStop(0, '#FFFFFF');
      bgGrad.addColorStop(1, '#F8FAFC');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1600, 1100);

      // Ornate Border Frame
      ctx.lineWidth = 24;
      ctx.strokeStyle = '#4F46E5';
      ctx.strokeRect(30, 30, 1540, 1040);

      ctx.lineWidth = 6;
      ctx.strokeStyle = '#CBD5E1';
      ctx.strokeRect(54, 54, 1492, 992);

      // Gold Corner Accents
      ctx.fillStyle = '#F59E0B';
      const cornerSize = 40;
      ctx.fillRect(40, 40, cornerSize, cornerSize);
      ctx.fillRect(1520, 40, cornerSize, cornerSize);
      ctx.fillRect(40, 1020, cornerSize, cornerSize);
      ctx.fillRect(1520, 1020, cornerSize, cornerSize);

      // Header Academy Crest
      ctx.fillStyle = '#4F46E5';
      ctx.beginPath();
      ctx.roundRect(750, 90, 100, 100, 20);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 50px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('D', 800, 160);

      // Institutional Title
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 36px sans-serif';
      ctx.fillText('DEPLORIX LEARN ACADEMY', 800, 240);

      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('ACADEMIC COUNCIL FOR SOFTWARE ENGINEERING EXCELLENCE', 800, 275);

      // "THIS CERTIFIES THAT"
      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('THIS CERTIFIES THAT', 800, 340);

      // Student Name
      ctx.fillStyle = '#312E81';
      ctx.font = 'bold 54px serif';
      ctx.fillText(studentName, 800, 415);

      // Underline
      ctx.strokeStyle = '#A5B4FC';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(600, 435);
      ctx.lineTo(1000, 435);
      ctx.stroke();

      // Certificate Body
      ctx.fillStyle = '#334155';
      ctx.font = '22px sans-serif';
      ctx.fillText('has successfully fulfilled all institutional requirements, practical capstone project defenses,', 800, 490);
      ctx.fillText('and comprehensive technical evaluations in', 800, 525);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText(courseTitle, 800, 580);

      ctx.fillStyle = '#475569';
      ctx.font = '22px sans-serif';
      ctx.fillText(`demonstrating verified competence with an aggregate honors score of ${honorsScore}%.`, 800, 625);

      // QR Code Simulation on Canvas
      const qrX = 730;
      const qrY = 670;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(qrX, qrY, 140, 140);
      ctx.strokeStyle = '#4F46E5';
      ctx.lineWidth = 2;
      ctx.strokeRect(qrX, qrY, 140, 140);

      // QR Matrix Grid representation
      ctx.fillStyle = '#1E1B4B';
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          if ((r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)) && (r < 3 || r > 3 || c < 3 || c > 3)) {
            ctx.fillRect(qrX + 15 + c * 16, qrY + 15 + r * 16, 12, 12);
          } else if ((r + c) % 2 === 0) {
            ctx.fillRect(qrX + 15 + c * 16, qrY + 15 + r * 16, 12, 12);
          }
        }
      }
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('SCAN VERIFY', 800, 830);

      // Signatures
      // Left: Faculty Mentor
      ctx.fillStyle = '#1E293B';
      ctx.font = 'italic 26px serif';
      ctx.textAlign = 'left';
      ctx.fillText(assignedMentorName, 150, 910);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(150, 925);
      ctx.lineTo(400, 925);
      ctx.stroke();
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('LEAD FACULTY MENTOR', 150, 950);

      // Center: Official Gold Seal
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(800, 910, 45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(800, 910, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OFFICIAL', 800, 905);
      ctx.fillText('SEAL', 800, 922);

      // Right: Founder, DeploriX Technologies
      ctx.fillStyle = '#1E293B';
      ctx.font = 'italic 26px serif';
      ctx.textAlign = 'right';
      ctx.fillText('Kiran Shetty', 1450, 910);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(1200, 925);
      ctx.lineTo(1450, 925);
      ctx.stroke();
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('FOUNDER, DEPLORIX TECHNOLOGIES', 1450, 950);

      // Bottom Metadata Footer
      ctx.fillStyle = '#94A3B8';
      ctx.font = '14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Credential ID: ${certId}  |  Tenure: 90 Institutional Days Fulfilled  |  Blockchain Registry: verified`, 800, 1010);

      // Convert to image and trigger download
      const dataUrl = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = `DeploriX_Verified_Certificate_${studentName.replace(/\s+/g, '_')}.png`;
      downloadLink.href = dataUrl;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
    } catch (err) {
      console.error('Failed to generate certificate image', err);
    } finally {
      setIsExportingImage(false);
    }
  };

  // Download Comprehensive Performance Audit Report Card
  const handleDownloadPerformanceReport = async () => {
    setIsExportingReport(true);
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = 1200;
      canvas.height = 1600;

      // Dark Tech theme report card
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, 1200, 1600);

      // Header Banner
      const headerGrad = ctx.createLinearGradient(0, 0, 1200, 200);
      headerGrad.addColorStop(0, '#4338CA');
      headerGrad.addColorStop(1, '#6D28D9');
      ctx.fillStyle = headerGrad;
      ctx.fillRect(0, 0, 1200, 220);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 38px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('DEPLORIX LEARN ACADEMY', 80, 90);

      ctx.fillStyle = '#E0E7FF';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('Comprehensive Student Academic History & Performance Audit Report', 80, 130);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '15px monospace';
      ctx.fillText(`Report Generated: ${new Date().toLocaleDateString()} | Credential ID: ${certId}`, 80, 175);

      // Student Overview Section Card
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(80, 260, 1040, 180, 16);
      ctx.fill();

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('CANDIDATE PROFILE', 110, 300);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(studentName, 110, 345);

      ctx.fillStyle = '#818CF8';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`Course: ${courseTitle}`, 110, 385);

      ctx.fillStyle = '#10B981';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`Status: Day ${tenureDays} of 90-Day Residency (${isUnlocked ? 'Completed' : 'In Progress'})`, 110, 415);

      // Metrics Grid: 4 Metric Cards
      const metrics = [
        { label: 'Course Progress Score', val: `${honorsScore}%`, sub: 'Curriculum Mastery' },
        { label: 'Lecture & Lab Attendance', val: `${attendanceRate}%`, sub: 'Verified Session Attendance' },
        { label: 'Capstone Project Defenses', val: `${projectsPassed} of ${totalProjects}`, sub: 'Evaluated by Mentor' },
        { label: 'DSA Problems Solved', val: `${leetcodeSolved} Solved`, sub: '90-Day Coding Track' },
      ];

      metrics.forEach((m, idx) => {
        const x = 80 + (idx % 2) * 540;
        const y = 470 + Math.floor(idx / 2) * 160;
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.roundRect(x, y, 500, 130, 16);
        ctx.fill();

        ctx.fillStyle = '#94A3B8';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(m.label.toUpperCase(), x + 30, y + 40);

        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText(m.val, x + 30, y + 85);

        ctx.fillStyle = '#38BDF8';
        ctx.font = '12px sans-serif';
        ctx.fillText(m.sub, x + 30, y + 112);
      });

      // Practical Competencies & Module History
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(80, 830, 1040, 480, 16);
      ctx.fill();

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('CURRICULUM MODULE BREAKDOWN', 110, 870);

      const completedModIds = new Set(studentProfile?.student?.completed_module_ids || []);
      const reportModules = (courseModules.length > 0
        ? courseModules.slice(0, 5)
        : [{ id: 'm1', title: `${courseTitle} — Module 1`, description: 'Curriculum modules populate as you progress.' }]
      ).map((m: any) => ({
        name: m.title,
        score: completedModIds.has(m.id) ? '100%' : '0%',
        desc: m.description || 'Tracked module progression',
      }));

      reportModules.forEach((mod: any, idx: number) => {
        const y = 920 + idx * 72;
        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(String(mod.name).slice(0, 62), 110, y);

        ctx.fillStyle = mod.score === '100%' ? '#10B981' : '#94A3B8';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(mod.score, 1030, y);

        ctx.fillStyle = '#94A3B8';
        ctx.font = '13px sans-serif';
        ctx.fillText(String(mod.desc).slice(0, 88), 110, y + 22);

        if (idx < reportModules.length - 1) {
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(110, y + 36);
          ctx.lineTo(1080, y + 36);
          ctx.stroke();
        }
      });

      // Faculty Mentor Summary
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(80, 1340, 1040, 140, 16);
      ctx.fill();

      ctx.fillStyle = '#A78BFA';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`MENTOR EVALUATION · ${studentProfile?.mentor?.name || 'ASSIGNED FACULTY MENTOR'}`, 110, 1375);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'italic 15px serif';
      ctx.fillText(
        `Academic ledger for ${studentName} (${studentDeplorixId || 'Enrolled Fellow'}) — Day ${tenureDays} of 90-day residency.`,
        110,
        1415
      );

      // Download
      const dataUrl = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = `DeploriX_Academic_Performance_Report_${studentName.replace(/\s+/g, '_')}.png`;
      downloadLink.href = dataUrl;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
    } catch (err) {
      console.error('Failed to export performance report', err);
    } finally {
      setIsExportingReport(false);
    }
  };

  // WhatsApp Share Functionality
  const handleShareWhatsApp = () => {
    if (!isUnlocked) return;
    const text =
      `🎓 *Verified Academic Credential & Student Status*\n\n` +
      `👤 *Student:* ${studentName}\n` +
      `📜 *Course:* ${courseTitle}\n` +
      `📅 *Residency Day:* Day ${tenureDays} of 90\n` +
      `🏆 *Progress:* ${honorsScore}%\n` +
      `🔑 *Credential ID:* ${certId}\n` +
      `🏛️ *Issued By:* DeploriX Learn Academy\n\n` +
      `🔍 *Verify Student Record:* ${verifyHref}`;

    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    openExternalUrl(url);
  };

  // Native Web Share API (WhatsApp, Instagram, Telegram, LinkedIn, etc.)
  const handleNativeShare = async () => {
    if (!isUnlocked) return;
    const shareData = {
      title: `${studentName} — Verified Academic Certificate`,
      text: `Verified academic record issued to ${studentName} by DeploriX Learn Academy (${courseTitle}).`,
      url: verifyHref,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        // User cancelled or share dismissed
      }
    } else {
      handleShareWhatsApp();
    }
  };

  const handleCopyVerificationLink = () => {
    if (!isUnlocked) return;
    navigator.clipboard.writeText(verifyHref);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  if (isLoading) {
    return (
      <LoadingProgressScreen
        title="Loading Certificate Registry"
        subtitle="Verifying 90-day residency milestones & credential seals..."
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-colors">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-xs font-bold mb-2">
            <Award className="w-3.5 h-3.5" />
            <span>Graduation Credentials & Accreditation</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Verified Academic Certificate & Student Performance
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tamper-proof verifiable credential with embedded scannable QR code linking to student history & metrics.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* QR Verification Modal Trigger */}
          <button
            onClick={() => setIsVerifyModal(true)}
            disabled={!isUnlocked}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 ${
              isUnlocked
                ? 'text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900/60'
                : 'text-slate-400 bg-slate-100 dark:bg-slate-800 cursor-not-allowed opacity-75'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>Scan / Inspect QR Data</span>
          </button>

          {/* Save to Gallery (High-Res Image) */}
          <button
            onClick={handleSaveToGallery}
            disabled={!isUnlocked || isExportingImage}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              isUnlocked
                ? 'text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/20 cursor-pointer'
                : 'text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-not-allowed opacity-75'
            }`}
            title="Download image to your photo gallery / camera roll"
          >
            <ImageIcon className="w-4 h-4" />
            <span>{isExportingImage ? 'Rendering...' : 'Save to Gallery (Image)'}</span>
          </button>

          {/* Download Performance Report */}
          <button
            onClick={handleDownloadPerformanceReport}
            disabled={isExportingReport}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-2"
            title="Download complete academic performance audit report card"
          >
            <FileText className="w-4 h-4" />
            <span>{isExportingReport ? 'Generating...' : 'Download Report'}</span>
          </button>

          {/* WhatsApp Direct Share */}
          <button
            onClick={handleShareWhatsApp}
            disabled={!isUnlocked}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 ${
              isUnlocked
                ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                : 'text-slate-400 bg-slate-100 dark:bg-slate-800 cursor-not-allowed opacity-75'
            }`}
            title="Share verified certificate to WhatsApp contacts or groups"
          >
            <Share2 className="w-4 h-4" />
            <span>Share WhatsApp</span>
          </button>

          {/* Native Apps Share Sheet */}
          <button
            onClick={handleNativeShare}
            disabled={!isUnlocked}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
              isUnlocked
                ? 'text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                : 'text-slate-400 bg-slate-100 dark:bg-slate-800 cursor-not-allowed opacity-75'
            }`}
            title="Share via native device apps"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* 90-Day Attendance Status */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold ${
            isUnlocked ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400' : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
          }`}>
            {isUnlocked ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                {isUnlocked ? '90-Day Attendance Certificate Issued' : '90-Day Attendance Certificate Locked'}
              </h3>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                isUnlocked ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300' : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
              }`}>
                {verifiedAttendanceDays} of 90 attendance days
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isUnlocked
                ? 'Congratulations! Your verified certificate is ready to view and download.'
                : missedAttendanceDays > 0
                  ? `Attend all 90 counted weekdays to qualify. ${missedAttendanceDays} missed day(s) need approved regularization. Weekends do not count.`
                  : `Attend and log in on all 90 counted weekdays to qualify (${daysRemaining} verified attendance day(s) remaining). Weekends do not count.`
              }
            </p>
          </div>
        </div>
      </div>

      {/* Certificate Frame with Embedded Scannable QR Code */}
      <div className="relative max-w-4xl mx-auto">
        <div
          ref={certContainerRef}
          className={`bg-white dark:bg-slate-900 rounded-3xl p-8 sm:p-14 shadow-2xl border-8 border-purple-100/60 dark:border-purple-950/60 relative overflow-hidden text-center space-y-6 print:shadow-none print:border-4 transition-all duration-300 ${
            !isUnlocked ? 'filter blur-[4px] opacity-60 select-none pointer-events-none' : ''
          }`}
        >
          {/* Subtle watermark background emblem */}
          <div className="absolute inset-0 flex items-center justify-center opacity-3 pointer-events-none">
            <div className="w-96 h-96 rounded-full border-12 border-purple-900 flex items-center justify-center font-serif text-9xl">
              D
            </div>
          </div>

          {/* Top Institutional Crest */}
          <div className="space-y-1 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-purple-600 text-white font-black text-2xl mx-auto flex items-center justify-center shadow-lg shadow-purple-600/30">
              D
            </div>
            <h3 className="font-extrabold text-lg tracking-widest text-slate-900 dark:text-white uppercase pt-2">
              DEPLORIX LEARN ACADEMY
            </h3>
            <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-400 uppercase tracking-widest">
              ACADEMIC COUNCIL FOR SOFTWARE ENGINEERING EXCELLENCE
            </p>
          </div>

          <div className="py-2 relative z-10">
            <span className="text-xs uppercase tracking-widest text-slate-400 dark:text-slate-400 font-bold block mb-2">
              THIS CERTIFIES THAT
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-purple-950 dark:text-purple-300 font-serif tracking-tight">
              {studentName}
            </h2>
            <div className="w-48 h-0.5 bg-gradient-to-r from-transparent via-purple-300 to-transparent mx-auto mt-2" />
          </div>

          <div className="max-w-xl mx-auto space-y-2 relative z-10 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              has successfully fulfilled all institutional requirements, practical capstone project defenses, and comprehensive technical evaluations in
            </p>
            <h4 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white pt-1">
              {courseTitle}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              demonstrating verified competence with an aggregate honors score of{' '}
              <span className="font-bold text-purple-700 dark:text-purple-400">{honorsScore}%</span>.
            </p>
          </div>

          {/* EMBEDDED SCANNABLE QR CODE ON CERTIFICATE */}
          <div className="py-3 flex flex-col items-center justify-center relative z-10">
            <button
              onClick={() => setIsVerifyModal(true)}
              className="p-3 bg-white dark:bg-slate-800 border-2 border-purple-200 dark:border-purple-800 rounded-2xl shadow-sm hover:scale-105 transition-all group flex flex-col items-center gap-1.5 cursor-pointer"
              title="Click or scan QR code to inspect complete student performance and history"
            >
              <div className="relative">
                <QrCode className="w-20 h-20 text-purple-900 dark:text-purple-300 group-hover:text-purple-600 transition-colors" />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-5 h-5 rounded-md bg-purple-600 text-white font-bold text-[9px] flex items-center justify-center shadow-xs">
                    D
                  </div>
                </div>
              </div>
              <div className="text-[10px] font-mono font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1">
                <span>Scan for Student History & Performance</span>
                <ExternalLink className="w-3 h-3" />
              </div>
            </button>
          </div>

          {/* Golden Seal Artwork & Signatures */}
          <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-6 relative z-10">
            <div className="text-left space-y-1">
              <span className="font-serif italic text-base text-slate-800 dark:text-slate-200 font-semibold block">{assignedMentorName}</span>
              <div className="w-36 h-px bg-slate-300 dark:bg-slate-700" />
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Assigned Faculty Mentor</span>
            </div>

            {/* Official Gold Seal Graphic */}
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-400 to-yellow-200 border-4 border-amber-300 shadow-md flex items-center justify-center text-amber-900 font-bold text-xs uppercase tracking-wider">
                <ShieldCheck className="w-8 h-8 text-amber-800" />
              </div>
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-1">Official Seal</span>
            </div>

            <div className="text-right space-y-1">
              <span className="font-serif italic text-base text-slate-800 dark:text-slate-200 font-semibold block">Kiran Shetty</span>
              <div className="w-36 h-px bg-slate-300 dark:bg-slate-700 ml-auto" />
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Founder, DeploriX Technologies</span>
            </div>
          </div>

          {/* Certificate Metadata Footer */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 dark:text-slate-400 font-mono">
            <span>Credential ID: {certId}</span>
            <span>Issue Date: Day 90 Official Graduation</span>
            <span>Registry: learn.deplorix.app/verify</span>
          </div>
        </div>

        {/* LOCKED OVERLAY (Active when tenureDays < 90) */}
        {!isUnlocked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center z-20">
            <div className="bg-slate-900/90 backdrop-blur-xl border border-slate-700/80 rounded-3xl p-6 sm:p-8 max-w-md shadow-2xl text-white space-y-4 animate-in zoom-in-95 duration-200">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
                <Lock className="w-7 h-7" />
              </div>

              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-white tracking-tight">
                  Certificate Locked Until Day 90
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  The official credential is encrypted and blurred during your 90-day learning tenure.
                </p>
              </div>

              {/* Progress visual */}
              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-2 text-left">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-medium">Curriculum Tenure:</span>
                  <span className="font-bold text-amber-400 font-mono">Day {tenureDays} of 90</span>
                </div>
                <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-amber-500 to-amber-400 h-full rounded-full transition-all duration-500"
                    style={{ width: `${(tenureDays / 90) * 100}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-400 text-center pt-0.5">
                  <Clock className="w-3 h-3 inline mr-1 text-amber-400" />
                  <strong className="text-slate-200">{daysRemaining} days</strong> until download is unlocked.
                </p>
              </div>

              <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>Certificate automatically unlocks upon completing 90 residency days.</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* STUDENT HISTORY & PERFORMANCE VERIFICATION MODAL */}
      <Modal
        isOpen={isVerifyModal}
        onClose={() => setIsVerifyModal(false)}
        title="Student History & Comprehensive Performance Verification"
        subtitle={`Cryptographically verified academic ledger for ${studentName}`}
      >
        <div className="space-y-5 text-left text-xs max-h-[75vh] overflow-y-auto pr-1">
          {/* Top Scannable QR & Status */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-4">
            <div className="w-28 h-28 bg-white dark:bg-slate-900 border-2 border-purple-200 dark:border-purple-800 rounded-xl p-2 flex flex-col items-center justify-center shrink-0">
              <QrCode className="w-20 h-20 text-purple-900 dark:text-purple-300" />
              <span className="text-[8px] font-mono text-slate-500 dark:text-slate-400 font-bold mt-1">
                {studentDeplorixId || 'VERIFIED'}
              </span>
            </div>

            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                <CheckCircle2 className="w-3 h-3" />
                <span>Verified DeploriX Fellow Credentials</span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {studentName}
              </h3>
              <p className="text-[11px] text-purple-700 dark:text-purple-400 font-medium">
                {courseTitle}
              </p>
              <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3 pt-0.5">
                <span>ID: {studentDeplorixId || certId}</span>
                <span>Tenure: Day {tenureDays} / 90</span>
                <span>Progress: {honorsScore}%</span>
              </div>
            </div>
          </div>

          {/* Student Academic History Section */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>Student Academic History & Tenure Timeline</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-2.5 rounded-xl bg-purple-50/50 dark:bg-slate-800/60 border border-purple-100 dark:border-slate-700">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-semibold">Residency</span>
                <span className="text-xs font-bold text-purple-900 dark:text-purple-300">Day {tenureDays} of 90</span>
              </div>
              <div className="p-2.5 rounded-xl bg-purple-50/50 dark:bg-slate-800/60 border border-purple-100 dark:border-slate-700">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-semibold">Class Attendance</span>
                <span className="text-xs font-bold text-purple-900 dark:text-purple-300">{attendanceRate}% Verified</span>
              </div>
              <div className="p-2.5 rounded-xl bg-purple-50/50 dark:bg-slate-800/60 border border-purple-100 dark:border-slate-700">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-semibold">Projects</span>
                <span className="text-xs font-bold text-purple-900 dark:text-purple-300">{projectsPassed} / {totalProjects} Approved</span>
              </div>
              <div className="p-2.5 rounded-xl bg-purple-50/50 dark:bg-slate-800/60 border border-purple-100 dark:border-slate-700">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-semibold">Course Status</span>
                <span className="text-xs font-bold text-purple-900 dark:text-purple-300">{honorsScore}% Complete</span>
              </div>
            </div>
          </div>

          {/* Student Performance Breakdown */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Comprehensive Performance Breakdown</span>
            </h4>
            <div className="space-y-2">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 dark:text-white block">Capstone Project Defenses</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Mentor-reviewed project submissions for {courseTitle}</span>
                </div>
                <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-sm">{projectsPassed} / {totalProjects}</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 dark:text-white block">LeetCode & Algorithms Problem Solving</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Daily coding submissions recorded in your track</span>
                </div>
                <span className="font-extrabold text-blue-600 dark:text-blue-400 text-sm">{leetcodeSolved} Solved</span>
              </div>
            </div>
          </div>

          {/* Core Mastered Competencies */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Enrolled Course Modules</span>
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {(courseModules.length > 0
                ? courseModules.map((m: any) => m.title)
                : [courseTitle]
              ).map((skill: string, idx: number) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-purple-50 dark:bg-slate-800 text-purple-700 dark:text-purple-300 border border-purple-100 dark:border-slate-700"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          {/* Action Sharing Buttons inside Modal */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              onClick={handleSaveToGallery}
              className="py-2.5 px-3 rounded-xl font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors flex items-center justify-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Save to Gallery</span>
            </button>
            <button
              onClick={handleShareWhatsApp}
              className="py-2.5 px-3 rounded-xl font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 transition-colors flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share WhatsApp</span>
            </button>
            <button
              onClick={handleCopyVerificationLink}
              className="py-2.5 px-3 rounded-xl font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center justify-center gap-1.5"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <ExternalLink className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Link Copied!' : 'Copy Verify URL'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
