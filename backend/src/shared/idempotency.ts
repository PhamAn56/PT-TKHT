/**
 * Hạ tầng băm payload Idempotency dùng chung cho API-04 (ordering) và API-10 (billing).
 * Theo CONTRACT.md: SHA-256 của JSON chuẩn hóa sau Zod (sort key object, giữ thứ tự mảng).
 */
import { createHash } from 'node:crypto';
import { canonicalJson } from './contract.js';

export function hashIdempotencyPayload(normalizedPayload: unknown): string {
  return createHash('sha256').update(canonicalJson(normalizedPayload)).digest('hex');
}
