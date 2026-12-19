import { describe, expect, it } from 'vitest';
import { toIsoDateTime, toIsoDateTimeOrNull } from './datetime.js';
import { findPgError, isUniqueViolation } from './db-errors.js';

describe('toIsoDateTime (CONTRACT §10 IsoDateTime +07:00)', () => {
  it('đổi UTC sang giờ Việt Nam kèm offset +07:00', () => {
    expect(toIsoDateTime(new Date('2026-12-12T03:04:05.006Z'))).toBe('2026-12-12T10:04:05.006+07:00');
  });

  it('qua ngày khi UTC ≥ 17:00', () => {
    expect(toIsoDateTime(new Date('2026-12-31T17:30:00.000Z'))).toBe('2027-01-01T00:30:00.000+07:00');
  });

  it('giữ đúng thời điểm (parse lại ra cùng epoch)', () => {
    const d = new Date('2026-06-01T12:00:00.000Z');
    expect(new Date(toIsoDateTime(d)).getTime()).toBe(d.getTime());
  });

  it('nullable trả null tường minh; giá trị sai ném RangeError', () => {
    expect(toIsoDateTimeOrNull(null)).toBeNull();
    expect(toIsoDateTimeOrNull(undefined)).toBeNull();
    expect(() => toIsoDateTime('không-phải-ngày')).toThrow(RangeError);
  });
});

describe('isUniqueViolation (CONTRACT §15, API-02 / API-10)', () => {
  const pgErr = { code: '23505', constraint: 'dining_sessions_one_active_per_table_idx' };

  it('nhận lỗi pg trực tiếp', () => {
    expect(isUniqueViolation(pgErr, 'dining_sessions_one_active_per_table_idx')).toBe(true);
  });

  it('nhận lỗi pg bị Drizzle bọc trong cause (DrizzleQueryError)', () => {
    const wrapped = Object.assign(new Error('Failed query: insert ...'), { cause: pgErr });
    expect(isUniqueViolation(wrapped, 'dining_sessions_one_active_per_table_idx')).toBe(true);
  });

  it('không nhầm constraint khác hoặc mã lỗi khác', () => {
    expect(isUniqueViolation(pgErr, 'payments_session_id_unique')).toBe(false);
    expect(isUniqueViolation({ code: '23514', constraint: 'payments_session_id_unique' }, 'payments_session_id_unique')).toBe(false);
    expect(isUniqueViolation(new Error('x'), 'payments_session_id_unique')).toBe(false);
    expect(isUniqueViolation(null, 'payments_session_id_unique')).toBe(false);
  });

  it('findPgError bỏ qua code không phải SQLSTATE (vd. ECONNREFUSED)', () => {
    expect(findPgError({ code: 'ECONNREFUSED' })).toBeNull();
  });
});

describe('C10 — errorCategory / isOutcomeUnknown', async () => {
  const { errorCategory, isOutcomeUnknown } = await import('./contract.js');
  it('phân 3 nhóm và xác định khi nào kết quả chưa rõ', () => {
    expect(errorCategory('SESSION_NOT_OPEN')).toBe('BUSINESS');
    expect(errorCategory('SERVICE_UNAVAILABLE')).toBe('INFRASTRUCTURE');
    expect(errorCategory('REQUEST_TIMEOUT')).toBe('CLIENT');
    expect(isOutcomeUnknown('NETWORK_ERROR')).toBe(true);
    expect(isOutcomeUnknown('INTERNAL_ERROR')).toBe(true);
    expect(isOutcomeUnknown('NOT_IMPLEMENTED')).toBe(false);
    expect(isOutcomeUnknown('PAYMENT_ALREADY_EXISTS')).toBe(false);
  });
});
