# API Contract — Hệ thống Quản lý Nhà hàng Bia hơi (v2.1)

> **Nguồn chuẩn:** [CONTRACT.md](../CONTRACT.md) (`00_CONTRACT v2.1` + CR-01..05), [W2_W3_TEAM_Master_Baseline_v1.md](./W2_W3_TEAM_Master_Baseline_v1.md) (A.4–A.8) và [W4_Implementation_Baseline_v1.md](./W4_Implementation_Baseline_v1.md) (phân tầng Backend & đặc tả M1–M4).
> Tài liệu này **không tạo thêm quy tắc**: nếu có mâu thuẫn thì `CONTRACT.md` thắng. Kiểu dữ liệu TypeScript chính thức nằm ở `backend/src/shared/{contract,dto}.ts` (giống hệt bản `frontend/`).
> **Phân tầng Backend đã xác nhận:** TV4 (Việt) phụ trách Database, Repository/Data Access Layer, Transaction Helper và DB Integration Tests; TV3 (Huy) phụ trách API Layer, Business Service Layer, Guard và Idempotency nghiệp vụ.

---

## 0. Trạng thái triển khai

| Hạng mục | Trạng thái |
|---|---|
| Schema PostgreSQL + Drizzle, migration `backend/drizzle/0000_*.sql`, seed demo, fixture QA, `db:verify` (25 ca constraint) | **Đã làm**, đã chạy trên PostgreSQL thật |
| Tầng route Express: đọc/kiểm tra `X-Role`, kiểm quyền endpoint, `Idempotency-Key` (thiếu/blank/>128), validate Zod, parse ID, chuẩn hóa lỗi `{ error }` | **Đã làm** (`backend/src/shared/http.ts`, `modules/*/routes.ts`) |
| Service nghiệp vụ thật của 11 API (truy vấn DB, guard, transaction, idempotency replay) | **Đã làm** (`modules/*/service.ts`). `backend/src/server.ts` dùng `createDbServices()` khi có `DATABASE_URL`; chỉ khi thiếu biến này mới trả `501 NOT_IMPLEMENTED` |
| Helper `withSessionLock` (`SELECT ... FOR UPDATE` trên `dining_sessions`) | **Đã dùng** ở API-04, 07, 08, 10, 11 |
| Helper `withReadSnapshot` (`REPEATABLE READ`, `READ ONLY`) | **Đã dùng** ở API-01, 05, 09 (`INT-12`) |

> Có schema và tài liệu này **không** có nghĩa backend đã hoàn tất. `501 NOT_IMPLEMENTED` chỉ được phép tồn tại ở scaffold, không được còn ở backend đã nghiệm thu (CONTRACT.md §12).

**Lỗi hạ tầng (`CR-06`, CONTRACT.md §12):** path không tồn tại → `404 ENDPOINT_NOT_FOUND`; lỗi không mong đợi → `500 INTERNAL_ERROR`; PostgreSQL không sẵn sàng → `503 SERVICE_UNAVAILABLE`. Không dùng các mã này thay cho mã lỗi nghiệp vụ.

---

## 1. Quy ước chung

- **Base URL:** `http://<host>:3000/api/v1` (health check: `GET /health` nằm ngoài `/api/v1`).
- **Header bắt buộc ở mọi API:** `X-Role: WAITER | MANAGER`.
- **Header có body:** `Content-Type: application/json`.
- **`Idempotency-Key`:** bắt buộc ở API-04 và API-10; sau `trim` không rỗng, tối đa 128 ký tự.
- **Thành công:** `{ "data": ... }`. **Lỗi:** `{ "error": { "code": "...", "message": "..." } }`. Test kiểm `status` và `code`, không kiểm câu chữ `message`.
- **Kiểu dữ liệu:** ID = số nguyên `1 .. 2_147_483_647`; tiền = số nguyên VND không âm; thời gian = ISO 8601 có offset `+07:00` (DB lưu `TIMESTAMPTZ`, test so sánh thời điểm, không so sánh chuỗi); trường nullable trả tường minh `null`.
- **Không có** `Order.status`, `Table.status`, `subtotal` trong DB. `displayStatus` của bàn là giá trị dẫn xuất.
- **Ví dụ** dưới đây dùng ID minh họa; không phải dữ liệu seed thật.
- **Thứ tự sắp xếp:** chỉ API-06 (`orderedAt ASC, id ASC`) được chốt trong baseline. Thứ tự ở API-01 (`code`), API-03 (`id`), API-05 (`roundNumber`, `id`) và API-09 (`roundNumber`, `orderItemId`) là **đề xuất của TV4 để kết quả ổn định**, cần TV3/TV1 xác nhận.

