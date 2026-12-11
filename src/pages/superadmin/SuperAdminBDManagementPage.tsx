import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { BDEProfile } from '../../types/index.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import {
  TrendingUp,
  Users,
  Search,
  Percent,
  Sliders,
  Award,
  DollarSign,
  Clock,
  Phone,
  Mail,
  ShieldCheck,
  CheckCircle2,
  Edit,
  ArrowUpRight,
  Target,
  Sparkles
} from 'lucide-react';

export const SuperAdminBDManagementPage: React.FC = () => {
  const [bdes, setBdes] = useState<BDEProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedBde, setSelectedBde] = useState<BDEProfile | null>(null);
  const [isEditModal, setIsEditModal] = useState(false);

  // Edit fields
  const [editName, setEditName] = useState('');
  const [editTarget, setEditTarget] = useState('60000');
  const [editCommissionRate, setEditCommissionRate] = useState('10');
  const [editTargetBookings, setEditTargetBookings] = useState('15');
  const [editStatus, setEditStatus] = useState('ACTIVE');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    fetchBdes();
  }, []);

  const fetchBdes = async () => {
    setIsLoading(true);
    try {
      const data = await api.getBdeManagementList();
      setBdes(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenEdit = (bde: BDEProfile) => {
    setSelectedBde(bde);
    setEditName(bde.name);
    setEditTarget(String(bde.monthly_target || 60000));
    setEditCommissionRate(String(bde.commission_rate || 10));
    setEditTargetBookings(String(bde.target_bookings || 15));
    setEditStatus(bde.status || 'ACTIVE');
    setIsEditModal(true);
    setSaveSuccess(false);
  };

  const handleSaveBde = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBde) return;

    setIsSaving(true);
    try {
      await api.updateBdeDetails(selectedBde.user_id, {
        name: editName,
        monthly_target: Number(editTarget),
        commission_rate: Number(editCommissionRate),
        target_bookings: Number(editTargetBookings),
        status: editStatus,
      });
      setSaveSuccess(true);
      setTimeout(() => {
        setIsEditModal(false);
        setSaveSuccess(false);
      }, 1500);
      await fetchBdes();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const totalRevenueBrought = bdes.reduce((acc, b) => acc + (b.current_revenue || 0), 0);
  const totalCommissionDisbursed = bdes.reduce(
    (acc, b) => acc + Math.round((b.current_revenue || 0) * ((b.commission_rate || 10) / 100)),
    0
  );
  const totalConversions = bdes.reduce((acc, b) => acc + (b.conversions_count || 0), 0);

  if (isLoading) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-semibold text-slate-500">Loading business development executive roster...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header Card */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Executive Performance & Commission Governance</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Business Development Executive (BDE) HQ
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Super Admin monitoring of BDE attendance, targets, 10% commission calculations, and conversion metrics.
          </p>
        </div>

        <div className="p-4 px-6 rounded-2xl bg-purple-50/80 border border-purple-200/60 text-right">
          <span className="text-[10px] font-bold text-purple-800 uppercase block">Total Admissions Bookings</span>
          <span className="text-2xl font-black text-purple-700 tabular-nums">
            {totalConversions} Closed Deals
          </span>
        </div>
      </div>

      {/* Global BDE Overview KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1">
          <span className="text-xs font-semibold text-slate-500 block">Total Revenue Brought In</span>
          <span className="text-2xl font-black text-slate-900 block tabular-nums">
            ₹{totalRevenueBrought.toLocaleString()}
          </span>
          <span className="text-[11px] font-bold text-emerald-700">From 5 official course streams</span>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm border border-purple-100 bg-purple-50/30 space-y-1">
          <span className="text-xs font-semibold text-purple-900 block">10% BD Commissions Earned</span>
          <span className="text-2xl font-black text-purple-700 block tabular-nums">
            ₹{totalCommissionDisbursed.toLocaleString()}
          </span>
          <span className="text-[11px] text-purple-600 font-bold">Strict 10% per student booking</span>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1">
          <span className="text-xs font-semibold text-slate-500 block">Active BDE Roster</span>
          <span className="text-2xl font-black text-blue-700 block tabular-nums">
            {bdes.length} Executives
          </span>
          <span className="text-[11px] text-slate-500 font-medium">100% attendance logged today</span>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1">
          <span className="text-xs font-semibold text-slate-500 block">Average Conversion Rate</span>
          <span className="text-2xl font-black text-emerald-700 block tabular-nums">
            34.8%
          </span>
          <span className="text-[11px] text-emerald-700 font-bold">High intent inbound inquiries</span>
        </div>
      </div>

      {/* BDE Cards Directory */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Assigned Business Development Executives</h3>
          <span className="text-xs text-slate-400">Click "Modify Settings" on any BD to adjust parameters</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {bdes.map((bde) => {
            const commissionAmount = Math.round((bde.current_revenue || 0) * ((bde.commission_rate || 10) / 100));
            const targetPct = bde.monthly_target > 0 ? Math.min(100, Math.round(((bde.current_revenue || 0) / bde.monthly_target) * 100)) : 80;

            return (
              <div
                key={bde.id}
                className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4 hover:border-purple-200 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-blue-600 text-white font-black text-lg flex items-center justify-center shadow-xs">
                      {bde.name.charAt(0)}
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900">{bde.name}</h4>
                      <span className="font-mono text-[10px] text-purple-700 font-semibold block">
                        {bde.deplorix_id}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                      {bde.status || 'ACTIVE'}
                    </span>
                    <button
                      onClick={() => handleOpenEdit(bde)}
                      className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-purple-700 transition-colors cursor-pointer"
                      title="Edit BD Targets & Details"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Target Progress Bar */}
                <div className="space-y-1.5 pt-1 text-xs">
                  <div className="flex justify-between text-[11px] text-slate-600">
                    <span className="font-semibold">Monthly Inflow Target Progress</span>
                    <span className="font-black text-slate-900 tabular-nums">
                      ₹{(bde.current_revenue || 0).toLocaleString()} / ₹{(bde.monthly_target || 60000).toLocaleString()} ({targetPct}%)
                    </span>
                  </div>
                  <ProgressBar value={targetPct} height="h-2" color={targetPct >= 100 ? 'bg-emerald-600' : 'bg-purple-600'} />
                </div>

                {/* Performance Metrics Grid */}
                <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1">
                  <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-semibold">Conversions</span>
                    <span className="text-sm font-black text-slate-900">{bde.conversions_count} Closed</span>
                  </div>

                  <div className="p-2.5 rounded-2xl bg-purple-50/60 border border-purple-100">
                    <span className="text-[10px] text-purple-700 block font-semibold">10% Commission</span>
                    <span className="text-sm font-black text-purple-700">₹{commissionAmount.toLocaleString()}</span>
                  </div>

                  <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-semibold">Today's Login</span>
                    <span className="text-sm font-black text-emerald-700">{bde.active_hours_today || 7.5}h Active</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-slate-500 flex items-center gap-1 font-medium">
                    <Target className="w-3.5 h-3.5 text-purple-600" />
                    Target: <span className="font-bold text-slate-800">{bde.target_bookings || 15} Bookings</span>
                  </span>

                  <button
                    onClick={() => handleOpenEdit(bde)}
                    className="px-3.5 py-1.5 rounded-xl font-bold text-[11px] text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors cursor-pointer"
                  >
                    Modify Settings
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* EDIT BDE MODAL */}
      {selectedBde && (
        <Modal
          isOpen={isEditModal}
          onClose={() => setIsEditModal(false)}
          title={`Manage BDE: ${selectedBde.name}`}
          subtitle={`Configure monthly revenue target, commission rate, and active status for ${selectedBde.deplorix_id}.`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveBde} className="space-y-4 text-xs">
            {saveSuccess && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>BDE parameters saved successfully!</span>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Executive Full Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Revenue (₹)</label>
                <input
                  type="number"
                  value={editTarget}
                  onChange={(e) => setEditTarget(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white text-xs font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Bookings</label>
                <input
                  type="number"
                  value={editTargetBookings}
                  onChange={(e) => setEditTargetBookings(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Commission Rate (%)</label>
                <div className="flex items-center">
                  <input
                    type="number"
                    value={editCommissionRate}
                    onChange={(e) => setEditCommissionRate(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-l-xl focus:bg-white text-xs font-bold"
                  />
                  <span className="px-3 py-2 bg-slate-100 text-slate-600 rounded-r-xl border border-l-0 border-slate-200 font-bold">
                    %
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white text-xs font-semibold"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="ON_LEAVE">ON_LEAVE</option>
                  <option value="PROBATION">PROBATION</option>
                </select>
              </div>
            </div>

            <div className="p-3 bg-purple-50 rounded-2xl border border-purple-100 text-[11px] text-purple-900 leading-relaxed">
              <span className="font-bold block">10% Commission Rule Note:</span>
              On a ₹4,000 admission fee, {editCommissionRate}% allocates ₹{Math.round(4000 * (Number(editCommissionRate) / 100))} directly into {editName}'s payout ledger.
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsEditModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl cursor-pointer shadow-xs disabled:opacity-50"
              >
                {isSaving ? 'Updating...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
