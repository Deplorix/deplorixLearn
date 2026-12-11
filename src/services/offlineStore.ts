/**
 * Offline Authentication Vault, Read Cache, and Mutation Sync Queue
 *
 * Security notes:
 * - Never stores plaintext passwords.
 * - Derives a per-user random salt + PBKDF2-SHA256 digest via Web Crypto API on successful online sign-in or password change.
 * - Offline login succeeds ONLY when BOTH normalized identifier (DeploriX ID / email / phone) AND password digest match.
 */

const VAULT_KEY = 'dlx_offline_vault_v1';
const CACHE_KEY = 'dlx_api_cache_v1';
const OUTBOX_KEY = 'dlx_offline_outbox_v1';
const MAX_CACHE_ENTRIES = 85;

export interface OfflineVaultEntry {
  deplorix_id: string;
  email?: string;
  phone?: string;
  salt: string;
  hash: string;
  user: any;
  roleData: any;
  permissions: string[];
  token: string;
  updatedAt: number;
}

export interface QueuedMutation {
  id: string;
  endpoint: string;
  method: string;
  body?: string;
  queuedAt: number;
  label?: string;
}

function normalizeIdentifier(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-')
    .trim()
    .toLowerCase();
}

function normalizeSecret(raw?: string | null): string {
  if (!raw) return '';
  return String(raw).replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
}

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function deriveVerifier(password: string, saltHex: string): Promise<string> {
  const cleanPwd = normalizeSecret(password);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const enc = new TextEncoder();
    const keyMat = await crypto.subtle.importKey(
      'raw',
      enc.encode(cleanPwd),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(saltHex),
        iterations: 12000,
        hash: 'SHA-256',
      },
      keyMat,
      256
    );
    return toHex(derived);
  }
  // Fallback deterministic digest if Web Crypto is unavailable in insecure test contexts
  const combined = `${saltHex}:${cleanPwd}`;
  let h1 = 0x811c9dc5;
  for (let i = 0; i < combined.length; i++) {
    h1 ^= combined.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fb_${(h1 >>> 0).toString(16)}_${combined.length}`;
}

function generateSaltHex(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return toHex(bytes);
  }
  return `${Date.now().toString(16)}_${Math.random().toString(16).slice(2)}`;
}

function readVault(): Record<string, OfflineVaultEntry> {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeVault(vault: Record<string, OfflineVaultEntry>) {
  try {
    localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
  } catch {}
}

export async function saveOfflineCredential(params: {
  password: string;
  user: any;
  roleData?: any;
  permissions?: string[];
  token: string;
}): Promise<void> {
  try {
    const { password, user, roleData = null, permissions = [], token } = params;
    const deplorixId = normalizeIdentifier(user?.deplorix_id);
    if (!deplorixId || !password) return;

    const salt = generateSaltHex();
    const hash = await deriveVerifier(password, salt);

    const vault = readVault();
    vault[deplorixId] = {
      deplorix_id: deplorixId,
      email: user?.email ? normalizeIdentifier(user.email) : undefined,
      phone: user?.phone ? normalizeIdentifier(user.phone).replace(/\s+/g, '') : undefined,
      salt,
      hash,
      user,
      roleData,
      permissions,
      token,
      updatedAt: Date.now(),
    };
    writeVault(vault);
  } catch {
    // Non-fatal if browser storage quota restricted
  }
}

export async function updateOfflineCredentialSession(user: any, roleData?: any, permissions?: string[], token?: string): Promise<void> {
  try {
    const deplorixId = normalizeIdentifier(user?.deplorix_id);
    if (!deplorixId) return;
    const vault = readVault();
    const existing = vault[deplorixId];
    if (!existing) return;
    vault[deplorixId] = {
      ...existing,
      user: user || existing.user,
      roleData: roleData !== undefined ? roleData : existing.roleData,
      permissions: permissions || existing.permissions,
      token: token || existing.token,
      updatedAt: Date.now(),
    };
    writeVault(vault);
  } catch {}
}

export async function verifyOfflineLogin(
  identifierRaw: string,
  passwordRaw: string
): Promise<OfflineVaultEntry | null> {
  const idNorm = normalizeIdentifier(identifierRaw);
  const idCompact = idNorm.replace(/\s+/g, '');
  const cleanPwd = normalizeSecret(passwordRaw);
  if (!idNorm || !cleanPwd) return null;

  const vault = readVault();
  const entries = Object.values(vault);
  const matched = entries.find(
    (e) =>
      e.deplorix_id === idNorm ||
      (e.email && e.email === idNorm) ||
      (e.phone && e.phone === idCompact)
  );
  if (!matched) return null;

  const computedHash = await deriveVerifier(cleanPwd, matched.salt);
  if (computedHash !== matched.hash) {
    return null;
  }
  return matched;
}

// ==========================================
// Per-User GET Response Cache (for Offline Read Access)
// ==========================================

function readApiCache(): Record<string, { data: any; savedAt: number }> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeApiCache(cache: Record<string, { data: any; savedAt: number }>) {
  try {
    const keys = Object.keys(cache);
    if (keys.length > MAX_CACHE_ENTRIES) {
      const sorted = keys.sort((a, b) => (cache[a]?.savedAt || 0) - (cache[b]?.savedAt || 0));
      for (let i = 0; i < sorted.length - MAX_CACHE_ENTRIES; i++) {
        delete cache[sorted[i]];
      }
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {}
}

function getCacheScope(): string {
  try {
    const raw = localStorage.getItem('dlx_cached_session');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.user?.deplorix_id) return String(parsed.user.deplorix_id).toUpperCase();
    }
  } catch {}
  return 'ANON';
}

export function setCachedApiResponse(endpoint: string, data: any): void {
  if (!endpoint || endpoint.startsWith('/auth/')) return;
  const scope = getCacheScope();
  const key = `${scope}::${endpoint}`;
  const cache = readApiCache();
  cache[key] = { data, savedAt: Date.now() };
  writeApiCache(cache);
}

export function getCachedApiResponse<T = any>(endpoint: string): { data: T; savedAt: number } | null {
  const scope = getCacheScope();
  const key = `${scope}::${endpoint}`;
  const cache = readApiCache();
  return cache[key] ? (cache[key] as { data: T; savedAt: number }) : null;
}

// ==========================================
// Offline Mutation Outbox (Auto-syncs on Reconnect)
// ==========================================

export function getOfflineOutbox(): QueuedMutation[] {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeOfflineOutbox(items: QueuedMutation[]) {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('dlx:offline-outbox-changed', { detail: { count: items.length } }));
    }
  } catch {}
}

export function queueOfflineMutation(item: Omit<QueuedMutation, 'id' | 'queuedAt'>): QueuedMutation {
  const existing = getOfflineOutbox();
  const entry: QueuedMutation = {
    ...item,
    id: `mut_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    queuedAt: Date.now(),
  };
  existing.push(entry);
  writeOfflineOutbox(existing);
  return entry;
}

export function removeOfflineMutation(id: string): void {
  const existing = getOfflineOutbox().filter((m) => m.id !== id);
  writeOfflineOutbox(existing);
}

export function clearOfflineCacheForUser(): void {
  try {
    localStorage.removeItem(OUTBOX_KEY);
  } catch {}
}

export function isQueueableOfflineEndpoint(endpoint: string, method?: string): boolean {
  const m = (method || 'GET').toUpperCase();
  if (m === 'GET') return false;
  return (
    endpoint.startsWith('/student/lessons/') ||
    endpoint.startsWith('/student/daily-goals') ||
    endpoint.startsWith('/student/attendance/checkin') ||
    endpoint.startsWith('/student/jobs/') ||
    endpoint === '/student/portfolio' ||
    endpoint === '/student/resumes'
  );
}
