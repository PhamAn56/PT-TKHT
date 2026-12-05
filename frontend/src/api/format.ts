import type { ErrorCode } from '../domain/contract';
import { ApiError } from './http';

/** 135000 → "135.000 ₫" */
export function formatVND(n: number): string {
  return `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ₫`;
}

/** Thông điệp ngắn gọn cho toast trên Mobile/Desktop; ưu tiên message từ server */
const FALLBACK: Partial<Record<ErrorCode | 'NETWORK_ERROR', string>> = {
  SESSION_ALREADY_ACTIVE: 'Bàn này đã có người mở, đang tải lại sơ đồ bàn…',
  ITEMS_NOT_SERVED: 'Còn món chưa mang ra hoặc chưa hủy',
  INVALID_STATUS_TRANSITION: 'Trạng thái món đã thay đổi, vui lòng tải lại',
  PAYMENT_ALREADY_EXISTS: 'Phiên này đã được thanh toán',
  NETWORK_ERROR: 'Mất kết nối tới máy chủ',
};

export function errorMessageVI(e: unknown): string {
  if (e instanceof ApiError) return e.message || FALLBACK[e.code as ErrorCode] || 'Có lỗi xảy ra';
  return 'Có lỗi xảy ra';
}
