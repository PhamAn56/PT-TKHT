/**
 * Mapper row DB → DTO hợp đồng (owner: TV3). Mọi thời gian đi qua toIsoDateTime (+07:00, C12),
 * mọi tiền tính bằng công thức trong shared/contract.ts (CONTRACT §13).
 */
import type { schema } from '../db/index.js';
import { lineTotal } from './contract.js';
import { toIsoDateTime, toIsoDateTimeOrNull } from './datetime.js';
import type { DiningSessionDto, OrderItemDto, PaymentDto } from './dto.js';
import type { ItemRecord } from './repository-common.js';

type SessionRow = typeof schema.diningSessions.$inferSelect;
type PaymentRow = typeof schema.payments.$inferSelect;

export function toSessionDto(s: SessionRow): DiningSessionDto {
  return {
    id: s.id,
    tableId: s.tableId,
    guestCount: s.guestCount,
    status: s.status,
    openedAt: toIsoDateTime(s.openedAt),
    closedAt: toIsoDateTimeOrNull(s.closedAt),
    note: s.note ?? null,
  };
}

export function toOrderItemDto(i: ItemRecord): OrderItemDto {
  return {
    id: i.id,
    orderId: i.orderId,
    menuItemId: i.menuItemId,
    menuItemName: i.menuItemName,
    quantity: i.quantity,
    unitPrice: i.unitPrice,
    lineTotal: lineTotal(i), // giá trị gốc cho mọi trạng thái (§13)
    status: i.status,
    rejectReason: i.rejectReason ?? null,
    note: i.note ?? null,
    updatedAt: toIsoDateTime(i.updatedAt),
  };
}

export function toPaymentDto(p: PaymentRow): PaymentDto {
  return {
    id: p.id,
    sessionId: p.sessionId,
    totalAmount: p.totalAmount,
    method: p.method,
    paidAt: toIsoDateTime(p.paidAt),
    status: p.status,
  };
}

/** Chuỗi rỗng sau trim → null (note là tùy chọn, CONTRACT §11) */
export function noteOrNull(note: string | undefined | null): string | null {
  const t = note?.trim();
  return t ? t : null;
}
