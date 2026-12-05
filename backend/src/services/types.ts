/**
 * Interface tầng service — TV4 hiện thực bằng PostgreSQL (Drizzle/Prisma).
 * Mỗi hàm ném AppError(code) đúng bảng mã lỗi; route không chứa logic nghiệp vụ.
 *
 * Checklist bắt buộc khi hiện thực (đối chiếu frontend/src/mock/mockServer.ts — bản tham chiếu):
 *  - openSession: 409 SESSION_ALREADY_ACTIVE (bắt lỗi unique violation 23505 của partial index)
 *  - createOrder: session OPEN; món isAvailable; snapshot price → unit_price_snapshot; round_number = số order + 1;
 *                 lưu (route, idempotencyKey) → response để replay
 *  - updateOrderItemStatus: dùng checkOrderItemTransition(); REJECTED phải có rejectReason
 *  - requestBill: OPEN, có ≥1 item, không còn NEW/PREPARING/READY (DEC-07)
 *  - pay: chưa có payment (409 PAYMENT_ALREADY_EXISTS), status BILL_REQUESTED, totalAmount do BE tính
 *         (calcGrandTotal), INSERT payment + UPDATE session CLOSED trong CÙNG 1 transaction
 *  - closeEmpty: status != CLOSED và chưa có Order nào
 */
import type { OrderItemStatus, Role } from '../domain/contract.js';
import type {
  BillDto,
  CreateOrderRequest,
  CreatePaymentRequest,
  DiningSessionDto,
  KitchenItemDto,
  MenuItemDto,
  OpenSessionRequest,
  OrderDto,
  OrderItemDto,
  PaymentDto,
  SessionDetailDto,
  TableDto,
  UpdateOrderItemStatusRequest,
} from '../domain/dto.js';

export interface Services {
  listTables(): Promise<TableDto[]>;
  openSession(tableId: number, body: OpenSessionRequest): Promise<DiningSessionDto>;
  listMenuItems(): Promise<MenuItemDto[]>;
  createOrder(sessionId: number, body: CreateOrderRequest, idempotencyKey: string): Promise<OrderDto>;
  getSessionDetail(sessionId: number): Promise<SessionDetailDto>;
  listKitchenItems(statuses: OrderItemStatus[]): Promise<KitchenItemDto[]>;
  updateOrderItemStatus(itemId: number, role: Role, body: UpdateOrderItemStatusRequest): Promise<OrderItemDto>;
  requestBill(sessionId: number): Promise<DiningSessionDto>;
  getBill(sessionId: number): Promise<BillDto>;
  pay(
    sessionId: number,
    body: CreatePaymentRequest,
    idempotencyKey: string,
  ): Promise<{ payment: PaymentDto; session: DiningSessionDto }>;
  closeEmpty(sessionId: number): Promise<DiningSessionDto>;
}
