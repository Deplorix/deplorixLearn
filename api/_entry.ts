import type { IncomingMessage, ServerResponse } from 'http';
import app from '../server/app.ts';

/**
 * Vercel Serverless Function Entrypoint (bundled to api/index.js by esbuild).
 * Keeps all server/*.ts imports resolved at build time so Node 22 ESM runs cleanly on Vercel.
 */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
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

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const settle = (error?: Error) => {
        if (settled) return;
        settled = true;
        if (error) reject(error);
        else resolve();
      };
      res.once('finish', () => settle());
      res.once('close', () => settle());
      res.once('error', settle);
      (app as any)(req as any, res as any, (error?: Error) => settle(error));
    });
  } catch (handlerErr) {
    console.error('Unhandled serverless handler error:', handlerErr);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: 'Service temporarily unavailable. Please try again.',
          details: (handlerErr as any)?.message || 'Server error',
        })
      );
    }
  }
}
