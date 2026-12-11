import { closeDb, getDb } from './index.js';
import { resetDatabase, seedDemo, seedQaFixtures } from './seed-data.js';

/**
 * Cách dùng (trong backend/):
 *   npm run db:seed      → reset + dữ liệu demo (bàn AVAILABLE/OCCUPIED/BILLING + thực đơn)
 *   npm run db:seed:qa   → reset + fixture QA reset được cho TV5 (Billing Tests)
 * CẢNH BÁO: cả hai lệnh XÓA TOÀN BỘ dữ liệu hiện có trong database.
 */
async function main(): Promise<void> {
  const mode = process.argv.includes('--qa') ? 'qa' : 'demo';
  const db = getDb();

  await resetDatabase(db);

  if (mode === 'qa') {
    const scenarios = await seedQaFixtures(db);
    console.log('QA fixtures seeded:');
    console.table(scenarios);
  } else {
    const summary = await seedDemo(db);
    console.log('Demo data seeded:', summary);
  }
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
