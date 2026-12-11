import React, { useState } from 'react';
import { api } from '../services/api.ts';
import { Modal } from './common/Modal.tsx';
import { Lead } from '../types/index.ts';
import {
  Calendar,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  DollarSign,
  ShieldCheck,
  Briefcase
} from 'lucide-react';

interface LeadDispositionModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  onDisposed: () => void;
}

export const LeadDispositionModal: React.FC<LeadDispositionModalProps> = ({
  isOpen,
  onClose,
  lead,
  onDisposed,
}) => {
  const [dispositionType, setDispositionType] = useState<'IN_FOLLOWUP' | 'LOST' | 'BOOKING_PROPOSAL'>('IN_FOLLOWUP');
  
  // Followup inputs
  const [nextDate, setNextDate] = useState('2026-10-02');
  const [followupNote, setFollowupNote] = useState('');

  // Lost inputs
  const [lostReason, setLostReason] = useState('Fee / Budget Constraints');
  const [lostNote, setLostNote] = useState('');

  // Booking proposal inputs
  const [quotedFee, setQuotedFee] = useState('45000');
  const [discount, setDiscount] = useState('0');
  const [bookingRemarks, setBookingRemarks] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!isOpen || !lead) return null;

  const finalAmount = Math.max(1000, (Number(quotedFee) || 45000) - (Number(discount) || 0));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      if (dispositionType === 'BOOKING_PROPOSAL') {
        await api.submitLeadBooking(lead.id, {
          course_id: 'crs_01',
          quoted_amount: Number(quotedFee),
          discount: Number(discount),
          final_amount: finalAmount,
          remarks: bookingRemarks.trim() || 'Post-payment enrollment logged by BDE. Forwarded to Super Admin for credential approval.',
        });
        setSuccess('Post-payment enrollment submitted to Super Admin for direct Student ID & Password approval.');
      } else {
        await api.disposeLead(lead.id, {
          disposition_type: dispositionType,
          lost_reason: dispositionType === 'LOST' ? lostReason : undefined,
          followup_note: dispositionType === 'IN_FOLLOWUP' ? followupNote.trim() : lostNote.trim(),
          next_followup_date: dispositionType === 'IN_FOLLOWUP' ? nextDate : undefined,
        });
        setSuccess(`Lead disposition recorded as ${dispositionType}.`);
      }

      setTimeout(() => {
        setSuccess(null);
        onClose();
        onDisposed();
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to dispose lead.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`End-of-Day Lead Disposition: ${lead.name}`}
      subtitle={`${lead.phone} · Current Status: ${lead.status}`}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Disposition Selector */}
        <div>
          <label className="text-slate-700 font-bold block mb-1.5">Select Final Disposition Category</label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setDispositionType('IN_FOLLOWUP')}
              className={`p-3 rounded-2xl border text-center transition-all ${
                dispositionType === 'IN_FOLLOWUP'
                  ? 'border-purple-600 bg-purple-50 text-purple-700 font-extrabold shadow-xs'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Clock className="w-4 h-4 mx-auto mb-1" />
              <span>In Follow-up</span>
            </button>

            <button
              type="button"
              onClick={() => setDispositionType('BOOKING_PROPOSAL')}
              className={`p-3 rounded-2xl border text-center transition-all ${
                dispositionType === 'BOOKING_PROPOSAL'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700 font-extrabold shadow-xs'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Briefcase className="w-4 h-4 mx-auto mb-1" />
              <span>Initiate Booking</span>
            </button>

            <button
              type="button"
              onClick={() => setDispositionType('LOST')}
              className={`p-3 rounded-2xl border text-center transition-all ${
                dispositionType === 'LOST'
                  ? 'border-rose-600 bg-rose-50 text-rose-700 font-extrabold shadow-xs'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <XCircle className="w-4 h-4 mx-auto mb-1" />
              <span>Lost Lead</span>
            </button>
          </div>
        </div>

        {/* Conditional Fields */}
        {dispositionType === 'IN_FOLLOWUP' && (
          <div className="space-y-3 p-4 rounded-2xl bg-purple-50/50 border border-purple-100 animate-in fade-in">
            <div>
              <label className="text-slate-700 font-bold block mb-1">Next Follow-Up Date & Time</label>
              <input
                type="date"
                value={nextDate}
                onChange={(e) => setNextDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl text-xs focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="text-slate-700 font-bold block mb-1">Follow-Up Discussion Plan</label>
              <textarea
                value={followupNote}
                onChange={(e) => setFollowupNote(e.target.value)}
                rows={2}
                placeholder="What was discussed today and what is the agenda for the next callback?"
                className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl text-xs focus:outline-none"
                required
              />
            </div>
          </div>
        )}

        {dispositionType === 'BOOKING_PROPOSAL' && (
          <div className="space-y-3 p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100 animate-in fade-in">
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 text-[11px] font-medium flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Super Admin Approval: After fee payment is collected, submit this enrollment to Super Admin for direct 90-day Student ID & Password issuance.</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-700 font-bold block mb-1">Standard Course Fee (₹)</label>
                <input
                  type="number"
                  value={quotedFee}
                  onChange={(e) => setQuotedFee(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-xl text-xs font-mono font-bold"
                  required
                />
              </div>

              <div>
                <label className="text-slate-700 font-bold block mb-1">Scholarship Discount (₹)</label>
                <input
                  type="number"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-xl text-xs font-mono font-bold text-rose-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-emerald-200">
              <span className="font-bold text-slate-700">Final Quoted Payable Amount:</span>
              <span className="text-base font-black text-emerald-700 tabular-nums">₹{finalAmount.toLocaleString()}</span>
            </div>

            <div>
              <label className="text-slate-700 font-bold block mb-1">BDE Booking Remarks / Justification</label>
              <textarea
                value={bookingRemarks}
                onChange={(e) => setBookingRemarks(e.target.value)}
                rows={2}
                placeholder="Reason for quoted price, scholarship waiver justification for Super Admin review..."
                className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-xl text-xs focus:outline-none"
                required
              />
            </div>
          </div>
        )}

        {dispositionType === 'LOST' && (
          <div className="space-y-3 p-4 rounded-2xl bg-rose-50/50 border border-rose-100 animate-in fade-in">
            <div>
              <label className="text-slate-700 font-bold block mb-1">Lost Reason</label>
              <select
                value={lostReason}
                onChange={(e) => setLostReason(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-rose-200 rounded-xl text-xs focus:outline-none"
              >
                <option value="Fee / Budget Constraints">Fee / Budget Constraints</option>
                <option value="Enrolled with Competitor Academy">Enrolled with Competitor Academy</option>
                <option value="College / University Schedule Clash">College / University Schedule Clash</option>
                <option value="Unreachable / Dropped Call">Unreachable / Dropped Call</option>
                <option value="Not Interested in Software Engineering">Not Interested in Software Engineering</option>
              </select>
            </div>
            <div>
              <label className="text-slate-700 font-bold block mb-1">Closing Notes</label>
              <textarea
                value={lostNote}
                onChange={(e) => setLostNote(e.target.value)}
                rows={2}
                placeholder="Why did the student decide not to move forward?"
                className="w-full px-3 py-2 bg-white border border-rose-200 rounded-xl text-xs focus:outline-none"
                required
              />
            </div>
          </div>
        )}

        <div className="pt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors shadow-xs flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'Saving Disposition...' : 'Submit Disposition'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
