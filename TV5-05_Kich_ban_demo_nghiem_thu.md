# TV5-05 — Kịch bản Demo Nghiệm thu (DEMO-01 → DEMO-14)

**Đồ án:** Hệ thống quản lý nhà hàng bia hơi — Vận hành bàn & Quy trình chạy bàn  
**Nhiệm vụ:** TV5-05 — Kịch bản chạy Demo nghiệm thu trên 2 thiết bị thật  
**Người thực hiện:** Trần Đức Anh — TV5  
**Ngày lập:** 12/12/2026  
**Môi trường Demo:** 2 thiết bị cùng Wi-Fi, truy cập chung Backend/Database thật (không dùng mock tab riêng)  
- **Thiết bị 1 (Mobile):** Điện thoại / Tablet — mở `http://<IP-BE>:5173/m` — vai trò **WAITER** (chạy bàn)  
- **Thiết bị 2 (Desktop):** Laptop / Máy tính — mở `http://<IP-BE>:5173/admin` — vai trò **MANAGER** (quản lý/bếp/quầy)  

> **Quy ước demo:** Mỗi DEMO trình bày 1 luồng nghiệp vụ hoàn chỉnh. Người demo thao tác, người quan sát ghi nhận trên 2 màn hình đồng thời. Kết quả hiển thị mong đợi phải khớp trên cả 2 thiết bị (polling ~3 giây).

---

## BẢNG KỊCH BẢN DEMO CHI TIẾT

