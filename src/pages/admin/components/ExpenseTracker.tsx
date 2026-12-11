import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../../../services/api.ts';
import { useAuth } from '../../../context/AuthContext.tsx';
import { Expense } from '../../../types/index.ts';
import {
  DollarSign,
  TrendingDown,
  TrendingUp,
  Filter,
  Plus,
  Trash2,
  Calendar,
  Search,
  Download,
  Printer,
  Receipt,
  Building,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  FileText,
  PieChart,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  X,
  Layers,
  ArrowUpDown,
  Pencil
} from 'lucide-react';

interface ExpenseTrackerProps {
  onNavigate?: (path: string) => void;
  standalone?: boolean;
}

const CATEGORY_META: Record<string, { label: string; color: string; bg: string; border: string }> = {
  CLOUD_INFRASTRUCTURE: {
    label: 'Cloud Infrastructure & Servers',
    color: 'text-sky-700',
    bg: 'bg-sky-50',
    border: 'border-sky-200'
  },
  FACULTY_HONORARIUM: {
    label: 'Faculty & Mentor Honorarium',
    color: 'text-purple-700',
    bg: 'bg-purple-50',
    border: 'border-purple-200'
  },
  SOFTWARE_LICENSES: {
    label: 'Software & SaaS Licenses',
    color: 'text-indigo-700',
    bg: 'bg-indigo-50',
    border: 'border-indigo-200'
  },
  MARKETING_ADS: {
    label: 'Marketing & Student Outreach',
    color: 'text-amber-700',
    bg: 'bg-amber-50',
    border: 'border-amber-200'
  },
  OFFICE_OPS: {
    label: 'Office & Facilities Ops',
    color: 'text-emerald-700',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200'
  },
  LEGAL_COMPLIANCE: {
    label: 'Legal & Tax Compliance',
    color: 'text-rose-700',
    bg: 'bg-rose-50',
    border: 'border-rose-200'
  },
  OTHER: {
    label: 'Other Institutional Outflow',
    color: 'text-slate-700',
    bg: 'bg-slate-50',
    border: 'border-slate-200'
  }
};

