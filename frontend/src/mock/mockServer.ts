/**
 * Mock server in-memory — mô phỏng ĐÚNG hợp đồng API /api/v1 + Business Rules trong CONTRACT.md.
 * Dùng cho: (1) phát triển UI độc lập (VITE_USE_MOCK=true),
 *           (2) test hợp đồng đơn luồng (vitest), (3) sinh ví dụ trong docs/mock-data.json.
 * Lưu ý: Mock chạy riêng theo tab trình duyệt, KHÔNG thay thế backend + PostgreSQL thật cho demo 2 thiết bị.
 */
import {
  ERROR_HTTP_STATUS,
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MAX_INT32,
  ORDER_ITEM_STATUSES,
  PAYMENT_METHODS,
  ROLES,
  calcGrandTotal,
  canCloseEmpty,
  canRequestBill,
  canonicalJson,
  checkOrderItemTransition,
  countPendingItems,
  countServedItems,
  deriveTableStatus,
  lineTotal,
  type ErrorCode,
  type OrderItemStatus,
  type PaymentMethod,
  type Role,
  type SessionStatus,
} from '../shared/contract';
import type {
  BillDto,
  DiningSessionDto,
  KitchenItemDto,
  MenuItemDto,
  OrderDto,
  OrderItemDto,
  PaymentDto,
  SessionDetailDto,
  TableDto,
} from '../shared/dto';
import { SEED_MENU, SEED_TABLES } from './seed';

export interface MockRequest {
  method: string;
  path: string; // "/api/v1/tables?x=1"
  headers: Record<string, string | undefined>;
  body?: unknown;
}
export interface MockResponse {
  status: number;
  body: unknown;
}

interface SessionRow extends DiningSessionDto {}
interface OrderRow {
  id: number;
  sessionId: number;
  roundNumber: number;
  createdAt: string;
  note: string | null;
}
interface ItemRow {
  id: number;
  orderId: number;
  menuItemId: number;
  quantity: number;
  unitPrice: number;
  status: OrderItemStatus;
  rejectReason: string | null;
  note: string | null;
  updatedAt: string;
}
interface NormalizedOrderPayload {
  note: string | null;
  items: { menuItemId: number; quantity: number; note: string | null }[];
}
interface NormalizedPaymentPayload {
  method: PaymentMethod;
}
interface IdempotencyEntry {
  payloadCanonical: string;
  response: MockResponse;
}

class HttpError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}
const fail = (code: ErrorCode, message: string): never => {
  throw new HttpError(code, message);
};

/** ISO 8601 với offset +07:00 */
export function toIsoVN(d: Date): string {
  const t = new Date(d.getTime() + 7 * 3600_000);
  return t.toISOString().replace('Z', '+07:00');
}

export class MockServer {
  private tables = SEED_TABLES.map((t) => ({ ...t }));
  private menu: MenuItemDto[] = SEED_MENU.map((m) => ({ ...m }));
  private sessions: SessionRow[] = [];
  private orders: OrderRow[] = [];
  private items: ItemRow[] = [];
  private payments: PaymentDto[] = [];
  /** key = `${route}|${sessionId}|${idempotencyKey}` → bản ghi replay thành công */
  private idem = new Map<string, IdempotencyEntry>();
  private seq = { session: 0, order: 0, item: 0, payment: 0 };

  constructor(private now: () => Date = () => new Date()) {}

  private ts() {
    return toIsoVN(this.now());
  }

