/**
 * MODULE 01 — tables · Business Service (owner: TV3 — Huy · reviewer: TV4 — Việt)
 * API-01, API-02, API-05 · UC-01 (W4 Baseline §6)
 */
import { withReadSnapshot, type AppDatabase } from '../../db/index.js';
import { calcGrandTotal, canCloseEmpty, canRequestBill, countPendingItems, deriveTableStatus } from '../../shared/contract.js';
import { toIsoDateTime } from '../../shared/datetime.js';
import { isUniqueViolation } from '../../shared/db-errors.js';
import type { SessionDetailDto, TableDto } from '../../shared/dto.js';
import { AppError } from '../../shared/http.js';
import { noteOrNull, toOrderItemDto, toPaymentDto, toSessionDto } from '../../shared/mappers.js';
import { findItemsBySession, findOrdersBySession, findPaymentBySession } from '../../shared/repository-common.js';
import { findSessionWithTable, findTableById, findTablesWithActiveSessions, insertDiningSession } from './repository.js';
import type { TablesService } from './routes.js';

export const ACTIVE_SESSION_CONSTRAINT = 'dining_sessions_one_active_per_table_idx';

export function createTablesService(db: AppDatabase): TablesService {
  return {
    // API-01 — phiên và số món chờ đọc chung 1 snapshot (INT-12)
    async listTables(): Promise<TableDto[]> {
      const rows = await withReadSnapshot(findTablesWithActiveSessions);
      return rows.map(({ table, session, pendingItemCount, readyItemCount }) => ({
        id: table.id,
        code: table.code,
        location: table.location,
        capacity: table.capacity,
        displayStatus: deriveTableStatus(session?.status ?? null),
        activeSession: session
          ? {
              id: session.id,
              status: session.status as 'OPEN' | 'BILL_REQUESTED',
              guestCount: session.guestCount,
              openedAt: toIsoDateTime(session.openedAt),
              pendingItemCount,
              readyItemCount,
            }
          : null,
      }));
    },

    // API-02 · BR-03: dựa vào partial unique index, không kiểm-rồi-ghi (tránh race)
    async openSession(tableId, body) {
      const table = await findTableById(db, tableId);
      if (!table) throw new AppError('TABLE_NOT_FOUND', `Không tìm thấy bàn #${tableId}`);
      try {
        const s = await insertDiningSession(db, {
          tableId,
          guestCount: body.guestCount,
          note: noteOrNull(body.note),
        });
        return toSessionDto(s);
      } catch (e) {
        if (isUniqueViolation(e, ACTIVE_SESSION_CONSTRAINT)) {
          throw new AppError('SESSION_ALREADY_ACTIVE', `Bàn ${table.code} đang có phiên chưa đóng`);
        }
        throw e;
      }
    },

    // API-05 — 4 truy vấn đọc chung 1 snapshot, chạy tuần tự trên cùng kết nối (INT-12)
    async getSessionDetail(sessionId): Promise<SessionDetailDto> {
      const { row, orderRows, items, payment } = await withReadSnapshot(async (tx) => {
        const found = await findSessionWithTable(tx, sessionId);
        if (!found) throw new AppError('SESSION_NOT_FOUND', `Không tìm thấy phiên #${sessionId}`);
        return {
          row: found,
          orderRows: await findOrdersBySession(tx, sessionId),
          items: await findItemsBySession(tx, sessionId),
          payment: await findPaymentBySession(tx, sessionId),
        };
      });
      const s = row.session;
      return {
        ...toSessionDto(s),
        table: row.table,
        orders: orderRows.map((o) => ({
          id: o.id,
          sessionId: o.sessionId,
          roundNumber: o.roundNumber,
          createdAt: toIsoDateTime(o.createdAt),
          note: o.note ?? null,
          items: items.filter((i) => i.orderId === o.id).map(toOrderItemDto),
        })),
        summary: {
          servedTotal: calcGrandTotal(items),
          pendingItemCount: countPendingItems(items),
          canRequestBill: canRequestBill(s.status, items),
          canCloseEmpty: canCloseEmpty(s.status, items),
        },
        payment: payment ? toPaymentDto(payment) : null,
      };
    },
  };
}
