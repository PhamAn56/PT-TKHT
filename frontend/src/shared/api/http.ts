/**
 * Lớp HTTP DUY NHẤT của FE (TECH-02). Mọi màn hình gọi qua src/api/*, không gọi fetch trực tiếp.
 * - Tự gắn header X-Role (TECH-05) và Idempotency-Key (API-04, API-10).
 * - Chuẩn hóa lỗi về ApiError { status, code, message } theo mục 5.2.
 * - VITE_USE_MOCK=true → chạy bằng MockServer in-memory (không cần BE).
 */
import {
  ERROR_HTTP_STATUS,
  errorCategory,
  isOutcomeUnknown,
  type AnyErrorCode,
  type ApiErrorBody,
  type ErrorCategory,
  type Role,
} from '../contract';
import { MockServer } from '../../mock/mockServer';
import { getCurrentRole } from './session';

/**
 * Lỗi chuẩn hóa của lớp API (C10). `category`:
 *  - BUSINESS: máy chủ trả mã nghiệp vụ trong catalog, chắc chắn KHÔNG ghi dữ liệu.
 *  - INFRASTRUCTURE: 5xx (INTERNAL_ERROR, SERVICE_UNAVAILABLE, NOT_IMPLEMENTED) hoặc endpoint không có.
 *  - CLIENT: NETWORK_ERROR / REQUEST_TIMEOUT / INVALID_RESPONSE — sinh ở trình duyệt, không có phản hồi hợp lệ.
 * `outcomeUnknown`: không biết máy chủ đã ghi hay chưa → giữ Idempotency-Key + payload để retry.
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: AnyErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
  get category(): ErrorCategory {
    return errorCategory(this.code);
  }
  get outcomeUnknown(): boolean {
    return isOutcomeUnknown(this.code);
  }
}

const KNOWN_SERVER_CODES = new Set(Object.keys(ERROR_HTTP_STATUS));

/** Phản hồi lỗi không có body { error } hợp lệ (vd. proxy Vite 502 khi BE tắt) → mã theo HTTP status */
function codeForBareStatus(status: number): AnyErrorCode {
  if (status === 502 || status === 503 || status === 504) return 'SERVICE_UNAVAILABLE';
  if (status >= 500) return 'INTERNAL_ERROR';
  return 'INVALID_RESPONSE';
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
 * Thời gian chờ tối đa 1 request. Hết giờ → REQUEST_TIMEOUT (không phải AbortError) để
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
      throw new ApiError(0, 'REQUEST_TIMEOUT', 'Máy chủ phản hồi quá lâu, vui lòng thử lại');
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
    const e = (res.body as Partial<ApiErrorBody> | null)?.error;
    if (e && typeof e.code === 'string' && KNOWN_SERVER_CODES.has(e.code) && ERROR_HTTP_STATUS[e.code] === res.status && typeof e.message === 'string') {
      throw new ApiError(res.status, e.code, e.message || `HTTP ${res.status}`);
    }
    throw new ApiError(res.status, codeForBareStatus(res.status), `Máy chủ trả HTTP ${res.status} không đúng định dạng lỗi`);
  }
  // Thành công phải đúng wrapper { data } (CONTRACT §10); nếu không, báo lỗi rõ thay vì để màn hình đọc undefined.
  if (typeof res.body !== 'object' || res.body === null || !('data' in res.body) || res.body.data == null || 'error' in res.body) {
    throw new ApiError(
      res.status,
      'INVALID_RESPONSE',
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
      throw new ApiError(0, 'INVALID_RESPONSE', 'Chưa xác minh được kết quả gửi.');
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
