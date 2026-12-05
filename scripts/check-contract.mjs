// Kiểm tra 2 bản contract FE/BE giống hệt nhau. Chạy: node scripts/check-contract.mjs
import { readFileSync } from 'node:fs';
const norm = (s) => s.replace(/from '\.\.\/domain\/contract'|from '\.\/contract'/g, "from 'CONTRACT'");
const pairs = [
  ['frontend/src/domain/contract.ts', 'backend/src/domain/contract.ts'],
  ['frontend/src/types/dto.ts', 'backend/src/domain/dto.ts'],
];
let ok = true;
for (const [a, b] of pairs) {
  const same = norm(readFileSync(a, 'utf8')) === norm(readFileSync(b, 'utf8'));
  console.log(`${same ? '✓' : '✗'} ${a} ↔ ${b}`);
  ok &&= same;
}
if (!ok) { console.error('Contract FE/BE bị lệch — copy lại và ghi CR.'); process.exit(1); }
