/**
 * Shared Exact Date & Time formatting utilities for DeploriX Learn.
 * Ensures every notification, class, lesson, material upload, and appointment
 * displays an exact calendar date and clock time (e.g., "23 Nov 2026, 09:30 PM").
 */

const EXACT_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const EXACT_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function formatExactDateTime(input?: string | Date | number | null): string {
  if (!input) return '—';
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    return typeof input === 'string' && input.trim() ? input.trim() : '—';
  }
  return EXACT_DATE_TIME_FORMATTER.format(parsed);
}

export function formatExactDate(input?: string | Date | number | null): string {
  if (!input) return '—';
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    const [y, m, d] = input.trim().split('-').map(Number);
    const localDate = new Date(y, m - 1, d);
    if (!Number.isNaN(localDate.getTime())) {
      return EXACT_DATE_FORMATTER.format(localDate);
    }
  }
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    return typeof input === 'string' && input.trim() ? input.trim() : '—';
  }
  return EXACT_DATE_FORMATTER.format(parsed);
}

export function formatClockTime(timeStr?: string | null): string {
  if (!timeStr) return '—';
  const trimmed = timeStr.trim();
  const match24 = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(trimmed);
  if (match24) {
    const hourNum = Number(match24[1]);
    const minNum = Number(match24[2]);
    if (hourNum >= 0 && hourNum <= 23 && minNum >= 0 && minNum <= 59) {
      const period = hourNum >= 12 ? 'PM' : 'AM';
      const hour12 = hourNum % 12 === 0 ? 12 : hourNum % 12;
      return `${String(hour12).padStart(2, '0')}:${String(minNum).padStart(2, '0')} ${period}`;
    }
  }
  return trimmed;
}

export function formatScheduledSlot(
  dateStr?: string | null,
  timeStr?: string | null,
  isoFallback?: string | null
): string {
  if (dateStr && timeStr) {
    return `${formatExactDate(dateStr)}, ${formatClockTime(timeStr)}`;
  }
  if (dateStr) {
    return formatExactDate(dateStr);
  }
  if (isoFallback) {
    return formatExactDateTime(isoFallback);
  }
  return 'Schedule Pending';
}

export function getTodayYmd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTomorrowYmd(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const y = tomorrow.getFullYear();
  const m = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const d = String(tomorrow.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
