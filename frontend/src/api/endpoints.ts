/** 11 endpoint của hợp đồng (mục 5.1). Tên hàm ↔ mã API để dễ truy vết. */
import type { OrderItemStatus } from '../domain/contract';
import type {
  BillDto,
  CreateOrderRequest,
  CreatePaymentRequest,
  DiningSessionDto,
  ID,
  ItemResponse,
  KitchenItemDto,
  ListResponse,
  MenuItemDto,
  OpenSessionRequest,
  OrderDto,
  OrderItemDto,
  PaymentDto,
  SessionDetailDto,
  TableDto,
  UpdateOrderItemStatusRequest,
} from '../types/dto';
import { request, type RequestOptions } from './http';

type O = Pick<RequestOptions, 'signal' | 'role'>;
const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const api = {
  /** API-01 · UC-01 */
  listTables: (o?: O) => data(request<ListResponse<TableDto>>('GET', '/tables', o)),

  /** API-02 · UC-01 · WAITER */
  openSession: (tableId: ID, body: OpenSessionRequest, o?: O) =>
    data(request<ItemResponse<DiningSessionDto>>('POST', `/tables/${tableId}/dining-sessions`, { ...o, body })),

  /** API-03 · UC-02 */
  listMenuItems: (o?: O) => data(request<ListResponse<MenuItemDto>>('GET', '/menu-items', o)),

  /** API-04 · UC-02 · WAITER · cần Idempotency-Key (dùng useIdempotentAction) */
  createOrder: (sessionId: ID, body: CreateOrderRequest, idempotencyKey: string, o?: O) =>
    data(
      request<ItemResponse<OrderDto>>('POST', `/dining-sessions/${sessionId}/orders`, {
        ...o,
        body,
        idempotencyKey,
      }),
    ),

  /** API-05 */
  getSession: (sessionId: ID, o?: O) =>
    data(request<ItemResponse<SessionDetailDto>>('GET', `/dining-sessions/${sessionId}`, o)),

  /** API-06 · UC-04 · MANAGER (bảng bếp/quầy mô phỏng) */
  listKitchenItems: (statuses: OrderItemStatus[] = ['NEW', 'PREPARING', 'READY'], o?: O) =>
    data(request<ListResponse<KitchenItemDto>>('GET', `/order-items?status=${statuses.join(',')}`, o)),

  /** API-07 · UC-03/04/05 — WAITER: SERVED, CANCELLED · MANAGER: PREPARING, READY, REJECTED */
  updateItemStatus: (itemId: ID, body: UpdateOrderItemStatusRequest, o?: O) =>
    data(request<ItemResponse<OrderItemDto>>('PATCH', `/order-items/${itemId}/status`, { ...o, body })),

  /** API-08 · UC-06 */
  requestBill: (sessionId: ID, o?: O) =>
    data(request<ItemResponse<DiningSessionDto>>('POST', `/dining-sessions/${sessionId}/bill-request`, o)),

  /** API-09 · UC-06/07 */
  getBill: (sessionId: ID, o?: O) =>
    data(request<ItemResponse<BillDto>>('GET', `/dining-sessions/${sessionId}/bill`, o)),

  /** API-10 · UC-07 · MANAGER · cần Idempotency-Key */
  pay: (sessionId: ID, body: CreatePaymentRequest, idempotencyKey: string, o?: O) =>
    data(
      request<ItemResponse<{ payment: PaymentDto; session: DiningSessionDto }>>(
        'POST',
        `/dining-sessions/${sessionId}/payments`,
        { ...o, body, idempotencyKey },
      ),
    ),

  /** API-11 · DEC-07 phiên rỗng */
  closeEmpty: (sessionId: ID, o?: O) =>
    data(request<ItemResponse<DiningSessionDto>>('POST', `/dining-sessions/${sessionId}/close-empty`, o)),
};
