import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { pushSuperAdminLeadAlert } from '../../services/firebase.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNotification } from '../../context/NotificationContext.tsx';
import { Lead } from '../../types/index.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import {
  Users,
  Search,
  Plus,
  Send,
  CheckCircle2,
  Calendar,
  Clock,
  Edit,
  Trash2,
  Award,
  Info,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';

export const BDELeadsPage: React.FC = () => {
  const { user } = useAuth();
  const { success, error } = useNotification();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [activeStage, setActiveStage] = useState<string>('ALL');
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [courses, setCourses] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [leaderboardData, setLeaderboardData] = useState<any>(null);

  // Detailed Lead Dossier Modal
  const [isDossierModal, setIsDossierModal] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  // Send to Super Admin Confirmation Modal
  const [isBookingModal, setIsBookingModal] = useState(false);
  const [bookingCourseId, setBookingCourseId] = useState('');
  const [bookingPaidAmount, setBookingPaidAmount] = useState('');
  const [bookingPaymentMode, setBookingPaymentMode] = useState('UPI');
  const [bookingUtr, setBookingUtr] = useState('');
  const [bookingRemarks, setBookingRemarks] = useState('');
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);

  // Edit Lead Modal
  const [isEditLeadModal, setIsEditLeadModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editCollege, setEditCollege] = useState('');
  const [editCourse, setEditCourse] = useState('');
  const [editBudget, setEditBudget] = useState('');
  const [editStatus, setEditStatus] = useState<any>('PENDING_SUPER_ADMIN_APPROVAL');
  const [editNotes, setEditNotes] = useState('');
  const [editFollowUpDate, setEditFollowUpDate] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Delete Confirm Inline State (no window.confirm)
  const [confirmDeleteLeadId, setConfirmDeleteLeadId] = useState<string | null>(null);
  const [isDeletingLead, setIsDeletingLead] = useState(false);

  // New Paid Lead Modal (BDE creates lead ONLY after payment -> directly to Super Admin)
  const [isAddLeadModal, setIsAddLeadModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCourseId, setNewCourseId] = useState('');
  const [newCollege, setNewCollege] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newPaymentAmount, setNewPaymentAmount] = useState('');
  const [newPaymentMode, setNewPaymentMode] = useState('UPI');
  const [newTransactionId, setNewTransactionId] = useState('');
  const [newPaymentDate, setNewPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [newNotes, setNewNotes] = useState('');
  const [isCreatingLead, setIsCreatingLead] = useState(false);

  const todayISO = new Date().toISOString().split('T')[0];

  useEffect(() => {
    fetchLeads();
  }, []);

  const fetchLeads = async () => {
    setIsLoading(true);
    try {
      const [leadsData, leaderData, coursesData] = await Promise.all([
        api.getLeads().catch(() => []),
        api.getBdeLeaderboard().catch(() => null),
        api.getCourses().catch(() => []),
      ]);
      setLeads(Array.isArray(leadsData) ? leadsData : []);
      setLeaderboardData(leaderData);
      if (coursesData && coursesData.length > 0) {
        setCourses(coursesData);
        if (!newCourseId) setNewCourseId(coursesData[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenDossier = (lead: Lead) => {
    setSelectedLead(lead);
    setConfirmDeleteLeadId(null);
    setIsDossierModal(true);
  };

  const handleOpenBooking = (lead: Lead) => {
    setSelectedLead(lead);
    const matchedCourse =
      courses.find(c => c.id === lead.course_id || c.title === lead.course_interest) || courses[0];
    setBookingCourseId(matchedCourse?.id || lead.course_id || 'crs_03');
    setBookingPaidAmount(String(lead.booking_details?.final_amount || lead.budget || ''));
    setBookingPaymentMode(lead.booking_details?.payment_mode || 'UPI');
    setBookingUtr(lead.booking_details?.transaction_id || '');
    setBookingRemarks(lead.booking_details?.remarks || '');
    setIsBookingModal(true);
  };

  const handleSubmitToSuperAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) return;
    const paidAmt = Number(bookingPaidAmount || 0);
    if (!paidAmt || paidAmt <= 0) {
      error('Enter the collected payment amount before routing to Super Admin.');
      return;
    }

    setIsSubmittingBooking(true);
    try {
      const chosenCourse = courses.find(c => c.id === bookingCourseId) || courses[0];
      await api.submitLeadBooking(selectedLead.id, {
        course_id: bookingCourseId || chosenCourse?.id || 'crs_03',
        quoted_amount: paidAmt,
        discount: Math.max(0, Number(chosenCourse?.fee || paidAmt) - paidAmt),
        final_amount: paidAmt,
        validity_days: 90,
        payment_mode: bookingPaymentMode,
        transaction_id: bookingUtr.trim() || `UTR_${Date.now().toString(36).toUpperCase()}`,
        remarks: bookingRemarks.trim() || `Post-payment fee ₹${paidAmt} verified.`,
      });
      await pushSuperAdminLeadAlert(
        selectedLead.name,
        chosenCourse?.title || selectedLead.course_interest || 'DeploriX Program',
        paidAmt,
        user?.name
      );
      success(`${selectedLead.name} routed directly to Super Admin for Student ID & Password issuance!`);
      setIsBookingModal(false);
      setIsDossierModal(false);
      await fetchLeads();
    } catch (err: any) {
      error(err.message || 'Failed to route lead to Super Admin.');
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const handleOpenEdit = (lead: Lead) => {
    setSelectedLead(lead);
    setEditName(lead.name);
    setEditPhone(lead.phone);
    setEditEmail(lead.email || '');
    setEditCollege(lead.college || '');
    setEditCourse(lead.course_interest || courses[0]?.title || '');
    setEditBudget(String(lead.budget || ''));
    setEditStatus(lead.status);
    setEditNotes(lead.counselling_notes || '');
    setEditFollowUpDate(lead.next_followup_at?.split('T')[0] || '');
    setIsEditLeadModal(true);
  };

  const handleSaveEditLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) return;

    setIsSavingEdit(true);
    try {
      await api.updateLead(selectedLead.id, {
        name: editName.trim(),
        phone: editPhone.trim(),
        email: editEmail.trim(),
        college: editCollege.trim(),
        course_interest: editCourse,
        budget: Number(editBudget) || 0,
        status: editStatus,
        counselling_notes: editNotes.trim(),
        next_followup_at: editFollowUpDate ? new Date(editFollowUpDate).toISOString() : undefined,
      });
      success('Lead details updated.');
      await fetchLeads();
      setIsEditLeadModal(false);
      setIsDossierModal(false);
    } catch (err: any) {
      error(err.message || 'Failed to update lead.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    if (confirmDeleteLeadId !== leadId) {
      setConfirmDeleteLeadId(leadId);
      return;
    }
    setIsDeletingLead(true);
    try {
      await api.deleteLead(leadId);
      success('Lead removed.');
      setConfirmDeleteLeadId(null);
      setIsDossierModal(false);
      await fetchLeads();
    } catch (err: any) {
      error(err.message || 'Failed to delete lead.');
    } finally {
      setIsDeletingLead(false);
    }
  };

  const handleCreatePostPaymentLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim() || !newEmail.trim()) {
      error('Student Name, Mobile Number, and Email Address are required.');
      return;
    }
    const amt = Number(newPaymentAmount || 0);
    if (!amt || amt <= 0) {
      error('Payment must be collected before creating a lead. Enter collected amount.');
      return;
    }

    setIsCreatingLead(true);
    try {
      const selectedCourse = courses.find(c => c.id === newCourseId) || courses[0];
      await api.createBdeAdmissionLead({
        name: newName.trim(),
        phone: newPhone.trim(),
        whatsapp_number: newPhone.trim(),
        email: newEmail.trim(),
        college: newCollege.trim() || 'Institute / University',
        city: newCity.trim() || undefined,
        course_id: selectedCourse?.id || newCourseId,
        payment_amount: amt,
        payment_mode: newPaymentMode,
        transaction_id: newTransactionId.trim() || `UTR_${Date.now().toString(36).toUpperCase()}`,
        payment_date: newPaymentDate,
        remarks: newNotes.trim(),
      });

      await pushSuperAdminLeadAlert(
        newName.trim(),
        selectedCourse?.title || 'DeploriX Program',
        amt,
        user?.name
      );

      success(`Post-payment lead created for ${newName.trim()} and routed directly to Super Admin.`);
      setIsAddLeadModal(false);
      setNewName('');
      setNewPhone('');
      setNewEmail('');
      setNewCollege('');
      setNewCity('');
      setNewPaymentAmount('');
      setNewTransactionId('');
      setNewNotes('');
      await fetchLeads();
    } catch (err: any) {
      error(err.message || 'Failed to create post-payment lead.');
    } finally {
      setIsCreatingLead(false);
    }
  };

  // Filter leads
  let filtered = leads;
  if (activeStage === 'TODAY_FOLLOWUPS') {
    filtered = filtered.filter(l => l.next_followup_at && l.next_followup_at.startsWith(todayISO));
  } else if (activeStage !== 'ALL') {
    filtered = filtered.filter(l => l.status === activeStage);
  }

  if (courseFilter !== 'ALL') {
    filtered = filtered.filter(
      l =>
        l.course_interest === courseFilter ||
        l.booking_details?.course_title === courseFilter ||
        (l.course_interest && l.course_interest.toLowerCase().includes(courseFilter.toLowerCase()))
    );
  }

  if (search.trim()) {
    const q = search.toLowerCase();
    filtered = filtered.filter(
      l =>
        l.name.toLowerCase().includes(q) ||
        l.phone.includes(q) ||
        (l.email || '').toLowerCase().includes(q) ||
        (l.college && l.college.toLowerCase().includes(q)) ||
        (l.course_interest && l.course_interest.toLowerCase().includes(q))
    );
  }

  const todayFollowUpsCount = leads.filter(l => l.next_followup_at && l.next_followup_at.startsWith(todayISO)).length;
  const leaderboardList: any[] = Array.isArray(leaderboardData?.leaderboard) ? leaderboardData.leaderboard : [];

  const pipelineStages = [
    { id: 'ALL', label: 'All Leads' },
    { id: 'PENDING_SUPER_ADMIN_APPROVAL', label: 'Pending Super Admin' },
    { id: 'TODAY_FOLLOWUPS', label: `Today's Follow-ups (${todayFollowUpsCount})`, isSpecial: true },
    { id: 'PAID', label: 'ID & Password Issued' },
    { id: 'IN_FOLLOWUP', label: 'Follow-up' },
    { id: 'LOST', label: 'Closed / Lost' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Hero Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <Users className="w-3.5 h-3.5" />
            <span>Post-Payment Leads CRM</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Paid Admissions & Leads Pipeline
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Create leads only after fee payment is collected. Every submitted lead goes straight to Super Admin for Student ID & Password generation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setActiveStage('TODAY_FOLLOWUPS')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-xs cursor-pointer ${
              activeStage === 'TODAY_FOLLOWUPS'
                ? 'bg-amber-500 text-white shadow-md'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
            }`}
          >
            <Clock className="w-4 h-4 text-amber-600" />
            <span>{todayFollowUpsCount} Follow-ups Today</span>
          </button>

          <button
            onClick={() => setIsAddLeadModal(true)}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Paid Lead</span>
          </button>
        </div>
      </div>

      {/* Live Conversion Leaderboard (Zero Mock Fallbacks) */}
      <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-800 flex items-center gap-2 uppercase tracking-wider">
            <Award className="w-4 h-4 text-purple-600" />
            <span>BDE Admissions Conversion Leaderboard</span>
          </span>
          <span className="text-[11px] font-semibold text-slate-400">Live Backend Figures</span>
        </div>

        {leaderboardList.length === 0 ? (
          <div className="py-4 text-center text-xs text-slate-400">
            0 conversions recorded yet. Metrics update in real time when Super Admin issues student credentials.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {leaderboardList.map((bde: any, idx: number) => (
              <div
                key={bde.id || idx}
                className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between ${
                  idx === 0 ? 'bg-purple-50/80 border-purple-200 shadow-xs' : 'bg-slate-50 border-slate-100'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-xs ${
                      idx === 0 ? 'bg-purple-600 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{bde.name}</h4>
                    <span className="text-[10px] text-slate-500">₹{Number(bde.revenue || 0).toLocaleString()} collected</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-black text-purple-900 tabular-nums">{Number(bde.conversions || 0)}</span>
                  <span className="block text-[9px] font-bold text-emerald-600 uppercase">Converted</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Stage Filters & Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl overflow-x-auto">
          {pipelineStages.map(stg => (
            <button
              key={stg.id}
              onClick={() => setActiveStage(stg.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                activeStage === stg.id
                  ? stg.isSpecial
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-white text-purple-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {stg.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto">
          <select
            value={courseFilter}
            onChange={e => setCourseFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-purple-500 shadow-2xs cursor-pointer"
          >
            <option value="ALL">All Courses ({courses.length})</option>
            {courses.map(c => (
              <option key={c.id} value={c.title}>
                {c.title}
              </option>
            ))}
          </select>

          <div className="relative w-full md:w-64">
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search student, phone, college..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 shadow-2xs"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>
        </div>
      </div>

      {/* Leads List Card */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 overflow-hidden">
        {isLoading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading leads...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs">
            No leads found matching current stage or search (0 items).
          </div>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {filtered.map(lead => (
              <div
                key={lead.id}
                className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 p-3 rounded-2xl transition-all"
              >
                <div onClick={() => handleOpenDossier(lead)} className="space-y-1.5 max-w-xl cursor-pointer">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-900 hover:text-purple-600 transition-colors">
                      {lead.name}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="font-semibold text-slate-600 font-mono text-[11px]">{lead.phone}</span>
                    <StatusBadge status={lead.status} />
                  </div>

                  <p className="text-slate-600 text-[11px] font-medium">{lead.course_interest}</p>

                  <div className="flex flex-wrap items-center gap-3 text-slate-500 text-[11px]">
                    <span>
                      College: <strong className="text-slate-700">{lead.college || '—'}</strong>
                    </span>
                    <span>·</span>
                    <span>
                      Fee Collected: <strong className="text-purple-700 font-mono">₹{Number(lead.booking_details?.final_amount ?? lead.budget ?? 0).toLocaleString()}</strong>
                    </span>
                    {lead.booking_details?.transaction_id && (
                      <>
                        <span>·</span>
                        <span className="font-mono text-emerald-700">UTR: {lead.booking_details.transaction_id}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleOpenDossier(lead)}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>Details</span>
                  </button>

                  {lead.status !== 'PAID' && lead.status !== 'ENROLLED' && (
                    <button
                      onClick={() => handleOpenBooking(lead)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        lead.status === 'PENDING_SUPER_ADMIN_APPROVAL'
                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                          : 'bg-purple-600 text-white hover:bg-purple-700 shadow-xs'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {lead.status === 'PENDING_SUPER_ADMIN_APPROVAL' ? 'In Super Admin Queue' : 'Route to Super Admin'}
                      </span>
                    </button>
                  )}

                  <button
                    onClick={() => handleOpenEdit(lead)}
                    className="p-1.5 rounded-xl text-slate-500 hover:text-purple-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Edit Lead"
                  >
                    <Edit className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleDeleteLead(lead.id)}
                    className={`px-2 py-1 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      confirmDeleteLeadId === lead.id
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                    }`}
                    title={confirmDeleteLeadId === lead.id ? 'Click again to confirm delete' : 'Delete Lead'}
                  >
                    {confirmDeleteLeadId === lead.id ? 'Confirm Delete' : <Trash2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* LEAD DOSSIER MODAL */}
      {selectedLead && (
        <Modal
          isOpen={isDossierModal}
          onClose={() => setIsDossierModal(false)}
          title={`Candidate: ${selectedLead.name}`}
          subtitle={`${selectedLead.phone} · ${selectedLead.email || 'No email'} · ${selectedLead.college || '—'}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5 text-xs">
            <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold text-slate-900">{selectedLead.name}</h3>
                  <StatusBadge status={selectedLead.status} />
                </div>
                <p className="text-xs text-purple-700 font-semibold mt-0.5">
                  Course: {selectedLead.course_interest}
                </p>
                <p className="text-[11px] text-slate-500">College: {selectedLead.college || '—'}</p>
              </div>

              <div className="text-right">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Collected Amount</span>
                <span className="text-lg font-black text-purple-900 font-mono">
                  ₹{Number(selectedLead.booking_details?.final_amount ?? selectedLead.budget ?? 0).toLocaleString()}
                </span>
                <span className="text-[10px] font-bold text-emerald-600 block">90-Day Course Access</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <span className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                <Calendar className="w-4 h-4 text-purple-600" />
                <span>Credential & Access Policy</span>
              </span>
              <p className="text-[11px] text-slate-600">
                Once approved by Super Admin, Student ID & Password are generated directly (valid for 90 days) and dispatched to the registered mobile number & email address.
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenEdit(selectedLead)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteLead(selectedLead.id)}
                  disabled={isDeletingLead}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{confirmDeleteLeadId === selectedLead.id ? 'Confirm Delete' : 'Delete'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsDossierModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Close
                </button>
                {selectedLead.status !== 'PAID' && selectedLead.status !== 'ENROLLED' && (
                  <button
                    type="button"
                    onClick={() => handleOpenBooking(selectedLead)}
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Route to Super Admin</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* ROUTE POST-PAYMENT LEAD TO SUPER ADMIN MODAL */}
      {selectedLead && (
        <Modal
          isOpen={isBookingModal}
          onClose={() => setIsBookingModal(false)}
          title={`Route to Super Admin: ${selectedLead.name}`}
          subtitle="Verify collected fee details. Super Admin will approve and issue Student ID & Password directly (no payment links)."
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleSubmitToSuperAdmin} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Course Selected *</label>
              <select
                value={bookingCourseId}
                onChange={e => setBookingCourseId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white text-xs font-semibold"
              >
                {courses.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Collected Amount (₹) *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={bookingPaidAmount}
                  onChange={e => setBookingPaidAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payment Mode *</label>
                <select
                  value={bookingPaymentMode}
                  onChange={e => setBookingPaymentMode(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white font-semibold"
                >
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Transaction / UTR Reference *</label>
              <input
                type="text"
                required
                value={bookingUtr}
                onChange={e => setBookingUtr(e.target.value)}
                placeholder="UTR / Reference ID"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white font-mono uppercase"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
              <textarea
                value={bookingRemarks}
                onChange={e => setBookingRemarks(e.target.value)}
                rows={2}
                placeholder="Notes for Super Admin..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white text-xs"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsBookingModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingBooking}
                className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmittingBooking ? 'Sending...' : 'Send to Super Admin'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* EDIT LEAD MODAL */}
      {selectedLead && (
        <Modal
          isOpen={isEditLeadModal}
          onClose={() => setIsEditLeadModal(false)}
          title={`Edit Lead: ${selectedLead.name}`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveEditLead} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={editName}
                onChange={e => setEditName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={e => setEditPhone(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={e => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">College</label>
                <input
                  type="text"
                  value={editCollege}
                  onChange={e => setEditCollege(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Fee Paid (₹)</label>
                <input
                  type="number"
                  value={editBudget}
                  onChange={e => setEditBudget(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={editStatus}
                onChange={e => setEditStatus(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              >
                <option value="PENDING_SUPER_ADMIN_APPROVAL">Pending Super Admin Approval</option>
                <option value="PAID">ID & Password Issued</option>
                <option value="IN_FOLLOWUP">In Follow-up</option>
                <option value="LOST">Lost</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Next Follow-Up Date</label>
              <input
                type="date"
                value={editFollowUpDate}
                onChange={e => setEditFollowUpDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notes</label>
              <textarea
                value={editNotes}
                onChange={e => setEditNotes(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsEditLeadModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingEdit}
                className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl cursor-pointer"
              >
                {isSavingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* NEW POST-PAYMENT LEAD MODAL */}
      <Modal
        isOpen={isAddLeadModal}
        onClose={() => setIsAddLeadModal(false)}
        title="Add Paid Admissions Lead"
        subtitle="Submit AFTER payment is collected. Routed straight to Super Admin for Student ID & Password generation."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreatePostPaymentLead} className="space-y-3 text-xs">
          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-100 text-[11px] text-purple-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0" />
            <span>No payment link is generated. Lead enters Super Admin Queue directly.</span>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
            <input
              type="text"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              required
              placeholder="Student full name"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mobile / WhatsApp Number *</label>
              <input
                type="tel"
                value={newPhone}
                onChange={e => setNewPhone(e.target.value)}
                required
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={e => setNewEmail(e.target.value)}
                placeholder="student@email.com"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">College / Institute *</label>
              <input
                type="text"
                required
                value={newCollege}
                onChange={e => setNewCollege(e.target.value)}
                placeholder="College name"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={newCity}
                onChange={e => setNewCity(e.target.value)}
                placeholder="City"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Chosen Course *</label>
            <select
              value={newCourseId}
              onChange={e => setNewCourseId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-semibold text-xs"
            >
              {courses.map(c => (
                <option key={c.id} value={c.id}>
                  {c.title} (₹{Number(c.fee || 0).toLocaleString()})
                </option>
              ))}
            </select>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-800">
              <CreditCard className="w-3.5 h-3.5 text-purple-600" />
              <span>Collected Payment Proof *</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Amount Paid (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={newPaymentAmount}
                  onChange={e => setNewPaymentAmount(e.target.value)}
                  placeholder="Amount paid"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Payment Mode</label>
                <select
                  value={newPaymentMode}
                  onChange={e => setNewPaymentMode(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold"
                >
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Transaction / UTR ID *</label>
                <input
                  type="text"
                  required
                  value={newTransactionId}
                  onChange={e => setNewTransactionId(e.target.value)}
                  placeholder="UTR Reference"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Payment Date</label>
                <input
                  type="date"
                  value={newPaymentDate}
                  onChange={e => setNewPaymentDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              value={newNotes}
              onChange={e => setNewNotes(e.target.value)}
              rows={2}
              placeholder="Any remarks for Super Admin..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsAddLeadModal(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreatingLead}
              className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl cursor-pointer"
            >
              {isCreatingLead ? 'Submitting...' : 'Submit Paid Lead to Super Admin'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
