/**
 * Nhận diện lỗi ràng buộc PostgreSQL để map sang mã lỗi hợp đồng (CONTRACT §15):
 *  - API-02: partial unique `dining_sessions_one_active_per_table_idx` → 409 SESSION_ALREADY_ACTIVE
 *  - API-10: `payments_session_id_unique` → 409 PAYMENT_ALREADY_EXISTS
 *
 * drizzle-orm ≥ 0.44 bọc lỗi của `pg` trong `DrizzleQueryError`, nên `code`/`constraint`
 * nằm ở `err.cause` chứ không ở `err`. Hàm dưới duyệt chuỗi `cause` để không phụ thuộc
 * phiên bản Drizzle và không cần import `pg` ở tầng shared.
 */

export const PG_UNIQUE_VIOLATION = '23505';

interface PgErrorLike {
  code?: unknown;
  constraint?: unknown;
  cause?: unknown;
}

/** Tìm lỗi gốc của PostgreSQL (có `code` dạng SQLSTATE 5 ký tự) trong chuỗi `cause`. */
export function findPgError(err: unknown): { code: string; constraint?: string } | null {
  let current: unknown = err;
  for (let depth = 0; depth < 5 && current && typeof current === 'object'; depth++) {
    const e = current as PgErrorLike;
    if (typeof e.code === 'string' && /^[0-9A-Z]{5}$/.test(e.code)) {
      return {
        code: e.code,
        constraint: typeof e.constraint === 'string' ? e.constraint : undefined,
      };
    }
    current = e.cause;
  }
  return null;
}

/** true khi lỗi là 23505 đúng constraint `constraintName` (không nuốt nhầm unique khác). */
export function isUniqueViolation(err: unknown, constraintName: string): boolean {
  const pg = findPgError(err);
  return pg?.code === PG_UNIQUE_VIOLATION && pg.constraint === constraintName;
}
