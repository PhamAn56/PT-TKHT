# Ma trận truy vết yêu cầu (RTM) — W4 Vertical Slice
**Phiên bản:** W4C-TV5-02 | **Ngày:** 21/12/2026 | **Trạng thái thực thi:** Not Run / Blocked (chưa chạy tích hợp BE + DB thật)

---

## 1. Phân loại phạm vi

| Nhóm | Use Case | Mô tả | Ghi chú |
|------|----------|-------|---------|
| **Trọng tâm (Vertical Slice)** | UC-01 | Xem sơ đồ bàn & Mở bàn / tạo phiên ăn (`M1`) | `API-01`, `API-02`; `M-01`, `D-01` |
| | UC-02 | Gọi món lần đầu & Gọi thêm (`OrderItem`) | `API-03`, `API-04`; `M-03` |
| | UC-04 | Bếp/Quầy bia cập nhật trạng thái (`PREPARING` → `READY`, `REJECTED`) | `API-06`, `API-07`; `D-02` |
| | UC-07 | Xác nhận thanh toán & Đóng bàn (`Payment PAID`, `CLOSED`) | `API-08`, `API-09`, `API-10`; `D-03`, `M-02` |
| **Hỗ trợ** | UC-05 | Theo dõi & xác nhận phục vụ (`READY` → `SERVED`) | `API-05`, `API-07`; `M-02`, `D-02` |
| | UC-06 | Xem chi tiết phiên, hóa đơn `SUM SERVED` & yêu cầu thanh toán | `API-05`, `API-08`, `API-09`; `M-02`, `D-03` |
| **Tách xử lý sau (M5)** | UC-03 | Hủy món trước chế biến (`NEW` → `CANCELLED`) | `API-07`; `M-02` (Loại khỏi W4 Vertical Slice) |
| | UC-06a | Đóng phiên không thanh toán (`API-11`) | `API-11`; `M-02`, `D-03` (Loại khỏi W4 Vertical Slice) |

---

## 2. Ma trận truy vết chi tiết

