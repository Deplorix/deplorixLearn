export const DEFAULT_STUDENT_AVATAR = '/assets/images/avatar_student_lead_1790700069051.jpg';
export const DEFAULT_MENTOR_AVATAR = '/assets/images/avatar_mentor_lead_1790700055705.jpg';
export const DEFAULT_BDE_AVATAR = '/assets/images/avatar_bde_lead_1790700087661.jpg';
export const DEFAULT_ADMIN_AVATAR = '/assets/images/avatar_super_admin_1790700041372.jpg';

export const PRESET_AVATARS = [
  { label: 'Engineering Fellow', url: DEFAULT_STUDENT_AVATAR },
  { label: 'Lead Faculty', url: DEFAULT_MENTOR_AVATAR },
  { label: 'Admissions Lead', url: DEFAULT_BDE_AVATAR },
  { label: 'Executive Platform', url: DEFAULT_ADMIN_AVATAR },
  {
    label: 'Cloud Architect',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  },
  {
    label: 'DevOps Specialist',
    url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  },
];

/**
 * Rewrites legacy unbundled Vite `/src/assets/images/...` URLs (including values
 * already persisted in Supabase) to static `/assets/images/...` paths served from `public/`.
 */
export function resolveAssetUrl(url?: string | null, fallback = DEFAULT_STUDENT_AVATAR): string {
  const raw = typeof url === 'string' ? url.trim() : '';
  if (!raw) return fallback;
  if (raw.startsWith('/src/assets/images/')) {
    return raw.replace('/src/assets/images/', '/assets/images/');
  }
  if (raw.startsWith('src/assets/images/')) {
    return '/' + raw.replace('src/assets/images/', 'assets/images/');
  }
  return raw;
}

/**
 * Normalizes a user-supplied external profile URL (LinkedIn, GitHub, LeetCode, portfolio, resume).
 * Rejects dangerous protocols (`javascript:`, `vbscript:`, `data:`) and prepends `https://` when omitted.
 */
export function normalizeExternalUrl(raw?: string | null): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return '';
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  return `https://${trimmed}`;
}

export function isValidExternalUrl(raw?: string | null): boolean {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return true;
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return false;
  const candidate = normalizeExternalUrl(trimmed);
  try {
    const parsed = new URL(candidate);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function getAvatarInitials(name?: string | null): string {
  const clean = typeof name === 'string' ? name.trim() : '';
  if (!clean) return 'U';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Compresses a selected image file into a compact square-ish JPEG data URL (max 320px side)
 * so profile photos save quickly and stay well within database and API payload limits.
 */
export function compressImageFileToDataUrl(file: File, maxDimension = 320, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Could not read the selected image file.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round((img.width || maxDimension) * scale));
          const h = Math.max(1, Math.round((img.height || maxDimension) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
