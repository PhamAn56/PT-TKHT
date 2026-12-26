/**
 * Test tích hợp HTTP → Business Service → Repository → PostgreSQL 16 thật (owner: TV3).
 * Chỉ chạy khi có DATABASE_URL (CI job "Database Check" hoặc máy dev). DB bị TRUNCATE trước mỗi test,
 * KHÔNG trỏ vào DB demo.
 *   DATABASE_URL=postgres://postgres@localhost:5432/qbh_test npm test
 */
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { closeDb, getDb, getPool } from './db/index.js';
import { resetDatabase, seedMenu, seedTables } from './db/seed-data.js';
import { createDbServices } from './shared/services.js';

const HAS_DB = !!process.env.DATABASE_URL;
const ISO_VN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}\+07:00$/;

// Menu seed của TV4 (id theo thứ tự chèn): 1 Bia hơi 15k · 2 Gà nướng 80k · 3 Chân gà 60k ·
// 4 Nước lọc 0đ · 5 Món tạm hết (unavailable) · 6 Đậu phụ rán 40k · 7 Trà đá 5k
const M = { BIA: 1, GA: 2, CHAN_GA: 3, NUOC_LOC: 4, TAM_HET: 5, DAU_PHU: 6, TRA_DA: 7 };

describe.skipIf(!HAS_DB)('Backend + PostgreSQL 16 thật', () => {
  let app: ReturnType<typeof createApp>;
  let keySeq = 0;

  beforeEach(async () => {
    const db = getDb();
    await resetDatabase(db);
    await seedMenu(db);
    await seedTables(db, [
      { code: 'B01', location: 'Tầng 1', capacity: 4 },
      { code: 'B02', location: 'Tầng 1', capacity: 4 },
      { code: 'B03', location: 'Sân', capacity: 2 },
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
  const open = async (tableId = 1, guestCount = 2) => (await W.post(`/tables/${tableId}/dining-sessions`, { guestCount })).body.data;
  const order = async (sid: number, items: { menuItemId: number; quantity: number }[], key = `k-${++keySeq}`) =>
    W.post(`/dining-sessions/${sid}/orders`, { items }, key);
  const move = (itemId: number, role: 'WAITER' | 'MANAGER', status: string, rejectReason?: string) =>
    as(role).patch(`/order-items/${itemId}/status`, rejectReason ? { status, rejectReason } : { status });
  const serve = async (itemId: number) => {
    await move(itemId, 'MANAGER', 'PREPARING');
    await move(itemId, 'MANAGER', 'READY');
    return move(itemId, 'WAITER', 'SERVED');
  };
  const table = async (id: number) => (await W.get('/tables')).body.data.find((t: { id: number }) => t.id === id);
  const sessionCountInDb = async (tableId: number) =>
    (await getPool().query(`select count(*)::int n from dining_sessions where table_id=$1 and status <> 'CLOSED'`, [tableId])).rows[0].n;

  describe('M1 · UC-01 (AC theo W4 Baseline §6.6)', () => {
    it('AC-01/02: cả 2 role xem được sơ đồ bàn; bàn trống AVAILABLE', async () => {
      for (const r of [W, MG]) {
        const res = await r.get('/tables');
        expect(res.status).toBe(200);
        expect(res.body.data.map((t: { code: string }) => t.code)).toEqual(['B01', 'B02', 'B03']);
        expect(res.body.data[0]).toMatchObject({ displayStatus: 'AVAILABLE', activeSession: null });
      }
    });

    it('AC-03/04/17: mở bàn → 201 OPEN, bàn OCCUPIED, API-05 đúng summary khởi tạo', async () => {
      const res = await W.post('/tables/1/dining-sessions', { guestCount: 3, note: '  khách quen  ' });
      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({ tableId: 1, guestCount: 3, status: 'OPEN', closedAt: null, note: 'khách quen' });
      expect(res.body.data.openedAt).toMatch(ISO_VN);
      expect(await table(1)).toMatchObject({ displayStatus: 'OCCUPIED', activeSession: { id: res.body.data.id, pendingItemCount: 0 } });
      const d = await MG.get(`/dining-sessions/${res.body.data.id}`);
      expect(d.body.data).toMatchObject({
        table: { id: 1, code: 'B01' },
        orders: [],
        summary: { servedTotal: 0, pendingItemCount: 0, canRequestBill: false, canCloseEmpty: true },
        payment: null,
      });
    });

    it('AC-06: bàn chỉ có phiên CLOSED → AVAILABLE và mở phiên mới, lịch sử giữ nguyên', async () => {
      const s1 = await open(1);
      expect((await W.post(`/dining-sessions/${s1.id}/close-empty`)).status).toBe(200);
      expect((await table(1)).displayStatus).toBe('AVAILABLE');
      const s2 = await open(1);
      expect(s2.id).not.toBe(s1.id);
      expect((await W.get(`/dining-sessions/${s1.id}`)).body.data.status).toBe('CLOSED');
    });

    it('AC-07/08/09: MANAGER mở bàn 403 · thiếu X-Role 403 · bàn không tồn tại 404', async () => {
      expect((await MG.post('/tables/1/dining-sessions', { guestCount: 2 })).body.error.code).toBe('FORBIDDEN_ROLE');
      expect((await request(app).get('/api/v1/tables')).body.error.code).toBe('ROLE_REQUIRED');
      expect((await W.post('/tables/999/dining-sessions', { guestCount: 2 })).body.error.code).toBe('TABLE_NOT_FOUND');
    });

    it('AC-10..13: guestCount biên 1/50 hợp lệ, vượt capacity vẫn 201; 0/51/note>200 → 400', async () => {
      expect((await W.post('/tables/1/dining-sessions', { guestCount: 0 })).status).toBe(400);
      expect((await W.post('/tables/1/dining-sessions', { guestCount: 51 })).status).toBe(400);
      expect((await W.post('/tables/1/dining-sessions', { guestCount: 2, note: 'x'.repeat(201) })).status).toBe(400);
      expect((await W.post('/tables/2147483648/dining-sessions', { guestCount: 2 })).status).toBe(400);
      expect((await W.post('/tables/1/dining-sessions', { guestCount: 1 })).status).toBe(201);
      expect((await W.post('/tables/3/dining-sessions', { guestCount: 50 })).status).toBe(201); // capacity 2
    });

    it('AC-14: mở trùng bàn đang OPEN → 409 SESSION_ALREADY_ACTIVE', async () => {
      await open(1);
      const res = await W.post('/tables/1/dining-sessions', { guestCount: 2 });
      expect([res.status, res.body.error.code]).toEqual([409, 'SESSION_ALREADY_ACTIVE']);
    });

    it('AC-15: 10 request đồng thời mở cùng 1 bàn → đúng 1 × 201, 9 × 409, DB chỉ 1 phiên', async () => {
      const rs = await Promise.all(Array.from({ length: 10 }, () => W.post('/tables/2/dining-sessions', { guestCount: 2 })));
      expect(rs.filter((r) => r.status === 201)).toHaveLength(1);
      expect(rs.filter((r) => r.body.error?.code === 'SESSION_ALREADY_ACTIVE')).toHaveLength(9);
      expect(await sessionCountInDb(2)).toBe(1);
    });
  });

  describe('M2 · UC-02 (API-03, API-04)', () => {
    it('menu trả cả món tạm hết; snapshot giá; gọi thêm tăng roundNumber', async () => {
      const menu = (await W.get('/menu-items')).body.data;
      expect(menu).toHaveLength(7);
      expect(menu.find((m: { id: number }) => m.id === M.TAM_HET).isAvailable).toBe(false);
      const s = await open();
      const o1 = await order(s.id, [{ menuItemId: M.BIA, quantity: 4 }]);
      expect(o1.status).toBe(201);
      expect(o1.body.data).toMatchObject({ roundNumber: 1, items: [{ unitPrice: 15000, lineTotal: 60000, status: 'NEW', menuItemName: 'Bia hơi' }] });
      // Đổi giá menu sau khi gọi → dòng cũ giữ snapshot
      await getPool().query('update menu_items set price = 99000 where id = $1', [M.BIA]);
      const o2 = await order(s.id, [{ menuItemId: M.BIA, quantity: 1 }]);
      expect(o2.body.data).toMatchObject({ roundNumber: 2, items: [{ unitPrice: 99000 }] });
      const d = (await W.get(`/dining-sessions/${s.id}`)).body.data;
      expect(d.orders.map((o: { items: { unitPrice: number }[] }) => o.items[0].unitPrice)).toEqual([15000, 99000]);
    });

    it('idempotency: cùng key + cùng payload → replay y hệt; khác payload → 409 CONFLICT', async () => {
      const s = await open();
      const body = { items: [{ menuItemId: M.GA, quantity: 1 }] };
      const a = await W.post(`/dining-sessions/${s.id}/orders`, body, 'same-key');
      const b = await W.post(`/dining-sessions/${s.id}/orders`, body, 'same-key');
      expect([a.status, b.status]).toEqual([201, 201]);
      expect(b.body).toEqual(a.body);
      const c = await W.post(`/dining-sessions/${s.id}/orders`, { items: [{ menuItemId: M.GA, quantity: 2 }] }, 'same-key');
      expect([c.status, c.body.error.code]).toEqual([409, 'IDEMPOTENCY_KEY_CONFLICT']);
      expect((await W.get(`/dining-sessions/${s.id}`)).body.data.orders).toHaveLength(1);
    });

    it('C05 thứ tự lỗi API-04: 404 phiên → 404 món → 409 OPEN → 409 hết món; lỗi không ghi gì', async () => {
      expect((await order(9999, [{ menuItemId: 999, quantity: 1 }])).body.error.code).toBe('SESSION_NOT_FOUND');
      const s = await open();
      expect((await order(s.id, [{ menuItemId: M.TAM_HET, quantity: 1 }, { menuItemId: 999, quantity: 1 }])).body.error.code).toBe('MENU_ITEM_NOT_FOUND');
      expect((await order(s.id, [{ menuItemId: M.TAM_HET, quantity: 1 }])).body.error.code).toBe('MENU_ITEM_UNAVAILABLE');
      const empty = await open(2);
      await W.post(`/dining-sessions/${empty.id}/close-empty`);
      expect((await order(empty.id, [{ menuItemId: M.TAM_HET, quantity: 1 }])).body.error.code).toBe('SESSION_NOT_OPEN');
      expect((await W.get(`/dining-sessions/${s.id}`)).body.data.orders).toHaveLength(0);
    });

    it('chống tràn INT32 tổng giá trị phiên → 400, không ghi Order', async () => {
      const s = await open();
      await getPool().query('update menu_items set price = 2000000000 where id = $1', [M.GA]);
      expect((await order(s.id, [{ menuItemId: M.GA, quantity: 1 }])).status).toBe(201);
      const r = await order(s.id, [{ menuItemId: M.GA, quantity: 1 }]);
      expect([r.status, r.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
      expect((await W.get(`/dining-sessions/${s.id}`)).body.data.orders).toHaveLength(1);
    });

    it('5 lần gọi thêm song song → roundNumber 1..5 không trùng', async () => {
      const s = await open();
      const rs = await Promise.all(Array.from({ length: 5 }, () => order(s.id, [{ menuItemId: M.TRA_DA, quantity: 1 }])));
      expect(rs.every((r) => r.status === 201)).toBe(true);
      expect(rs.map((r) => r.body.data.roundNumber).sort()).toEqual([1, 2, 3, 4, 5]);
    });
  });

  describe('M3 · UC-03/04/05 (API-06, API-07)', () => {
    it('bếp nhận → xong → chạy bàn mang; bảng bếp sắp theo thời gian gọi, có mã bàn', async () => {
      const s = await open();
      const o = (await order(s.id, [{ menuItemId: M.BIA, quantity: 2 }, { menuItemId: M.DAU_PHU, quantity: 1 }])).body.data;
      const k = (await MG.get('/order-items?status=NEW,PREPARING,READY')).body.data;
      expect(k.map((x: { id: number }) => x.id)).toEqual(o.items.map((x: { id: number }) => x.id));
      expect(k[0]).toMatchObject({ tableCode: 'B01', roundNumber: 1, category: 'BEER', sessionId: s.id });
      expect(k[0].orderedAt).toMatch(ISO_VN);
      const served = await serve(o.items[0].id);
      expect(served.body.data.status).toBe('SERVED');
      expect((await table(1)).activeSession).toMatchObject({ pendingItemCount: 1, readyItemCount: 0 });
      expect((await W.get('/order-items')).body.error.code).toBe('FORBIDDEN_ROLE');
    });

    it('thứ tự guard API-07: 404 → transition → role; REJECTED bắt buộc lý do', async () => {
      const s = await open();
      const it1 = (await order(s.id, [{ menuItemId: M.GA, quantity: 1 }])).body.data.items[0];
      expect((await move(9999, 'MANAGER', 'PREPARING')).body.error.code).toBe('ORDER_ITEM_NOT_FOUND');
      expect((await move(it1.id, 'WAITER', 'SERVED')).body.error.code).toBe('INVALID_STATUS_TRANSITION');
      expect((await move(it1.id, 'WAITER', 'PREPARING')).body.error.code).toBe('FORBIDDEN_ROLE');
      expect((await move(it1.id, 'MANAGER', 'REJECTED')).status).toBe(400);
      expect((await move(it1.id, 'MANAGER', 'REJECTED', '   ')).status).toBe(400);
      const rej = await move(it1.id, 'MANAGER', 'REJECTED', '  Hết gà  ');
      expect(rej.body.data).toMatchObject({ status: 'REJECTED', rejectReason: 'Hết gà' });
      expect((await move(it1.id, 'MANAGER', 'PREPARING')).body.error.code).toBe('INVALID_STATUS_TRANSITION');
    });

    it('UC-03: hủy NEW được; hủy sau PREPARING → 409 (dữ liệu cũ)', async () => {
      const s = await open();
      const [a, b] = (await order(s.id, [{ menuItemId: M.BIA, quantity: 1 }, { menuItemId: M.BIA, quantity: 1 }])).body.data.items;
      expect((await move(a.id, 'WAITER', 'CANCELLED')).body.data.status).toBe('CANCELLED');
      await move(b.id, 'MANAGER', 'PREPARING');
      expect((await move(b.id, 'WAITER', 'CANCELLED')).body.error.code).toBe('INVALID_STATUS_TRANSITION');
    });
  });

  describe('M4 · UC-06/07 (+UC-06a)', () => {
    it('luồng đầy đủ: chỉ tính SERVED (kể cả 0đ), BILLING → thanh toán đóng phiên → bàn trống', async () => {
      const s = await open();
      const items = (await order(s.id, [
        { menuItemId: M.BIA, quantity: 4 }, // 60.000 SERVED
        { menuItemId: M.NUOC_LOC, quantity: 2 }, // 0đ SERVED
        { menuItemId: M.CHAN_GA, quantity: 1 }, // CANCELLED
        { menuItemId: M.GA, quantity: 1 }, // REJECTED
      ])).body.data.items;
      expect((await W.post(`/dining-sessions/${s.id}/bill-request`)).body.error.code).toBe('ITEMS_NOT_SERVED');
      await serve(items[0].id);
      await serve(items[1].id);
      await move(items[2].id, 'WAITER', 'CANCELLED');
      await move(items[3].id, 'MANAGER', 'REJECTED', 'Hết gà');
      expect((await W.post(`/dining-sessions/${s.id}/close-empty`)).body.error.code).toBe('SESSION_NOT_EMPTY');
      expect((await W.post(`/dining-sessions/${s.id}/bill-request`)).body.data.status).toBe('BILL_REQUESTED');
      expect((await table(1)).displayStatus).toBe('BILLING');
      expect((await order(s.id, [{ menuItemId: M.BIA, quantity: 1 }])).body.error.code).toBe('SESSION_NOT_OPEN');

      const bill = (await MG.get(`/dining-sessions/${s.id}/bill`)).body.data;
      expect(bill).toMatchObject({ tableCode: 'B01', sessionStatus: 'BILL_REQUESTED', subtotal: 60000, grandTotal: 60000, discount: 0, vat: 0, blockingItemCount: 0 });
      expect(bill.lines.map((l: { status: string; lineTotal: number; billable: boolean }) => [l.status, l.lineTotal, l.billable])).toEqual([
        ['SERVED', 60000, true], ['SERVED', 0, true], ['CANCELLED', 0, false], ['REJECTED', 0, false],
      ]);

      expect((await W.post(`/dining-sessions/${s.id}/payments`, { method: 'CASH' }, 'p')).body.error.code).toBe('FORBIDDEN_ROLE');
      const paid = await MG.post(`/dining-sessions/${s.id}/payments`, { method: 'CASH' }, 'pay-1');
      expect(paid.status).toBe(201);
      expect(paid.body.data.payment).toMatchObject({ totalAmount: 60000, method: 'CASH', status: 'PAID' });
      expect(paid.body.data.session).toMatchObject({ status: 'CLOSED' });
      expect(paid.body.data.session.closedAt).toBe(paid.body.data.payment.paidAt);
      expect((await table(1)).displayStatus).toBe('AVAILABLE');
      // Replay sau khi đã CLOSED vẫn trả đúng 201 cũ; key khác → 409
      const replay = await MG.post(`/dining-sessions/${s.id}/payments`, { method: 'CASH' }, 'pay-1');
      expect([replay.status, replay.body]).toEqual([201, paid.body]);
      expect((await MG.post(`/dining-sessions/${s.id}/payments`, { method: 'CASH' }, 'pay-2')).body.error.code).toBe('PAYMENT_ALREADY_EXISTS');
    });

    it('món SERVED 0đ bắt buộc thanh toán Payment = 0, không đóng bằng API-11', async () => {
      const s = await open();
      const it0 = (await order(s.id, [{ menuItemId: M.NUOC_LOC, quantity: 1 }])).body.data.items[0];
      await serve(it0.id);
      expect((await W.post(`/dining-sessions/${s.id}/close-empty`)).body.error.code).toBe('SESSION_NOT_EMPTY');
      await W.post(`/dining-sessions/${s.id}/bill-request`);
      const paid = await MG.post(`/dining-sessions/${s.id}/payments`, { method: 'TRANSFER' }, 'z');
      expect(paid.body.data.payment.totalAmount).toBe(0);
    });

    it('guard thanh toán: chưa yêu cầu → 409; phiên rỗng → SESSION_EMPTY; toàn hủy/hết → đóng không thanh toán', async () => {
      const s = await open();
      const it1 = (await order(s.id, [{ menuItemId: M.BIA, quantity: 1 }])).body.data.items[0];
      await serve(it1.id);
      expect((await MG.post(`/dining-sessions/${s.id}/payments`, { method: 'CASH' }, 'x')).body.error.code).toBe('SESSION_NOT_BILL_REQUESTED');
      const e = await open(2);
      expect((await W.post(`/dining-sessions/${e.id}/bill-request`)).body.error.code).toBe('SESSION_EMPTY');
      const c = await open(3);
      const ci = (await order(c.id, [{ menuItemId: M.BIA, quantity: 1 }])).body.data.items[0];
      await move(ci.id, 'WAITER', 'CANCELLED');
      const closed = await MG.post(`/dining-sessions/${c.id}/close-empty`);
      expect(closed.body.data).toMatchObject({ status: 'CLOSED' });
      const after = (await MG.get(`/dining-sessions/${c.id}`)).body.data;
      expect([after.orders.length, after.payment]).toEqual([1, null]); // giữ lịch sử, không Payment
    });

    it('5 lần thanh toán song song khác key → đúng 1 Payment', async () => {
      const s = await open();
      const it1 = (await order(s.id, [{ menuItemId: M.BIA, quantity: 2 }])).body.data.items[0];
      await serve(it1.id);
      await W.post(`/dining-sessions/${s.id}/bill-request`);
      const rs = await Promise.all(Array.from({ length: 5 }, (_, i) => MG.post(`/dining-sessions/${s.id}/payments`, { method: 'CASH' }, `p${i}`)));
      expect(rs.filter((r) => r.status === 201)).toHaveLength(1);
      expect(rs.filter((r) => r.body.error?.code === 'PAYMENT_ALREADY_EXISTS')).toHaveLength(4);
      const n = (await getPool().query('select count(*)::int n from payments where session_id=$1', [s.id])).rows[0].n;
      expect(n).toBe(1);
    });
  });

  it('C10: endpoint không tồn tại → 404 ENDPOINT_NOT_FOUND', async () => {
    const r = await W.get('/khong-co');
    expect([r.status, r.body.error.code]).toEqual([404, 'ENDPOINT_NOT_FOUND']);
  });
});