| Mã Demo | Bước trình bày | Thiết bị & Vai trò | Thao tác thực hiện | Kết quả hiển thị mong đợi | Ghi chú chốt nghiệp vụ |
|---|---|---|---|---|---|
| **DEMO-01** | Xem danh sách bàn, nhận biết trạng thái suy ra từ phiên | **Mobile (WAITER)**<br>**Desktop (MANAGER)** | 1. Mở `/m/tables` trên Mobile<br>2. Mở `/admin/tables` trên Desktop<br>3. Quan sát 10 bàn: B01..B10 | - Mobile: Danh sách 1 cột, nút to, font đọc được<br>- Desktop: Sơ đồ bàn dạng lưới, màu sắc: Xanh = Trống, Vàng = Đang phục vụ, Cam = Chờ thanh toán<br>- Cả 2 hiển thị cùng trạng thái cho từng bàn (ví dụ B01 Xanh, B02 Vàng, B03 Cam) | Trạng thái bàn **suý ra** từ phiên: không có phiên → Trống; phiên OPEN → Đang phục vụ; phiên BILL_REQUESTED → Chờ thanh toán. Không lưu `Table.status` riêng. |
| **DEMO-02** | Mở bàn thành công từ trạng thái Trống, nhập số khách hợp lệ | **Mobile (WAITER)**<br>**Desktop (MANAGER)** | 1. Mobile: Chọn bàn B01 (Trống)<br>2. Nhập số khách: 4<br>3. Nhấn "Mở bàn"<br>4. Quan sát Desktop cập nhật | - Mobile: Tạo phiên mới, hiển thị mã phiên (SES-xxx), trạng thái "Đang mở"<br>- Bàn B01 chuyển Vàng (Đang phục vụ) trên cả 2 thiết bị<br>- Desktop polling ~3 giây cập nhật B01 sang Vàng<br>- Trả về sessionId, guestCount = 4 | `guestCount` bắt buộc 1–50 (validation 400 nếu 0 hoặc 51). API-02 tạo DiningSession OPEN, trả 201. Phiên mới = lượt gọi đầu tiên (round 1). |
| **DEMO-03** | Gọi món lần đầu (tạo đơn mới, idempotency-key) | **Mobile (WAITER)**<br>**Desktop (MANAGER)** | 1. Mobile: Mở `/m/sessions/SES-xxx/order`<br>2. Chọn: Bia hơi (SL 3), Gà nướng (SL 1)<br>3. Nhấn "Gọi món" (tự sinh Idempotency-Key)<br>4. Quan sát Desktop `/admin/kitchen` | - Mobile: Tạo đơn mới (Order round 1), 2 món trạng thái "Chờ", đơn giá snapshot 15.000 & 80.000<br>- Desktop Kitchen: xuất hiện 2 món "Chờ" (Nhóm BEER, FOOD), có nút "Nhận làm"<br>- Tổng giá trị gọi: 125.000; servedTotal = 0 | API-04 POST `/dining-sessions/{id}/orders` với Idempotency-Key. Tạo Order + OrderItem. Đơn giá chụp tại lúc gọi (`unit_price_snapshot`). Không gộp đơn cũ. |
| **DEMO-04** | Gọi thêm nhiều lượt (tạo đơn mới mỗi lượt, không gộp đơn cũ) | **Mobile (WAITER)**<br>**Desktop (MANAGER)** | 1. Mobile: Quay lại màn hình order, chọn Chân gà (SL 2)<br>2. Nhấn "Gọi thêm" (Key mới)<br>3. Lặp lại: Nước ngọt (SL 5), Đậu phộng (SL 3)<br>4. Quan sát Desktop Kitchen & Session | - Mỗi lần bấm tạo **đơn mới** (round 2, 3, 4...), mã đơn khác nhau<br>- Desktop Kitchen: danh sách món "Chờ" tăng dần theo lượt<br>- Desktop Session (`/admin/sessions/{id}`): hiển thị cây **Lượt → Món**, phân rõ round 1, 2, 3...<br>- Tổng giá trị gọi phiên cộng dồn: 410.000; servedTotal vẫn 0 | Mỗi lượt gọi = 1 Order mới (`round_number` tăng). FE chỉ gộp trước gửi nếu cùng món **và** cùng ghi chú. API lưu từng dòng hợp lệ. |
| **DEMO-05** | WAITER hủy món đang "Chờ" (giữ lịch sử, không tính tiền) | **Mobile (WAITER)**<br>**Desktop (MANAGER)** | 1. Mobile: Mở `/m/sessions/SES-xxx`<br>2. Chọn món "Chờ" (ví dụ Bia hơi SL 2)<br>3. Nhấn "Hủy món"<br>4. Quan sát Desktop Session & Kitchen | - Mobile: Món chuyển "Chờ" → "Hủy", có thể nhập lý do<br>- Desktop Kitchen: món "Hủy" biến mất khỏi danh sách chờ làm<br>- Desktop Session: món vẫn hiển thị trong cây, trạng thái "Hủy", **không tính vào servedTotal**<br>- Tổng giá trị gọi giảm, servedTotal không đổi | Chỉ hủy được trạng thái NEW ("Chờ"). API-07 PATCH status=CANCELLED. Giữ lịch sử OrderItem. **lineTotal giữ nguyên giá trị gọi gốc ở mọi trạng thái; chỉ khi tính tổng hóa đơn (bill) mới cộng các dòng SERVED**. Hủy không giảm servedTotal vốn chưa tính món đó. |
| **DEMO-06** | Không được hủy món "Đang nấu" / "Sẵn sàng" / "Đã phục vụ" | **Mobile (WAITER)**<br>**Desktop (MANAGER)** | 1. Desktop Kitchen: Chuyển món "Chờ" → "Nhận làm" → "Sẵn sàng"<br>2. Mobile: Thử nhấn "Hủy món" trên món "Sẵn sàng"<br>3. Thử trên món "Đang nấu" và "Đã phục vụ" | - Mobile: Báo lỗi 409 `INVALID_STATUS_TRANSITION`<br>- Thông báo: "Chỉ hủy được món đang Chờ" / "Món đã sẵn sàng, không thể hủy"<br>- Món giữ nguyên trạng thái, vẫn tính tiền khi phục vụ | Transition hợp lệ: NEW→CANCELLED (WAITER). NEW/PREPARING→REJECTED (MANAGER). READY→SERVED (WAITER). Mọi cặp khác bị chặn 409. |
| **DEMO-07** | MANAGER cập nhật bếp: Chờ → Đang nấu → Sẵn sàng (thứ tự đúng) | **Desktop (MANAGER)**<br>**Mobile (WAITER)** | 1. Desktop: Mở `/admin/kitchen`<br>2. Chọn món "Chờ", nhấn "Nhận làm"<br>3. Chờ xong, nhấn "Sẵn sàng"<br>4. Quan sát Mobile polling cập nhật | - Lần 1: Món "Chờ" → "Đang nấu", cập nhật thời gian bắt đầu<br>- Lần 2: "Đang nấu" → "Sẵn sàng", cập nhật thời gian sẵn sàng<br>- Mobile: Sau ~3 giây mỗi bước, thấy trạng thái thay đổi đúng thứ tự<br>- Desktop Kitchen: món "Sẵn sàng" chuyển sang nhóm "Sẵn sàng", chờ WAITER xác nhận | Chỉ MANAGER được PREPARING/READY (API-07). Guard: Chờ→Đang nấu, Đang nấu→Sẵn sàng. Sai thứ tự báo 409. |
| **DEMO-08** | WAITER xác nhận "Sẵn sàng" → "Đã phục vụ" (toàn bộ quantity) | **Mobile (WAITER)**<br>**Desktop (MANAGER)** | 1. Mobile: Mở `/m/sessions/SES-xxx`, thấy món "Sẵn sàng"<br>2. Nhấn "Đã mang món"<br>3. Quan sát Desktop Kitchen & Session | - Mobile: Món "Sẵn sàng" → "Đã phục vụ", cập nhật thời gian phục vụ<br>- **Xác nhận toàn bộ quantity** (ví dụ SL 3 → servedCount +1 vì đếm theo **số dòng OrderItem**, không cộng quantity)**<br>- Desktop Kitchen: món biến mất khỏi danh sách chờ mang sau ~3 giây<br>- Desktop Session: món chuyển "Đã phục vụ", servedTotal tăng theo lineTotal | Chỉ WAITER được READY→SERVED. Phải xác nhận **toàn bộ quantity** của dòng OrderItem. **servedCount đếm theo SỐ DÒNG OrderItem (mỗi dòng = 1), không cộng quantity**. servedTotal chỉ cộng SERVED. |
| **DEMO-09** | MANAGER báo "Hết món" (REJECTED) kèm rejectReason — không tự đổi Menu.isAvailable | **Desktop (MANAGER)**<br>**Mobile (WAITER)** | 1. Desktop Kitchen: Chọn món "Chờ" hoặc "Đang nấu"<br>2. Nhấn "Hết món", nhập lý do: "Hết nguyên liệu"<br>3. Quan sát Mobile & Desktop Session | - Món chuyển trạng thái → "Hết món", lưu rejectReason<br>- Desktop Session: món hiển thị "Hết món", **không tính tiền** (servedTotal không đổi)<br>- Mobile: Chạy bàn thấy món bị từ chối, báo khách<br>- **Menu.isAvailable KHÔNG tự động thành false** (cần admin quản trị riêng) | MANAGER được NEW/PREPARING→REJECTED. Bắt buộc rejectReason (trim 1–200 ký tự). Không quản trị kho trong MVP. |
| **DEMO-10** | Xem chi tiết phiên, lịch sử lượt & món, hóa đơn SUM SERVED, yêu cầu thanh toán | **Mobile (WAITER)**<br>**Desktop (MANAGER)** | 1. Cả 2: Mở `/m/sessions/SES-xxx` và `/admin/sessions/SES-xxx`<br>2. Xem cây: Lượt 1 (Bia hơi, Gà nướng), Lượt 2 (Chân gà), Lượt 3 (Nước ngọt, Đậu phộng)...<br>3. Xem hóa đơn: chỉ món "Đã phục vụ" có thành tiền<br>4. Mobile/MANAGER: Nhấn "Yêu cầu thanh toán" (API-08) | - Cây hiển thị đầy đủ: round_number, món, trạng thái, ghi chú, đơn giá snapshot<br>- Hóa đơn: lineTotal ≠ 0 chỉ cho SERVED, grandTotal = servedTotal<br>- Nhấn "Yêu cầu thanh toán": phiên chuyển "Chờ thanh toán" (Cam), khóa gọi món thêm<br>- Desktop Session: nút "Thanh toán" **sáng lên**, nút "Gọi món" ẩn trên Mobile | API-08 cho phép cả WAITER & MANAGER. Chuyển OPEN→BILL_REQUESTED. Kiểm tra: pendingCount=0, servedCount>0 mới cho phép API-10. |
| **DEMO-11** | Thanh toán **Tiền mặt (CASH)** — MANAGER xác nhận, tạo Payment, đóng phiên | **Desktop (MANAGER)**<br>**Mobile (WAITER)** | 1. Desktop: Mở `/admin/sessions/SES-xxx` (đã BILL_REQUESTED)<br>2. Xem hóa đơn xác nhận tổng (ví dụ 125.000)<br>3. Nhấn "Xác nhận thu tiền mặt"<br>4. Nhập Idempotency-Key, xác nhận<br>5. Quan sát Mobile bàn về Trống | - Tạo Payment: PAID, CASH, tổng 125.000, giờ hiện tại, paymentId<br>- Phiên: BILL_REQUESTED → CLOSED, ghi closedAt<br>- Bàn trên cả 2 thiết bị: về Xanh (Trống)<br>- Mobile: không còn thấy phiên, quay về `/m/tables`<br>- Snapshot hóa đơn: chỉ SERVED, đơn giá snapshot, tổng 125.000 | API-10 chỉ MANAGER. Kiểm tra transaction: BILL_REQUESTED + pendingCount=0 + servedCount>0. Không nhận totalAmount từ client. Atomic: Payment + CLOSED cùng transaction. |
| **DEMO-12** | Thanh toán **QR nội bộ (TRANSFER)** — xác nhận thủ công, chống trùng (replay 201 / key mới 409) | **Desktop (MANAGER)** | 1. Desktop: Phiên khác đã BILL_REQUESTED, servedTotal 350.000<br>2. Nhấn "Xác nhận chuyển khoản", Key `pay-001` → thành công (201)<br>3. Gửi lại **ngay** cùng Key `pay-001` (replay)<br>4. Gửi Key **mới** `pay-002` cùng payload | - Lần 1: Tạo Payment TRANSFER, phiên → CLOSED (201)<br>- Lần 2 (replay): Trả **201**, body y hệt lần 1 (cùng paymentId, cùng thời gian), **không tạo Payment mới**<br>- Lần 3 (key mới): **409 PAYMENT_ALREADY_EXISTS** — "Phiên đã có thanh toán"<br>- **Không có QR gateway** — xác nhận hoàn toàn thủ công nhấn nút "Đã nhận tiền" | Idempotency-key scope: (endpoint, sessionId, key). Replay trả 201 y hệt. Key mới khi đã có Payment → 409. TRANSFER = QR nội bộ, xác nhận thủ công. |
| **DEMO-13** | Đóng bàn **không thanh toán** (API-11) — phiên toàn Hủy/Hết món, cả 2 role được phép | **Desktop (MANAGER)**<br>**Mobile (WAITER)** | **Ca 1 (MANAGER):**<br>1. Desktop: Phiên toàn món Hủy/Hết món (servedCount=0)<br>2. Nhấn "Đóng bàn trống"<br><br>**Ca 2 (WAITER - phiên khác tương tự):**<br>1. Mobile: Phiên toàn Hủy/Hết món<br>2. Nhấn "Đóng bàn trống" | - **Cả 2 role thành công** (API-11 cho phép WAITER & MANAGER)<br>- Phiên: OPEN → CLOSED, ghi closedAt<br>- Tổng tiền = 0, **không tạo Payment**<br>- Bàn về Trống (Xanh)<br>- Giữ nguyên lịch sử OrderItem (Hủy/Hết món) | API-11 điều kiện: OPEN + pendingCount=0 + servedCount=0. Toàn hủy/hết hoặc chưa có Order. Mở rộng từ DEC-07/BR-11. Không thêm endpoint mới. |
| **DEMO-14** | Trường hợp biên: SERVED giá 0 đồng → phải dùng API-10 (không dùng API-11), race condition thanh toán | **Desktop (MANAGER)**<br>**Mobile (WAITER)** | **Ca 1 (SERVED giá 0):**<br>1. Phiên có 1 món "Món khuyến mãi" SERVED giá 0<br>2. Đã BILL_REQUESTED → Nhấn "Xác nhận thu tiền mặt" (API-10)<br>3. Tạo Payment 0 đồng, đóng phiên<br><br>**Ca 2 (Race 2 thanh toán):**<br>1. 2 thiết bị Desktop cùng lúc thanh toán CASH/TRANSFER key khác nhau<br>2. Quan sát kết quả | - Ca 1: **Phải dùng API-10** vì servedCount=1 (dù giá 0). Tạo Payment 0 đồng, phiên CLOSED. **Không dùng API-11**.<br>- Ca 2: Request đến trước thắng (201), request sau: 409 `PAYMENT_ALREADY_EXISTS` hoặc `SESSION_NOT_BILL_REQUESTED`. **Chỉ 1 Payment/phiên** (invariant DB). | Phân biệt rõ: API-11 chỉ khi servedCount=0. Có SERVED (dù 0 đồng) → API-08→API-10. Race: DB constraint unique (session_id) trên payments + transaction serialization đảm bảo atomicity. |

