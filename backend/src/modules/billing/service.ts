/**
 * MODULE 04 — billing · Business Service (owner: TV3 — Huy · reviewer: TV4 — Việt)
 * API-08, API-09, API-10, API-11 · UC-06, UC-06a, UC-07
 */
import { withReadSnapshot, withSessionLock } from '../../db/index.js';
import {
  calcGrandTotal,
  countPendingItems,
  countServedItems,
} from '../../shared/contract.js';
import { isUniqueViolation } from '../../shared/db-errors.js';
import type { BillDto, DiningSessionDto, PaymentDto } from '../../shared/dto.js';
import { AppError } from '../../shared/http.js';
import { IDEMPOTENT_ROUTES, findReplay, idempotencyScope, saveReplay } from '../../shared/idempotent.js';
import { toPaymentDto, toSessionDto } from '../../shared/mappers.js';
import { findItemsBySession, findPaymentBySession } from '../../shared/repository-common.js';
import { findSessionWithTable, updateSessionStatus } from '../tables/repository.js';
import { insertPayment } from './repository.js';
import type { BillingService } from './routes.js';

export const PAYMENT_UNIQUE_CONSTRAINT = 'payments_session_id_unique';

const notFound = (id: number) => new AppError('SESSION_NOT_FOUND', `Không tìm thấy phiên #${id}`);

export function createBillingService(): BillingService {
  return {
    // API-08 — OPEN → pending = 0 → served > 0
    async requestBill(sessionId): Promise<DiningSessionDto> {
      return withSessionLock(sessionId, async (tx, session) => {
        if (!session) throw notFound(sessionId);
        if (session.status !== 'OPEN') throw new AppError('SESSION_NOT_OPEN', 'Chỉ yêu cầu thanh toán khi phiên đang OPEN');
        const items = await findItemsBySession(tx, sessionId);
        const pending = countPendingItems(items);
        if (pending > 0) throw new AppError('ITEMS_NOT_SERVED', `Còn ${pending} món chưa phục vụ hoặc chưa hủy`);
        if (countServedItems(items) === 0) {
          throw new AppError('SESSION_EMPTY', 'Phiên chưa có món đã phục vụ — dùng "Đóng phiên không thanh toán"');
        }
        return toSessionDto(await updateSessionStatus(tx, sessionId, 'BILL_REQUESTED', null));
      });
    },

    // API-09 — liệt kê mọi dòng; chỉ SERVED billable (kể cả giá 0đ). Đọc chung 1 snapshot (INT-12)
    async getBill(sessionId): Promise<BillDto> {
      const { row, items } = await withReadSnapshot(async (tx) => {
        const found = await findSessionWithTable(tx, sessionId);
        if (!found) throw notFound(sessionId);
        return { row: found, items: await findItemsBySession(tx, sessionId) };
      });
      const total = calcGrandTotal(items);
      return {
        sessionId,
        tableCode: row.table.code,
        sessionStatus: row.session.status,
        lines: items.map((i) => {
          const billable = i.status === 'SERVED';
          return {
            orderItemId: i.id,
            roundNumber: i.roundNumber,
            menuItemName: i.menuItemName,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            lineTotal: billable ? i.quantity * i.unitPrice : 0,
            status: i.status,
            billable,
            rejectReason: i.rejectReason ?? null,
          };
        }),
        subtotal: total,
        discount: 0,
        vat: 0,
        grandTotal: total,
        blockingItemCount: countPendingItems(items),
      };
    },

    // API-10 — replay → 404 → Payment chưa có → BILL_REQUESTED → pending = 0 → served > 0
    // Payment + CLOSED + bản ghi idempotency trong CÙNG transaction (CONTRACT §15)
    async pay(sessionId, body, key) {
      const scope = idempotencyScope(IDEMPOTENT_ROUTES.pay, sessionId, key, body);
      try {
        return await withSessionLock(sessionId, async (tx, session) => {
          type Out = { payment: PaymentDto; session: DiningSessionDto };
          const replay = await findReplay<Out>(tx, scope);
          if (replay) return replay;
          if (!session) throw notFound(sessionId);
          if (await findPaymentBySession(tx, sessionId)) {
            throw new AppError('PAYMENT_ALREADY_EXISTS', 'Phiên đã được thanh toán');
          }
          if (session.status !== 'BILL_REQUESTED') {
            throw new AppError('SESSION_NOT_BILL_REQUESTED', 'Phiên chưa gửi yêu cầu thanh toán');
          }
          const items = await findItemsBySession(tx, sessionId);
          if (countPendingItems(items) > 0) throw new AppError('ITEMS_NOT_SERVED', 'Còn món chưa phục vụ');
          if (countServedItems(items) === 0) throw new AppError('SESSION_EMPTY', 'Phiên không có món đã phục vụ');

          const payment = await insertPayment(tx, {
            sessionId,
            totalAmount: calcGrandTotal(items), // BE tự tính, không nhận tiền từ client
            method: body.method,
          });
          const closed = await updateSessionStatus(tx, sessionId, 'CLOSED', payment.paidAt);
          const out: Out = { payment: toPaymentDto(payment), session: toSessionDto(closed) };
          return saveReplay(tx, scope, out);
        });
      } catch (e) {
        // Lưới an toàn: nếu vẫn đụng UNIQUE(session_id) thì trả đúng mã hợp đồng, transaction đã rollback
        if (isUniqueViolation(e, PAYMENT_UNIQUE_CONSTRAINT)) {
          throw new AppError('PAYMENT_ALREADY_EXISTS', 'Phiên đã được thanh toán');
        }
        throw e;
      }
    },

    // API-11 — OPEN → pending = 0 → served = 0; giữ lịch sử, không tạo Payment
    async closeEmpty(sessionId): Promise<DiningSessionDto> {
      return withSessionLock(sessionId, async (tx, session) => {
        if (!session) throw notFound(sessionId);
        if (session.status !== 'OPEN') throw new AppError('SESSION_NOT_OPEN', 'Phiên không còn OPEN');
        const items = await findItemsBySession(tx, sessionId);
        const pending = countPendingItems(items);
        if (pending > 0) throw new AppError('ITEMS_NOT_SERVED', `Còn ${pending} món chưa phục vụ hoặc chưa hủy`);
        if (countServedItems(items) > 0) {
          throw new AppError('SESSION_NOT_EMPTY', 'Phiên có món đã phục vụ — phải thanh toán để đóng');
        }
        return toSessionDto(await updateSessionStatus(tx, sessionId, 'CLOSED', new Date()));
      });
    },
  };
}
