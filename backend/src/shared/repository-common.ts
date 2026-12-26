/**
 * Data Access dùng chung cho nhiều module (owner: TV4 — Việt · reviewer: TV3 — Huy).
 * Chỉ chứa truy vấn Drizzle, KHÔNG chứa quy tắc nghiệp vụ (W4 Baseline §4.1).
 * Mọi hàm nhận `q` là db hoặc transaction đang giữ khóa phiên (`withSessionLock`), để Service
 * quyết định phạm vi nguyên tử.
 */
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { AppDatabase, AppTransaction } from '../db/index.js';
import { schema } from '../db/index.js';
import type { MenuCategory, OrderItemStatus } from './contract.js';

export type Q = AppDatabase | AppTransaction;

const { diningSessions, idempotencyKeys, menuItems, orderItems, orders, payments, tables } = schema;

/** Dòng món đã join tên/nhóm món và thông tin lượt gọi — nguồn chung cho OrderItemDto, BillLineDto, KitchenItemDto */
export interface ItemRecord {
  id: number;
  orderId: number;
  menuItemId: number;
  menuItemName: string;
  category: MenuCategory;
  quantity: number;
  unitPrice: number;
  status: OrderItemStatus;
  rejectReason: string | null;
  note: string | null;
  updatedAt: Date;
  sessionId: number;
  roundNumber: number;
  orderedAt: Date;
}

const itemColumns = {
  id: orderItems.id,
  orderId: orderItems.orderId,
  menuItemId: orderItems.menuItemId,
  menuItemName: menuItems.name,
  category: menuItems.category,
  quantity: orderItems.quantity,
  unitPrice: orderItems.unitPriceSnapshot,
  status: orderItems.status,
  rejectReason: orderItems.rejectReason,
  note: orderItems.note,
  updatedAt: orderItems.updatedAt,
  sessionId: orders.sessionId,
  roundNumber: orders.roundNumber,
  orderedAt: orders.createdAt,
};

function itemQuery(q: Q) {
  return q
    .select(itemColumns)
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .innerJoin(menuItems, eq(menuItems.id, orderItems.menuItemId));
}

export async function findSessionById(q: Q, sessionId: number) {
  const [row] = await q.select().from(diningSessions).where(eq(diningSessions.id, sessionId));
  return row;
}

export async function findTableById(q: Q, tableId: number) {
  const [row] = await q.select().from(tables).where(eq(tables.id, tableId));
  return row;
}

/** Toàn bộ dòng món của 1 phiên, sắp theo lượt gọi rồi id */
export async function findItemsBySession(q: Q, sessionId: number): Promise<ItemRecord[]> {
  return itemQuery(q)
    .where(eq(orders.sessionId, sessionId))
    .orderBy(asc(orders.roundNumber), asc(orderItems.id));
}

export async function findItemsByOrder(q: Q, orderId: number): Promise<ItemRecord[]> {
  return itemQuery(q).where(eq(orderItems.orderId, orderId)).orderBy(asc(orderItems.id));
}

export async function findItemById(q: Q, itemId: number): Promise<ItemRecord | undefined> {
  const [row] = await itemQuery(q).where(eq(orderItems.id, itemId));
  return row;
}

/** Bảng bếp: dòng món theo trạng thái + mã bàn, sắp orderedAt ASC, id ASC (API-06) */
export async function findKitchenItems(q: Q, statuses: OrderItemStatus[]) {
  return q
    .select({ ...itemColumns, tableCode: tables.code })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .innerJoin(menuItems, eq(menuItems.id, orderItems.menuItemId))
    .innerJoin(diningSessions, eq(diningSessions.id, orders.sessionId))
    .innerJoin(tables, eq(tables.id, diningSessions.tableId))
    .where(inArray(orderItems.status, statuses))
    .orderBy(asc(orders.createdAt), asc(orderItems.id));
}

export async function findOrdersBySession(q: Q, sessionId: number) {
  return q.select().from(orders).where(eq(orders.sessionId, sessionId)).orderBy(asc(orders.roundNumber));
}

export async function findPaymentBySession(q: Q, sessionId: number) {
  const [row] = await q.select().from(payments).where(eq(payments.sessionId, sessionId));
  return row;
}

/** Khóa dòng món FOR UPDATE — chỉ gọi sau khi đã khóa phiên (thứ tự khóa CONTRACT §15) */
export async function lockItem(tx: AppTransaction, itemId: number) {
  const [row] = await tx.select().from(orderItems).where(eq(orderItems.id, itemId)).for('update');
  return row;
}

export async function updateItemStatus(
  tx: AppTransaction,
  itemId: number,
  status: OrderItemStatus,
  rejectReason: string | null,
) {
  await tx
    .update(orderItems)
    .set({ status, rejectReason, updatedAt: sql`now()` })
    .where(eq(orderItems.id, itemId));
}

// ---------- Idempotency (bảng hạ tầng idempotency_keys) ----------
export async function findIdempotencyRecord(tx: AppTransaction, route: string, sessionId: number, key: string) {
  const [row] = await tx
    .select()
    .from(idempotencyKeys)
    .where(
      and(
        eq(idempotencyKeys.route, route),
        eq(idempotencyKeys.sessionId, sessionId),
        eq(idempotencyKeys.idempotencyKey, key),
      ),
    );
  return row;
}

export async function insertIdempotencyRecord(
  tx: AppTransaction,
  rec: { route: string; sessionId: number; key: string; requestHash: string; statusCode: number; body: unknown },
) {
  await tx.insert(idempotencyKeys).values({
    route: rec.route,
    sessionId: rec.sessionId,
    idempotencyKey: rec.key,
    requestHash: rec.requestHash,
    statusCode: rec.statusCode,
    responseBody: rec.body,
  });
}
