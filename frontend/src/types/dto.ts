/**
 * DTO của API /api/v1 (JSON camelCase, tiền = số nguyên VND, giờ = ISO 8601 +07:00)
 * 2 bản giống hệt: frontend/src/types/dto.ts  ↔  backend/src/domain/dto.ts
 * Chi tiết từng endpoint: docs/api-contract.md
 */
import type {
  MenuCategory,
  OrderItemStatus,
  PaymentMethod,
  PaymentStatus,
  SessionStatus,
  TableDisplayStatus,
} from '../domain/contract';

export type ID = number;
export type IsoDateTime = string;
export type VND = number;

// ---------- Thực thể (mục 3.2) ----------
export interface TableDto {
  id: ID;
  code: string; // "B01"
  location: string;
  capacity: number;
  /** Suy ra từ phiên mở (TECH-04) — không có cột trong DB */
  displayStatus: TableDisplayStatus;
  activeSession: {
    id: ID;
    status: Exclude<SessionStatus, 'CLOSED'>;
    guestCount: number;
    openedAt: IsoDateTime;
    pendingItemCount: number; // NEW + PREPARING + READY
    readyItemCount: number; // để Mobile biết có món chờ mang ra
  } | null;
}

export interface DiningSessionDto {
  id: ID;
  tableId: ID;
  guestCount: number;
  status: SessionStatus;
  openedAt: IsoDateTime;
  closedAt: IsoDateTime | null;
  note: string | null;
}

export interface MenuItemDto {
  id: ID;
  name: string;
  category: MenuCategory;
  unit: string; // "cốc", "đĩa", "chai"
  price: VND;
  isAvailable: boolean;
}

export interface OrderItemDto {
  id: ID;
  orderId: ID;
  menuItemId: ID;
  menuItemName: string; // join sẵn cho UI
  quantity: number;
  unitPrice: VND; // snapshot (DB: unit_price_snapshot)
  lineTotal: VND; // = quantity * unitPrice, tính ở BE
  status: OrderItemStatus;
  rejectReason: string | null;
  note: string | null;
  updatedAt: IsoDateTime;
}

export interface OrderDto {
  id: ID;
  sessionId: ID;
  roundNumber: number; // 1 = gọi lần đầu, 2.. = gọi thêm
  createdAt: IsoDateTime;
  note: string | null;
  items: OrderItemDto[];
}

export interface PaymentDto {
  id: ID;
  sessionId: ID;
  totalAmount: VND;
  method: PaymentMethod;
  paidAt: IsoDateTime;
  status: PaymentStatus;
}

// ---------- Response tổng hợp ----------
export interface SessionDetailDto extends DiningSessionDto {
  table: { id: ID; code: string };
  orders: OrderDto[];
  summary: {
    servedTotal: VND; // tổng tạm tính các món SERVED
    pendingItemCount: number;
    canRequestBill: boolean; // OPEN && có món && pendingItemCount = 0
    canCloseEmpty: boolean; // status != CLOSED && chưa có Order nào
  };
  payment: PaymentDto | null;
}

/** Dòng món trong phiếu tính tiền khi đưa vào báo cáo đối soát */
export interface BillLineDto {
  orderItemId: ID;
  roundNumber: number;
  menuItemName: string;
  quantity: number;
  unitPrice: VND;
  lineTotal: VND; // = 0 với CANCELLED / REJECTED (vẫn hiện để đối soát — DEC-04)
  status: OrderItemStatus;
  billable: boolean;
  rejectReason: string | null;
}

export interface BillDto {
  sessionId: ID;
  tableCode: string;
  sessionStatus: SessionStatus;
  lines: BillLineDto[];
  subtotal: VND;
  discount: 0;
  vat: 0;
  grandTotal: VND;
  blockingItemCount: number; // món còn NEW/PREPARING/READY (DEC-07)
}

/** Kitchen board (API-06) — món + ngữ cảnh bàn */
export interface KitchenItemDto extends OrderItemDto {
  sessionId: ID;
  tableCode: string;
  roundNumber: number;
  category: MenuCategory;
  orderedAt: IsoDateTime;
}

// ---------- Request body ----------
export interface OpenSessionRequest {
  guestCount: number; // 1..50
  note?: string;
}

export interface CreateOrderRequest {
  note?: string;
  items: { menuItemId: ID; quantity: number; note?: string }[]; // 1..30 dòng, quantity 1..99
}

export interface UpdateOrderItemStatusRequest {
  status: OrderItemStatus;
  rejectReason?: string; // bắt buộc khi status = REJECTED
}

export interface CreatePaymentRequest {
  method: PaymentMethod;
}

// ---------- Response wrapper ----------
export interface ListResponse<T> {
  data: T[];
}
export interface ItemResponse<T> {
  data: T;
}