  // ======================= Router =======================
  handle(req: MockRequest): MockResponse {
    try {
      const url = new URL(req.path, 'http://mock');
      const p = url.pathname.replace(/\/+$/, '');
      const m = req.method.toUpperCase();
      const role = this.role(req);
      const R = (re: RegExp) => p.match(re);
      let r: RegExpMatchArray | null;

      if (m === 'GET' && p === '/api/v1/tables') return ok(200, { data: this.listTables() }); // API-01
      if (m === 'POST' && (r = R(/^\/api\/v1\/tables\/([^/]+)\/dining-sessions$/))) {
        need(role, ['WAITER']); // API-02
        const tableId = parseId(r[1], 'tableId');
        return ok(201, { data: this.openSession(tableId, req.body) });
      }
      if (m === 'GET' && p === '/api/v1/menu-items') return ok(200, { data: this.menu }); // API-03
      if (m === 'POST' && (r = R(/^\/api\/v1\/dining-sessions\/([^/]+)\/orders$/))) {
        need(role, ['WAITER']); // API-04
        const key = this.requireIdempotencyKey(req);
        const sessionId = parseId(r[1], 'sessionId');
        const normalized = normalizeCreateOrder(req.body);
        return this.idempotent(`POST:/dining-sessions/:sessionId/orders|${sessionId}`, key, normalized, () =>
          ok(201, { data: this.createOrder(sessionId, normalized) }),
        );
      }
      if (m === 'GET' && (r = R(/^\/api\/v1\/dining-sessions\/([^/]+)$/))) {
        const sessionId = parseId(r[1], 'sessionId');
        return ok(200, { data: this.sessionDetail(sessionId) }); // API-05
      }
      if (m === 'GET' && p === '/api/v1/order-items') {
        need(role, ['MANAGER']); // API-06
        return ok(200, { data: this.kitchenItems(url.searchParams.get('status')) });
      }
      if (m === 'PATCH' && (r = R(/^\/api\/v1\/order-items\/([^/]+)\/status$/))) {
        const itemId = parseId(r[1], 'itemId');
        return ok(200, { data: this.updateItemStatus(itemId, role, req.body) }); // API-07
      }
      if (m === 'POST' && (r = R(/^\/api\/v1\/dining-sessions\/([^/]+)\/bill-request$/))) {
        const sessionId = parseId(r[1], 'sessionId');
        return ok(200, { data: this.requestBill(sessionId) }); // API-08
      }
      if (m === 'GET' && (r = R(/^\/api\/v1\/dining-sessions\/([^/]+)\/bill$/))) {
        const sessionId = parseId(r[1], 'sessionId');
        return ok(200, { data: this.bill(sessionId) }); // API-09
      }
      if (m === 'POST' && (r = R(/^\/api\/v1\/dining-sessions\/([^/]+)\/payments$/))) {
        need(role, ['MANAGER']); // API-10
        const key = this.requireIdempotencyKey(req);
        const sessionId = parseId(r[1], 'sessionId');
        const normalized = normalizePayment(req.body);
        return this.idempotent(`POST:/dining-sessions/:sessionId/payments|${sessionId}`, key, normalized, () =>
          ok(201, { data: this.pay(sessionId, normalized) }),
        );
      }
      if (m === 'POST' && (r = R(/^\/api\/v1\/dining-sessions\/([^/]+)\/close-empty$/))) {
        const sessionId = parseId(r[1], 'sessionId');
        return ok(200, { data: this.closeEmpty(sessionId) }); // API-11
      }

      return err('ENDPOINT_NOT_FOUND', `Không có endpoint ${m} ${p}`);
    } catch (e) {
      if (e instanceof HttpError) return err(e.code, e.message);
      throw e;
    }
  }

  private role(req: MockRequest): Role {
    const h = req.headers['X-Role'] ?? req.headers['x-role'];
    if (!h) fail('ROLE_REQUIRED', 'Thiếu header X-Role');
    if (!(ROLES as readonly string[]).includes(h!))
      fail('ROLE_REQUIRED', `X-Role không hợp lệ: ${h}`);
    return h as Role;
  }

  private requireIdempotencyKey(req: MockRequest): string {
    const raw = req.headers['Idempotency-Key'] ?? req.headers['idempotency-key'];
    const trimmed = raw?.trim();
    if (!trimmed) fail('IDEMPOTENCY_KEY_REQUIRED', 'Thiếu header Idempotency-Key');
    if (trimmed!.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
      fail('VALIDATION_ERROR', `Idempotency-Key không được vượt quá ${MAX_IDEMPOTENCY_KEY_LENGTH} ký tự`);
    }
    return trimmed!;
  }

