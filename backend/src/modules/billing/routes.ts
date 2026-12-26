/**
 * MODULE 04 — billing (UC-06, UC-06a, UC-07)
 * Primary APIs: API-08, API-09, API-10, API-11
 */
import { Router } from 'express';
import { z } from 'zod';
import { PAYMENT_METHODS } from '../../shared/contract.js';
import type {
  BillDto,
  CreatePaymentRequest,
  DiningSessionDto,
  PaymentDto,
} from '../../shared/dto.js';
import {
  parseBody,
  parseIdParam,
  requireIdempotencyKey,
  requireRole,
  wrapAsync,
} from '../../shared/http.js';
import type { WireResponse } from '../../shared/idempotent.js';

export const CreatePaymentSchema = z.object({
  method: z.enum(PAYMENT_METHODS),
});

export interface BillingService {
  /**
   * API-08: gửi yêu cầu thanh toán (WAITER hoặc MANAGER).
   * Thứ tự guard: OPEN → pending === 0 (409 ITEMS_NOT_SERVED) → served > 0 (409 SESSION_EMPTY).
   */
  requestBill(sessionId: number): Promise<DiningSessionDto>;

  /** API-09: xem phiếu tính tiền (tất cả dòng để đối soát; chỉ SERVED có billable = true & cộng vào tổng). */
  getBill(sessionId: number): Promise<BillDto>;

  /**
   * API-10: xác nhận thanh toán & đóng phiên nguyên tử (MANAGER only, Idempotency-Key bắt buộc).
   * Thứ tự guard: replay/conflict → Payment chưa tồn tại (409 PAYMENT_ALREADY_EXISTS) →
   * BILL_REQUESTED (409 SESSION_NOT_BILL_REQUESTED) → pending === 0 → served > 0.
   */
  pay(
    sessionId: number,
    body: CreatePaymentRequest,
    idempotencyKey: string,
  ): Promise<WireResponse<{ payment: PaymentDto; session: DiningSessionDto }>>;

  /**
   * API-11: đóng phiên không thanh toán (WAITER hoặc MANAGER).
   * Thứ tự guard: OPEN → pending === 0 (409 ITEMS_NOT_SERVED) → served === 0 (409 SESSION_NOT_EMPTY).
   * Giữ nguyên lịch sử Orders / OrderItems; không tạo Payment.
   */
  closeEmpty(sessionId: number): Promise<DiningSessionDto>;
}

export function billingRouter(svc: BillingService): Router {
  const r = Router();

  // API-08 · UC-06 · WAITER, MANAGER
  r.post(
    '/dining-sessions/:sessionId/bill-request',
    wrapAsync(async (req, res) => {
      const sessionId = parseIdParam(req, 'sessionId');
      res.json({ data: await svc.requestBill(sessionId) });
    }),
  );

  // API-09 · UC-06, UC-07 · WAITER, MANAGER
  r.get(
    '/dining-sessions/:sessionId/bill',
    wrapAsync(async (req, res) => {
      const sessionId = parseIdParam(req, 'sessionId');
      res.json({ data: await svc.getBill(sessionId) });
    }),
  );

  // API-10 · UC-07 · MANAGER only · Idempotency-Key bắt buộc
  r.post(
    '/dining-sessions/:sessionId/payments',
    requireRole('MANAGER'),
    requireIdempotencyKey,
    wrapAsync(async (req, res) => {
      const sessionId = parseIdParam(req, 'sessionId');
      const body = parseBody(CreatePaymentSchema, req);
      const out = await svc.pay(sessionId, body, req.idempotencyKey!);
      res.status(out.statusCode).json(out.body);
    }),
  );

  // API-11 · UC-06a · WAITER, MANAGER
  r.post(
    '/dining-sessions/:sessionId/close-empty',
    wrapAsync(async (req, res) => {
      const sessionId = parseIdParam(req, 'sessionId');
      res.json({ data: await svc.closeEmpty(sessionId) });
    }),
  );

  return r;
}
