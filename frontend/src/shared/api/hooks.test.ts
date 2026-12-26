/**
 * C02 (retry đúng key + payload) và C07 (không trùng timer, response cũ không ghi đè mới).
 * Render hook bằng react-dom thuần trong jsdom (không cần thêm thư viện test).
 */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './http';
import { POLL_INTERVAL_MS, useIdempotentAction, usePolling } from './hooks';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function renderHook<T>(hook: () => T) {
  const result: { current: T } = { current: undefined as T };
  const container = document.createElement('div');
  let root: Root;
  function Probe() {
    result.current = hook();
    return null;
  }
  act(() => {
    root = createRoot(container);
    root.render(createElement(Probe));
  });
  return { result, rerender: () => act(() => root.render(createElement(Probe))), unmount: () => act(() => root.unmount()) };
}

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
};

describe('useIdempotentAction — C02', () => {
  it('giữ ý định sau 4xx khi lần đầu mất phản hồi và tách phiên khi storage bị chặn', async () => {
    const storage = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    const send = vi.fn()
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Mất mạng'))
      .mockRejectedValueOnce(new ApiError(409, 'SESSION_NOT_OPEN', 'Phiên đã đóng'));
    let scope = 'orders/1';
    const h = renderHook(() => useIdempotentAction<number, string>(scope, send));
    try {
      await act(() => h.result.current.run(1));
      const first = h.result.current.unresolved;
      await act(() => h.result.current.run(2));
      expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
      expect(h.result.current.unresolved).toEqual(first);
      scope = 'orders/2';
      h.rerender();
      await act(() => h.result.current.run(3));
      expect(send.mock.calls[2][0]).not.toBe(first?.key);
      expect(h.result.current.unresolved).toBeNull();
      scope = 'orders/1';
      h.rerender();
      await act(() => h.result.current.run(3));
      expect(send.mock.calls[3]).toEqual(send.mock.calls[0]);
    } finally {
      act(() => h.result.current.discardConfirmed());
      h.unmount();
      storage.mockRestore();
    }
  });

  it('timeout → retry gửi ĐÚNG key + payload cũ dù payload trên màn hình đã đổi; thành công → key mới', async () => {
    const calls: { key: string; payload: { qty: number } }[] = [];
    const send = vi
      .fn()
      .mockImplementationOnce((key, payload) => {
        calls.push({ key, payload });
        return Promise.reject(new ApiError(0, 'REQUEST_TIMEOUT', 'timeout'));
      })
      .mockImplementation((key, payload) => {
        calls.push({ key, payload });
        return Promise.resolve('ok');
      });
    const h = renderHook(() => useIdempotentAction<{ qty: number }, string>('test', send));

    const original = { qty: 2 };
    await act(() => h.result.current.run(original));
    original.qty = 99; // giỏ hàng bị sửa sau khi bấm → payload đã chụp không đổi theo
    expect(h.result.current.unresolved).toMatchObject({ payload: { qty: 2 } });

    await act(() => h.result.current.run({ qty: 5 })); // người dùng đổi giỏ rồi bấm "Thử lại"
    expect(calls[1]).toEqual(calls[0]); // cùng key, cùng payload { qty: 2 }
    expect(calls[0].payload).toEqual({ qty: 2 });
    expect(h.result.current.unresolved).toBeNull();

    await act(() => h.result.current.run({ qty: 5 })); // ý định mới
    expect(calls[2].key).not.toBe(calls[0].key);
    expect(calls[2].payload).toEqual({ qty: 5 });
    h.unmount();
  });

  it('lỗi nghiệp vụ 4xx (chắc chắn chưa ghi) → không giữ ý định, lần sau sinh key mới', async () => {
    const keys: string[] = [];
    const send = vi
      .fn()
      .mockImplementationOnce((key) => {
        keys.push(key);
        return Promise.reject(new ApiError(409, 'MENU_ITEM_UNAVAILABLE', 'hết món'));
      })
      .mockImplementation((key) => {
        keys.push(key);
        return Promise.resolve('ok');
      });
    const h = renderHook(() => useIdempotentAction<number, string>('test', send));
    await act(() => h.result.current.run(1));
    expect(h.result.current.unresolved).toBeNull();
    expect(h.result.current.error?.category).toBe('BUSINESS');
    await act(() => h.result.current.run(2));
    expect(keys[1]).not.toBe(keys[0]);
    expect(send).toHaveBeenLastCalledWith(keys[1], 2);
    h.unmount();
  });

  it('bấm đúp trong lúc đang gửi → chỉ 1 request; 503 giữ ý định; discardConfirmed() bỏ ý định', async () => {
    const d = deferred<string>();
    const send = vi.fn().mockReturnValueOnce(d.promise).mockRejectedValue(new ApiError(503, 'SERVICE_UNAVAILABLE', 'db'));
    const h = renderHook(() => useIdempotentAction<number, string>('test', send));
    let p1!: Promise<unknown>;
    act(() => {
      p1 = h.result.current.run(1);
      void h.result.current.run(1);
    });
    expect(send).toHaveBeenCalledTimes(1);
    await act(async () => {
      d.resolve('ok');
      await p1;
    });
    await act(() => h.result.current.run(3));
    expect(h.result.current.unresolved?.payload).toBe(3);
    act(() => h.result.current.discardConfirmed());
    expect(h.result.current.unresolved).toBeNull();
    h.unmount();
  });
});

