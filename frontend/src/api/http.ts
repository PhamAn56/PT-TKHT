/**
 * Lớp HTTP DUY NHẤT của FE (TECH-02). Mọi màn hình gọi qua src/api/*, không gọi fetch trực tiếp.
 * - Tự gắn header X-Role (TECH-05) và Idempotency-Key (API-04, API-10).
 * - Chuẩn hóa lỗi về ApiError { status, code, message } theo mục 5.2.
 * - VITE_USE_MOCK=true → chạy bằng MockServer in-memory (không cần BE).
 */
import type { ApiErrorBody, ErrorCode, Role } from '../domain/contract';
import { MockServer } from '../mock/mockServer';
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

export const fetchTransport: Transport = async (method, path, headers, body, signal) => {
  let res: Response;
  try {
    res = await fetch(API_BASE.replace(/\/api\/v1$/, '') + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'NETWORK_ERROR', 'Không kết nối được máy chủ (kiểm tra Wi-Fi / IP laptop)');
  }
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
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
  return res.body as T;
}

export function newIdempotencyKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
