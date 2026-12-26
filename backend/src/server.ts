import 'dotenv/config';
import { createApp } from './app.js';
import { createDbServices, notImplementedServices, type Services } from './shared/services.js';

// TECH-06: lắng nghe 0.0.0.0 để điện thoại cùng Wi-Fi truy cập được
const port = Number(process.env.PORT ?? 3000);

let services: Services;
if (process.env.DATABASE_URL) {
  services = await createDbServices();
} else {
  // Không giả lập thành công (AGENTS.md §6): thiếu DB thì mọi API nghiệp vụ trả 501 rõ ràng
  console.warn('⚠ Chưa có DATABASE_URL (backend/.env) → các API trả 501 NOT_IMPLEMENTED.');
  services = notImplementedServices;
}

createApp(services).listen(port, '0.0.0.0', () => {
  console.log(`API chạy tại http://0.0.0.0:${port}/api/v1 (${process.env.DATABASE_URL ? 'PostgreSQL' : 'không có DB'})`);
});
