/**
 * D-03 · Kiểm thử Atomicity (fault-injection rollback) & Concurrency trên PostgreSQL thật (owner: TV4).
 * Chỉ chạy khi có DATABASE_URL (trỏ vào DB test có thể hủy — TRUNCATE trước mỗi ca).
 * Không sửa đổi schema vĩnh viễn: mọi trigger fault-injection tạm đều được DROP trong `finally`.
 */
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createDbServices } from '../shared/services.js';
import { closeDb, getDb, getPool } from './index.js';
import { resetDatabase, seedMenu, seedTables } from './seed-data.js';

const HAS_DB = !!process.env.DATABASE_URL;
const M = { BIA: 1, GA: 2, CHAN_GA: 3, NUOC_LOC: 4, TAM_HET: 5, DAU_PHU: 6, TRA_DA: 7 };

async function withFaultTrigger(
  triggerName: string,
  tableName: string,
  timingAndEvent: string,
  fnBodySql: string,
  run: () => Promise<void>,
): Promise<void> {
  const pool = getPool();
  const fnName = `${triggerName}_fn`;
  await pool.query(`
    CREATE OR REPLACE FUNCTION ${fnName}() RETURNS trigger AS $$
    BEGIN
      ${fnBodySql}
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `);
  await pool.query(`DROP TRIGGER IF EXISTS ${triggerName} ON ${tableName}`);
  await pool.query(`
    CREATE TRIGGER ${triggerName}
    ${timingAndEvent} ON ${tableName}
    FOR EACH ROW EXECUTE FUNCTION ${fnName}();
  `);
  try {
    await run();
  } finally {
    await pool.query(`DROP TRIGGER IF EXISTS ${triggerName} ON ${tableName}`);
    await pool.query(`DROP FUNCTION IF EXISTS ${fnName}()`);
  }
}

async function countRows(tableName: string): Promise<number> {
  const res = await getPool().query(`SELECT count(*)::int AS n FROM ${tableName}`);
  return res.rows[0].n;
}

