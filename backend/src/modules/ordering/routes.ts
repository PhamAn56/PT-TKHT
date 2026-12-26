/**
 * MODULE 02 — ordering (UC-02)
 * Primary APIs: API-03, API-04
 */
import { Router } from 'express';
import { z } from 'zod';
import { MAX_INT32 } from '../../shared/contract.js';
import type { CreateOrderRequest, MenuItemDto, OrderDto } from '../../shared/dto.js';
import {
  parseBody,
  parseIdParam,
  requireIdempotencyKey,
  requireRole,
  wrapAsync,
} from '../../shared/http.js';
import type { WireResponse } from '../../shared/idempotent.js';

const optNote = z.string().trim().max(200).optional();

export const CreateOrderSchema = z.object({
  note: optNote,
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().min(1).max(MAX_INT32),
        quantity: z.number().int().min(1).max(99), // BR-05
        note: optNote,
      }),
    )
    .min(1)
    .max(30),
});

export interface OrderingService {
  /** API-03: toàn bộ thực đơn (bao gồm món isAvailable = false) */
  listMenuItems(): Promise<MenuItemDto[]>;
  /**
   * API-04: tạo Order mới trong transaction có khóa hàng DiningSession (SELECT ... FOR UPDATE):
   * - Kiểm replay / conflict theo (route, sessionId, idempotencyKey) và hash payload chuẩn hóa
   * - Kiểm phiên OPEN, menuItem tồn tại & isAvailable, chống tràn INT32 tổng giá trị gốc
   * - Cấp roundNumber tuần tự, snapshot unit_price_snapshot, lưu Order + OrderItems + replay nguyên tử
   */
  createOrder(sessionId: number, body: CreateOrderRequest, idempotencyKey: string): Promise<WireResponse<OrderDto>>;
}

export function orderingRouter(svc: OrderingService): Router {
  const r = Router();

  // API-03 · UC-02 · WAITER, MANAGER
  r.get('/menu-items', wrapAsync(async (_req, res) => res.json({ data: await svc.listMenuItems() })));

  // API-04 · UC-02 · WAITER only · Idempotency-Key bắt buộc
  r.post(
    '/dining-sessions/:sessionId/orders',
    requireRole('WAITER'),
    requireIdempotencyKey,
    wrapAsync(async (req, res) => {
      const sessionId = parseIdParam(req, 'sessionId');
      const body = parseBody(CreateOrderSchema, req);
      const out = await svc.createOrder(sessionId, body, req.idempotencyKey!);
      res.status(out.statusCode).json(out.body);
    }),
  );

  return r;
}
