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
 * Compresses and center-crops a selected image file into a crisp square JPEG data URL
 * (320x320, ~12-25 KB) so real student photos render cleanly in circular/rounded avatars
 * and persist reliably across Supabase and Vercel serverless functions.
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
      img.onerror = () => reject(new Error('Unsupported image format. Please choose a JPG, PNG, or WebP photo.'));
      img.onload = () => {
        try {
          const srcW = img.naturalWidth || img.width || 1;
          const srcH = img.naturalHeight || img.height || 1;
          const side = Math.min(srcW, srcH);
          const sx = Math.max(0, Math.round((srcW - side) / 2));
          const sy = Math.max(0, Math.round((srcH - side) / 2));
          const target = Math.min(maxDimension, side);

          const canvas = document.createElement('canvas');
          canvas.width = target;
          canvas.height = target;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, target, target);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);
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
