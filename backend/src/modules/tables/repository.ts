/**
 * MODULE 01 — tables · Repository / Data Access (owner: TV4 — Việt · reviewer: TV3 — Huy)
 * Hàm theo W4 Baseline §6.5. Chỉ truy vấn, không quyết định nghiệp vụ.
 */
import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import { schema } from '../../db/index.js';
import { PENDING_ITEM_STATUSES, type SessionStatus } from '../../shared/contract.js';
import { findTableById, type Q } from '../../shared/repository-common.js';

const { diningSessions, orderItems, orders, tables } = schema;

export { findTableById };

/** Toàn bộ bàn + phiên chưa CLOSED (nếu có) + số dòng chờ / sẵn sàng của phiên đó */
export async function findTablesWithActiveSessions(q: Q) {
  const rows = await q
    .select({ table: tables, session: diningSessions })
    .from(tables)
    .leftJoin(
      diningSessions,
      and(eq(diningSessions.tableId, tables.id), ne(diningSessions.status, 'CLOSED')),
    )
    .orderBy(asc(tables.code));

  const activeIds = rows.map((r) => r.session?.id).filter((id): id is number => id != null);
  const counts = activeIds.length
    ? await q
        .select({
          sessionId: orders.sessionId,
          pending: sql<number>`count(*) filter (where ${orderItems.status} in ('NEW','PREPARING','READY'))::int`,
          ready: sql<number>`count(*) filter (where ${orderItems.status} = 'READY')::int`,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .where(and(inArray(orders.sessionId, activeIds), inArray(orderItems.status, [...PENDING_ITEM_STATUSES])))
        .groupBy(orders.sessionId)
    : [];
  const bySession = new Map(counts.map((c) => [c.sessionId, c]));
  return rows.map((r) => ({
    table: r.table,
    session: r.session,
    pendingItemCount: r.session ? (bySession.get(r.session.id)?.pending ?? 0) : 0,
    readyItemCount: r.session ? (bySession.get(r.session.id)?.ready ?? 0) : 0,
  }));
}

export async function findActiveSessionByTableId(q: Q, tableId: number) {
  const [row] = await q
    .select()
    .from(diningSessions)
    .where(and(eq(diningSessions.tableId, tableId), ne(diningSessions.status, 'CLOSED')));
  return row;
}

/** INSERT phiên OPEN — partial unique `dining_sessions_one_active_per_table_idx` chặn phiên trùng */
export async function insertDiningSession(
  q: Q,
  input: { tableId: number; guestCount: number; note: string | null },
) {
  const [row] = await q
    .insert(diningSessions)
    .values({ tableId: input.tableId, guestCount: input.guestCount, note: input.note, status: 'OPEN' })
    .returning();
  return row;
}

export async function findSessionWithTable(q: Q, sessionId: number) {
  const [row] = await q
    .select({ session: diningSessions, table: { id: tables.id, code: tables.code } })
    .from(diningSessions)
    .innerJoin(tables, eq(tables.id, diningSessions.tableId))
    .where(eq(diningSessions.id, sessionId));
  return row;
}

export async function updateSessionStatus(
  q: Q,
  sessionId: number,
  status: SessionStatus,
  closedAt: Date | null,
) {
  const [row] = await q
    .update(diningSessions)
    .set({ status, closedAt })
    .where(eq(diningSessions.id, sessionId))
    .returning();
  return row;
}
