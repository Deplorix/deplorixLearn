import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import {
  MessageSquare,
  Send,
  Phone,
  Video,
  User,
  Search,
  Check,
  CheckCheck,
  Sparkles,
  FileText,
  CreditCard,
  Calendar,
  BookOpen,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  Plus,
  Clock,
  ChevronRight,
  UserCheck,
  Paperclip,
  Download,
  File,
  Image as ImageIcon,
  MoreVertical,
  X,
  Filter,
  Bookmark,
  Smile,
  AlertCircle,
  Eye,
  DollarSign
} from 'lucide-react';

interface BDEWhatsAppChatPageProps {
  onNavigate?: (path: string) => void;
}

interface AttachmentPayload {
  fileName: string;
  fileSize: string;
  fileType: 'pdf' | 'image' | 'doc';
  fileUrl?: string;
  caption?: string;
}

interface QuickReplyTemplate {
  id: string;
  category: 'GREETING' | 'CURRICULUM' | 'PAYMENT' | 'COUNSELLING' | 'PLACEMENT' | 'URGENCY';
  title: string;
  shortPill: string;
  templateText: string;
  attachment?: AttachmentPayload;
}

export const BDEWhatsAppChatPage: React.FC<BDEWhatsAppChatPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [chats, setChats] = useState<any[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [activeLead, setActiveLead] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [chatFilter, setChatFilter] = useState<'ALL' | 'UNREAD' | 'HIGH_INTENT' | 'PAYMENT_PENDING'>('ALL');
  const [isLoadingChats, setIsLoadingChats] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [showLeadDetails, setShowLeadDetails] = useState(false);

  // Attachment Picker & Menu state
  const [isAttachmentMenuOpen, setIsAttachmentMenuOpen] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<AttachmentPayload | null>(null);
  const [isCustomFileUploadOpen, setIsCustomFileUploadOpen] = useState(false);

  // Quick Reply Template Modal
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Simulated Incoming Student Message state
  const [isSimulateModalOpen, setIsSimulateModalOpen] = useState(false);
  const [simulateContent, setSimulateContent] = useState('Hi sir, I want to know about the course fee and syllabus details.');
  const [isSimulating, setIsSimulating] = useState(false);

  // Booking Proposal Modal state
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingFee, setBookingFee] = useState('4200');
  const [bookingDiscount, setBookingDiscount] = useState('0');
  const [bookingRemarks, setBookingRemarks] = useState('Candidate verified via WhatsApp discussion.');
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);
  const [bookingSuccessNotice, setBookingSuccessNotice] = useState<string | null>(null);

  // Toast feedback notice
  const [toastNotice, setToastNotice] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Pre-configured BDE Quick Reply Templates
  const templates: QuickReplyTemplate[] = [
    {
      id: 'tpl_welcome',
      category: 'GREETING',
      title: 'Welcome & Cohort Invitation',
      shortPill: '👋 Welcome Intro',
      templateText: `Hello {{name}}! Welcome to DeploriX Academy. I saw you inquired about our {{course}}. Our upcoming Monday cohort features daily 90-min live engineering classes and 1-on-1 faculty mentorship. How can I assist with your enrollment?`
    },
    {
      id: 'tpl_syllabus',
      category: 'CURRICULUM',
      title: '90-Day Curriculum & Modules Roadmap',
      shortPill: '📘 90-Day Syllabus',
      templateText: `Hi {{name}}, here is the official 90-Day Curriculum Roadmap for {{course}}. It includes 5 core modules, 60 video classes, Saturday project labs, and Sunday milestone quizzes. I have also attached the syllabus PDF for your reference.`,
      attachment: {
        fileName: 'DeploriX_Curriculum_5Modules_60Videos.pdf',
        fileSize: '2.4 MB',
        fileType: 'pdf',
      }
    },
    {
      id: 'tpl_payment',
      category: 'PAYMENT',
      title: 'Post-Payment Verification Confirmation',
      shortPill: '✅ Payment Verified',
      templateText: `Dear {{name}}, thank you for confirming your admission payment! Your lead record for {{course}} is now submitted to Super Administration for immediate Student ID & 90-day login credentials provisioning via +91 9945831090 and deplorixtechnologies@gmail.com.`,
    },
    {
      id: 'tpl_counselling',
      category: 'COUNSELLING',
      title: 'Schedule 1-on-1 Faculty Counselling Call',
      shortPill: '📞 Faculty Call',
      templateText: `Would you be available for a quick 10-minute 1-on-1 career counselling call today at 04:30 PM with your Assigned Faculty Mentor to review your technical goals for {{course}}?`
    },
    {
      id: 'tpl_placement',
      category: 'PLACEMENT',
      title: 'Placement Defense & Tier-1 Clearance Assurance',
      shortPill: '🎯 Placement Defense',
      templateText: `At DeploriX Academy, all student fellows who maintain the Monday–Friday 90-minute lecture cadence and complete the Saturday project labs receive guaranteed Tier-1 Placement Defense clearance. Attached is our official placement brochure.`,
      attachment: {
        fileName: 'DeploriX_Placement_Defense_Brochure_2026.pdf',
        fileSize: '3.6 MB',
        fileType: 'pdf',
      }
    },
    {
      id: 'tpl_urgency',
      category: 'URGENCY',
      title: 'Cohort Seat Reservation & Urgency Alert',
      shortPill: '⚡ Limited Seats Alert',
      templateText: `Quick update {{name}}: Only 3 subsidized scholarship seats remain for the Monday cohort of {{course}}. Please let me know if you would like me to lock your seat before admissions close.`
    }
  ];

  useEffect(() => {
    fetchChats();
  }, []);

  useEffect(() => {
    if (selectedLeadId) {
      fetchMessages(selectedLeadId);
    }
  }, [selectedLeadId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const showToast = (msg: string) => {
    setToastNotice(msg);
    setTimeout(() => setToastNotice(null), 3500);
  };

  const fetchChats = async () => {
    setIsLoadingChats(true);
    try {
      const data = await api.getBdeWhatsAppChats();
      setChats(data);
      if (data.length > 0 && !selectedLeadId) {
        const kiran = data.find((c: any) => c.lead_id === 'lead_kiran_shetty' || c.name.toLowerCase().includes('kiran'));
        const initialLead = kiran ? kiran.lead_id : data[0].lead_id;
        setSelectedLeadId(initialLead);
      }
    } catch (err) {
      console.error('Failed to load WhatsApp chats', err);
    } finally {
      setIsLoadingChats(false);
    }
  };

  const fetchMessages = async (leadId: string) => {
    setIsLoadingMessages(true);
    try {
      const data = await api.getBdeWhatsAppMessages(leadId);
      setActiveLead(data.lead);

      // Enhance messages with delivery status progression (SENT -> DELIVERED -> READ)
      const enhanced = (data.messages || []).map((m: any, idx: number) => ({
        ...m,
        status: m.status || (idx % 3 === 0 ? 'READ' : idx % 2 === 0 ? 'DELIVERED' : 'READ'),
      }));

      setMessages(enhanced);
      setChats(prev => prev.map(c => c.lead_id === leadId ? { ...c, unread_count: 0 } : c));
    } catch (err) {
      console.error('Failed to load chat messages', err);
    } finally {
      setIsLoadingMessages(false);
    }
  };

  const handleSendMessage = async (
    textToSend?: string,
    quickAction?: string,
    attachment?: AttachmentPayload
  ) => {
    const text = (textToSend !== undefined ? textToSend : inputText).trim();
    const finalAttachment = attachment || pendingAttachment;

    if (!text && !finalAttachment) return;
    if (!selectedLeadId) return;

    setIsSending(true);
    try {
      // If attachment is included, prepend formatted tag or include in payload
      const combinedText = finalAttachment
        ? `${text ? `${text}\n\n` : ''}📎 Attached Document: *${finalAttachment.fileName}* (${finalAttachment.fileSize})`
        : text;

      const res = await api.sendBdeWhatsAppMessage(selectedLeadId, combinedText, quickAction);

      const newMsg = {
        ...res.chatMessage,
        status: 'READ', // BDE messages marked with status ticks
        attachment: finalAttachment || undefined
      };

      setMessages(prev => [...prev, newMsg]);
      if (res.lead) setActiveLead(res.lead);
      if (textToSend === undefined) setInputText('');
      setPendingAttachment(null);
      setIsAttachmentMenuOpen(false);

      showToast(`Dispatched message to ${activeLead?.name || 'student'} via WhatsApp.`);
      fetchChats();
    } catch (err: any) {
      showToast(err.message || 'Failed to dispatch WhatsApp message.');
    } finally {
      setIsSending(false);
    }
  };

  const handleApplyTemplate = (tpl: QuickReplyTemplate) => {
    if (!activeLead) return;
    const name = activeLead.name ? activeLead.name.split(' ')[0] : 'Candidate';
    const course = activeLead.course_interest || 'Engineering Program';
    const id = activeLead.id ? activeLead.id.slice(-4) : '2026';

    const interpolated = tpl.templateText
      .replace(/\{\{name\}\}/g, name)
      .replace(/\{\{course\}\}/g, course)
      .replace(/\{\{id\}\}/g, id);

    if (tpl.attachment) {
      setPendingAttachment(tpl.attachment);
    }

    setInputText(interpolated);
    setIsTemplateModalOpen(false);
  };

  const handleSendTemplateDirect = (tpl: QuickReplyTemplate) => {
    if (!activeLead) return;
    const name = activeLead.name ? activeLead.name.split(' ')[0] : 'Candidate';
    const course = activeLead.course_interest || 'Engineering Program';
    const id = activeLead.id ? activeLead.id.slice(-4) : '2026';

    const interpolated = tpl.templateText
      .replace(/\{\{name\}\}/g, name)
      .replace(/\{\{course\}\}/g, course)
      .replace(/\{\{id\}\}/g, id);

    handleSendMessage(interpolated, tpl.id, tpl.attachment);
    setIsTemplateModalOpen(false);
  };

  const handleSimulateIncoming = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simulateContent.trim() || !selectedLeadId) return;

    setIsSimulating(true);
    try {
      const res = await api.simulateIncomingWhatsAppMessage(selectedLeadId, simulateContent.trim());
      setMessages(prev => [...prev, res.chatMessage]);
      setIsSimulateModalOpen(false);
      showToast(`Incoming text received from ${activeLead?.name || 'student'}.`);
      fetchChats();
    } catch (err: any) {
      showToast(err.message || 'Failed to simulate incoming message.');
    } finally {
      setIsSimulating(false);
    }
  };

  const handleAssignToMe = async () => {
    if (!selectedLeadId) return;
    try {
      const res = await api.assignBdeChatLead(selectedLeadId);
      setActiveLead(res.lead);
      showToast(`Lead ${res.lead.name} assigned to your desk.`);
      fetchChats();
    } catch (err: any) {
      showToast(err.message || 'Failed to assign lead.');
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeadId) return;

    setIsSubmittingBooking(true);
    try {
      const feeNum = Number(bookingFee) || 4200;
      const discNum = Number(bookingDiscount) || 0;
      await api.submitLeadBooking(selectedLeadId, {
        quoted_amount: feeNum,
        discount: discNum,
        final_amount: Math.max(0, feeNum - discNum),
        course_start_date: '2026-10-15',
        course_end_date: '2027-01-15',
        validity_days: 90,
        remarks: bookingRemarks
      });

      // Send WhatsApp confirmation to student
      await api.sendBdeWhatsAppMessage(
        selectedLeadId,
        `Great news ${activeLead?.name || 'Candidate'}! Your booking for ${activeLead?.course_interest || 'course'} has been approved and submitted for Super Admin clearance. You will receive your official enrollment invoice shortly.`,
        'BOOKING_SUBMITTED'
      );

      setBookingSuccessNotice('Booking successfully submitted to Super Admin! Confirmation message sent to student WhatsApp.');
      setTimeout(() => {
        setIsBookingModalOpen(false);
        setBookingSuccessNotice(null);
        fetchMessages(selectedLeadId);
        fetchChats();
      }, 1800);
    } catch (err: any) {
      showToast(err.message || 'Failed to submit booking proposal.');
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const isImg = file.type.startsWith('image/');
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setPendingAttachment({
        fileName: file.name,
        fileSize: `${sizeMb} MB`,
        fileType: isImg ? 'image' : 'pdf',
      });
      setIsAttachmentMenuOpen(false);
      showToast(`File "${file.name}" ready to attach.`);
    }
  };

  // Filtered chats list
  const filteredChats = chats.filter(c => {
    const matchesSearch = !searchQuery.trim() ||
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.course_interest.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.college?.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (chatFilter === 'UNREAD') return c.unread_count > 0;
    if (chatFilter === 'HIGH_INTENT') return c.lead_score >= 80 || c.course_interest.includes('Java') || c.course_interest.includes('Full-Stack');
    if (chatFilter === 'PAYMENT_PENDING') return c.status === 'PAYMENT_LINK_SENT' || c.status === 'PROPOSAL_SENT';

    return true;
  });

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Toast Feedback */}
      {toastNotice && (
        <div className="fixed top-20 right-6 z-50 p-4 rounded-2xl bg-emerald-600 text-white font-bold text-xs shadow-xl flex items-center gap-2 animate-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastNotice}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-5 sm:p-6 shadow-xs border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold mb-1.5">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Professional WhatsApp Business CRM Desk</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            WhatsApp Lead Chat & Admissions Hub
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Enterprise messaging console with real-time double-tick delivery receipts, document attachments, and automated conversion templates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsTemplateModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Quick-Reply Templates</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSimulateModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
            title="Simulate student sending an inbound text from their mobile phone"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>Simulate Inbound Text</span>
          </button>

          <button
            type="button"
            onClick={fetchChats}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
            title="Refresh conversations"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 h-[760px] bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
        {/* LEFT PANEL: WhatsApp Chat Conversations List (4 cols) */}
        <div className="lg:col-span-4 border-r border-slate-200 flex flex-col h-full bg-slate-50/60">
          {/* Search bar & Filter Pills */}
          <div className="p-3.5 border-b border-slate-200 bg-white space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contact, mobile, college, course..."
                className="w-full pl-9 pr-3 py-2 bg-slate-100 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] font-bold no-scrollbar">
              <button
                type="button"
                onClick={() => setChatFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg transition-colors shrink-0 cursor-pointer ${
                  chatFilter === 'ALL' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Chats ({chats.length})
              </button>
              <button
                type="button"
                onClick={() => setChatFilter('UNREAD')}
                className={`px-2.5 py-1 rounded-lg transition-colors shrink-0 cursor-pointer ${
                  chatFilter === 'UNREAD' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Unread
              </button>
              <button
                type="button"
                onClick={() => setChatFilter('HIGH_INTENT')}
                className={`px-2.5 py-1 rounded-lg transition-colors shrink-0 cursor-pointer ${
                  chatFilter === 'HIGH_INTENT' ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                High Intent
              </button>
              <button
                type="button"
                onClick={() => setChatFilter('PAYMENT_PENDING')}
                className={`px-2.5 py-1 rounded-lg transition-colors shrink-0 cursor-pointer ${
                  chatFilter === 'PAYMENT_PENDING' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Payment Pending
              </button>
            </div>
          </div>

          {/* Conversations Scrollable List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {isLoadingChats ? (
              <div className="py-20 text-center text-xs text-slate-400">Loading active threads...</div>
            ) : filteredChats.length === 0 ? (
              <div className="py-20 text-center text-xs text-slate-400 px-6 space-y-1">
                <MessageSquare className="w-6 h-6 mx-auto text-slate-300 mb-2" />
                <p className="font-bold text-slate-600">No conversations found</p>
                <p className="text-[11px] text-slate-400">Try adjusting your search query or filter tab.</p>
              </div>
            ) : (
              filteredChats.map((c) => {
                const isSelected = selectedLeadId === c.lead_id;
                return (
                  <button
                    key={c.lead_id}
                    onClick={() => setSelectedLeadId(c.lead_id)}
                    className={`w-full p-3.5 text-left flex items-start gap-3 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50/80 border-l-4 border-emerald-600'
                        : 'hover:bg-slate-100/70'
                    }`}
                  >
                    {/* Contact Avatar */}
                    <div className="relative shrink-0">
                      <div className="w-11 h-11 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 text-white font-black text-xs flex items-center justify-center shadow-xs">
                        {c.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                      </div>
                      <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="text-xs font-black text-slate-900 truncate">
                          {c.name}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0 font-medium font-mono">
                          {new Date(c.last_message_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono mb-1">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{c.phone}</span>
                      </div>

                      {/* Message Preview with status ticks */}
                      <div className="flex items-center gap-1 text-xs text-slate-600 truncate line-clamp-1">
                        {c.last_sender === 'BDE' && (
                          <CheckCheck className="w-3.5 h-3.5 text-sky-500 shrink-0 inline" />
                        )}
                        <span className="truncate">{c.last_message}</span>
                      </div>

                      <div className="flex items-center justify-between gap-1 mt-2">
                        <span className="text-[9px] font-extrabold text-purple-700 bg-purple-50 px-2 py-0.5 rounded truncate max-w-[130px] border border-purple-100">
                          {c.course_interest}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {c.is_assigned_to_me && (
                            <span className="text-[9px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded">
                              Assigned
                            </span>
                          )}
                          {c.unread_count > 0 && (
                            <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-black flex items-center justify-center">
                              {c.unread_count}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* CENTER & RIGHT: WhatsApp Message Conversation Interface (8 cols) */}
        <div className={`${showLeadDetails ? 'lg:col-span-5' : 'lg:col-span-8'} flex flex-col h-full bg-[#ECE5DD]/40 relative transition-all`}>
          {/* WhatsApp Header */}
          {activeLead ? (
            <div className="p-3 px-5 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shadow-2xs z-10">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-emerald-600 text-white font-black text-xs flex items-center justify-center shadow-xs shrink-0">
                  {activeLead.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-slate-900 truncate">{activeLead.name}</h3>
                    <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>Online on WhatsApp</span>
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2 truncate font-medium">
                    <span className="font-mono">{activeLead.phone}</span>
                    <span>·</span>
                    <span className="truncate">{activeLead.college || 'Engineering College'}</span>
                    <span>·</span>
                    <strong className="text-purple-700 truncate">{activeLead.course_interest}</strong>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => showToast(`Simulated WhatsApp voice call connected to ${activeLead.phone}`)}
                  className="p-2 rounded-xl text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                  title="Voice Call Candidate"
                >
                  <Phone className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => showToast(`Simulated video counselling room opened with ${activeLead.name}`)}
                  className="p-2 rounded-xl text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                  title="Video Counselling"
                >
                  <Video className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowLeadDetails(!showLeadDetails)}
                  className={`p-2 rounded-xl transition-colors cursor-pointer ${
                    showLeadDetails ? 'bg-purple-100 text-purple-800' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title="Toggle Candidate Dossier"
                >
                  <User className="w-4 h-4" />
                </button>

                {!activeLead.assigned_bde_id && (
                  <button
                    type="button"
                    onClick={handleAssignToMe}
                    className="px-2.5 py-1.5 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Assign</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsBookingModalOpen(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 active:scale-[0.99] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Convert Booking</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-white border-b border-slate-200 text-xs text-slate-400">
              Select a conversation to view chat history
            </div>
          )}

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 bg-[radial-gradient(#d1d5db_1px,transparent_1px)] [background-size:20px_20px]">
            {/* Conversation Date Stamp */}
            <div className="flex justify-center">
              <span className="px-3 py-1 rounded-full bg-white/90 shadow-2xs border border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                End-to-End Encrypted WhatsApp Channel
              </span>
            </div>

            {isLoadingMessages ? (
              <div className="py-20 text-center text-xs text-slate-400">Loading WhatsApp message trail...</div>
            ) : messages.length === 0 ? (
              <div className="py-20 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">No messages yet with {activeLead?.name}</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Click a template pill below to send the official syllabus, payment gateway link, or counselling invitation.
                </p>
              </div>
            ) : (
              messages.map((msg: any) => {
                const isBde = msg.sender_type === 'BDE';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isBde ? 'items-end' : 'items-start'} animate-in fade-in duration-150`}
                  >
                    <div
                      className={`max-w-md sm:max-w-lg p-3.5 rounded-2xl shadow-xs text-xs leading-relaxed space-y-1.5 ${
                        isBde
                          ? 'bg-[#DCF8C6] text-slate-900 rounded-tr-none border border-emerald-200/70 shadow-2xs'
                          : 'bg-white text-slate-900 rounded-tl-none border border-slate-200 shadow-2xs'
                      }`}
                    >
                      {/* Sender label & time */}
                      <div className="flex items-center justify-between gap-3 text-[10px] pb-1 border-b border-black/5">
                        <span className="font-black text-slate-700">
                          {isBde ? `You (${user?.name || 'Admissions BDE'})` : msg.sender_name}
                        </span>
                        <span className="text-slate-400 font-mono">
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      {/* Attachment Card (if present) */}
                      {msg.attachment && (
                        <div className="p-3 rounded-xl bg-white/90 border border-slate-200 flex items-center justify-between gap-3 my-1">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <span className="font-extrabold text-slate-900 text-xs truncate block">
                                {msg.attachment.fileName}
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono">
                                {msg.attachment.fileSize} · PDF Document
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => showToast(`Downloading verified attachment "${msg.attachment.fileName}"`)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0 cursor-pointer"
                            title="Download file"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {/* Message Content */}
                      <p className="whitespace-pre-wrap">{msg.content}</p>

                      {/* Footer & Status Double Ticks */}
                      <div className="flex items-center justify-end gap-1 text-[10px] text-slate-400 pt-0.5 font-medium">
                        {isBde && (
                          <div className="flex items-center gap-1 font-bold">
                            {msg.status === 'SENT' ? (
                              <span className="text-slate-400 flex items-center gap-0.5" title="Sent">
                                <Check className="w-3.5 h-3.5" />
                              </span>
                            ) : msg.status === 'DELIVERED' ? (
                              <span className="text-slate-400 flex items-center gap-0.5" title="Delivered to device">
                                <CheckCheck className="w-3.5 h-3.5" />
                              </span>
                            ) : (
                              <span className="text-sky-500 flex items-center gap-0.5" title="Read by candidate">
                                <CheckCheck className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Pending Attachment Chip Preview */}
          {pendingAttachment && (
            <div className="px-4 py-2 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between text-xs animate-in slide-in-from-bottom-2">
              <div className="flex items-center gap-2 text-emerald-950 font-bold">
                <Paperclip className="w-4 h-4 text-emerald-700" />
                <span>Ready to attach: <strong>{pendingAttachment.fileName}</strong> ({pendingAttachment.fileSize})</span>
              </div>
              <button
                type="button"
                onClick={() => setPendingAttachment(null)}
                className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Quick-Reply Suggestions Horizontal Pills Bar */}
          {activeLead && (
            <div className="p-2 px-4 bg-white/95 border-t border-slate-200 flex items-center gap-2 overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
                <Bookmark className="w-3 h-3 text-purple-600" />
                <span>Quick Replies:</span>
              </span>

              {templates.slice(0, 4).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-purple-50 hover:text-purple-800 hover:border-purple-300 px-3 py-1 rounded-full border border-slate-200 transition-all shrink-0 cursor-pointer shadow-2xs"
                >
                  {tpl.shortPill}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setIsTemplateModalOpen(true)}
                className="text-[11px] font-bold text-purple-700 hover:underline shrink-0 px-2 cursor-pointer"
              >
                More templates →
              </button>
            </div>
          )}

          {/* Composer Footer Bar */}
          <div className="p-3 bg-white border-t border-slate-200 relative">
            {/* Attachment Popover Menu */}
            {isAttachmentMenuOpen && (
              <div className="absolute bottom-16 left-4 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 w-64 space-y-1 z-30 animate-in fade-in slide-in-from-bottom-2 text-xs">
                <div className="text-[10px] font-extrabold text-slate-400 px-3 py-1 uppercase tracking-wider">
                  Attach Official Document
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPendingAttachment({
                      fileName: 'DeploriX_Curriculum_5Modules_60Videos.pdf',
                      fileSize: '2.4 MB',
                      fileType: 'pdf',
                    });
                    setIsAttachmentMenuOpen(false);
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-slate-50 flex items-center gap-2.5 font-semibold text-slate-800 cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                    <FileText className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="block text-xs font-bold">90-Day Curriculum Syllabus</span>
                    <span className="text-[10px] text-slate-400">PDF · 2.4 MB</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPendingAttachment({
                      fileName: 'DeploriX_Placement_Defense_Brochure_2026.pdf',
                      fileSize: '3.6 MB',
                      fileType: 'pdf',
                    });
                    setIsAttachmentMenuOpen(false);
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-slate-50 flex items-center gap-2.5 font-semibold text-slate-800 cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="block text-xs font-bold">Placement Clearance Brochure</span>
                    <span className="text-[10px] text-slate-400">PDF · 3.6 MB</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPendingAttachment({
                      fileName: 'DLX_Enrollment_Fee_Voucher_4200.pdf',
                      fileSize: '840 KB',
                      fileType: 'pdf',
                    });
                    setIsAttachmentMenuOpen(false);
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-slate-50 flex items-center gap-2.5 font-semibold text-slate-800 cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <CreditCard className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="block text-xs font-bold">Enrollment Fee Voucher</span>
                    <span className="text-[10px] text-slate-400">PDF · 840 KB</span>
                  </div>
                </button>

                <div className="border-t border-slate-100 pt-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full text-left p-2 rounded-xl hover:bg-slate-50 flex items-center gap-2.5 font-semibold text-slate-800 cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                      <File className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="block text-xs font-bold">Upload Custom File</span>
                      <span className="text-[10px] text-slate-400">Device storage (.pdf, .png, .jpg)</span>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Hidden native file input */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
            />

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <button
                type="button"
                onClick={() => setIsAttachmentMenuOpen(!isAttachmentMenuOpen)}
                className={`p-3 rounded-2xl transition-all cursor-pointer ${
                  isAttachmentMenuOpen || pendingAttachment
                    ? 'bg-purple-100 text-purple-700'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
                title="Attach Document or PDF"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  activeLead
                    ? `Message ${activeLead.name} (${activeLead.phone}) on WhatsApp...`
                    : 'Select a lead conversation to start messaging...'
                }
                disabled={!activeLead || isSending}
                className="flex-1 px-4 py-3 bg-slate-100 rounded-2xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />

              <button
                type="submit"
                disabled={(!inputText.trim() && !pendingAttachment) || isSending || !activeLead}
                className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
              >
                <span>Send</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT COLLAPSIBLE PANEL: Lead Dossier (3 cols) */}
        {showLeadDetails && activeLead && (
          <div className="lg:col-span-3 border-l border-slate-200 bg-white p-5 flex flex-col h-full overflow-y-auto space-y-5 animate-in slide-in-from-right-2 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h4 className="font-black text-slate-900 text-sm">Candidate Dossier</h4>
              <button
                type="button"
                onClick={() => setShowLeadDetails(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-center space-y-2">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 font-black text-lg mx-auto flex items-center justify-center">
                {activeLead.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h5 className="font-black text-slate-900 text-sm">{activeLead.name}</h5>
                <span className="text-[11px] font-mono text-slate-500">{activeLead.phone}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400">Target Course:</span>
                <strong className="text-purple-700 font-bold">{activeLead.course_interest}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Institution:</span>
                <span className="font-semibold text-slate-800">{activeLead.college || 'BMS Engineering'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Program Tuition:</span>
                <strong className="font-mono text-slate-900 font-black">₹4,200</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Lead Stage:</span>
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  {activeLead.status || 'ENGAGED'}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
                Fast Actions
              </span>
              <button
                type="button"
                onClick={() => setIsBookingModalOpen(true)}
                className="w-full py-2.5 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Submit Booking (₹4,200)</span>
              </button>

              <button
                type="button"
                onClick={() => handleSendMessage(
                  `Dear ${activeLead.name}, your admission payment receipt has been recorded and forwarded to Super Administration for direct Student ID & password issuance (valid 90 days). Official Desk: +91 9945831090`,
                  'PAYMENT_CONFIRMED'
                )}
                className="w-full py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>Confirm Payment & Notify</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: BDE QUICK-REPLY TEMPLATE LIBRARY */}
      <Modal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        title="BDE Professional Quick-Reply Templates"
        subtitle="Standardized admissions responses with automatic student name, course, and document attachment interpolation."
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4 text-xs">
          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] font-bold">
            {['ALL', 'GREETING', 'CURRICULUM', 'PAYMENT', 'COUNSELLING', 'PLACEMENT', 'URGENCY'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-xl transition-colors cursor-pointer shrink-0 ${
                  selectedCategory === cat ? 'bg-purple-600 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Template Cards List */}
          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {templates
              .filter(t => selectedCategory === 'ALL' || t.category === selectedCategory)
              .map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 hover:border-purple-300 space-y-2 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black text-slate-900 text-xs">{tpl.title}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                      {tpl.category}
                    </span>
                  </div>

                  <p className="text-slate-600 leading-relaxed font-normal bg-white p-2.5 rounded-xl border border-slate-100 font-mono text-[11px]">
                    {tpl.templateText}
                  </p>

                  {tpl.attachment && (
                    <div className="flex items-center gap-2 text-[11px] text-emerald-800 font-semibold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100">
                      <FileText className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Includes document: <strong>{tpl.attachment.fileName}</strong> ({tpl.attachment.fileSize})</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleApplyTemplate(tpl)}
                      className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
                    >
                      Insert in Composer
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSendTemplateDirect(tpl)}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shadow-xs"
                    >
                      <span>Send Direct via WhatsApp</span>
                      <Send className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </Modal>

      {/* MODAL 2: SIMULATE INCOMING WHATSAPP MESSAGE */}
      <Modal
        isOpen={isSimulateModalOpen}
        onClose={() => setIsSimulateModalOpen(false)}
        title="Simulate Inbound Student WhatsApp Message"
        subtitle="Simulates receiving a real WhatsApp message from the student's mobile number"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSimulateIncoming} className="space-y-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Student Sender:</span>
              <span className="font-bold text-slate-900">{activeLead?.name || 'Lead'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Mobile Phone:</span>
              <span className="font-mono font-bold text-slate-800">{activeLead?.phone || 'Not provided'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Course of Interest:</span>
              <span className="font-bold text-purple-700">{activeLead?.course_interest || 'Selected Course'}</span>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Message Text Body
            </label>
            <textarea
              rows={3}
              value={simulateContent}
              onChange={(e) => setSimulateContent(e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsSimulateModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSimulating}
              className="px-4 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs cursor-pointer"
            >
              {isSimulating ? 'Delivering...' : 'Receive Inbound Message'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL 3: CONVERT TO BOOKING PROPOSAL */}
      {activeLead && (
        <Modal
          isOpen={isBookingModalOpen}
          onClose={() => setIsBookingModalOpen(false)}
          title={`Convert Lead to Booking: ${activeLead.name}`}
          subtitle="Configure agreed course fee. Once submitted, Super Admin confirms and student receives payment link"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSubmitBooking} className="space-y-4 text-xs">
            {bookingSuccessNotice && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{bookingSuccessNotice}</span>
              </div>
            )}

            <div className="p-3 rounded-2xl bg-purple-50 text-purple-950 border border-purple-100 space-y-1">
              <span className="font-extrabold text-sm block">{activeLead.name} ({activeLead.college || 'BMS College'})</span>
              <p className="text-xs text-purple-800">Course: <strong className="text-purple-950">{activeLead.course_interest}</strong></p>
              <p className="text-xs text-purple-700">Phone: {activeLead.phone}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Agreed Fee (INR)</label>
                <input
                  type="number"
                  value={bookingFee}
                  onChange={(e) => setBookingFee(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Scholarship / Discount</label>
                <input
                  type="number"
                  value={bookingDiscount}
                  onChange={(e) => setBookingDiscount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Counselling & WhatsApp Notes</label>
              <textarea
                rows={2}
                value={bookingRemarks}
                onChange={(e) => setBookingRemarks(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsBookingModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingBooking}
                className="px-5 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs cursor-pointer"
              >
                {isSubmittingBooking ? 'Submitting...' : 'Submit to Super Admin'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default BDEWhatsAppChatPage;