---

## CHUẨN BỊ DỮ LIỆU DEMO (SEED DATA)

| Đối tượng | Dữ liệu mẫu | Ghi chú |
|-----------|-------------|---------|
| **Bàn (Table)** | B01..B10, capacity 4, location "Khu A/Khu B" | B01..B03: Trống; B04: Đang phục vụ; B05: Chờ thanh toán |
| **Menu (MenuItem)** | Bia hơi (15.000, BEER, available), Gà nướng (80.000, FOOD, available), Chân gà (60.000, FOOD, available), Nước ngọt (12.000, DRINK, available), Đậu phộng (25.000, FOOD, available), Món đặc biệt (100.000, FOOD, **unavailable**), Món khuyến mãi (0, FOOD, available) | Có 1 món `isAvailable=false` cho DEMO-08 (409 MENU_ITEM_UNAVAILABLE), 1 món giá 0 cho DEMO-14 |
| **Phiên seed sẵn** | **ID số nguyên** (ví dụ: 1, 2, 3, 4) thay vì SES-DEMO-xx — **đồng bộ bộ dữ liệu QA01..09 của TV4 khi bàn giao seed**<br>Session 1: OPEN, 3 món SERVED (tổng 125.000)<br>Session 2: BILL_REQUESTED, servedTotal 350.000<br>Session 3: OPEN, toàn Hủy/Hết món<br>Session 4: OPEN, 1 món SERVED giá 0 | Dùng để demo nhanh các trạng thái chờ mà không phải chạy toàn bộ luồng từ đầu. **ID path dùng số nguyên** (GET `/api/v1/sessions/1`) để khớp fixture TV4. |

