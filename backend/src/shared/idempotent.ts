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

export function idempotencyScope(route: string, sessionId: number, key: string, normalizedPayload: unknown): IdempotencyScope {
  return { route, sessionId, key, requestHash: hashIdempotencyPayload(normalizedPayload) };
}

/**
 * Bước 5 thứ tự lỗi §12: trùng key + trùng hash → trả body cũ (replay 201);
 * trùng key + khác hash → 409 IDEMPOTENCY_KEY_CONFLICT; chưa có → undefined.
 */
export async function findReplay<T>(tx: AppTransaction, scope: IdempotencyScope): Promise<T | undefined> {
  const rec = await findIdempotencyRecord(tx, scope.route, scope.sessionId, scope.key);
  if (!rec) return undefined;
  if (rec.requestHash !== scope.requestHash) {
    throw new AppError('IDEMPOTENCY_KEY_CONFLICT', 'Idempotency-Key đã dùng cho một yêu cầu có nội dung khác');
  }
  return rec.responseBody as T;
}

/** Lưu kết quả THÀNH CÔNG trong cùng transaction (không lưu response lỗi) */
export async function saveReplay(tx: AppTransaction, scope: IdempotencyScope, body: unknown) {
  await insertIdempotencyRecord(tx, { ...scope, statusCode: 201, body });
}
