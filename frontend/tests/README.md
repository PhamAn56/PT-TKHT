# Kiểm thử Frontend tuần 4

Chạy trong thư mục `frontend` sau `npm ci`. Các tệp trong `tests` chỉ phục vụ review. Bản chạy với Backend thật dùng `npm run dev`, mặc định gọi `/api/v1` qua Vite proxy đến cổng 3000. Nếu cần tách máy chủ, cấu hình VITE_API_BASE_URL và giữ VITE_USE_MOCK=false.

## Kiểm tra tự động

```sh
npm run typecheck
npm test
npm run build
```

Chạy thêm `node scripts/check-contract.mjs` từ thư mục gốc repo. Hai bộ test trình duyệt dưới đây dùng Python 3 và Playwright. Cài bằng `python -m pip install playwright` rồi `python -m playwright install chromium`. Có thể đặt biến CHROMIUM trỏ đến trình duyệt sẵn có.

## Ba bản HTML chạy riêng

```sh
node tests/review.mjs review
node tests/review.mjs review-test --test
python tests/ui.py review-test screenshots
```

Bản HTML dùng HashRouter để mở trực tiếp từ ổ đĩa. Dữ liệu từ MockServer của nhóm, tạo qua các hàm xử lý API. Chỉ bản `--test` mới có móc giả lập lỗi. Mỗi file có trạng thái riêng. Đổi tài khoản ngay trên cùng trang để kiểm tra các vai trò. Mở lại file từ đầu để tạo mới dữ liệu. Test mô phỏng 409 nhằm kiểm tra ứng xử giao diện. Kiểm thử đồng thời tại PostgreSQL phải chạy riêng.

## Hai cửa sổ dùng chung dữ liệu

```sh
node tests/lan.mjs review-lan
node review-lan/server.mjs
```

Từ cửa sổ lệnh thứ hai, chạy `python tests/flow.py` khi server còn trống. Script mở hai trang Chromium, đi từ mở bàn B04 đến đóng phiên. Nó ngắt một phản hồi sau khi mock HTTP đã trả 201 rồi so sánh key và body khi gửi lại. Khởi động lại server trước mỗi lượt test. Máy chủ này chạy bản build của Frontend cùng bộ xử lý mock trong bộ nhớ. Dữ liệu mất khi dừng server. Khi review thủ công trên mạng nội bộ tin cậy, có thể dùng `node review-lan/server.mjs 0.0.0.0` rồi truy cập cổng 4175 trên máy chạy server.

## Phạm vi review

- UC-01 dùng API-01, 02, 05. WAITER mở bàn, MANAGER theo dõi. Sau lỗi mở bàn phải tải lại sơ đồ.
- UC-02 dùng API-03, 04, 05. Mỗi lượt gọi có một key, mất phản hồi giữ nguyên yêu cầu. Giỏ và yêu cầu chưa rõ kết quả được lưu theo phiên trong sessionStorage của tab khi trình duyệt cho phép.
- UC-04 dùng API-06, 07. MANAGER chế biến và báo hết. WAITER xác nhận đã phục vụ toàn dòng trên M-02.
- UC-07 dùng API-05, 08, 09, 10. API-11 chỉ dành cho phiên đủ điều kiện đóng không thanh toán. Hai cờ từ summary điều khiển yêu cầu bill và đóng rỗng. DTO hiện tại không có canPay. D-03 kiểm tra BILL_REQUESTED, payment, sessionStatus và blockingItemCount trước khi xác nhận. Backend quyết định cuối cùng.
- Nhờ TV3 review App.tsx và shared/api, TV5 chạy lại với PostgreSQL khi TV3/TV4 đã gắn service. Không dùng số đo mock để kết luận độ trễ thật.

## Đưa tất cả bàn về trống

Trong ba file HTML độc lập, chọn Làm mới → Đưa tất cả bàn về trống. Cả ba bản sẽ quay về sơ đồ với 10 bàn trống, không còn lượt gọi, hóa đơn, giao dịch, món chờ, giỏ hàng hoặc yêu cầu gửi lại. Danh sách bàn và thực đơn được giữ nguyên. Tải lại dữ liệu chỉ cập nhật màn hình hiện tại. Lệnh đặt lại chỉ có trong bản thử độc lập ở tab hiện tại, không ảnh hưởng tới Backend hay máy chủ LAN.

Để kiểm thử sau khi tạo các file bằng `node tests/review.mjs review`, chạy `python tests/reset.py review` trong thư mục frontend.
