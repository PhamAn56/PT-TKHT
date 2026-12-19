# TV5-04 — Kịch bản kiểm thử Tính tiền & Thanh toán

**Đồ án:** Hệ thống quản lý nhà hàng bia hơi  
**Nhiệm vụ:** TV5-04 — Kịch bản kiểm thử Tính tiền & Thanh toán  
**Người thực hiện:** Trần Đức Anh — TV5  
**Ngày lập:** 12/12/2026  
**Tài liệu tham chiếu:** Ma trận truy vết (TV5-02), Kịch bản kiểm thử chức năng (TV5-03), Quy ước nhóm (Contract v2.1), SRS v2 (TV2), API Contract (TV3), Báo cáo QA (Phân tích thiết kế hệ thống - 07_TV5_QA_BAO_CAO.pdf)

---

## Quy ước chung cho bộ kiểm thử Billing

- **Vai trò:** `MANAGER` dùng Desktop Web (`/admin`), `WAITER` dùng Mobile Web (`/m`) — chỉ MANAGER được thực hiện thanh toán (API-10) và yêu cầu hóa đơn hỗ trợ (API-08).
- **Trạng thái phiên liên quan:** `OPEN` → `BILL_REQUESTED` (API-08) → `CLOSED` (API-10 hoặc API-11).
- **Tính tiền:** Chỉ cộng các món ở trạng thái **Đã phục vụ (SERVED)**. Món `NEW`, `PREPARING`, `READY`, `CANCELLED`, `REJECTED` **không tính** vào `servedTotal`/`grandTotal`.
- **Đơn giá (unitPrice):** Chụp snapshot tại thời điểm gọi món (`unit_price_snapshot`). Thay đổi giá trên Menu sau khi gọi **không ảnh hưởng** đơn đã tạo.
- **OrderItemDto.lineTotal:** `số lượng × đơn giá snapshot`. Giá trị này **giữ nguyên giá trị gọi gốc ở mọi trạng thái món** (NEW, PREPARING, READY, SERVED, CANCELLED, REJECTED).
- **BillLineDto.lineTotal (trên hóa đơn BillDto):** Chỉ tính tiền khi món **SERVED** (bằng `quantity × unitPrice`); các trạng thái khác (NEW, PREPARING, READY, CANCELLED, REJECTED) **lineTotal = 0**. Chỉ khi tính tổng hóa đơn (`servedTotal`, `grandTotal`) mới cộng các dòng SERVED.
- **Billable:** Chỉ `true` khi trạng thái món = SERVED.
- **Đếm pendingCount / servedCount:** Đếm theo **SỐ DÒNG OrderItem** (mỗi dòng = 1), **không cộng quantity**. Ví dụ: 1 dòng OrderItem SL=3 trạng thái NEW → pendingCount +1; 2 dòng OrderItem SERVED → servedCount = 2.
- **Idempotency:** API-10 (Thanh toán) **bắt buộc** header `Idempotency-Key`. Cùng key + cùng payload → replay trả về 201 (kết quả y hệt lần đầu). Cùng key + khác payload → 409 `IDEMPOTENCY_KEY_CONFLICT`. Khác key → coi như ý định mới; nếu đã có Payment → 409 `PAYMENT_ALREADY_EXISTS`.
- **API-08 (Yêu cầu thanh toán):** Chuyển `OPEN → BILL_REQUESTED`, khóa tạo Order mới, **không tạo Payment**. Cả WAITER và MANAGER đều được gọi.
- **API-10 (Thanh toán):** Chỉ MANAGER. Kiểm tra trong transaction: phiên `BILL_REQUESTED` + `pendingCount = 0` (không còn NEW/PREPARING/READY) + `servedCount > 0` → tạo `Payment PAID` (CASH hoặc TRANSFER) + đóng phiên `CLOSED` nguyên tử. **Không nhận `totalAmount` từ client**.
- **API-11 (Đóng bàn không thanh toán):** Chỉ `OPEN`, `pendingCount = 0`, `servedCount = 0` (toàn bộ món `CANCELLED`/`REJECTED` hoặc chưa có Order). Đóng phiên, ghi `closedAt`, **không tạo Payment**, giữ nguyên lịch sử Order/OrderItem. Cả hai role đều được gọi.
- **SERVED giá 0 đồng:** Vẫn đi luồng API-08 → API-10, tạo Payment 0 đồng, đóng phiên `CLOSED`. **Không** nhầm với trường hợp API-11 (phiên rỗng).
- **Mã lỗi chính:** `SESSION_NOT_OPEN`, `ITEMS_NOT_SERVED`, `SESSION_EMPTY`, `SESSION_NOT_EMPTY`, `SESSION_NOT_BILL_REQUESTED`, `PAYMENT_ALREADY_EXISTS`, `IDEMPOTENCY_KEY_CONFLICT`, `INVALID_STATUS_TRANSITION`.
- **Kết quả thực tế & Pass/Fail:** để trống, điền khi chạy TV5-06 (trạng thái Not Run ban đầu).

