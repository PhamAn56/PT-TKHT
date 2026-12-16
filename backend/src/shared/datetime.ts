/**
 * IsoDateTime theo CONTRACT §10: chuỗi ISO 8601 có offset +07:00.
 * Cột TIMESTAMPTZ đọc qua node-postgres/Drizzle trả về `Date`; nếu để Express tự `JSON.stringify`
 * sẽ ra `...Z` (UTC), lệch hợp đồng. Mọi mapper row → DTO dùng hàm này.
 * Việt Nam không có giờ mùa hè nên offset cố định +07:00.
 */
import type { IsoDateTime } from './dto.js';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function toIsoDateTime(value: Date | string): IsoDateTime {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Giá trị thời gian không hợp lệ: ${String(value)}`);
  }
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().replace('Z', '+07:00');
}

/** Cho cột nullable (vd. `closed_at`): giữ `null` tường minh, không bỏ field. */
export function toIsoDateTimeOrNull(value: Date | string | null | undefined): IsoDateTime | null {
  return value == null ? null : toIsoDateTime(value);
}
