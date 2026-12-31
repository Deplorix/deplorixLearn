export const PUBLIC_PORTFOLIO_DOMAIN = 'deplorixtechnologies.site';
export const PUBLIC_PORTFOLIO_ORIGIN = 'https://learn.deplorixtechnologies.site';
const LEGACY_PORTFOLIO_HOSTS_RE = /(?:deployrextechnologies\.site|deployer\.deplorix\.app)/i;

export function toPublicPortfolioSlug(rawInput?: string | null, fallback = 'fellow'): string {
  const cleaned = String(rawInput || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 44);
  return cleaned || fallback;
}

export function extractPublicPortfolioSlug(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = String(url).trim();
  const subMatch = trimmed.match(/^(?:https?:\/\/)?([a-z0-9-]+)\.(?:deplorixtechnologies|deployrextechnologies)\.site(?:\/.*)?$/i);
  if (subMatch && subMatch[1] && !['www', 'app', 'learn', 'api', 'admin'].includes(subMatch[1].toLowerCase())) {
    return toPublicPortfolioSlug(subMatch[1]);
  }
  const pathMatch = trimmed.match(/\/(?:p|u|public\/portfolio)\/([a-z0-9-]+)\/?$/i);
  if (pathMatch && pathMatch[1]) {
    return toPublicPortfolioSlug(pathMatch[1]);
  }
  return null;
}

/**
 * Returns the real, publicly accessible portfolio URL served directly by this LMS
 * (`https://learn.deplorixtechnologies.site/p/<slug>`).
 * Automatically upgrades legacy broken `*.deployrextechnologies.site` / `*.deployer.deplorix.app`
 * values that may still be cached or persisted in older records.
 */
export function buildPublicPortfolioUrl(slug?: string | null, existingUrl?: string | null): string {
  const trimmedExisting = typeof existingUrl === 'string' ? existingUrl.trim() : '';
  if (
    trimmedExisting &&
    /^https?:\/\//i.test(trimmedExisting) &&
    !LEGACY_PORTFOLIO_HOSTS_RE.test(trimmedExisting) &&
    !/\.deplorixtechnologies\.site(?:\/|$)/i.test(trimmedExisting)
  ) {
    return trimmedExisting;
  }
  const derivedSlug = toPublicPortfolioSlug(slug || extractPublicPortfolioSlug(trimmedExisting));
  return `${PUBLIC_PORTFOLIO_ORIGIN}/p/${derivedSlug}`;
}

export function formatPublicPortfolioLabel(slug?: string | null): string {
  return `learn.deplorixtechnologies.site/p/${toPublicPortfolioSlug(slug)}`;
}

export function buildPublicPortfolioPath(slug?: string | null): string {
  return `/p/${toPublicPortfolioSlug(slug)}`;
}
