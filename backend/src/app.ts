import express from 'express';
import { errorHandler } from './middleware/http.js';
import { apiRouter } from './routes/index.js';
import type { Services } from './services/types.js';

export function createApp(services: Services) {
  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.get('/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/v1', apiRouter(services));
  app.use((_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Không có endpoint' } }));
  app.use(errorHandler);
  return app;
}
