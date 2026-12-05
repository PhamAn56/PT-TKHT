/**
 * Mock server in-memory — mô phỏng ĐÚNG hợp đồng API /api/v1 + Business Rules.
 * Dùng cho: (1) TV2 dựng UI trước khi BE xong (VITE_USE_MOCK=true),
 *           (2) test hợp đồng (vitest), (3) sinh ví dụ trong docs/mock-data.json.
 * Khi BE thật chạy, hành vi phải trùng với file này — lệch ở đâu là bug của 1 trong 2 bên.
 */
import {
  ERROR_HTTP_STATUS,
  ORDER_ITEM_STATUSES,
  PAYMENT_METHODS,
  ROLES,
  calcGrandTotal,
  checkOrderItemTransition,
  deriveTableStatus,
  isPending,
  lineTotal,
  type ErrorCode,
  type OrderItemStatus,
  type Role,
  type SessionStatus,
} from '../domain/contract';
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
} from '../types/dto';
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

/** ISO 8601 với offset +07:00 (mục 3.1) */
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
  /** key = `${route}|${idempotencyKey}` → response đã trả lần đầu */
  private idem = new Map<string, MockResponse>();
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
      if (m === 'POST' && (r = R(/^\/api\/v1\/tables\/(\d+)\/dining-sessions$/))) {
        need(role, ['WAITER']); // API-02
        return ok(201, { data: this.openSession(+r[1], req.body) });
      }
      if (m === 'GET' && p === '/api/v1/menu-items') return ok(200, { data: this.menu }); // API-03
      if (m === 'POST' && (r = R(/^\/api\/v1\/dining-sessions\/(\d+)\/orders$/))) {
        need(role, ['WAITER']); // API-04
        return this.idempotent(req, `orders:${r[1]}`, () =>
          ok(201, { data: this.createOrder(+r![1], req.body) }),
        );
      }
      if (m === 'GET' && (r = R(/^\/api\/v1\/dining-sessions\/(\d+)$/)))
        return ok(200, { data: this.sessionDetail(+r[1]) }); // API-05
      if (m === 'GET' && p === '/api/v1/order-items') {
        need(role, ['MANAGER']); // API-06
        return ok(200, { data: this.kitchenItems(url.searchParams.get('status')) });
      }
      if (m === 'PATCH' && (r = R(/^\/api\/v1\/order-items\/(\d+)\/status$/)))
        return ok(200, { data: this.updateItemStatus(+r[1], role, req.body) }); // API-07
      if (m === 'POST' && (r = R(/^\/api\/v1\/dining-sessions\/(\d+)\/bill-request$/)))
        return ok(200, { data: this.requestBill(+r[1]) }); // API-08
      if (m === 'GET' && (r = R(/^\/api\/v1\/dining-sessions\/(\d+)\/bill$/)))
        return ok(200, { data: this.bill(+r[1]) }); // API-09
      if (m === 'POST' && (r = R(/^\/api\/v1\/dining-sessions\/(\d+)\/payments$/))) {
        need(role, ['MANAGER']); // API-10
        return this.idempotent(req, `payments:${r[1]}`, () =>
          ok(201, { data: this.pay(+r![1], req.body) }),
        );
      }
      if (m === 'POST' && (r = R(/^\/api\/v1\/dining-sessions\/(\d+)\/close-empty$/)))
        return ok(200, { data: this.closeEmpty(+r[1]) }); // API-11

      return err('VALIDATION_ERROR', `Không có endpoint ${m} ${p}`, 404);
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

  private idempotent(req: MockRequest, route: string, run: () => MockResponse): MockResponse {
    const key = req.headers['Idempotency-Key'] ?? req.headers['idempotency-key'];
    if (!key) fail('IDEMPOTENCY_KEY_REQUIRED', 'Thiếu header Idempotency-Key');
    const k = `${route}|${key}`;
    const hit = this.idem.get(k);
    if (hit) return hit; // bấm đúp → trả lại đúng kết quả lần đầu
    const res = run();
    if (res.status < 300) this.idem.set(k, res);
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
              pendingItemCount: its.filter((i) => isPending(i.status)).length,
              readyItemCount: its.filter((i) => i.status === 'READY').length,
            }
          : null,
      };
    });
  }

  /** API-02 · UC-01 · DEC-01 / BR-03 */
  openSession(tableId: number, body: unknown): DiningSessionDto {
    const t = this.table(tableId);
    const b = obj(body);
    const guestCount = int(b.guestCount, 'guestCount', 1, 50);
    const note = optStr(b.note, 'note', 200);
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
  createOrder(sessionId: number, body: unknown): OrderDto {
    const s = this.session(sessionId);
    const b = obj(body);
    const note = optStr(b.note, 'note', 200);
    if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > 30)
      fail('VALIDATION_ERROR', 'items phải có 1..30 dòng');
    const lines = (b.items as unknown[]).map((raw, idx) => {
      const x = obj(raw);
      return {
        menuItemId: int(x.menuItemId, `items[${idx}].menuItemId`, 1),
        quantity: int(x.quantity, `items[${idx}].quantity`, 1, 99),
        note: optStr(x.note, `items[${idx}].note`, 200),
      };
    });
    if (s.status !== 'OPEN') fail('SESSION_NOT_OPEN', 'Phiên không ở trạng thái OPEN, không nhận Order mới');
    for (const l of lines) {
      const mi = this.menuItem(l.menuItemId);
      if (!mi.isAvailable) fail('MENU_ITEM_UNAVAILABLE', `Món "${mi.name}" đang tạm hết`);
    }
    const round = this.orders.filter((o) => o.sessionId === sessionId).length + 1;
    const o: OrderRow = { id: ++this.seq.order, sessionId, roundNumber: round, createdAt: this.ts(), note };
    this.orders.push(o);
    for (const l of lines) {
      this.items.push({
        id: ++this.seq.item,
        orderId: o.id,
        menuItemId: l.menuItemId,
        quantity: l.quantity,
        unitPrice: this.menuItem(l.menuItemId).price, // snapshot giá lúc gọi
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
    const pending = its.filter((i) => isPending(i.status)).length;
    return {
      ...this.plainSession(s),
      table: { id: t.id, code: t.code },
      orders,
      summary: {
        servedTotal: calcGrandTotal(its),
        pendingItemCount: pending,
        canRequestBill: s.status === 'OPEN' && orders.length > 0 && pending === 0,
        canCloseEmpty: s.status !== 'CLOSED' && orders.length === 0,
      },
      payment: this.payments.find((p) => p.sessionId === s.id) ?? null,
    };
  }

  /** API-06 · UC-04 — mặc định NEW,PREPARING,READY; sắp theo thời gian gọi */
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

  /** API-07 · UC-03, UC-04, UC-05 · DEC-03, BR-07 */
  updateItemStatus(itemId: number, role: Role, body: unknown): OrderItemDto {
    const b = obj(body);
    const to = b.status as OrderItemStatus;
    if (!(ORDER_ITEM_STATUSES as readonly string[]).includes(to))
      fail('VALIDATION_ERROR', 'status không hợp lệ');
    const rejectReason = optStr(b.rejectReason, 'rejectReason', 200);
    if (to === 'REJECTED' && !rejectReason) fail('VALIDATION_ERROR', 'Báo hết món phải có rejectReason');
    const it =
      this.items.find((i) => i.id === itemId) ?? fail('ORDER_ITEM_NOT_FOUND', `Không có món #${itemId}`);
    const check = checkOrderItemTransition(it.status, to, role);
    if (check === 'INVALID_STATUS_TRANSITION')
      fail(check, `Không thể chuyển ${it.status} → ${to}`);
    if (check === 'FORBIDDEN_ROLE') fail(check, `Vai trò ${role} không được chuyển ${it.status} → ${to}`);
    it.status = to;
    it.rejectReason = to === 'REJECTED' ? rejectReason : null;
    it.updatedAt = this.ts();
    return this.itemDto(it);
  }

  /** API-08 · UC-06 · DEC-07 */
  requestBill(sessionId: number): DiningSessionDto {
    const s = this.session(sessionId);
    if (s.status !== 'OPEN') fail('SESSION_NOT_OPEN', 'Chỉ yêu cầu thanh toán khi phiên đang OPEN');
    const its = this.itemsOfSession(s.id);
    if (its.length === 0) fail('SESSION_EMPTY', 'Phiên chưa gọi món — dùng Đóng bàn trống');
    const pending = its.filter((i) => isPending(i.status)).length;
    if (pending > 0) fail('ITEMS_NOT_SERVED', `Còn ${pending} món chưa phục vụ / chưa hủy`);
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
      blockingItemCount: its.filter((i) => isPending(i.status)).length,
    };
  }

  /** API-10 · UC-07 · DEC-05, BR-10, BR-11 */
  pay(sessionId: number, body: unknown): { payment: PaymentDto; session: DiningSessionDto } {
    const b = obj(body);
    if (!(PAYMENT_METHODS as readonly unknown[]).includes(b.method))
      fail('VALIDATION_ERROR', 'method phải là CASH hoặc TRANSFER');
    const s = this.session(sessionId);
    if (this.payments.some((p) => p.sessionId === s.id))
      fail('PAYMENT_ALREADY_EXISTS', 'Phiên đã được thanh toán');
    if (s.status !== 'BILL_REQUESTED')
      fail('SESSION_NOT_BILL_REQUESTED', 'Phiên chưa gửi yêu cầu thanh toán');
    const its = this.itemsOfSession(s.id);
    if (its.some((i) => isPending(i.status))) fail('ITEMS_NOT_SERVED', 'Còn món chưa phục vụ');
    const now = this.ts();
    const payment: PaymentDto = {
      id: ++this.seq.payment,
      sessionId: s.id,
      totalAmount: calcGrandTotal(its), // BE tự tính, KHÔNG nhận số tiền từ client
      method: b.method as PaymentDto['method'],
      paidAt: now,
      status: 'PAID',
    };
    this.payments.push(payment);
    s.status = 'CLOSED';
    s.closedAt = now;
    return { payment, session: this.plainSession(s) };
  }

  /** API-11 · DEC-07 (phiên rỗng) */
  closeEmpty(sessionId: number): DiningSessionDto {
    const s = this.session(sessionId);
    if (s.status === 'CLOSED') fail('SESSION_NOT_OPEN', 'Phiên đã đóng');
    if (this.orders.some((o) => o.sessionId === s.id))
      fail('SESSION_NOT_EMPTY', 'Phiên đã có Order — phải thanh toán để đóng');
    s.status = 'CLOSED';
    s.closedAt = this.ts();
    return this.plainSession(s);
  }

  /** Chỉ dùng cho demo/test: bật/tắt món */
  setMenuAvailability(menuItemId: number, isAvailable: boolean) {
    this.menuItem(menuItemId).isAvailable = isAvailable;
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
function obj(v: unknown): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail('VALIDATION_ERROR', 'Body phải là object JSON');
  return v as Record<string, unknown>;
}
function int(v: unknown, field: string, min: number, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max)
    fail('VALIDATION_ERROR', `${field} phải là số nguyên trong [${min}, ${max}]`);
  return v as number;
}
function optStr(v: unknown, field: string, max: number): string | null {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string' || v.length > max) fail('VALIDATION_ERROR', `${field} phải là chuỗi ≤ ${max} ký tự`);
  return (v as string).trim();
}
