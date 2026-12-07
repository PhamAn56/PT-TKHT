import type { MenuCategory } from '../shared/contract';

/** Seed dùng chung cho mock FE và tham chiếu seed DB. Tiền: số nguyên VND. */
export const SEED_TABLES: { id: number; code: string; location: string; capacity: number }[] = [
  { id: 1, code: 'B01', location: 'Tầng 1 - Trong nhà', capacity: 4 },
  { id: 2, code: 'B02', location: 'Tầng 1 - Trong nhà', capacity: 4 },
  { id: 3, code: 'B03', location: 'Tầng 1 - Trong nhà', capacity: 6 },
  { id: 4, code: 'B04', location: 'Tầng 1 - Trong nhà', capacity: 6 },
  { id: 5, code: 'B05', location: 'Vỉa hè', capacity: 4 },
  { id: 6, code: 'B06', location: 'Vỉa hè', capacity: 4 },
  { id: 7, code: 'B07', location: 'Vỉa hè', capacity: 8 },
  { id: 8, code: 'B08', location: 'Tầng 2', capacity: 8 },
  { id: 9, code: 'B09', location: 'Tầng 2', capacity: 10 },
  { id: 10, code: 'B10', location: 'Tầng 2', capacity: 12 },
];

export const SEED_MENU: {
  id: number;
  name: string;
  category: MenuCategory;
  unit: string;
  price: number;
  isAvailable: boolean;
}[] = [
  { id: 1, name: 'Bia hơi Hà Nội', category: 'BEER', unit: 'cốc', price: 15000, isAvailable: true },
  { id: 2, name: 'Bia hơi tháp 3L', category: 'BEER', unit: 'tháp', price: 120000, isAvailable: true },
  { id: 3, name: 'Bia Hà Nội chai', category: 'BEER', unit: 'chai', price: 20000, isAvailable: true },
  { id: 4, name: 'Bia Tiger lon', category: 'BEER', unit: 'lon', price: 25000, isAvailable: true },
  { id: 5, name: 'Lạc luộc', category: 'FOOD', unit: 'đĩa', price: 25000, isAvailable: true },
  { id: 6, name: 'Nem chua rán', category: 'FOOD', unit: 'đĩa', price: 60000, isAvailable: true },
  { id: 7, name: 'Đậu phụ rán', category: 'FOOD', unit: 'đĩa', price: 40000, isAvailable: true },
  { id: 8, name: 'Chân gà nướng', category: 'FOOD', unit: 'đĩa', price: 90000, isAvailable: true },
  { id: 9, name: 'Mực một nắng nướng', category: 'FOOD', unit: 'đĩa', price: 180000, isAvailable: true },
  { id: 10, name: 'Khoai tây chiên', category: 'FOOD', unit: 'đĩa', price: 45000, isAvailable: false },
  { id: 11, name: 'Nước ngọt', category: 'DRINK', unit: 'lon', price: 15000, isAvailable: true },
  { id: 12, name: 'Trà đá', category: 'DRINK', unit: 'cốc', price: 5000, isAvailable: true },
  { id: 13, name: 'Nước lọc', category: 'DRINK', unit: 'cốc', price: 0, isAvailable: true },
];

/** Tài khoản demo (TECH-05: chọn tài khoản, không đăng nhập thật) */
export const DEMO_ACCOUNTS = [
  { id: 'waiter-1', name: 'Chạy bàn Minh', role: 'WAITER' as const, home: '/m/tables' },
  { id: 'waiter-2', name: 'Chạy bàn Lan', role: 'WAITER' as const, home: '/m/tables' },
  { id: 'manager-1', name: 'Quản lý Hùng', role: 'MANAGER' as const, home: '/admin/tables' },
];