  private idempotent(
    scope: string,
    key: string,
    normalizedPayload: unknown,
    run: () => MockResponse,
  ): MockResponse {
    const k = `${scope}|${key}`;
    const payloadCanonical = canonicalJson(normalizedPayload);
    const hit = this.idem.get(k);
    if (hit) {
      if (hit.payloadCanonical !== payloadCanonical) {
        fail('IDEMPOTENCY_KEY_CONFLICT', 'Idempotency-Key đã được dùng cho payload khác');
      }
      return structuredClone(hit.response);
    }
    const res = run();
    if (res.status < 300) {
      this.idem.set(k, { payloadCanonical, response: structuredClone(res) });
    }
    return res;
  }

  // ======================= Helpers =======================
  private table(id: number) {
    return this.tables.find((t) => t.id === id) ?? fail('TABLE_NOT_FOUND', `Không tìm thấy bàn #${id}`);
  }
  private session(id: number) {
    return (
      this.sessions.find((s) => s.id === id) ?? fail('SESSION_NOT_FOUND', `Không tìm thấy phiên #${id}`)
    );
  }
  private activeSessionOf(tableId: number) {
    return this.sessions.find((s) => s.tableId === tableId && s.status !== 'CLOSED') ?? null;
  }
  private itemsOfSession(sessionId: number) {
    const orderIds = new Set(this.orders.filter((o) => o.sessionId === sessionId).map((o) => o.id));
    return this.items.filter((i) => orderIds.has(i.orderId));
  }
  private menuItem(id: number) {
    return this.menu.find((m) => m.id === id) ?? fail('MENU_ITEM_NOT_FOUND', `Không có món #${id}`);
  }
  private itemDto(i: ItemRow): OrderItemDto {
    return {
      id: i.id,
      orderId: i.orderId,
      menuItemId: i.menuItemId,
      menuItemName: this.menuItem(i.menuItemId).name,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: lineTotal(i),
      status: i.status,
      rejectReason: i.rejectReason,
      note: i.note,
      updatedAt: i.updatedAt,
    };
  }
  private orderDto(o: OrderRow): OrderDto {
    return { ...o, items: this.items.filter((i) => i.orderId === o.id).map((i) => this.itemDto(i)) };
  }
  private plainSession(s: SessionRow): DiningSessionDto {
    return { ...s };
  }

  // ======================= Use cases =======================
  /** API-01 · UC-01 */
  listTables(): TableDto[] {
    return this.tables.map((t) => {
      const s = this.activeSessionOf(t.id);
      const its = s ? this.itemsOfSession(s.id) : [];
      return {
        ...t,
        displayStatus: deriveTableStatus(s?.status ?? null),
        activeSession: s
          ? {
              id: s.id,
              status: s.status as Exclude<SessionStatus, 'CLOSED'>,
              guestCount: s.guestCount,
              openedAt: s.openedAt,
              pendingItemCount: countPendingItems(its),
              readyItemCount: its.filter((i) => i.status === 'READY').length,
            }
          : null,
      };
    });
  }

  /** API-02 · UC-01 · DEC-01 / BR-03 */
  openSession(tableId: number, body: unknown): DiningSessionDto {
    const b = obj(body);
    const guestCount = int(b.guestCount, 'guestCount', 1, 50);
    const note = optStr(b.note, 'note', 200);
    const t = this.table(tableId);
    if (this.activeSessionOf(tableId)) fail('SESSION_ALREADY_ACTIVE', `Bàn ${t.code} đang có phiên mở`);
    const s: SessionRow = {
      id: ++this.seq.session,
      tableId,
      guestCount,
      status: 'OPEN',
      openedAt: this.ts(),
      closedAt: null,
      note,
    };
    this.sessions.push(s);
    return this.plainSession(s);
  }

