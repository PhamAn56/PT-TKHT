/**
 * Hook dùng chung cho màn hình (owner: TV3):
 *  - usePolling (TECH-03, C07): 1 chuỗi poll duy nhất mỗi 3s, dừng khi tab ẩn, gọi ngay khi tab hiện lại
 *    hoặc khi refresh(); response cũ KHÔNG BAO GIỜ ghi đè response mới hơn.
 *  - useIdempotentAction (CONTRACT §14, C02): 1 "ý định gửi" = 1 cặp (Idempotency-Key, payload) cố định.
 *    Khi chưa rõ kết quả (timeout, mất mạng, 5xx) → retry dùng ĐÚNG key + payload cũ, bất kể giỏ hàng / lựa chọn
 *    trên màn hình đã thay đổi. Chỉ sinh key mới khi ý định trước đã thành công hoặc bị từ chối chắc chắn (4xx).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getCurrentRole } from './session';
import { API_BASE, ApiError, newIdempotencyKey } from './http';

export const POLL_INTERVAL_MS = 3000;

function toApiError(e: unknown): ApiError {
  return e instanceof ApiError ? e : new ApiError(0, 'INVALID_RESPONSE', String(e));
}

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
    /** Số thứ tự lượt gọi mới nhất — chỉ lượt mới nhất được ghi state và hẹn lượt kế tiếp (C07). */
    let latest = 0;

    const stop = () => {
      clearTimeout(timer);
      timer = undefined;
      ctrl?.abort();
    };

    const tick = async () => {
      const seq = ++latest;
      stop(); // hủy timer + request đang chạy → không bao giờ có 2 chuỗi poll song song
      if (document.hidden) return;
      const mine = new AbortController();
      ctrl = mine;
      try {
        const d = await fetcherRef.current(mine.signal);
        if (!alive || seq !== latest) return; // response cũ về muộn → bỏ
        setData(d);
        setError(null);
      } catch (e) {
        if (!alive || seq !== latest || (e as Error).name === 'AbortError') return;
        setError(toApiError(e));
      } finally {
        if (alive && seq === latest) {
          setLoading(false);
          if (!document.hidden) timer = setTimeout(tick, POLL_INTERVAL_MS);
        }
      }
    };
    tickRef.current = tick;
    const onVis = () => {
      if (document.hidden) {
        latest++; // vô hiệu lượt đang chạy
        stop();
      } else {
        void tick();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    void tick();
    return () => {
      alive = false;
      stop();
      document.removeEventListener('visibilitychange', onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  /** Gọi sau mutation để cập nhật ngay; an toàn khi gọi dồn dập (chỉ lượt cuối có hiệu lực). */
  const refresh = useCallback(() => tickRef.current(), []);
  return { data, error, loading, refresh };
}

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

export function actionScope(endpoint: string, sessionId: number) {
  return JSON.stringify([API_BASE, getCurrentRole(), endpoint, sessionId]);
}

type Intent<P> = { key: string; payload: P };
const sending = new Set<string>();

export function useIdempotentAction<P, R>(scope: string, send: (key: string, payload: P) => Promise<R>) {
  const slot = 'bh.intent.' + scope;
  const [state, setState] = useState<{
    slot: string;
    unresolved: Intent<P> | null;
    error: ApiError | null;
  }>(() => ({ slot, unresolved: loadDraft(slot), error: null }));
  const current = state.slot === slot ? state : { slot, unresolved: loadDraft<Intent<P>>(slot), error: null };
  if (state.slot !== slot) setState(current);

  // Khi quay lại màn hình lúc request cũ đang chạy, nhận kết quả theo đúng scope.
  useEffect(() => {
    const refresh = () => setState(previous => ({
      ...previous,
      unresolved: loadDraft<Intent<P>>(slot),
    }));
    const event = 'bh.intent.changed.' + slot;
    window.addEventListener(event, refresh);
    return () => window.removeEventListener(event, refresh);
  }, [slot]);

  function store(unresolved: Intent<P> | null, error: ApiError | null = null) {
    saveDraft(slot, unresolved);
    setState(previous => previous.slot === slot ? { slot, unresolved, error } : previous);
  }

  async function run(payload: P): Promise<R | undefined> {
    if (sending.has(slot)) return;
    const prior = loadDraft<Intent<P>>(slot);
    const intent = prior ?? { key: newIdempotencyKey(), payload: structuredClone(payload) };
    sending.add(slot);
    store(intent);
    try {
      const result = await send(intent.key, structuredClone(intent.payload));
      store(null);
      return result;
    } catch (e) {
      const error = toApiError(e);
      const rejected = !prior && error.category === 'BUSINESS' && error.status >= 400 && error.status < 500;
      store(rejected ? null : intent, error);
    } finally {
      sending.delete(slot);
      window.dispatchEvent(new Event('bh.intent.changed.' + slot));
    }
  }

  function discardConfirmed() {
    if (!sending.has(slot)) store(null);
  }

  return { run, pending: sending.has(slot), error: current.error, unresolved: current.unresolved, discardConfirmed };
}