### 1.1. Ma trận role

| API | Method & path (sau `/api/v1`) | WAITER | MANAGER |
|---|---|:-:|:-:|
| 01 | `GET /tables` | ✓ | ✓ |
| 02 | `POST /tables/{tableId}/dining-sessions` | ✓ | ✗ |
| 03 | `GET /menu-items` | ✓ | ✓ |
| 04 | `POST /dining-sessions/{sessionId}/orders` | ✓ | ✗ |
| 05 | `GET /dining-sessions/{sessionId}` | ✓ | ✓ |
| 06 | `GET /order-items` | ✗ | ✓ |
| 07 | `PATCH /order-items/{itemId}/status` | theo cặp chuyển | theo cặp chuyển |
| 08 | `POST /dining-sessions/{sessionId}/bill-request` | ✓ | ✓ |
| 09 | `GET /dining-sessions/{sessionId}/bill` | ✓ | ✓ |
| 10 | `POST /dining-sessions/{sessionId}/payments` | ✗ | ✓ |
| 11 | `POST /dining-sessions/{sessionId}/close-empty` | ✓ | ✓ |

Path `/close-empty` được giữ nguyên để tương thích; nhãn UI là **"Đóng phiên không thanh toán"**.

### 1.2. Thuật ngữ guard

- `pending` = số **dòng** `OrderItem` có `status` ∈ `NEW | PREPARING | READY` (không phải tổng `quantity`).
- `served` = số dòng `SERVED`. Chỉ dùng nội bộ (`servedCount`), **không** expose.
- Tuyệt đối không dùng `totalAmount === 0` thay cho `served === 0` (món `SERVED` giá 0 vẫn tính là đã phục vụ).

### 1.3. Thứ tự kiểm tra lỗi (áp dụng cho mọi API)

1. `X-Role` thiếu/sai → `403 ROLE_REQUIRED`
2. Quyền endpoint → `403 FORBIDDEN_ROLE`
3. `Idempotency-Key` (chỉ API-04/10): thiếu/blank → `400 IDEMPOTENCY_KEY_REQUIRED`; > 128 ký tự → `400 VALIDATION_ERROR`
4. Validate param / query / body → `400 VALIDATION_ERROR`
5. Replay / conflict idempotency (chỉ API-04/10) → `201` replay hoặc `409 IDEMPOTENCY_KEY_CONFLICT`
6. Tồn tại tài nguyên → `404 *_NOT_FOUND`
7. Business guard → `409` / `403` (chi tiết từng API bên dưới)

Quyền luôn được kiểm **trước** khi tra cứu replay.

---

## 2. Bảng mã lỗi

| HTTP | Code | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Param/query/body sai kiểu hoặc giới hạn; `rejectReason` thiếu/blank; `Idempotency-Key` > 128 ký tự; tràn số tiền INT32; JSON không hợp lệ |
| 400 | `IDEMPOTENCY_KEY_REQUIRED` | Thiếu/blank `Idempotency-Key` ở API-04/10 |
| 403 | `ROLE_REQUIRED` | Thiếu hoặc sai giá trị `X-Role` |
| 403 | `FORBIDDEN_ROLE` | Role hợp lệ nhưng không được gọi endpoint / không được thực hiện cặp chuyển |
| 404 | `TABLE_NOT_FOUND` | Không có `tableId` |
| 404 | `SESSION_NOT_FOUND` | Không có `sessionId` |
| 404 | `MENU_ITEM_NOT_FOUND` | Không có `menuItemId` |
| 404 | `ORDER_ITEM_NOT_FOUND` | Không có `itemId` |
| 409 | `SESSION_ALREADY_ACTIVE` | Bàn đã có phiên chưa `CLOSED` |
| 409 | `SESSION_NOT_OPEN` | Thao tác cần `OPEN` nhưng phiên là `BILL_REQUESTED`/`CLOSED` |
| 409 | `SESSION_NOT_BILL_REQUESTED` | API-10 khi phiên chưa `BILL_REQUESTED` |
| 409 | `ITEMS_NOT_SERVED` | Còn dòng `NEW/PREPARING/READY` ở API-08/10/11 |
| 409 | `SESSION_EMPTY` | Không có dòng `SERVED` ở API-08/10 |
| 409 | `SESSION_NOT_EMPTY` | Có ≥ 1 dòng `SERVED` ở API-11 |
| 409 | `INVALID_STATUS_TRANSITION` | Cặp chuyển trạng thái món không hợp lệ |
| 409 | `MENU_ITEM_UNAVAILABLE` | Món `isAvailable = false` |
| 409 | `PAYMENT_ALREADY_EXISTS` | Phiên đã có Payment (khác key) |
| 409 | `IDEMPOTENCY_KEY_CONFLICT` | Trùng `(route, sessionId, key)` đã thành công nhưng khác payload chuẩn hóa |
| 501 | `NOT_IMPLEMENTED` | Chỉ ở scaffold chưa gắn DB |

