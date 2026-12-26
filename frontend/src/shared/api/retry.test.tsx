import { App } from '../../App';
import { setCurrentAccount } from './session';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useIdempotentAction, usePolling } from './hooks';
import { ApiError } from './http';
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

it.each([0, 503, 201])(
  'preserves immutable body and key across remount on unknown outcome %s',
  async (status) => {
    const el = document.createElement('div');
    const run = vi.fn(async (_key: string, _payload: { items: number[] }) => 1);
    run.mockRejectedValueOnce(new ApiError(status, status === 503 ? 'SERVICE_UNAVAILABLE' : 'INVALID_RESPONSE', 'unknown'));
    let action!: ReturnType<typeof useIdempotentAction<{ items: number[] }, number>>;
    function Test() {
      action = useIdempotentAction('orders/5', run);
      return null;
    }
    let root = createRoot(el);
    await act(async () => root.render(<Test />));
    const payload = { items: [1, 2] };
    await act(async () => {
      await Promise.all([action.run(payload), action.run(payload)]);
    });
    payload.items.push(3);
    expect(run).toHaveBeenCalledTimes(1);
    act(() => root.unmount());
    root = createRoot(el);
    await act(async () => root.render(<Test />));
    expect(action.unresolved?.payload).toEqual({ items: [1, 2] });
    await act(async () => {
      await action.run(payload);
    });
    expect(run.mock.calls[0]).toEqual(run.mock.calls[1]);
    expect(action.unresolved).toBeNull();
    await act(async () => {
      await action.run(payload);
    });
    expect(run.mock.calls[2][0]).not.toBe(run.mock.calls[0][0]);
    act(() => root.unmount());
  },
);
it('polls every 3 s, stops while hidden and refetches once on resume', async () => {
  vi.useFakeTimers();
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const fetcher = vi.fn(async () => 1);
  const root = createRoot(document.createElement('div'));
  function Test() {
    usePolling(fetcher);
    return null;
  }
  try {
    await act(async () => root.render(<Test />));
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(fetcher).toHaveBeenCalledTimes(2);
    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    await act(async () => vi.advanceTimersByTimeAsync(9000));
    expect(fetcher).toHaveBeenCalledTimes(2);
    hidden.mockReturnValue(false);
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
  } finally {
    act(() => root.unmount());
    hidden.mockRestore();
    vi.useRealTimers();
  }
});

it.each([
  ['waiter-1', '/admin/kitchen'],
  ['manager-1', '/m/sessions/1/order'],
  [null, '/m/tables'],
  [null, '/admin/tables'],
] as const)('chặn truy cập trực tiếp sai quyền %s → %s', async (account, path) => {
  const root = createRoot(document.createElement('div'));
  const previous = location.pathname;
  try {
    setCurrentAccount(account);
    history.replaceState(null, '', path);
    await act(async () => root.render(<App />));
    expect(location.pathname).toBe('/');
  } finally {
    act(() => root.unmount());
    setCurrentAccount(null);
    history.replaceState(null, '', previous);
  }
});

it('recovers unresolved intent from cold sessionStorage and honors discardConfirmed only when idle', async () => {
  const scope = 'payments/cold-reload-99';
  sessionStorage.setItem(
    'bh.intent.' + scope,
    JSON.stringify({ key: 'persisted-key-99', payload: { method: 'TRANSFER' } }),
  );
  vi.resetModules();
  const { useIdempotentAction: freshHook } = await import('./hooks');
  let resolveReq!: (v: number) => void;
  const send = vi.fn(
    () =>
      new Promise<number>((res) => {
        resolveReq = res;
      }),
  );
  let action!: ReturnType<typeof freshHook<{ method: string }, number>>;
  function Test() {
    action = freshHook(scope, send);
    return null;
  }
  const root = createRoot(document.createElement('div'));
  try {
    await act(async () => root.render(<Test />));
    expect(action.unresolved).toEqual({ key: 'persisted-key-99', payload: { method: 'TRANSFER' } });
    // Bắt đầu retry in-flight → discardConfirmed() phải là no-op khi đang pending
    let p!: Promise<number | undefined>;
    await act(async () => {
      p = action.run({ method: 'CASH' });
    });
    act(() => action.discardConfirmed());
    expect(action.unresolved?.key).toBe('persisted-key-99');
    await act(async () => {
      resolveReq(201);
      await p;
    });
    expect(send).toHaveBeenCalledWith('persisted-key-99', { method: 'TRANSFER' });
    expect(action.unresolved).toBeNull();
    expect(sessionStorage.getItem('bh.intent.' + scope)).toBeNull();
  } finally {
    act(() => root.unmount());
    sessionStorage.removeItem('bh.intent.' + scope);
  }
});

it('keeps snapshot on 4xx after prior unknown outcome until explicit discardConfirmed()', async () => {
  const scope = 'orders/after-unknown-409';
  const send = vi
    .fn()
    .mockRejectedValueOnce(new ApiError(0, 'REQUEST_TIMEOUT', 'timeout'))
    .mockRejectedValueOnce(new ApiError(409, 'SESSION_NOT_OPEN', 'closed'));
  let action!: ReturnType<typeof useIdempotentAction<{ items: number[] }, number>>;
  function Test() {
    action = useIdempotentAction(scope, send);
    return null;
  }
  const root = createRoot(document.createElement('div'));
  try {
    await act(async () => root.render(<Test />));
    await act(async () => {
      await action.run({ items: [1] });
    });
    const firstKey = action.unresolved?.key;
    expect(firstKey).toBeTruthy();
    // Retry nhận 409 sau unknown → KHÔNG tự xóa snapshot
    await act(async () => {
      await action.run({ items: [999] });
    });
    expect(send.mock.calls[1]).toEqual([firstKey, { items: [1] }]);
    expect(action.unresolved?.key).toBe(firstKey);
    // Chỉ xóa khi người dùng xác nhận discardConfirmed() sau đối soát
    act(() => action.discardConfirmed());
    expect(action.unresolved).toBeNull();
    expect(sessionStorage.getItem('bh.intent.' + scope)).toBeNull();
  } finally {
    act(() => root.unmount());
    sessionStorage.removeItem('bh.intent.' + scope);
  }
});
