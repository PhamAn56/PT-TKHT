# API Contract `/api/v1` — `TV3-02` (Tuần 2)

> Bám **00_CONTRACT v2.0** (mục 3, 4, 5). Không đổi tên trường / Enum / endpoint. Phần nào là **chi tiết mới bổ sung** (không có trong v2.0) được đánh dấu 🆕 và liệt kê ở mục 7 để nhóm duyệt bằng CR.
> Ví dụ request/response thật: `docs/mock-data.json` (sinh tự động từ mock server, luôn khớp code).
> Type TypeScript: `frontend/src/types/dto.ts` ≡ `backend/src/domain/dto.ts`.

## 1. Quy ước chung

| Mục | Quy ước |
| :--- | :--- |
| Base URL | `http://<IP-laptop>:3000/api/v1` (FE dev proxy `/api` → `:3000`) |
| Header | `X-Role: WAITER \| MANAGER` (mọi request) · `Idempotency-Key: <uuid>` (API-04, API-10) · `Content-Type: application/json` |
| 🆕 Bọc response | Thành công: `{ "data": <object \| array> }` · Lỗi: `{ "error": { "code", "message" } }` |
| ID | 🆕 Số nguyên (`SERIAL`) |
| Tiền | Số nguyên VND, BE tự tính (`lineTotal`, `grandTotal`, `totalAmount`) — **không nhận số tiền từ client** |
| Thời gian | ISO 8601 có offset `+07:00`, VD `2026-12-05T19:05:00.000+07:00` |
| Idempotency | Cùng `(endpoint, sessionId, key)` → trả lại **y hệt** response lần đầu (201), không tạo bản ghi mới. Chỉ lưu khi thành công. FE sinh key mới sau mỗi lần thành công, giữ key cũ khi retry. |

## 2. Mã lỗi chuẩn

| HTTP | `code` | Khi nào |
| :--- | :--- | :--- |
| 400 | `VALIDATION_ERROR` | Body/param/query sai kiểu, ngoài khoảng, `REJECTED` thiếu `rejectReason` |
| 400 | `IDEMPOTENCY_KEY_REQUIRED` | API-04, API-10 thiếu header |
| 403 | `ROLE_REQUIRED` | Thiếu / sai giá trị `X-Role` |
| 403 | `FORBIDDEN_ROLE` | Đúng role hợp lệ nhưng không được phép (VD `MANAGER` mở bàn, `WAITER` bấm `READY`) |
| 404 | `TABLE_NOT_FOUND`, `SESSION_NOT_FOUND`, `ORDER_ITEM_NOT_FOUND`, `MENU_ITEM_NOT_FOUND` | Không tìm thấy |
| 409 | `SESSION_ALREADY_ACTIVE` | Bàn đã có phiên chưa đóng (DEC-01, BR-03) |
| 409 | `SESSION_NOT_OPEN` | Tạo Order / yêu cầu thanh toán khi phiên không `OPEN`; đóng phiên đã `CLOSED` (BR-04, BR-11) |
| 409 | `SESSION_NOT_BILL_REQUESTED` | Thanh toán khi chưa gửi yêu cầu |
| 409 | `SESSION_EMPTY` | Yêu cầu thanh toán phiên chưa gọi món → dùng API-11 |
| 409 | `SESSION_NOT_EMPTY` | Đóng bàn trống khi đã có Order |
| 409 | `ITEMS_NOT_SERVED` | Còn món `NEW/PREPARING/READY` (DEC-07) |
| 409 | `INVALID_STATUS_TRANSITION` | Chuyển trạng thái `OrderItem` sai sơ đồ (DEC-03, BR-07) |
| 409 | `MENU_ITEM_UNAVAILABLE` | Gọi món `isAvailable = false` |
| 409 | `PAYMENT_ALREADY_EXISTS` | Phiên đã có Payment (BR-10) |

**Thứ tự kiểm tra** (để FE/BE/test ra cùng mã lỗi): `X-Role` → role theo endpoint → `Idempotency-Key` → validate body → tồn tại (404) → nghiệp vụ (409).

