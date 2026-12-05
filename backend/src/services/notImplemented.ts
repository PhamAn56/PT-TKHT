/** Bản giữ chỗ: mọi service trả 501 cho tới khi TV4 hiện thực bằng PostgreSQL. */
import { AppError } from '../middleware/http.js';
import type { Services } from './types.js';

const todo = (name: string) => async (): Promise<never> => {
  throw new AppError('NOT_IMPLEMENTED', `${name}: TV4 chưa hiện thực`);
};

export const notImplementedServices: Services = {
  listTables: todo('listTables'),
  openSession: todo('openSession'),
  listMenuItems: todo('listMenuItems'),
  createOrder: todo('createOrder'),
  getSessionDetail: todo('getSessionDetail'),
  listKitchenItems: todo('listKitchenItems'),
  updateOrderItemStatus: todo('updateOrderItemStatus'),
  requestBill: todo('requestBill'),
  getBill: todo('getBill'),
  pay: todo('pay'),
  closeEmpty: todo('closeEmpty'),
};
