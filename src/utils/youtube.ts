/**
 * Safe YouTube, Google Drive & Video stream parsing utilities.
 * Transforms YouTube or Google Drive links strictly into in-app embed URLs
 * hosted inside the DeploriX Learn Player (never redirecting away).
 */

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const GDRIVE_ID_REGEX = /^[A-Za-z0-9_-]{15,80}$/;

export function extractYouTubeVideoId(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol !== 'https:' && protocol !== 'http:') return null;

    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    let candidate: string | null = null;

    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      candidate = seg || null;
    } else if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (parsed.pathname === '/watch') {
        candidate = parsed.searchParams.get('v');
      } else {
        const segments = parsed.pathname.split('/').filter(Boolean);
        if (
          segments.length >= 2 &&
          (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live' || segments[0] === 'v')
        ) {
          candidate = segments[1];
        }
      }
    }

    if (candidate && YOUTUBE_ID_REGEX.test(candidate)) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}

export function extractGoogleDriveFileId(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol !== 'https:' && protocol !== 'http:') return null;

    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host !== 'drive.google.com' && host !== 'docs.google.com') return null;

    // Matches /file/d/<ID>/view, /file/d/<ID>/preview, /u/0/file/d/<ID>/view
    const fileMatch = /\/file\/d\/([A-Za-z0-9_-]+)/.exec(parsed.pathname);
    if (fileMatch?.[1] && GDRIVE_ID_REGEX.test(fileMatch[1])) {
      return fileMatch[1];
    }

    // Matches /open?id=<ID>, /uc?id=<ID>&export=download, /file?id=<ID>
    const idParam = parsed.searchParams.get('id');
    if (idParam && GDRIVE_ID_REGEX.test(idParam)) {
      return idParam;
    }

    return null;
  } catch {
    return null;
  }
}

export function isValidYouTubeUrl(url?: string | null): boolean {
  return Boolean(extractYouTubeVideoId(url));
}

export function isValidGoogleDriveUrl(url?: string | null): boolean {
  return Boolean(extractGoogleDriveFileId(url));
}

export function isValidYouTubeOrDriveUrl(url?: string | null): boolean {
  return isValidYouTubeUrl(url) || isValidGoogleDriveUrl(url);
}

export function buildDeploriXYouTubeEmbedUrl(url?: string | null): string | null {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) return null;
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&iv_load_policy=3`;
}

export function buildDeploriXGoogleDrivePreviewUrl(url?: string | null): string | null {
  const fileId = extractGoogleDriveFileId(url);
  if (!fileId) return null;
  return `https://drive.google.com/file/d/${fileId}/preview`;
}

export function buildDeploriXGoogleDriveDownloadUrl(url?: string | null): string | null {
  const fileId = extractGoogleDriveFileId(url);
  if (!fileId) return null;
  return `https://drive.google.com/uc?export=download&id=${fileId}`;
}

export function isDirectVideoFileUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return /\.(mp4|webm|ogg|m4v)(\?.*)?$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function isSafeEmbedOrVideoUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (isValidYouTubeUrl(trimmed) || isValidGoogleDriveUrl(trimmed) || isDirectVideoFileUrl(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      (host === 'player.vimeo.com' || host === 'vimeo.com')
    );
  } catch {
    return false;
  }
}