## 3. Quyền theo endpoint

| API | WAITER | MANAGER |
| :--- | :---: | :---: |
| 01 `GET /tables` · 03 `GET /menu-items` · 05 `GET /dining-sessions/{id}` · 09 `GET .../bill` | ✓ | ✓ |
| 02 mở bàn · 04 tạo Order | ✓ | ✗ |
| 06 `GET /order-items` (bảng bếp) · 10 thanh toán | ✗ | ✓ |
| 08 yêu cầu thanh toán · 11 đóng bàn trống | ✓ | ✓ |
| 07 `PATCH /order-items/{id}/status` | `NEW→CANCELLED`, `READY→SERVED` | `NEW→PREPARING`, `NEW→REJECTED`, `PREPARING→READY`, `PREPARING→REJECTED` |

Ma trận API-07 nằm ở `ORDER_ITEM_TRANSITIONS` trong `domain/contract.ts` — FE dùng `nextStatusesFor()` để hiện nút, BE dùng `checkOrderItemTransition()` để chặn.

## 4. Chi tiết endpoint

### API-01 `GET /tables` → `200 { data: TableDto[] }`
`displayStatus` suy ra từ phiên chưa đóng (TECH-04). 🆕 `activeSession` kèm `pendingItemCount`, `readyItemCount` để sơ đồ bàn hiện "🔔 n món sẵn sàng" mà không cần gọi thêm API.

### API-02 `POST /tables/{tableId}/dining-sessions` → `201 { data: DiningSessionDto }`
Body: `{ guestCount: 1..50, note?: string ≤200 }`. Lỗi: 404 `TABLE_NOT_FOUND`, 409 `SESSION_ALREADY_ACTIVE` (BE bắt lỗi unique `23505` của partial index → 409, kể cả khi 2 máy bấm cùng lúc).

### API-03 `GET /menu-items` → `200 { data: MenuItemDto[] }`
Trả cả món `isAvailable = false` để UI hiện "Tạm hết".

### API-04 `POST /dining-sessions/{sessionId}/orders` → `201 { data: OrderDto }`
Header `Idempotency-Key`. Body: `{ note?, items: [{ menuItemId, quantity: 1..99, note? }] (1..30 dòng) }`.
BE: `roundNumber = số Order hiện có + 1`; mỗi dòng `status = NEW`, `unitPrice = menu_items.price` tại thời điểm gọi (DEC-02). Lỗi: 409 `SESSION_NOT_OPEN`, `MENU_ITEM_UNAVAILABLE`; 404 `MENU_ITEM_NOT_FOUND`. Cả Order thất bại nếu 1 dòng lỗi (transaction).

### API-05 `GET /dining-sessions/{sessionId}` → `200 { data: SessionDetailDto }`
Gồm `table`, `orders[].items[]`, `payment | null` và 🆕 `summary { servedTotal, pendingItemCount, canRequestBill, canCloseEmpty }` để FE bật/tắt nút mà không tự tính lại quy tắc.

### API-06 `GET /order-items?status=NEW,PREPARING,READY` → `200 { data: KitchenItemDto[] }`
`status` mặc định `NEW,PREPARING,READY`. Sắp xếp theo `orderedAt` tăng dần (món gọi trước làm trước). Mỗi dòng kèm `tableCode`, `roundNumber`, `category` (lọc Bia / Đồ nhậu).

### API-07 `PATCH /order-items/{itemId}/status` → `200 { data: OrderItemDto }`
Body: `{ status, rejectReason? }` — `rejectReason` bắt buộc khi `REJECTED`. Lỗi: 409 `INVALID_STATUS_TRANSITION`, 403 `FORBIDDEN_ROLE`. Cập nhật `updatedAt`.

### API-08 `POST /dining-sessions/{sessionId}/bill-request` → `200 { data: DiningSessionDto }`
Điều kiện: `OPEN`, có ≥ 1 món, không còn món `NEW/PREPARING/READY`. Lỗi: `SESSION_NOT_OPEN`, `SESSION_EMPTY`, `ITEMS_NOT_SERVED`.

