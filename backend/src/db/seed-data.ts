import { sql } from 'drizzle-orm';
import type { AppDatabase } from './index.js';
import * as schema from './schema.js';

type OrderItemStatus = (typeof schema.orderItemStatusEnum.enumValues)[number];
type MenuKey = 'BIA_HOI' | 'GA_NUONG' | 'CHAN_GA' | 'NUOC_LOC' | 'MON_TAM_HET' | 'DAU_PHU' | 'TRA_DA';

export interface SeedItem {
  menu: MenuKey;
  quantity: number;
  status: OrderItemStatus;
  rejectReason?: string;
}

export type MenuMap = Record<MenuKey, schema.MenuItemRow>;

/** Dataset menu dùng chung (baseline C.4 + 2 món bổ sung để đủ đa dạng). */
const MENU_SEED: Array<{
  key: MenuKey;
  name: string;
  category: 'BEER' | 'FOOD' | 'DRINK';
  unit: string;
  price: number;
  isAvailable: boolean;
}> = [
  { key: 'BIA_HOI', name: 'Bia hơi', category: 'BEER', unit: 'cốc', price: 15000, isAvailable: true },
  { key: 'GA_NUONG', name: 'Gà nướng', category: 'FOOD', unit: 'con', price: 80000, isAvailable: true },
  { key: 'CHAN_GA', name: 'Chân gà', category: 'FOOD', unit: 'đĩa', price: 60000, isAvailable: true },
  { key: 'NUOC_LOC', name: 'Nước lọc', category: 'DRINK', unit: 'chai', price: 0, isAvailable: true },
  { key: 'MON_TAM_HET', name: 'Món tạm hết', category: 'FOOD', unit: 'đĩa', price: 50000, isAvailable: false },
  { key: 'DAU_PHU', name: 'Đậu phụ rán', category: 'FOOD', unit: 'đĩa', price: 40000, isAvailable: true },
  { key: 'TRA_DA', name: 'Trà đá', category: 'DRINK', unit: 'ly', price: 5000, isAvailable: true },
];

/** Xóa toàn bộ dữ liệu và reset IDENTITY. CHỈ dùng cho môi trường phát triển/QA. */
export async function resetDatabase(db: AppDatabase): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to reset database when NODE_ENV=production.');
  }
  await db.execute(sql`
    TRUNCATE TABLE idempotency_keys, payments, order_items, orders, dining_sessions, menu_items, tables
    RESTART IDENTITY CASCADE
  `);
}

export async function seedMenu(db: AppDatabase): Promise<MenuMap> {
  const rows = await db
    .insert(schema.menuItems)
    .values(MENU_SEED.map(({ key: _key, ...rest }) => rest))
    .returning();
  const map = {} as MenuMap;
  MENU_SEED.forEach((seed, index) => {
    map[seed.key] = rows[index]!;
  });
  return map;
}

export async function seedTables(
  db: AppDatabase,
  specs: Array<{ code: string; location: string; capacity: number }>,
): Promise<schema.TableRow[]> {
  return db.insert(schema.tables).values(specs).returning();
}

/** Tạo 1 phiên ăn. CLOSED tự gán closedAt để thỏa CHECK. */
export async function createSession(
  db: AppDatabase,
  tableId: number,
  status: 'OPEN' | 'BILL_REQUESTED' | 'CLOSED',
  guestCount = 4,
): Promise<schema.DiningSessionRow> {
  const [row] = await db
    .insert(schema.diningSessions)
    .values({
      tableId,
      guestCount,
      status,
      closedAt: status === 'CLOSED' ? new Date() : null,
    })
    .returning();
  return row!;
}

/** Tạo 1 Order (lượt gọi) cùng các OrderItem; unit_price_snapshot lấy từ menu tại thời điểm seed. */
export async function createOrder(
  db: AppDatabase,
  menu: MenuMap,
  sessionId: number,
  roundNumber: number,
  items: SeedItem[],
): Promise<void> {
  const [order] = await db
    .insert(schema.orders)
    .values({ sessionId, roundNumber })
    .returning();
  await db.insert(schema.orderItems).values(
    items.map((item) => ({
      orderId: order!.id,
      menuItemId: menu[item.menu].id,
      quantity: item.quantity,
      unitPriceSnapshot: menu[item.menu].price,
      status: item.status,
      rejectReason: item.status === 'REJECTED' ? (item.rejectReason ?? 'Hết món') : null,
    })),
  );
}

/** Tổng tiền phải trả = SUM(quantity × giá snapshot) chỉ trên dòng SERVED (BR-09). */
export function servedTotal(menu: MenuMap, ...orders: SeedItem[][]): number {
  return orders
    .flat()
    .filter((item) => item.status === 'SERVED')
    .reduce((sum, item) => sum + item.quantity * menu[item.menu].price, 0);
}

export async function createPayment(
  db: AppDatabase,
  sessionId: number,
  totalAmount: number,
  method: 'CASH' | 'TRANSFER' = 'CASH',
): Promise<void> {
  await db.insert(schema.payments).values({ sessionId, totalAmount, method });
}

