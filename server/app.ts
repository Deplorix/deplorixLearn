import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { db } from './db.ts';
import { apiRouter } from './api.ts';
import { apiRateLimiter, authRateLimiter } from './rateLimiter.ts';
import {
  requestCorrelationMiddleware,
  centralizedErrorHandler,
  apiNotFoundHandler,
} from './errorLogger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();

// Determine allowed origins dynamically for local dev, Vercel preview, and production domains
const envOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim())
  : [];

const defaultAllowedOrigins = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
  process.env.APP_URL,
  process.env.FRONTEND_URL,
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
  process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : undefined,
  process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined,
  ...envOrigins,
].filter(Boolean) as string[];

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true; // Allow same-origin, curl, and server-to-server requests
  if (defaultAllowedOrigins.includes(origin)) return true;
  // Allow Vercel preview deployments for this project if running on Vercel
  if (process.env.VERCEL && /^https:\/\/[a-z0-9-]+(?:-[a-z0-9-]+)*\.vercel\.app$/i.test(origin)) {
    return true;
  }
  return false;
}

// 1. CORS Configuration with strict allowlist & credential support
app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin rejected: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Accept',
      'X-CSRF-Token',
      'Cache-Control',
      'X-Request-Id',
    ],
    exposedHeaders: ['Set-Cookie', 'X-Request-Id'],
  })
);

// 2. Cookie Parser Middleware (Extracts req.cookies for seamless JWT & session tokens)
app.use(cookieParser());

// 2.1. Request Correlation & Observability Middleware (Logs failures & populates audit trail)
app.use(requestCorrelationMiddleware);

// 3. Request Body Parser with Vercel Serverless Pre-parsed Body Protection
app.use((req, res, next) => {
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) {
      try {
        req.body = JSON.parse((req.body as Buffer).toString('utf-8'));
      } catch {}
    } else if (typeof req.body === 'string') {
      try {
        req.body = JSON.parse(req.body);
      } catch {
        // Leave string if not JSON
      }
    }
    (req as any)._body = true;
    return next();
  }
  next();
});

app.use((req, res, next) => {
  if ((req as any)._body) {
    return next();
  }
  express.json({ limit: '10mb' })(req, res, (err) => {
    if (err) {
      console.warn('Malformed JSON request intercepted:', err);
      return res.status(400).json({ error: 'Malformed JSON payload.' });
    }
    if ((req as any)._body) {
      return next();
    }
    express.urlencoded({ extended: true, limit: '10mb' })(req, res, next);
  });
});

// 4. Process-level crash immunity: Never allow unhandled async rejections or exceptions to kill the server/lambda
process.on('uncaughtException', (err) => {
  console.error('🛡️ [Firewall Sentinel] Intercepted uncaught exception, maintaining server uptime:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('🛡️ [Firewall Sentinel] Intercepted unhandled rejection, maintaining server uptime:', reason);
});

// 5. Anti-Slowloris / Request Timeout Protection Guard (15s standard, 60s for AI generation endpoints, skip SSE stream)
app.use((req, res, next) => {
  if (req.path === '/api/realtime/events' || req.path === '/realtime/events') {
    return next();
  }
  if (typeof res.setTimeout === 'function') {
    try {
      const timeoutMs = req.path.startsWith('/api/ai/') ? 60000 : 15000;
      res.setTimeout(timeoutMs, () => {
        if (!res.headersSent) {
          res.status(408).json({ error: 'Request timeout: Server protected from slowloris traffic.' });
        }
      });
    } catch {}
  }
  next();
});

// 6. Comprehensive Multi-Directional Security Firewall Middleware
app.use((req, res, next) => {
  const rawUrl = req.url || '';
  const rawPath = req.path || '';

  // Block Path Traversal Attacks
  if (rawUrl.includes('../') || rawUrl.includes('..\\') || rawUrl.includes('%2e%2e')) {
    return res.status(403).json({ error: 'Firewall Block: Directory traversal attack detected.' });
  }

  // Block Malicious Probes & Common Hacker Exploit Scans
  const maliciousScanPatterns = [
    /\.env/i,
    /wp-login/i,
    /wp-admin/i,
    /phpmyadmin/i,
    /\.git/i,
    /cgi-bin/i,
    /etc\/passwd/i,
    /win\.ini/i,
    /actuator\/health/i,
  ];
  if (maliciousScanPatterns.some((pattern) => pattern.test(rawPath))) {
    return res.status(403).json({ error: 'Firewall Block: Unauthorized endpoint scanning detected.' });
  }

  // Deep SQL Injection & Dangerous Script Signature Inspection
  const queryStr = JSON.stringify(req.query || {});
  const sqlInjectionPatterns = [
    /\b(UNION\s+SELECT|INSERT\s+INTO|DROP\s+TABLE|DELETE\s+FROM)\b/i,
    /\bOR\s+1\s*=\s*1\b/i,
  ];
  if (sqlInjectionPatterns.some((pattern) => pattern.test(queryStr))) {
    return res.status(400).json({ error: 'Firewall Block: Malformed SQL injection pattern rejected.' });
  }

  next();
});

// 7. Enforce High-Availability Rate Limiting Middleware
app.use('/api/auth/login', authRateLimiter);
app.use('/api', apiRateLimiter);

// 8. Industry-Standard Security Hardening Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// 9. Anti-Prototype Pollution & Input Sanitization Protection
app.use((req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    const sanitize = (obj: any): any => {
      if (!obj || typeof obj !== 'object') return obj;
      if (Array.isArray(obj)) return obj.map(sanitize);
      const clean: any = {};
      for (const key of Object.keys(obj)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
        let val = obj[key];
        if (typeof val === 'string') {
          // Strip dangerous script tags while preserving markdown and valid content
          val = val.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
        } else if (typeof val === 'object') {
          val = sanitize(val);
        }
        clean[key] = val;
      }
      return clean;
    };
    req.body = sanitize(req.body);
  }
  next();
});