### API-09 `GET /dining-sessions/{sessionId}/bill` → `200 { data: BillDto }`
Liệt kê **mọi** dòng món (kể cả `CANCELLED/REJECTED` với `lineTotal = 0`, `billable = false`) để đối soát (DEC-04). `grandTotal = subtotal = Σ SERVED`, `discount = 0`, `vat = 0`. `blockingItemCount` cho Desktop cảnh báo DEC-07. Gọi được ở mọi trạng thái phiên.

### API-10 `POST /dining-sessions/{sessionId}/payments` → `201 { data: { payment, session } }`
Header `Idempotency-Key`. Body `{ method: CASH | TRANSFER }`. Điều kiện: chưa có Payment → `BILL_REQUESTED` → không còn món chờ. BE tự tính `totalAmount`; trong **1 transaction**: `INSERT payments` + `UPDATE dining_sessions SET status='CLOSED', closed_at=now()`. Bàn tự về `AVAILABLE`.

### API-11 `POST /dining-sessions/{sessionId}/close-empty` → `200 { data: DiningSessionDto }`
Điều kiện: phiên chưa `CLOSED` và **chưa có Order nào**. Không tạo Payment. Lỗi: `SESSION_NOT_EMPTY`, `SESSION_NOT_OPEN`.

## 5. Đồng bộ 2 thiết bị (TECH-03)
- `usePolling(fn)` gọi lại mỗi **3 s**, dừng khi `document.hidden`, gọi ngay khi tab hiện lại, hủy request cũ bằng `AbortController`.
- Sau mỗi thao tác thành công, màn hình gọi `refresh()` để cập nhật ngay.
- Màn hình nào poll API nào: `/m/tables`, `/admin/tables` → API-01 · `/m/sessions/{id}` → API-05 · `/admin/kitchen` → API-06 · `/admin/sessions/{id}` → API-05 + API-09.

## 6. Mock mode cho TV2
`cd frontend && npm run dev:mock` → toàn bộ 6 màn hình chạy bằng `MockServer` in-memory (cùng quy tắc với BE). Reload trang = reset dữ liệu.

## 7. 🆕 Điểm bổ sung cần nhóm duyệt (đề xuất ghi CR-01)
| # | Nội dung | Lý do | Ảnh hưởng |
| :--- | :--- | :--- | :--- |
| 1 | Bọc response `{ data }`; ID là số nguyên | v2.0 chưa chốt | TV2, TV4, TV5 |
| 2 | Thêm mã lỗi `ROLE_REQUIRED`, `SESSION_NOT_BILL_REQUESTED`, `SESSION_EMPTY`, `SESSION_NOT_EMPTY`, `ITEMS_NOT_SERVED`, `MENU_ITEM_UNAVAILABLE`, `IDEMPOTENCY_KEY_REQUIRED` | v2.0 chỉ có ví dụ `SESSION_ALREADY_ACTIVE` | TV4, TV5 |
| 3 | Field dẫn xuất: `TableDto.activeSession`, `SessionDetailDto.summary`, `OrderItemDto.menuItemName/lineTotal`, `KitchenItemDto.tableCode/roundNumber/category` | Giảm số lần gọi API khi polling 3 s | TV2, TV4 |
| 4 | API-10 yêu cầu phiên đã `BILL_REQUESTED` | Bám luồng UC-06 → UC-07 | TV1, TV4, TV5 |
| 5 | **Câu hỏi mở:** phiên có Order nhưng mọi món đều `CANCELLED/REJECTED` → hiện phải đi luồng thanh toán 0 ₫ (tạo Payment `totalAmount = 0`). Có cho phép `close-empty` trường hợp này không? | DEC-07 chỉ nói "chưa gọi món nào" | TV1 quyết |
| 6 | Bảng hạ tầng `idempotency_keys` (không phải thực thể nghiệp vụ) | Cần để replay đúng response | TV4 |
