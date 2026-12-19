# Ma trận truy vết yêu cầu (RTM) — W4 Vertical Slice
**Phiên bản:** W4C-TV5-02 | **Ngày:** 2026-12-19 | **Trạng thái thực thi:** Not Run

---

## 1. Phân loại phạm vi

| Nhóm | Use Case | Mô tả | Ghi chú |
|------|----------|-------|---------|
| **Trọng tâm (Vertical Slice)** | UC-01 | Mở bàn / tạo phiên ăn | |
| | UC-02 | Gọi món (thêm OrderItem) | |
| | UC-04 | Bếp cập nhật trạng thái món (PREPARING → READY) | |
| | UC-07 | Thanh toán (tạo Payment, xác nhận COMPLETED) | |
| **Hỗ trợ** | UC-05 | Phục vụ & xác nhận SERVED | Cần cho tính tiền chính xác |
| | UC-06 | Xem chi tiết phiên & xuất hóa đơn | Read-only |
| **Tách xử lý sau (M5)** | UC-03 | Hủy món (CANCELLED) | Loại khỏi W4 |
| | UC-06a | Đóng phiên không thanh toán | Loại khỏi W4 |

---

## 2. Ma trận truy vết chi tiết

| Nhóm UC | FR | BR/DEC | UC | AD (AD-01..03) | SD | Class | API | DB | UI (M-01..03, D-01..03) | Test Case (TV5-03/04) | Evidence | Trạng thái |
|---------|-----|--------|-----|----------------|-----|-------|-----|----|--------------------------|------------------------|----------|------------|
| **Trọng tâm** | FR-01 | BR-01, DEC-01 | UC-01 | AD-01: Quy trình tổng quan End-to-End | SD-01 | DiningSession, Table | POST `/api/v1/dining-sessions` | dining_sessions, tables | M-01: Màn hình danh sách bàn, D-01: Dialog mở bàn | TV5-03: TC-01, TC-02 | — | Not Run |
| **Trọng tâm** | FR-02 | BR-02, DEC-02 | UC-02 | AD-01, AD-02: Quy trình gọi món | SD-02 | Order, OrderItem, MenuItem | POST `/api/v1/dining-sessions/{id}/orders`<br>GET `/api/v1/dining-sessions/{id}/orders` | orders, order_items, menu_items | M-02: Màn hình gọi món, D-02: Dialog chọn món | TV5-03: TC-03, TC-04, TC-05 | — | Not Run |
| **Trọng tâm** | FR-04 | BR-04, DEC-04 | UC-04 | AD-02: Quy trình gọi món | SD-04 | KitchenTicket, OrderItem | PATCH `/api/v1/dining-sessions/{id}/orders/{orderId}/items/{itemId}/status` | order_items (status), kitchen_tickets | M-03: Màn hình bếp (KDS), D-03: Dialog cập nhật trạng thái | TV5-03: TC-06, TC-07 | — | Not Run |
| **Trọng tâm** | FR-07 | BR-07, DEC-07 | UC-07 | AD-03: Thanh toán và kết thúc phiên | SD-07 | Payment, Bill, BillLine | POST `/api/v1/dining-sessions/{id}/payments`<br>GET `/api/v1/dining-sessions/{id}/bill` | payments, bills, bill_lines | M-04: Màn hình thanh toán, D-04: Dialog chọn phương thức | TV5-04: TC-08, TC-09, TC-10, TC-11 | — | Not Run |
| **Hỗ trợ** | FR-05 | BR-05, DEC-05 | UC-05 | AD-02: Quy trình gọi món | SD-05 | OrderItem | PATCH `/api/v1/dining-sessions/{id}/orders/{orderId}/items/{itemId}/serve` | order_items (status=SERVED, served_at) | M-02, D-05: Xác nhận đã phục vụ | TV5-03: TC-12 | — | Not Run |
| **Hỗ trợ** | FR-06 | BR-06, DEC-06 | UC-06 | AD-01: Quy trình tổng quan End-to-End, AD-03: Thanh toán và kết thúc phiên | SD-06 | DiningSession, Order, Bill | GET `/api/v1/dining-sessions/{id}`<br>GET `/api/v1/dining-sessions/{id}/bill` | dining_sessions, orders, bills, bill_lines | M-05: Chi tiết phiên, D-06: Xem hóa đơn PDF | TV5-03: TC-13, TC-14 | — | Not Run |
| **M5 (để sau)** | FR-03 | BR-03, DEC-03 | UC-03 | — | SD-03 | OrderItem | PATCH `/api/v1/dining-sessions/{id}/orders/{orderId}/items/{itemId}/cancel` | order_items (status=CANCELLED) | M-02, D-07: Dialog hủy món | TV5-03: TC-15 (M5) | — | Not Run |
| **M5 (để sau)** | FR-06a | BR-06a | UC-06a | — | SD-06a | DiningSession | POST `/api/v1/dining-sessions/{id}/close-no-payment` | dining_sessions (status=CLOSED_NO_PAY) | M-01, D-08: Đóng không thanh toán | TV5-03: TC-16 (M5) | — | Not Run |

