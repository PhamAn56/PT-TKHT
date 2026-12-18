/**
 * Lớp HTTP DUY NHẤT của FE (TECH-02). Mọi màn hình gọi qua src/api/*, không gọi fetch trực tiếp.
 * - Tự gắn header X-Role (TECH-05) và Idempotency-Key (API-04, API-10).
 * - Chuẩn hóa lỗi về ApiError { status, code, message } theo mục 5.2.
 * - VITE_USE_MOCK=true → chạy bằng MockServer in-memory (không cần BE).
 */
import type { ApiErrorBody, ErrorCode, Role } from '../contract';
import { MockServer } from '../../mock/mockServer';
import { getCurrentRole } from './session';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode | 'NETWORK_ERROR' | 'UNKNOWN_ERROR',
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface RequestOptions {
  body?: unknown;
  idempotencyKey?: string;
  /** ghi đè role (dùng trong test) */
  role?: Role;
  signal?: AbortSignal;
}

export type Transport = (
  method: string,
  path: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
) => Promise<{ status: number; body: unknown }>;

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
export const API_BASE = env.VITE_API_BASE_URL ?? '/api/v1';

/**
 * Thời gian chờ tối đa 1 request. Hết giờ → NETWORK_ERROR (không phải AbortError) để
 * useIdempotentAction GIỮ key và người dùng retry an toàn (CONTRACT §14).
 */
export const REQUEST_TIMEOUT_MS = Number(env.VITE_REQUEST_TIMEOUT_MS ?? 10_000);

/** Body không phải JSON (vd. proxy Vite trả 500/502 rỗng khi BE tắt) → null, không ném SyntaxError. */
function parseJsonSafe(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const fetchTransport: Transport = async (method, path, headers, body, signal) => {
  // Gộp signal của caller (polling hủy request cũ) với bộ hẹn giờ timeout.
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, REQUEST_TIMEOUT_MS);
  const onCallerAbort = () => ctrl.abort();
  if (signal?.aborted) ctrl.abort();
  else signal?.addEventListener('abort', onCallerAbort, { once: true });

  try {
    const res = await fetch(API_BASE.replace(/\/api\/v1$/, '') + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await res.text();
    return { status: res.status, body: parseJsonSafe(text) };
  } catch (e) {
    if (timedOut) {
      throw new ApiError(0, 'NETWORK_ERROR', 'Máy chủ phản hồi quá lâu, vui lòng thử lại');
    }
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'NETWORK_ERROR', 'Không kết nối được máy chủ (kiểm tra Wi-Fi / IP laptop)');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onCallerAbort);
  }
};

let mockSingleton: MockServer | null = null;
export const mockTransport: Transport = async (method, path, headers, body) => {
  mockSingleton ??= new MockServer();
  await new Promise((r) => setTimeout(r, 150)); // giả lập độ trễ mạng
  return mockSingleton.handle({ method, path, headers, body });
};

let transport: Transport = env.VITE_USE_MOCK === 'true' ? mockTransport : fetchTransport;
/** Cho test thay transport */
export function setTransport(t: Transport) {
  transport = t;
}

export async function request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'X-Role': opts.role ?? getCurrentRole() };
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
  const res = await transport(method, `/api/v1${path}`, headers, opts.body, opts.signal);
  if (res.status >= 400) {
    const e = (res.body as ApiErrorBody | null)?.error;
    throw new ApiError(res.status, e?.code ?? 'UNKNOWN_ERROR', e?.message ?? `HTTP ${res.status}`);
  }
  // Thành công phải đúng wrapper { data } (CONTRACT §10); nếu không, báo lỗi rõ thay vì để màn hình đọc undefined.
  if (typeof res.body !== 'object' || res.body === null || !('data' in res.body) || res.body.data == null) {
    throw new ApiError(
      res.status,
      'UNKNOWN_ERROR',
      `Phản hồi HTTP ${res.status} không đúng định dạng { data }`,
    );
  }
  if (opts.idempotencyKey) {
    const d = res.body.data as {
      id?: number;
      sessionId?: number;
      items?: unknown[];
      roundNumber?: number;
      payment?: { id: number; status: string; sessionId: number; method: string };
      session?: { id: number; status: string };
    } | null;
    const id = Number(path.split('/')[2]);
    const valid = path.endsWith('/orders')
      ? d?.sessionId === id &&
        Number.isInteger(d.id) &&
        Number.isInteger(d.roundNumber) &&
        Array.isArray(d.items) &&
        d.items.length > 0 &&
        d.items.length === (opts.body as { items: unknown[] }).items.length &&
        d.items.every(
          (i) => i != null && typeof i === 'object' && 'id' in i && 'orderId' in i && i.orderId === d.id,
        )
      : d?.session?.id === id &&
        d.session.status === 'CLOSED' &&
        d.payment?.sessionId === id &&
        d.payment.status === 'PAID' &&
        !!d.payment.id &&
        d.payment.method === (opts.body as { method: string }).method;
    if (res.status !== 201 || !valid)
      throw new ApiError(0, 'UNKNOWN_ERROR', 'Chưa xác minh được kết quả gửi.');
  }
  return res.body as T;
}

export function newIdempotencyKey(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return uuid;
  // randomUUID may be unavailable on plain HTTP on the restaurant LAN.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(
    bytes,
    (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0'),
  ).join('');
}
