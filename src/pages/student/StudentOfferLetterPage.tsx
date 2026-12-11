import React, { useState, useEffect } from 'react';
import { 
  Download, Printer, Share2, CheckCircle2, ShieldCheck, 
  Calendar, Award, Sparkles, Building2, HelpCircle,
  Copy, Check, MessageSquare
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { api } from '../../services/api.ts';
import { OfferLetter } from '../../types/index.ts';
import { downloadOfferLetterPdf } from '../../utils/generateOfferLetterPdf.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import { PurpleOfferLetterDocument } from '../../components/documents/PurpleOfferLetterDocument.tsx';

interface StudentOfferLetterPageProps {
  onNavigate?: (path: string) => void;
}

export const StudentOfferLetterPage: React.FC<StudentOfferLetterPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [offerLetter, setOfferLetter] = useState<OfferLetter | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedAnnouncement, setCopiedAnnouncement] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    loadStudentOfferLetter();
  }, []);

  const loadStudentOfferLetter = async () => {
    setIsLoading(true);
    try {
      const letters = await api.getOfferLetters();
      if (Array.isArray(letters) && letters.length > 0) {
        // Look for offer letter matching student email or student ID, or take the latest
        const matched = letters.find(
          (o: OfferLetter) => 
            (user?.email && o.student_email?.toLowerCase() === user.email.toLowerCase()) ||
            (user?.id && o.student_id === user.id) ||
            (user?.deplorix_id && o.deplorix_id === user.deplorix_id)
        ) || letters[0];
        setOfferLetter(matched);
      } else {
        setOfferLetter(null);
      }
    } catch (err) {
      console.error('Failed to load student offer letter:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!offerLetter) return;
    setIsDownloading(true);
    try {
      downloadOfferLetterPdf(offerLetter);
    } catch (err) {
      console.error('Error downloading PDF:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const positionName = offerLetter?.degree || 'Web Development Intern';

  const shareAnnouncementText = offerLetter 
    ? `🎓 Excited to announce that I have received an official offer for the position of "${positionName}" at Deplorix Technologies Pvt. Ltd.! Joining on ${offerLetter.commencement_date || 'May 20, 2026'}. Looking forward to building real-world software and contributing to engineering excellence! #DeploriX #Engineering #TechCareers #WebDevelopment`
    : '';

  const handleCopyAnnouncement = () => {
    if (!shareAnnouncementText) return;
    navigator.clipboard.writeText(shareAnnouncementText);
    setCopiedAnnouncement(true);
    setTimeout(() => setCopiedAnnouncement(false), 2500);
  };

  const handleWhatsAppShare = () => {
    if (!shareAnnouncementText) return;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareAnnouncementText)}`;
    openExternalUrl(url);
  };

  const handleLinkedInShare = () => {
    const url = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(shareAnnouncementText)}`;
    openExternalUrl(url);
  };

  const handleTwitterShare = () => {
    if (!shareAnnouncementText) return;
    const xText = `🎓 Excited to share my official "${positionName}" Offer Letter from DeploriX Technologies Pvt. Ltd.! Starting ${offerLetter?.commencement_date || 'soon'}. #DeploriX #TechCareers`;
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(xText.slice(0, 275))}`;
    openExternalUrl(url);
  };

  if (isLoading) {
    return (
      <LoadingProgressScreen
        title="Retrieving Your Official Offer Letter"
        subtitle="Verifying corporate credentials and digital authorization..."
      />
    );
  }

  if (!offerLetter) {
    return (
      <div className="max-w-3xl mx-auto p-4 sm:p-6 lg:p-8">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-8 text-center">
          <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-200">
            <HelpCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">No Offer Letter Generated Yet</h2>
          <p className="text-sm text-slate-600 max-w-lg mx-auto mt-2 leading-relaxed">
            Your official Offer Letter from DeploriX Technologies Pvt. Ltd. will be issued by the Admissions & Talent Acquisition Council once your enrollment verification is finalized.
          </p>

          <div className="mt-6 p-4 bg-slate-50 rounded-xl border border-slate-200 text-left text-xs text-slate-600 space-y-2 max-w-md mx-auto">
            <div className="flex items-center gap-2 font-semibold text-slate-800">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Corporate Selection Protocol:
            </div>
            <p>1. Candidate enrollment and profile review finalized.</p>
            <p>2. HR Team issues official offer letter with Candidate ID and joining date.</p>
            <p>3. Your letterhead will immediately appear here for download, print, and verification.</p>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              onClick={loadStudentOfferLetter}
              className="px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors shadow-sm cursor-pointer"
            >
              Refresh Status
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Top Banner and Quick Actions */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 mb-2">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Official Corporate Offer • Issued & Verified
            </div>
            <h1 className="text-2xl font-black tracking-tight">Corporate Offer Letter</h1>
            <p className="text-sm text-indigo-200 mt-1">
              DeploriX Technologies Pvt. Ltd. • Ref: <span className="font-mono text-white font-semibold">{offerLetter.offer_number}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleDownloadPdf}
              disabled={isDownloading}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-indigo-950 hover:bg-indigo-50 font-bold text-sm rounded-xl transition shadow-md active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4 text-indigo-700" />
              {isDownloading ? 'Generating PDF...' : 'Download PDF'}
            </button>

            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-white font-medium text-sm rounded-xl transition border border-white/10 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>

            <button
              onClick={() => setShowShareModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm rounded-xl transition shadow-sm cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>
          </div>
        </div>
      </div>

      {/* Share Announcement Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Share Your Selection Offer</h3>
                  <p className="text-xs text-slate-500">Celebrate your new role with peers and network</p>
                </div>
              </div>
              <button 
                onClick={() => setShowShareModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-semibold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Pre-formatted Announcement</p>
                <p className="text-xs text-slate-700 leading-relaxed font-sans">{shareAnnouncementText}</p>
                <div className="mt-2.5 flex justify-end">
                  <button
                    onClick={handleCopyAnnouncement}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    {copiedAnnouncement ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedAnnouncement ? 'Copied to Clipboard!' : 'Copy Text'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <button
                  onClick={handleWhatsAppShare}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  WhatsApp
                </button>
                <button
                  onClick={handleLinkedInShare}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0077b5] hover:bg-[#006097] text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  LinkedIn
                </button>
                <button
                  onClick={handleTwitterShare}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  Share on X
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Official Modern Purple Corporate Offer Letterhead */}
      <PurpleOfferLetterDocument
        offer={{ ...offerLetter, degree: positionName }}
      />
    </div>
  );
};
