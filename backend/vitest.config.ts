import { defineConfig } from 'vitest/config';

/**
 * Test tích hợp TRUNCATE toàn bộ dữ liệu, nên chỉ chạy khi DATABASE_URL được truyền tường minh từ shell/CI.
 * Đặt giá trị rỗng để `dotenv/config` không tự nạp DB demo từ backend/.env (dotenv không ghi đè biến đã có).
 */
export default defineConfig({
  test: { env: { DATABASE_URL: process.env.DATABASE_URL ?? '' } },
});