describe.skipIf(!HAS_DB)('D-03 · PostgreSQL Atomicity (Fault-Injection Rollback) & Concurrency', () => {
  let app: ReturnType<typeof createApp>;
  let keySeq = 0;

  beforeEach(async () => {
    const db = getDb();
    await resetDatabase(db);
    await seedMenu(db);
    await seedTables(db, [
      { code: 'B01', location: 'Tầng 1', capacity: 4 },
      { code: 'B02', location: 'Tầng 1', capacity: 4 },
    ]);
    app ??= createApp(await createDbServices());
  });

  afterAll(async () => {
    if (HAS_DB) await closeDb();
  });

  const as = (role: 'WAITER' | 'MANAGER') => ({
    get: (p: string) => request(app).get(`/api/v1${p}`).set('X-Role', role),
    post: (p: string, body?: object, key?: string) => {
      const r = request(app).post(`/api/v1${p}`).set('X-Role', role);
      if (key) r.set('Idempotency-Key', key);
      return body ? r.send(body) : r;
    },
    patch: (p: string, body: object) => request(app).patch(`/api/v1${p}`).set('X-Role', role).send(body),
  });
  const W = as('WAITER');
  const MG = as('MANAGER');

  const openSession = async (tableId = 1) =>
    (await W.post(`/tables/${tableId}/dining-sessions`, { guestCount: 2 })).body.data as { id: number };

  const serveItem = async (itemId: number) => {
    await MG.patch(`/order-items/${itemId}/status`, { status: 'PREPARING' });
    await MG.patch(`/order-items/${itemId}/status`, { status: 'READY' });
    await W.patch(`/order-items/${itemId}/status`, { status: 'SERVED' });
  };

  describe('Fault-injection rollback (PostgreSQL thật)', () => {
    it('API-04: lỗi giữa lúc chèn dòng OrderItem thứ 2 → rollback cả Order, OrderItem và idempotency_keys', async () => {
      const s = await openSession();
      await withFaultTrigger(
        'trg_fault_second_order_item',
        'order_items',
        'BEFORE INSERT',
        `IF (SELECT count(*) FROM order_items WHERE order_id = NEW.order_id) >= 1 THEN
           RAISE EXCEPTION 'INJECTED_ORDER_ITEM_FAILURE';
         END IF;`,
        async () => {
          const res = await W.post(
            `/dining-sessions/${s.id}/orders`,
            { items: [{ menuItemId: M.BIA, quantity: 2 }, { menuItemId: M.GA, quantity: 1 }] },
            `fault-item-${++keySeq}`,
          );
          expect(res.status).toBe(500);
        },
      );

      expect(await countRows('orders')).toBe(0);
      expect(await countRows('order_items')).toBe(0);
      expect(await countRows('idempotency_keys')).toBe(0);
    });

    it('API-04: lỗi khi ghi idempotency_keys sau khi đã chèn Order + OrderItems → rollback toàn bộ', async () => {
      const s = await openSession();
      await withFaultTrigger(
        'trg_fault_order_idempotency',
        'idempotency_keys',
        'BEFORE INSERT',
        `RAISE EXCEPTION 'INJECTED_IDEMPOTENCY_FAILURE';`,
        async () => {
          const res = await W.post(
            `/dining-sessions/${s.id}/orders`,
            { items: [{ menuItemId: M.BIA, quantity: 3 }] },
            `fault-idem-order-${++keySeq}`,
          );
          expect(res.status).toBe(500);
        },
      );

      expect(await countRows('orders')).toBe(0);
      expect(await countRows('order_items')).toBe(0);
      expect(await countRows('idempotency_keys')).toBe(0);
    });

    it('API-10: lỗi khi cập nhật phiên sang CLOSED sau khi đã chèn Payment → rollback Payment & giữ BILL_REQUESTED', async () => {
      const s = await openSession();
      const orderRes = await W.post(`/dining-sessions/${s.id}/orders`, { items: [{ menuItemId: M.BIA, quantity: 2 }] }, `k-${++keySeq}`);
      await serveItem(orderRes.body.data.items[0].id);
      await W.post(`/dining-sessions/${s.id}/bill-request`);

      await withFaultTrigger(
        'trg_fault_close_session',
        'dining_sessions',
        'BEFORE UPDATE',
        `IF NEW.status = 'CLOSED' THEN
           RAISE EXCEPTION 'INJECTED_SESSION_CLOSE_FAILURE';
         END IF;`,
        async () => {
          const res = await MG.post(`/dining-sessions/${s.id}/payments`, { method: 'CASH' }, `fault-pay-close-${++keySeq}`);
          expect(res.status).toBe(500);
        },
      );

      expect(await countRows('payments')).toBe(0);
      const sessionRow = (await getPool().query('SELECT status, closed_at FROM dining_sessions WHERE id = $1', [s.id])).rows[0];
      expect(sessionRow.status).toBe('BILL_REQUESTED');
      expect(sessionRow.closed_at).toBeNull();
      const payIdem = (await getPool().query(`SELECT count(*)::int AS n FROM idempotency_keys WHERE route LIKE '%payments'`))
        .rows[0].n;
      expect(payIdem).toBe(0);
    });

    it('API-10: lỗi khi ghi idempotency_keys sau khi đã chèn Payment + CLOSED → rollback toàn bộ', async () => {
      const s = await openSession();
      const orderRes = await W.post(`/dining-sessions/${s.id}/orders`, { items: [{ menuItemId: M.BIA, quantity: 2 }] }, `k-${++keySeq}`);
      await serveItem(orderRes.body.data.items[0].id);
      await W.post(`/dining-sessions/${s.id}/bill-request`);

      await withFaultTrigger(
        'trg_fault_pay_idempotency',
        'idempotency_keys',
        'BEFORE INSERT',
        `RAISE EXCEPTION 'INJECTED_PAY_IDEMPOTENCY_FAILURE';`,
        async () => {
          const res = await MG.post(`/dining-sessions/${s.id}/payments`, { method: 'TRANSFER' }, `fault-pay-idem-${++keySeq}`);
          expect(res.status).toBe(500);
        },
      );

      expect(await countRows('payments')).toBe(0);
      const sessionRow = (await getPool().query('SELECT status, closed_at FROM dining_sessions WHERE id = $1', [s.id])).rows[0];
      expect(sessionRow.status).toBe('BILL_REQUESTED');
      expect(sessionRow.closed_at).toBeNull();
    });
  });

  describe('Concurrency same-key & cross-endpoint races (PostgreSQL thật)', () => {
    it('AC-02.19: 2 request API-04 đồng thời cùng key + cùng payload → cả 2 trả 201 cùng body, DB chỉ 1 Order', async () => {
      const s = await openSession();
      const body = { items: [{ menuItemId: M.BIA, quantity: 3 }] };
      const key = `same-order-key-${++keySeq}`;

      const [r1, r2] = await Promise.all([
        W.post(`/dining-sessions/${s.id}/orders`, body, key),
        W.post(`/dining-sessions/${s.id}/orders`, body, key),
      ]);

      expect([r1.status, r2.status]).toEqual([201, 201]);
      expect(r2.body).toEqual(r1.body);
      expect(await countRows('orders')).toBe(1);
      expect(await countRows('idempotency_keys')).toBe(1);
    });

    it('AC-02.20: 2 request API-04 đồng thời cùng key + khác payload → 1×201, 1×409 IDEMPOTENCY_KEY_CONFLICT, DB chỉ 1 Order', async () => {
      const s = await openSession();
      const key = `conflict-order-key-${++keySeq}`;

      const rs = await Promise.all([
        W.post(`/dining-sessions/${s.id}/orders`, { items: [{ menuItemId: M.BIA, quantity: 1 }] }, key),
        W.post(`/dining-sessions/${s.id}/orders`, { items: [{ menuItemId: M.GA, quantity: 2 }] }, key),
      ]);

      expect(rs.filter((r) => r.status === 201)).toHaveLength(1);
      expect(rs.filter((r) => r.status === 409 && r.body.error?.code === 'IDEMPOTENCY_KEY_CONFLICT')).toHaveLength(1);
      expect(await countRows('orders')).toBe(1);
    });

    it('API-10 đồng thời cùng key + cùng payload → cả 2 trả 201 cùng body, DB đúng 1 Payment', async () => {
      const s = await openSession();
      const o = await W.post(`/dining-sessions/${s.id}/orders`, { items: [{ menuItemId: M.BIA, quantity: 2 }] }, `k-${++keySeq}`);
      await serveItem(o.body.data.items[0].id);
      await W.post(`/dining-sessions/${s.id}/bill-request`);

      const key = `same-pay-key-${++keySeq}`;
      const [r1, r2] = await Promise.all([
        MG.post(`/dining-sessions/${s.id}/payments`, { method: 'CASH' }, key),
        MG.post(`/dining-sessions/${s.id}/payments`, { method: 'CASH' }, key),
      ]);

      expect([r1.status, r2.status]).toEqual([201, 201]);
      expect(r2.body).toEqual(r1.body);
      expect(await countRows('payments')).toBe(1);
    });

    it('API-10 đồng thời cùng key + khác method → 1×201, 1×409 IDEMPOTENCY_KEY_CONFLICT, DB đúng 1 Payment', async () => {
      const s = await openSession();
      const o = await W.post(`/dining-sessions/${s.id}/orders`, { items: [{ menuItemId: M.BIA, quantity: 2 }] }, `k-${++keySeq}`);
      await serveItem(o.body.data.items[0].id);
      await W.post(`/dining-sessions/${s.id}/bill-request`);

      const key = `conflict-pay-key-${++keySeq}`;
      const rs = await Promise.all([
        MG.post(`/dining-sessions/${s.id}/payments`, { method: 'CASH' }, key),
        MG.post(`/dining-sessions/${s.id}/payments`, { method: 'TRANSFER' }, key),
      ]);

      expect(rs.filter((r) => r.status === 201)).toHaveLength(1);
      expect(rs.filter((r) => r.status === 409 && r.body.error?.code === 'IDEMPOTENCY_KEY_CONFLICT')).toHaveLength(1);
      expect(await countRows('payments')).toBe(1);
    });

    it('AC-02.17: race API-04 vs API-08 trên phiên đủ điều kiện → đúng 1 trong 2 kết quả hợp lệ theo thứ tự lock', async () => {
      const s = await openSession();
      const o = await W.post(`/dining-sessions/${s.id}/orders`, { items: [{ menuItemId: M.BIA, quantity: 1 }] }, `k-${++keySeq}`);
      await serveItem(o.body.data.items[0].id);

      const [orderRes, billRes] = await Promise.all([
        W.post(`/dining-sessions/${s.id}/orders`, { items: [{ menuItemId: M.TRA_DA, quantity: 1 }] }, `race-ord-${++keySeq}`),
        W.post(`/dining-sessions/${s.id}/bill-request`),
      ]);

      const orderWon = orderRes.status === 201 && billRes.status === 409 && billRes.body.error?.code === 'ITEMS_NOT_SERVED';
      const billWon = billRes.status === 200 && orderRes.status === 409 && orderRes.body.error?.code === 'SESSION_NOT_OPEN';
      expect(orderWon || billWon).toBe(true);

      const sessionStatus = (await getPool().query('SELECT status FROM dining_sessions WHERE id = $1', [s.id])).rows[0].status;
      if (orderWon) {
        expect(sessionStatus).toBe('OPEN');
        expect(await countRows('orders')).toBe(2);
      } else {
        expect(sessionStatus).toBe('BILL_REQUESTED');
        expect(await countRows('orders')).toBe(1);
      }
    });
  });
});
