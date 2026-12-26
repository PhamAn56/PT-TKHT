/**
 * MODULE 02 — ordering · Business Service (owner: TV3 — Huy · reviewer: TV4 — Việt)
 * API-03, API-04 · UC-02
 *
 * Thứ tự lỗi API-04 (C05 — chốt theo CONTRACT §12 + §15, bước 1–4 nằm ở middleware/Zod của routes.ts):
 *   5. replay / IDEMPOTENCY_KEY_CONFLICT   (sau khi khóa phiên)
 *   6. 404 SESSION_NOT_FOUND → 404 MENU_ITEM_NOT_FOUND (món đầu tiên không tồn tại theo thứ tự payload)
 *   7. 409 SESSION_NOT_OPEN → 409 MENU_ITEM_UNAVAILABLE → 400 VALIDATION_ERROR (tràn INT32, cần đọc DB nên kiểm sau khóa)
 */
import { withSessionLock, type AppDatabase } from '../../db/index.js';
import { MAX_INT32 } from '../../shared/contract.js';
import { toIsoDateTime } from '../../shared/datetime.js';
import type { MenuItemDto, OrderDto } from '../../shared/dto.js';
import { AppError } from '../../shared/http.js';
import { IDEMPOTENT_ROUTES, findReplay, idempotencyScope, saveReplay } from '../../shared/idempotent.js';
import { noteOrNull, toOrderItemDto } from '../../shared/mappers.js';
import { findItemsByOrder } from '../../shared/repository-common.js';
import {
  findAllMenuItems,
  findMaxRoundNumber,
  findMenuItemsByIds,
  insertOrder,
  insertOrderItems,
  sumHistoricalLineValue,
} from './repository.js';
import type { OrderingService } from './routes.js';

export function createOrderingService(db: AppDatabase): OrderingService {
  return {
    // API-03 (gồm cả món isAvailable = false)
    async listMenuItems(): Promise<MenuItemDto[]> {
      const rows = await findAllMenuItems(db);
      return rows.map((m) => ({
        id: m.id,
        name: m.name,
        category: m.category,
        unit: m.unit,
        price: m.price,
        isAvailable: m.isAvailable,
      }));
    },

    // API-04
    async createOrder(sessionId, body, key): Promise<OrderDto> {
      const scope = idempotencyScope(IDEMPOTENT_ROUTES.createOrder, sessionId, key, body);
      return withSessionLock(sessionId, async (tx, session) => {
        const replay = await findReplay<OrderDto>(tx, scope);
        if (replay) return replay;
        if (!session) throw new AppError('SESSION_NOT_FOUND', `Không tìm thấy phiên #${sessionId}`);

        const ids = [...new Set(body.items.map((i) => i.menuItemId))];
        const menu = new Map((await findMenuItemsByIds(tx, ids)).map((m) => [m.id, m]));
        const missing = body.items.find((i) => !menu.has(i.menuItemId));
        if (missing) throw new AppError('MENU_ITEM_NOT_FOUND', `Không tìm thấy món #${missing.menuItemId}`);

        if (session.status !== 'OPEN') {
          throw new AppError('SESSION_NOT_OPEN', 'Phiên không ở trạng thái OPEN, không nhận Order mới');
        }
        const unavailable = body.items.map((i) => menu.get(i.menuItemId)!).find((m) => !m.isAvailable);
        if (unavailable) throw new AppError('MENU_ITEM_UNAVAILABLE', `Món "${unavailable.name}" đang tạm hết`);

        const newValue = body.items.reduce((s, i) => s + i.quantity * menu.get(i.menuItemId)!.price, 0);
        const history = await sumHistoricalLineValue(tx, sessionId);
        if (history + newValue > MAX_INT32) {
          throw new AppError('VALIDATION_ERROR', 'Tổng giá trị phiên vượt giới hạn 2.147.483.647 VND');
        }

        const roundNumber = (await findMaxRoundNumber(tx, sessionId)) + 1;
        const order = await insertOrder(tx, { sessionId, roundNumber, note: noteOrNull(body.note) });
        await insertOrderItems(
          tx,
          body.items.map((i) => ({
            orderId: order.id,
            menuItemId: i.menuItemId,
            quantity: i.quantity,
            unitPriceSnapshot: menu.get(i.menuItemId)!.price, // snapshot giá tại thời điểm gọi (BR-05)
            note: noteOrNull(i.note),
          })),
        );
        const items = await findItemsByOrder(tx, order.id);
        const dto: OrderDto = {
          id: order.id,
          sessionId,
          roundNumber,
          createdAt: toIsoDateTime(order.createdAt),
          note: order.note ?? null,
          items: items.map(toOrderItemDto),
        };
        await saveReplay(tx, scope, dto);
        return dto;
      });
    },
  };
}