| Nhóm UC | FR | BR/DEC | UC | AD (AD-01..03) | SD | Class | API | DB | UI (`M-01..03`, `D-01..03`) | Test Case (`TV5-03`/`TV5-04`) | Evidence | Mock | HTTP | PostgreSQL | E2E |
|---------|-----|--------|-----|----------------|-----|-------|-----|----|-----------------------------|-------------------------------|----------|------|------|------------|-----|
| **Trọng tâm** | FR-01, FR-02 | BR-01..03, BR-12; DEC-01 | UC-01 | AD-01: Quy trình tổng quan End-to-End | SD-01 | `Table`, `DiningSession` | `API-01`: `GET /api/v1/tables`<br>`API-02`: `POST /api/v1/tables/{tableId}/dining-sessions` (`WAITER`) | `tables`, `dining_sessions` | `M-01` (`/m/tables`)<br>`D-01` (`/admin/tables`) | `TV5-03` (`M1`): `TC-M1-01..06` | — | Not Run | Blocked | Blocked | Blocked |
| **Trọng tâm** | FR-03, FR-04, FR-05 | BR-02, BR-04, BR-05, BR-12; DEC-02 | UC-02 | AD-01, AD-02: Quy trình gọi món | SD-01, SD-02 | `Order`, `OrderItem`, `MenuItem` | `API-03`: `GET /api/v1/menu-items`<br>`API-04`: `POST /api/v1/dining-sessions/{id}/orders` (`WAITER`) | `orders`, `order_items`, `menu_items`, `idempotency_keys` | `M-03` (`/m/sessions/{id}/order`) | `TV5-03`: `TC-B01..B10` | — | Not Run | Blocked | Blocked | Blocked |
| **Trọng tâm** | FR-06, FR-14 | BR-06, BR-08, BR-12; DEC-03, DEC-04 | UC-04 | AD-02: Quy trình gọi món | SD-02 | `OrderItem`, `MenuItem` | `API-06`: `GET /api/v1/order-items?status=NEW,PREPARING,READY` (`MANAGER`)<br>`API-07`: `PATCH /api/v1/order-items/{itemId}/status` (`MANAGER`: `PREPARING`, `READY`, `REJECTED`) | `order_items`, `menu_items` | `D-02` (`/admin/kitchen`) | `TV5-03`: `TC-C01..C03`, `TC-D04`, `TC-D05` | — | Not Run | Blocked | Blocked | Blocked |
| **Trọng tâm** | FR-12 | BR-09, BR-10, BR-11, BR-12; DEC-05, DEC-07 | UC-07 | AD-03: Thanh toán và kết thúc phiên | SD-03 | `Payment`, `DiningSession` | `API-08`: `POST /api/v1/dining-sessions/{id}/bill-request` (`WAITER`, `MANAGER`)<br>`API-09`: `GET /api/v1/dining-sessions/{id}/bill` (`WAITER`, `MANAGER`)<br>`API-10`: `POST /api/v1/dining-sessions/{id}/payments` (`MANAGER`) | `payments`, `dining_sessions`, `order_items`, `idempotency_keys` | `D-03` (`/admin/sessions/{id}`)<br>`M-02` (`/m/sessions/{id}`) | `TV5-04`: `TC-BILL-01..11` | — | Not Run | Blocked | Blocked | Blocked |
| **Hỗ trợ** | FR-07, FR-08 | BR-06, BR-07, BR-12; DEC-03 | UC-05 | AD-02: Quy trình gọi món | SD-02 | `OrderItem`, `DiningSession` | `API-05`: `GET /api/v1/dining-sessions/{id}` (`WAITER`, `MANAGER`)<br>`API-07`: `PATCH /api/v1/order-items/{itemId}/status` (`WAITER`: `READY → SERVED`) | `order_items`, `dining_sessions` | `M-02` (`/m/sessions/{id}`)<br>`D-02` (`/admin/kitchen`) | `TV5-03`: `TC-C04..C06` | — | Not Run | Blocked | Blocked | Blocked |
| **Hỗ trợ** | FR-09, FR-10 | BR-02, BR-04, BR-09, BR-11, BR-12; DEC-02, DEC-06, DEC-07 | UC-06 | AD-01, AD-03: Tổng quan & Thanh toán | SD-03 | `DiningSession`, `Order`, `OrderItem`, `Payment` | `API-05`: `GET /api/v1/dining-sessions/{id}` (`WAITER`, `MANAGER`)<br>`API-08`: `POST /api/v1/dining-sessions/{id}/bill-request` (`WAITER`, `MANAGER`)<br>`API-09`: `GET /api/v1/dining-sessions/{id}/bill` (`WAITER`, `MANAGER`) | `dining_sessions`, `orders`, `order_items`, `payments` | `M-02` (`/m/sessions/{id}`)<br>`D-03` (`/admin/sessions/{id}`) | `TV5-04`: `TC-BILL-01..03`, `TC-BILL-04b`/`04B`/`04C` | — | Not Run | Blocked | Blocked | Blocked |
| **M5 (để sau)** | FR-11 | BR-08, BR-12; DEC-03 | UC-03 | AD-02 (nhánh hủy `NEW`) | SD-02 | `OrderItem` | `API-07`: `PATCH /api/v1/order-items/{itemId}/status` (`WAITER`: `NEW → CANCELLED`) | `order_items` | `M-02` (`/m/sessions/{id}`) | `TV5-03`: `TC-D01..D03` (M5) | — | Not Run | Blocked | Blocked | Blocked |
| **M5 (để sau)** | FR-12 | BR-11, BR-12; DEC-07 | UC-06a | AD-03 (nhánh đóng không Payment) | SD-04 | `DiningSession`, `OrderItem` | `API-11`: `POST /api/v1/dining-sessions/{id}/close-empty` (`WAITER`, `MANAGER`) | `dining_sessions`, `order_items` | `M-02` (`/m/sessions/{id}`)<br>`D-03` (`/admin/sessions/{id}`) | `TV5-03`: `TC-A06`, `TC-D08`; `TV5-04`: `TC-BILL-08` / `08A`–`08B` (M5) | — | Not Run | Blocked | Blocked | Blocked |

---

## 3. Mapping API chi tiết (đồng bộ `CONTRACT.md` §9, tiền tố `/api/v1`)

