/**
 * Hook dùng chung cho màn hình:
 *  - usePolling: TECH-03, gọi lại mỗi 3s, tạm dừng khi tab ẩn, gọi ngay khi tab hiện lại.
 *  - useIdempotentAction: giữ 1 Idempotency-Key cho 1 "ý định gửi"; bấm đúp / retry dùng lại key,
 *    thành công thì sinh key mới cho lần gửi sau.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, newIdempotencyKey } from './http';

export const POLL_INTERVAL_MS = 3000;

export function usePolling<T>(fetcher: (signal: AbortSignal) => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const tickRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ctrl: AbortController | undefined;
    let alive = true;

    const tick = async () => {
      clearTimeout(timer);
      if (document.hidden) return; // tab ẩn → dừng
      ctrl?.abort();
      const active = new AbortController();
      ctrl = active;
      try {
        const d = await fetcherRef.current(ctrl.signal);
        if (alive && ctrl === active) {
          setData(d);
          setError(null);
        }
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        if (alive && ctrl === active)
          setError(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN_ERROR', String(e)));
      } finally {
        if (alive && ctrl === active) {
          setLoading(false);
          timer = setTimeout(tick, POLL_INTERVAL_MS);
        }
      }
    };
    tickRef.current = tick;
    const onVis = () => {
      if (document.hidden) {
        clearTimeout(timer);
        ctrl?.abort();
        ctrl = undefined;
      } else void tick();
    };
    document.addEventListener('visibilitychange', onVis);
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
      ctrl?.abort();
      document.removeEventListener('visibilitychange', onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  /** gọi sau khi thao tác xong để cập nhật ngay, không chờ 3s */
  const refresh = useCallback(() => tickRef.current(), []);
  return { data, error, loading, refresh };
}

// Snapshot scoped by endpoint and session. Keep a fallback for blocked storage.
const memory = new Map<string, string>();
export function saveDraft(key: string, value: unknown) {
  const json = JSON.stringify(value);
  if (value === null) memory.delete(key);
  else memory.set(key, json);
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, json);
  } catch {
    /* Private browsing */
  }
}
export function loadDraft<T>(key: string): T | null {
  try {
    return JSON.parse(memory.get(key) ?? sessionStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}
type Snapshot<T> = { key: string; body: T };
const sending = new Set<string>();
export function useIdempotentAction<T, R>(scope: string, action: (key: string, body: T) => Promise<R>) {
  const slot = 'bh.intent.' + scope;
  const [snap, setSnap] = useState(() => loadDraft<Snapshot<T>>(slot));
  const [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>();
  function store(next: Snapshot<T> | null) {
    saveDraft(slot, next);
    setSnap(next);
  }
  async function run(body: T) {
    if (sending.has(slot)) return;
    sending.add(slot);
    setPending(true);
    setError(null);
    const prior = loadDraft<Snapshot<T>>(slot);
    const frozen = prior ?? { key: newIdempotencyKey(), body: JSON.parse(JSON.stringify(body)) as T };
    store(frozen);
    try {
      const res = await action(frozen.key, frozen.body);
      store(null);
      return res;
    } catch (e) {
      // A rejected retry need not prove that an earlier write failed.
      if (
        e instanceof ApiError &&
        e.status >= 400 &&
        e.status < 500 &&
        e.status !== 408 &&
        e.code !== 'UNKNOWN_ERROR' &&
        (!prior ||
          [
            'SESSION_NOT_OPEN',
            'SESSION_NOT_BILL_REQUESTED',
            'MENU_ITEM_UNAVAILABLE',
            'PAYMENT_ALREADY_EXISTS',
            'VALIDATION_ERROR',
            'ITEMS_NOT_SERVED',
            'SESSION_EMPTY',
          ].includes(e.code))
      )
        store(null);
      setError(e);
    } finally {
      sending.delete(slot);
      setPending(false);
    }
  }
  return { run, pending, error, snap, clearError: () => setError(null) };
}
