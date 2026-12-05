import { createApp } from './app.js';
import { notImplementedServices } from './services/notImplemented.js';

// TECH-06: lắng nghe 0.0.0.0 để điện thoại cùng Wi-Fi truy cập được
const port = Number(process.env.PORT ?? 3000);
createApp(notImplementedServices).listen(port, '0.0.0.0', () => {
  console.log(`API chạy tại http://0.0.0.0:${port}/api/v1`);
});
