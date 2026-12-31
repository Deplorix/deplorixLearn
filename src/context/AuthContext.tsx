import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { User, Role } from '../types/index.ts';
import { api, setAuthToken, removeAuthToken, getAuthToken } from '../services/api.ts';
import { supabase, supabaseSignOut } from '../services/supabaseClient.ts';
import {
  saveOfflineCredential,
  updateOfflineCredentialSession,
  verifyOfflineLogin,
  getOfflineOutbox,
} from '../services/offlineStore.ts';

interface AuthContextType {
  user: User | null;
  roleData: any | null;
  permissions: string[];
  isLoading: boolean;
  isOfflineMode: boolean;
  pendingSyncCount: number;
  login: (deplorix_id: string, password: string, course_id?: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  quickSwitchRole: (role: Role) => Promise<void>;
}

const CACHED_SESSION_KEY = 'dlx_cached_session';

function readCachedSession(): { user: User; roleData: any; permissions: string[] } | null {
  try {
    const raw = localStorage.getItem(CACHED_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.user?.id && parsed?.user?.role) {
      return parsed;
    }
  } catch {}
  return null;
}

function writeCachedSession(user: User | null, roleData: any, permissions: string[]) {
  try {
    if (!user) {
      localStorage.removeItem(CACHED_SESSION_KEY);
      return;
    }
    localStorage.setItem(
      CACHED_SESSION_KEY,
      JSON.stringify({ user, roleData: roleData ?? null, permissions: permissions || [], cachedAt: Date.now() })
    );
  } catch {}
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialToken = getAuthToken();
  const initialCache = initialToken ? readCachedSession() : null;

  const [user, setUser] = useState<User | null>(initialCache?.user || null);
  const [roleData, setRoleData] = useState<any | null>(initialCache?.roleData || null);
  const [permissions, setPermissions] = useState<string[]>(initialCache?.permissions || []);
  const [isLoading, setIsLoading] = useState(!initialCache);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => getOfflineOutbox().length);
  const lastRefreshAtRef = useRef<number>(0);
  const authEpochRef = useRef<number>(0);

  const clearSessionState = useCallback(() => {
    removeAuthToken();
    writeCachedSession(null, null, []);
    lastRefreshAtRef.current = 0;
    setUser(null);
    setRoleData(null);
    setPermissions([]);
  }, []);

  const applySessionIfChanged = useCallback(
    (nextUser: User, nextRoleData: any, nextPermissions: string[]) => {
      const normalizedRole = nextRoleData ?? null;
      const normalizedPerms = nextPermissions || [];
      setUser((prev) => {
        try {
          if (prev && JSON.stringify(prev) === JSON.stringify(nextUser)) return prev;
        } catch {}
        return nextUser;
      });
      setRoleData((prev: any) => {
        try {
          if (JSON.stringify(prev ?? null) === JSON.stringify(normalizedRole)) return prev;
        } catch {}
        return normalizedRole;
      });
      setPermissions((prev) => {
        try {
          if (JSON.stringify(prev) === JSON.stringify(normalizedPerms)) return prev;
        } catch {}
        return normalizedPerms;
      });
      writeCachedSession(nextUser, normalizedRole, normalizedPerms);
    },
    []
  );

  const syncSupabaseSessionSilently = useCallback(
    async (sbSession?: { access_token: string; refresh_token: string } | null) => {
      if (!sbSession?.access_token || !sbSession?.refresh_token) return;
      try {
        await supabase.auth.setSession({
          access_token: sbSession.access_token,
          refresh_token: sbSession.refresh_token,
        });
      } catch {
        // Non-fatal: DeploriX HMAC token remains authoritative if Supabase Auth session isn't mirrored yet
      }
    },
    []
  );

  const performSilentRefresh = useCallback(async (force = false): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOfflineMode(true);
      return false;
    }
    const startEpoch = authEpochRef.current;
    const now = Date.now();
    if (!force && now - lastRefreshAtRef.current < 30_000) {
      return false;
    }
    const token = getAuthToken();
    let sbSession: { access_token: string; refresh_token: string } | null = null;
    try {
      const { data } = await supabase.auth.getSession();
      if (data?.session) {
        sbSession = {
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        };
      }
    } catch {}

    if (authEpochRef.current !== startEpoch) return false;
    if (!token && !sbSession) return false;

