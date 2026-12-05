/** Kiểm tra lớp HTTP (role, idempotency, validate, format lỗi) — chưa cần DB */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { notImplementedServices } from './services/notImplemented.js';

const app = createApp(notImplementedServices);

describe('HTTP contract layer', () => {
  it('thiếu X-Role → 403 ROLE_REQUIRED', async () => {
    const r = await request(app).get('/api/v1/tables');
    expect(r.status).toBe(403);
    expect(r.body).toEqual({ error: { code: 'ROLE_REQUIRED', message: 'Thiếu header X-Role' } });
  });
  it('MANAGER mở bàn → 403 FORBIDDEN_ROLE (DEC-06)', async () => {
    const r = await request(app).post('/api/v1/tables/1/dining-sessions').set('X-Role', 'MANAGER').send({ guestCount: 2 });
    expect(r.body.error.code).toBe('FORBIDDEN_ROLE');
  });
  it('API-04 thiếu Idempotency-Key → 400', async () => {
    const r = await request(app).post('/api/v1/dining-sessions/1/orders').set('X-Role', 'WAITER').send({ items: [] });
    expect(r.body.error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });
  it('quantity 0 → 400 VALIDATION_ERROR', async () => {
    const r = await request(app)
      .post('/api/v1/dining-sessions/1/orders')
      .set({ 'X-Role': 'WAITER', 'Idempotency-Key': 'a' })
      .send({ items: [{ menuItemId: 1, quantity: 0 }] });
    expect([r.status, r.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
  });
  it('REJECTED thiếu lý do → 400; status lạ → 400', async () => {
    const a = await request(app).patch('/api/v1/order-items/1/status').set('X-Role', 'MANAGER').send({ status: 'REJECTED' });
    const b = await request(app).patch('/api/v1/order-items/1/status').set('X-Role', 'MANAGER').send({ status: 'PENDING' });
    expect([a.status, b.status]).toEqual([400, 400]);
  });
  it('request hợp lệ → 501 NOT_IMPLEMENTED cho tới khi TV4 cắm service thật', async () => {
    const r = await request(app).get('/api/v1/tables').set('X-Role', 'WAITER');
    expect([r.status, r.body.error.code]).toEqual([501, 'NOT_IMPLEMENTED']);
  });
});