Không dùng các mã cũ: `UNSERVED_ITEMS_REMAINING`, `HAS_UNFINISHED_ITEMS`, `ITEM_NOT_AVAILABLE`, `SESSION_CLOSED`.

---

## 3. Đặc tả 11 API

### API-01 — Danh sách bàn
`GET /tables` · Role: `WAITER`, `MANAGER` · Module `tables`

**Response `200`** `{ data: TableDto[] }` (sắp xếp theo `code` tăng dần)

```json
{
  "data": [
    { "id": 1, "code": "B01", "location": "Tầng 1", "capacity": 4,
      "displayStatus": "AVAILABLE", "activeSession": null },
    { "id": 2, "code": "B02", "location": "Tầng 1", "capacity": 4,
      "displayStatus": "OCCUPIED",
      "activeSession": { "id": 2, "status": "OPEN", "guestCount": 4,
        "openedAt": "2026-12-11T20:15:00+07:00", "pendingItemCount": 3, "readyItemCount": 1 } }
  ]
}
```

- `displayStatus` dẫn xuất: không có phiên chưa `CLOSED` → `AVAILABLE`; phiên `OPEN` → `OCCUPIED`; phiên `BILL_REQUESTED` → `BILLING`.
- `readyItemCount` đếm riêng dòng `READY`.
- Lỗi: `403 ROLE_REQUIRED`.

### API-02 — Mở bàn
`POST /tables/{tableId}/dining-sessions` · Role: `WAITER` · Module `tables`

**Request body** `{ "guestCount": 4, "note": "Khách quen" }` — `guestCount` bắt buộc, số nguyên 1–50 (không ràng buộc theo `capacity`); `note` tùy chọn ≤ 200 ký tự sau `trim`.

**Response `201`** `{ data: DiningSessionDto }`

```json
{ "data": { "id": 5, "tableId": 1, "guestCount": 4, "status": "OPEN",
  "openedAt": "2026-12-11T21:00:00+07:00", "closedAt": null, "note": "Khách quen" } }
```

**Thứ tự lỗi:** `403 ROLE_REQUIRED` → `403 FORBIDDEN_ROLE` (MANAGER) → `400 VALIDATION_ERROR` → `404 TABLE_NOT_FOUND` → `409 SESSION_ALREADY_ACTIVE`.

**Transaction:** không khóa bi quan. Dựa vào partial unique index `dining_sessions_one_active_per_table_idx` (`UNIQUE (table_id) WHERE status <> 'CLOSED'`). Bắt lỗi PostgreSQL `23505` **đúng constraint này** để trả `SESSION_ALREADY_ACTIVE`; các lỗi `23505` khác phải trả lỗi hệ thống, không map nhầm.

### API-03 — Thực đơn
`GET /menu-items` · Role: `WAITER`, `MANAGER` · Module `ordering`

**Response `200`** `{ data: MenuItemDto[] }` (gồm cả món `isAvailable: false`; sắp xếp `id` tăng dần)

```json
{ "data": [
  { "id": 1, "name": "Bia hơi", "category": "BEER", "unit": "cốc", "price": 15000, "isAvailable": true },
  { "id": 5, "name": "Món tạm hết", "category": "FOOD", "unit": "đĩa", "price": 50000, "isAvailable": false }
] }
```

