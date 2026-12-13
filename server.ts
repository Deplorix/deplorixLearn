import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { app } from './server/app.ts';
import { db } from './server/db.ts';
import { startBackgroundWorkers } from './server/cronWorkerService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const watchOptions = disableHmr
      ? null
      : {
          ignored: [
            '**/data/**',
            '**/api/**',
            '**/server/**',
            '**/scripts/**',
            '**/supabase/**',
            '**/dist/**',
            '**/dev-dist/**',
          ],
        };
    // Mount Vite dev server middlewares for dynamic SPA serving in development
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        watch: watchOptions,
      },
      appType: 'spa',
      plugins: disableHmr
        ? [
            {
              name: 'disable-vite-hmr-websocket',
              enforce: 'post',
              transform(code, id) {
                if (id.replace(/\\/g, '/').endsWith('/vite/dist/client/client.mjs')) {
                  return code
                    .replace(
                      'this.transport.send(payload).catch((err) => {',
                      'Promise.resolve(payload).catch((err) => {'
                    )
                    .replace(
                      'transport.connect(createHMRHandler(handleMessage));',
                      '// HMR WebSocket disabled (DISABLE_HMR=true)'
                    );
                }
              },
            },
          ]
        : [],
    });
    app.use(vite.middlewares);
  }

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Stop the existing process or run with a different port (e.g. $env:PORT=3001; npm run dev).`);
    } else {
      console.error('HTTP server error:', err);
    }
    process.exit(1);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`DeploriX Learn full-stack platform live on http://0.0.0.0:${PORT}`);
    // Pre-warm in-memory state from Supabase (no local JSON file storage)
    db.hydrateFromSupabase(true).catch((err) => {
      console.warn('Supabase startup hydration notice:', err);
    });
    // Start LinkedIn 90-Day Post Publisher & GitHub Daily Activity Poller safely
    try {
      startBackgroundWorkers();
    } catch (err) {
      console.warn('Background worker startup notice:', err);
    }
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup failure:', err);
  process.exit(1);
});
