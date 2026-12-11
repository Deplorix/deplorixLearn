/**
 * Safe External Navigation Utilities
 * Uses hidden anchor click instead of window.open so iframe sandbox / popup blockers
 * and static security rules work reliably across all portals.
 */

export function openExternalUrl(url: string): void {
  if (!url || typeof document === 'undefined') return;
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } catch {
    window.location.assign(url);
  }
}

export function formatWhatsAppPhone(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const formatted = formatWhatsAppPhone(phone);
  return `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
}

export function openWhatsAppDirect(phone: string, message: string): void {
  const url = buildWhatsAppUrl(phone, message);
  openExternalUrl(url);
}