    lastRefreshAtRef.current = now;
    try {
      const refreshed = await api.refreshSession({
        supabase_access_token: sbSession?.access_token,
        supabase_refresh_token: sbSession?.refresh_token,
      });
      if (authEpochRef.current !== startEpoch) return false;
      setIsOfflineMode(false);
      if (refreshed?.token) {
        setAuthToken(refreshed.token);
      }
      if (refreshed?.user) {
        applySessionIfChanged(refreshed.user, refreshed.roleData ?? null, refreshed.permissions || []);
        updateOfflineCredentialSession(
          refreshed.user,
          refreshed.roleData ?? null,
          refreshed.permissions || [],
          refreshed.token
        ).catch(() => {});
      }
      if (refreshed?.supabase_session) {
        await syncSupabaseSessionSilently(refreshed.supabase_session);
      }
      return true;
    } catch (err: any) {
      if (authEpochRef.current !== startEpoch) return false;
      const status = err?.status;
      if (status === 0 || err?.isOffline) {
        setIsOfflineMode(true);
        return false;
      }
      if (status === 401 || status === 403 || err?.code === 'SESSION_EXPIRED' || err?.code === 'ACCESS_EXPIRED') {
        clearSessionState();
      }
      return false;
    }
  }, [applySessionIfChanged, clearSessionState, syncSupabaseSessionSilently]);

  const fetchCurrentUser = useCallback(async () => {
    const startEpoch = authEpochRef.current;
    try {
      const token = getAuthToken();

      // If offline and cached session + token exist, keep user authenticated seamlessly
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOfflineMode(true);
        const cached = readCachedSession();
        if (token && cached?.user) {
          setUser(cached.user);
          setRoleData(cached.roleData ?? null);
          setPermissions(cached.permissions || []);
          return;
        }
      }

      let hasSupabaseSession = false;
      try {
        const { data } = await supabase.auth.getSession();
        hasSupabaseSession = Boolean(data?.session?.access_token);
      } catch {}

      if (authEpochRef.current !== startEpoch) return;

      if (!token && !hasSupabaseSession) {
        clearSessionState();
        setIsLoading(false);
        return;
      }

      if (token) {
        try {
          const data = await api.getCurrentUser();
          if (authEpochRef.current !== startEpoch) return;
          setIsOfflineMode(false);
          lastRefreshAtRef.current = Date.now();
          applySessionIfChanged(data.user, data.roleData, data.permissions || []);
          updateOfflineCredentialSession(data.user, data.roleData, data.permissions || [], token).catch(() => {});
          return;
        } catch (err: any) {
          if (authEpochRef.current !== startEpoch) return;
          const status = err?.status;
          if (status === 0 || err?.isOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
            setIsOfflineMode(true);
            const cached = readCachedSession();
            if (cached?.user) {
              setUser(cached.user);
              setRoleData(cached.roleData ?? null);
              setPermissions(cached.permissions || []);
            }
            return;
          }
          // Attempt automatic silent refresh recovery before invalidating session (including cold-start 404)
          if (status === 401 || status === 404 || status === 502 || status === 503 || status === 504) {
            const recovered = await performSilentRefresh(true);
            if (recovered || authEpochRef.current !== startEpoch) return;
          }
          if (
            status === 401 ||
            err?.code === 'SESSION_EXPIRED' ||
            err?.code === 'ACCESS_EXPIRED' ||
            err?.code === 'ACCOUNT_INACTIVE' ||
            (status === 403 && /expired|suspended|deactivated|inactive/i.test(err?.message || ''))
          ) {
            clearSessionState();
          }
          return;
        }
      }

      // Recover seamlessly from Supabase Auth session even if local token cleared
      await performSilentRefresh(true);
    } finally {
      if (authEpochRef.current === startEpoch) {
        setIsLoading(false);
      }
    }
  }, [applySessionIfChanged, clearSessionState, performSilentRefresh]);

  useEffect(() => {
    fetchCurrentUser();

    // Periodic silent refresh every 15 minutes
    const intervalId = window.setInterval(() => {
      if (getAuthToken() && (typeof navigator === 'undefined' || navigator.onLine)) {
        performSilentRefresh(false).catch(() => {});
      }
    }, 15 * 60 * 1000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && getAuthToken() && (typeof navigator === 'undefined' || navigator.onLine)) {
        performSilentRefresh(false).catch(() => {});
      }
    };

    const handleOnline = async () => {
      setIsOfflineMode(false);
      try {
        const res = await api.flushOfflineOutbox();
        setPendingSyncCount(res.remaining);
      } catch {}
      if (getAuthToken()) {
        fetchCurrentUser();
      }
    };

    const handleOffline = () => {
      setIsOfflineMode(true);
    };

    const handleOutboxChange = (evt: Event) => {
      const detail = (evt as CustomEvent).detail;
      if (typeof detail?.count === 'number') {
        setPendingSyncCount(detail.count);
      } else {
        setPendingSyncCount(getOfflineOutbox().length);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('dlx:offline-outbox-changed', handleOutboxChange);

    // Listen for Supabase Auth silent token rotation
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED' && session?.access_token && session?.refresh_token) {
        const eventEpoch = authEpochRef.current;
        api.refreshSession({
          supabase_access_token: session.access_token,
          supabase_refresh_token: session.refresh_token,
        }).then((res) => {
          if (authEpochRef.current !== eventEpoch) return;
          if (res?.token) setAuthToken(res.token);
          if (res?.user) {
            setUser(res.user);
            setRoleData(res.roleData ?? null);
            setPermissions(res.permissions || []);
            writeCachedSession(res.user, res.roleData ?? null, res.permissions || []);
          }
        }).catch(() => {});
      }
    });

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('dlx:offline-outbox-changed', handleOutboxChange);
      authListener?.subscription?.unsubscribe();
    };
  }, [fetchCurrentUser, performSilentRefresh]);

  // Real online presence heartbeat (only while authenticated and tab is visible)
  useEffect(() => {
    if (!user?.id) return;
    const sendPing = () => {
      if (
        !getAuthToken() ||
        (typeof navigator !== 'undefined' && !navigator.onLine) ||
        (typeof document !== 'undefined' && document.visibilityState === 'hidden')
      ) {
        return;
      }
      api.pingPresence().catch(() => {});
    };

    sendPing();
    const pingTimer = window.setInterval(sendPing, 90 * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') sendPing();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(pingTimer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.id]);

  const login = async (deplorix_id: string, password: string, course_id?: string): Promise<User> => {
    const loginEpoch = ++authEpochRef.current;
    removeAuthToken();
    writeCachedSession(null, null, []);

    const attemptOfflineSignIn = async (): Promise<User> => {
      const offlineEntry = await verifyOfflineLogin(deplorix_id, password);
      if (!offlineEntry) {
        throw new Error(
          'Invalid DeploriX ID or password. (Note: First-time login on a new device requires an internet connection.)'
        );
      }
      if (authEpochRef.current !== loginEpoch) return offlineEntry.user;
      setAuthToken(offlineEntry.token);
      setUser(offlineEntry.user);
      setRoleData(offlineEntry.roleData ?? null);
      setPermissions(offlineEntry.permissions || []);
      writeCachedSession(offlineEntry.user, offlineEntry.roleData ?? null, offlineEntry.permissions || []);
      setIsOfflineMode(true);
      lastRefreshAtRef.current = Date.now();
      return offlineEntry.user;
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return await attemptOfflineSignIn();
    }

    try {
      const res = await api.login(deplorix_id, password, course_id);
      if (authEpochRef.current !== loginEpoch) return res.user;
      setIsOfflineMode(false);
      setAuthToken(res.token);
      setUser(res.user);
      setRoleData(res.roleData ?? null);
      setPermissions(res.permissions || []);
      writeCachedSession(res.user, res.roleData ?? null, res.permissions || []);
      lastRefreshAtRef.current = Date.now();

      // Store salted PBKDF2 offline verifier so user can also log in offline later
      saveOfflineCredential({
        password,
        user: res.user,
        roleData: res.roleData ?? null,
        permissions: res.permissions || [],
        token: res.token,
      }).catch(() => {});

      if (res.supabase_session) {
        syncSupabaseSessionSilently(res.supabase_session).catch(() => {});
      }

      if (res.roleData === undefined) {
        api.getCurrentUser()
          .then((me) => {
            if (authEpochRef.current !== loginEpoch) return;
            setUser(me.user);
            setRoleData(me.roleData);
            setPermissions(me.permissions || []);
            writeCachedSession(me.user, me.roleData, me.permissions || []);
            updateOfflineCredentialSession(me.user, me.roleData, me.permissions || [], res.token).catch(() => {});
          })
          .catch(() => {});
      }

      return res.user;
    } catch (err: any) {
      if (err?.status === 0 || err?.isOffline) {
        return await attemptOfflineSignIn();
      }
      throw err;
    }
  };

  const logout = async () => {
    authEpochRef.current += 1;
    try {
      await api.stopAttendanceSession().catch(() => {});
      if (typeof navigator === 'undefined' || navigator.onLine) {
        await api.logout();
      }
    } catch (err) {
      console.warn('Logout notification error:', err);
    } finally {
      try {
        await supabaseSignOut();
      } catch {}
      clearSessionState();
    }
  };

  const refreshUser = async () => {
    await fetchCurrentUser();
  };

  const quickSwitchRole = async (targetRole: Role) => {
    setIsLoading(true);
    const roleIdMap: Partial<Record<Role, string>> = {
      SUPER_ADMIN: 'DLX-SAD-000001',
      ADMIN: 'DLX-ADM-000001',
      MENTOR: 'DLX-MNT-000001',
      BDE: 'DLX-BDE-000001',
    };
    try {
      let targetId = roleIdMap[targetRole] || '';
      if (targetRole === 'STUDENT') {
        const students = await api.getStudents({});
        const activeStudent = Array.isArray(students) && students.find((s: any) => s?.deplorix_id);
        if (!activeStudent?.deplorix_id) {
          throw new Error('No student accounts exist in the database yet. Create a student first.');
        }
        targetId = activeStudent.deplorix_id;
      }
      await login(targetId, 'Password@123');
    } catch (err) {
      console.error('Role switch notice:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        roleData,
        permissions,
        isLoading,
        isOfflineMode,
        pendingSyncCount,
        login,
        logout,
        refreshUser,
        quickSwitchRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
