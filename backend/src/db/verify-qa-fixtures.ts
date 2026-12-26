import 'dotenv/config';
import pg from 'pg';

/**
 * D-04 (INT-09) · Xác minh toàn bộ 9 fixture QA (QA01..QA09) NGAY SAU `npm run db:seed:qa`
 * (trước khi `db:seed` demo xóa dữ liệu QA) và xuất manifest thực tế cho TV5 (Đức Anh).
 * Chỉ đọc (SELECT), không thay đổi dữ liệu.
 */

interface FixtureCheck {
  tableCode: string;
  sessionId: number | null;
  status: string | null;
  grossTotal: number;
  servedTotal: number;
  pendingLines: number;
  servedLines: number;
  paymentCount: number;
  paymentTotal: number | null;
  idempotencyCount: number;
  verdict: 'PASS' | 'FAIL';
  note: string;
}

function assertEqual(actual: unknown, expected: unknown, label: string, errors: string[]): void {
  if (actual !== expected) {
    errors.push(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set.');
  }
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const expectedCodes = ['QA01', 'QA02', 'QA03', 'QA04', 'QA05', 'QA06', 'QA07', 'QA08', 'QA09'];
    const { rows: tableRows } = await client.query<{ id: number; code: string }>(
      `SELECT id, code FROM tables WHERE code = ANY($1) ORDER BY code ASC`,
      [expectedCodes],
    );

    if (tableRows.length !== expectedCodes.length) {
      throw new Error(
        `Thiếu bàn QA01..QA09 (tìm thấy ${tableRows.length}/9). Hãy chạy "npm run db:seed:qa" ngay trước khi chạy "npm run db:verify:qa".`,
      );
    }

    const menuRes = await client.query<{
      total: number;
      unavailable: number;
      zero_price: number;
    }>(`
      SELECT
        count(*)::int AS total,
        count(*) FILTER (WHERE is_available = false)::int AS unavailable,
        count(*) FILTER (WHERE price = 0)::int AS zero_price
      FROM menu_items
    `);
    const menuStats = menuRes.rows[0]!;
    if (menuStats.total < 5 || menuStats.unavailable < 1 || menuStats.zero_price < 1) {
      throw new Error(`Menu seed không đủ điều kiện: ${JSON.stringify(menuStats)}`);
    }

    const checks: FixtureCheck[] = [];
    let failedCount = 0;

    for (const t of tableRows) {
      const sessRes = await client.query<{ id: number; status: string }>(
        `SELECT id, status FROM dining_sessions WHERE table_id = $1 ORDER BY id DESC LIMIT 1`,
        [t.id],
      );
      const sess = sessRes.rows[0] ?? null;
      const sid = sess?.id ?? null;

      let grossTotal = 0;
      let servedTotal = 0;
      let pendingLines = 0;
      let servedLines = 0;
      let paymentCount = 0;
      let paymentTotal: number | null = null;
      let idempotencyCount = 0;

      if (sid != null) {
        const itemStats = (
          await client.query<{
            gross: string;
            served: string;
            pending_lines: number;
            served_lines: number;
          }>(
            `SELECT
              coalesce(sum(oi.quantity::bigint * oi.unit_price_snapshot::bigint), 0)::text AS gross,
              coalesce(sum(CASE WHEN oi.status = 'SERVED' THEN oi.quantity::bigint * oi.unit_price_snapshot::bigint ELSE 0 END), 0)::text AS served,
              count(*) FILTER (WHERE oi.status IN ('NEW','PREPARING','READY'))::int AS pending_lines,
              count(*) FILTER (WHERE oi.status = 'SERVED')::int AS served_lines
            FROM order_items oi
            JOIN orders o ON o.id = oi.order_id
            WHERE o.session_id = $1`,
            [sid],
          )
        ).rows[0]!;

        grossTotal = Number(itemStats.gross);
        servedTotal = Number(itemStats.served);
        pendingLines = itemStats.pending_lines;
        servedLines = itemStats.served_lines;

        const payStats = (
          await client.query<{ n: number; amt: number | null }>(
            `SELECT count(*)::int AS n, max(total_amount)::int AS amt FROM payments WHERE session_id = $1`,
            [sid],
          )
        ).rows[0]!;
        paymentCount = payStats.n;
        paymentTotal = payStats.amt;

        idempotencyCount = (
          await client.query<{ n: number }>(`SELECT count(*)::int AS n FROM idempotency_keys WHERE session_id = $1`, [sid])
        ).rows[0]!.n;
      }

      const errors: string[] = [];
      switch (t.code) {
        case 'QA01':
        case 'QA02':
          assertEqual(sess?.status, 'OPEN', 'status', errors);
          assertEqual(grossTotal, 0, 'grossTotal', errors);
          assertEqual(pendingLines, 0, 'pendingLines', errors);
          assertEqual(servedLines, 0, 'servedLines', errors);
          assertEqual(paymentCount, 0, 'paymentCount', errors);
          break;
        case 'QA03':
          assertEqual(sess?.status, 'OPEN', 'status', errors);
          assertEqual(grossTotal, 245000, 'grossTotal', errors);
          assertEqual(servedTotal, 45000, 'servedTotal', errors);
          assertEqual(pendingLines, 0, 'pendingLines', errors);
          assertEqual(servedLines, 1, 'servedLines', errors);
          assertEqual(paymentCount, 0, 'paymentCount', errors);
          break;
        case 'QA04':
          assertEqual(sess?.status, 'OPEN', 'status', errors);
          assertEqual(grossTotal, 245000, 'grossTotal', errors);
          assertEqual(servedTotal, 0, 'servedTotal', errors);
          assertEqual(pendingLines, 3, 'pendingLines', errors);
          assertEqual(servedLines, 0, 'servedLines', errors);
          break;
        case 'QA05':
          assertEqual(sess?.status, 'OPEN', 'status', errors);
          assertEqual(grossTotal, 0, 'grossTotal', errors);
          assertEqual(servedTotal, 0, 'servedTotal', errors);
          assertEqual(pendingLines, 0, 'pendingLines', errors);
          assertEqual(servedLines, 1, 'servedLines (0đ SERVED)', errors);
          break;
        case 'QA06':
          assertEqual(sess?.status, 'BILL_REQUESTED', 'status', errors);
          assertEqual(servedTotal, 170000, 'servedTotal', errors);
          assertEqual(pendingLines, 0, 'pendingLines', errors);
          assertEqual(paymentCount, 0, 'paymentCount', errors);
          break;
        case 'QA07':
          assertEqual(sess?.status, 'OPEN', 'status', errors);
          assertEqual(servedTotal, 0, 'servedTotal', errors);
          assertEqual(pendingLines, 0, 'pendingLines', errors);
          assertEqual(servedLines, 0, 'servedLines', errors);
          assertEqual(paymentCount, 0, 'paymentCount', errors);
          break;
        case 'QA08':
          assertEqual(sess?.status, 'CLOSED', 'status', errors);
          assertEqual(paymentCount, 1, 'paymentCount', errors);
          assertEqual(paymentTotal, 45000, 'paymentTotal', errors);
          assertEqual(idempotencyCount, 0, 'idempotencyCount (no seeded replay)', errors);
          break;
        case 'QA09':
          assertEqual(sid, null, 'sessionId (available table)', errors);
          break;
      }

      const verdict = errors.length === 0 ? 'PASS' : 'FAIL';
      if (verdict === 'FAIL') failedCount += 1;
      checks.push({
        tableCode: t.code,
        sessionId: sid,
        status: sess?.status ?? null,
        grossTotal,
        servedTotal,
        pendingLines,
        servedLines,
        paymentCount,
        paymentTotal,
        idempotencyCount,
        verdict,
        note: errors.length ? errors.join('; ') : 'OK',
      });
    }

    console.table(checks);
    console.log(`\nQA Fixtures verified: ${checks.length - failedCount}/${checks.length} PASS (menu: ${menuStats.total} items, ${menuStats.unavailable} unavailable, ${menuStats.zero_price} zero-price).`);
    if (failedCount > 0) process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('QA fixture verification failed:', err);
  process.exitCode = 1;
});