  /** API-04 · UC-02 · BR-04, BR-05, DEC-02 */
  createOrder(sessionId: number, payload: NormalizedOrderPayload): OrderDto {
    // C05 — thứ tự lỗi khớp backend (CONTRACT §12): mọi 404 trước mọi 409, rồi mới tới tràn INT32
    const s = this.session(sessionId); // 404 SESSION_NOT_FOUND
    const menu = payload.items.map((l) => this.menuItem(l.menuItemId)); // 404 MENU_ITEM_NOT_FOUND
    if (s.status !== 'OPEN') fail('SESSION_NOT_OPEN', 'Phiên không ở trạng thái OPEN, không nhận Order mới');
    const unavailable = menu.find((mi) => !mi.isAvailable);
    if (unavailable) fail('MENU_ITEM_UNAVAILABLE', `Món "${unavailable.name}" đang tạm hết`);
    const resolved = payload.items.map((l, i) => ({ ...l, unitPrice: menu[i].price }));

    // Kiểm tra chống tràn INT32 bảo thủ (CONTRACT.md — A.8): tổng giá trị gốc toàn phiên + Order mới ≤ MAX_INT32
    const existingGross = this.itemsOfSession(s.id).reduce((sum, i) => sum + lineTotal(i), 0);
    const newGross = resolved.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
    if (existingGross + newGross > MAX_INT32) {
      fail('VALIDATION_ERROR', 'Tổng giá trị đơn hàng vượt quá giới hạn số nguyên 32-bit');
    }

    const round = this.orders.filter((o) => o.sessionId === sessionId).length + 1;
    const o: OrderRow = {
      id: ++this.seq.order,
      sessionId,
      roundNumber: round,
      createdAt: this.ts(),
      note: payload.note,
    };
    this.orders.push(o);
    for (const l of resolved) {
      this.items.push({
        id: ++this.seq.item,
        orderId: o.id,
        menuItemId: l.menuItemId,
        quantity: l.quantity,
        unitPrice: l.unitPrice, // snapshot giá lúc gọi
        status: 'NEW',
        rejectReason: null,
        note: l.note,
        updatedAt: o.createdAt,
      });
    }
    return this.orderDto(o);
  }

  /** API-05 */
  sessionDetail(sessionId: number): SessionDetailDto {
    const s = this.session(sessionId);
    const t = this.table(s.tableId);
    const orders = this.orders.filter((o) => o.sessionId === s.id).map((o) => this.orderDto(o));
    const its = this.itemsOfSession(s.id);
    return {
      ...this.plainSession(s),
      table: { id: t.id, code: t.code },
      orders,
      summary: {
        servedTotal: calcGrandTotal(its),
        pendingItemCount: countPendingItems(its),
        canRequestBill: canRequestBill(s.status, its),
        canCloseEmpty: canCloseEmpty(s.status, its),
      },
      payment: this.payments.find((p) => p.sessionId === s.id) ?? null,
    };
  }

  /** API-06 · UC-04 — mặc định NEW,PREPARING,READY; sắp theo orderedAt ASC, id ASC */
  kitchenItems(statusParam: string | null): KitchenItemDto[] {
    const statuses = (statusParam ?? 'NEW,PREPARING,READY').split(',').map((x) => x.trim());
    for (const st of statuses)
      if (!(ORDER_ITEM_STATUSES as readonly string[]).includes(st))
        fail('VALIDATION_ERROR', `status không hợp lệ: ${st}`);
    return this.items
      .filter((i) => statuses.includes(i.status))
      .map((i) => {
        const o = this.orders.find((x) => x.id === i.orderId)!;
        const s = this.session(o.sessionId);
        const mi = this.menuItem(i.menuItemId);
        return {
          ...this.itemDto(i),
          sessionId: s.id,
          tableCode: this.table(s.tableId).code,
          roundNumber: o.roundNumber,
          category: mi.category,
          orderedAt: o.createdAt,
        };
      })
      .sort((a, b) => a.orderedAt.localeCompare(b.orderedAt) || a.id - b.id);
  }

