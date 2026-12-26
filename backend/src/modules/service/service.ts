/**
 * MODULE 03 — service · Business Service (owner: TV3 — Huy · reviewer: TV4 — Việt)
 * API-06, API-07 · UC-03, UC-04, UC-05
 */
import { withSessionLock, type AppDatabase } from '../../db/index.js';
import { checkOrderItemTransition } from '../../shared/contract.js';
import { toIsoDateTime } from '../../shared/datetime.js';
import type { KitchenItemDto } from '../../shared/dto.js';
import { AppError } from '../../shared/http.js';
import { toOrderItemDto } from '../../shared/mappers.js';
import {
  findItemById,
  findKitchenItems,
  lockItem,
  updateItemStatus,
} from '../../shared/repository-common.js';
import type { ServiceModuleService } from './routes.js';

export function createServiceModuleService(db: AppDatabase): ServiceModuleService {
  return {
    // API-06 — sắp orderedAt ASC, id ASC
    async listKitchenItems(statuses): Promise<KitchenItemDto[]> {
      const rows = await findKitchenItems(db, statuses);
      return rows.map((r) => ({
        ...toOrderItemDto(r),
        sessionId: r.sessionId,
        tableCode: r.tableCode,
        roundNumber: r.roundNumber,
        category: r.category,
        orderedAt: toIsoDateTime(r.orderedAt),
      }));
    },

    // API-07 — thứ tự: 404 → OPEN → transition → role (CONTRACT §12 bước 7)
    async updateOrderItemStatus(itemId, role, body) {
      const found = await findItemById(db, itemId);
      if (!found) throw new AppError('ORDER_ITEM_NOT_FOUND', `Không tìm thấy món #${itemId}`);

      // Khóa phiên trước, rồi mới khóa dòng món (thứ tự khóa §15 — tránh deadlock)
      return withSessionLock(found.sessionId, async (tx, session) => {
        const item = await lockItem(tx, itemId);
        if (!session || !item) throw new AppError('ORDER_ITEM_NOT_FOUND', `Không tìm thấy món #${itemId}`);
        if (session.status !== 'OPEN') {
          throw new AppError('SESSION_NOT_OPEN', 'Phiên không còn OPEN, không cập nhật trạng thái món');
        }
        const check = checkOrderItemTransition(item.status, body.status, role);
        if (check === 'INVALID_STATUS_TRANSITION') {
          throw new AppError(check, `Không thể chuyển ${item.status} → ${body.status}`);
        }
        if (check === 'FORBIDDEN_ROLE') {
          throw new AppError(check, `Vai trò ${role} không được chuyển ${item.status} → ${body.status}`);
        }
        // REJECTED giữ lý do; trạng thái khác xóa lý do. Không đổi MenuItem.isAvailable (CONTRACT §7).
        await updateItemStatus(tx, itemId, body.status, body.status === 'REJECTED' ? body.rejectReason!.trim() : null);
        const updated = await findItemById(tx, itemId);
        return toOrderItemDto(updated!);
      });
    },
  };
}