---

## 1. TÍNH TOÁN TỔNG TIỀN TRÊN HÓA ĐƠN (TC-BILL-01 .. TC-BILL-03)

| Mã TC | Tên kịch bản | Loại | Điều kiện tiên quyết | Các bước thực hiện | Dữ liệu nhập trên màn hình | Kết quả kỳ vọng | Kết quả thực tế | Pass/Fail |
|---|---|---|---|---|---|---|---|---|
| TC-BILL-01 | Tính tổng chỉ lấy món Đã phục vụ — bỏ qua món Chờ/Đang nấu/Sẵn sàng/Hủy/Hết món | Đúng | Phiên SES-B01 "Đang mở", có 5 món:<br>- OI-01: Bia hơi, SL 2, Đã phục vụ, giá 15.000<br>- OI-02: Gà nướng, SL 1, Sẵn sàng, giá 80.000<br>- OI-03: Chân gà, SL 3, Đang nấu, giá 60.000<br>- OI-04: Nước ngọt, SL 2, Hủy, giá 12.000<br>- OI-05: Đậu phộng, SL 1, Hết món (có rejectReason), giá 25.000<br>Role MANAGER trên Desktop | 1. Mở `/admin/sessions/SES-B01`<br>2. Nhấn "Xem hóa đơn" (API-09)<br>3. Quan sát cột "Thành tiền" và "Tổng cộng" | Xem hóa đơn phiên SES-B01 | - Hóa đơn hiển thị 5 dòng món<br>- Chỉ OI-01 (Đã phục vụ) có "Thành tiền" = 30.000<br>- OI-02, OI-03, OI-04, OI-05: "Thành tiền" = 0 hoặc hiển thị "—"<br>- **Tổng cộng (grandTotal) = 30.000**<br>- `servedTotal` = 30.000<br>- `billable` = true chỉ cho OI-01 |  |  |
| TC-BILL-02 | Phiên toàn bộ món Hủy/Hết món — tổng tiền = 0, vẫn cho phép xem hóa đơn | Đúng | Phiên SES-B02 "Đang mở", có 3 món:<br>- OI-10: Bia hơi, SL 2, Hủy<br>- OI-11: Gà nướng, SL 1, Hết món (rejectReason: "Hết nguyên liệu")<br>- OI-12: Chân gà, SL 1, Hết món (rejectReason: "Hết gà")<br>Role MANAGER trên Desktop | 1. Mở `/admin/sessions/SES-B02`<br>2. Nhấn "Xem hóa đơn" | Xem hóa đơn phiên SES-B02 | - Hóa đơn hiển thị 3 dòng, tất cả "Thành tiền" = 0<br>- **Tổng cộng = 0**<br>- `servedTotal` = 0, `servedCount` = 0<br>- Vẫn cho phép gọi API-08 (yêu cầu thanh toán) → sẽ bị chặn 409 `SESSION_EMPTY` vì không có SERVED<br>- Vẫn cho phép gọi API-11 (đóng không thanh toán) → thành công |  |  |
| TC-BILL-03 | Giữ nguyên đơn giá snapshot khi Menu đổi giá sau khi gọi món | Đúng | Phiên SES-B03 "Đang mở", đã gọi món trước khi đổi giá:<br>- OI-20: Bia hơi, SL 2, Đã phục vụ, giá snapshot 15.000 (lúc gọi)<br>Sau đó Admin đổi giá Menu "Bia hơi" thành 20.000<br>Role MANAGER trên Desktop | 1. Mở `/admin/sessions/SES-B03`<br>2. Nhấn "Xem hóa đơn"<br>3. So sánh đơn giá trên hóa đơn với giá Menu hiện tại | Xem hóa đơn phiên SES-B03 | - Hóa đơn hiển thị đơn giá **15.000** (snapshot lúc gọi), **không phải** 20.000 (giá Menu mới)<br>- "Thành tiền" OI-20 = 30.000 (2 × 15.000)<br>- **Tổng cộng = 30.000**<br>- Menu hiện tại có thể hiển thị 20.000 nhưng hóa đơn giữ nguyên 15.000 |  |  |

