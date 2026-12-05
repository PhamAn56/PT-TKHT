/** Zod schema request body — khớp docs/api-contract.md và src/domain/dto.ts */
import { z } from 'zod';
import { ORDER_ITEM_STATUSES, PAYMENT_METHODS } from '../domain/contract.js';

const optNote = z.string().trim().max(200).optional();

export const OpenSessionSchema = z.object({
  guestCount: z.number().int().min(1).max(50),
  note: optNote,
});

export const CreateOrderSchema = z.object({
  note: optNote,
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(99), // BR-05
        note: optNote,
      }),
    )
    .min(1)
    .max(30),
});

export const UpdateOrderItemStatusSchema = z
  .object({
    status: z.enum(ORDER_ITEM_STATUSES),
    rejectReason: z.string().trim().min(1).max(200).optional(),
  })
  .refine((b) => b.status !== 'REJECTED' || !!b.rejectReason, {
    message: 'Báo hết món phải có rejectReason',
    path: ['rejectReason'],
  });

export const CreatePaymentSchema = z.object({ method: z.enum(PAYMENT_METHODS) });

export const KitchenQuerySchema = z
  .string()
  .default('NEW,PREPARING,READY')
  .transform((s) => s.split(',').map((x) => x.trim()))
  .pipe(z.array(z.enum(ORDER_ITEM_STATUSES)).min(1));
