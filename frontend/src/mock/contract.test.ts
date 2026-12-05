/**
 * Test hợp đồng (chạy trên MockServer). TV5 có thể map từng `it` sang TC trong Traceability.
 * Khi BE thật xong: chạy lại bộ này với transport = fetchTransport để kiểm tra BE khớp hợp đồng.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { checkOrderItemTransition, calcGrandTotal, nextStatusesFor } from '../domain/contract';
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
  it('BR-09: chỉ tính SERVED', () => {
    expect(
      calcGrandTotal([
        { quantity: 2, unitPrice: 15000, status: 'SERVED' },
        { quantity: 1, unitPrice: 60000, status: 'CANCELLED' },
        { quantity: 1, unitPrice: 90000, status: 'REJECTED' },
      ]),
    ).toBe(30000);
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
  it('DEC-06: MANAGER không được mở bàn → 403', () => {
    expect(call('POST', '/tables/1/dining-sessions', M, { guestCount: 4 }).status).toBe(403);
  });
  it('thiếu X-Role → 403 ROLE_REQUIRED; guestCount sai → 400', () => {
    const r = srv.handle({ method: 'GET', path: '/api/v1/tables', headers: {} });
    expect(code(r)).toBe('ROLE_REQUIRED');
    expect(call('POST', '/tables/1/dining-sessions', W, { guestCount: 0 }).status).toBe(400);
  });
});

describe('UC-02 Gọi món (API-04)', () => {
  it('TC-03: snapshot giá + gọi thêm tạo Order mới (BR-04)', () => {
    const { s, o } = openAndOrder();
    expect(o.roundNumber).toBe(1);
    expect(o.items[0]).toMatchObject({ unitPrice: 15000, quantity: 4, lineTotal: 60000, status: 'NEW' });
    const o2 = data(call('POST', `/dining-sessions/${s.id}/orders`, W, { items: [{ menuItemId: 2, quantity: 1 }] }, 'x'));
    expect(o2.roundNumber).toBe(2);
    expect(data(call('GET', `/dining-sessions/${s.id}`, W)).orders).toHaveLength(2);
  });
  it('Idempotency-Key: bấm đúp cùng key → không tạo trùng', () => {
    const s = data(call('POST', '/tables/2/dining-sessions', W, { guestCount: 2 }));
    const body = { items: [{ menuItemId: 1, quantity: 2 }] };
    const a = call('POST', `/dining-sessions/${s.id}/orders`, W, body, 'same');
    const b = call('POST', `/dining-sessions/${s.id}/orders`, W, body, 'same');
    expect(data(a).id).toBe(data(b).id);
    expect(data(call('GET', `/dining-sessions/${s.id}`, W)).orders).toHaveLength(1);
    expect(code(call('POST', `/dining-sessions/${s.id}/orders`, W, body))).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });
  it('món tạm hết → 409 MENU_ITEM_UNAVAILABLE; quantity 0 → 400', () => {
    const s = data(call('POST', '/tables/3/dining-sessions', W, { guestCount: 2 }));
    expect(code(call('POST', `/dining-sessions/${s.id}/orders`, W, { items: [{ menuItemId: 10, quantity: 1 }] }, 'a'))).toBe('MENU_ITEM_UNAVAILABLE');
    expect(call('POST', `/dining-sessions/${s.id}/orders`, W, { items: [{ menuItemId: 1, quantity: 0 }] }, 'b').status).toBe(400);
  });
});

describe('UC-03 / UC-04 / UC-05 (API-06, API-07)', () => {
  it('TC-05: hủy món NEW → CANCELLED', () => {
    const { o } = openAndOrder();
    const r = call('PATCH', `/order-items/${o.items[0].id}/status`, W, { status: 'CANCELLED' });
    expect(data(r).status).toBe('CANCELLED');
  });
  it('TC-06 / TC-BILL-06: hủy khi đã PREPARING → 409', () => {
    const { o } = openAndOrder();
    call('PATCH', `/order-items/${o.items[0].id}/status`, M, { status: 'PREPARING' });
    const r = call('PATCH', `/order-items/${o.items[0].id}/status`, W, { status: 'CANCELLED' });
    expect([r.status, code(r)]).toEqual([409, 'INVALID_STATUS_TRANSITION']);
  });
  it('TC-09 / DEC-04: báo hết món giữ dòng + lý do; thiếu lý do → 400', () => {
    const { o } = openAndOrder();
    const id = o.items[1].id;
    expect(call('PATCH', `/order-items/${id}/status`, M, { status: 'REJECTED' }).status).toBe(400);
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
  it('TC-08 / BR-07: SERVED chỉ từ READY; WAITER không được bấm READY', () => {
    const { o } = openAndOrder();
    const id = o.items[0].id;
    expect(code(call('PATCH', `/order-items/${id}/status`, W, { status: 'SERVED' }))).toBe('INVALID_STATUS_TRANSITION');
    call('PATCH', `/order-items/${id}/status`, M, { status: 'PREPARING' });
    expect(code(call('PATCH', `/order-items/${id}/status`, W, { status: 'READY' }))).toBe('FORBIDDEN_ROLE');
  });
});

describe('UC-06 / UC-07 Thanh toán (API-08..11)', () => {
  it('TC-10 / DEC-07: còn món chưa xong → khóa yêu cầu thanh toán', () => {
    const { s } = openAndOrder();
    const r = call('POST', `/dining-sessions/${s.id}/bill-request`, W);
    expect([r.status, code(r)]).toEqual([409, 'ITEMS_NOT_SERVED']);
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

    expect(data(call('POST', `/dining-sessions/${s.id}/bill-request`, W)).status).toBe('BILL_REQUESTED');
    // BR-04: đã BILL_REQUESTED thì không nhận Order mới
    expect(code(call('POST', `/dining-sessions/${s.id}/orders`, W, { items: [{ menuItemId: 1, quantity: 1 }] }, 'late'))).toBe('SESSION_NOT_OPEN');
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
  it('TC-14 / BR-10: chống thanh toán trùng (cùng key → replay, key khác → 409)', () => {
    const { s, o } = openAndOrder(4, [{ menuItemId: 3, quantity: 2 }]);
    serveAll(o.items);
    call('POST', `/dining-sessions/${s.id}/bill-request`, W);
    const a = call('POST', `/dining-sessions/${s.id}/payments`, M, { method: 'TRANSFER' }, 'k');
    const b = call('POST', `/dining-sessions/${s.id}/payments`, M, { method: 'TRANSFER' }, 'k');
    expect(data(b).payment.id).toBe(data(a).payment.id);
    expect(code(call('POST', `/dining-sessions/${s.id}/payments`, M, { method: 'CASH' }, 'other'))).toBe('PAYMENT_ALREADY_EXISTS');
  });
  it('thanh toán khi chưa yêu cầu → 409 SESSION_NOT_BILL_REQUESTED', () => {
    const { s, o } = openAndOrder(5, [{ menuItemId: 3, quantity: 1 }]);
    serveAll(o.items);
    expect(code(call('POST', `/dining-sessions/${s.id}/payments`, M, { method: 'CASH' }, 'z'))).toBe('SESSION_NOT_BILL_REQUESTED');
  });
  it('TC-BILL-01: đóng phiên rỗng OK; phiên có Order → 409; phiên rỗng không được yêu cầu bill', () => {
    const s = data(call('POST', '/tables/6/dining-sessions', W, { guestCount: 2 }));
    expect(code(call('POST', `/dining-sessions/${s.id}/bill-request`, W))).toBe('SESSION_EMPTY');
    expect(data(call('POST', `/dining-sessions/${s.id}/close-empty`, W)).status).toBe('CLOSED');
    const { s: s2 } = openAndOrder(7);
    expect(code(call('POST', `/dining-sessions/${s2.id}/close-empty`, W))).toBe('SESSION_NOT_EMPTY');
  });
});