---

## 2. THANH TOÁN TIỀN MẶT (CASH) — TC-BILL-04

| Mã TC | Tên kịch bản | Loại | Điều kiện tiên quyết | Các bước thực hiện | Dữ liệu nhập trên màn hình | Kết quả kỳ vọng | Kết quả thực tế | Pass/Fail |
|---|---|---|---|---|---|---|---|---|
| TC-BILL-04 | Thanh toán Tiền mặt thành công — phiên Chờ thanh toán → Đã đóng, snapshot hóa đơn đúng | Đúng | Phiên SES-B04 "Đang mở", các món:<br>- OI-30: Bia hơi, SL 3, Đã phục vụ, giá 15.000<br>- OI-31: Gà nướng, SL 1, Đã phục vụ, giá 80.000<br>- OI-32: Chân gà, SL 2, **Đã hủy (CANCELLED)**, giá 60.000<br>Đã gọi API-08 → phiên chuyển "Chờ thanh toán"<br>Role MANAGER trên Desktop | 1. Mở `/admin/sessions/SES-B04`<br>2. Xem hóa đơn: chỉ 2 món SERVED tính tiền, tổng 125.000<br>3. Nhấn "Xác nhận thu tiền mặt"<br>4. Xác nhận | Phương thức: Tiền mặt<br>(Idempotency-Key do FE tự sinh/gửi ngầm, **không hiển thị/n nhập trên UI**; kiểm thử replay/idempotency bằng công cụ API như Postman/curl) | - Tạo Payment: trạng thái "Đã thu", phương thức CASH, tổng 125.000, giờ hiện tại<br>- Phiên chuyển "Chờ thanh toán" → "Đã đóng", ghi `closedAt`<br>- Bàn về trạng thái "Trống"<br>- Trả về mã thanh toán (paymentId)<br>- Snapshot hóa đơn đúng: chỉ 2 món SERVED, đơn giá snapshot 15.000 & 80.000, tổng 125.000<br>- Món OI-32 (Đã hủy) **không tính tiền**, vẫn giữ lịch sử |  |  |
| TC-BILL-04b | Yêu cầu thanh toán (API-08) bị chặn 409 ITEMS_NOT_SERVED khi còn món READY | Sai | Phiên SES-B04b "Đang mở", các món:<br>- OI-30b: Bia hơi, SL 2, Đã phục vụ, giá 15.000<br>- OI-32b: Chân gà, SL 1, **Sẵn sàng (READY)**, giá 60.000<br>Role MANAGER (Desktop) / WAITER (Mobile) | 1. Mở phiên SES-B04b<br>2. Gọi API-08 (Yêu cầu thanh toán) | — | - Trả về 409 `ITEMS_NOT_SERVED`<br>- Thông báo: "Vẫn còn món chưa phục vụ, không thể yêu cầu thanh toán"<br>- Phiên giữ nguyên "Đang mở", **không** chuyển sang "Chờ thanh toán"<br>- Minh họa: pendingCount = 1 (dòng OI-32b READY) → chặn API-08 |  |  |

---

## 3. THANH TOÁN CHUYỂN KHOẢN TRANSFER XÁC NHẬN THỦ CÔNG & CHỐNG TRÙNG — TC-BILL-05 .. TC-BILL-07

