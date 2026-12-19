import 'dotenv/config';
import pg from 'pg';

/**
 * Kiểm tra ràng buộc DB bằng cách cố tình chèn dữ liệu sai.
 * KHÔNG phá dữ liệu: mỗi ca chạy trong transaction riêng và luôn ROLLBACK.
 * Chạy: npm run db:verify (cần đã `npm run db:migrate`).
 */

interface Ctx {
  tableId: number;
  sessionId: number;
  menuId: number;
  orderId: number;
}

type Q = (sql: string, params?: unknown[]) => Promise<pg.QueryResult>;

interface Case {
  name: string;
  /** undefined = ca hợp lệ, phải thành công. */
  expect?: { code: string; constraint?: string };
  run: (q: Q, c: Ctx) => Promise<void>;
}

const sqlText = {
  session: (tableId: number, guests: number, status: string, closedAt: string | null) =>
    [
      'INSERT INTO dining_sessions (table_id, guest_count, status, closed_at) VALUES ($1,$2,$3::session_status,$4) RETURNING id',
      [tableId, guests, status, closedAt],
    ] as [string, unknown[]],
};

const cases: Case[] = [
  { name: 'tables.capacity = 0', expect: { code: '23514', constraint: 'tables_capacity_positive' },
    run: async (q) => { await q("INSERT INTO tables (code, location, capacity) VALUES ('X1','L',0)"); } },
  { name: 'tables.code trùng', expect: { code: '23505', constraint: 'tables_code_unique' },
    run: async (q) => {
      await q("INSERT INTO tables (code, location) VALUES ('DUP','L')");
      await q("INSERT INTO tables (code, location) VALUES ('DUP','L')");
    } },
  { name: 'guest_count = 0', expect: { code: '23514', constraint: 'dining_sessions_guest_count_range' },
    run: async (q, c) => { await q(...sqlText.session(c.tableId, 0, 'OPEN', null)); } },
  { name: 'guest_count = 51', expect: { code: '23514', constraint: 'dining_sessions_guest_count_range' },
    run: async (q, c) => { await q(...sqlText.session(c.tableId, 51, 'OPEN', null)); } },
  { name: 'phiên thứ 2 chưa CLOSED trên cùng bàn', expect: { code: '23505', constraint: 'dining_sessions_one_active_per_table_idx' },
    run: async (q, c) => { await q(...sqlText.session(c.tableId, 2, 'BILL_REQUESTED', null)); } },
  { name: 'CLOSED nhưng closed_at NULL', expect: { code: '23514', constraint: 'dining_sessions_closed_at_consistency' },
    run: async (q) => {
      const t = await q("INSERT INTO tables (code, location) VALUES ('C1','L') RETURNING id");
      await q(...sqlText.session(t.rows[0].id, 2, 'CLOSED', null));
    } },
  { name: 'OPEN nhưng closed_at có giá trị', expect: { code: '23514', constraint: 'dining_sessions_closed_at_consistency' },
    run: async (q) => {
      const t = await q("INSERT INTO tables (code, location) VALUES ('C2','L') RETURNING id");
      await q(...sqlText.session(t.rows[0].id, 2, 'OPEN', new Date().toISOString()));
    } },
  { name: 'cho phép mở phiên mới sau khi phiên cũ CLOSED (hợp lệ)',
    run: async (q) => {
      const t = await q("INSERT INTO tables (code, location) VALUES ('OK1','L') RETURNING id");
      await q(...sqlText.session(t.rows[0].id, 2, 'CLOSED', new Date().toISOString()));
      await q(...sqlText.session(t.rows[0].id, 2, 'OPEN', null));
    } },
  { name: 'menu_items.price < 0', expect: { code: '23514', constraint: 'menu_items_price_non_negative' },
    run: async (q) => { await q("INSERT INTO menu_items (name, category, unit, price) VALUES ('x','FOOD','đĩa',-1)"); } },
  { name: 'menu_items.category sai ENUM', expect: { code: '22P02' },
    run: async (q) => { await q("INSERT INTO menu_items (name, category, unit, price) VALUES ('x','SNACK','đĩa',1)"); } },
  { name: 'menu_items giá 0 (hợp lệ)',
    run: async (q) => { await q("INSERT INTO menu_items (name, category, unit, price) VALUES ('Nước lọc','DRINK','chai',0)"); } },
  { name: 'orders.round_number = 0', expect: { code: '23514', constraint: 'orders_round_number_positive' },
    run: async (q, c) => { await q('INSERT INTO orders (session_id, round_number) VALUES ($1, 0)', [c.sessionId]); } },
  { name: 'orders (session, round) trùng', expect: { code: '23505', constraint: 'orders_session_round_unique' },
    run: async (q, c) => { await q('INSERT INTO orders (session_id, round_number) VALUES ($1, 1)', [c.sessionId]); } },
  { name: 'orders.session_id không tồn tại', expect: { code: '23503' },
    run: async (q) => { await q('INSERT INTO orders (session_id, round_number) VALUES (999999, 1)'); } },
  { name: 'order_items.quantity = 0', expect: { code: '23514', constraint: 'order_items_quantity_range' },
    run: async (q, c) => { await q('INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price_snapshot) VALUES ($1,$2,0,1000)', [c.orderId, c.menuId]); } },
  { name: 'order_items.quantity = 100', expect: { code: '23514', constraint: 'order_items_quantity_range' },
    run: async (q, c) => { await q('INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price_snapshot) VALUES ($1,$2,100,1000)', [c.orderId, c.menuId]); } },
  { name: 'order_items.unit_price_snapshot < 0', expect: { code: '23514', constraint: 'order_items_unit_price_non_negative' },
    run: async (q, c) => { await q('INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price_snapshot) VALUES ($1,$2,1,-1)', [c.orderId, c.menuId]); } },
  { name: 'REJECTED thiếu reject_reason', expect: { code: '23514', constraint: 'order_items_reject_reason_required' },
    run: async (q, c) => { await q("INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price_snapshot, status) VALUES ($1,$2,1,1000,'REJECTED')", [c.orderId, c.menuId]); } },
  { name: 'REJECTED với reject_reason toàn khoảng trắng', expect: { code: '23514', constraint: 'order_items_reject_reason_required' },
    run: async (q, c) => { await q("INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price_snapshot, status, reject_reason) VALUES ($1,$2,1,1000,'REJECTED','   ')", [c.orderId, c.menuId]); } },
  { name: 'REJECTED với reject_reason hợp lệ (hợp lệ)',
    run: async (q, c) => { await q("INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price_snapshot, status, reject_reason) VALUES ($1,$2,1,1000,'REJECTED','Hết món')", [c.orderId, c.menuId]); } },
  { name: 'payments.total_amount < 0', expect: { code: '23514', constraint: 'payments_total_amount_non_negative' },
    run: async (q, c) => { await q("INSERT INTO payments (session_id, total_amount, method) VALUES ($1,-1,'CASH')", [c.sessionId]); } },
  { name: 'payments: Payment thứ 2 cho cùng phiên', expect: { code: '23505', constraint: 'payments_session_id_unique' },
    run: async (q, c) => {
      await q("INSERT INTO payments (session_id, total_amount, method) VALUES ($1,0,'CASH')", [c.sessionId]);
      await q("INSERT INTO payments (session_id, total_amount, method) VALUES ($1,0,'TRANSFER')", [c.sessionId]);
    } },
  { name: 'payments.method sai ENUM', expect: { code: '22P02' },
    run: async (q, c) => { await q("INSERT INTO payments (session_id, total_amount, method) VALUES ($1,0,'CARD')", [c.sessionId]); } },
  { name: 'idempotency_keys trùng (route, session, key)', expect: { code: '23505', constraint: 'idempotency_keys_scope_unique' },
    run: async (q, c) => {
      const insert = "INSERT INTO idempotency_keys (route, session_id, idempotency_key, request_hash, status_code, response_body) VALUES ('r',$1,'k','h',201,'{}')";
      await q(insert, [c.sessionId]);
      await q(insert, [c.sessionId]);
    } },
  { name: 'idempotency_key dài 129 ký tự', expect: { code: '22001' },
    run: async (q, c) => {
      await q("INSERT INTO idempotency_keys (route, session_id, idempotency_key, request_hash, status_code, response_body) VALUES ('r',$1,$2,'h',201,'{}')", [c.sessionId, 'k'.repeat(129)]);
    } },
];

