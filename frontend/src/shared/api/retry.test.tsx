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
] as const)('chặn truy cập trực tiếp sai quyền %s', async (account, path) => {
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
