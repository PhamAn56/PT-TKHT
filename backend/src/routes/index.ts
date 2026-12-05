/**
 * 11 endpoint /api/v1 (mục 5.1). TV3 đã gắn sẵn: role guard, Idempotency-Key, validate Zod.
 * TV4: chỉ cần hiện thực các hàm trong `services` (interface ở services/types.ts) bằng PostgreSQL.
 */
import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  parseBody,
  parseIdParam,
  readRole,
  requireIdempotencyKey,
  requireRole,
} from '../middleware/http.js';
import type { Services } from '../services/types.js';
import {
  CreateOrderSchema,
  CreatePaymentSchema,
  KitchenQuerySchema,
  OpenSessionSchema,
  UpdateOrderItemStatusSchema,
} from './schemas.js';

type H = (req: Request, res: Response) => Promise<unknown>;
const wrap = (h: H) => (req: Request, res: Response, next: NextFunction) => h(req, res).catch(next);

export function apiRouter(svc: Services): Router {
  const r = Router();
  r.use(readRole);

  // API-01 · UC-01
  r.get('/tables', wrap(async (_req, res) => res.json({ data: await svc.listTables() })));

  // API-02 · UC-01
  r.post(
    '/tables/:tableId/dining-sessions',
    requireRole('WAITER'),
    wrap(async (req, res) => {
      const body = parseBody(OpenSessionSchema, req);
      res.status(201).json({ data: await svc.openSession(parseIdParam(req, 'tableId'), body) });
    }),
  );

  // API-03 · UC-02
  r.get('/menu-items', wrap(async (_req, res) => res.json({ data: await svc.listMenuItems() })));

  // API-04 · UC-02 · Idempotency
  r.post(
    '/dining-sessions/:sessionId/orders',
    requireRole('WAITER'),
    requireIdempotencyKey,
    wrap(async (req, res) => {
      const body = parseBody(CreateOrderSchema, req);
      const out = await svc.createOrder(parseIdParam(req, 'sessionId'), body, req.idempotencyKey!);
      res.status(201).json({ data: out });
    }),
  );

  // API-05
  r.get(
    '/dining-sessions/:sessionId',
    wrap(async (req, res) => res.json({ data: await svc.getSessionDetail(parseIdParam(req, 'sessionId')) })),
  );

  // API-06 · UC-04
  r.get(
    '/order-items',
    requireRole('MANAGER'),
    wrap(async (req, res) => {
      const statuses = KitchenQuerySchema.parse(req.query.status ?? undefined);
      res.json({ data: await svc.listKitchenItems(statuses) });
    }),
  );

  // API-07 · UC-03/04/05 — quyền theo cặp (from → to) kiểm tra trong service bằng checkOrderItemTransition
  r.patch(
    '/order-items/:itemId/status',
    wrap(async (req, res) => {
      const body = parseBody(UpdateOrderItemStatusSchema, req);
      res.json({ data: await svc.updateOrderItemStatus(parseIdParam(req, 'itemId'), req.role, body) });
    }),
  );

  // API-08 · UC-06
  r.post(
    '/dining-sessions/:sessionId/bill-request',
    wrap(async (req, res) => res.json({ data: await svc.requestBill(parseIdParam(req, 'sessionId')) })),
  );

  // API-09
  r.get(
    '/dining-sessions/:sessionId/bill',
    wrap(async (req, res) => res.json({ data: await svc.getBill(parseIdParam(req, 'sessionId')) })),
  );

  // API-10 · UC-07 · Idempotency
  r.post(
    '/dining-sessions/:sessionId/payments',
    requireRole('MANAGER'),
    requireIdempotencyKey,
    wrap(async (req, res) => {
      const body = parseBody(CreatePaymentSchema, req);
      const out = await svc.pay(parseIdParam(req, 'sessionId'), body, req.idempotencyKey!);
      res.status(201).json({ data: out });
    }),
  );

  // API-11
  r.post(
    '/dining-sessions/:sessionId/close-empty',
    wrap(async (req, res) => res.json({ data: await svc.closeEmpty(parseIdParam(req, 'sessionId')) })),
  );

  return r;
}