| Mã TC | Tên kịch bản | Loại | Điều kiện tiên quyết | Các bước thực hiện | Dữ liệu nhập trên màn hình | Kết quả kỳ vọng | Kết quả thực tế | Pass/Fail |
|---|---|---|---|---|---|---|---|---|
| TC-BILL-05 | Thanh toán chuyển khoản TRANSFER xác nhận thủ công (TRANSFER) thành công — xác nhận thủ công, không có QR gateway | Đúng | Phiên SES-B05 "Chờ thanh toán", servedTotal = 350.000 (các món Đã phục vụ)<br>Role MANAGER trên Desktop | 1. Mở `/admin/sessions/SES-B05`<br>2. Xem hóa đơn xác nhận tổng 350.000<br>3. Nhấn "Xác nhận chuyển khoản"<br>4. Xác nhận thủ công (nhấn nút "Đã nhận tiền") | Phương thức: chuyển khoản TRANSFER xác nhận thủ công (TRANSFER)<br>(Idempotency-Key do FE tự sinh/gửi ngầm, **không hiển thị/n nhập trên UI**; kiểm thử replay/idempotency bằng công cụ API như Postman/curl) | - Tạo Payment: trạng thái "Đã thu", phương thức TRANSFER, tổng 350.000, giờ hiện tại<br>- Phiên chuyển "Chờ thanh toán" → "Đã đóng", ghi `closedAt`<br>- Bàn về "Trống"<br>- Trả về paymentId<br>- **Không có tích hợp QR gateway bên ngoài** — xác nhận hoàn toàn thủ công trên màn hình Desktop |  |  |
| TC-BILL-06 | Replay cùng Idempotency-Key — trả về kết quả y hệt lần 1 (201), không tạo Payment mới | Đúng | Phiên **ID số nguyên** (ví dụ `6`) "Chờ thanh toán", servedTotal = 200.000 (fixture đồng bộ bộ dữ liệu QA01..09 của TV4)<br><br>**Lưu ý setup dữ liệu (đồng bộ seed TV4 QA01..09):**<br>1. TV4 chạy script seed QA01..QA09 tạo sẵn DiningSession, Order, OrderItem với ID số nguyên trên môi trường test chung.<br>2. Phiên ID 6 ở trạng thái BILL_REQUESTED, có ít nhất 1 OrderItem SERVED, pendingCount = 0, servedCount > 0.<br>3. Dữ liệu OrderItem: unit_price_snapshot, quantity, status đã được seed sẵn — **không tự tạo Order/OrderItem trong test này**.<br>4. Kiểm thử idempotency/replay **chỉ thực hiện bằng công cụ API (Postman/curl)**, không qua UI Desktop.<br>Role MANAGER (kiểm thử qua API tool) | 1. Tạo Payment thật đầu tiên: POST `/api/v1/dining-sessions/6/payments` với body `{ "method": "TRANSFER" }`, header `Idempotency-Key: pay-replay-001` → thành công (201), nhận `paymentId`<br>2. Gọi lại (retry) **cùng key `pay-replay-001` + cùng payload** → trả về 201, body y hệt lần 1 (cùng paymentId, cùng thời gian, cùng tổng)<br>3. (Kịch bản mở rộng) Gọi lại **cùng key `pay-replay-001` + KHÁC payload** (ví dụ method: "CASH") → trả về 409 `IDEMPOTENCY_KEY_CONFLICT` | (Kiểm thử qua API tool — **không nhập Idempotency-Key trên UI**)<br>Lần 1: TRANSFER, 200.000, key `pay-replay-001`<br>Lần 2 (replay): y hệt lần 1<br>Lần 3 (khác payload): method CASH, cùng key | - Lần 1: tạo Payment, phiên → Đã đóng (201)<br>- Lần 2 (replay cùng key + cùng payload): **trả về 201**, body y hệt lần 1 (cùng paymentId, cùng thời gian, cùng tổng), **không tạo Payment mới**<br>- Lần 3 (cùng key + khác payload): **trả về 409 `IDEMPOTENCY_KEY_CONFLICT`**, không tạo Payment mới, phiên giữ nguyên Đã đóng<br>- **ID trên path dùng số nguyên** (không dùng chuỗi SES-B06) để đồng bộ với bộ fixture QA của TV4 |  |  |
| TC-BILL-07 | Gửi Idempotency-Key mới cho phiên đã có Payment — chặn 409 PAYMENT_ALREADY_EXISTS | Sai | Phiên SES-B07 "Đã đóng" (đã thanh toán TRANSFER thành công từ TC-BILL-05 hoặc TC-BILL-06)<br><br>**Lưu ý:** Kiểm thử này **chỉ thực hiện bằng công cụ API (Postman/curl)**, không qua UI Desktop.<br>Role MANAGER (kiểm thử qua API tool) | 1. Thử gọi API-10 lại với key **mới** `pay-new-001`, cùng payload (TRANSFER, 350.000) | (Kiểm thử qua API tool — **không nhập Idempotency-Key trên UI**) | - Trả về 409 `PAYMENT_ALREADY_EXISTS`<br>- Thông báo: "Phiên đã có thanh toán, không thể tạo thêm"<br>- Không tạo Payment mới<br>- Phiên giữ nguyên "Đã đóng" |  |  |

