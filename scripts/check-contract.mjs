// Kiểm tra 2 bản contract & DTO dùng chung FE/BE giống hệt nhau.
// Chạy từ root: node scripts/check-contract.mjs
import { readFileSync } from 'node:fs';

const norm = (s) => s.replace(/\r\n/g, '\n');
const pairs = [
  ['frontend/src/shared/contract.ts', 'backend/src/shared/contract.ts'],
  ['frontend/src/shared/dto.ts', 'backend/src/shared/dto.ts'],
];

let ok = true;
for (const [a, b] of pairs) {
  const same = norm(readFileSync(a, 'utf8')) === norm(readFileSync(b, 'utf8'));
  console.log(`${same ? '✓' : '✗'} ${a} ↔ ${b}`);
  ok &&= same;
}

if (!ok) {
  console.error('Contract FE/BE bị lệch — đồng bộ lại và cập nhật CHANGELOG.md nếu có CR.');
  process.exit(1);
}
