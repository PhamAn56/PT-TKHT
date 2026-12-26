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

  // ---------- W4–W5: B-01, B-03, B-04 (INT-02, INT-06, INT-12) ----------
  type Res = { status: number; body: { data?: any; error?: { code: string; message: string } } };
  /** Rút gọn kết quả để so theo thứ tự giữ khóa: mã lỗi nếu thất bại, ngược lại HTTP status */
  const outcome = (r: Res) => r.body.error?.code ?? r.status;
  const q = async (text: string, params: unknown[] = []) => (await getPool().query(text, params)).rows;
  const count = async (tableName: string) => (await q(`select count(*)::int n from ${tableName}`))[0].n as number;
  const setStatus = (itemId: number, status: string) => q('update order_items set status = $2::order_item_status where id = $1', [itemId, status]);
  const pay = (sid: number, key: string, method = 'CASH') => MG.post(`/dining-sessions/${sid}/payments`, { method }, key);
  const billRequest = (sid: number) => W.post(`/dining-sessions/${sid}/bill-request`);
  const closeEmpty = (sid: number) => W.post(`/dining-sessions/${sid}/close-empty`);
  /** Phiên có đúng 1 dòng Bia hơi ×2 (30.000đ) ở trạng thái cho trước (fixture, không đi qua API-07) */
  const sessionWithItem = async (status = 'NEW', tableId = 1) => {
    const s = await open(tableId);
    const item = (await order(s.id, [{ menuItemId: M.BIA, quantity: 2 }])).body.data.items[0];
    if (status !== 'NEW') await setStatus(item.id, status);
    return { sid: s.id as number, itemId: item.id as number };
  };
  const billedSession = async (tableId = 1) => {
    const x = await sessionWithItem('SERVED', tableId);
    expect((await billRequest(x.sid)).status).toBe(200);
    return x;
  };
  /** Chạy 2 request đồng thời; cặp kết quả phải thuộc các thứ tự khóa hợp lệ */
  const race = async (a: PromiseLike<Res>, b: PromiseLike<Res>, allowed: [unknown, unknown][]) => {
    const [ra, rb] = await Promise.all([a, b]);
    const got: [unknown, unknown] = [outcome(ra), outcome(rb)];
    expect(allowed).toContainEqual(got);
    return got;
  };

  describe('B-01 · INT-02: response replay lưu đúng wire wrapper', () => {
    it.each([
      ['API-04', 'orders'],
      ['API-10', 'payments'],
    ])('%s: response_body = body HTTP { data }, status_code = 201, replay không bọc hai lần', async (_api, kind) => {
      let send: () => PromiseLike<Res>;
      if (kind === 'orders') {
        const s = await open();
        send = () => order(s.id, [{ menuItemId: M.BIA, quantity: 2 }], 'wire');
      } else {
        const { sid } = await billedSession();
        send = () => pay(sid, 'wire');
      }
      const fresh = await send();
      expect(fresh.status).toBe(201);
      const rows = await q(`select status_code, response_body from idempotency_keys where idempotency_key = 'wire'`);
      expect(rows).toEqual([{ status_code: 201, response_body: fresh.body }]);
      const replay = await send();
      expect([replay.status, replay.body]).toEqual([201, fresh.body]);
      expect(await count(kind)).toBe(1);
    });

    it('API-04 replay sau khi phiên CLOSED vẫn trả 201 và body cũ', async () => {
      const s = await open();
      const send = () => order(s.id, [{ menuItemId: M.BIA, quantity: 1 }], 'closed-replay');
      const fresh = await send();
      await move(fresh.body.data.items[0].id, 'WAITER', 'CANCELLED');
      expect((await closeEmpty(s.id)).status).toBe(200);
      const replay = await send();
      expect([replay.status, replay.body]).toEqual([201, fresh.body]);
    });

    it('INT-02 backward-compat: bản ghi idempotency_keys cũ lưu DTO thô vẫn replay đúng { data } không bọc đôi', async () => {
      const s = await open();
      const send = () => order(s.id, [{ menuItemId: M.BIA, quantity: 1 }], 'legacy-raw');
      const fresh = await send();
      expect(fresh.status).toBe(201);
      // Giả lập bản ghi cũ trước INT-02 lưu DTO thô chưa có wrapper { data }
      await q(`update idempotency_keys set response_body = $1::jsonb where idempotency_key = 'legacy-raw'`, [
        JSON.stringify(fresh.body.data),
      ]);
      const replay = await send();
      expect([replay.status, replay.body]).toEqual([201, fresh.body]);
    });
  });

  describe('B-03 · INT-06: rollback khi DB lỗi giữa transaction', () => {
    /** Trigger tạm ném lỗi NGAY SAU khi ghi `tableName`; luôn gỡ kể cả khi assert thất bại */
    const failAfterWrite = async (tableName: string, event: 'INSERT' | 'UPDATE', run: () => PromiseLike<Res>) => {
      await q(`create or replace function tv3_fault() returns trigger language plpgsql as $$ begin raise exception 'TV3_INJECTED_FAULT'; end $$`);
      await q(`create trigger tv3_fault after ${event} on ${tableName} for each row execute function tv3_fault()`);
      try {
        return await run();
      } finally {
        await q(`drop trigger if exists tv3_fault on ${tableName}`);
        await q('drop function if exists tv3_fault()');
      }
    };
    const expectSafe500 = (r: Res) => {
      expect([r.status, r.body]).toEqual([500, { error: { code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' } }]);
    };

    it.each(['orders', 'order_items', 'idempotency_keys'])('AC-02.21: API-04 lỗi sau khi ghi %s → không còn dữ liệu dở; retry cùng key thành công', async (tableName) => {
      const s = await open();
      const send = () => order(s.id, [{ menuItemId: M.BIA, quantity: 1 }, { menuItemId: M.GA, quantity: 1 }], 'fault');
      expectSafe500(await failAfterWrite(tableName, 'INSERT', send));
      expect([await count('orders'), await count('order_items'), await count('idempotency_keys')]).toEqual([0, 0, 0]);
      const retry = await send();
      expect([retry.status, retry.body.data.roundNumber]).toEqual([201, 1]);
      expect([await count('orders'), await count('order_items'), await count('idempotency_keys')]).toEqual([1, 2, 1]);
    });

    it.each([
      ['payments', 'INSERT'],
      ['dining_sessions', 'UPDATE'],
      ['idempotency_keys', 'INSERT'],
    ] as const)('AC-06.15: API-10 lỗi sau khi ghi %s → giữ BILL_REQUESTED, không Payment; retry cùng key thành công', async (tableName, event) => {
      const { sid } = await billedSession();
      expectSafe500(await failAfterWrite(tableName, event, () => pay(sid, 'fault')));
      expect(await count('payments')).toBe(0);
      expect(await q('select status, closed_at from dining_sessions where id = $1', [sid])).toEqual([{ status: 'BILL_REQUESTED', closed_at: null }]);
      expect(await q(`select 1 from idempotency_keys where idempotency_key = 'fault'`)).toEqual([]);
      expect((await pay(sid, 'fault')).status).toBe(201);
      expect(await count('payments')).toBe(1);
    });

    it('AC-03.12: API-07 lỗi khi ghi → status, rejectReason, updatedAt giữ nguyên', async () => {
      const { itemId } = await sessionWithItem();
      const read = () => q('select status, reject_reason, updated_at from order_items where id = $1', [itemId]);
      const before = await read();
      expectSafe500(await failAfterWrite('order_items', 'UPDATE', () => move(itemId, 'MANAGER', 'REJECTED', 'Hết bia')));
      expect(await read()).toEqual(before);
    });
  });

  describe('B-03 · API-10: fixture phòng vệ và 404', () => {
    it.each([
      ['AC-06.17', 'READY', 'ITEMS_NOT_SERVED'],
      ['AC-06.18', 'CANCELLED', 'SESSION_EMPTY'],
    ])('%s: BILL_REQUESTED bất thường với dòng %s → 409 %s, không ghi gì', async (_ac, itemStatus, code) => {
      const { sid } = await sessionWithItem(itemStatus);
      await q(`update dining_sessions set status = 'BILL_REQUESTED' where id = $1`, [sid]);
      const r = await pay(sid, 'guard');
      expect([r.status, r.body.error.code]).toEqual([409, code]);
      expect(await count('payments')).toBe(0);
      expect(await q('select status from dining_sessions where id = $1', [sid])).toEqual([{ status: 'BILL_REQUESTED' }]);
      expect(await q(`select 1 from idempotency_keys where idempotency_key = 'guard'`)).toEqual([]);
    });

    it('AC-06.19: phiên không tồn tại → 404, không lưu replay', async () => {
      const r = await pay(999999, 'no-session');
      expect([r.status, r.body.error.code]).toEqual([404, 'SESSION_NOT_FOUND']);
      expect([await count('payments'), await count('idempotency_keys')]).toEqual([0, 0]);
    });
  });

  describe('B-04 · Race liên module: kết quả theo thứ tự giữ khóa phiên', () => {
    it('AC-03.11: hai lần NEW→PREPARING → 1×200, 1×409', async () => {
      const { itemId } = await sessionWithItem();
      await race(move(itemId, 'MANAGER', 'PREPARING'), move(itemId, 'MANAGER', 'PREPARING'), [
        [200, 'INVALID_STATUS_TRANSITION'], ['INVALID_STATUS_TRANSITION', 200],
      ]);
    });

    it('AC-03.11: PREPARING→READY vs PREPARING→REJECTED → 1×200, 1×409', async () => {
      const { itemId } = await sessionWithItem('PREPARING');
      await race(move(itemId, 'MANAGER', 'READY'), move(itemId, 'MANAGER', 'REJECTED', 'Hết'), [
        [200, 'INVALID_STATUS_TRANSITION'], ['INVALID_STATUS_TRANSITION', 200],
      ]);
    });

    it('AC-03.11: NEW→PREPARING vs NEW→REJECTED có thể cả hai 200; trạng thái cuối luôn REJECTED', async () => {
      const { itemId } = await sessionWithItem();
      await race(move(itemId, 'MANAGER', 'PREPARING'), move(itemId, 'MANAGER', 'REJECTED', 'Hết'), [
        [200, 200], ['INVALID_STATUS_TRANSITION', 200],
      ]);
      expect(await q('select status from order_items where id = $1', [itemId])).toEqual([{ status: 'REJECTED' }]);
    });

    it('AC-02.17: API-04 vs API-11 trên phiên chưa gọi món', async () => {
      const s = await open();
      await race(order(s.id, [{ menuItemId: M.BIA, quantity: 1 }]), closeEmpty(s.id), [
        [201, 'ITEMS_NOT_SERVED'], ['SESSION_NOT_OPEN', 200],
      ]);
    });

    it('AC-04.07a: API-07 (READY→SERVED cuối) vs API-08', async () => {
      const { sid, itemId } = await sessionWithItem('READY');
      await race(move(itemId, 'WAITER', 'SERVED'), billRequest(sid), [[200, 200], [200, 'ITEMS_NOT_SERVED']]);
    });

    it('AC-04.07b: API-07 (→REJECTED cuối) vs API-11', async () => {
      const { sid, itemId } = await sessionWithItem();
      await race(move(itemId, 'MANAGER', 'REJECTED', 'Hết'), closeEmpty(sid), [[200, 200], [200, 'ITEMS_NOT_SERVED']]);
    });

    it('AC-04.07c: API-07 vs API-10 trên phiên OPEN → API-10 luôn 409 SESSION_NOT_BILL_REQUESTED', async () => {
      const { sid, itemId } = await sessionWithItem('READY');
      await race(move(itemId, 'WAITER', 'SERVED'), pay(sid, 'race-open'), [[200, 'SESSION_NOT_BILL_REQUESTED']]);
      expect(await count('payments')).toBe(0);
    });

    it('AC-04.07c: API-07 vs API-10 khi phiên đã BILL_REQUESTED → API-07 luôn 409 SESSION_NOT_OPEN', async () => {
      const { sid, itemId } = await billedSession();
      await race(move(itemId, 'WAITER', 'SERVED'), pay(sid, 'race-billed'), [['SESSION_NOT_OPEN', 201]]);
      expect(await count('payments')).toBe(1);

      // Fixture phòng vệ: BILL_REQUESTED nhưng còn dòng chờ → API-10 chặn, API-07 không gỡ được
      const odd = await sessionWithItem('READY', 2);
      await q(`update dining_sessions set status = 'BILL_REQUESTED' where id = $1`, [odd.sid]);
      await race(move(odd.itemId, 'WAITER', 'SERVED'), pay(odd.sid, 'race-odd'), [['SESSION_NOT_OPEN', 'ITEMS_NOT_SERVED']]);
      expect(await count('payments')).toBe(1);
      expect(await q('select status from order_items where id = $1', [odd.itemId])).toEqual([{ status: 'READY' }]);
    });

    it('AC-06.10: hai API-08 đồng thời → 1×200, 1×409', async () => {
      const { sid } = await sessionWithItem('SERVED');
      await race(billRequest(sid), billRequest(sid), [[200, 'SESSION_NOT_OPEN'], ['SESSION_NOT_OPEN', 200]]);
    });

    it('AC-06.14: API-08 vs API-10', async () => {
      const { sid } = await sessionWithItem('SERVED');
      const [, paid] = await race(billRequest(sid), pay(sid, 'race'), [[200, 201], [200, 'SESSION_NOT_BILL_REQUESTED']]);
      expect(await count('payments')).toBe(paid === 201 ? 1 : 0);
    });

    it('AC-06.16: API-08 vs API-11 khi có món SERVED và khi phiên rỗng', async () => {
      const { sid } = await sessionWithItem('SERVED');
      await race(billRequest(sid), closeEmpty(sid), [[200, 'SESSION_NOT_OPEN'], [200, 'SESSION_NOT_EMPTY']]);
      const empty = await open(2);
      await race(billRequest(empty.id), closeEmpty(empty.id), [['SESSION_EMPTY', 200], ['SESSION_NOT_OPEN', 200]]);
    });

    it('AC-06.16c: API-10 vs API-11 — BILL_REQUESTED, OPEN có món SERVED, OPEN rỗng', async () => {
      const { sid } = await billedSession();
      await race(pay(sid, 'race-c1'), closeEmpty(sid), [[201, 'SESSION_NOT_OPEN']]);
      expect(await count('payments')).toBe(1);

      const served = await sessionWithItem('SERVED', 2);
      await race(pay(served.sid, 'race-c2'), closeEmpty(served.sid), [['SESSION_NOT_BILL_REQUESTED', 'SESSION_NOT_EMPTY']]);

      const empty = await open(3);
      await race(pay(empty.id, 'race-c3'), closeEmpty(empty.id), [['SESSION_NOT_BILL_REQUESTED', 200]]);
      expect(await q('select id, status from dining_sessions order by id')).toEqual([
        { id: sid, status: 'CLOSED' },
        { id: served.sid, status: 'OPEN' },
        { id: empty.id, status: 'CLOSED' },
      ]);
      expect(await count('payments')).toBe(1);
      expect(await count(`idempotency_keys where route like '%payments'`)).toBe(1);
    });
  });

  describe('B-04 · INT-12: API đọc nhiều truy vấn chỉ thấy một phiên bản dữ liệu', () => {
    /**
     * Giữ khóa `lockedTable` để API đọc dừng giữa chừng (sau truy vấn phiên), commit thay đổi rồi thả khóa.
     * Nếu các truy vấn không chung snapshot, response sẽ trộn phiên cũ với dữ liệu con mới.
     */
    const readDuringWrite = async (path: string, lockedTable: string, write: (run: (t: string, p?: unknown[]) => Promise<unknown>) => Promise<void>) => {
      const client = await getPool().connect();
      try {
        await client.query('begin');
        await client.query(`lock table ${lockedTable} in access exclusive mode`);
        const reading = MG.get(path).then((r) => r);
        await expect
          .poll(() => q(`select 1 from pg_locks where relation = $1::regclass and not granted`, [lockedTable]), { timeout: 5000 })
          .not.toEqual([]);
        await write((t, p) => client.query(t, p));
        await client.query('commit');
        const res = await reading;
        expect(res.status).toBe(200);
        return res.body.data;
      } catch (e) {
        await client.query('rollback');
        throw e;
      } finally {
        client.release();
      }
    };

    it('API-05: không trả phiên BILL_REQUESTED kèm Payment đã PAID', async () => {
      const { sid } = await billedSession();
      const d = await readDuringWrite(`/dining-sessions/${sid}`, 'payments', async (run) => {
        await run(`insert into payments (session_id, total_amount, method) values ($1, 30000, 'CASH')`, [sid]);
        await run(`update dining_sessions set status = 'CLOSED', closed_at = now() where id = $1`, [sid]);
      });
      expect([d.status, d.payment]).toEqual(['BILL_REQUESTED', null]);
    });

    it('API-09: trạng thái phiên và dòng món thuộc cùng một phiên bản', async () => {
      const { sid, itemId } = await sessionWithItem('READY');
      const d = await readDuringWrite(`/dining-sessions/${sid}/bill`, 'order_items', async (run) => {
        await run(`update order_items set status = 'SERVED' where id = $1`, [itemId]);
        await run(`update dining_sessions set status = 'BILL_REQUESTED' where id = $1`, [sid]);
      });
      expect([d.sessionStatus, d.blockingItemCount, d.grandTotal]).toEqual(['OPEN', 1, 0]);
    });

    it('API-01: trạng thái bàn và số món chờ thuộc cùng một phiên bản', async () => {
      const { sid, itemId } = await sessionWithItem('READY');
      const tablesDto = await readDuringWrite('/tables', 'order_items', async (run) => {
        await run(`update order_items set status = 'SERVED' where id = $1`, [itemId]);
        await run(`update dining_sessions set status = 'BILL_REQUESTED' where id = $1`, [sid]);
      });
      expect(tablesDto[0]).toMatchObject({ displayStatus: 'OCCUPIED', activeSession: { pendingItemCount: 1, readyItemCount: 1 } });
    });
  });

  it('C10: endpoint không tồn tại → 404 ENDPOINT_NOT_FOUND', async () => {
    const r = await W.get('/khong-co');
    expect([r.status, r.body.error.code]).toEqual([404, 'ENDPOINT_NOT_FOUND']);
  });
});