describe('usePolling — C07', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('refresh() liên tục khi request còn chạy → chỉ 1 chuỗi timer, không gọi trùng nhịp', async () => {
    const fetcher = vi.fn((signal: AbortSignal) => new Promise<number>((resolve, reject) => {
      const t = setTimeout(() => resolve(1), 100);
      signal.addEventListener('abort', () => { clearTimeout(t); reject(Object.assign(new Error('a'), { name: 'AbortError' })); });
    }));
    const h = renderHook(() => usePolling(fetcher));
    act(() => { h.result.current.refresh(); h.result.current.refresh(); h.result.current.refresh(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(fetcher).toHaveBeenCalledTimes(4); // 1 lần đầu + 3 refresh (3 lần trước bị hủy)
    expect(vi.getTimerCount()).toBe(1); // đúng 1 timer cho nhịp kế tiếp
    await act(async () => { await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS + 100); });
    expect(fetcher).toHaveBeenCalledTimes(5); // 1 nhịp mới, không phải 2–4
    h.unmount();
  });

  it('response cũ về SAU response mới (transport không hủy được) → không ghi đè dữ liệu mới', async () => {
    const slow = deferred<string>();
    const fast = deferred<string>();
    const fetcher = vi.fn().mockReturnValueOnce(slow.promise).mockReturnValueOnce(fast.promise).mockReturnValue(new Promise(() => {}));
    const h = renderHook(() => usePolling<string>(fetcher));
    act(() => { h.result.current.refresh(); });
    await act(async () => { fast.resolve('MỚI'); await fast.promise; });
    await flush();
    expect(h.result.current.data).toBe('MỚI');
    await act(async () => { slow.resolve('CŨ'); await slow.promise; });
    await flush();
    expect(h.result.current.data).toBe('MỚI');
    h.unmount();
  });

  it('tab ẩn → dừng poll, không còn timer; tab hiện lại → gọi ngay', async () => {
    const fetcher = vi.fn(async () => 1);
    const h = renderHook(() => usePolling(fetcher));
    await flush();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => { await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3); });
    expect(fetcher).toHaveBeenCalledTimes(1);
    hidden.mockReturnValue(false);
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await flush();
    expect(fetcher).toHaveBeenCalledTimes(2);
    hidden.mockRestore();
    h.unmount();
  });
});

it('hủy request khi unmount và không lên lịch lại nếu phản hồi về muộn', async () => {
  vi.useFakeTimers();
  const response = deferred<number>();
  const fetcher = vi.fn((_signal: AbortSignal) => response.promise);
  const h = renderHook(() => usePolling(fetcher));
  try {
    const signal = fetcher.mock.calls[0][0];
    h.unmount();
    expect(signal.aborted).toBe(true);
    response.resolve(1);
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    expect(fetcher).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
