import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';
import type { AuthenticatedRequest } from './auth.ts';
import type { Role } from './types.ts';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      _startTime?: number;
    }
  }
}

/**
 * Request Correlation & Observability Middleware
 * Assigns unique request IDs, measures execution duration, and logs HTTP 4xx/5xx failures
 * to both Vercel's JSON serverless console output and the system audit trail.
 */
export function requestCorrelationMiddleware(req: Request, res: Response, next: NextFunction) {
  const incomingId = req.headers['x-request-id'] || req.headers['x-vercel-id'];
  const requestId =
    typeof incomingId === 'string'
      ? incomingId
      : `req_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

  req.requestId = requestId;
  req._startTime = Date.now();
  res.setHeader('X-Request-Id', requestId);

  // Capture response completion for failure logging and audit trail
  res.on('finish', () => {
    const durationMs = req._startTime ? Date.now() - req._startTime : 0;
    const statusCode = res.statusCode;

    // Only audit and alert on HTTP failures (status >= 400)
    if (statusCode >= 400) {
      const forwarded = req.headers['x-forwarded-for'];
      const ip =
        (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
        req.ip ||
        req.socket?.remoteAddress ||
        '127.0.0.1';

      const authReq = req as AuthenticatedRequest;
      const actor = authReq.user
        ? {
            id: authReq.user.id,
            deplorix_id: authReq.user.deplorix_id,
            name: authReq.user.name,
            role: authReq.user.role,
          }
        : {
            id: 'guest',
            deplorix_id: 'GUEST',
            name: 'Anonymous Client',
            role: 'STUDENT' as Role,
          };

      const isServerError = statusCode >= 500;
      const actionType = isServerError ? `API_SERVER_ERROR_${statusCode}` : `API_CLIENT_ERROR_${statusCode}`;

      // 1. Structured JSON logger for Vercel Serverless Function Observability
      console.error(
        JSON.stringify({
          level: isServerError ? 'ERROR' : 'WARN',
          timestamp: new Date().toISOString(),
          type: 'API_HTTP_FAILURE',
          requestId,
          method: req.method,
          url: req.originalUrl || req.url,
          path: req.path,
          statusCode,
          durationMs,
          clientIp: ip,
          actor: {
            id: actor.id,
            deplorix_id: actor.deplorix_id,
            role: actor.role,
          },
          userAgent: req.headers['user-agent'] || 'Unknown',
        })
      );

      // 2. Persistent system audit trail for admin dashboard review
      try {
        db.logAudit(
          actor,
          actionType,
          'API_ENDPOINT',
          `[HTTP ${statusCode}] ${req.method} ${req.originalUrl || req.url} failed in ${durationMs}ms from ${ip}`,
          `${req.method} ${req.path}`,
          ip,
          {
            status_code: statusCode,
            request_id: requestId,
            method: req.method,
            path: req.originalUrl || req.url,
          }
        );
      } catch (auditErr) {
        console.warn('Failed to record error audit log:', (auditErr as any)?.message || auditErr);
      }
    }
  });

  next();
}

/**
 * Centralized Error Handling Middleware
 * Intercepts uncaught route exceptions, defangs stack traces for security,
 * emits detailed diagnostics to Vercel logs, records critical audit events,
 * and sends standardized JSON error payloads.
 */
export function centralizedErrorHandler(
  err: any,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
) {
  const statusCode =
    typeof err.status === 'number' && err.status >= 400
      ? err.status
      : typeof err.statusCode === 'number' && err.statusCode >= 400
      ? err.statusCode
      : 500;

  const durationMs = req._startTime ? Date.now() - req._startTime : 0;
  const incomingId = req.headers?.['x-request-id'] || req.headers?.['x-vercel-id'];
  const requestId =
    req.requestId ||
    (typeof incomingId === 'string' ? incomingId : `req_${Date.now()}`);
  const forwarded = req.headers['x-forwarded-for'];
  const ip =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
    req.ip ||
    req.socket?.remoteAddress ||
    '127.0.0.1';

  const authReq = req as AuthenticatedRequest;
  const actor = authReq.user
    ? {
        id: authReq.user.id,
        deplorix_id: authReq.user.deplorix_id,
        name: authReq.user.name,
        role: authReq.user.role,
      }
    : {
        id: 'system',
        deplorix_id: 'SYSTEM',
        name: 'System Error Catcher',
        role: 'SUPER_ADMIN' as Role,
      };

  const errorMessage = err.message || 'An unexpected internal server error occurred.';
  const errorCode = err.code || (statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'BAD_REQUEST');
  const stackSnippet = err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : 'No stack';

  // 1. High-fidelity Vercel serverless error logging
  console.error(
    JSON.stringify({
      level: 'ERROR',
      timestamp: new Date().toISOString(),
      type: 'UNHANDLED_API_EXCEPTION',
      requestId,
      method: req.method,
      url: req.originalUrl || req.url,
      statusCode,
      durationMs,
      errorCode,
      errorMessage,
      stack: err.stack,
      clientIp: ip,
      actor: {
        id: actor.id,
        deplorix_id: actor.deplorix_id,
      },
    })
  );

  // 2. Audit trail persistence
  try {
    db.logAudit(
      actor,
      'UNHANDLED_EXCEPTION',
      'API_EXCEPTION',
      `Crash on ${req.method} ${req.originalUrl || req.url}: ${errorMessage} (${stackSnippet})`,
      `${req.method} ${req.path}`,
      ip,
      {
        status_code: statusCode,
        request_id: requestId,
        method: req.method,
        path: req.originalUrl || req.url,
      }
    );
  } catch (auditErr) {
    console.warn('Failed to record exception audit trail:', (auditErr as any)?.message || auditErr);
  }

  // 3. Clean JSON response to client
  if (!res.headersSent) {
    res.status(statusCode).json({
      error: errorMessage,
      code: errorCode,
      requestId,
      statusCode,
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * 404 Not Found Middleware for API routes
 */
export function apiNotFoundHandler(req: Request, res: Response) {
  const requestId = req.requestId || `req_${Date.now()}`;
  res.status(404).json({
    error: `API route ${req.method} ${req.originalUrl || req.url} not found.`,
    code: 'ROUTE_NOT_FOUND',
    requestId,
    statusCode: 404,
    timestamp: new Date().toISOString(),
  });
}
