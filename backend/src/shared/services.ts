/**
 * Hợp đồng tầng service hợp nhất từ 4 business modules và bản giữ chỗ 501.
 * TV4 hiện thực từng module bằng PostgreSQL + Drizzle ORM trên feature branch tương ứng.
 */
import type { BillingService } from '../modules/billing/routes.js';
import type { OrderingService } from '../modules/ordering/routes.js';
import type { ServiceModuleService } from '../modules/service/routes.js';
import type { TablesService } from '../modules/tables/routes.js';
import { AppError } from './http.js';

export interface Services
  extends TablesService,
    OrderingService,
    ServiceModuleService,
    BillingService {}

const todo = (name: string) => async (): Promise<never> => {
  throw new AppError('NOT_IMPLEMENTED', `${name}: chưa hiện thực backend thật`);
};

export const notImplementedServices: Services = {
  listTables: todo('listTables'),
  openSession: todo('openSession'),
  getSessionDetail: todo('getSessionDetail'),
  listMenuItems: todo('listMenuItems'),
  createOrder: todo('createOrder'),
  listKitchenItems: todo('listKitchenItems'),
  updateOrderItemStatus: todo('updateOrderItemStatus'),
  requestBill: todo('requestBill'),
  getBill: todo('getBill'),
  pay: todo('pay'),
  closeEmpty: todo('closeEmpty'),
};
