/**
 * CONTRACT DÙNG CHUNG FE ↔ BE (CONTRACT.md — Baseline v2.1 + Master Baseline v1.0)
 * ------------------------------------------------------------------
 * File này có 2 bản GIỐNG HỆT NHAU:
 *   - frontend/src/shared/contract.ts
 *   - backend/src/shared/contract.ts
 * Sửa 1 bản → copy sang bản kia → chạy `node scripts/check-contract.mjs`.
 * Mọi thay đổi Enum / mã lỗi / quy tắc nghiệp vụ phải tuân thủ quy trình change-control trong CONTRACT.md.
 */

// ===== Enum (chuỗi IN HOA, dùng đồng nhất ở DB / API / FE / BE) =====
export const ROLES = ['WAITER', 'MANAGER'] as const;
export type Role = (typeof ROLES)[number];

export const TABLE_DISPLAY_STATUSES = ['AVAILABLE', 'OCCUPIED', 'BILLING'] as const;
export type TableDisplayStatus = (typeof TABLE_DISPLAY_STATUSES)[number];

export const SESSION_STATUSES = ['OPEN', 'BILL_REQUESTED', 'CLOSED'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const ORDER_ITEM_STATUSES = [
  'NEW',
  'PREPARING',
  'READY',
  'SERVED',
  'CANCELLED',
  'REJECTED',
] as const;
export type OrderItemStatus = (typeof ORDER_ITEM_STATUSES)[number];

export const MENU_CATEGORIES = ['BEER', 'FOOD', 'DRINK'] as const;
export type MenuCategory = (typeof MENU_CATEGORIES)[number];

export const PAYMENT_METHODS = ['CASH', 'TRANSFER'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['PAID'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

// ===== Hằng số giới hạn (CONTRACT.md — Validation & A.8) =====
export const MAX_INT32 = 2_147_483_647;
export const MAX_IDEMPOTENCY_KEY_LENGTH = 128;

// ===== Nhãn tiếng Việt cho UI =====
export const LABEL_VI = {
  table: { AVAILABLE: 'Trống', OCCUPIED: 'Đang phục vụ', BILLING: 'Chờ thanh toán' },
  session: { OPEN: 'Đang mở', BILL_REQUESTED: 'Chờ thanh toán', CLOSED: 'Đã đóng' },
  orderItem: {
    NEW: 'Chờ chế biến',
    PREPARING: 'Đang làm / Đang rót',
    READY: 'Sẵn sàng',
    SERVED: 'Đã phục vụ',
    CANCELLED: 'Đã hủy',
    REJECTED: 'Hết món (Từ chối)',
  },
  category: { BEER: 'Bia', FOOD: 'Đồ nhậu', DRINK: 'Đồ uống khác' },
  paymentMethod: { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản' },
} as const satisfies {
  table: Record<TableDisplayStatus, string>;
  session: Record<SessionStatus, string>;
  orderItem: Record<OrderItemStatus, string>;
  category: Record<MenuCategory, string>;
  paymentMethod: Record<PaymentMethod, string>;
};

// ===== Mã lỗi chuẩn (CONTRACT.md — Error Catalog) =====
export const ERROR_HTTP_STATUS = {
  VALIDATION_ERROR: 400,
  IDEMPOTENCY_KEY_REQUIRED: 400,
  ROLE_REQUIRED: 403,
  FORBIDDEN_ROLE: 403,
  TABLE_NOT_FOUND: 404,
  SESSION_NOT_FOUND: 404,
  ORDER_ITEM_NOT_FOUND: 404,
  MENU_ITEM_NOT_FOUND: 404,
  SESSION_ALREADY_ACTIVE: 409,
  SESSION_NOT_OPEN: 409,
  SESSION_NOT_BILL_REQUESTED: 409,
  SESSION_EMPTY: 409,
  SESSION_NOT_EMPTY: 409,
  ITEMS_NOT_SERVED: 409,
  INVALID_STATUS_TRANSITION: 409,
  MENU_ITEM_UNAVAILABLE: 409,
  PAYMENT_ALREADY_EXISTS: 409,
  IDEMPOTENCY_KEY_CONFLICT: 409,
  // --- Hạ tầng (máy chủ), không phải quy tắc nghiệp vụ ---
  ENDPOINT_NOT_FOUND: 404,
  INTERNAL_ERROR: 500,
  NOT_IMPLEMENTED: 501,
  SERVICE_UNAVAILABLE: 503,
} as const;
export type ErrorCode = keyof typeof ERROR_HTTP_STATUS;

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string };
}

/**
 * Phân loại lỗi (C10):
 *  - BUSINESS: lỗi do request/nghiệp vụ, máy chủ đã xử lý xong và KHÔNG ghi gì → không retry cùng ý định.
 *  - INFRASTRUCTURE: lỗi phía máy chủ/DB → kết quả có thể chưa rõ.
 *  - CLIENT: lỗi sinh ra ở trình duyệt, không có phản hồi hợp lệ từ máy chủ → kết quả chưa rõ.
 */
export type ErrorCategory = 'BUSINESS' | 'INFRASTRUCTURE' | 'CLIENT';

export const INFRASTRUCTURE_ERROR_CODES = [
  'ENDPOINT_NOT_FOUND',
  'INTERNAL_ERROR',
  'NOT_IMPLEMENTED',
  'SERVICE_UNAVAILABLE',
] as const satisfies readonly ErrorCode[];

/** Mã chỉ do Frontend tạo ra, không bao giờ xuất hiện trong body của Backend */
export const CLIENT_ERROR_CODES = ['NETWORK_ERROR', 'REQUEST_TIMEOUT', 'INVALID_RESPONSE'] as const;
export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[number];
export type AnyErrorCode = ErrorCode | ClientErrorCode;

export function errorCategory(code: AnyErrorCode): ErrorCategory {
  if ((CLIENT_ERROR_CODES as readonly string[]).includes(code)) return 'CLIENT';
  if ((INFRASTRUCTURE_ERROR_CODES as readonly string[]).includes(code)) return 'INFRASTRUCTURE';
  return 'BUSINESS';
}

/**
 * true khi KHÔNG biết máy chủ đã ghi hay chưa (timeout, mất mạng, phản hồi hỏng, 500/503).
 * Khi đó FE phải giữ nguyên Idempotency-Key + payload để retry (CONTRACT §14).
 * 404 ENDPOINT_NOT_FOUND và 501 NOT_IMPLEMENTED là chắc chắn chưa ghi.
 */
export function isOutcomeUnknown(code: AnyErrorCode): boolean {
  return (
    errorCategory(code) === 'CLIENT' || code === 'INTERNAL_ERROR' || code === 'SERVICE_UNAVAILABLE'
  );
}

// ===== Quy tắc chuyển trạng thái OrderItem (DEC-03, BR-06, BR-07, BR-08) =====
/** from → (to → role được phép). Ba trạng thái cuối (SERVED, CANCELLED, REJECTED) không có lối ra. */
export const ORDER_ITEM_TRANSITIONS: Record<
  OrderItemStatus,
  Partial<Record<OrderItemStatus, Role>>
> = {
  NEW: { PREPARING: 'MANAGER', REJECTED: 'MANAGER', CANCELLED: 'WAITER' },
  PREPARING: { READY: 'MANAGER', REJECTED: 'MANAGER' },
  READY: { SERVED: 'WAITER' },
  SERVED: {},
  CANCELLED: {},
  REJECTED: {},
};

export type TransitionCheck = 'OK' | 'FORBIDDEN_ROLE' | 'INVALID_STATUS_TRANSITION';

export function checkOrderItemTransition(
  from: OrderItemStatus,
  to: OrderItemStatus,
  role: Role,
): TransitionCheck {
  const allowedRole = ORDER_ITEM_TRANSITIONS[from][to];
  if (!allowedRole) return 'INVALID_STATUS_TRANSITION';
  if (allowedRole !== role) return 'FORBIDDEN_ROLE';
  return 'OK';
}

/** Các trạng thái mà role này có thể bấm từ `from` (để FE ẩn/hiện nút). */
export function nextStatusesFor(from: OrderItemStatus, role: Role): OrderItemStatus[] {
  return (Object.entries(ORDER_ITEM_TRANSITIONS[from]) as [OrderItemStatus, Role][])
    .filter(([, r]) => r === role)
    .map(([to]) => to);
}

/** DEC-07: còn món ở các trạng thái này thì khóa yêu cầu thanh toán / đóng phiên. */
export const PENDING_ITEM_STATUSES: readonly OrderItemStatus[] = ['NEW', 'PREPARING', 'READY'];
/** BR-08: không tính tiền. */
export const NON_BILLABLE_STATUSES: readonly OrderItemStatus[] = ['CANCELLED', 'REJECTED'];

export function isPending(s: OrderItemStatus): boolean {
  return PENDING_ITEM_STATUSES.includes(s);
}

export function countPendingItems(items: readonly { status: OrderItemStatus }[]): number {
  return items.filter((i) => isPending(i.status)).length;
}

export function countServedItems(items: readonly { status: OrderItemStatus }[]): number {
  return items.filter((i) => i.status === 'SERVED').length;
}

/** Điều kiện gửi yêu cầu thanh toán (API-08): OPEN && pending === 0 && served > 0 */
export function canRequestBill(
  sessionStatus: SessionStatus,
  items: readonly { status: OrderItemStatus }[],
): boolean {
  return sessionStatus === 'OPEN' && countPendingItems(items) === 0 && countServedItems(items) > 0;
}

/** Điều kiện đóng phiên không thanh toán (API-11): OPEN && pending === 0 && served === 0 */
export function canCloseEmpty(
  sessionStatus: SessionStatus,
  items: readonly { status: OrderItemStatus }[],
): boolean {
  return sessionStatus === 'OPEN' && countPendingItems(items) === 0 && countServedItems(items) === 0;
}

// ===== Suy ra trạng thái bàn (TECH-04) =====
export function deriveTableStatus(openSessionStatus: SessionStatus | null): TableDisplayStatus {
  if (openSessionStatus === 'OPEN') return 'OCCUPIED';
  if (openSessionStatus === 'BILL_REQUESTED') return 'BILLING';
  return 'AVAILABLE';
}

// ===== Tính tiền (DEC-02, BR-09) — số nguyên VND, discount = 0, VAT = 0 =====
export interface BillableLine {
  quantity: number;
  unitPrice: number;
  status: OrderItemStatus;
}

export function lineTotal(l: { quantity: number; unitPrice: number }): number {
  return l.quantity * l.unitPrice;
}

export function calcGrandTotal(lines: readonly BillableLine[]): number {
  return lines.filter((l) => l.status === 'SERVED').reduce((sum, l) => sum + lineTotal(l), 0);
}

/**
 * Chuẩn hóa JSON xác định để so sánh / băm payload Idempotency (CONTRACT.md — Idempotency):
 * - Sắp xếp key object theo thứ tự từ điển ổn định.
 * - Giữ nguyên thứ tự phần tử mảng (ví dụ items[]).
 * - Bỏ qua key có giá trị undefined để khớp cấu trúc JSON sau validate.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => (v === undefined ? 'null' : canonicalJson(v))).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}
