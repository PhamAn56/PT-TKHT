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
  const tickRef = useRef<() => void>(() => {});

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ctrl: AbortController | undefined;
    let alive = true;

    const tick = async () => {
      clearTimeout(timer);
      if (document.hidden) return; // tab ẩn → dừng
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        const d = await fetcherRef.current(ctrl.signal);
        if (alive) {
          setData(d);
          setError(null);
        }
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        if (alive) setError(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN_ERROR', String(e)));
      } finally {
        if (alive) {
          setLoading(false);
          timer = setTimeout(tick, POLL_INTERVAL_MS);
        }
      }
    };
    tickRef.current = tick;
    const onVis = () => !document.hidden && tick();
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

export function useIdempotentAction<A extends unknown[], R>(
  action: (idempotencyKey: string, ...args: A) => Promise<R>,
) {
  const keyRef = useRef(newIdempotencyKey());
  // Ref (không phải state) để chặn bấm đúp trong cùng 1 lần render: state `pending` chỉ cập nhật ở render sau.
  const inFlightRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      if (inFlightRef.current) return undefined; // chặn bấm đúp phía client
      inFlightRef.current = true;
      setPending(true);
      setError(null);
      try {
        const r = await action(keyRef.current, ...args);
        keyRef.current = newIdempotencyKey(); // lần gửi sau là ý định mới
        return r;
      } catch (e) {
        // lỗi mạng: GIỮ key để retry an toàn; lỗi nghiệp vụ 4xx: cũng giữ (server chưa lưu gì)
        setError(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN_ERROR', String(e)));
        return undefined;
      } finally {
        inFlightRef.current = false;
        setPending(false);
      }
    },
    [action],
  );
  return { run, pending, error };
}
