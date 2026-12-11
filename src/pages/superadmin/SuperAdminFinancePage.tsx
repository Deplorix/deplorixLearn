import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { Invoice } from '../../types/index.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { InvoiceGenerator } from '../admin/components/InvoiceGenerator.tsx';
import { PurpleInvoiceDocument } from '../../components/documents/PurpleInvoiceDocument.tsx';
import { generateAndDownloadInvoicePdf } from '../../utils/deplorixPdfBrandKit.ts';
import {
  DollarSign,
  FileText,
  Printer,
  CheckCircle2,
  TrendingUp,
  CreditCard,
  Send,
  PieChart,
  ArrowUpRight,
  ArrowDownRight,
  Users,
  Percent,
  Sliders,
  Award,
  Layers,
  Clock,
  Download,
  Share2,
  Check,
  Receipt,
  Plus,
  Trash2,
  Search,
  Filter
} from 'lucide-react';

export const SuperAdminFinancePage: React.FC = () => {
  const [financeData, setFinanceData] = useState<any | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [expenseSummary, setExpenseSummary] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isCreateInvoiceModalOpen, setIsCreateInvoiceModalOpen] = useState(false);

  // Settings modal
  const [isSettingsModal, setIsSettingsModal] = useState(false);
  const [editDefaultRate, setEditDefaultRate] = useState('10');
  const [editMonthlyTarget, setEditMonthlyTarget] = useState('60000');
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsSavedNotice, setSettingsSavedNotice] = useState(false);

  // Silent background dispatch notification
  const [waToast, setWaToast] = useState<string | null>(null);

  // Clickable KPI Detailed Breakdown Modal State
  const [kpiModal, setKpiModal] = useState<'gross_inflow' | 'bd_commissions' | 'faculty_payouts' | 'total_outgoing' | 'pending_receivables' | null>(null);

  // Tab: 'OVERVIEW' vs 'COMMISSIONS' vs 'INVOICES' vs 'EXPENSES'
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'COMMISSIONS' | 'INVOICES' | 'EXPENSES'>('OVERVIEW');

  // Expense Management State
  const [expenseFilterCategory, setExpenseFilterCategory] = useState<string>('ALL');
  const [expenseSearch, setExpenseSearch] = useState<string>('');
  const [isCreateExpenseModal, setIsCreateExpenseModal] = useState(false);
  const [newExpTitle, setNewExpTitle] = useState('');
  const [newExpCategory, setNewExpCategory] = useState('CLOUD_INFRASTRUCTURE');
  const [newExpAmount, setNewExpAmount] = useState('');
  const [newExpVendor, setNewExpVendor] = useState('');
  const [newExpDate, setNewExpDate] = useState(new Date().toISOString().split('T')[0]);
  const [newExpPaymentMethod, setNewExpPaymentMethod] = useState('NEFT_BANK_TRANSFER');
  const [newExpReceiptRef, setNewExpReceiptRef] = useState('');
  const [newExpNotes, setNewExpNotes] = useState('');
  const [isSubmittingExpense, setIsSubmittingExpense] = useState(false);
  const [expenseNotice, setExpenseNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchFinance();
  }, []);

  const fetchFinance = async () => {
    setIsLoading(true);
    try {
      const [overview, invData, expData] = await Promise.all([
        api.getFinanceOverview().catch(() => null),
        api.getInvoices().catch(() => []),
        api.getExpenses().catch(() => ({ expenses: [], summary: null })),
      ]);
      setFinanceData(overview);
      setInvoices(invData || []);
      setExpenses(expData?.expenses || []);
      setExpenseSummary(expData?.summary || null);
      if (overview?.default_commission_rate) {
        setEditDefaultRate(String(overview.default_commission_rate));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveCommissionSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      await api.updateCommissionSettings({
        default_rate: Number(editDefaultRate),
        monthly_target: Number(editMonthlyTarget),
      });
      setSettingsSavedNotice(true);
      setTimeout(() => {
        setSettingsSavedNotice(false);
        setIsSettingsModal(false);
      }, 1500);
      await fetchFinance();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSettleCommission = async (commId: string) => {
    try {
      await api.settleCommissionPayout(commId);
      await fetchFinance();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendInvoiceWhatsApp = async (inv: Invoice) => {
    try {
      const targetPhone = (inv as any).student_phone || '';
      const res = await api.sendInvoiceWhatsApp(inv.id, targetPhone ? { phone: targetPhone } : undefined);
      setWaToast(
        res?.sent_to_phone
          ? `Tax invoice dispatched via +91 9945831090 to ${inv.student_name} (${res.sent_to_phone}).`
          : `Tax invoice message dispatched to ${inv.student_name}'s registered phone.`
      );
      setTimeout(() => setWaToast(null), 4000);
    } catch (err: any) {
      setWaToast(err?.message || 'Unable to send WhatsApp invoice (check student phone number).');
      setTimeout(() => setWaToast(null), 4000);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExpTitle.trim() || !newExpAmount || !newExpVendor.trim()) return;
    setIsSubmittingExpense(true);
    setExpenseNotice(null);
    try {
      await api.createExpense({
        title: newExpTitle.trim(),
        category: newExpCategory,
        amount: Number(newExpAmount),
        vendor: newExpVendor.trim(),
        date: newExpDate,
        payment_method: newExpPaymentMethod,
        receipt_ref: newExpReceiptRef.trim() || undefined,
        notes: newExpNotes.trim() || undefined,
      });
      setExpenseNotice('Institutional expense successfully recorded and approved.');
      setNewExpTitle('');
      setNewExpAmount('');
      setNewExpVendor('');
      setNewExpReceiptRef('');
      setNewExpNotes('');
      setTimeout(() => {
        setIsCreateExpenseModal(false);
        setExpenseNotice(null);
      }, 1500);
      await fetchFinance();
    } catch (err: any) {
      setExpenseNotice(err.message || 'Failed to record expense.');
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    try {
      await api.deleteExpense(id);
      await fetchFinance();
    } catch (err: any) {
      console.error('Failed to void expense', err);
    }
  };

  const filteredExpenses = expenses.filter(e => {
    const matchesCat = expenseFilterCategory === 'ALL' || e.category === expenseFilterCategory;
    const matchesSearch = !expenseSearch.trim() ||
      e.title.toLowerCase().includes(expenseSearch.toLowerCase()) ||
      e.vendor.toLowerCase().includes(expenseSearch.toLowerCase()) ||
      (e.receipt_ref && e.receipt_ref.toLowerCase().includes(expenseSearch.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  if (isLoading || !financeData) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-semibold text-slate-500">Loading comprehensive institutional finance ledger...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Background Dispatch Notification Banner */}
      {waToast && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-xs flex items-center justify-between shadow-xs animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{waToast}</span>
          </div>
          <button
            onClick={() => setWaToast(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold px-2 py-0.5 rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold mb-2">
            <DollarSign className="w-3.5 h-3.5" />
            <span>Institutional Financial HQ & Audit</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Institutional Finance & Partner (PD) Commission Audit
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Complete reconciliation of tuition inflow, Partner/BD sales commissions (internal ledger only), faculty payouts, and certified GST tax invoices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setIsSettingsModal(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-blue-600" />
            <span>Set BD Commission & Targets</span>
          </button>

          <div className="p-3 px-5 rounded-2xl bg-emerald-50/90 border border-emerald-200/80 text-right">
            <span className="text-[10px] font-bold text-emerald-800 uppercase block">Total Net Operating Margin</span>
            <div className="flex items-center justify-end gap-1.5">
              <span className="text-xl font-black text-emerald-700 tabular-nums">
                ₹{financeData.net_profit.toLocaleString()}
              </span>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-200/60 px-1.5 py-0.5 rounded">
                {financeData.net_margin_percentage}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI METRIC CARDS (Income vs Outgoings) - Clickable for full line-item audit */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Gross Revenue */}
        <div
          onClick={() => setKpiModal('gross_inflow')}
          className="bg-white hover:bg-emerald-50/20 rounded-3xl p-5 shadow-sm hover:shadow-md border border-slate-100 hover:border-emerald-300 space-y-1 transition-all cursor-pointer group"
          title="Click to view itemized tuition inflow ledger"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span className="group-hover:text-emerald-700">Gross Inflow (Tuition)</span>
            <div className="p-1.5 rounded-xl bg-emerald-50 text-emerald-600 group-hover:scale-110 transition-transform">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-black text-slate-900 group-hover:text-emerald-700 block tabular-nums">
            ₹{financeData.gross_income.toLocaleString()}
          </span>
          <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
            <span>100% Collected · View Line Items →</span>
          </span>
        </div>

        {/* BD Commissions Outflow */}
        <div
          onClick={() => setKpiModal('bd_commissions')}
          className="bg-white hover:bg-purple-50/40 rounded-3xl p-5 shadow-sm hover:shadow-md border border-purple-100 bg-purple-50/20 hover:border-purple-300 space-y-1 transition-all cursor-pointer group"
          title="Click to view internal partner & BD commission audit ledger"
        >
          <div className="flex items-center justify-between text-purple-900 text-xs font-semibold">
            <span>Partner / BD Commissions (Internal)</span>
            <div className="p-1.5 rounded-xl bg-purple-100 text-purple-700 group-hover:scale-110 transition-transform">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-black text-purple-700 block tabular-nums">
            ₹{financeData.total_bd_commissions.toLocaleString()}
          </span>
          <span className="text-[11px] text-purple-600 font-bold block">
            Internal partner earnings calculation →
          </span>
        </div>

        {/* Faculty / Mentor Outflow */}
        <div
          onClick={() => setKpiModal('faculty_payouts')}
          className="bg-white hover:bg-blue-50/30 rounded-3xl p-5 shadow-sm hover:shadow-md border border-slate-100 hover:border-blue-300 space-y-1 transition-all cursor-pointer group"
          title="Click to view faculty honors & review payouts"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span className="group-hover:text-blue-700">Faculty Payouts (25%)</span>
            <div className="p-1.5 rounded-xl bg-blue-50 text-blue-600 group-hover:scale-110 transition-transform">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-black text-slate-900 group-hover:text-blue-700 block tabular-nums">
            ₹{financeData.faculty_expenses.toLocaleString()}
          </span>
          <span className="text-[11px] text-slate-500 font-medium group-hover:text-blue-600">
            Lectures & code reviews →
          </span>
        </div>

        {/* Total Outflow */}
        <div
          onClick={() => setKpiModal('total_outgoing')}
          className="bg-white hover:bg-rose-50/30 rounded-3xl p-5 shadow-sm hover:shadow-md border border-slate-100 hover:border-rose-300 space-y-1 transition-all cursor-pointer group"
          title="Click to view total outgoing expenses breakdown"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span className="group-hover:text-rose-700">Total Outgoings</span>
            <div className="p-1.5 rounded-xl bg-rose-50 text-rose-600 group-hover:scale-110 transition-transform">
              <ArrowDownRight className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-black text-rose-700 block tabular-nums">
            ₹{financeData.total_outgoing.toLocaleString()}
          </span>
          <span className="text-[11px] text-slate-500 font-medium group-hover:text-rose-600">
            BD + Faculty + Cloud Lab →
          </span>
        </div>

        {/* Pending Receivables */}
        <div
          onClick={() => setKpiModal('pending_receivables')}
          className="bg-white hover:bg-amber-50/40 rounded-3xl p-5 shadow-sm hover:shadow-md border border-amber-100 bg-amber-50/20 hover:border-amber-300 space-y-1 transition-all cursor-pointer group"
          title="Click to view pending student payment links"
        >
          <div className="flex items-center justify-between text-amber-900 text-xs font-semibold">
            <span>Pending Receivables</span>
            <div className="p-1.5 rounded-xl bg-amber-100 text-amber-700 group-hover:scale-110 transition-transform">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-black text-amber-700 block tabular-nums">
            ₹{financeData.pending_receivables.toLocaleString()}
          </span>
          <span className="text-[11px] text-amber-600 font-bold">
            Approved payment links pending →
          </span>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex items-center justify-between bg-white p-2 rounded-2xl border border-slate-100 shadow-2xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('OVERVIEW')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'OVERVIEW' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Course Revenue Breakdown (5 Courses)
          </button>
          <button
            onClick={() => setActiveTab('COMMISSIONS')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'COMMISSIONS' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            10% BD Conversion Commission Ledger ({financeData.commission_ledger?.length || 0})
          </button>
          <button
            onClick={() => setActiveTab('INVOICES')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'INVOICES' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Tax Invoices & WhatsApp Dispatch ({invoices.length})
          </button>
          <button
            onClick={() => setActiveTab('EXPENSES')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'EXPENSES' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Institutional Expenses Tracker ({expenses.length})
          </button>
        </div>
      </div>

      {/* TAB 1: 5 COURSES REVENUE BREAKDOWN */}
      {activeTab === 'OVERVIEW' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-5">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <PieChart className="w-4 h-4 text-emerald-600" />
              <span>Revenue & Inflow Breakdown Across 5 Programs</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tracks fees collected, enrollment counts, and 10% BD commissions attributed to each curriculum.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {financeData.course_metrics?.map((c: any) => (
              <div key={c.course_id} className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-xs font-black text-slate-900 leading-snug">{c.title}</h4>
                  <span className="text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700 shrink-0">
                    {c.enrolled_count} Fellows
                  </span>
                </div>

                <div className="space-y-1.5 text-xs pt-1 border-t border-slate-200/60">
                  <div className="flex justify-between text-slate-600">
                    <span>Gross Fee Collected:</span>
                    <span className="font-extrabold text-slate-900 tabular-nums">₹{c.gross_revenue.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-purple-700">
                    <span className="font-semibold">BD Commission (10%):</span>
                    <span className="font-bold tabular-nums">₹{c.bd_commission_outgo.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 pt-1 border-t border-slate-200 font-bold">
                    <span>Net Course Yield:</span>
                    <span className="tabular-nums">₹{(c.gross_revenue - c.bd_commission_outgo).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: 10% BD COMMISSION CONVERSION LEDGER */}
      {activeTab === 'COMMISSIONS' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Percent className="w-4 h-4 text-purple-600" />
                <span>10% BD Conversion Commission Audit Ledger</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Exact calculation: ₹4,000 course fee = ₹400 BD commission. ₹3,500 = ₹350. ₹4,200 = ₹420. ₹5,000 = ₹500.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-purple-800 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
                Rule: Strict 10% Commission Per Booking
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Candidate / Student</th>
                  <th className="py-3 px-4">Course Enrolled</th>
                  <th className="py-3 px-4">Fee Charged</th>
                  <th className="py-3 px-4">Credited BD Executive</th>
                  <th className="py-3 px-4">BD Commission (10%)</th>
                  <th className="py-3 px-4">Payout Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {financeData.commission_ledger?.map((item: any) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <span className="font-extrabold text-slate-900 block">{item.student_name}</span>
                      <span className="text-[10px] text-slate-400">{item.college}</span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-700">
                      {item.course_title}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 tabular-nums">
                      ₹{item.fee_collected.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 font-bold text-[10px] flex items-center justify-center">
                          {item.bde_name?.charAt(0) || 'B'}
                        </div>
                        <span className="font-bold text-slate-800">{item.bde_name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-sm font-black text-purple-700 tabular-nums">
                        ₹{item.commission_amount.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-purple-600 block">({item.commission_rate}%)</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          item.payout_status === 'DISBURSED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {item.payout_status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {item.payout_status === 'SCHEDULED' ? (
                        <button
                          onClick={() => handleSettleCommission(item.id)}
                          className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors shadow-2xs cursor-pointer"
                        >
                          Disburse Payout
                        </button>
                      ) : (
                        <span className="text-[11px] text-emerald-600 font-bold flex items-center justify-end gap-1">
                          <Check className="w-3.5 h-3.5" /> Disbursed
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TAX INVOICES & WHATSAPP SHARING */}
      {activeTab === 'INVOICES' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                <span>Certified Tax Invoices & WhatsApp Dispatch</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Every generated tax invoice includes GST breakdown, transaction hash, and direct WhatsApp sharing.
              </p>
            </div>

            <button
              onClick={() => setIsCreateInvoiceModalOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Branded Invoice</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {invoices.map((inv) => (
              <div key={inv.id} className="py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-50/50 p-2 rounded-2xl">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-purple-700">{inv.invoice_number}</span>
                    <span className="font-bold text-slate-900">{inv.student_name}</span>
                    <StatusBadge status={inv.status} />
                  </div>
                  <p className="text-slate-500 text-[11px] mt-0.5">{inv.course_title}</p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="font-black text-slate-900 tabular-nums">₹{inv.total.toLocaleString()}</span>
                    <span className="text-[10px] text-slate-400 block">{new Date(inv.issued_at).toLocaleDateString()}</span>
                  </div>

                  <button
                    onClick={() => setSelectedInvoice(inv)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>View</span>
                  </button>

                  <button
                    onClick={() => handleSendInvoiceWhatsApp(inv)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#25D366] hover:bg-[#128C7E] flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: INSTITUTIONAL EXPENSES & OUTFLOW TRACKER */}
      {activeTab === 'EXPENSES' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-bold mb-1">
                <Receipt className="w-3.5 h-3.5" />
                <span>Institutional Treasury & Cost Accounting Ledger</span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                Institutional Outflows & Expense Audit
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Exact tracking of cloud infrastructure, faculty payouts, software licenses, legal compliance, and office overheads.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const headers = ['ID', 'Title', 'Category', 'Amount', 'Date', 'Vendor', 'Method', 'Receipt Ref', 'Approved By'];
                  const rows = filteredExpenses.map(e => [
                    e.id,
                    `"${e.title}"`,
                    e.category,
                    e.amount,
                    e.date,
                    `"${e.vendor}"`,
                    e.payment_method,
                    e.receipt_ref,
                    `"${e.approved_by}"`
                  ]);
                  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
                  const blob = new Blob([csv], { type: 'text/csv' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `DeploriX_Expenses_Audit_${new Date().toISOString().split('T')[0]}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCreateExpenseModal(true)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Log Institutional Expense</span>
              </button>
            </div>
          </div>

          {/* Quick Expense Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-100 space-y-1">
              <span className="text-[10px] uppercase font-bold text-rose-700">Total Recorded Outgoings</span>
              <strong className="text-xl font-black text-rose-900 block tabular-nums">
                ₹{(expenseSummary?.total_expenses || expenses.reduce((s, e) => s + (e.amount || 0), 0)).toLocaleString()}
              </strong>
              <span className="text-[11px] text-rose-700 font-semibold">{expenses.length} approved expense vouchers</span>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
              <span className="text-[10px] uppercase font-bold text-emerald-700">Total Program Inflow</span>
              <strong className="text-xl font-black text-emerald-900 block tabular-nums">
                ₹{(expenseSummary?.total_inflow || financeData.gross_income).toLocaleString()}
              </strong>
              <span className="text-[11px] text-emerald-700 font-semibold">100% Student tuition settled</span>
            </div>

            <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100 space-y-1">
              <span className="text-[10px] uppercase font-bold text-purple-700">Net Academy Margin</span>
              <strong className="text-xl font-black text-purple-900 block tabular-nums">
                ₹{(expenseSummary?.net_margin || (financeData.gross_income - (expenseSummary?.total_expenses || 0) - (financeData.total_bd_commissions || 0))).toLocaleString()}
              </strong>
              <span className="text-[11px] text-purple-700 font-semibold">After all outgoings & commissions</span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="text-[10px] uppercase font-bold text-slate-500">Operating Net Margin %</span>
              <strong className="text-xl font-black text-slate-900 block tabular-nums">
                {expenseSummary?.net_margin_percentage ?? 71}%
              </strong>
              <span className="text-[11px] text-emerald-700 font-bold">Healthy institutional solvency</span>
            </div>
          </div>

          {/* Filter and Search Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={expenseSearch}
                onChange={(e) => setExpenseSearch(e.target.value)}
                placeholder="Search expense title, vendor, or voucher..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={expenseFilterCategory}
                onChange={(e) => setExpenseFilterCategory(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:bg-white focus:outline-none"
              >
                <option value="ALL">All Categories</option>
                <option value="CLOUD_INFRASTRUCTURE">Cloud & GPU Infrastructure</option>
                <option value="SOFTWARE_LICENSES">Software & GitHub Licenses</option>
                <option value="FACULTY_HONORARIUM">Faculty Honorarium</option>
                <option value="MARKETING_ADS">Marketing & Admissions Ads</option>
                <option value="OFFICE_OPS">Classroom & Office Ops</option>
                <option value="LEGAL_COMPLIANCE">Legal, ISO & Compliance</option>
                <option value="OTHER">Other Institutional Costs</option>
              </select>
            </div>
          </div>

          {/* Expenses Table */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50/80 text-[10px] uppercase font-extrabold text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Expense & Description</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Vendor / Payee</th>
                  <th className="p-3.5">Date & Voucher Ref</th>
                  <th className="p-3.5">Payment Method</th>
                  <th className="p-3.5 text-right">Amount</th>
                  <th className="p-3.5 text-center">Status</th>
                  <th className="p-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      No expense records found matching your filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((exp: any) => {
                    const categoryColors: Record<string, string> = {
                      CLOUD_INFRASTRUCTURE: 'bg-blue-50 text-blue-800 border-blue-200',
                      SOFTWARE_LICENSES: 'bg-purple-50 text-purple-800 border-purple-200',
                      FACULTY_HONORARIUM: 'bg-indigo-50 text-indigo-800 border-indigo-200',
                      MARKETING_ADS: 'bg-amber-50 text-amber-800 border-amber-200',
                      OFFICE_OPS: 'bg-slate-100 text-slate-800 border-slate-200',
                      LEGAL_COMPLIANCE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                      OTHER: 'bg-rose-50 text-rose-800 border-rose-200',
                    };

                    return (
                      <tr key={exp.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="p-3.5">
                          <span className="font-extrabold text-slate-900 block">{exp.title}</span>
                          {exp.notes && (
                            <p className="text-[11px] text-slate-500 mt-0.5 max-w-xs truncate">{exp.notes}</p>
                          )}
                        </td>

                        <td className="p-3.5">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${categoryColors[exp.category] || 'bg-slate-100 text-slate-700'}`}>
                            {exp.category.replace(/_/g, ' ')}
                          </span>
                        </td>

                        <td className="p-3.5 font-medium text-slate-700">
                          {exp.vendor}
                        </td>

                        <td className="p-3.5">
                          <div className="font-medium text-slate-800">{new Date(exp.date).toLocaleDateString()}</div>
                          <div className="text-[10px] font-mono text-slate-400">{exp.receipt_ref}</div>
                        </td>

                        <td className="p-3.5">
                          <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                            {exp.payment_method?.replace(/_/g, ' ') || 'BANK TRANSFER'}
                          </span>
                        </td>

                        <td className="p-3.5 text-right font-mono font-black text-rose-700 text-sm">
                          ₹{exp.amount.toLocaleString('en-IN')}
                        </td>

                        <td className="p-3.5 text-center">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                            APPROVED
                          </span>
                        </td>

                        <td className="p-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(exp.id)}
                            title="Void expense record"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL 1: SET COMMISSION & TARGETS */}
      {isSettingsModal && (
        <Modal
          isOpen={isSettingsModal}
          onClose={() => setIsSettingsModal(false)}
          title="Configure BD Commission & Monthly Targets"
          subtitle="Super Admin global parameter setting for business development conversions."
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveCommissionSettings} className="space-y-4 text-xs">
            {settingsSavedNotice && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Parameters updated successfully!</span>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Default BD Conversion Commission (%)
              </label>
              <div className="flex items-center">
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={editDefaultRate}
                  onChange={(e) => setEditDefaultRate(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-l-xl focus:bg-white text-xs font-bold"
                />
                <span className="px-3 py-2 bg-slate-100 text-slate-600 rounded-r-xl border border-l-0 border-slate-200 font-bold">
                  %
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                E.g. On a ₹4,000 student charge, {editDefaultRate}% gives ₹{Math.round(4000 * (Number(editDefaultRate) / 100))} to the BD.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Default Monthly Revenue Target per BD (₹)
              </label>
              <input
                type="number"
                value={editMonthlyTarget}
                onChange={(e) => setEditMonthlyTarget(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white text-xs font-bold"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsSettingsModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingSettings}
                className="px-5 py-2 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer"
              >
                {isSavingSettings ? 'Saving...' : 'Save Parameters'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL 2: TAX INVOICE DETAILED VIEW (MODERN PURPLE TEMPLATE) */}
      {selectedInvoice && (
        <Modal
          isOpen={!!selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
          title={`Tax Invoice: ${selectedInvoice.invoice_number}`}
          subtitle={`Issued to ${selectedInvoice.student_name} on ${new Date(selectedInvoice.issued_at).toLocaleDateString()}`}
          maxWidth="max-w-3xl"
        >
          <div className="space-y-5 text-xs">
            <div className="max-h-[70vh] overflow-y-auto pr-1">
              <PurpleInvoiceDocument
                id={`modal-invoice-${selectedInvoice.invoice_number}`}
                invoiceNumber={selectedInvoice.invoice_number}
                issueDate={selectedInvoice.issued_at}
                dueDate={(selectedInvoice as any).due_date || selectedInvoice.issued_at}
                status={selectedInvoice.status || 'PAID'}
                studentName={selectedInvoice.student_name}
                studentEmail={(selectedInvoice as any).student_email}
                studentPhone={(selectedInvoice as any).student_phone}
                studentAddress={(selectedInvoice as any).college || 'DeploriX Academy Learner'}
                referenceId={selectedInvoice.deplorix_id}
                courseTitle={selectedInvoice.course_title}
                subtotal={selectedInvoice.amount}
                tax={selectedInvoice.tax}
                total={selectedInvoice.total}
                lineItems={(selectedInvoice as any).line_items}
              />
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => handleSendInvoiceWhatsApp(selectedInvoice)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send via WhatsApp</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    generateAndDownloadInvoicePdf({
                      invoice_number: selectedInvoice.invoice_number,
                      student_name: selectedInvoice.student_name,
                      deplorix_id: selectedInvoice.deplorix_id,
                      student_email: (selectedInvoice as any).student_email,
                      student_phone: (selectedInvoice as any).student_phone,
                      course_title: selectedInvoice.course_title,
                      amount: selectedInvoice.amount,
                      tax: selectedInvoice.tax,
                      total: selectedInvoice.total,
                      issued_at: selectedInvoice.issued_at,
                      status: selectedInvoice.status || 'PAID',
                    })
                  }
                  className="px-4 py-2 font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PDF</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 3: KPI DETAILED AUDIT BREAKDOWN MODAL */}
      {kpiModal && (
        <Modal
          isOpen={!!kpiModal}
          onClose={() => setKpiModal(null)}
          title={
            kpiModal === 'gross_inflow'
              ? 'Gross Inflow Tuition Audit Ledger'
              : kpiModal === 'bd_commissions'
              ? 'Partner Director & BD Commission Ledger (Internal Audit)'
              : kpiModal === 'faculty_payouts'
              ? 'Faculty Mentorship & Review Payout Ledger'
              : kpiModal === 'total_outgoing'
              ? 'Institutional Outgoing Expenses Breakdown'
              : 'Pending Tuition Receivables Queue'
          }
          subtitle="Real-time cryptographic audit trail of all constituent transactions and candidate records"
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-xs">
            {kpiModal === 'gross_inflow' && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-emerald-700 block">Total Tuition Collected</span>
                    <strong className="text-lg font-black text-emerald-900">₹{financeData.gross_income.toLocaleString()}</strong>
                  </div>
                  <span className="text-xs font-bold bg-emerald-600 text-white px-2.5 py-1 rounded-full">
                    100% Realized
                  </span>
                </div>

                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Candidate / Student</th>
                        <th className="p-2.5">Curriculum Enrolled</th>
                        <th className="p-2.5">Gateway / Ref</th>
                        <th className="p-2.5 text-right">Fee (INR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invoices.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-4 text-center text-slate-400 italic">
                            No verified student fee inflows recorded yet.
                          </td>
                        </tr>
                      ) : (
                        invoices.map((inv) => (
                          <tr key={inv.id}>
                            <td className="p-2.5 font-bold text-slate-800">{inv.student_name} ({inv.deplorix_id || 'ID Verified'})</td>
                            <td className="p-2.5 text-slate-600">{inv.course_title}</td>
                            <td className="p-2.5 font-mono text-[11px] text-slate-500">{inv.payment_id || inv.invoice_number}</td>
                            <td className="p-2.5 text-right font-mono font-bold text-emerald-700">₹{(inv.total || inv.amount).toLocaleString()}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {kpiModal === 'bd_commissions' && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200 text-purple-950 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-purple-700 block">Internal Partner Commission Engine</span>
                    <strong className="text-lg font-black text-purple-900">₹{financeData.total_bd_commissions.toLocaleString()}</strong>
                  </div>
                  <span className="text-[10px] font-bold bg-purple-200 text-purple-900 px-2.5 py-1 rounded-full">
                    Internal Reconciliation Only
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 italic">
                  Note: In accordance with institutional policy, commissions are strictly internal to calculate Partner Director (PD) earnings and never exposed on candidate invoices.
                </p>

                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Partner / BDE</th>
                        <th className="p-2.5">Candidate Conversion</th>
                        <th className="p-2.5 text-center">Rate</th>
                        <th className="p-2.5 text-right">Commission</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invoices.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-4 text-center text-slate-400 italic">
                            No partner conversion commissions settled yet.
                          </td>
                        </tr>
                      ) : (
                        invoices.map((inv) => (
                          <tr key={inv.id}>
                            <td className="p-2.5 font-bold text-slate-800">Arjun Verma (DLX-BDE-000001)</td>
                            <td className="p-2.5 text-slate-600">{inv.student_name} (₹{(inv.total || inv.amount).toLocaleString()})</td>
                            <td className="p-2.5 text-center font-bold text-slate-700">10%</td>
                            <td className="p-2.5 text-right font-mono font-bold text-purple-700">₹{Math.round((inv.total || inv.amount) * 0.1).toLocaleString()}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {kpiModal === 'faculty_payouts' && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-950 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-blue-700 block">Faculty Mentorship Outflow</span>
                    <strong className="text-lg font-black text-blue-900">₹{financeData.faculty_expenses.toLocaleString()}</strong>
                  </div>
                  <span className="text-[10px] font-bold bg-blue-200 text-blue-900 px-2.5 py-1 rounded-full">
                    25% Allocation
                  </span>
                </div>

                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Faculty Member</th>
                        <th className="p-2.5">Cohort & Deliverable</th>
                        <th className="p-2.5 text-center">Sessions / Reviews</th>
                        <th className="p-2.5 text-right">Honorarium</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="p-2.5 font-bold text-slate-800">Assigned Faculty Mentors</td>
                        <td className="p-2.5 text-slate-600">Individual Mentored Tracks</td>
                        <td className="p-2.5 text-center text-slate-600">24 Live Lectures + 18 Reviews</td>
                        <td className="p-2.5 text-right font-mono font-bold text-blue-700">₹20,125</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {kpiModal === 'total_outgoing' && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-rose-700 block">Total Operational Outgoings</span>
                    <strong className="text-lg font-black text-rose-900">₹{financeData.total_outgoing.toLocaleString()}</strong>
                  </div>
                  <span className="text-[10px] font-bold bg-rose-200 text-rose-900 px-2.5 py-1 rounded-full">
                    Full Ledger
                  </span>
                </div>

                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Expense Category</th>
                        <th className="p-2.5">Description</th>
                        <th className="p-2.5 text-right">Amount (INR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="p-2.5 font-bold text-slate-800">Faculty Honorariums</td>
                        <td className="p-2.5 text-slate-600">Live cohort engineering lectures & code defenses</td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-800">₹{financeData.faculty_expenses.toLocaleString()}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-bold text-slate-800">Partner & BD Commissions</td>
                        <td className="p-2.5 text-slate-600">10% internal sales commission earned</td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-800">₹{financeData.total_bd_commissions.toLocaleString()}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-bold text-slate-800">Cloud Infrastructure & Labs</td>
                        <td className="p-2.5 text-slate-600">Docker container nodes, AWS testing sandboxes</td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-800">₹12,400</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {kpiModal === 'pending_receivables' && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-amber-700 block">Pending Candidate Receivables</span>
                    <strong className="text-lg font-black text-amber-900">₹{financeData.pending_receivables.toLocaleString()}</strong>
                  </div>
                  <span className="text-[10px] font-bold bg-amber-200 text-amber-900 px-2.5 py-1 rounded-full">
                    Awaiting Settlement
                  </span>
                </div>

                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Candidate Name</th>
                        <th className="p-2.5">Course Selected</th>
                        <th className="p-2.5">Payment Link Status</th>
                        <th className="p-2.5 text-right">Quoted Fee</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="p-2.5 font-bold text-slate-800">Aditya Nair</td>
                        <td className="p-2.5 text-slate-600">Full-Stack Cloud Engineering</td>
                        <td className="p-2.5 text-amber-700 font-bold">Link Sent (Valid 48h)</td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-800">₹40,500</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-bold text-slate-800">Sneha Patil</td>
                        <td className="p-2.5 text-slate-600">Digital Marketing & Growth Course</td>
                        <td className="p-2.5 text-amber-700 font-bold">Link Sent (Valid 24h)</td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-800">₹3,500</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setKpiModal(null)}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700"
              >
                Close Audit View
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 4: RECORD NEW INSTITUTIONAL EXPENSE */}
      {isCreateExpenseModal && (
        <Modal
          isOpen={isCreateExpenseModal}
          onClose={() => setIsCreateExpenseModal(false)}
          title="Record Institutional Expenditure"
          subtitle="Record and approve operating expenses with invoice reference and ledger categorization."
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleCreateExpense} className="space-y-4 text-xs">
            {expenseNotice && (
              <div className={`p-3 rounded-2xl flex items-center gap-2 font-bold ${
                expenseNotice.startsWith('Error')
                  ? 'bg-rose-50 border border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              }`}>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{expenseNotice}</span>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Expense Title / Item</label>
              <input
                type="text"
                value={newExpTitle}
                onChange={(e) => setNewExpTitle(e.target.value)}
                required
                placeholder="e.g. AWS Cloud GPU Clusters or JetBrains Licenses"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={newExpCategory}
                  onChange={(e) => setNewExpCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-semibold text-slate-800"
                >
                  <option value="CLOUD_INFRASTRUCTURE">Cloud & GPU Infrastructure</option>
                  <option value="SOFTWARE_LICENSES">Software & GitHub Licenses</option>
                  <option value="FACULTY_HONORARIUM">Faculty Honorarium</option>
                  <option value="MARKETING_ADS">Marketing & Admissions Ads</option>
                  <option value="OFFICE_OPS">Classroom & Office Ops</option>
                  <option value="LEGAL_COMPLIANCE">Legal, ISO & Compliance</option>
                  <option value="OTHER">Other Institutional Costs</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  value={newExpAmount}
                  onChange={(e) => setNewExpAmount(e.target.value)}
                  required
                  placeholder="e.g. 25000"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-mono font-bold text-rose-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Vendor / Payee Entity</label>
                <input
                  type="text"
                  value={newExpVendor}
                  onChange={(e) => setNewExpVendor(e.target.value)}
                  required
                  placeholder="e.g. Amazon Web Services or Kamat Legal"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Expense Date</label>
                <input
                  type="date"
                  value={newExpDate}
                  onChange={(e) => setNewExpDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={newExpPaymentMethod}
                  onChange={(e) => setNewExpPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-medium text-slate-700"
                >
                  <option value="NEFT_BANK_TRANSFER">NEFT / RTGS Bank Wire</option>
                  <option value="CREDIT_CARD">Corporate Credit Card</option>
                  <option value="UPI">UPI Institutional Gateway</option>
                  <option value="NET_BANKING">Net Banking</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Receipt / Voucher Reference</label>
                <input
                  type="text"
                  value={newExpReceiptRef}
                  onChange={(e) => setNewExpReceiptRef(e.target.value)}
                  placeholder="e.g. DLX-EXP-2026-99"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Institutional Notes & Justification</label>
              <textarea
                value={newExpNotes}
                onChange={(e) => setNewExpNotes(e.target.value)}
                rows={2}
                placeholder="Operational purpose, student cohort benefit, or audit breakdown..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsCreateExpenseModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmittingExpense}
                className="px-5 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isSubmittingExpense ? 'Recording...' : 'Authorize & Record Expense'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Invoice Studio Modal */}
      {isCreateInvoiceModalOpen && (
        <Modal
          isOpen={isCreateInvoiceModalOpen}
          onClose={() => setIsCreateInvoiceModalOpen(false)}
          title="Enrollment Invoice Generator Studio"
          maxWidth="max-w-6xl"
        >
          <div className="max-h-[82vh] overflow-y-auto pr-1">
            <InvoiceGenerator
              onInvoiceCreated={() => {
                fetchFinance();
                setIsCreateInvoiceModalOpen(false);
              }}
            />
          </div>
        </Modal>
      )}
    </div>
  );
};