Lỗi: `403 ROLE_REQUIRED`.

### API-04 — Gọi món / gọi thêm
`POST /dining-sessions/{sessionId}/orders` · Role: `WAITER` · Module `ordering` · **Idempotent**

**Header:** `Idempotency-Key: <uuid>` (bắt buộc)

**Request body**
```json
{ "note": "Ra nhanh", "items": [
  { "menuItemId": 1, "quantity": 3 },
  { "menuItemId": 2, "quantity": 1, "note": "Ít cay" }
] }
```
- `items`: 1–30 dòng; `quantity` 1–99; `note` ≤ 200 ký tự sau `trim`.
- Các dòng cùng `menuItemId` trong payload được giữ **riêng biệt** (không tự gộp).
- Client **không** gửi đơn giá hay tổng tiền; giá luôn lấy từ `menu_items` ở backend.

**Response `201`** `{ data: OrderDto }`
```json
{ "data": { "id": 7, "sessionId": 5, "roundNumber": 1, "createdAt": "2026-12-11T21:05:00+07:00", "note": "Ra nhanh",
  "items": [
    { "id": 21, "orderId": 7, "menuItemId": 1, "menuItemName": "Bia hơi", "quantity": 3, "unitPrice": 15000,
      "lineTotal": 45000, "status": "NEW", "rejectReason": null, "note": null, "updatedAt": "2026-12-11T21:05:00+07:00" },
    { "id": 22, "orderId": 7, "menuItemId": 2, "menuItemName": "Gà nướng", "quantity": 1, "unitPrice": 80000,
      "lineTotal": 80000, "status": "NEW", "rejectReason": null, "note": "Ít cay", "updatedAt": "2026-12-11T21:05:00+07:00" }
  ] } }
```

**Thứ tự lỗi (theo `CONTRACT.md §12` và `W4_Implementation_Baseline_v1.md §6B`):** `ROLE_REQUIRED` → `FORBIDDEN_ROLE` → `IDEMPOTENCY_KEY_REQUIRED` / `VALIDATION_ERROR` (key > 128) → `VALIDATION_ERROR` (param/body) → replay (`201`) / `409 IDEMPOTENCY_KEY_CONFLICT` → `404 SESSION_NOT_FOUND` → `404 MENU_ITEM_NOT_FOUND` (mọi `menuItemId` phải tồn tại) → `409 SESSION_NOT_OPEN` → `409 MENU_ITEM_UNAVAILABLE` → `400 VALIDATION_ERROR` (tràn tiền INT32).

**Giới hạn tiền (INT32):** tổng `quantity × unitPrice` của **toàn bộ dòng lịch sử** trong phiên (kể cả `CANCELLED/REJECTED`) cộng với Order mới không được vượt `2_147_483_647`. Vượt → `400 VALIDATION_ERROR` trước khi ghi DB. Phép nhân/cộng phải an toàn tràn số (dùng `BigInt` hoặc so sánh theo từng bước), không để tràn trước khi so sánh.

**Transaction:** một transaction duy nhất: `SELECT ... FROM dining_sessions WHERE id = $1 FOR UPDATE` → **sau khi giữ lock** kiểm tra lại replay/conflict, tồn tại `session` và toàn bộ `menuItem`, trạng thái `OPEN`, `isAvailable` của món, overflow → cấp `roundNumber = MAX(round_number) + 1` trong lock → ghi `orders` + toàn bộ `order_items` (snapshot giá, `status = NEW`) + `idempotency_keys` (route, sessionId, key, hash, `201`, body). Mọi lỗi → rollback, không ghi Order dở dang.

**Idempotency:** xem §4.

### API-05 — Chi tiết phiên
`GET /dining-sessions/{sessionId}` · Role: `WAITER`, `MANAGER` · Module `tables`

