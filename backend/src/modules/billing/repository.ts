/**
 * MODULE 04 — billing · Repository / Data Access (owner: TV4 — Việt · reviewer: TV3 — Huy)
 */
import type { AppTransaction } from '../../db/index.js';
import { schema } from '../../db/index.js';
import type { PaymentMethod } from '../../shared/contract.js';

const { payments } = schema;

/** INSERT Payment PAID — UNIQUE(session_id) `payments_session_id_unique` chặn thanh toán trùng */
export async function insertPayment(
  tx: AppTransaction,
  input: { sessionId: number; totalAmount: number; method: PaymentMethod },
) {
  const [row] = await tx
    .insert(payments)
    .values({ ...input, status: 'PAID' })
    .returning();
  return row;
}