---

## 4. ĐÓNG BÀN KHÔNG PHÁT SINH THANH TOÁN (API-11) — TC-BILL-08 .. TC-BILL-09

| Mã TC | Tên kịch bản | Loại | Điều kiện tiên quyết | Các bước thực hiện | Dữ liệu nhập trên màn hình | Kết quả kỳ vọng | Kết quả thực tế | Pass/Fail |
|---|---|---|---|---|---|---|---|---|
| TC-BILL-08 | Đóng bàn không thanh toán — phiên toàn bộ món Hủy/Hết món (không có SERVED) | Đúng | Phiên SES-B08 "Đang mở", 3 món:<br>- OI-40: Bia hơi, SL 2, Hủy<br>- OI-41: Gà nướng, SL 1, Hết món (rejectReason: "Hết nguyên liệu")<br>- OI-42: Chân gà, SL 1, Hết món (rejectReason: "Hết gà")<br>Role MANAGER (Desktop) và WAITER (Mobile) lần lượt thử | **Ca 1 (MANAGER):**<br>1. Mở `/admin/sessions/SES-B08`<br>2. Nhấn "Đóng bàn trống"<br><br>**Ca 2 (WAITER - phiên khác tương tự):**<br>1. Mở `/m/sessions/SES-B08b`<br>2. Nhấn "Đóng bàn trống" | Nhấn nút "Đóng bàn trống" (không nhập thêm dữ liệu) | - **Cả 2 role đều thành công** (API-11 cho phép cả hai)<br>- Phiên chuyển "Đang mở" → "Đã đóng", ghi `closedAt`<br>- **Tổng tiền = 0**, **không tạo Payment**<br>- Bàn về "Trống"<br>- Giữ nguyên 3 dòng OrderItem với trạng thái Hủy/Hết món<br>- Trả về sessionId đã đóng |  |  |
| TC-BILL-09 | Đóng bàn không thanh toán — phiên có món SERVED giá 0 đồng (khác với phiên rỗng) | Đúng | Phiên SES-B09 "Đang mở", 1 món:<br>- OI-50: Món khuyến mãi, SL 1, Đã phục vụ, giá 0 đồng (snapshot)<br>Đã gọi API-08 → phiên "Chờ thanh toán"<br>Role MANAGER trên Desktop | 1. Mở `/admin/sessions/SES-B09`<br>2. Xem hóa đơn: servedTotal = 0, nhưng servedCount = 1<br>3. Nhấn "Xác nhận thu tiền mặt" (API-10, không phải API-11)<br>4. Xác nhận | Phương thức: Tiền mặt<br>(Idempotency-Key do FE tự sinh/gửi ngầm, **không hiển thị/n nhập trên UI**; kiểm thử replay/idempotency bằng công cụ API như Postman/curl) | - **Phải dùng API-10 (thanh toán), KHÔNG dùng API-11** vì servedCount > 0<br>- Tạo Payment: CASH, tổng 0 đồng, trạng thái "Đã thu"<br>- Phiên "Chờ thanh toán" → "Đã đóng"<br>- Bàn về "Trống"<br>- Hóa đơn snapshot: 1 dòng SERVED, lineTotal = 0, grandTotal = 0<br>- **Phân biệt rõ**: API-11 chỉ khi servedCount = 0; có SERVED (dù giá 0) phải đi API-08 → API-10 |  |  |

---

## 5. TRƯỜNG HỢP BIÊN, RACE CONDITION & ATOMICITY — TC-BILL-10