**Response `200`** `{ data: SessionDetailDto }`
```json
{ "data": {
  "id": 5, "tableId": 1, "guestCount": 4, "status": "OPEN",
  "openedAt": "2026-12-11T21:00:00+07:00", "closedAt": null, "note": null,
  "table": { "id": 1, "code": "B01" },
  "orders": [ { "id": 7, "sessionId": 5, "roundNumber": 1, "createdAt": "2026-12-11T21:05:00+07:00", "note": null, "items": [] } ],
  "summary": { "servedTotal": 45000, "pendingItemCount": 0, "canRequestBill": true, "canCloseEmpty": false },
  "payment": null
} }
```
- `orders` sắp xếp theo `roundNumber` tăng dần; `items` theo `id` tăng dần.
- `canRequestBill = OPEN && pending = 0 && served > 0`; `canCloseEmpty = OPEN && pending = 0 && served = 0`. Frontend chỉ dựa vào hai flag này.
- Cho phép đọc mọi trạng thái phiên (kể cả `CLOSED`), không phụ thuộc guard thao tác ghi.
- Lỗi: `403 ROLE_REQUIRED` → `400 VALIDATION_ERROR` → `404 SESSION_NOT_FOUND`.

### API-06 — Danh sách món cho Bếp/Quầy bia
`GET /order-items?status=NEW,PREPARING,READY` · Role: `MANAGER` · Module `service`

**Query:** `status` tùy chọn, danh sách trạng thái phân tách bằng dấu phẩy; mặc định `NEW,PREPARING,READY`. Giá trị ngoài 6 trạng thái hợp lệ → `400 VALIDATION_ERROR`.
**Sắp xếp:** `orderedAt ASC, id ASC`.

**Response `200`** `{ data: KitchenItemDto[] }` (`OrderItemDto` + `sessionId, tableCode, roundNumber, category, orderedAt`; `orderedAt` = `orders.created_at`)
```json
{ "data": [ { "id": 21, "orderId": 7, "menuItemId": 1, "menuItemName": "Bia hơi", "quantity": 3, "unitPrice": 15000,
  "lineTotal": 45000, "status": "NEW", "rejectReason": null, "note": null, "updatedAt": "2026-12-11T21:05:00+07:00",
  "sessionId": 5, "tableCode": "B01", "roundNumber": 1, "category": "BEER", "orderedAt": "2026-12-11T21:05:00+07:00" } ] }
```
Lỗi: `403 ROLE_REQUIRED` → `403 FORBIDDEN_ROLE` (WAITER) → `400 VALIDATION_ERROR`.

### API-07 — Cập nhật trạng thái món
`PATCH /order-items/{itemId}/status` · Role: theo **cặp chuyển** · Module `service`

**Request body** `{ "status": "REJECTED", "rejectReason": "Hết món" }` — `rejectReason` bắt buộc khi `status = REJECTED` (1–200 ký tự sau `trim`; toàn khoảng trắng → `400`).

| Từ | Sang | Role | Điều kiện |
|---|---|---|---|
| `NEW` | `PREPARING` | MANAGER | Phiên `OPEN` |
| `PREPARING` | `READY` | MANAGER | Phiên `OPEN` |
| `READY` | `SERVED` | WAITER | Phiên `OPEN`, xác nhận toàn bộ `quantity` |
| `NEW` | `CANCELLED` | WAITER | Phiên `OPEN`, hủy toàn bộ `quantity` |
| `NEW` | `REJECTED` | MANAGER | Phiên `OPEN`, `rejectReason` hợp lệ |
| `PREPARING` | `REJECTED` | MANAGER | Phiên `OPEN`, `rejectReason` hợp lệ |

Mọi cặp khác (kể cả tự chuyển sang chính nó) → `409 INVALID_STATUS_TRANSITION`. `SERVED`, `CANCELLED`, `REJECTED` là trạng thái cuối. `REJECTED` **không** tự đổi `MenuItem.isAvailable`.

**Response `200`** `{ data: OrderItemDto }` (`updatedAt` do service cập nhật khi đổi trạng thái; `rejectReason` được lưu dạng đã `trim`).

**Thứ tự lỗi:** `ROLE_REQUIRED` → `FORBIDDEN_ROLE` (role không hợp lệ ở mức endpoint) → `400 VALIDATION_ERROR` → `404 ORDER_ITEM_NOT_FOUND` → `409 SESSION_NOT_OPEN` → `409 INVALID_STATUS_TRANSITION` → `403 FORBIDDEN_ROLE` (sai role cho cặp chuyển).

**Transaction:** tìm session của item, `FOR UPDATE` hàng `dining_sessions`, **đọc lại** item/phiên sau lock rồi mới kiểm tra guard và cập nhật.