| API ID | Method | Path | Role (`X-Role`) | UC | Mô tả |
|--------|--------|------|-----------------|-----|-------|
| `API-01` | `GET` | `/api/v1/tables` | `WAITER`, `MANAGER` | `UC-01` | Lấy danh sách bàn & `displayStatus` dẫn xuất |
| `API-02` | `POST` | `/api/v1/tables/{tableId}/dining-sessions` | `WAITER` | `UC-01` | Mở bàn / tạo phiên ăn `OPEN` mới (`201`) |
| `API-03` | `GET` | `/api/v1/menu-items` | `WAITER`, `MANAGER` | `UC-02` | Lấy thực đơn (gồm cả `isAvailable = false`) |
| `API-04` | `POST` | `/api/v1/dining-sessions/{id}/orders` | `WAITER` | `UC-02` | Tạo đơn gọi món (`Idempotency-Key` bắt buộc, `201`) |
| `API-05` | `GET` | `/api/v1/dining-sessions/{id}` | `WAITER`, `MANAGER` | `UC-05`, `UC-06` | Lấy chi tiết phiên, lịch sử lượt/món và `summary` |
| `API-06` | `GET` | `/api/v1/order-items?status=NEW,PREPARING,READY` | `MANAGER` | `UC-04` | Lấy danh sách hàng đợi bếp/quầy bia (kitchen queue) |
| `API-07` | `PATCH` | `/api/v1/order-items/{itemId}/status` | `WAITER` (`SERVED`, `CANCELLED`)<br>`MANAGER` (`PREPARING`, `READY`, `REJECTED`) | `UC-03`, `UC-04`, `UC-05` | Cập nhật trạng thái dòng `OrderItem` theo cặp chuyển hợp lệ |
| `API-08` | `POST` | `/api/v1/dining-sessions/{id}/bill-request` | `WAITER`, `MANAGER` | `UC-06`, `UC-07` | Yêu cầu thanh toán (`OPEN → BILL_REQUESTED`, không tạo `Payment`) |
| `API-09` | `GET` | `/api/v1/dining-sessions/{id}/bill` | `WAITER`, `MANAGER` | `UC-06`, `UC-07` | Lấy phiếu tính tiền (tất cả dòng để đối soát; chỉ tính `SERVED`) |
| `API-10` | `POST` | `/api/v1/dining-sessions/{id}/payments` | `MANAGER` | `UC-07` | Xác nhận thanh toán `CASH`/`TRANSFER` & đóng bàn nguyên tử (`Idempotency-Key` bắt buộc, `201`) |
| `API-11` | `POST` | `/api/v1/dining-sessions/{id}/close-empty` | `WAITER`, `MANAGER` | `UC-06a` (M5) | Đóng phiên không thanh toán (`OPEN`, `pending = 0`, `served = 0`) |

---

## 4. Quy tắc dữ liệu quan trọng (đồng bộ TV4 seed)

| Đối tượng | Quy tắc |
|-----------|---------|
| `OrderItemDto.lineTotal` | Giữ nguyên giá trị gọi gốc (`quantity × unitPrice`) ở **mọi trạng thái** (`NEW`, `PREPARING`, `READY`, `SERVED`, `CANCELLED`, `REJECTED`) |
| `BillLineDto.lineTotal` | Chỉ tính tiền khi `status = SERVED`; các trạng thái khác = `0` |
| Session ID | Dùng **số nguyên** (`1`, `2`, `3`...) thực tế từ seed TV4 thay vì `SES-xxx` |
| Fixture `QA06` | `QA06` (`sessionId = 6`, `BILL_REQUESTED`) = **`170.000đ`** (6 Bia hơi `SERVED` `90.000đ` + 1 Gà nướng `SERVED` `80.000đ`; không phải `200.000đ`) |
| Fixture `QA03` | `QA03` (`sessionId = 3`, `OPEN`) = **`245.000đ`** tổng lịch sử gọi gốc (`OrderItemDto.lineTotal`: 3 Bia hơi `SERVED` `45.000đ` + 1 Gà nướng `REJECTED` `80.000đ` + 2 Chân gà `CANCELLED` `120.000đ`), **bill chỉ tính `SERVED` = `45.000đ`** |
| Fixture `QA05` | `QA05` (`sessionId = 5`, `OPEN`) = món **`SERVED` giá `0đ`** (**2 Nước lọc** `0đ` `SERVED`); chặn `API-11` (`409 SESSION_NOT_EMPTY`), bắt buộc đi `API-08 → API-10` tạo `Payment = 0đ` |
| Race payment | Thanh toán trùng bằng `Idempotency-Key` mới trên phiên đã có `Payment` → **`409 PAYMENT_ALREADY_EXISTS`** |
| UI | Không nhập/hiển thị `Idempotency-Key` trên UI (chỉ test replay/conflict bằng API tool Postman/curl) |
| Phương thức thanh toán | `"Chuyển khoản TRANSFER xác nhận thủ công"` (không dùng `"QR nội bộ"` hay cổng QR tự động) |