  /** API-07 · UC-03, UC-04, UC-05 · Thứ tự guard: OPEN → transition hợp lệ → role transition */
  updateItemStatus(itemId: number, role: Role, body: unknown): OrderItemDto {
    const b = obj(body);
    const to = b.status as OrderItemStatus;
    if (!(ORDER_ITEM_STATUSES as readonly string[]).includes(to))
      fail('VALIDATION_ERROR', 'status không hợp lệ');
    const rejectReason = optStr(b.rejectReason, 'rejectReason', 200);
    if (to === 'REJECTED' && !rejectReason)
      fail('VALIDATION_ERROR', 'Báo hết món phải có rejectReason (1..200 ký tự)');

    const it =
      this.items.find((i) => i.id === itemId) ?? fail('ORDER_ITEM_NOT_FOUND', `Không có món #${itemId}`);
    const order = this.orders.find((o) => o.id === it.orderId)!;
    const s = this.session(order.sessionId);
    if (s.status !== 'OPEN') {
      fail('SESSION_NOT_OPEN', 'Chỉ được cập nhật trạng thái món khi phiên đang OPEN');
    }

    const check = checkOrderItemTransition(it.status, to, role);
    if (check === 'INVALID_STATUS_TRANSITION')
      fail(check, `Không thể chuyển ${it.status} → ${to}`);
    if (check === 'FORBIDDEN_ROLE') fail(check, `Vai trò ${role} không được chuyển ${it.status} → ${to}`);
    it.status = to;
    it.rejectReason = to === 'REJECTED' ? rejectReason : null;
    it.updatedAt = this.ts();
    return this.itemDto(it);
  }

  /** API-08 · UC-06 · Thứ tự guard: OPEN → pending === 0 → served > 0 */
  requestBill(sessionId: number): DiningSessionDto {
    const s = this.session(sessionId);
    if (s.status !== 'OPEN') fail('SESSION_NOT_OPEN', 'Chỉ yêu cầu thanh toán khi phiên đang OPEN');
    const its = this.itemsOfSession(s.id);
    const pending = countPendingItems(its);
    if (pending > 0) fail('ITEMS_NOT_SERVED', `Còn ${pending} món chưa phục vụ / chưa hủy`);
    const served = countServedItems(its);
    if (served === 0) fail('SESSION_EMPTY', 'Phiên chưa có món đã phục vụ (SERVED) — dùng Đóng phiên không thanh toán');
    s.status = 'BILL_REQUESTED';
    return this.plainSession(s);
  }

  /** API-09 · BR-08, BR-09 */
  bill(sessionId: number): BillDto {
    const s = this.session(sessionId);
    const its = this.itemsOfSession(s.id);
    const lines = its.map((i) => {
      const o = this.orders.find((x) => x.id === i.orderId)!;
      const billable = i.status === 'SERVED';
      return {
        orderItemId: i.id,
        roundNumber: o.roundNumber,
        menuItemName: this.menuItem(i.menuItemId).name,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        lineTotal: billable ? lineTotal(i) : 0,
        status: i.status,
        billable,
        rejectReason: i.rejectReason,
      };
    });
    const subtotal = calcGrandTotal(its);
    return {
      sessionId: s.id,
      tableCode: this.table(s.tableId).code,
      sessionStatus: s.status,
      lines,
      subtotal,
      discount: 0,
      vat: 0,
      grandTotal: subtotal,
      blockingItemCount: countPendingItems(its),
    };
  }

  /** API-10 · UC-07 · Thứ tự guard: Payment đã tồn tại → BILL_REQUESTED → pending === 0 → served > 0 */
  pay(sessionId: number, payload: NormalizedPaymentPayload): { payment: PaymentDto; session: DiningSessionDto } {
    const s = this.session(sessionId);
    if (this.payments.some((p) => p.sessionId === s.id))
      fail('PAYMENT_ALREADY_EXISTS', 'Phiên đã được thanh toán');
    if (s.status !== 'BILL_REQUESTED')
      fail('SESSION_NOT_BILL_REQUESTED', 'Phiên chưa gửi yêu cầu thanh toán');
    const its = this.itemsOfSession(s.id);
    if (countPendingItems(its) > 0) fail('ITEMS_NOT_SERVED', 'Còn món chưa phục vụ');
    if (countServedItems(its) === 0) fail('SESSION_EMPTY', 'Phiên không có món đã phục vụ để thanh toán');

    const now = this.ts();
    const payment: PaymentDto = {
      id: ++this.seq.payment,
      sessionId: s.id,
      totalAmount: calcGrandTotal(its), // BE tự tính, KHÔNG nhận số tiền từ client
      method: payload.method,
      paidAt: now,
      status: 'PAID',
    };
    this.payments.push(payment);
    s.status = 'CLOSED';
    s.closedAt = now;
    return { payment, session: this.plainSession(s) };
  }

