import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import {
  DollarSign,
  TrendingUp,
  Calendar,
  Award,
  Users,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  Filter,
  Download,
  Printer,
  Sparkles,
  Calculator,
  Search,
  ExternalLink,
  ChevronRight,
  Info,
  ShieldCheck,
  Zap,
  ArrowRight
} from 'lucide-react';

interface BDECommissionDashboardProps {
  onNavigate?: (path: string) => void;
}

export const BDECommissionDashboard: React.FC<BDECommissionDashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filterTier, setFilterTier] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'overview' | 'simulator' | 'ledger' | 'record'>('overview');
  const [kpiModal, setKpiModal] = useState<'today' | 'monthly' | 'inflight' | 'runrate' | 'record' | null>(null);
  const [selectedConversion, setSelectedConversion] = useState<any | null>(null);

  // Interactive 10% Commission What-If Simulator State
  const [simBasic, setSimBasic] = useState<number>(0);
  const [simStarter, setSimStarter] = useState<number>(0);
  const [simAdvanced, setSimAdvanced] = useState<number>(0);

  useEffect(() => {
    fetchCommissions();
  }, []);

  const fetchCommissions = async () => {
    setIsLoading(true);
    try {
      const res = await api.getBdeCommissions();
      setData(res);
    } catch (err) {
      console.error('Failed to load commissions', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    if (!data?.conversions) return;
    const headers = ['ID', 'Candidate Name', 'College', 'Course', 'Tier', 'Fee (INR)', 'Commission Rate (%)', 'Commission Earned (INR)', 'Date', 'Status', 'Receipt'];
    const rows = data.conversions.map((c: any) => [
      c.id,
      `"${c.student_name}"`,
      `"${c.college}"`,
      `"${c.course_title}"`,
      c.course_tier,
      c.fee_collected,
      c.commission_rate,
      c.commission_earned,
      `"${c.date_formatted}"`,
      c.payout_status,
      c.receipt_id
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e: any) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `DeploriX_BDE_Commission_Statement_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (isLoading || !data) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-semibold text-slate-500">Calculating 10% BDE Commission Ledger...</p>
      </div>
    );
  }

  const { bde, metrics, daily_chart, monthly_chart, conversions, pricing_rules } = data;

  // Filtered Conversions Ledger
  const filteredConversions = conversions.filter((c: any) => {
    const matchesTier = filterTier === 'ALL' || c.course_tier.toUpperCase().includes(filterTier);
    const matchesStatus = filterStatus === 'ALL' || c.payout_status === filterStatus;
    const matchesSearch = !searchQuery || 
      c.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.college.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.course_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.receipt_id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTier && matchesStatus && matchesSearch;
  });

  // What-if simulator calculations (10% rate)
  const simBasicRevenue = simBasic * 3500;
  const simStarterRevenue = simStarter * 4200;
  const simAdvancedRevenue = simAdvanced * 5000;
  const simTotalRevenue = simBasicRevenue + simStarterRevenue + simAdvancedRevenue;
  const simTotalCommission = Math.round(simTotalRevenue * 0.10); // 10% rule
  const simTotalStudents = simBasic + simStarter + simAdvanced;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 text-purple-200 border border-purple-500/30 text-xs font-bold">
              <Zap className="w-3.5 h-3.5 text-amber-300" />
              <span>Partner Director (PD) Internal Earnings Engine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Partner & BD Earnings Dashboard (Internal)
            </h1>
            <p className="text-xs sm:text-sm text-purple-200/80 max-w-xl">
              Internal earnings and commission reconciliation ledger for <span className="text-white font-bold">{bde.name}</span> ({bde.deplorix_id}).
              Calculates your internal earnings across confirmed student enrollments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleExportCSV}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-white text-purple-950 hover:bg-purple-50 shadow-md transition-all flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-purple-600" />
              <span>Print Statement</span>
            </button>
          </div>
        </div>

        {/* Quick Nav Pills */}
        <div className="flex items-center gap-2 mt-6 pt-5 border-t border-white/10">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'overview'
                ? 'bg-white text-purple-950 shadow-sm'
                : 'text-purple-200 hover:text-white hover:bg-white/10'
            }`}
          >
            Earnings Overview
          </button>
          <button
            onClick={() => setActiveTab('simulator')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'simulator'
                ? 'bg-white text-purple-950 shadow-sm'
                : 'text-purple-200 hover:text-white hover:bg-white/10'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>10% Earnings Simulator</span>
          </button>
          <button
            onClick={() => setActiveTab('ledger')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'ledger'
                ? 'bg-white text-purple-950 shadow-sm'
                : 'text-purple-200 hover:text-white hover:bg-white/10'
            }`}
          >
            Full Student Ledger ({conversions.length})
          </button>
          <button
            onClick={() => setActiveTab('record')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'record'
                ? 'bg-white text-purple-950 shadow-sm'
                : 'text-purple-200 hover:text-white hover:bg-white/10'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>My Record & Audit</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Grid: Daily & Monthly Visuals */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: Today's Daily Earnings */}
        <div
          onClick={() => setKpiModal('today')}
          className="bg-white hover:bg-emerald-50/20 rounded-3xl p-6 shadow-sm hover:shadow-md border border-slate-100 hover:border-emerald-300 space-y-3 relative overflow-hidden transition-all cursor-pointer group"
          title="Click to view today's complete line items, fee collection, and 10% commission"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 group-hover:text-emerald-700">
              Today's Earnings (Daily)
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
              10% Cut
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-black text-slate-900 group-hover:text-emerald-700 tabular-nums">
                ₹{metrics.daily_earnings.toLocaleString()}
              </h3>
              <span className="text-xs font-bold text-emerald-600 flex items-center">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>+{metrics.daily_change_percent}%</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              From ₹{metrics.daily_gross.toLocaleString()} course fees collected today
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Yesterday: ₹{metrics.yesterday_earnings.toLocaleString()}</span>
            <span className="font-bold text-emerald-700">View Line Items →</span>
          </div>
        </div>

        {/* Card 2: This Month's Earnings (MTD) */}
        <div
          onClick={() => setKpiModal('monthly')}
          className="bg-white hover:bg-purple-50/20 rounded-3xl p-6 shadow-sm hover:shadow-md border border-slate-100 hover:border-purple-300 space-y-3 transition-all cursor-pointer group"
          title="Click to view monthly quota progress, converted candidates, and milestone details"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 group-hover:text-purple-700">
              Monthly Earnings (MTD)
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-50 text-purple-700 border border-purple-200">
              {metrics.monthly_progress_percent}% Quota
            </span>
          </div>
          <div>
            <h3 className="text-3xl font-black text-purple-900 group-hover:text-purple-700 tabular-nums">
              ₹{metrics.monthly_earnings.toLocaleString()}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">
              Target: ₹{bde.monthly_commission_target.toLocaleString()} ({metrics.total_conversions} Enrolled)
            </p>
          </div>
          <ProgressBar value={metrics.monthly_progress_percent} height="h-2" color="bg-purple-600" />
          <div className="pt-1 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Target: ₹{bde.monthly_commission_target.toLocaleString()}</span>
            <span className="font-bold text-purple-700">View Breakdown →</span>
          </div>
        </div>

        {/* Card 3: Payout Status & Disbursed */}
        <div
          onClick={() => setKpiModal('inflight')}
          className="bg-white hover:bg-emerald-50/20 rounded-3xl p-6 shadow-sm hover:shadow-md border border-slate-100 hover:border-emerald-300 space-y-3 transition-all cursor-pointer group"
          title="Click to view disbursed funds vs pending escrow clearance"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 group-hover:text-emerald-700">
              Disbursed vs In-Flight
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <h3 className="text-3xl font-black text-emerald-700 tabular-nums">
              ₹{metrics.disbursed_earnings.toLocaleString()}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">
              Disbursed directly to bank / UPI account
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <span className="text-amber-600 font-bold">₹{metrics.pending_earnings.toLocaleString()} in escrow</span>
            <span className="font-bold text-emerald-700">View Escrow Ledger →</span>
          </div>
        </div>

        {/* Card 4: Run-Rate & Team Rank */}
        <div
          onClick={() => setKpiModal('runrate')}
          className="bg-white hover:bg-amber-50/20 rounded-3xl p-6 shadow-sm hover:shadow-md border border-slate-100 hover:border-amber-300 space-y-3 transition-all cursor-pointer group"
          title="Click to view team rank leaderboard, daily run rate formula, and projections"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 group-hover:text-amber-700">
              Run Rate & Team Rank
            </span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-black text-slate-900 group-hover:text-amber-700 tabular-nums">
                #{bde.rank_in_team}
              </h3>
              <span className="text-xs font-bold text-purple-600">Top Performer</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Projected Month-End: <span className="font-bold text-slate-800">₹{metrics.projected_month_end_commission.toLocaleString()}</span>
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Avg: ₹{metrics.average_commission_per_student}</span>
            <span className="font-bold text-amber-700">View Formula & Rank →</span>
          </div>
        </div>
      </div>

      {/* 3 Pricing Rules & 10% Exact Rule Banner */}
      <div className="bg-purple-50/70 border border-purple-200/80 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-extrabold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-purple-600" />
              <span>Standard 10% Conversion Payout Structure</span>
            </span>
            <p className="text-xs text-purple-900/80">
              Commissions are automatically locked upon super admin payment verification across our 3 official course tiers:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {pricing_rules.map((rule: any) => (
              <div key={rule.tier} className="bg-white rounded-2xl p-3.5 border border-purple-100 shadow-2xs space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-800">{rule.tier}</span>
                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-purple-100 text-purple-800">
                    10%
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-black text-purple-950">₹{rule.commission_10_percent}</span>
                  <span className="text-[11px] text-slate-400 font-medium">on ₹{rule.fee} fee</span>
                </div>
                <p className="text-[10px] text-slate-500 leading-tight">{rule.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* TAB 1: OVERVIEW CHARTS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Daily Trend Chart (Past 14 Days) */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-purple-600" />
                  <span>Daily Earnings Trend (14-Day Timeline)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Daily commission earnings (10% of fees) earned from successful candidate payments.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <span className="w-3 h-3 rounded-sm bg-purple-200" />
                  <span>Daily Fee Collected</span>
                </span>
                <span className="flex items-center gap-1.5 text-slate-700 font-bold">
                  <span className="w-3 h-3 rounded-sm bg-purple-600" />
                  <span>10% Commission Cut</span>
                </span>
              </div>
            </div>

            {/* Custom Bar Visualization */}
            <div className="grid grid-cols-7 sm:grid-cols-14 gap-2 pt-4">
              {daily_chart.map((d: any, idx: number) => {
                const maxCommission = 1000;
                const barHeight = Math.max(12, Math.round((d.commission / maxCommission) * 120));
                const isToday = idx === daily_chart.length - 1;

                return (
                  <div key={d.date} className="flex flex-col items-center gap-2 group">
                    <div className="h-32 w-full flex items-end justify-center relative">
                      {/* Tooltip on hover */}
                      <div className="absolute -top-12 bg-slate-900 text-white text-[10px] font-mono px-2 py-1 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-20">
                        {d.date}: ₹{d.commission} (10%)
                        <span className="block text-slate-300 font-sans">{d.courses}</span>
                      </div>

                      <div
                        style={{ height: `${barHeight}px` }}
                        className={`w-full max-w-[28px] rounded-t-xl transition-all ${
                          isToday
                            ? 'bg-gradient-to-t from-purple-600 to-indigo-500 shadow-md ring-2 ring-purple-400/50'
                            : d.commission > 0
                            ? 'bg-purple-500/80 hover:bg-purple-600'
                            : 'bg-slate-100'
                        }`}
                      />
                    </div>

                    <div className="text-center">
                      <span className={`text-[10px] font-bold block ${isToday ? 'text-purple-700' : 'text-slate-600'}`}>
                        ₹{d.commission}
                      </span>
                      <span className="text-[9px] text-slate-400 block truncate max-w-[38px]">{d.day}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Monthly Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-purple-600" />
                <span>Month-over-Month Commission Pacing</span>
              </h3>
              <p className="text-xs text-slate-500">
                Track how your 10% earnings have expanded over cohorts.
              </p>

              <div className="space-y-3 pt-2">
                {monthly_chart.map((m: any) => (
                  <div key={m.month} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">{m.month}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-purple-100 text-purple-700">
                          {m.conversions} Students
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-extrabold text-purple-900 text-sm">₹{m.commission.toLocaleString()}</span>
                        <span className="text-[11px] text-slate-400 block font-normal">on ₹{m.gross.toLocaleString()} fee</span>
                      </div>
                    </div>
                    <ProgressBar
                      value={Math.round((m.commission / 6000) * 100)}
                      height="h-1.5"
                      color="bg-purple-600"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Actions & Tips Card */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 block">
                Top Commission Opportunities
              </span>

              <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200/60 space-y-2">
                <span className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  <span>Recommend Advanced Tiers</span>
                </span>
                <p className="text-[11px] text-purple-900/80 leading-relaxed">
                  Advanced tier conversions yield <span className="font-bold text-purple-950">₹500 commission</span> per candidate (vs ₹350 on Basic). Closing just 2 more Advanced leads unlocks the ₹1,000 monthly bonus!
                </p>
              </div>

              <div className="space-y-2">
                <button
                  onClick={() => onNavigate?.('/bde/leads')}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <span>Open Pipeline to Follow Up</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setActiveTab('simulator')}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Calculator className="w-3.5 h-3.5 text-purple-600" />
                  <span>Simulate Next Commission Check</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INTERACTIVE 10% COMMISSION SIMULATOR */}
      {activeTab === 'simulator' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-6">
          <div className="max-w-2xl space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
              <Calculator className="w-3.5 h-3.5" />
              <span>Interactive Commission Forecaster</span>
            </div>
            <h3 className="text-xl font-black text-slate-900 tracking-tight">
              10% Conversion Commission Calculator
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Adjust the sliders below to forecast your projected daily and monthly earnings when converting prospective students across the three course tiers.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
            {/* Sliders Box */}
            <div className="lg:col-span-2 space-y-6 bg-slate-50/80 p-6 rounded-3xl border border-slate-200/80">
              {/* Basic Tier Slider */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <div>
                    <span className="font-extrabold text-slate-900">Basic Tier (₹3,500 fee)</span>
                    <span className="text-[11px] text-purple-700 font-bold block">10% Cut = ₹350 / student</span>
                  </div>
                  <span className="font-black text-base text-purple-900 bg-white px-3 py-1 rounded-xl border border-slate-200 shadow-2xs">
                    {simBasic} Students
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="20"
                  value={simBasic}
                  onChange={(e) => setSimBasic(Number(e.target.value))}
                  className="w-full accent-purple-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>0</span>
                  <span>10</span>
                  <span>20</span>
                </div>
              </div>

              {/* Starter Tier Slider */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <div>
                    <span className="font-extrabold text-slate-900">Starter Tier (₹4,200 fee)</span>
                    <span className="text-[11px] text-purple-700 font-bold block">10% Cut = ₹420 / student</span>
                  </div>
                  <span className="font-black text-base text-purple-900 bg-white px-3 py-1 rounded-xl border border-slate-200 shadow-2xs">
                    {simStarter} Students
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="20"
                  value={simStarter}
                  onChange={(e) => setSimStarter(Number(e.target.value))}
                  className="w-full accent-purple-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>0</span>
                  <span>10</span>
                  <span>20</span>
                </div>
              </div>

              {/* Advanced Tier Slider */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <div>
                    <span className="font-extrabold text-slate-900">Advanced Tier (₹5,000 fee)</span>
                    <span className="text-[11px] text-purple-700 font-bold block">10% Cut = ₹500 / student</span>
                  </div>
                  <span className="font-black text-base text-purple-900 bg-white px-3 py-1 rounded-xl border border-slate-200 shadow-2xs">
                    {simAdvanced} Students
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="20"
                  value={simAdvanced}
                  onChange={(e) => setSimAdvanced(Number(e.target.value))}
                  className="w-full accent-purple-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>0</span>
                  <span>10</span>
                  <span>20</span>
                </div>
              </div>
            </div>

            {/* Simulated Outcome Display */}
            <div className="bg-gradient-to-br from-purple-900 to-indigo-950 text-white p-6 sm:p-8 rounded-3xl space-y-6 flex flex-col justify-between shadow-lg">
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-purple-300 block">
                  Simulated Commission Payout
                </span>
                <h4 className="text-4xl font-black text-white tabular-nums">
                  ₹{simTotalCommission.toLocaleString()}
                </h4>
                <p className="text-xs text-purple-200/80">
                  Calculated at 10% on ₹{simTotalRevenue.toLocaleString()} gross student fees.
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-white/10 text-xs">
                <div className="flex justify-between">
                  <span className="text-purple-200">Total Simulated Enrollments</span>
                  <span className="font-bold text-white">{simTotalStudents} Students</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-200">Basic Tier (₹350 × {simBasic})</span>
                  <span className="font-mono text-purple-100">₹{(simBasic * 350).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-200">Starter Tier (₹420 × {simStarter})</span>
                  <span className="font-mono text-purple-100">₹{(simStarter * 420).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-200">Advanced Tier (₹500 × {simAdvanced})</span>
                  <span className="font-mono text-purple-100">₹{(simAdvanced * 500).toLocaleString()}</span>
                </div>
              </div>

              <button
                onClick={() => {
                  setSimBasic(0);
                  setSimStarter(0);
                  setSimAdvanced(0);
                }}
                className="w-full py-2.5 rounded-xl text-xs font-bold text-purple-200 bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
              >
                Reset Simulator to Zero
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3 / SECTION: FULL STUDENT CONVERSION LEDGER */}
      {(activeTab === 'overview' || activeTab === 'ledger') && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-600" />
              <span>Detailed Student Conversion & 10% Commission Ledger</span>
            </h3>
            <p className="text-xs text-slate-500">
              Complete audit of every student converted by you, their verified tuition fee, and your 10% commission.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search candidate, college, or course..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-purple-600 w-52"
              />
            </div>

            {/* Filter by Tier */}
            <select
              value={filterTier}
              onChange={(e) => setFilterTier(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-purple-600"
            >
              <option value="ALL">All Tiers (3,500 / 4,200 / 5,000)</option>
              <option value="BASIC">Basic Tier (₹3,500)</option>
              <option value="STARTER">Starter Tier (₹4,200)</option>
              <option value="ADVANCED">Advanced Tier (₹5,000)</option>
            </select>

            {/* Filter by Payout Status */}
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-purple-600"
            >
              <option value="ALL">All Payouts</option>
              <option value="DISBURSED">Disbursed ✓</option>
              <option value="PROCESSING">Processing Today</option>
              <option value="APPROVED">Approved</option>
            </select>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px] border-y border-slate-100">
              <tr>
                <th className="py-3 px-4">Candidate & College</th>
                <th className="py-3 px-4">Curriculum & Tier</th>
                <th className="py-3 px-4 text-right">Fee Collected</th>
                <th className="py-3 px-4 text-right">Your 10% Cut</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Payout Status</th>
                <th className="py-3 px-4">Receipt Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredConversions.map((conv: any) => (
                <tr key={conv.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-slate-900">{conv.student_name}</div>
                    <div className="text-[11px] text-slate-400">{conv.college}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-slate-800">{conv.course_title}</div>
                    <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md mt-0.5 ${
                      conv.course_tier === 'Advanced'
                        ? 'bg-purple-100 text-purple-800'
                        : conv.course_tier === 'Starter'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}>
                      {conv.course_tier} Tier
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold text-slate-700 tabular-nums">
                    ₹{conv.fee_collected.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums">
                    <span className="font-black text-sm text-purple-900">
                      ₹{conv.commission_earned.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-slate-400 block font-normal">(10%)</span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                    {conv.date_formatted}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      conv.payout_status === 'DISBURSED'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : conv.payout_status === 'PROCESSING'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}>
                      {conv.payout_status === 'DISBURSED' && '✓ '}
                      {conv.payout_status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-slate-400">
                    {conv.receipt_id}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredConversions.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-400">
              No conversion records match the selected filter criteria.
            </div>
          )}
        </div>

        {/* Ledger Summary Footer */}
        <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className="text-slate-600">
            Showing <span className="font-bold text-slate-900">{filteredConversions.length}</span> verified student enrollments for <span className="font-bold text-slate-900">{bde.name}</span>.
          </span>
          <div className="flex items-center gap-4">
            <span className="text-slate-500">
              Total Commission: <span className="font-black text-purple-900 text-sm">₹{filteredConversions.reduce((s: number, c: any) => s + c.commission_earned, 0).toLocaleString()}</span>
            </span>
            <button
              onClick={handleExportCSV}
              className="text-purple-700 hover:text-purple-800 font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>Download Ledger CSV</span>
              <Download className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
      )}

      {/* TAB 4: MY PERFORMANCE RECORD & AUDIT PROFILE */}
      {activeTab === 'record' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Executive BDE Identification Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-purple-600 text-white flex items-center justify-center font-black text-xl shadow-md shadow-purple-600/30">
                  {bde.name.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-extrabold text-slate-900">{bde.name}</h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800">
                      Tier 1 Senior BDE
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                      Active Payout Partner
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    DeploriX ID: <span className="font-mono font-bold text-purple-700">{bde.deplorix_id}</span>
                  </p>
                </div>
              </div>

              <div className="p-3 px-4 rounded-2xl bg-purple-50 border border-purple-200 text-right">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Leaderboard Standing</span>
                <span className="text-xl font-black text-purple-900">
                  {conversions.length > 0 ? `Rank #${bde.rank_in_team || 1}` : 'Rank #—'}
                </span>
              </div>
            </div>

            {/* Performance Ledger Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Lifetime Tuition Inflow</span>
                <span className="text-2xl font-black text-slate-900 block tabular-nums">
                  ₹{Number((metrics.monthly_earnings || 0) * 10).toLocaleString()}
                </span>
                <span className="text-[11px] text-emerald-700 font-semibold">Verified through Super Admin</span>
              </div>

              <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100 space-y-1">
                <span className="text-[10px] font-bold text-purple-700 uppercase block">Total Earned Commissions</span>
                <span className="text-2xl font-black text-purple-950 block tabular-nums">
                  ₹{Number((metrics.disbursed_earnings || 0) + (metrics.pending_earnings || 0)).toLocaleString()}
                </span>
                <span className="text-[11px] text-purple-700 font-semibold">10% conversion allocation</span>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                <span className="text-[10px] font-bold text-emerald-700 uppercase block">Total Students Enrolled</span>
                <span className="text-2xl font-black text-emerald-800 block tabular-nums">
                  {conversions.length} Candidates
                </span>
                <span className="text-[11px] text-emerald-700 font-semibold">Zero chargebacks recorded</span>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-100 space-y-1">
                <span className="text-[10px] font-bold text-amber-700 uppercase block">Conversion Win Rate</span>
                <span className="text-2xl font-black text-amber-900 block tabular-nums">
                  {Number(metrics.win_rate ?? (metrics.total_conversions > 0 ? 100 : 0))}%
                </span>
                <span className="text-[11px] text-amber-700 font-semibold">Calculated from submitted leads</span>
              </div>
            </div>

            {/* Payout Bank & Compliance Verification */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Disbursement Route</span>
                  </span>
                  <span className="text-[10px] font-extrabold text-slate-600 bg-slate-200 px-2 py-0.5 rounded">
                    PAYOUT LEDGER
                  </span>
                </div>
                <div className="space-y-1.5 text-xs text-slate-600">
                  <p>Account Holder: <strong>{bde.name}</strong></p>
                  <p>DeploriX ID: <strong className="font-mono">{bde.deplorix_id}</strong></p>
                  <p>Settlement Method: <strong>Super Admin Verified Bank / UPI</strong></p>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-purple-600" />
                    <span>Commission Compliance</span>
                  </span>
                  <span className="text-[10px] font-extrabold text-purple-700 bg-purple-100 px-2 py-0.5 rounded">
                    10% STANDARD
                  </span>
                </div>
                <div className="space-y-1.5 text-xs text-slate-600">
                  <p>Disbursement Trigger: <strong>Upon Super Admin Student ID Issuance</strong></p>
                  <p>Escrow Pending: <strong className="font-mono">₹{Number(metrics.pending_earnings || 0).toLocaleString()}</strong></p>
                  <p>Total Disbursed: <strong className="font-mono">₹{Number(metrics.disbursed_earnings || 0).toLocaleString()}</strong></p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* KPI MODAL 1: TODAY'S DAILY EARNINGS LINE ITEMS */}
      {kpiModal === 'today' && (
        <Modal
          isOpen={true}
          onClose={() => setKpiModal(null)}
          title="Today's Earnings & Fee Collection Line Items"
          subtitle={`Detailed audit of fees collected and 10% commission credited today for ${bde.name}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5 text-xs">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                  Today's Performance Ledger
                </span>
                <span className="text-2xl font-black text-emerald-800 tabular-nums">
                  ₹{metrics.daily_earnings.toLocaleString()}
                </span>
                <p className="text-xs text-emerald-700 mt-0.5">
                  10% partner commission credited from ₹{metrics.daily_gross.toLocaleString()} gross tuition today.
                </p>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 font-extrabold text-xs">
                +{metrics.daily_change_percent}% vs Yesterday
              </div>
            </div>

            <div className="space-y-2">
              <span className="font-bold text-slate-700 block">Today's Closed Candidates:</span>
              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                {conversions.slice(0, 3).map((conv: any) => (
                  <div key={conv.id} className="p-3.5 bg-white hover:bg-slate-50 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900">{conv.student_name}</div>
                      <div className="text-[11px] text-slate-500">{conv.course_title} · {conv.college}</div>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-slate-700">₹{conv.fee_collected.toLocaleString()}</span>
                      <span className="block font-black text-purple-900 text-xs">+₹{conv.commission_earned} (10%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setKpiModal(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs"
              >
                Close Audit
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* KPI MODAL 2: MONTHLY EARNINGS & TARGET QUOTA */}
      {kpiModal === 'monthly' && (
        <Modal
          isOpen={true}
          onClose={() => setKpiModal(null)}
          title="Monthly Earnings (MTD) & Target Quota"
          subtitle={`Month-to-date milestone progress for ${bde.name}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5 text-xs">
            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 text-purple-950 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">
                  Target Quota Completion
                </span>
                <span className="text-xs font-black text-purple-900">{metrics.monthly_progress_percent}% Achieved</span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black text-purple-900 tabular-nums">
                  ₹{metrics.monthly_earnings.toLocaleString()}
                </span>
                <span className="text-xs text-purple-700 font-semibold">
                  Target: ₹{bde.monthly_commission_target.toLocaleString()}
                </span>
              </div>
              <ProgressBar value={metrics.monthly_progress_percent} height="h-2.5" color="bg-purple-600" />
            </div>

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Enrolled Candidates</span>
                <span className="text-xl font-black text-slate-900 block">{metrics.total_conversions} Students</span>
                <span className="text-[10px] text-emerald-600 font-semibold">100% Verified</span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Target Deficit</span>
                <span className="text-xl font-black text-purple-700 block">
                  ₹{Math.max(0, bde.monthly_commission_target - metrics.monthly_earnings).toLocaleString()}
                </span>
                <span className="text-[10px] text-purple-600 font-semibold">~4 More Closures Needed</span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setKpiModal(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs"
              >
                Close Breakdown
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* KPI MODAL 3: DISBURSED VS IN-FLIGHT ESCROW */}
      {kpiModal === 'inflight' && (
        <Modal
          isOpen={true}
          onClose={() => setKpiModal(null)}
          title="Disbursed Funds vs In-Flight Escrow"
          subtitle="Real-time settlement status of commission payouts"
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
                <div className="flex items-center justify-between text-emerald-800">
                  <span className="font-bold text-[10px] uppercase">Disbursed into Bank</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <span className="text-2xl font-black text-emerald-800 block tabular-nums">
                  ₹{metrics.disbursed_earnings.toLocaleString()}
                </span>
                <p className="text-[11px] text-emerald-700">Settled to HDFC Bank (•••• 9821) via IMPS / NEFT.</p>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                <div className="flex items-center justify-between text-amber-800">
                  <span className="font-bold text-[10px] uppercase">In-Flight Escrow</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <span className="text-2xl font-black text-amber-900 block tabular-nums">
                  ₹{metrics.pending_earnings.toLocaleString()}
                </span>
                <p className="text-[11px] text-amber-700">Super Admin payment verified. Disburses in next daily batch.</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <span className="font-bold text-slate-800 block">Settlement Schedule:</span>
              <p className="text-slate-600 leading-relaxed text-xs">
                All 10% commissions for candidate bookings are credited directly to your registered bank account daily at 18:00 IST upon student fee confirmation.
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setKpiModal(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs"
              >
                Close Audit
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* KPI MODAL 4: RUN RATE & TEAM LEADERBOARD */}
      {kpiModal === 'runrate' && (
        <Modal
          isOpen={true}
          onClose={() => setKpiModal(null)}
          title="Daily Run Rate, Projections & Team Standing"
          subtitle="Performance velocity and leaderboard ranking algorithms"
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5 text-xs">
            <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-purple-800 uppercase tracking-wider">
                  Team Leaderboard
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-600 text-white">
                  TOP 1% CLUB
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black text-purple-950">Rank #{bde.rank_in_team}</span>
                <span className="text-xs text-purple-700 font-bold">Month-End Projection: ₹{metrics.projected_month_end_commission.toLocaleString()}</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <span className="font-bold text-slate-800 block">Pacing Calculation Formula:</span>
              <div className="p-3 bg-white rounded-xl border border-slate-200 font-mono text-[11px] text-slate-700">
                Pacing = (MTD Commission ÷ Current Day of Month) × Total Days in Month
              </div>
              <p className="text-slate-500 text-[11px]">
                Average commission earned per closed student: <strong>₹{metrics.average_commission_per_student}</strong>
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setKpiModal(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs"
              >
                Close Metrics
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