// 10. Health check endpoint for monitoring & Vercel deployment verification
app.get(['/api/health', '/health'], (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    serverless: !!process.env.VERCEL,
  });
});

// 10.5 Automatic cross-Lambda Supabase hydration (cached via short TTL)
// Skip /health, /realtime/events, and /auth/login (login runs lightweight hydrateAuthFromSupabase)
app.use('/api', async (req, _res, next) => {
  if (req.path !== '/health' && req.path !== '/realtime/events' && req.path !== '/auth/login') {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        db.hydrateFromSupabase(),
        new Promise((resolve) => {
          timer = setTimeout(resolve, 2000);
        }),
      ]);
    } catch {} finally {
      if (timer) clearTimeout(timer);
    }
  }
  next();
});

// 11. Mount API endpoints
app.use('/api', apiRouter);

// 12. Fallback router for serverless if rewrite strips the /api prefix
app.use((req, res, next) => {
  const serverlessApiPaths = [
    '/auth',
    '/profile',
    '/presence',
    '/student',
    '/students',
    '/mentor',
    '/mentors',
    '/bde',
    '/bdes',
    '/admin',
    '/superadmin',
    '/courses',
    '/modules',
    '/lessons',
    '/quizzes',
    '/classes',
    '/attendance',
    '/assignments',
    '/assessments',
    '/projects',
    '/portfolio',
    '/portfolios',
    '/resumes',
    '/invoices',
    '/payments',
    '/expenses',
    '/leads',
    '/audit',
    '/system',
    '/gamification',
    '/curriculum',
    '/goals',
    '/daily-goals',
    '/social',
    '/social-monitor',
    '/roadmap',
    '/search',
    '/notifications',
    '/materials',
    '/leetcode',
    '/certificates',
    '/offer-letters',
    '/meetings',
    '/chat',
    '/messages',
    '/dashboard',
    '/stats',
    '/health',
    '/activity',
    '/activities',
    '/batches',
  ];
  if (serverlessApiPaths.some((p) => req.path.startsWith(p))) {
    return apiRouter(req, res, next);
  }
  next();
});

// 13. Serve static assets directly
const assetsPath = path.resolve(__dirname, '..', 'src', 'assets');
app.use('/src/assets', express.static(assetsPath));
app.use('/assets', express.static(assetsPath));

// 14. API 404 Fallback Handler
app.use('/api', apiNotFoundHandler);

// 15. Centralized Error Handling Middleware (Logs failures & registers incident audit trails)
app.use(centralizedErrorHandler);

export default app;