// ---------------------------------------------------------------------------
// Seed demo: dữ liệu dùng chung để chạy thử UI/API (bàn đủ 3 trạng thái dẫn xuất).
// ---------------------------------------------------------------------------
export async function seedDemo(db: AppDatabase): Promise<Record<string, unknown>> {
  const menu = await seedMenu(db);
  const tables = await seedTables(db, [
    { code: 'B01', location: 'Tầng 1', capacity: 4 },
    { code: 'B02', location: 'Tầng 1', capacity: 4 },
    { code: 'B03', location: 'Tầng 1', capacity: 6 },
    { code: 'B04', location: 'Tầng 1', capacity: 6 },
    { code: 'B05', location: 'Tầng 2', capacity: 8 },
    { code: 'B06', location: 'Tầng 2', capacity: 8 },
  ]);
  const [b01, b02, b03, b04] = tables;

  // B01: AVAILABLE nhưng có lịch sử 1 phiên CLOSED đã thanh toán hợp lệ.
  const closed = await createSession(db, b01!.id, 'CLOSED', 3);
  const closedRound: SeedItem[] = [
    { menu: 'BIA_HOI', quantity: 4, status: 'SERVED' },
    { menu: 'DAU_PHU', quantity: 1, status: 'SERVED' },
    { menu: 'CHAN_GA', quantity: 1, status: 'CANCELLED' },
  ];
  await createOrder(db, menu, closed.id, 1, closedRound);
  await createPayment(db, closed.id, servedTotal(menu, closedRound), 'CASH');

  // B02: OCCUPIED — nhiều lượt, nhiều trạng thái dở dang.
  const occupied = await createSession(db, b02!.id, 'OPEN', 4);
  await createOrder(db, menu, occupied.id, 1, [
    { menu: 'BIA_HOI', quantity: 3, status: 'SERVED' },
    { menu: 'GA_NUONG', quantity: 1, status: 'PREPARING' },
    { menu: 'NUOC_LOC', quantity: 2, status: 'READY' },
  ]);
  await createOrder(db, menu, occupied.id, 2, [
    { menu: 'CHAN_GA', quantity: 2, status: 'NEW' },
    { menu: 'DAU_PHU', quantity: 1, status: 'REJECTED', rejectReason: 'Hết đậu phụ' },
  ]);

  // B03: BILLING — BILL_REQUESTED, toàn bộ món đã SERVED/CANCELLED (pending = 0, chưa Payment).
  const billing = await createSession(db, b03!.id, 'BILL_REQUESTED', 5);
  await createOrder(db, menu, billing.id, 1, [
    { menu: 'BIA_HOI', quantity: 6, status: 'SERVED' },
    { menu: 'GA_NUONG', quantity: 1, status: 'SERVED' },
    { menu: 'TRA_DA', quantity: 2, status: 'CANCELLED' },
  ]);

  // B04: OPEN chưa gọi món (đóng không thanh toán được).
  const empty = await createSession(db, b04!.id, 'OPEN', 2);

  return {
    closedSessionId: closed.id,
    occupiedSessionId: occupied.id,
    billingSessionId: billing.id,
    emptySessionId: empty.id,
  };
}

// ---------------------------------------------------------------------------
// Fixture QA (TV5 dùng để viết Billing Tests). Mỗi kịch bản = 1 bàn + 1 phiên riêng.
// Chỉ chứa dữ liệu hợp lệ theo guard; không seed BILL_REQUESTED còn pending,
// CLOSED sai guard hoặc Payment mồ côi.
// ---------------------------------------------------------------------------
export interface QaScenario {
  name: string;
  tableCode: string;
  sessionId: number | null;
  description: string;
  expected: string;
}

