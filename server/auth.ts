import type { Request, Response, NextFunction } from 'express';
import { db, getSession, ensureSessionEntitiesInDb, normalizeIdStr, findStoredCredentialHash, type SessionStudentClaims } from './db.ts';
import {
  fetchUserFromSupabase,
  fetchStudentFromSupabase,
  isSupabaseConfigured,
  verifySupabaseAuthJwt,
} from './supabase.ts';
import type { User, Role } from './types.ts';

export interface AuthenticatedRequest extends Request {
  user?: User;
}

export async function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  let token: string | undefined;

  // 1. Check Authorization Bearer header
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7).trim();
  }

  // 2. Fallback to HTTP-only cookie if Authorization header is absent
  if (!token && (req as any).cookies) {
    token = (req as any).cookies.token || (req as any).cookies.dlx_token;
  }

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in with your DeploriX ID.' });
  }

  let sessionUser = getSession(token);
  let sbStudentClaims: SessionStudentClaims | undefined;

  // 3. Support Supabase Auth Bearer JWTs for silent session refresh
  if (!sessionUser && !token.startsWith('dlx_') && isSupabaseConfigured()) {
    try {
      const sbClaims = await verifySupabaseAuthJwt(token);
      if (sbClaims) {
        sbStudentClaims = {
          cid: sbClaims.course_id,
          col: sbClaims.college,
          mid: sbClaims.mentor_id,
          vu: sbClaims.valid_until,
          enr: sbClaims.enrollment_date,
        };
        await db.hydrateFromSupabase();
        const users = db.get('users') || [];
        const normClaimDid = normalizeIdStr(sbClaims.deplorix_id).toUpperCase();
        sessionUser =
          users.find(
            (u) =>
              u &&
              ((normClaimDid && normalizeIdStr(u.deplorix_id).toUpperCase() === normClaimDid) ||
                (sbClaims.email && (u.email || '').toLowerCase() === sbClaims.email.toLowerCase()))
          ) || null;
        if (!sessionUser && (sbClaims.deplorix_id || sbClaims.email)) {
          sessionUser =
            (sbClaims.deplorix_id ? await fetchUserFromSupabase(sbClaims.deplorix_id) : null) ||
            (sbClaims.email ? await fetchUserFromSupabase(sbClaims.email) : null);
        }
        // Reconstruct user directly from verified Supabase Auth JWT claims if Postgres tables are not yet created
        if (!sessionUser && sbClaims.deplorix_id && sbClaims.role) {
          const validUntilISO = sbClaims.valid_until
            ? new Date(sbClaims.valid_until).toISOString()
            : new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString();
          sessionUser = {
            id: sbClaims.uid || 'usr_stu_' + normClaimDid.toLowerCase().replace(/[^a-z0-9]/g, '_'),
            deplorix_id: sbClaims.deplorix_id,
            role: (sbClaims.role as Role) || 'STUDENT',
            name: sbClaims.name || sbClaims.deplorix_id,
            email: sbClaims.email || '',
            phone: '',
            avatar: '',
            password_hash: findStoredCredentialHash(sbClaims.uid, sbClaims.deplorix_id, sbClaims.email),
            status: 'ACTIVE',
            first_login: false,
            access_expires_at: sbClaims.role === 'STUDENT' ? validUntilISO : undefined,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
        }
      }
    } catch {}
  }

  if (!sessionUser) {
    return res.status(401).json({ error: 'Session expired or invalid. Please re-authenticate.' });
  }

  // Refresh latest user record from local DB, or hydrate from Supabase across Vercel Lambdas
  const users = db.get('users') || [];
  const normDid = normalizeIdStr(sessionUser.deplorix_id).toUpperCase();
  let freshUser = users.find(
    (u) => u && (u.id === sessionUser!.id || (normDid && normalizeIdStr(u.deplorix_id).toUpperCase() === normDid))
  );

  if (!freshUser && isSupabaseConfigured()) {
    try {
      await db.hydrateFromSupabase();
      const refreshedUsers = db.get('users') || [];
      freshUser = refreshedUsers.find(
        (u) => u && (u.id === sessionUser!.id || (normDid && normalizeIdStr(u.deplorix_id).toUpperCase() === normDid))
      );
      if (!freshUser) {
        const suUser =
          (await fetchUserFromSupabase(sessionUser.deplorix_id)) ||
          (await fetchUserFromSupabase(sessionUser.id));
        if (suUser) {
          refreshedUsers.push(suUser);
          freshUser = suUser;
          if (suUser.role === 'STUDENT') {
            const students = db.get('students') || [];
            if (!students.some((s) => s && (s.user_id === suUser.id || normalizeIdStr(s.deplorix_id).toUpperCase() === normDid))) {
              const suStudent = await fetchStudentFromSupabase(suUser.deplorix_id || suUser.id);
              if (suStudent) students.push(suStudent);
            }
          }
        }
      }
    } catch {
      // Non-fatal: fall back to verified stateless session claims
    }
  }

  // Ensure verified user & student profile exist in local memory DB so no route ever hits 404 User/Student Not Found
  const resolvedUser = ensureSessionEntitiesInDb(freshUser || sessionUser, sbStudentClaims);

  if (resolvedUser.status && resolvedUser.status !== 'ACTIVE') {
    return res.status(403).json({
      error: `Account is ${resolvedUser.status.toLowerCase()}. Only ACTIVE accounts can access portal services. Contact administration.`,
    });
  }

  req.user = resolvedUser;
  next();
}

export function optionalAuthMiddleware(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  let token: string | undefined;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7).trim();
  }

  if (!token && (req as any).cookies) {
    token = (req as any).cookies.token || (req as any).cookies.dlx_token;
  }

  if (token) {
    const user = getSession(token);
    if (user) {
      const freshUser = (db.get('users') || []).find((u) => u && u.id === user.id);
      const resolved = freshUser || user;
      if (!resolved.status || resolved.status === 'ACTIVE') {
        req.user = resolved;
      }
    }
  }

  next();
}

export function requireRole(...allowedRoles: Role[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    if (req.user.role === 'SUPER_ADMIN') {
      return next();
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `403 Access Denied: Role '${req.user.role}' does not possess clearance for this operation.`,
      });
    }

    next();
  };
}

export function requirePermission(permission: string) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    if (req.user.role === 'SUPER_ADMIN') {
      return next();
    }

    const permissions = (db.get('permissions') || {})[req.user.role] || [];
    if (!permissions.includes(permission)) {
      return res.status(403).json({
        error: `403 Forbidden: Missing permission '${permission}'.`,
      });
    }

    next();
  };
}
