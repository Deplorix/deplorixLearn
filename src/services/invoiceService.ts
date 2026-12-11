import { api } from './api.ts';
import { Invoice } from '../types/index.ts';

export interface CreateInvoicePayload {
  student_name: string;
  deplorix_id?: string;
  student_email?: string;
  student_phone?: string;
  college?: string;
  course_title: string;
  batch_name?: string;
  amount: number;
  discount?: number;
  tax?: number;
  total?: number;
  status?: 'PAID' | 'PENDING' | 'VOID';
  due_date?: string;
  payment_method?: string;
  gstin?: string;
  notes?: string;
  line_items?: Array<{
    description: string;
    quantity: number;
    unit_price: number;
    amount: number;
  }>;
}

export const numberToWordsINR = (num: number): string => {
  if (num === 0) return 'Zero Rupees Only';

  const a = [
    '', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ',
    'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ',
    'Seventeen ', 'Eighteen ', 'Nineteen '
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const inWords = (n: number): string => {
    let str = '';
    if (n > 19) {
      str += b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : ' ');
    } else {
      str += a[n];
    }
    return str;
  };

  let output = '';
  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  const hundred = Math.floor(num / 100);
  num %= 100;

  if (crore > 0) output += inWords(crore) + 'Crore ';
  if (lakh > 0) output += inWords(lakh) + 'Lakh ';
  if (thousand > 0) output += inWords(thousand) + 'Thousand ';
  if (hundred > 0) output += inWords(hundred) + 'Hundred ';
  if (num > 0) {
    if (output !== '') output += 'and ';
    output += inWords(num);
  }

  return (output.trim() + ' Rupees Only');
};

export const formatINR = (val: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(val);
};

export const calculateInvoiceBreakdown = (
  baseAmount: number,
  discount: number = 0,
  taxRatePercent: number = 18
) => {
  const safeBase = Math.max(0, Number(baseAmount) || 0);
  const safeDiscount = Math.max(0, Math.min(safeBase, Number(discount) || 0));
  const subtotal = safeBase - safeDiscount;
  const tax = Math.round(subtotal * (taxRatePercent / 100));
  const cgst = Math.round(tax / 2);
  const sgst = tax - cgst;
  const total = subtotal + tax;

  return {
    baseAmount: safeBase,
    discount: safeDiscount,
    subtotal,
    taxRatePercent,
    tax,
    cgst,
    sgst,
    total,
    amountInWords: numberToWordsINR(total)
  };
};

export const InvoiceService = {
  formatCurrency: formatINR,
  numberToWords: numberToWordsINR,
  calculateBreakdown: calculateInvoiceBreakdown,

  generateDraftNumber: () => {
    const yr = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `DLX-INV-${yr}-${rand}`;
  },

  async createEnrollmentInvoice(payload: CreateInvoicePayload): Promise<Invoice> {
    const res = await api.createInvoice(payload);
    return res.invoice;
  },

  async sendInvoiceEmail(invoiceId: string, email?: string, subject?: string) {
    return await api.sendInvoiceEmail(invoiceId, { email, subject });
  },

  async sendInvoiceWhatsApp(invoiceId: string, phone?: string) {
    return await api.sendInvoiceWhatsApp(invoiceId, { phone });
  },

  async voidInvoice(invoiceId: string) {
    return await api.voidInvoice(invoiceId);
  },

  async fetchAllInvoices(): Promise<Invoice[]> {
    return await api.getInvoices();
  },

  printInvoiceDocument: (title: string = 'DeploriX_Tax_Invoice') => {
    const originalTitle = document.title;
    document.title = title;
    window.print();
    document.title = originalTitle;
  }
};
