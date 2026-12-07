/**
 * MODULE 03 — service (UC-03, UC-04, UC-05)
 * Primary APIs: API-06, API-07
 */
import { Router } from 'express';
import { z } from 'zod';
import { ORDER_ITEM_STATUSES, type OrderItemStatus, type Role } from '../../shared/contract.js';
import type { KitchenItemDto, OrderItemDto, UpdateOrderItemStatusRequest } from '../../shared/dto.js';
import { parseBody, parseIdParam, requireRole, wrapAsync } from '../../shared/http.js';

export const KitchenQuerySchema = z
  .string()
  .default('NEW,PREPARING,READY')
  .transform((s) => s.split(',').map((x) => x.trim()))
  .pipe(z.array(z.enum(ORDER_ITEM_STATUSES)).min(1));

export const UpdateOrderItemStatusSchema = z
  .object({
    status: z.enum(ORDER_ITEM_STATUSES),
    rejectReason: z.string().trim().min(1).max(200).optional(),
  })
  .refine((b) => b.status !== 'REJECTED' || !!b.rejectReason, {
    message: 'Báo hết món phải có rejectReason (1..200 ký tự)',
    path: ['rejectReason'],
  });

export interface ServiceModuleService {
  /** API-06: bảng bếp/quầy bia (mặc định NEW,PREPARING,READY; sắp xếp orderedAt ASC, id ASC) */
  listKitchenItems(statuses: OrderItemStatus[]): Promise<KitchenItemDto[]>;
  /**
   * API-07: chuyển trạng thái dòng món trong transaction có khóa hàng DiningSession:
   * - Thứ tự guard: phiên OPEN (409 SESSION_NOT_OPEN) → cặp chuyển hợp lệ (409 INVALID_STATUS_TRANSITION) → quyền role (403 FORBIDDEN_ROLE)
   * - REJECTED không tự đổi MenuItem.isAvailable
   */
  updateOrderItemStatus(
    itemId: number,
    role: Role,
    body: UpdateOrderItemStatusRequest,
  ): Promise<OrderItemDto>;
}

export function serviceRouter(svc: ServiceModuleService): Router {
  const r = Router();

  // API-06 · UC-04 · MANAGER only
  r.get(
    '/order-items',
    requireRole('MANAGER'),
    wrapAsync(async (req, res) => {
      const raw = req.query.status;
      const statuses = KitchenQuerySchema.parse(raw === undefined ? undefined : raw);
      res.json({ data: await svc.listKitchenItems(statuses) });
    }),
  );

  // API-07 · UC-03, UC-04, UC-05 · WAITER / MANAGER theo cặp chuyển trạng thái
  r.patch(
    '/order-items/:itemId/status',
    wrapAsync(async (req, res) => {
      const itemId = parseIdParam(req, 'itemId');
      const body = parseBody(UpdateOrderItemStatusSchema, req);
      res.json({ data: await svc.updateOrderItemStatus(itemId, req.role, body) });
    }),
  );

  return r;
}