---

## CHECKLIST TRƯỚC KHI DEMO

| Mục | Kiểm tra | Done |
|-----|----------|------|
| Môi trường | Backend + Database thật đã deploy, 2 thiết bị cùng mạng, truy cập được IP:5173 | ☐ |
| Seed data | Chạy script seed tạo bàn, menu, 4 phiên demo sẵn | ☐ |
| Mobile Web | `/m/tables`, `/m/sessions/{id}`, `/m/sessions/{id}/order` responsive ≤480px, nút ≥44px, font ≥16px | ☐ |
| Desktop Web | `/admin/tables` (grid màu), `/admin/kitchen` (nhóm món, nút chuyển trạng thái), `/admin/sessions/{id}` (cây lượt→món, hóa đơn, nút thanh toán/đóng) | ☐ |
| Polling | 3 giây khi tab hoạt động, tạm dừng khi ẩn, refresh ngay sau thao tác/hiện tab | ☐ |
| Idempotency | FE tự sinh key cho Order/Payment, hiển thị key trên màn hình để quan sát replay | ☐ |
| Error UI | Hiển thị message tiếng Việt cho 400/403/404/409 (code + message), không chỉ toast chung | ☐ |
| Evidence | Chuẩn bị màn hình ghi hình / chụp ảnh 2 thiết bị đồng thời cho báo cáo | ☐ |

