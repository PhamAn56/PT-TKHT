import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  MENU_CATEGORIES,
  ORDER_ITEM_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  SESSION_STATUSES,
} from '../shared/contract.js';
import {
  diningSessions,
  idempotencyKeys,
  menuCategoryEnum,
  menuItems,
  orderItems,
  orderItemStatusEnum,
  orders,
  paymentMethodEnum,
  payments,
  paymentStatusEnum,
  sessionStatusEnum,
  tables,
} from './schema.js';

describe('Drizzle DB schema matches CONTRACT.md Section 8', () => {
  it('defines all 5 PostgreSQL ENUMs matching shared/contract.ts', () => {
    expect(sessionStatusEnum.enumValues).toEqual([...SESSION_STATUSES]);
    expect(orderItemStatusEnum.enumValues).toEqual([...ORDER_ITEM_STATUSES]);
    expect(menuCategoryEnum.enumValues).toEqual([...MENU_CATEGORIES]);
    expect(paymentMethodEnum.enumValues).toEqual([...PAYMENT_METHODS]);
    expect(paymentStatusEnum.enumValues).toEqual([...PAYMENT_STATUSES]);
  });

  it('defines the 6 core entities + idempotency_keys with forbidden columns absent', () => {
    const tablesCfg = getTableConfig(tables);
    const sessionsCfg = getTableConfig(diningSessions);
    const menuCfg = getTableConfig(menuItems);
    const ordersCfg = getTableConfig(orders);
    const orderItemsCfg = getTableConfig(orderItems);
    const paymentsCfg = getTableConfig(payments);
    const idempotencyCfg = getTableConfig(idempotencyKeys);

    expect(tablesCfg.name).toBe('tables');
    expect(tablesCfg.columns.map((c) => c.name)).not.toContain('status');

    expect(sessionsCfg.name).toBe('dining_sessions');
    expect(sessionsCfg.indexes.some((i) => i.config.name === 'dining_sessions_one_active_per_table_idx')).toBe(
      true,
    );

    expect(menuCfg.name).toBe('menu_items');

    expect(ordersCfg.name).toBe('orders');
    expect(ordersCfg.columns.map((c) => c.name)).not.toContain('status');
    expect(ordersCfg.uniqueConstraints.some((u) => u.name === 'orders_session_round_unique')).toBe(
      true,
    );

    expect(orderItemsCfg.name).toBe('order_items');
    expect(orderItemsCfg.columns.map((c) => c.name)).not.toContain('subtotal');
    expect(orderItemsCfg.checks.map((c) => c.name)).toEqual(
      expect.arrayContaining([
        'order_items_quantity_range',
        'order_items_unit_price_non_negative',
        'order_items_reject_reason_required',
      ]),
    );

    expect(paymentsCfg.name).toBe('payments');
    expect(idempotencyCfg.name).toBe('idempotency_keys');
    expect(
      idempotencyCfg.uniqueConstraints.some((u) => u.name === 'idempotency_keys_scope_unique'),
    ).toBe(true);
  });
});