export const AdminExpenseTracker: React.FC<ExpenseTrackerProps> = ({ standalone = false }) => {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [datePreset, setDatePreset] = useState<'ALL' | 'THIS_MONTH' | 'LAST_30_DAYS' | 'THIS_QUARTER' | 'CUSTOM'>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>('ALL');

  // Sorting
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Log Expense Modal State
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Form Fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Expense['category']>('CLOUD_INFRASTRUCTURE');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [vendor, setVendor] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<Expense['payment_method']>('NEFT_BANK_TRANSFER');
  const [receiptRef, setReceiptRef] = useState('');
  const [notes, setNotes] = useState('');

  // Selected Expense Detail Modal
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);

  // Edit Expense State & Handlers
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<Expense['category']>('MARKETING_ADS');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editVendor, setEditVendor] = useState('');
  const [editPaymentMethod, setEditPaymentMethod] = useState<Expense['payment_method']>('NEFT_BANK_TRANSFER');
  const [editReceiptRef, setEditReceiptRef] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [isEditingSubmitting, setIsEditingSubmitting] = useState(false);
  const [editErrorNotice, setEditErrorNotice] = useState<string | null>(null);

  const handleStartEdit = (exp: Expense) => {
    setEditingExpense(exp);
    setEditTitle(exp.title);
    setEditCategory(exp.category);
    setEditAmount(String(exp.amount));
    setEditDate(exp.date);
    setEditVendor(exp.vendor);
    setEditPaymentMethod(exp.payment_method);
    setEditReceiptRef(exp.receipt_ref || '');
    setEditNotes(exp.notes || '');
    setEditErrorNotice(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpense) return;
    setEditErrorNotice(null);

    const numAmount = Number(editAmount);
    if (!editTitle.trim() || isNaN(numAmount) || numAmount <= 0 || !editVendor.trim()) {
      setEditErrorNotice('Please provide a valid title, positive amount, and vendor.');
      return;
    }

    setIsEditingSubmitting(true);
    try {
      await api.updateExpense(editingExpense.id, {
        title: editTitle.trim(),
        category: editCategory,
        amount: numAmount,
        vendor: editVendor.trim(),
        date: editDate,
        payment_method: editPaymentMethod,
        receipt_ref: editReceiptRef.trim() || undefined,
        notes: editNotes.trim() || undefined,
      });

      showToast(`Expense "${editTitle.trim()}" updated successfully to ₹${numAmount.toLocaleString()}.`);
      setEditingExpense(null);
      if (selectedExpense?.id === editingExpense.id) {
        setSelectedExpense({
          ...selectedExpense,
          title: editTitle.trim(),
          category: editCategory,
          amount: numAmount,
          vendor: editVendor.trim(),
          date: editDate,
          payment_method: editPaymentMethod,
          receipt_ref: editReceiptRef.trim() || selectedExpense.receipt_ref || 'DLX-EXP-REF',
          notes: editNotes.trim() || undefined,
        });
      }
      await loadExpenses();
    } catch (err: any) {
      setEditErrorNotice(err.message || 'Failed to update expense.');
    } finally {
      setIsEditingSubmitting(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, []);

  const loadExpenses = async () => {
    setIsLoading(true);
    try {
      const res = await api.getExpenses();
      setExpenses(res.expenses || []);
      setSummary(res.summary || null);
    } catch (err) {
      console.error('Failed to load expenses', err);
    } finally {
      setIsLoading(false);
    }
  };

  const showToast = (msg: string) => {
    setFeedbackNotice(msg);
    setTimeout(() => setFeedbackNotice(null), 4000);
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice(null);

    if (!title.trim() || !amount || !vendor.trim()) {
      setErrorNotice('Please fill in the title, amount, and vendor fields.');
      return;
    }

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorNotice('Please enter a valid positive expense amount.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.createExpense({
        title: title.trim(),
        category,
        amount: numAmount,
        vendor: vendor.trim(),
        date,
        payment_method: paymentMethod,
        receipt_ref: receiptRef.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      showToast(`Logged ₹${numAmount.toLocaleString()} for "${title.trim()}" successfully.`);
      setTitle('');
      setAmount('');
      setVendor('');
      setReceiptRef('');
      setNotes('');
      setIsLogModalOpen(false);
      await loadExpenses();
    } catch (err: any) {
      setErrorNotice(err.message || 'Failed to record expense.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteExpense = async (id: string, titleName: string) => {
    if (user?.role !== 'SUPER_ADMIN') {
      showToast('Only Super Administrators can void institutional expense records.');
      return;
    }

    try {
      await api.deleteExpense(id);
      showToast(`Expense "${titleName}" successfully voided.`);
      if (selectedExpense?.id === id) setSelectedExpense(null);
      await loadExpenses();
    } catch (err: any) {
      showToast(err.message || 'Failed to void expense record.');
    }
  };

  // Date filtering logic
  const filteredExpenses = useMemo(() => {
    const now = new Date();

    return expenses.filter(exp => {
      // Category filter
      if (categoryFilter !== 'ALL' && exp.category !== categoryFilter) {
        return false;
      }

      // Payment method filter
      if (paymentMethodFilter !== 'ALL' && exp.payment_method !== paymentMethodFilter) {
        return false;
      }

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = exp.title.toLowerCase().includes(q);
        const matchesVendor = exp.vendor.toLowerCase().includes(q);
        const matchesRef = exp.receipt_ref && exp.receipt_ref.toLowerCase().includes(q);
        const matchesNotes = exp.notes && exp.notes.toLowerCase().includes(q);
        if (!matchesTitle && !matchesVendor && !matchesRef && !matchesNotes) {
          return false;
        }
      }

      // Date Range Presets
      const expDate = new Date(exp.date);
      if (datePreset === 'THIS_MONTH') {
        if (expDate.getMonth() !== now.getMonth() || expDate.getFullYear() !== now.getFullYear()) {
          return false;
        }
      } else if (datePreset === 'LAST_30_DAYS') {
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        if (expDate < thirtyDaysAgo) {
          return false;
        }
      } else if (datePreset === 'THIS_QUARTER') {
        const currentQuarter = Math.floor(now.getMonth() / 3);
        const expQuarter = Math.floor(expDate.getMonth() / 3);
        if (currentQuarter !== expQuarter || expDate.getFullYear() !== now.getFullYear()) {
          return false;
        }
      } else if (datePreset === 'CUSTOM') {
        if (startDate && exp.date < startDate) return false;
        if (endDate && exp.date > endDate) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'date') {
        const timeA = new Date(a.date).getTime();
        const timeB = new Date(b.date).getTime();
        return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
      } else {
        return sortOrder === 'desc' ? b.amount - a.amount : a.amount - b.amount;
      }
    });
  }, [expenses, categoryFilter, paymentMethodFilter, searchQuery, datePreset, startDate, endDate, sortBy, sortOrder]);

  // Derived filtered totals
  const filteredTotalOutflow = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  const filteredAvgOutflow = filteredExpenses.length > 0 ? Math.round(filteredTotalOutflow / filteredExpenses.length) : 0;

  // Category distribution of filtered list
  const categoryStats = useMemo(() => {
    const stats: Record<string, { count: number; total: number; percentage: number }> = {};

    Object.keys(CATEGORY_META).forEach(k => {
      stats[k] = { count: 0, total: 0, percentage: 0 };
    });

    filteredExpenses.forEach(e => {
      if (!stats[e.category]) {
        stats[e.category] = { count: 0, total: 0, percentage: 0 };
      }
      stats[e.category].count += 1;
      stats[e.category].total += e.amount;
    });

    if (filteredTotalOutflow > 0) {
      Object.keys(stats).forEach(k => {
        stats[k].percentage = Math.round((stats[k].total / filteredTotalOutflow) * 100);
      });
    }

    return stats;
  }, [filteredExpenses, filteredTotalOutflow]);

  const handleExportCSV = () => {
    if (filteredExpenses.length === 0) {
      showToast('No expense records matching the active filter to export.');
      return;
    }

    const headers = ['Receipt Ref', 'Date', 'Title', 'Category', 'Vendor', 'Payment Method', 'Amount (INR)', 'Approved By', 'Notes'];
    const rows = filteredExpenses.map(e => [
      `"${e.receipt_ref || ''}"`,
      `"${e.date}"`,
      `"${e.title.replace(/"/g, '""')}"`,
      `"${CATEGORY_META[e.category]?.label || e.category}"`,
      `"${e.vendor.replace(/"/g, '""')}"`,
      `"${e.payment_method}"`,
      e.amount,
      `"${e.approved_by || ''}"`,
      `"${(e.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `DeploriX_Institutional_Expenses_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Exported expense ledger CSV successfully.');
  };

  const handlePrintReport = () => {
    window.print();
  };

  if (isLoading && expenses.length === 0) {
    return (
      <div className="py-24 text-center space-y-3">
        <div className="w-10 h-10 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs font-semibold text-slate-500">Loading institutional expense and outflow audit data...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Notice */}
      {feedbackNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-xs flex items-center justify-between shadow-xs animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedbackNotice}</span>
          </div>
          <button
            onClick={() => setFeedbackNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold px-2 py-0.5 rounded cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
            <Receipt className="w-3.5 h-3.5" />
            <span>Institutional Outflow & Ledger Control</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Institutional Expense Tracker
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl font-medium">
            Log, categorize, and reconcile operational disbursements, cloud server infrastructure, mentor faculty honorariums, software tooling, and compliance costs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleExportCSV}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handlePrintReport}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>Print Report</span>
          </button>

          <button
            onClick={() => setIsLogModalOpen(true)}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Log New Expense</span>
          </button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Outflow (Filtered)</span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 tabular-nums">
              ₹{filteredTotalOutflow.toLocaleString()}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 font-medium">
            {filteredExpenses.length} approved transactions
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Academy Net Margin</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-600 tabular-nums">
              ₹{(summary?.net_margin ?? 0).toLocaleString()}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 font-medium">
            Margin: {summary?.net_margin_percentage ?? 0}% of total inflow
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Avg Outflow / Txn</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-indigo-700 tabular-nums">
              ₹{filteredAvgOutflow.toLocaleString()}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 font-medium">
            Institutional baseline average
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Inflow Reconciled</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Building className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-blue-700 tabular-nums">
              ₹{(summary?.total_inflow ?? 0).toLocaleString()}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 font-medium">
            Student tuition gross receipts
          </p>
        </div>
      </div>

      {/* Visual Category Breakdown Cards */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <PieChart className="w-4 h-4 text-emerald-600" />
              <span>Categorical Expenditure Breakdown & Share</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Live proportion of operational outflow by institutional cost center.
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500 tabular-nums">
            Total: ₹{filteredTotalOutflow.toLocaleString()}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-2">
          {Object.entries(CATEGORY_META).map(([catKey, meta]) => {
            const stat = categoryStats[catKey] || { count: 0, total: 0, percentage: 0 };
            return (
              <div
                key={catKey}
                onClick={() => setCategoryFilter(categoryFilter === catKey ? 'ALL' : catKey)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  categoryFilter === catKey
                    ? `${meta.bg} ${meta.border} shadow-xs ring-2 ring-emerald-500/20`
                    : 'bg-slate-50/70 border-slate-100 hover:bg-slate-100/60'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className={`font-bold ${meta.color}`}>{meta.label}</span>
                  <span className="text-slate-400 font-semibold text-[11px]">{stat.count} txns</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-base font-black text-slate-900 tabular-nums">
                    ₹{stat.total.toLocaleString()}
                  </span>
                  <span className="text-xs font-bold text-slate-500">{stat.percentage}%</span>
                </div>
                {/* Progress bar */}
                <div className="w-full bg-slate-200/70 rounded-full h-1.5 mt-2 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, stat.percentage)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-100 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search expenses by title, vendor, receipt #..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                Clear
              </button>
            )}
          </div>

          {/* Quick Date Range Preset Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-2xl">
            {(['ALL', 'THIS_MONTH', 'LAST_30_DAYS', 'THIS_QUARTER', 'CUSTOM'] as const).map(preset => (
              <button
                key={preset}
                onClick={() => setDatePreset(preset)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  datePreset === preset
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset === 'ALL' && 'All Time'}
                {preset === 'THIS_MONTH' && 'This Month'}
                {preset === 'LAST_30_DAYS' && 'Last 30 Days'}
                {preset === 'THIS_QUARTER' && 'This Quarter'}
                {preset === 'CUSTOM' && 'Custom Range'}
              </button>
            ))}
          </div>
        </div>

        {/* Secondary Filter Row */}
        <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-100 text-xs">
          {/* Category Dropdown */}
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-500 text-[11px] uppercase tracking-wider">Category:</span>
            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="ALL">All Categories</option>
              {Object.entries(CATEGORY_META).map(([k, meta]) => (
                <option key={k} value={k}>{meta.label}</option>
              ))}
            </select>
          </div>

          {/* Payment Method Dropdown */}
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-500 text-[11px] uppercase tracking-wider">Payment Method:</span>
            <select
              value={paymentMethodFilter}
              onChange={e => setPaymentMethodFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="ALL">All Methods</option>
              <option value="CREDIT_CARD">Credit Card</option>
              <option value="NEFT_BANK_TRANSFER">NEFT / RTGS Bank Transfer</option>
              <option value="UPI">UPI / Instant VPA</option>
              <option value="NET_BANKING">Net Banking</option>
            </select>
          </div>

          {/* Custom Date Pickers if CUSTOM */}
          {datePreset === 'CUSTOM' && (
            <div className="flex items-center gap-2 animate-in fade-in">
              <span className="font-bold text-slate-500 text-[11px]">From:</span>
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700"
              />
              <span className="font-bold text-slate-500 text-[11px]">To:</span>
              <input
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700"
              />
            </div>
          )}

          {/* Sort Control */}
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => {
                if (sortBy === 'date') {
                  setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
                } else {
                  setSortBy('date');
                  setSortOrder('desc');
                }
              }}
              className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1 font-semibold ${
                sortBy === 'date' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <span>Date</span>
              <ArrowUpDown className="w-3 h-3" />
            </button>

            <button
              onClick={() => {
                if (sortBy === 'amount') {
                  setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
                } else {
                  setSortBy('amount');
                  setSortOrder('desc');
                }
              }}
              className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1 font-semibold ${
                sortBy === 'amount' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <span>Amount</span>
              <ArrowUpDown className="w-3 h-3" />
            </button>

            {(categoryFilter !== 'ALL' || paymentMethodFilter !== 'ALL' || datePreset !== 'ALL' || searchQuery) && (
              <button
                onClick={() => {
                  setCategoryFilter('ALL');
                  setPaymentMethodFilter('ALL');
                  setDatePreset('ALL');
                  setSearchQuery('');
                  setStartDate('');
                  setEndDate('');
                }}
                className="text-xs text-rose-600 hover:text-rose-700 font-semibold px-2 py-1 underline cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Expenses Table Card */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Institutional Expense Ledger</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Showing {filteredExpenses.length} of {expenses.length} recorded outflows
            </p>
          </div>
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Total: ₹{filteredTotalOutflow.toLocaleString()}
          </span>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <Receipt className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-600">No matching expense disbursements found.</p>
            <p className="text-[11px] text-slate-400">Try adjusting your filters or search keywords, or log a new expense.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-[10px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">Receipt Ref</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Title & Description</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Vendor / Payee</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                {filteredExpenses.map(exp => {
                  const meta = CATEGORY_META[exp.category] || CATEGORY_META.OTHER;
                  return (
                    <tr
                      key={exp.id}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                      onClick={() => setSelectedExpense(exp)}
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-600 text-[11px]">
                        {exp.receipt_ref || 'DLX-REF'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                        {exp.date}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                          {exp.title}
                        </div>
                        {exp.notes && (
                          <div className="text-[11px] text-slate-400 truncate max-w-xs">
                            {exp.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.bg} ${meta.color} border ${meta.border}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-800 font-semibold">
                        {exp.vendor}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                        {exp.payment_method.replace(/_/g, ' ')}
                      </td>
                      <td className="py-3.5 px-4 text-right font-black text-slate-900 tabular-nums">
                        ₹{exp.amount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {exp.status || 'APPROVED'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleStartEdit(exp)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                            title="Edit Expense (Amount, Title, Category)"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setSelectedExpense(exp)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            title="View Details"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                          {user?.role === 'SUPER_ADMIN' && (
                            <button
                              onClick={() => handleDeleteExpense(exp.id, exp.title)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Void Expense"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Log New Expense Modal */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Log Institutional Expense</h3>
                  <p className="text-xs text-slate-400">Record certified operational outflow into academy ledger</p>
                </div>
              </div>
              <button
                onClick={() => setIsLogModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorNotice && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorNotice}</span>
              </div>
            )}

            <form onSubmit={handleCreateExpense} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Expense Title / Description *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AWS Production Cluster & Docker Container Hosting"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Category *</label>
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {Object.entries(CATEGORY_META).map(([k, meta]) => (
                      <option key={k} value={k}>{meta.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Amount (₹ INR) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 18500"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Vendor / Payee Entity *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Amazon Web Services India / Staff Architect"
                    value={vendor}
                    onChange={e => setVendor(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Date of Disbursement *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="NEFT_BANK_TRANSFER">NEFT / RTGS Bank Transfer</option>
                    <option value="CREDIT_CARD">Corporate Credit Card</option>
                    <option value="UPI">UPI / Instant VPA</option>
                    <option value="NET_BANKING">Net Banking</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Receipt / Invoice Ref #</label>
                  <input
                    type="text"
                    placeholder="e.g. INV-AWS-2026-998"
                    value={receiptRef}
                    onChange={e => setReceiptRef(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Operational Justification / Notes</label>
                <textarea
                  rows={2}
                  placeholder="Monthly server provisioning for student live coding environments."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Recording Outflow...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Authorize & Record Expense</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expense Detail View Modal */}
      {selectedExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Institutional Expense Voucher</span>
                <h3 className="text-base font-bold text-slate-900">{selectedExpense.title}</h3>
              </div>
              <button
                onClick={() => setSelectedExpense(null)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Outflow Amount</span>
                  <span className="text-2xl font-black text-slate-900 tabular-nums">
                    ₹{selectedExpense.amount.toLocaleString()}
                  </span>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  {selectedExpense.status || 'APPROVED'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-slate-600">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Receipt / Ref #</span>
                  <span className="font-mono font-bold text-slate-800">{selectedExpense.receipt_ref || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Date of Payment</span>
                  <span className="font-semibold text-slate-800">{selectedExpense.date}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Category</span>
                  <span className="font-semibold text-slate-800">
                    {CATEGORY_META[selectedExpense.category]?.label || selectedExpense.category}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Vendor / Payee</span>
                  <span className="font-semibold text-slate-800">{selectedExpense.vendor}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Payment Method</span>
                  <span className="font-semibold text-slate-800">{selectedExpense.payment_method}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Authorized By</span>
                  <span className="font-semibold text-slate-800">{selectedExpense.approved_by || 'Dean / Administrator'}</span>
                </div>
              </div>

              {selectedExpense.notes && (
                <div className="p-3 rounded-2xl bg-amber-50/60 border border-amber-100 text-amber-900">
                  <span className="text-[10px] font-bold uppercase text-amber-700 block mb-0.5">Notes & Justification</span>
                  <p className="text-xs">{selectedExpense.notes}</p>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-slate-100">
              {user?.role === 'SUPER_ADMIN' ? (
                <button
                  onClick={() => handleDeleteExpense(selectedExpense.id, selectedExpense.title)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Void Record</span>
                </button>
              ) : <div />}

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleStartEdit(selectedExpense)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Expense</span>
                </button>
                <button
                  onClick={() => setSelectedExpense(null)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Close Voucher
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Expense Modal */}
      {editingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                  <Pencil className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Edit Expense Record</h3>
                  <p className="text-xs text-slate-400">Modify disbursement amount, category, or vendor details</p>
                </div>
              </div>
              <button
                onClick={() => setEditingExpense(null)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editErrorNotice && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{editErrorNotice}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Expense Title / Description *</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Disbursement Category *</label>
                  <select
                    value={editCategory}
                    onChange={e => setEditCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {Object.entries(CATEGORY_META).map(([k, meta]) => (
                      <option key={k} value={k}>{meta.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Total Amount (₹ INR) *</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                    <input
                      type="number"
                      value={editAmount}
                      onChange={e => setEditAmount(e.target.value)}
                      placeholder="18500"
                      className="w-full pl-8 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 font-black tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Vendor / Payee Entity *</label>
                  <input
                    type="text"
                    value={editVendor}
                    onChange={e => setEditVendor(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Date of Payment *</label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={e => setEditDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Payment Method</label>
                  <select
                    value={editPaymentMethod}
                    onChange={e => setEditPaymentMethod(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="NEFT_BANK_TRANSFER">NEFT / RTGS Bank Transfer</option>
                    <option value="CREDIT_CARD">Corporate Credit Card</option>
                    <option value="UPI">UPI / Instant VPA</option>
                    <option value="NET_BANKING">Net Banking</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Receipt / Voucher Reference</label>
                  <input
                    type="text"
                    value={editReceiptRef}
                    onChange={e => setEditReceiptRef(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Operational Justification / Notes</label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={e => setEditNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingExpense(null)}
                  className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditingSubmitting}
                  className="px-5 py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isEditingSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving Changes...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Save Expense Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