  /** API-11 · UC-06a · Thứ tự guard: OPEN → pending === 0 → served === 0; giữ nguyên lịch sử */
  closeEmpty(sessionId: number): DiningSessionDto {
    const s = this.session(sessionId);
    if (s.status !== 'OPEN') fail('SESSION_NOT_OPEN', 'Chỉ đóng phiên không thanh toán khi phiên đang OPEN');
    const its = this.itemsOfSession(s.id);
    if (countPendingItems(its) > 0) fail('ITEMS_NOT_SERVED', 'Còn món đang chờ xử lý');
    if (countServedItems(its) > 0)
      fail('SESSION_NOT_EMPTY', 'Phiên đã có món SERVED — phải thực hiện luồng thanh toán');
    s.status = 'CLOSED';
    s.closedAt = this.ts();
    return this.plainSession(s);
  }

  /** Chỉ dùng cho demo/test: bật/tắt món hoặc đổi giá để test price snapshot */
  setMenuAvailability(menuItemId: number, isAvailable: boolean) {
    this.menuItem(menuItemId).isAvailable = isAvailable;
  }

  setMenuPrice(menuItemId: number, price: number) {
    this.menuItem(menuItemId).price = price;
  }
}

// ======================= utils =======================
function ok(status: number, body: unknown): MockResponse {
  return { status, body: structuredClone(body) };
}
function err(code: ErrorCode, message: string, status?: number): MockResponse {
  return { status: status ?? ERROR_HTTP_STATUS[code], body: { error: { code, message } } };
}
function need(role: Role, allowed: Role[]) {
  if (!allowed.includes(role)) fail('FORBIDDEN_ROLE', `Vai trò ${role} không được gọi API này`);
}
function parseId(raw: string, field: string): number {
  if (!/^\d+$/.test(raw)) fail('VALIDATION_ERROR', `${field} không hợp lệ`);
  const v = Number(raw);
  if (!Number.isSafeInteger(v) || v < 1 || v > MAX_INT32)
    fail('VALIDATION_ERROR', `${field} vượt phạm vi INTEGER hợp lệ`);
  return v;
}
function obj(v: unknown): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail('VALIDATION_ERROR', 'Body phải là object JSON');
  return v as Record<string, unknown>;
}
function int(v: unknown, field: string, min: number, max = MAX_INT32): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max)
    fail('VALIDATION_ERROR', `${field} phải là số nguyên trong [${min}, ${max}]`);
  return v as number;
}
function optStr(v: unknown, field: string, max: number): string | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string') fail('VALIDATION_ERROR', `${field} phải là chuỗi`);
  const trimmed = (v as string).trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > max) fail('VALIDATION_ERROR', `${field} phải có độ dài ≤ ${max} ký tự sau trim`);
  return trimmed;
}
function normalizeCreateOrder(body: unknown): NormalizedOrderPayload {
  const b = obj(body);
  const note = optStr(b.note, 'note', 200);
  if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > 30)
    fail('VALIDATION_ERROR', 'items phải có 1..30 dòng');
  const items = (b.items as unknown[]).map((raw, idx) => {
    const x = obj(raw);
    return {
      menuItemId: int(x.menuItemId, `items[${idx}].menuItemId`, 1, MAX_INT32),
      quantity: int(x.quantity, `items[${idx}].quantity`, 1, 99),
      note: optStr(x.note, `items[${idx}].note`, 200),
    };
  });
  return { note, items };
}
function normalizePayment(body: unknown): NormalizedPaymentPayload {
  const b = obj(body);
  if (!(PAYMENT_METHODS as readonly unknown[]).includes(b.method))
    fail('VALIDATION_ERROR', 'method phải là CASH hoặc TRANSFER');
  return { method: b.method as PaymentMethod };
}
