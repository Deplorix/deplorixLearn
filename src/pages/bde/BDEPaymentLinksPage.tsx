import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNotification } from '../../context/NotificationContext.tsx';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import {
  CreditCard,
  DollarSign,
  TrendingUp,
  Link as LinkIcon,
  Copy,
  Check,
  Send,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Lock,
  ArrowRight,
  Filter,
  RefreshCw
} from 'lucide-react';

export const BDEPaymentLinksPage: React.FC<{ onNavigate?: (path: string) => void }> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { success, info } = useNotification();
  const [trackingRecords, setTrackingRecords] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'PENDING'>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const res = await api.getBdePaymentTracking().catch(() => []);
      setTrackingRecords(res || []);
    } catch (err) {
      console.error('Failed to load payment tracking records:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    success('Payment link copied to clipboard!');
    setTimeout(() => setCopiedId(null), 2500);
  };

  const filteredRecords = trackingRecords.filter(r => {
    if (statusFilter !== 'ALL') {
      const isPaid = r.payment_status === 'PAID' || r.payment_status === 'SUCCESSFUL';
      if (statusFilter === 'PAID' && !isPaid) return false;
      if (statusFilter === 'PENDING' && isPaid) return false;
    }

    if (search.trim()) {
      const q = search.toLowerCase().trim();
      const matchName = (r.student_name || '').toLowerCase().includes(q);
      const matchId = (r.admission_request_id || '').toLowerCase().includes(q);
      const matchCourse = (r.course_title || '').toLowerCase().includes(q);
      return matchName || matchId || matchCourse;
    }
    return true;
  });

  const totalCollected = trackingRecords
    .filter(r => r.payment_status === 'PAID' || r.payment_status === 'SUCCESSFUL')
    .reduce((sum, r) => sum + (r.approved_amount || r.quoted_amount || 0), 0);

  const pendingCollection = trackingRecords
    .filter(r => r.payment_status !== 'PAID' && r.payment_status !== 'SUCCESSFUL')
    .reduce((sum, r) => sum + (r.approved_amount || r.quoted_amount || 0), 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
            <Lock className="w-3.5 h-3.5" />
            <span>BDE POST-PAYMENT ADMISSIONS STATUS (READ-ONLY)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Admissions Approval Tracking
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            Read-only status tracking for post-payment leads submitted for Super Admin approval & direct credential issuance.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadData}
            className="p-3 rounded-2xl text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
            title="Refresh payment tracking records"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Security & Access Boundary Notice */}
      <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-extrabold">Post-Payment Admissions Workflow</div>
          <p className="text-amber-800 leading-relaxed text-[11px]">
            No payment links are generated or shared on this platform. After fee collection is recorded, your submitted leads are routed directly to Super Admin for credential approval and 90-day Student ID + Password issuance.
          </p>
        </div>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-xs space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Submitted Leads</span>
          <div className="text-2xl font-black text-slate-900 font-mono">{trackingRecords.length}</div>
          <div className="text-[11px] text-slate-500">Across your candidate pipeline</div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-xs space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Approved & Collected</span>
          <div className="text-2xl font-black text-emerald-600 font-mono">₹{totalCollected.toLocaleString()}</div>
          <div className="text-[11px] text-emerald-600 font-semibold">Super Admin Verified</div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-xs space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Awaiting Super Admin</span>
          <div className="text-2xl font-black text-amber-600 font-mono">₹{pendingCollection.toLocaleString()}</div>
          <div className="text-[11px] text-amber-600">Pending credential issuance</div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by student name, admission ID, or course..."
              className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
          </div>

          <div className="flex items-center gap-2">
            {(['ALL', 'PENDING', 'PAID'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab === 'ALL' ? 'All Records' : tab === 'PAID' ? 'Paid / Settled' : 'Pending Payment'}
              </button>
            ))}
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3">Admission Request ID</th>
                <th className="py-3 px-3">Student Name</th>
                <th className="py-3 px-3">Course</th>
                <th className="py-3 px-3 text-right">Quoted Fee</th>
                <th className="py-3 px-3 text-right">Approved Amount</th>
                <th className="py-3 px-3">Link Status</th>
                <th className="py-3 px-3">Payment Status</th>
                <th className="py-3 px-3">Payment Date</th>
                <th className="py-3 px-3 text-right">Share & Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 text-xs">
                    No payment tracking records matched your search query.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((item, idx) => (
                  <tr key={item.admission_request_id || idx} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-purple-700 text-[11px]">
                      {item.admission_request_id}
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-900">
                      {item.student_name}
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {item.course_title}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-slate-600">
                      ₹{item.quoted_amount?.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-purple-700">
                      ₹{item.approved_amount?.toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        item.payment_link_status === 'SUCCESSFUL' || item.payment_link_status === 'GENERATED'
                          ? 'bg-sky-50 text-sky-700 border border-sky-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {item.payment_link_status}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        item.payment_status === 'PAID' || item.payment_status === 'SUCCESSFUL'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : item.payment_status === 'FAILED'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {item.payment_status === 'PAID' || item.payment_status === 'SUCCESSFUL' ? 'PAID ✓' : item.payment_status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[11px] text-slate-500 font-mono">
                      {item.payment_date ? new Date(item.payment_date).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap space-x-1.5">
                      {item.student_phone ? (
                        <button
                          onClick={() => {
                            const clean = String(item.student_phone).replace(/\D/g, '');
                            const phoneNum = clean.length === 10 ? '91' + clean : clean;
                            const msg = `Hello ${item.student_name}! Your enrollment for ${item.course_title} is registered with DeploriX Learn and awaiting Super Admin credential approval.`;
                            openExternalUrl(`https://api.whatsapp.com/send?phone=${phoneNum}&text=${encodeURIComponent(msg)}`);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[11px] cursor-pointer inline-flex items-center gap-1"
                          title="Message student on WhatsApp"
                        >
                          <span>WhatsApp</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Logged</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
