import React, { useState } from 'react';
import { api } from '../services/api.ts';
import { Modal } from './common/Modal.tsx';
import { CalendarCheck, Send, AlertCircle, FileText, CheckCircle2 } from 'lucide-react';

interface AttendanceRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
  initialDate?: string;
}

export const AttendanceRequestModal: React.FC<AttendanceRequestModalProps> = ({
  isOpen,
  onClose,
  onSubmitted,
  initialDate,
}) => {
  const [date, setDate] = useState(initialDate || new Date().toISOString().split('T')[0]);
  const [sessionType, setSessionType] = useState('Lecture Session');
  const [requestedStatus, setRequestedStatus] = useState<'PRESENT' | 'EXCUSED'>('PRESENT');
  const [reason, setReason] = useState('');
  const [supportingDoc, setSupportingDoc] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  React.useEffect(() => {
    if (isOpen && initialDate) {
      setDate(initialDate);
    }
  }, [isOpen, initialDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Please provide a legitimate reason or note for your attendance adjustment.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await api.submitAttendanceRequest({
        date,
        session_type: sessionType,
        requested_status: requestedStatus,
        reason: reason.trim(),
        supporting_doc: supportingDoc.trim() || undefined,
      });
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setReason('');
        setSupportingDoc('');
        onClose();
        if (onSubmitted) onSubmitted();
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Failed to submit regularization request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Apply for Attendance Regularization / Leave"
      subtitle="Request faculty review for missed or delayed session check-in"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2 font-bold animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Regularization request submitted! Awaiting mentor review.</span>
          </div>
        )}

        <div>
          <label className="text-slate-700 font-bold block mb-1">Session Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 font-medium [color-scheme:light]"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-slate-700 font-bold block mb-1">Class / Session Type</label>
            <select
              value={sessionType}
              onChange={(e) => setSessionType(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 font-medium"
            >
              <option value="Lecture Session">Lecture Session</option>
              <option value="Lab Practical">Lab Practical</option>
              <option value="Mentor Review & Viva">Mentor Review & Viva</option>
              <option value="Industry Masterclass">Industry Masterclass</option>
            </select>
          </div>

          <div>
            <label className="text-slate-700 font-bold block mb-1">Requested Status</label>
            <select
              value={requestedStatus}
              onChange={(e) => setRequestedStatus(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 font-medium"
            >
              <option value="PRESENT">Mark as Present (Attended offline/lab)</option>
              <option value="EXCUSED">Mark as Excused Leave (Medical/College Exam)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-slate-700 font-bold block mb-1">Reason / Justification</label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder="Explain why you could not check in during live roll-call (e.g. University practical exam, medical emergency, power outage)..."
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500"
            required
          />
        </div>

        <div>
          <label className="text-slate-700 font-bold block mb-1">Supporting Document URL (Optional)</label>
          <input
            type="url"
            value={supportingDoc}
            onChange={(e) => setSupportingDoc(e.target.value)}
            placeholder="https://drive.google.com/... or medical cert / college timetable link"
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 font-mono"
          />
        </div>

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
            <span>{isSubmitting ? 'Submitting...' : 'Submit Request'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
