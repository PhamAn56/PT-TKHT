/**
 * MODULE 01 — tables (UC-01 & truy vấn chi tiết phiên)
 * Primary APIs: API-01, API-02, API-05
 */
import { Router } from 'express';
import { z } from 'zod';
import type { DiningSessionDto, OpenSessionRequest, SessionDetailDto, TableDto } from '../../shared/dto.js';
import { parseBody, parseIdParam, requireRole, wrapAsync } from '../../shared/http.js';

export const OpenSessionSchema = z.object({
  guestCount: z.number().int().min(1).max(50),
  note: z.string().trim().max(200).optional(),
});

export interface TablesService {
  /** API-01: danh sách bàn + trạng thái dẫn xuất (TECH-04) */
  listTables(): Promise<TableDto[]>;
  /** API-02: mở phiên OPEN; bắt unique violation 23505 → 409 SESSION_ALREADY_ACTIVE */
  openSession(tableId: number, body: OpenSessionRequest): Promise<DiningSessionDto>;
  /** API-05: chi tiết phiên, orders, summary (canRequestBill/canCloseEmpty theo CONTRACT.md), payment */
  getSessionDetail(sessionId: number): Promise<SessionDetailDto>;
}

export function tablesRouter(svc: TablesService): Router {
  const r = Router();

  // API-01 · UC-01 · WAITER, MANAGER
  r.get('/tables', wrapAsync(async (_req, res) => res.json({ data: await svc.listTables() })));

  // API-02 · UC-01 · WAITER only
  r.post(
    '/tables/:tableId/dining-sessions',
    requireRole('WAITER'),
    wrapAsync(async (req, res) => {
      const tableId = parseIdParam(req, 'tableId');
      const body = parseBody(OpenSessionSchema, req);
      res.status(201).json({ data: await svc.openSession(tableId, body) });
    }),
  );

  // API-05 · UC-05, UC-06 · WAITER, MANAGER
  r.get(
    '/dining-sessions/:sessionId',
    wrapAsync(async (req, res) => {
      const sessionId = parseIdParam(req, 'sessionId');
      res.json({ data: await svc.getSessionDetail(sessionId) });
    }),
  );

  return r;
}
