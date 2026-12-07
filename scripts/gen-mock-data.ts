// Sinh docs/mock-data.json từ MockServer (ví dụ response luôn khớp hợp đồng).
// Chạy: cd backend && npx tsx ../scripts/gen-mock-data.ts
import { writeFileSync } from 'node:fs';
import { MockServer } from '../frontend/src/mock/mockServer';
import { DEMO_ACCOUNTS, SEED_MENU, SEED_TABLES } from '../frontend/src/mock/seed';

let t = Date.parse('2026-12-05T11:00:00Z');
const srv = new MockServer(() => new Date((t += 60_000)));
const ex: Record<string, unknown> = {};
const call = (label: string, method: string, path: string, role: string, body?: unknown, key?: string) => {
  const r = srv.handle({ method, path: `/api/v1${path}`, headers: { 'X-Role': role, ...(key ? { 'Idempotency-Key': key } : {}) }, body });
  ex[label] = { request: { method, path: `/api/v1${path}`, headers: { 'X-Role': role, ...(key ? { 'Idempotency-Key': key } : {}) }, ...(body ? { body } : {}) }, response: { status: r.status, body: r.body } };
  return (r.body as any).data;
};

const s = call('API-02 mở bàn B05', 'POST', '/tables/5/dining-sessions', 'WAITER', { guestCount: 4, note: 'Khách quen' });
const o = call('API-04 gọi món lần đầu', 'POST', `/dining-sessions/${s.id}/orders`, 'WAITER',
  { items: [{ menuItemId: 2, quantity: 1 }, { menuItemId: 5, quantity: 1 }, { menuItemId: 6, quantity: 1, note: 'Ít cay' }] }, 'demo-key-0001');
call('API-07 (409) chạy bàn cố hủy món đã nhận làm', 'PATCH', `/order-items/${o.items[0].id}/status`, 'MANAGER', { status: 'PREPARING' });
call('API-07 (409) chạy bàn cố hủy món đã nhận làm', 'PATCH', `/order-items/${o.items[0].id}/status`, 'WAITER', { status: 'CANCELLED' });
call('API-07 quản lý báo hết món', 'PATCH', `/order-items/${o.items[2].id}/status`, 'MANAGER', { status: 'REJECTED', rejectReason: 'Hết nem chua' });
call('API-06 bảng bếp/quầy', 'GET', '/order-items?status=NEW,PREPARING,READY', 'MANAGER');
call('API-07 quản lý báo sẵn sàng', 'PATCH', `/order-items/${o.items[0].id}/status`, 'MANAGER', { status: 'READY' });
for (const it of [o.items[1]]) { srv.handle({ method: 'PATCH', path: `/api/v1/order-items/${it.id}/status`, headers: { 'X-Role': 'MANAGER' }, body: { status: 'PREPARING' } }); srv.handle({ method: 'PATCH', path: `/api/v1/order-items/${it.id}/status`, headers: { 'X-Role': 'MANAGER' }, body: { status: 'READY' } }); }
call('API-08 (409) yêu cầu thanh toán khi còn món chưa mang', 'POST', `/dining-sessions/${s.id}/bill-request`, 'WAITER');
call('API-07 chạy bàn xác nhận đã mang', 'PATCH', `/order-items/${o.items[0].id}/status`, 'WAITER', { status: 'SERVED' });
srv.handle({ method: 'PATCH', path: `/api/v1/order-items/${o.items[1].id}/status`, headers: { 'X-Role': 'WAITER' }, body: { status: 'SERVED' } });
call('API-05 chi tiết phiên', 'GET', `/dining-sessions/${s.id}`, 'WAITER');
call('API-08 yêu cầu thanh toán', 'POST', `/dining-sessions/${s.id}/bill-request`, 'WAITER');
call('API-01 sơ đồ bàn', 'GET', '/tables', 'MANAGER');
call('API-09 phiếu tính tiền', 'GET', `/dining-sessions/${s.id}/bill`, 'MANAGER');
call('API-10 thanh toán', 'POST', `/dining-sessions/${s.id}/payments`, 'MANAGER', { method: 'CASH' }, 'demo-pay-0001');
call('API-10 (409) thanh toán lần 2 khác key', 'POST', `/dining-sessions/${s.id}/payments`, 'MANAGER', { method: 'CASH' }, 'demo-pay-0002');
const s2 = call('API-02 mở bàn B01', 'POST', '/tables/1/dining-sessions', 'WAITER', { guestCount: 2 });
call('API-02 (409) mở trùng bàn B01', 'POST', '/tables/1/dining-sessions', 'WAITER', { guestCount: 2 });
call('API-11 đóng phiên không thanh toán', 'POST', `/dining-sessions/${s2.id}/close-empty`, 'WAITER');
call('API-03 thực đơn', 'GET', '/menu-items', 'WAITER');

writeFileSync('../docs/mock-data.json', JSON.stringify({
  _note: 'Sinh tự động bởi scripts/gen-mock-data.ts từ MockServer — KHÔNG sửa tay. Dùng cho TV2 dựng UI, TV5 viết test.',
  seed: { tables: SEED_TABLES, menuItems: SEED_MENU, demoAccounts: DEMO_ACCOUNTS },
  examples: ex,
}, null, 2));
console.log('examples:', Object.keys(ex).length);