| Mã TC | Tên kịch bản | Loại | Điều kiện tiên quyết | Các bước thực hiện | Dữ liệu nhập trên màn hình | Kết quả kỳ vọng | Kết quả thực tế | Pass/Fail |
|---|---|---|---|---|---|---|---|---|
| TC-BILL-10 | Race condition: thanh toán đồng thời 2 request khác key / gọi món song song với yêu cầu thanh toán / rollback khi lỗi | Biên | **Ca 1:** Phiên SES-B10 "Chờ thanh toán", servedTotal = 150.000<br>**Ca 2:** Phiên SES-B11 "Đang mở", đang có món SERVED, WAITER gọi thêm món cùng lúc MANAGER bấm yêu cầu thanh toán<br>**Ca 3:** Phiên SES-B12 "Chờ thanh toán", MANAGER bấm thanh toán nhưng DB lỗi khi ghi Payment<br>Role MANAGER/WAITER trên 2 thiết bị dùng chung BE/DB thật | **Ca 1 (2 key khác nhau):**<br>1. Thiết bị 1: Thanh toán CASH key `pay-race-001`<br>2. Thiết bị 2 (cùng lúc): Thanh toán TRANSFER key `pay-race-002`<br><br>**Ca 2 (Order vs Bill Request):**<br>1. MANAGER: Gọi API-08 (yêu cầu thanh toán)<br>2. WAITER (cùng lúc): Gọi API-04 (gọi món mới) với key `idem-order-001`<br><br>**Ca 3 (Rollback Payment):**<br>1. MANAGER: Thanh toán CASH key `pay-rollback-001`<br>2. Giả lập DB lỗi khi insert Payment (hoặc constraint vi phạm) | Ca 1: 2 request thanh toán khác key, khác phương thức<br>Ca 2: Yêu cầu thanh toán + Gọi món đồng thời<br>Ca 3: Thanh toán bị lỗi DB | **Ca 1:**<br>- Request nào đến trước (transaction DB) thành công → 201, phiên → Đã đóng<br>- Request sau: **409 `PAYMENT_ALREADY_EXISTS`** (do phiên đã có Payment)<br>- **Chỉ có 1 Payment được tạo**, invariant DB: tối đa 1 Payment/phiên<br>- **Không** trả `SESSION_NOT_BILL_REQUESTED` vì kiểm tra Payment tồn tại ưu tiên<br><br>**Ca 2:**<br>- API-08 yêu cầu thanh toán: kiểm tra pendingCount > 0 (do món mới NEW) → 409 `ITEMS_NOT_SERVED` **hoặc** nếu Order tạo xong trước thì pendingCount tăng → chặn API-08<br>- API-04 tạo Order: nếu phiên đã BILL_REQUESTED → 409 `SESSION_NOT_OPEN`<br>- **Một trong hai bị chặn**, không bị lẫn lộn trạng thái<br><br>**Ca 3:**<br>- Payment lỗi → rollback toàn bộ transaction<br>- Phiên giữ nguyên "Chờ thanh toán"<br>- Không tạo Payment nửa chừng<br>- Có thể retry cùng key `pay-rollback-001` |  |  |

---

## GHI CHÚ KHỚP VỚI MA TRẬN TRUY VẾT (TV5-02) & KỊCH BẢN CHỨC NĂNG (TV5-03)

| Yêu cầu (FR) | Mã TC trong TV5-02 (cũ) | Mã TC thực tế trong file này (TV5-04) |
|---|---|---|
| FR-10 (Hóa đơn SUM SERVED, bill request) | TC-10, TC-BILL-01..04 | TC-BILL-01, TC-BILL-02, TC-BILL-03 (tính tổng), TC-BILL-04 (CASH), TC-BILL-05 (TRANSFER) |
| FR-12 (MANAGER thanh toán CASH/TRANSFER, API-11 đóng không Payment) | TC-11..14, TC-BILL-01/07/08/10 | TC-BILL-04 (CASH), TC-BILL-05/06/07 (TRANSFER + idempotency), TC-BILL-08/09 (API-11), TC-BILL-10 (race/atomicity) |
| NFR-04 (Retry, atomicity, lưu bền DB) | TC-BILL-02, TC-BILL-08, TC-BILL-10 | TC-BILL-06 (replay), TC-BILL-10 (race, atomicity, rollback) |
| BR-11, DEC-07 (Đóng không thanh toán, toàn hủy/hết) | — | TC-BILL-08 (toàn hủy/hết), TC-BILL-09 (SERVED giá 0) |

> **Lưu ý:** Tất cả mã TC tiền tố `TC-BILL-xx` để dễ truy vết ngược. Mỗi yêu cầu thanh toán MVP đều có đủ ca Đúng, Sai, Biên. Trạng thái execution = **Not Run** cho đến khi có bằng chứng chạy thật (TV5-06). Chỉ ghi Pass/Fail khi có evidence.