---

## GHI CHÚ KHỚP VỚI MA TRẬN TRUY VẾT & KỊCH BẢN KIỂM THỬ

| DEMO | FR/UC | TC chức năng (TV5-03) | TC billing (TV5-04) |
|------|-------|------------------------|---------------------|
| DEMO-01,02 | FR-01,02 / UC-01 | TC-A01..A06 | — |
| DEMO-03,04 | FR-03,04,05 / UC-02 | TC-B01..B10 | — |
| DEMO-05,06 | FR-11 / UC-03 | TC-D01..D03 | — |
| DEMO-07 | FR-06 / UC-04 | TC-C01..C03 | — |
| DEMO-08 | FR-07,08 / UC-05 | TC-C04..C06 | — |
| DEMO-09 | FR-14 / UC-04,02 | TC-B08, TC-D04, TC-D05 | — |
| DEMO-10 | FR-09,10 / UC-06 | TC-D06, TC-D08 (một phần) | TC-BILL-01,02,03 |
| DEMO-11 | FR-12 / UC-07 | TC-D06 | TC-BILL-04 |
| DEMO-12 | FR-12 / UC-07 | TC-D07 | TC-BILL-05,06,07 |
| DEMO-13 | FR-12 / UC-06a | TC-D08 (ca 2) | TC-BILL-08 |
| DEMO-14 | FR-12 / UC-07,06a | TC-D08 (ca 1,3), TC-B10 | TC-BILL-09,10 |

> **Lưu ý:** Demo trình bày theo thứ tự DEMO-01 → DEMO-14 để kể chuyện luồng nghiệp vụ hoàn chỉnh: **Mở bàn → Gọi món → Hủy món → Bếp làm → Phục vụ → Hết món → Xem hóa đơn → Yêu cầu bill → Thanh toán CASH → Thanh toán TRANSFER (chống trùng) → Đóng không thanh toán → Trường hợp biên (SERVED=0, Race)**. Mỗi DEMO khoảng 1–2 phút, tổng demo ~20 phút.