### API-08 — Gửi yêu cầu thanh toán
`POST /dining-sessions/{sessionId}/bill-request` · Role: `WAITER`, `MANAGER` · Module `billing` · Không có body

**Response `200`** `{ data: DiningSessionDto }` (`status = BILL_REQUESTED`).

**Guard sau khi lock:** phiên `OPEN` (`409 SESSION_NOT_OPEN`) → `pending = 0` (`409 ITEMS_NOT_SERVED`) → `served > 0` (`409 SESSION_EMPTY`).

**Transaction:** `FOR UPDATE` hàng phiên → tính `pending/served` **sau lock** → `UPDATE dining_sessions SET status = 'BILL_REQUESTED'`. Không có đường quay lại `OPEN`.

### API-09 — Phiếu tính tiền
`GET /dining-sessions/{sessionId}/bill` · Role: `WAITER`, `MANAGER` · Module `billing`

**Response `200`** `{ data: BillDto }`
```json
{ "data": { "sessionId": 5, "tableCode": "B01", "sessionStatus": "OPEN",
  "lines": [
    { "orderItemId": 21, "roundNumber": 1, "menuItemName": "Bia hơi", "quantity": 3, "unitPrice": 15000,
      "lineTotal": 45000, "status": "SERVED", "billable": true, "rejectReason": null },
    { "orderItemId": 22, "roundNumber": 1, "menuItemName": "Gà nướng", "quantity": 1, "unitPrice": 80000,
      "lineTotal": 0, "status": "REJECTED", "billable": false, "rejectReason": "Hết gà" },
    { "orderItemId": 23, "roundNumber": 2, "menuItemName": "Chân gà", "quantity": 2, "unitPrice": 60000,
      "lineTotal": 0, "status": "CANCELLED", "billable": false, "rejectReason": null }
  ],
  "subtotal": 45000, "discount": 0, "vat": 0, "grandTotal": 45000, "blockingItemCount": 0 } }
```
- `lines` gồm **mọi** dòng của phiên (để đối soát), sắp xếp `roundNumber ASC, orderItemId ASC`.
- `billable = (status === 'SERVED')`; `lineTotal = billable ? quantity × unitPrice : 0` (món `SERVED` giá 0 vẫn `billable = true`, `lineTotal = 0`).
- `subtotal = grandTotal = summary.servedTotal`; `discount = 0`, `vat = 0`.
- `blockingItemCount` = số dòng `NEW/PREPARING/READY`.
- Chỉ đọc, không phụ thuộc guard ghi; xem được mọi trạng thái phiên.
- Lỗi: `403 ROLE_REQUIRED` → `400 VALIDATION_ERROR` → `404 SESSION_NOT_FOUND`.

### API-10 — Xác nhận thanh toán & đóng bàn
`POST /dining-sessions/{sessionId}/payments` · Role: `MANAGER` · Module `billing` · **Idempotent**

**Header:** `Idempotency-Key: <uuid>` (bắt buộc). **Request body** `{ "method": "CASH" }` (`CASH | TRANSFER`). Client không gửi số tiền.

**Response `201`** `{ data: { payment: PaymentDto, session: DiningSessionDto } }`
```json
{ "data": {
  "payment": { "id": 3, "sessionId": 5, "totalAmount": 45000, "method": "CASH", "paidAt": "2026-12-11T21:40:00+07:00", "status": "PAID" },
  "session": { "id": 5, "tableId": 1, "guestCount": 4, "status": "CLOSED", "openedAt": "2026-12-11T21:00:00+07:00",
    "closedAt": "2026-12-11T21:40:00+07:00", "note": null }
} }
```

**Thứ tự lỗi:** `ROLE_REQUIRED` → `FORBIDDEN_ROLE` (WAITER) → `IDEMPOTENCY_KEY_REQUIRED`/`VALIDATION_ERROR` → `VALIDATION_ERROR` (body) → replay (`201`) / `409 IDEMPOTENCY_KEY_CONFLICT` → `404 SESSION_NOT_FOUND` → `409 PAYMENT_ALREADY_EXISTS` → `409 SESSION_NOT_BILL_REQUESTED` → `409 ITEMS_NOT_SERVED` → `409 SESSION_EMPTY`.

