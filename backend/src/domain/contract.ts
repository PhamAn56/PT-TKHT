/**
 * CONTRACT DÙNG CHUNG FE ↔ BE (00_CONTRACT v2.0 — Freeze Tuần 1)
 * ------------------------------------------------------------------
 * File này có 2 bản GIỐNG HỆT NHAU:
 *   - frontend/src/domain/contract.ts
 *   - backend/src/domain/contract.ts
 * Sửa 1 bản → copy sang bản kia → chạy `node scripts/check-contract.mjs`.
 * Mọi thay đổi Enum / quy tắc phải có dòng CR trong Change Log (mục 8).
 */

// ===== Enum (Bảng 3 — chuỗi IN HOA, dùng y hệt ở DB / API / Code) =====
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

// ===== Nhãn tiếng Việt cho UI / báo cáo (Bảng 3) =====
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

// ===== Mã lỗi chuẩn (mục 5.2) =====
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
  NOT_IMPLEMENTED: 501,
} as const;
export type ErrorCode = keyof typeof ERROR_HTTP_STATUS;

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string };
}

// ===== Quy tắc chuyển trạng thái OrderItem (DEC-03, BR-06, BR-07, sơ đồ mục 4) =====
/** from → (to → role được phép). Trạng thái cuối không có lối ra. */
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

/** DEC-07: còn món ở các trạng thái này thì khóa yêu cầu thanh toán / đóng bàn. */
export const PENDING_ITEM_STATUSES: readonly OrderItemStatus[] = ['NEW', 'PREPARING', 'READY'];
/** BR-08: không tính tiền. */
export const NON_BILLABLE_STATUSES: readonly OrderItemStatus[] = ['CANCELLED', 'REJECTED'];

export function isPending(s: OrderItemStatus): boolean {
  return PENDING_ITEM_STATUSES.includes(s);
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
