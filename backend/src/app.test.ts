/** Kiểm tra lớp HTTP (role, idempotency, validate, thứ tự lỗi, 4 module routes) — chưa cần DB */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { hashIdempotencyPayload } from './shared/idempotency.js';
import { notImplementedServices } from './shared/services.js';

const app = createApp(notImplementedServices);

describe('HTTP contract layer', () => {
  it('thiếu X-Role → 403 ROLE_REQUIRED', async () => {
    const r = await request(app).get('/api/v1/tables');
    expect(r.status).toBe(403);
    expect(r.body).toEqual({ error: { code: 'ROLE_REQUIRED', message: 'Thiếu header X-Role' } });
  });

  it('X-Role không hợp lệ → 403 ROLE_REQUIRED', async () => {
    const r = await request(app).get('/api/v1/tables').set('X-Role', 'CASHIER');
    expect([r.status, r.body.error.code]).toEqual([403, 'ROLE_REQUIRED']);
  });

  it('MANAGER mở bàn → 403 FORBIDDEN_ROLE (DEC-06)', async () => {
    const r = await request(app)
      .post('/api/v1/tables/1/dining-sessions')
      .set('X-Role', 'MANAGER')
      .send({ guestCount: 2 });
    expect([r.status, r.body.error.code]).toEqual([403, 'FORBIDDEN_ROLE']);
  });

  it('thứ tự lỗi: role endpoint ưu tiên trước Idempotency-Key (WAITER gọi API-10 → 403)', async () => {
    const r = await request(app)
      .post('/api/v1/dining-sessions/1/payments')
      .set('X-Role', 'WAITER')
      .send({ method: 'CASH' });
    expect([r.status, r.body.error.code]).toEqual([403, 'FORBIDDEN_ROLE']);
  });

  it('API-04 thiếu hoặc blank Idempotency-Key → 400 IDEMPOTENCY_KEY_REQUIRED', async () => {
    const a = await request(app).post('/api/v1/dining-sessions/1/orders').set('X-Role', 'WAITER').send({ items: [] });
    const b = await request(app)
      .post('/api/v1/dining-sessions/1/orders')
      .set({ 'X-Role': 'WAITER', 'Idempotency-Key': '   ' })
      .send({ items: [] });
    expect([a.status, a.body.error.code]).toEqual([400, 'IDEMPOTENCY_KEY_REQUIRED']);
    expect([b.status, b.body.error.code]).toEqual([400, 'IDEMPOTENCY_KEY_REQUIRED']);
  });

  it('Idempotency-Key > 128 ký tự → 400 VALIDATION_ERROR', async () => {
    const r = await request(app)
      .post('/api/v1/dining-sessions/1/orders')
      .set({ 'X-Role': 'WAITER', 'Idempotency-Key': 'k'.repeat(129) })
      .send({ items: [{ menuItemId: 1, quantity: 1 }] });
    expect([r.status, r.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
  });

  it('ID path vượt phạm vi PostgreSQL INTEGER → 400 VALIDATION_ERROR', async () => {
    const r = await request(app).get('/api/v1/dining-sessions/2147483648').set('X-Role', 'WAITER');
    expect([r.status, r.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
  });

  it('quantity 0 → 400 VALIDATION_ERROR', async () => {
    const r = await request(app)
      .post('/api/v1/dining-sessions/1/orders')
      .set({ 'X-Role': 'WAITER', 'Idempotency-Key': 'a' })
      .send({ items: [{ menuItemId: 1, quantity: 0 }] });
    expect([r.status, r.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
  });

  it('REJECTED thiếu/blank lý do → 400; status lạ → 400', async () => {
    const a = await request(app).patch('/api/v1/order-items/1/status').set('X-Role', 'MANAGER').send({ status: 'REJECTED' });
    const b = await request(app)
      .patch('/api/v1/order-items/1/status')
      .set('X-Role', 'MANAGER')
      .send({ status: 'REJECTED', rejectReason: '   ' });
    const c = await request(app).patch('/api/v1/order-items/1/status').set('X-Role', 'MANAGER').send({ status: 'PENDING' });
    expect([a.status, b.status, c.status]).toEqual([400, 400, 400]);
  });

  it('request hợp lệ trên cả 4 module → 501 NOT_IMPLEMENTED khi chạy scaffold không có DATABASE_URL', async () => {
    const r1 = await request(app).get('/api/v1/tables').set('X-Role', 'WAITER');
    const r2 = await request(app).get('/api/v1/menu-items').set('X-Role', 'WAITER');
    const r3 = await request(app).get('/api/v1/order-items').set('X-Role', 'MANAGER');
    const r4 = await request(app).get('/api/v1/dining-sessions/1/bill').set('X-Role', 'MANAGER');
    expect([r1.status, r2.status, r3.status, r4.status]).toEqual([501, 501, 501, 501]);
    expect(r1.body.error.code).toBe('NOT_IMPLEMENTED');
  });

  it('hashIdempotencyPayload ổn định theo thứ tự key object và giữ thứ tự mảng items', () => {
    const h1 = hashIdempotencyPayload({ items: [{ menuItemId: 1, quantity: 2 }], note: 'a' });
    const h2 = hashIdempotencyPayload({ note: 'a', items: [{ quantity: 2, menuItemId: 1 }] });
    const h3 = hashIdempotencyPayload({
      items: [
        { menuItemId: 2, quantity: 1 },
        { menuItemId: 1, quantity: 2 },
      ],
    });
    const h4 = hashIdempotencyPayload({
      items: [
        { menuItemId: 1, quantity: 2 },
        { menuItemId: 2, quantity: 1 },
      ],
    });
    expect(h1).toBe(h2);
    expect(h3).not.toBe(h4);
  });
});

describe('C10 — phân loại lỗi hạ tầng', () => {
  const failing = (err: unknown) =>
    createApp({ ...notImplementedServices, listTables: async () => { throw err; } });

  it('PostgreSQL không kết nối được → 503 SERVICE_UNAVAILABLE (không lộ chi tiết)', async () => {
    const err = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5432'), { code: 'ECONNREFUSED' });
    const r = await request(failing(new Error('Failed query', { cause: err }))).get('/api/v1/tables').set('X-Role', 'WAITER');
    expect([r.status, r.body.error.code]).toEqual([503, 'SERVICE_UNAVAILABLE']);
    expect(r.body.error.message).not.toContain('5432');
  });

  it('lỗi không lường trước → 500 INTERNAL_ERROR', async () => {
    const r = await request(failing(new TypeError('x is undefined'))).get('/api/v1/tables').set('X-Role', 'WAITER');
    expect([r.status, r.body.error.code]).toEqual([500, 'INTERNAL_ERROR']);
  });

  it('endpoint không tồn tại → 404 ENDPOINT_NOT_FOUND', async () => {
    const r = await request(app).get('/api/v1/khong-co').set('X-Role', 'WAITER');
    expect([r.status, r.body.error.code]).toEqual([404, 'ENDPOINT_NOT_FOUND']);
  });
});
