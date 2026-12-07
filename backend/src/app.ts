import express, { Router } from 'express';
import { billingRouter } from './modules/billing/routes.js';
import { orderingRouter } from './modules/ordering/routes.js';
import { serviceRouter } from './modules/service/routes.js';
import { tablesRouter } from './modules/tables/routes.js';
import { errorHandler, readRole } from './shared/http.js';
import type { Services } from './shared/services.js';

export function createApp(services: Services) {
  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.get('/health', (_req, res) => res.json({ ok: true }));

  const v1 = Router();
  v1.use(readRole);
  v1.use(tablesRouter(services));
  v1.use(orderingRouter(services));
  v1.use(serviceRouter(services));
  v1.use(billingRouter(services));

  app.use('/api/v1', v1);
  app.use((_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Không có endpoint' } }));
  app.use(errorHandler);
  return app;
}
