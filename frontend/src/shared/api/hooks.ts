/**
 * Hook dùng chung cho màn hình (owner: TV3):
 *  - usePolling (TECH-03, C07): 1 chuỗi poll duy nhất mỗi 3s, dừng khi tab ẩn, gọi ngay khi tab hiện lại
 *    hoặc khi refresh(); response cũ KHÔNG BAO GIỜ ghi đè response mới hơn.
 *  - useIdempotentAction (CONTRACT §14, C02): 1 "ý định gửi" = 1 cặp (Idempotency-Key, payload) cố định.
 *    Khi chưa rõ kết quả (timeout, mất mạng, 5xx) → retry dùng ĐÚNG key + payload cũ, bất kể giỏ hàng / lựa chọn
 *    trên màn hình đã thay đổi. Chỉ sinh key mới khi ý định trước đã thành công hoặc bị từ chối chắc chắn (4xx).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, newIdempotencyKey } from './http';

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
  const tickRef = useRef<() => void>(() => {});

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
  const refresh = useCallback((): void => {
    tickRef.current();
  }, []);
  return { data, error, loading, refresh };
}

interface Intent<P> {
  key: string;
  payload: P;
}

/**
 * Gửi ghi có Idempotency-Key (API-04, API-10).
 *   const submit = useIdempotentAction((key, payload: CreateOrderRequest) => api.createOrder(id, payload, key));
 *   await submit.run(payloadHienTai);
 * Nếu lần trước chưa rõ kết quả, `run()` gửi lại `unresolved.payload` (bỏ qua payload mới truyền vào),
 * để UI hiển thị "Thử lại" và khóa chỉnh sửa. `discard()` bỏ ý định cũ khi người dùng đã kiểm tra lại
 * (vd. refresh thấy Order đã được tạo).
 */
export function useIdempotentAction<P, R>(send: (idempotencyKey: string, payload: P) => Promise<R>) {
  const unresolvedRef = useRef<Intent<P> | null>(null);
  // Ref (không phải state) để chặn bấm đúp trong cùng 1 lần render
  const inFlightRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [unresolved, setUnresolved] = useState<Intent<P> | null>(null);

  const setIntent = (i: Intent<P> | null) => {
    unresolvedRef.current = i;
    setUnresolved(i);
  };

  const run = useCallback(
    async (payload: P): Promise<R | undefined> => {
      if (inFlightRef.current) return undefined;
      inFlightRef.current = true;
      // Ý định chưa rõ kết quả được ưu tiên; ý định mới chụp payload tại thời điểm bấm (structuredClone)
      const intent: Intent<P> = unresolvedRef.current ?? { key: newIdempotencyKey(), payload: structuredClone(payload) };
      setPending(true);
      setError(null);
      try {
        const r = await send(intent.key, intent.payload);
        setIntent(null); // thành công (kể cả replay 201) → lần sau là ý định mới
        return r;
      } catch (e) {
        const err = toApiError(e);
        setError(err);
        // Chưa rõ đã ghi chưa → GIỮ key + payload; bị từ chối chắc chắn (4xx nghiệp vụ) → bỏ để lần sau sinh key mới
        setIntent(err.outcomeUnknown ? intent : null);
        return undefined;
      } finally {
        inFlightRef.current = false;
        setPending(false);
      }
    },
    [send],
  );

  const discard = useCallback(() => setIntent(null), []);
  return { run, pending, error, unresolved, discard };
}
