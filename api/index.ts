import type { IncomingMessage, ServerResponse } from 'http';
import app from '../server/app.ts';

/**
 * Vercel Serverless Function Entrypoint, compiled directly by Vercel from TypeScript.
 * Preserves query strings when reconstructing /api/* paths and handles async completion cleanly.
 */
export default function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const reqAny = req as any;

  let subpath: string | null = null;
  if (reqAny.query) {
    const catchAll = reqAny.query.__path || reqAny.query.path;
    if (catchAll) {
      subpath = Array.isArray(catchAll) ? catchAll.join('/') : String(catchAll);
    }
  }

  let preservedQuery = '';
  if (req.url && req.url.includes('?')) {
    try {
      const parsedUrl = new URL(req.url, 'http://localhost');
      if (!subpath) {
        const paramPath = parsedUrl.searchParams.get('__path') || parsedUrl.searchParams.get('path');
        if (paramPath) {
          subpath = paramPath;
        }
      }
      parsedUrl.searchParams.delete('__path');
      parsedUrl.searchParams.delete('path');
      const qs = parsedUrl.searchParams.toString();
      if (qs) preservedQuery = `?${qs}`;
    } catch {}
  }

  if (subpath) {
    req.url = `/api/${subpath.replace(/^\/+/, '')}${preservedQuery}`;
  } else {
    const proxyUri =
      req.headers['x-forwarded-uri'] ||
      req.headers['x-real-url'] ||
      req.headers['x-original-url'] ||
      req.headers['x-invoke-path'];

    if (
      typeof proxyUri === 'string' &&
      proxyUri &&
      !proxyUri.includes('index.ts') &&
      !proxyUri.includes('index.js') &&
      !proxyUri.includes('/api/index')
    ) {
      req.url = proxyUri.startsWith('/api') ? proxyUri : `/api${proxyUri.startsWith('/') ? '' : '/'}${proxyUri}`;
    } else if (!req.url || !req.url.startsWith('/api')) {
      req.url = `/api${req.url?.startsWith('/') ? '' : '/'}${req.url || ''}`;
    }
  }

  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    res.on('finish', done);
    res.on('close', done);
    try {
      (app as any)(req as any, res as any, done);
    } catch (handlerErr) {
      console.error('Unhandled serverless handler error:', handlerErr);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
          error: 'Service temporarily unavailable. Please try again.',
          details: (handlerErr as any)?.message || 'Server error',
        }));
      }
      done();
    }
  });
}

export { app };