---

## 5. Tóm tắt độ phủ Test Case (4 UC trọng tâm)

| UC | Test Case `TV5-03` / `TV5-04` | Đã đủ truy vết? |
|----|-------------------------------|-----------------|
| `UC-01` Mở bàn (`M1`) | `TC-M1-01..06` (Mở bàn `WAITER`, phân quyền `MANAGER`/`X-Role`, validation `guestCount`, concurrency, mở trùng `OPEN`, rollback DB) | ✅ Có |
| `UC-02` Gọi món | `TC-B01..B10` (Gọi mới, nhiều lượt, `BILL_REQUESTED`/`CLOSED`, biên số lượng, món hết `isAvailable = false`, tách dòng theo note, idempotency) | ✅ Có |
| `UC-04` Bếp cập nhật | `TC-C01..C03` (`NEW → PREPARING → READY`, sai thứ tự, sai role), `TC-D04`, `TC-D05` (`REJECTED` kèm lý do) | ✅ Có |
| `UC-07` Thanh toán | `TC-BILL-01..11` (Tính tổng `SERVED`, snapshot giá, phân quyền `API-08`, `CASH`, `TRANSFER`, idempotency replay/conflict `06A`/`06B`, `PAYMENT_ALREADY_EXISTS`, `API-11`, `SERVED 0đ`, concurrency & rollback) | ✅ Có |
| `UC-05` Phục vụ | `TC-C04..C06` (Xác nhận `READY → SERVED` toàn dòng, chặn sai trạng thái, polling 3s) | ✅ Có (hỗ trợ) |
| `UC-06` Xem/Hóa đơn | `TC-BILL-01..03`, `TC-BILL-04b`/`04B`/`04C` (Chi tiết phiên, hóa đơn `SUM SERVED`, yêu cầu bill cả 2 role) | ✅ Có (hỗ trợ) |

**Kết luận:** 4 UC trọng tâm **đã đủ truy vết** tới Test Case (`TV5-03` & `TV5-04`). 2 UC hỗ trợ cũng đầy đủ. 2 UC M5 (`UC-03`, `UC-06a`) tách riêng, truy vết dự phòng (đánh dấu M5).

---

## 6. Checklist đồng bộ PR #4 (`W4C-TV5-01`)

- [x] `Session ID` số nguyên (`1..9`) + path API chuẩn theo `CONTRACT.md` §9 (`API-01..11`)
- [x] UI chuẩn hóa đúng 6 màn hình (`M-01..03`, `D-01..03`)
- [x] Fixture `QA06 = 170.000đ`, `QA03 = 245.000đ` lịch sử / `45.000đ` bill `SERVED`, tách riêng `QA05` = món `SERVED` giá `0đ` (2 Nước lọc)
- [x] `DEMO-14`: Race payment → `409 PAYMENT_ALREADY_EXISTS`
- [x] Phân biệt `OrderItemDto.lineTotal` vs `BillLineDto.lineTotal`
- [x] `"QR nội bộ"` → `"Chuyển khoản TRANSFER xác nhận thủ công"`
- [x] Bỏ `Idempotency-Key` trên UI
- [x] `AD-01`: Quy trình tổng quan End-to-End, `AD-02`: Quy trình gọi món, `AD-03`: Thanh toán và kết thúc phiên
- [x] Trạng thái thực thi tách 4 cột môi trường (`Mock | HTTP | PostgreSQL | E2E`): toàn bộ để **Not Run** / **Blocked** (chờ evidence M1–M5)