- `totalAmount` do backend tự tính lúc chốt = `SUM(quantity × unit_price_snapshot)` chỉ trên dòng `SERVED`. Có thể bằng `0` (chỉ có món 0 đồng đã `SERVED`).
- Phiên `CLOSED` đã có Payment: cùng key + cùng payload → replay `201` y nguyên; khác key → `409 PAYMENT_ALREADY_EXISTS`.

**Transaction (nguyên tử):** `FOR UPDATE` hàng phiên → **sau lock** kiểm tra lại replay, `PAYMENT_ALREADY_EXISTS`, trạng thái, `pending`, `served` → `INSERT payments (status = 'PAID')` + `UPDATE dining_sessions SET status = 'CLOSED', closed_at = now()` + `INSERT idempotency_keys`. Constraint `payments.session_id UNIQUE` là lớp bảo vệ cuối; hai request khác key chạy đồng thời phải cho đúng 1 `201` và 1 `409 PAYMENT_ALREADY_EXISTS`.

### API-11 — Đóng phiên không thanh toán
`POST /dining-sessions/{sessionId}/close-empty` · Role: `WAITER`, `MANAGER` · Module `billing` · Không có body

**Response `200`** `{ data: DiningSessionDto }` (`status = CLOSED`, `closedAt` có giá trị, **không** tạo Payment, giữ nguyên lịch sử Order/OrderItem).

**Guard sau khi lock:** phiên `OPEN` (`409 SESSION_NOT_OPEN`) → `pending = 0` (`409 ITEMS_NOT_SERVED`) → `served = 0` (`409 SESSION_NOT_EMPTY`).

**Transaction:** `FOR UPDATE` hàng phiên → tính guard sau lock → `UPDATE dining_sessions SET status = 'CLOSED', closed_at = now()`. Phiên chỉ có món `CANCELLED/REJECTED` đóng được; phiên có món `SERVED` (kể cả giá 0) **không** đóng được bằng API này.

---

## 4. Idempotency (API-04, API-10)

- **Phạm vi khóa:** `(route_pattern, sessionId, idempotencyKey)`; ví dụ route `POST /dining-sessions/:sessionId/orders`.
- **Hash:** `SHA-256` của JSON chuẩn hóa của payload **sau khi validate Zod** (sắp xếp key object ổn định, giữ nguyên thứ tự mảng `items`; không băm giá lấy từ DB). Cài đặt hiện có: `hashIdempotencyPayload` trong `backend/src/shared/idempotency.ts`.
- **Hành vi:**

| Tình huống | Kết quả |
|---|---|
| Cùng key + cùng hash đã thành công | Replay đúng `201` và body cũ (kể cả phiên đã `CLOSED`) |
| Cùng key + khác hash | `409 IDEMPOTENCY_KEY_CONFLICT` |
| Khác key | Ý định mới: API-04 tạo thêm Order mới; API-10 bị chặn `409 PAYMENT_ALREADY_EXISTS` |

- **Không lưu** response lỗi (`4xx/5xx`) làm kết quả replay.
- **Lưu nguyên tử** cùng nghiệp vụ trong bảng `idempotency_keys` (`UNIQUE (route, session_id, idempotency_key)`).
- **Nội dung lưu (`INT-02`):** `response_body` là đúng body HTTP `{ "data": ... }`, `status_code = 201`; replay trả thẳng hai giá trị này, route không bọc `{ data }` lần nữa.
- **Đồng thời:** serialize bằng lock phiên và kiểm tra lại key **sau lock**. Nếu vẫn gặp `23505` trên `idempotency_keys_scope_unique` thì rollback, đọc lại bản ghi rồi replay hoặc trả `IDEMPOTENCY_KEY_CONFLICT`, không trả lỗi ngẫu nhiên.
- **Frontend:** sinh UUID cho mỗi ý định, giữ nguyên key + payload khi retry timeout, chỉ tạo key mới khi bắt đầu ý định mới hoặc đã xác định lần trước không ghi được.

---

## 5. Transaction & concurrency (tóm tắt)

