/**
 * Idempotency nghiệp vụ cho API-04 / API-10 (owner: TV3), CONTRACT §14.
 * Chỉ gọi BÊN TRONG `withSessionLock` để tra replay sau khi giữ khóa phiên (§15).
 */
import type { AppTransaction } from '../db/index.js';
import { AppError } from './http.js';
import { hashIdempotencyPayload } from './idempotency.js';
import { findIdempotencyRecord, insertIdempotencyRecord } from './repository-common.js';

export const IDEMPOTENT_ROUTES = {
  createOrder: 'POST /dining-sessions/:sessionId/orders',
  pay: 'POST /dining-sessions/:sessionId/payments',
} as const;

export interface IdempotencyScope {
  route: string;
  sessionId: number;
  key: string;
  requestHash: string;
}

/** Response đúng như gửi qua HTTP — route trả thẳng `statusCode` + `body`, không bọc `{ data }` thêm (INT-02) */
export interface WireResponse<T> {
  statusCode: number;
  body: { data: T };
}

export function idempotencyScope(route: string, sessionId: number, key: string, normalizedPayload: unknown): IdempotencyScope {
  return { route, sessionId, key, requestHash: hashIdempotencyPayload(normalizedPayload) };
}

/**
 * Bước 5 thứ tự lỗi §12: trùng key + trùng hash → trả nguyên status + body đã lưu;
 * trùng key + khác hash → 409 IDEMPOTENCY_KEY_CONFLICT; chưa có → undefined.
 */
export async function findReplay<T>(tx: AppTransaction, scope: IdempotencyScope): Promise<WireResponse<T> | undefined> {
  const rec = await findIdempotencyRecord(tx, scope.route, scope.sessionId, scope.key);
  if (!rec) return undefined;
  if (rec.requestHash !== scope.requestHash) {
    throw new AppError('IDEMPOTENCY_KEY_CONFLICT', 'Idempotency-Key đã dùng cho một yêu cầu có nội dung khác');
  }
  const raw = rec.responseBody;
  const body = (raw !== null && typeof raw === 'object' && 'data' in raw ? raw : { data: raw }) as { data: T };
  return { statusCode: rec.statusCode, body };
}

/** Lưu kết quả THÀNH CÔNG trong cùng transaction (không lưu response lỗi) và trả lại chính response đó */
export async function saveReplay<T>(tx: AppTransaction, scope: IdempotencyScope, data: T): Promise<WireResponse<T>> {
  const response: WireResponse<T> = { statusCode: 201, body: { data } };
  await insertIdempotencyRecord(tx, { ...scope, ...response });
  return response;
}
