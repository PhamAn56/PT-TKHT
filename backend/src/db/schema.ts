import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  timestamp,
  unique,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

// ===== PostgreSQL ENUMs (CONTRACT.md Section 8) =====

export const sessionStatusEnum = pgEnum('session_status', [
  'OPEN',
  'BILL_REQUESTED',
  'CLOSED',
]);

export const orderItemStatusEnum = pgEnum('order_item_status', [
  'NEW',
  'PREPARING',
  'READY',
  'SERVED',
  'CANCELLED',
  'REJECTED',
]);

export const menuCategoryEnum = pgEnum('menu_category', [
  'BEER',
  'FOOD',
  'DRINK',
]);

export const paymentMethodEnum = pgEnum('payment_method', [
  'CASH',
  'TRANSFER',
]);

export const paymentStatusEnum = pgEnum('payment_status', ['PAID']);

// ===== 6 Core Business Entities (CONTRACT.md Section 8) =====

export const tables = pgTable(
  'tables',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity(),
    code: varchar('code', { length: 20 }).notNull().unique(),
    location: varchar('location', { length: 100 }).notNull(),
    capacity: integer('capacity').notNull().default(4),
  },
  (table) => [check('tables_capacity_positive', sql`${table.capacity} > 0`)],
);

export const diningSessions = pgTable(
  'dining_sessions',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity(),
    tableId: integer('table_id')
      .notNull()
      .references(() => tables.id),
    guestCount: integer('guest_count').notNull(),
    status: sessionStatusEnum('status').notNull().default('OPEN'),
    openedAt: timestamp('opened_at', { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    note: varchar('note', { length: 200 }),
  },
  (table) => [
    check('dining_sessions_guest_count_range', sql`${table.guestCount} BETWEEN 1 AND 50`),
    check(
      'dining_sessions_closed_at_consistency',
      sql`(${table.status} = 'CLOSED' AND ${table.closedAt} IS NOT NULL) OR (${table.status} <> 'CLOSED' AND ${table.closedAt} IS NULL)`,
    ),
    uniqueIndex('dining_sessions_one_active_per_table_idx')
      .on(table.tableId)
      .where(sql`${table.status} <> 'CLOSED'`),
    index('dining_sessions_table_id_idx').on(table.tableId),
    index('dining_sessions_status_idx').on(table.status),
  ],
);

export const menuItems = pgTable(
  'menu_items',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity(),
    name: varchar('name', { length: 100 }).notNull(),
    category: menuCategoryEnum('category').notNull(),
    unit: varchar('unit', { length: 20 }).notNull(),
    price: integer('price').notNull(),
    isAvailable: boolean('is_available').notNull().default(true),
  },
  (table) => [
    check('menu_items_price_non_negative', sql`${table.price} >= 0`),
    index('menu_items_category_idx').on(table.category),
  ],
);

export const orders = pgTable(
  'orders',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity(),
    sessionId: integer('session_id')
      .notNull()
      .references(() => diningSessions.id),
    roundNumber: integer('round_number').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    note: varchar('note', { length: 200 }),
  },
  (table) => [
    check('orders_round_number_positive', sql`${table.roundNumber} >= 1`),
    unique('orders_session_round_unique').on(table.sessionId, table.roundNumber),
    index('orders_session_id_idx').on(table.sessionId),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity(),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id),
    menuItemId: integer('menu_item_id')
      .notNull()
      .references(() => menuItems.id),
    quantity: integer('quantity').notNull(),
    unitPriceSnapshot: integer('unit_price_snapshot').notNull(),
    status: orderItemStatusEnum('status').notNull().default('NEW'),
    rejectReason: varchar('reject_reason', { length: 200 }),
    note: varchar('note', { length: 200 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('order_items_quantity_range', sql`${table.quantity} BETWEEN 1 AND 99`),
    check('order_items_unit_price_non_negative', sql`${table.unitPriceSnapshot} >= 0`),
    check(
      'order_items_reject_reason_required',
      sql`${table.status} <> 'REJECTED' OR (${table.rejectReason} IS NOT NULL AND length(btrim(${table.rejectReason})) BETWEEN 1 AND 200)`,
    ),
    index('order_items_order_id_idx').on(table.orderId),
    index('order_items_menu_item_id_idx').on(table.menuItemId),
    index('order_items_status_idx').on(table.status),
  ],
);

export const payments = pgTable(
  'payments',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity(),
    sessionId: integer('session_id')
      .notNull()
      .unique()
      .references(() => diningSessions.id),
    totalAmount: integer('total_amount').notNull(),
    method: paymentMethodEnum('method').notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }).notNull().defaultNow(),
    status: paymentStatusEnum('status').notNull().default('PAID'),
  },
  (table) => [check('payments_total_amount_non_negative', sql`${table.totalAmount} >= 0`)],
);

// ===== Infrastructure Table (CONTRACT.md Section 8 & 14) =====

export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity(),
    route: varchar('route', { length: 100 }).notNull(),
    sessionId: integer('session_id').notNull(),
    idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull(),
    requestHash: varchar('request_hash', { length: 64 }).notNull(),
    statusCode: integer('status_code').notNull(),
    responseBody: jsonb('response_body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('idempotency_keys_scope_unique').on(
      table.route,
      table.sessionId,
      table.idempotencyKey,
    ),
  ],
);

export type TableRow = typeof tables.$inferSelect;
export type DiningSessionRow = typeof diningSessions.$inferSelect;
export type MenuItemRow = typeof menuItems.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;
export type PaymentRow = typeof payments.$inferSelect;
export type IdempotencyKeyRow = typeof idempotencyKeys.$inferSelect;
