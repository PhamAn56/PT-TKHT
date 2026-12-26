import type { AnyErrorCode } from '../contract';
import { ApiError } from './http';

/** 135000 → "135.000 ₫" */
export function formatVND(n: number): string {
  return `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ₫`;
}

/** Thông điệp ngắn gọn cho toast trên Mobile/Desktop; ưu tiên message từ server */
const FALLBACK: Partial<Record<AnyErrorCode, string>> = {
  SESSION_ALREADY_ACTIVE: 'Bàn này đã có người mở, đang tải lại sơ đồ bàn…',
  ITEMS_NOT_SERVED: 'Còn món chưa mang ra hoặc chưa hủy',
  INVALID_STATUS_TRANSITION: 'Trạng thái món đã thay đổi, vui lòng tải lại',
  PAYMENT_ALREADY_EXISTS: 'Phiên này đã được thanh toán',
  NETWORK_ERROR: 'Mất kết nối tới máy chủ',
  REQUEST_TIMEOUT: 'Máy chủ phản hồi quá lâu',
  SERVICE_UNAVAILABLE: 'Máy chủ hoặc cơ sở dữ liệu tạm thời không sẵn sàng',
  INTERNAL_ERROR: 'Lỗi máy chủ',
};

/** Thông điệp ngắn cho người dùng; ưu tiên message từ máy chủ */
export function errorMessageVI(e: unknown): string {
  if (!(e instanceof ApiError)) return 'Có lỗi xảy ra';
  return e.message || FALLBACK[e.code] || 'Có lỗi xảy ra';
}