async function main(): Promise<void> {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  let failed = 0;

  for (const testCase of cases) {
    await client.query('BEGIN');
    let outcome = 'OK';
    let passed = false;
    try {
      const q: Q = (text, params) => client.query(text, params);
      // Ngữ cảnh hợp lệ nền, chỉ tồn tại trong transaction này.
      const t = await q("INSERT INTO tables (code, location) VALUES ('CTX','L') RETURNING id");
      const s = await q(...sqlText.session(t.rows[0].id, 2, 'OPEN', null));
      const m = await q("INSERT INTO menu_items (name, category, unit, price) VALUES ('ctx','FOOD','đĩa',1000) RETURNING id");
      const o = await q('INSERT INTO orders (session_id, round_number) VALUES ($1, 1) RETURNING id', [s.rows[0].id]);
      const ctx: Ctx = { tableId: t.rows[0].id, sessionId: s.rows[0].id, menuId: m.rows[0].id, orderId: o.rows[0].id };

      await client.query('SAVEPOINT test_case');
      try {
        await testCase.run(q, ctx);
        if (testCase.expect) {
          outcome = `không bị chặn (mong đợi ${testCase.expect.code})`;
        } else {
          passed = true;
        }
      } catch (error) {
        const e = error as { code?: string; constraint?: string; message: string };
        if (testCase.expect && e.code === testCase.expect.code &&
            (!testCase.expect.constraint || e.constraint === testCase.expect.constraint)) {
          passed = true;
          outcome = `bị chặn ${e.code}${e.constraint ? ` (${e.constraint})` : ''}`;
        } else {
          outcome = `lỗi không mong đợi: ${e.code ?? ''} ${e.constraint ?? ''} ${e.message}`;
        }
      }
    } finally {
      await client.query('ROLLBACK');
    }
    if (!passed) failed += 1;
    console.log(`${passed ? 'PASS' : 'FAIL'}  ${testCase.name} → ${outcome}`);
  }

  await client.end();
  console.log(`\n${cases.length - failed}/${cases.length} ca đạt.`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error('Verify failed:', error);
  process.exitCode = 1;
});