| API | Cơ chế |
|---|---|
| 02 | Partial unique index + bắt `23505` đúng constraint → `SESSION_ALREADY_ACTIVE` |
| 04, 07, 08, 10, 11 | 1 transaction + `SELECT ... FOR UPDATE` hàng `dining_sessions`; mọi kiểm tra quyết định (replay, trạng thái, pending/served, roundNumber, overflow) thực hiện **sau lock** |
| Thứ tự lock | Luôn khóa `dining_sessions` **trước** `orders`, `order_items`, `payments`, `idempotency_keys` để tránh deadlock |
| Nguyên tử | API-04: Order + OrderItems + idempotency. API-10: Payment + `CLOSED` + idempotency. Lỗi bất kỳ → rollback toàn bộ |
| Timestamps | `closed_at` và `updated_at` do service cập nhật đúng thời điểm |
| Lớp bảo vệ cuối | FK / UNIQUE / CHECK của DB, **không** thay thế kiểm tra quyền/trạng thái ở service |

Race Order mới vs. bill/đóng phiên: theo thứ tự lock. Order giữ lock trước → còn `pending` nên API-08/11 bị chặn. Bill/đóng giữ lock trước → Order nhận `409 SESSION_NOT_OPEN`.

---

## 6. Đối chiếu dữ liệu mẫu (seed & fixture)

Lệnh trong `backend/`: `npm run db:seed` (demo), `npm run db:seed:qa` (fixture QA), `npm run db:verify` (25 ca constraint, tự rollback). Chi tiết ở `backend/src/db/README.md`.

| Fixture | Mục đích | Kết quả mong đợi |
|---|---|---|
| `QA01`, `QA02` | Phiên `OPEN` chưa gọi món | API-08 `409 SESSION_EMPTY`; API-11 `200` |
| `QA03` | Bia 3 `SERVED`, gà `REJECTED`, chân gà `CANCELLED` (giá trị gốc 245.000) | API-08 `200`; bill/Payment = 45.000 |
| `QA04` | Toàn bộ `NEW` | API-08/11 `409 ITEMS_NOT_SERVED`; API-10 `409 SESSION_NOT_BILL_REQUESTED` |
| `QA05` | Nước lọc 0đ `SERVED` | API-11 `409 SESSION_NOT_EMPTY`; API-08 `200`; API-10 Payment = 0 |
| `QA06` | `BILL_REQUESTED`, pending = 0 (6 Bia hơi + 1 Gà nướng = **170.000đ**) | API-10 `201`, Payment = **170.000**, phiên `CLOSED`; dùng tạo Payment thật trước rồi retry cùng key để test replay (`201`) / khác payload (`409 IDEMPOTENCY_KEY_CONFLICT`) |
| `QA07` | Chỉ `CANCELLED/REJECTED` | API-08 `409 SESSION_EMPTY`; API-11 `200` không Payment |
| `QA08` | `CLOSED` đã có Payment (không seed sẵn `idempotency_keys`) | Kiểm tra `409 PAYMENT_ALREADY_EXISTS` khi gọi API-10; mọi API ghi khác `409 SESSION_NOT_OPEN` *(không dùng `QA08` để test replay — dùng `QA06` tạo Payment thật trước)* |
| `QA09` | Bàn trống | API-02 `201`; lần 2 `409 SESSION_ALREADY_ACTIVE` |

> `sessionId` thực tế được in ra khi chạy `db:seed:qa`; reset bằng cách chạy lại lệnh (xóa toàn bộ dữ liệu, ID bắt đầu lại từ 1).

---

## 7. Checklist rà soát trước khi merge

- [x] Đã đồng bộ `docs/api-contract.md` với `CONTRACT.md §12` & `W4_Implementation_Baseline_v1.md §6B` (API-04 kiểm tồn tại `session` và `menuItem` trước `SESSION_NOT_OPEN`, rồi `MENU_ITEM_UNAVAILABLE` và overflow).
- [x] Đã chốt `QA06 = 170.000đ` (dùng cho test thanh toán & replay) và `QA08` (dùng cho `PAYMENT_ALREADY_EXISTS`).
- [x] Không thay đổi `CONTRACT.md`, `contract.ts`, `dto.ts` trong PR này (`NOT_FOUND`/`INTERNAL_ERROR` tạm giữ hành vi runtime, xử lý qua Change Control riêng với TV3/TV1).
- [ ] TV3/TV1 review PR #7 và CI PostgreSQL 16 + Merge Gate đạt xanh.
- [ ] Cập nhật mục §0 khi từng module (`M1 → M4`) được triển khai thật.
