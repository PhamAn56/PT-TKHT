/**
 * Lớp HTTP khi chạy với BE thật (VITE_USE_MOCK=false): timeout, body không phải JSON, wrapper { data }.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, REQUEST_TIMEOUT_MS, fetchTransport, request, setTransport } from './http';

/** fetch giả: treo cho tới khi bị abort (mô phỏng BE/Wi-Fi không phản hồi). */
function hangingFetch(_url: string, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () =>
      reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
    );
  });
}

const textResponse = (status: number, text: string) => Promise.resolve(new Response(text, { status }));

describe('fetchTransport / request với BE thật', () => {
  beforeEach(() => setTransport(fetchTransport));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('hết thời gian chờ → ApiError NETWORK_ERROR (để giữ Idempotency-Key và retry)', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn(hangingFetch));
    const p = request('GET', '/tables');
    const assertion = expect(p).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1);
    await assertion;
  });

  it('caller hủy (polling chuyển nhịp) → vẫn ném AbortError, không báo lỗi mạng', async () => {
    vi.stubGlobal('fetch', vi.fn(hangingFetch));
    const ctrl = new AbortController();
    const p = request('GET', '/tables', { signal: ctrl.signal });
    ctrl.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('không kết nối được → NETWORK_ERROR', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );
    await expect(request('GET', '/tables')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('proxy trả 500 body rỗng / không phải JSON → ApiError có status, không ném SyntaxError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => textResponse(502, '<html>Bad Gateway</html>')),
    );
    const err = await request('GET', '/tables').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 502, code: 'UNKNOWN_ERROR' });
  });

  it('lỗi chuẩn { error } → giữ nguyên code/message từ BE', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        textResponse(
          409,
          JSON.stringify({ error: { code: 'SESSION_NOT_OPEN', message: 'Phiên đã đóng' } }),
        ),
      ),
    );
    await expect(request('POST', '/dining-sessions/1/bill-request')).rejects.toMatchObject({
      status: 409,
      code: 'SESSION_NOT_OPEN',
      message: 'Phiên đã đóng',
    });
  });

  it('2xx thiếu wrapper { data } → UNKNOWN_ERROR thay vì trả undefined cho màn hình', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => textResponse(200, JSON.stringify([{ id: 1 }]))),
    );
    await expect(request('GET', '/tables')).rejects.toMatchObject({ code: 'UNKNOWN_ERROR' });
  });

  it('gắn X-Role và Idempotency-Key vào request', async () => {
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) =>
      textResponse(
        201,
        JSON.stringify({
          data: {
            payment: { id: 9, status: 'PAID', method: 'CASH', sessionId: 1 },
            session: { id: 1, status: 'CLOSED' },
          },
        }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    await request('POST', '/dining-sessions/1/payments', {
      role: 'MANAGER',
      body: { method: 'CASH' },
      idempotencyKey: 'k-1',
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/v1/dining-sessions/1/payments');
    expect(init?.headers).toMatchObject({ 'X-Role': 'MANAGER', 'Idempotency-Key': 'k-1' });
    expect(init?.body).toBe('{"method":"CASH"}');
  });
});
