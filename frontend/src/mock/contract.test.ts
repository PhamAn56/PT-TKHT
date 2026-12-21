/**
 * Test hợp đồng & regression (chạy trên MockServer).
 * Đối chiếu CONTRACT.md (Baseline v2.1 + Master Baseline v1.0).
 * Lưu ý: bộ test này kiểm tra logic nghiệp vụ đơn luồng trên MockServer;
 * concurrency/transaction/persistence sẽ được test riêng khi backend PostgreSQL + Drizzle hoàn thiện.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  calcGrandTotal,
  canCloseEmpty,
  canRequestBill,
  checkOrderItemTransition,
  nextStatusesFor,
} from '../shared/contract';
import { MockServer } from './mockServer';

let srv: MockServer;
let n = 0;
const call = (method: string, path: string, role: string, body?: unknown, key?: string) =>
  srv.handle({
    method,
    path: `/api/v1${path}`,
    headers: { 'X-Role': role, ...(key ? { 'Idempotency-Key': key } : {}) },
    body,
  });
const W = 'WAITER';
const M = 'MANAGER';
const data = (r: { body: unknown }) => (r.body as { data: any }).data;
const code = (r: { body: unknown }) => (r.body as { error: { code: string } }).error.code;

function openAndOrder(tableId = 1, items = [{ menuItemId: 1, quantity: 4 }, { menuItemId: 5, quantity: 1 }]) {
  const s = data(call('POST', `/tables/${tableId}/dining-sessions`, W, { guestCount: 4 }));
  const o = data(call('POST', `/dining-sessions/${s.id}/orders`, W, { items }, `k${++n}`));
  return { s, o };
}
function serveAll(orderItems: { id: number }[]) {
  for (const it of orderItems) {
    call('PATCH', `/order-items/${it.id}/status`, M, { status: 'PREPARING' });
    call('PATCH', `/order-items/${it.id}/status`, M, { status: 'READY' });
    call('PATCH', `/order-items/${it.id}/status`, W, { status: 'SERVED' });
  }
}

beforeEach(() => {
  srv = new MockServer(() => new Date('2026-12-05T12:00:00Z'));
});

describe('Domain rules', () => {
  it('DEC-03: ma trận chuyển trạng thái OrderItem', () => {
    expect(checkOrderItemTransition('NEW', 'CANCELLED', 'WAITER')).toBe('OK');
    expect(checkOrderItemTransition('PREPARING', 'CANCELLED', 'WAITER')).toBe('INVALID_STATUS_TRANSITION');
    expect(checkOrderItemTransition('NEW', 'PREPARING', 'WAITER')).toBe('FORBIDDEN_ROLE');
    expect(checkOrderItemTransition('PREPARING', 'REJECTED', 'MANAGER')).toBe('OK');
    expect(checkOrderItemTransition('READY', 'REJECTED', 'MANAGER')).toBe('INVALID_STATUS_TRANSITION');
    expect(checkOrderItemTransition('NEW', 'SERVED', 'WAITER')).toBe('INVALID_STATUS_TRANSITION'); // BR-07
    expect(nextStatusesFor('NEW', 'WAITER')).toEqual(['CANCELLED']);
    expect(nextStatusesFor('READY', 'WAITER')).toEqual(['SERVED']);
  });

  it('BR-09: chỉ tính SERVED; canRequestBill / canCloseEmpty theo số dòng pending & served', () => {
    expect(
      calcGrandTotal([
        { quantity: 2, unitPrice: 15000, status: 'SERVED' },
        { quantity: 1, unitPrice: 60000, status: 'CANCELLED' },
        { quantity: 1, unitPrice: 90000, status: 'REJECTED' },
      ]),
    ).toBe(30000);
    expect(canRequestBill('OPEN', [{ status: 'CANCELLED' }, { status: 'REJECTED' }])).toBe(false);
    expect(canCloseEmpty('OPEN', [{ status: 'CANCELLED' }, { status: 'REJECTED' }])).toBe(true);
    expect(canRequestBill('OPEN', [{ status: 'SERVED' }])).toBe(true);
    expect(canCloseEmpty('OPEN', [{ status: 'SERVED' }])).toBe(false);
  });
});

describe('UC-01 Mở bàn (API-01, API-02)', () => {
  it('TC-01: mở bàn trống → 201, bàn thành OCCUPIED', () => {
    const r = call('POST', '/tables/1/dining-sessions', W, { guestCount: 4 });
    expect(r.status).toBe(201);
    const t = data(call('GET', '/tables', W)).find((x: any) => x.id === 1);
    expect(t.displayStatus).toBe('OCCUPIED');
  });

  it('TC-02 / DEC-01: mở lần 2 cùng bàn → 409 SESSION_ALREADY_ACTIVE', () => {
    call('POST', '/tables/1/dining-sessions', W, { guestCount: 4 });
    const r = call('POST', '/tables/1/dining-sessions', W, { guestCount: 2 });
    expect([r.status, code(r)]).toEqual([409, 'SESSION_ALREADY_ACTIVE']);
  });

  it('DEC-06: MANAGER không được mở bàn → 403 FORBIDDEN_ROLE', () => {
    const r = call('POST', '/tables/1/dining-sessions', M, { guestCount: 4 });
    expect([r.status, code(r)]).toEqual([403, 'FORBIDDEN_ROLE']);
  });

  it('thiếu X-Role → 403 ROLE_REQUIRED; guestCount sai → 400 VALIDATION_ERROR', () => {
    const r = srv.handle({ method: 'GET', path: '/api/v1/tables', headers: {} });
    expect(code(r)).toBe('ROLE_REQUIRED');
    expect(call('POST', '/tables/1/dining-sessions', W, { guestCount: 0 }).status).toBe(400);
    expect(call('POST', '/tables/1/dining-sessions', W, { guestCount: 51 }).status).toBe(400);
  });
});

describe('UC-02 Gọi món (API-03, API-04)', () => {
  it('TC-03: snapshot giá bất biến khi đổi giá menu + gọi thêm tạo Order mới (BR-04, DEC-02)', () => {
    const { s, o } = openAndOrder();
    expect(o.roundNumber).toBe(1);
    expect(o.items[0]).toMatchObject({ unitPrice: 15000, quantity: 4, lineTotal: 60000, status: 'NEW' });

    srv.setMenuPrice(1, 20000);
    const o2 = data(call('POST', `/dining-sessions/${s.id}/orders`, W, { items: [{ menuItemId: 1, quantity: 1 }] }, 'x'));
    expect(o2.roundNumber).toBe(2);
    expect(o2.items[0].unitPrice).toBe(20000);

    const detail = data(call('GET', `/dining-sessions/${s.id}`, W));
    expect(detail.orders).toHaveLength(2);
    expect(detail.orders[0].items[0].unitPrice).toBe(15000); // lượt 1 không đổi giá
  });

  it('Idempotency-Key: cùng key/payload → replay 201; cùng key khác payload → 409 IDEMPOTENCY_KEY_CONFLICT', () => {
    const s = data(call('POST', '/tables/2/dining-sessions', W, { guestCount: 2 }));
    const body1 = { items: [{ menuItemId: 1, quantity: 2 }] };
    const body2 = { items: [{ menuItemId: 1, quantity: 3 }] };
    const a = call('POST', `/dining-sessions/${s.id}/orders`, W, body1, 'same');
    const b = call('POST', `/dining-sessions/${s.id}/orders`, W, body1, 'same');
    expect(b.status).toBe(201);
    expect(data(a).id).toBe(data(b).id);
    expect(data(call('GET', `/dining-sessions/${s.id}`, W)).orders).toHaveLength(1);

    const conflict = call('POST', `/dining-sessions/${s.id}/orders`, W, body2, 'same');
    expect([conflict.status, code(conflict)]).toEqual([409, 'IDEMPOTENCY_KEY_CONFLICT']);

    expect(code(call('POST', `/dining-sessions/${s.id}/orders`, W, body1))).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });

  it('món tạm hết → 409 MENU_ITEM_UNAVAILABLE; quantity 0 → 400; tràn INT32 → 400', () => {
    const s = data(call('POST', '/tables/3/dining-sessions', W, { guestCount: 2 }));
    expect(code(call('POST', `/dining-sessions/${s.id}/orders`, W, { items: [{ menuItemId: 10, quantity: 1 }] }, 'a'))).toBe(
      'MENU_ITEM_UNAVAILABLE',
    );
    expect(call('POST', `/dining-sessions/${s.id}/orders`, W, { items: [{ menuItemId: 1, quantity: 0 }] }, 'b').status).toBe(400);

    srv.setMenuPrice(9, 100_000_000);
    const overflow = call('POST', `/dining-sessions/${s.id}/orders`, W, { items: [{ menuItemId: 9, quantity: 30 }] }, 'ov');
    expect([overflow.status, code(overflow)]).toEqual([400, 'VALIDATION_ERROR']);
  });

  it('C05 thứ tự lỗi API-04 khớp backend: 404 phiên → 404 món → 409 OPEN → 409 hết món', () => {
    const post = (sid: number, items: unknown, key: string) => call('POST', `/dining-sessions/${sid}/orders`, W, { items }, key);
    expect(code(post(9999, [{ menuItemId: 999, quantity: 1 }], 'c1'))).toBe('SESSION_NOT_FOUND');
    const s = data(call('POST', '/tables/4/dining-sessions', W, { guestCount: 2 }));
    // món tạm hết đứng TRƯỚC món không tồn tại trong payload → vẫn trả 404 trước
    expect(code(post(s.id, [{ menuItemId: 10, quantity: 1 }, { menuItemId: 999, quantity: 1 }], 'c2'))).toBe('MENU_ITEM_NOT_FOUND');
    call('POST', `/dining-sessions/${s.id}/close-empty`, W);
    expect(code(post(s.id, [{ menuItemId: 10, quantity: 1 }], 'c3'))).toBe('SESSION_NOT_OPEN');
    expect(code(call('GET', '/khong-co', W))).toBe('ENDPOINT_NOT_FOUND');
  });
});

describe('UC-03 / UC-04 / UC-05 (API-06, API-07)', () => {
  it('TC-05: hủy món NEW → CANCELLED', () => {
    const { o } = openAndOrder();
    const r = call('PATCH', `/order-items/${o.items[0].id}/status`, W, { status: 'CANCELLED' });
    expect(data(r).status).toBe('CANCELLED');
  });

  it('TC-06 / TC-BILL-06: hủy khi đã PREPARING → 409 INVALID_STATUS_TRANSITION', () => {
    const { o } = openAndOrder();
    call('PATCH', `/order-items/${o.items[0].id}/status`, M, { status: 'PREPARING' });
    const r = call('PATCH', `/order-items/${o.items[0].id}/status`, W, { status: 'CANCELLED' });
    expect([r.status, code(r)]).toEqual([409, 'INVALID_STATUS_TRANSITION']);
  });

  it('TC-09 / DEC-04: báo hết món giữ dòng + lý do; thiếu hoặc blank lý do → 400', () => {
    const { o } = openAndOrder();
    const id = o.items[1].id;
    expect(call('PATCH', `/order-items/${id}/status`, M, { status: 'REJECTED' }).status).toBe(400);
    expect(call('PATCH', `/order-items/${id}/status`, M, { status: 'REJECTED', rejectReason: '   ' }).status).toBe(400);
    const r = call('PATCH', `/order-items/${id}/status`, M, { status: 'REJECTED', rejectReason: 'Hết lạc' });
    expect(data(r)).toMatchObject({ status: 'REJECTED', rejectReason: 'Hết lạc' });
  });

  it('TC-07: kitchen board chỉ lấy NEW/PREPARING/READY, WAITER bị 403', () => {
    const { o } = openAndOrder();
    serveAll([o.items[0]]);
    const list = data(call('GET', '/order-items?status=NEW,PREPARING,READY', M));
    expect(list.map((x: any) => x.id)).toEqual([o.items[1].id]);
    expect(list[0].tableCode).toBe('B01');
    expect(call('GET', '/order-items', W).status).toBe(403);
  });

  it('TC-08 / BR-07: SERVED chỉ từ READY; WAITER không được bấm READY; phiên không OPEN chặn API-07', () => {
    const { s, o } = openAndOrder();
    const id = o.items[0].id;
    expect(code(call('PATCH', `/order-items/${id}/status`, W, { status: 'SERVED' }))).toBe('INVALID_STATUS_TRANSITION');
    call('PATCH', `/order-items/${id}/status`, M, { status: 'PREPARING' });
    expect(code(call('PATCH', `/order-items/${id}/status`, W, { status: 'READY' }))).toBe('FORBIDDEN_ROLE');

    // Khi phiên chuyển BILL_REQUESTED, mọi gọi API-07 phải bị chặn 409 SESSION_NOT_OPEN trước
    call('PATCH', `/order-items/${id}/status`, M, { status: 'READY' });
    call('PATCH', `/order-items/${id}/status`, W, { status: 'SERVED' });
    call('PATCH', `/order-items/${o.items[1].id}/status`, W, { status: 'CANCELLED' });
    call('POST', `/dining-sessions/${s.id}/bill-request`, W);
    const closedGuard = call('PATCH', `/order-items/${id}/status`, W, { status: 'CANCELLED' });
    expect([closedGuard.status, code(closedGuard)]).toEqual([409, 'SESSION_NOT_OPEN']);
  });
});

describe('UC-06 / UC-06a / UC-07 Thanh toán & Đóng phiên (API-08..11)', () => {
  it('TC-14 / DEC-07: còn món chưa xong → khóa API-08 và API-11 với 409 ITEMS_NOT_SERVED', () => {
    const { s } = openAndOrder();
    const rBill = call('POST', `/dining-sessions/${s.id}/bill-request`, W);
    const rClose = call('POST', `/dining-sessions/${s.id}/close-empty`, W);
    expect([rBill.status, code(rBill)]).toEqual([409, 'ITEMS_NOT_SERVED']);
    expect([rClose.status, code(rClose)]).toEqual([409, 'ITEMS_NOT_SERVED']);
  });

  it('TC-11..13: luồng đầy đủ — hủy/hết món không tính tiền, thanh toán đóng bàn', () => {
    const { s } = openAndOrder(1, [
      { menuItemId: 1, quantity: 4 }, // 60.000 → SERVED
      { menuItemId: 6, quantity: 1 }, // 60.000 → CANCELLED
      { menuItemId: 8, quantity: 1 }, // 90.000 → REJECTED
    ]);
    const items = data(call('GET', `/dining-sessions/${s.id}`, W)).orders[0].items;
    serveAll([items[0]]);
    call('PATCH', `/order-items/${items[1].id}/status`, W, { status: 'CANCELLED' });
    call('PATCH', `/order-items/${items[2].id}/status`, M, { status: 'REJECTED', rejectReason: 'Hết chân gà' });

    const detailBeforeBill = data(call('GET', `/dining-sessions/${s.id}`, W));
    expect(detailBeforeBill.summary).toMatchObject({
      servedTotal: 60000,
      pendingItemCount: 0,
      canRequestBill: true,
      canCloseEmpty: false,
    });

    expect(data(call('POST', `/dining-sessions/${s.id}/bill-request`, W)).status).toBe('BILL_REQUESTED');
    // BR-04: đã BILL_REQUESTED thì không nhận Order mới
    expect(code(call('POST', `/dining-sessions/${s.id}/orders`, W, { items: [{ menuItemId: 1, quantity: 1 }] }, 'late'))).toBe(
      'SESSION_NOT_OPEN',
    );
    expect(data(call('GET', '/tables', M))[0].displayStatus).toBe('BILLING');

    const bill = data(call('GET', `/dining-sessions/${s.id}/bill`, M));
    expect(bill).toMatchObject({ grandTotal: 60000, discount: 0, vat: 0, blockingItemCount: 0 });
    expect(bill.lines).toHaveLength(3); // vẫn hiện dòng hủy/hết để đối soát

    expect(call('POST', `/dining-sessions/${s.id}/payments`, W, { method: 'CASH' }, 'p').status).toBe(403);
    const paid = call('POST', `/dining-sessions/${s.id}/payments`, M, { method: 'CASH' }, 'pay-1');
    expect(paid.status).toBe(201);
    expect(data(paid).payment.totalAmount).toBe(60000);
    expect(data(paid).session.status).toBe('CLOSED');
    expect(data(call('GET', '/tables', M))[0].displayStatus).toBe('AVAILABLE');
  });

  it('TC-12 / TC-BILL-08 / BR-10: chống thanh toán trùng (cùng key/payload → replay 201, khác payload → 409 conflict, key khác → 409 PAYMENT_ALREADY_EXISTS)', () => {
    const { s, o } = openAndOrder(4, [{ menuItemId: 3, quantity: 2 }]);
    serveAll(o.items);
    call('POST', `/dining-sessions/${s.id}/bill-request`, W);
    const a = call('POST', `/dining-sessions/${s.id}/payments`, M, { method: 'TRANSFER' }, 'k');
    const b = call('POST', `/dining-sessions/${s.id}/payments`, M, { method: 'TRANSFER' }, 'k');
    expect(b.status).toBe(201);
    expect(data(b).payment.id).toBe(data(a).payment.id);

    const conflict = call('POST', `/dining-sessions/${s.id}/payments`, M, { method: 'CASH' }, 'k');
    expect([conflict.status, code(conflict)]).toEqual([409, 'IDEMPOTENCY_KEY_CONFLICT']);

    const dup = call('POST', `/dining-sessions/${s.id}/payments`, M, { method: 'CASH' }, 'other');
    expect([dup.status, code(dup)]).toEqual([409, 'PAYMENT_ALREADY_EXISTS']);
  });

  it('thanh toán khi chưa yêu cầu → 409 SESSION_NOT_BILL_REQUESTED', () => {
    const { s, o } = openAndOrder(5, [{ menuItemId: 3, quantity: 1 }]);
    serveAll(o.items);
    expect(code(call('POST', `/dining-sessions/${s.id}/payments`, M, { method: 'CASH' }, 'z'))).toBe(
      'SESSION_NOT_BILL_REQUESTED',
    );
  });

  it('TC-BILL-01 / UC-06a: đóng phiên rỗng OK; phiên toàn CANCELLED/REJECTED đóng không Payment và giữ lịch sử', () => {
    // 1. Phiên chưa gọi món
    const sEmpty = data(call('POST', '/tables/6/dining-sessions', W, { guestCount: 2 }));
    expect(code(call('POST', `/dining-sessions/${sEmpty.id}/bill-request`, W))).toBe('SESSION_EMPTY');
    expect(data(call('POST', `/dining-sessions/${sEmpty.id}/close-empty`, W)).status).toBe('CLOSED');

    // 2. Phiên có Order nhưng toàn bộ CANCELLED/REJECTED
    const { s: sAllVoid, o } = openAndOrder(7, [
      { menuItemId: 1, quantity: 2 },
      { menuItemId: 5, quantity: 1 },
    ]);
    call('PATCH', `/order-items/${o.items[0].id}/status`, W, { status: 'CANCELLED' });
    call('PATCH', `/order-items/${o.items[1].id}/status`, M, { status: 'REJECTED', rejectReason: 'Hết lạc' });

    const detail = data(call('GET', `/dining-sessions/${sAllVoid.id}`, W));
    expect(detail.summary).toMatchObject({
      servedTotal: 0,
      pendingItemCount: 0,
      canRequestBill: false,
      canCloseEmpty: true,
    });
    expect(code(call('POST', `/dining-sessions/${sAllVoid.id}/bill-request`, W))).toBe('SESSION_EMPTY');

    const closed = call('POST', `/dining-sessions/${sAllVoid.id}/close-empty`, M);
    expect(closed.status).toBe(200);
    expect(data(closed).status).toBe('CLOSED');

    // Lịch sử Order/OrderItem vẫn được giữ nguyên, không có Payment
    const afterClose = data(call('GET', `/dining-sessions/${sAllVoid.id}`, M));
    expect(afterClose.orders).toHaveLength(1);
    expect(afterClose.orders[0].items).toHaveLength(2);
    expect(afterClose.payment).toBeNull();
  });

  it('W3-Q04: món SERVED giá 0 VND vẫn bắt buộc qua luồng thanh toán (chặn API-11, cho phép API-08/10 với Payment = 0)', () => {
    const { s, o } = openAndOrder(8, [{ menuItemId: 13, quantity: 2 }]); // Nước lọc: 0 VND
    serveAll(o.items);

    const detail = data(call('GET', `/dining-sessions/${s.id}`, W));
    expect(detail.summary).toMatchObject({
      servedTotal: 0,
      pendingItemCount: 0,
      canRequestBill: true,
      canCloseEmpty: false,
    });

    // API-11 phải bị chặn vì servedCount > 0 (KHÔNG dựa totalAmount === 0)
    const closeRes = call('POST', `/dining-sessions/${s.id}/close-empty`, W);
    expect([closeRes.status, code(closeRes)]).toEqual([409, 'SESSION_NOT_EMPTY']);

    // API-08 & API-10 thành công, tạo Payment totalAmount = 0
    const billReq = call('POST', `/dining-sessions/${s.id}/bill-request`, W);
    expect(billReq.status).toBe(200);

    const bill = data(call('GET', `/dining-sessions/${s.id}/bill`, M));
    expect(bill.lines[0]).toMatchObject({ billable: true, lineTotal: 0, unitPrice: 0 });
    expect(bill.grandTotal).toBe(0);

    const paid = call('POST', `/dining-sessions/${s.id}/payments`, M, { method: 'CASH' }, 'zero-pay');
    expect(paid.status).toBe(201);
    expect(data(paid).payment).toMatchObject({ totalAmount: 0, status: 'PAID', method: 'CASH' });
    expect(data(paid).session.status).toBe('CLOSED');
  });
});
