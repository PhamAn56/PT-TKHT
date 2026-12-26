/**
 * MODULE 02 — ordering · Repository / Data Access (owner: TV4 — Việt · reviewer: TV3 — Huy)
 */
import { asc, eq, inArray, sql } from 'drizzle-orm';
import type { AppTransaction } from '../../db/index.js';
import { schema } from '../../db/index.js';
import type { Q } from '../../shared/repository-common.js';

const { menuItems, orderItems, orders } = schema;

export async function findAllMenuItems(q: Q) {
  return q.select().from(menuItems).orderBy(asc(menuItems.id));
}

export async function findMenuItemsByIds(q: Q, ids: number[]) {
  if (!ids.length) return [];
  return q.select().from(menuItems).where(inArray(menuItems.id, ids));
}

/** MAX(round_number) của phiên, 0 nếu chưa có Order (đọc trong tx đã khóa phiên) */
export async function findMaxRoundNumber(tx: AppTransaction, sessionId: number): Promise<number> {
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(${orders.roundNumber}), 0)::int` })
    .from(orders)
    .where(eq(orders.sessionId, sessionId));
  return row?.max ?? 0;
}

/** Tổng giá trị gốc quantity × unit_price_snapshot của mọi dòng trong phiên (kể cả CANCELLED/REJECTED) */
export async function sumHistoricalLineValue(tx: AppTransaction, sessionId: number): Promise<number> {
  const [row] = await tx
    .select({
      total: sql<string>`coalesce(sum(${orderItems.quantity}::bigint * ${orderItems.unitPriceSnapshot}::bigint), 0)::text`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(eq(orders.sessionId, sessionId));
  return Number(row?.total ?? 0);
}

export async function insertOrder(
  tx: AppTransaction,
  input: { sessionId: number; roundNumber: number; note: string | null },
) {
  const [row] = await tx.insert(orders).values(input).returning();
  return row;
}

export async function insertOrderItems(
  tx: AppTransaction,
  rows: {
    orderId: number;
    menuItemId: number;
    quantity: number;
    unitPriceSnapshot: number;
    note: string | null;
  }[],
) {
  await tx.insert(orderItems).values(rows.map((r) => ({ ...r, status: 'NEW' as const })));
}
