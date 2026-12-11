import type { Request, Response, NextFunction } from 'express';

export interface RateLimitOptions {
  windowMs: number;        // Time window in milliseconds
  max: number;             // Maximum requests within window
  message?: string;        // Custom rejection error message
  keyGenerator?: (req: Request) => string;
  skip?: (req: Request) => boolean;
  statusCode?: number;
}

interface ClientBucket {
  count: number;
  resetAt: number;
}

/**
 * Creates an Express rate limiting middleware function
 */
export function createRateLimiter(options: RateLimitOptions) {
  const {
    windowMs,
    max,
    message = 'Too many requests from this IP or user. Please try again later.',
    statusCode = 429,
    keyGenerator = (req: Request) => {
      const forwarded = req.headers['x-forwarded-for'];
      const ip =
        (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
        req.ip ||
        req.socket?.remoteAddress ||
        '127.0.0.1';
      // Also combine with user ID if authenticated for finer-grained control
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        return `${ip}_${authHeader.substring(7, 25)}`;
      }
      return ip;
    },
    skip = () => false
  } = options;

  // In-memory store with automatic periodic cleanup
  const store = new Map<string, ClientBucket>();

  // Run cleanup every 2 minutes
  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of store.entries()) {
      if (bucket.resetAt <= now) {
        store.delete(key);
      }
    }
  }, 2 * 60 * 1000);

  // Unref interval to allow graceful server shutdown
  if (cleanupInterval.unref) {
    cleanupInterval.unref();
  }

  return (req: Request, res: Response, next: NextFunction) => {
    if (skip(req)) {
      return next();
    }

    const key = keyGenerator(req);
    const now = Date.now();
    let bucket = store.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = {
        count: 1,
        resetAt: now + windowMs
      };
      store.set(key, bucket);
    } else {
      bucket.count++;
    }

    const remaining = Math.max(0, max - bucket.count);
    const resetSeconds = Math.ceil((bucket.resetAt - now) / 1000);

    // Enforce standard RateLimit HTTP headers
    res.setHeader('X-RateLimit-Limit', max.toString());
    res.setHeader('X-RateLimit-Remaining', remaining.toString());
    res.setHeader('X-RateLimit-Reset', Math.ceil(bucket.resetAt / 1000).toString());

    if (bucket.count > max) {
      res.setHeader('Retry-After', resetSeconds.toString());
      console.warn(`⚠️ [RateLimit Shield] High traffic throttle engaged for key: ${key.substring(0, 16)}... Path: ${req.path}`);
      return res.status(statusCode).json({
        error: message,
        retry_after_seconds: resetSeconds,
        limit: max,
        remaining: 0,
        status: statusCode
      });
    }

    next();
  };
}

// 1. General API High-Availability Rate Limiter (15,000 req / minute for high concurrency & campus NAT)
export const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 15000,
  message: 'High availability rate limit exceeded. Please throttle concurrent requests to prevent server abuse.'
});

// 2. High Concurrency Authentication Limiter (120 attempts / 5 minutes)
export const authRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 120,
  message: 'Security Sentinel: Too many authentication attempts. Temporarily locked for 5 minutes to prevent credential abuse.'
});

// 3. Backup Export/Import Protection Limiter (20 operations / 5 minutes)
export const backupRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 20,
  message: 'Data Redundancy Guard: Export/Import rate limit reached. Please wait before triggering another bulk operation.'
});

// 4. Financial Invoice Generation Limiter (60 invoices / 5 minutes)
export const invoiceRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 60,
  message: 'Billing Sentinel: High frequency invoice generation throttled to prevent duplicate billing.'
});