---

## 3. Mapping API chi tiết (theo chuẩn `/api/v1/dining-sessions/{id}/...`)

| API ID | Method | Path | UC | Mô tả |
|--------|--------|------|-----|-------|
| API-01 | POST | `/api/v1/dining-sessions` | UC-01 | Tạo phiên ăn mới |
| API-02 | GET | `/api/v1/dining-sessions/{id}` | UC-01,06 | Lấy chi tiết phiên |
| API-03 | POST | `/api/v1/dining-sessions/{id}/orders` | UC-02 | Tạo đơn hàng (gọi món) |
| API-04 | GET | `/api/v1/dining-sessions/{id}/orders` | UC-02,06 | Danh sách đơn trong phiên |
| API-05 | PATCH | `/api/v1/dining-sessions/{id}/orders/{orderId}/items/{itemId}/status` | UC-04 | Bếp cập nhật PREPARING/READY |
| API-06 | PATCH | `/api/v1/dining-sessions/{id}/orders/{orderId}/items/{itemId}/serve` | UC-05 | Phục vụ xác nhận SERVED |
| API-07 | PATCH | `/api/v1/dining-sessions/{id}/orders/{orderId}/items/{itemId}/cancel` | UC-03 (M5) | Hủy món |
| API-08 | GET | `/api/v1/dining-sessions/{id}/bill` | UC-06,07 | Lấy hóa đơn (chỉ tính SERVED) |
| API-10 | POST | `/api/v1/dining-sessions/{id}/payments` | UC-07 | Thanh toán (idempotent) |
| API-11 | POST | `/api/v1/dining-sessions/{id}/close-no-payment` | UC-06a (M5) | Đóng không thanh toán |

---

## 4. Quy tắc dữ liệu quan trọng (đồng bộ TV4 seed)

| Đối tượng | Quy tắc |
|-----------|---------|
| `OrderItemDto.lineTotal` | Giữ nguyên giá trị gọi gốc ở **mọi trạng thái** (PREPARING, READY, SERVED, CANCELLED) |
| `BillLineDto.lineTotal` | Chỉ tính tiền khi `status = SERVED`; các trạng thái khác = 0 |
| Session ID | Dùng **số nguyên** (1, 2, 3...) thay vì `SES-xxx` |
| Fixture tiền | QA06 = 170.000đ (không phải 200.000đ)<br>QA03 = 245.000đ / 45.000đ (ghi chú món SERVED giá 0đ) |
| Race payment | Thanh toán trùng bằng key mới trên phiên đã có Payment → **409 PAYMENT_ALREADY_EXISTS** |
| UI | Không nhập/hiển thị `Idempotency-Key` (chỉ test replay bằng API tool) |
| Phương thức thanh toán | "Chuyển khoản TRANSFER xác nhận thủ công" (không dùng "QR nội bộ") |

---

## 5. Tóm tắt độ phủ Test Case (4 UC trọng tâm)

| UC | Test Case TV5-03/04 | Đã đủ truy vết? |
|----|---------------------|-----------------|
| UC-01 Mở bàn | TC-01 (Happy), TC-02 (Bàn bận) | ✅ Có |
| UC-02 Gọi món | TC-03 (Thêm món), TC-04 (Trùng món gộp qty), TC-05 (Món hết) | ✅ Có |
| UC-04 Bếp cập nhật | TC-06 (PREPARING→READY), TC-07 (READY→SERVED flow) | ✅ Có |
| UC-07 Thanh toán | TC-08 (Tiền mặt), TC-09 (TRANSFER), TC-10 (Idempotent replay), TC-11 (Race 409) | ✅ Có |
| UC-05 Phục vụ | TC-12 (Xác nhận SERVED) | ✅ Có (hỗ trợ) |
| UC-06 Xem/Hóa đơn | TC-13 (Chi tiết), TC-14 (PDF Bill) | ✅ Có (hỗ trợ) |

**Kết luận:** 4 UC trọng tâm **đã đủ truy vết** tới Test Case (TV5-03/04). 2 UC hỗ trợ cũng đầy đủ. 2 UC M5 tách riêng, truy vết dự phòng (đánh dấu M5).

---

## 6. Checklist đồng bộ PR #4 (W4C-TV5-01)

- [x] Session ID số nguyên + path API chuẩn
- [x] Fixture QA06 = 170.000đ, QA03 = 245.000đ/45.000đ
- [x] DEMO-14: Race payment → 409 PAYMENT_ALREADY_EXISTS
- [x] Phân biệt `OrderItemDto.lineTotal` vs `BillLineDto.lineTotal`
- [x] "QR nội bộ" → "Chuyển khoản TRANSFER xác nhận thủ công"
- [x] Bỏ Idempotency-Key trên UI
- [x] AD-01: Quy trình tổng quan End-to-End, AD-02: Quy trình gọi món, AD-03: Thanh toán và kết thúc phiên
- [x] Trạng thái thực thi: **Not Run** (chờ evidence M1–M5)