export async function seedQaFixtures(db: AppDatabase): Promise<QaScenario[]> {
  const menu = await seedMenu(db);
  const scenarioDefs = [
    'QA01', 'QA02', 'QA03', 'QA04', 'QA05', 'QA06', 'QA07', 'QA08', 'QA09',
  ];
  const tables = await seedTables(
    db,
    scenarioDefs.map((code) => ({ code, location: 'QA', capacity: 8 })),
  );
  const byCode = (code: string) => tables.find((t) => t.code === code)!;
  const scenarios: QaScenario[] = [];
  const add = (s: QaScenario) => scenarios.push(s);

  // QA01 / QA02: OPEN chưa gọi món (A06) — API-11 hợp lệ cho MANAGER và WAITER.
  for (const code of ['QA01', 'QA02']) {
    const s = await createSession(db, byCode(code).id, 'OPEN', 2);
    add({
      name: `empty-open-${code}`,
      tableCode: code,
      sessionId: s.id,
      description: 'OPEN, chưa gọi món (pending=0, served=0)',
      expected: 'API-08 409 SESSION_EMPTY; API-11 200 CLOSED không Payment',
    });
  }

  // QA03: dataset Billing C.4/Q11 — 245.000 giá trị gốc, bill 45.000.
  {
    const r1: SeedItem[] = [
      { menu: 'BIA_HOI', quantity: 3, status: 'SERVED' },
      { menu: 'GA_NUONG', quantity: 1, status: 'REJECTED', rejectReason: 'Hết gà' },
    ];
    const r2: SeedItem[] = [{ menu: 'CHAN_GA', quantity: 2, status: 'CANCELLED' }];
    const s = await createSession(db, byCode('QA03').id, 'OPEN', 4);
    await createOrder(db, menu, s.id, 1, r1);
    await createOrder(db, menu, s.id, 2, r2);
    add({
      name: 'billing-c4-ready-for-bill-request',
      tableCode: 'QA03',
      sessionId: s.id,
      description: 'OPEN; bia SERVED, gà REJECTED, chân gà CANCELLED; giá trị gốc 245.000',
      expected: `API-08 200 → BILL_REQUESTED; grandTotal=${servedTotal(menu, r1, r2)}; Payment=45000 sau API-10`,
    });
  }

  // QA04: toàn bộ NEW, pending > 0.
  {
    const s = await createSession(db, byCode('QA04').id, 'OPEN', 4);
    await createOrder(db, menu, s.id, 1, [
      { menu: 'BIA_HOI', quantity: 3, status: 'NEW' },
      { menu: 'GA_NUONG', quantity: 1, status: 'NEW' },
    ]);
    await createOrder(db, menu, s.id, 2, [{ menu: 'CHAN_GA', quantity: 2, status: 'NEW' }]);
    add({
      name: 'all-new-pending',
      tableCode: 'QA04',
      sessionId: s.id,
      description: 'OPEN; tất cả dòng NEW (giá trị gốc 245.000, servedTotal=0)',
      expected: 'API-08/API-11 409 ITEMS_NOT_SERVED; API-10 409 SESSION_NOT_BILL_REQUESTED',
    });
  }

  // QA05: món 0 đồng đã SERVED.
  {
    const s = await createSession(db, byCode('QA05').id, 'OPEN', 2);
    await createOrder(db, menu, s.id, 1, [{ menu: 'NUOC_LOC', quantity: 2, status: 'SERVED' }]);
    add({
      name: 'zero-price-served',
      tableCode: 'QA05',
      sessionId: s.id,
      description: 'OPEN; chỉ Nước lọc (0đ) SERVED, pending=0',
      expected: 'API-11 409 SESSION_NOT_EMPTY; API-08 200; API-10 201 Payment=0',
    });
  }

  // QA06: BILL_REQUESTED sẵn sàng thanh toán (D06).
  {
    const r1: SeedItem[] = [
      { menu: 'BIA_HOI', quantity: 6, status: 'SERVED' },
      { menu: 'GA_NUONG', quantity: 1, status: 'SERVED' },
    ];
    const s = await createSession(db, byCode('QA06').id, 'BILL_REQUESTED', 4);
    await createOrder(db, menu, s.id, 1, r1);
    add({
      name: 'bill-requested-ready-to-pay',
      tableCode: 'QA06',
      sessionId: s.id,
      description: 'BILL_REQUESTED; pending=0; 6 Bia + 1 Gà = 170.000đ, chưa Payment',
      expected: `API-10 CASH 201 Payment=${servedTotal(menu, r1)} + CLOSED (tạo Payment thật rồi retry cùng key để test replay/conflict)`,
    });
  }

  // QA07: OPEN toàn CANCELLED/REJECTED.
  {
    const s = await createSession(db, byCode('QA07').id, 'OPEN', 3);
    await createOrder(db, menu, s.id, 1, [
      { menu: 'GA_NUONG', quantity: 1, status: 'REJECTED', rejectReason: 'Hết gà' },
      { menu: 'BIA_HOI', quantity: 2, status: 'CANCELLED' },
    ]);
    add({
      name: 'only-cancelled-rejected',
      tableCode: 'QA07',
      sessionId: s.id,
      description: 'OPEN; chỉ CANCELLED/REJECTED (pending=0, served=0)',
      expected: 'API-08 409 SESSION_EMPTY; API-11 200 CLOSED không Payment, giữ lịch sử',
    });
  }

  // QA08: phiên CLOSED đã thanh toán (replay idempotency / PAYMENT_ALREADY_EXISTS).
  {
    const r1: SeedItem[] = [{ menu: 'BIA_HOI', quantity: 3, status: 'SERVED' }];
    const s = await createSession(db, byCode('QA08').id, 'CLOSED', 2);
    await createOrder(db, menu, s.id, 1, r1);
    await createPayment(db, s.id, servedTotal(menu, r1), 'TRANSFER');
    add({
      name: 'closed-with-payment',
      tableCode: 'QA08',
      sessionId: s.id,
      description: 'CLOSED; có 1 Payment PAID (không seed idempotency_keys)',
      expected: 'API-10 → 409 PAYMENT_ALREADY_EXISTS; test replay dùng QA06 tạo Payment thật trước',
    });
  }

  // QA09: bàn AVAILABLE, không có phiên (mở bàn API-02).
  add({
    name: 'available-table',
    tableCode: 'QA09',
    sessionId: null,
    description: 'Bàn trống, không có phiên',
    expected: 'API-02 201 mở phiên; mở lần 2 → 409 SESSION_ALREADY_ACTIVE',
  });

  return scenarios;
}
