# SYSTEM CONTRACT — Hệ thống Quản lý Nhà hàng Bia hơi

> **Single Source of Truth (SSOT)** cho toàn bộ nghiệp vụ, dữ liệu, API, phân quyền và ràng buộc kỹ thuật của hệ thống **Quản lý Nhà hàng Bia hơi — Vận hành bàn & Quy trình chạy bàn (MVP)**.

---

## 1. Active Baseline & Change-Control Policy

- **Baseline hiện hành:** `00_CONTRACT v2.1` + `CR-01..06` + [W4_Implementation_Baseline_v1.md](./docs/W4_Implementation_Baseline_v1.md) (kế thừa lịch sử từ [W2_W3_TEAM_Master_Baseline_v1.md](./docs/W2_W3_TEAM_Master_Baseline_v1.md); toàn bộ quy tắc nghiệp vụ, mã định danh, DTO, API và ràng buộc dữ liệu của `v2.1` được giữ nguyên).
- **Nguyên tắc thẩm quyền:**
  - **TV1 (BA & Team Leader):** phê duyệt mọi thay đổi quy tắc nghiệp vụ, Use Case, phạm vi MVP, state model và quyết định hợp nhất vào `main`.
  - **TV3 (Technical Architecture & Backend Business Service) & TV4 (Database & Data Access):** đồng thẩm định mọi thay đổi kỹ thuật (API contract, DTO, schema DB, transaction, idempotency).
  - **TV5 (QA & Testing):** xác minh độ phủ kiểm thử chấp nhận và regression.
- **Quy trình thay đổi (Change Control):**
  - Không thành viên hoặc coding agent nào được tự ý sửa đổi mã ID, endpoint, enum, tên trường DTO, công thức tính tiền hay quy tắc guard đã chốt.
  - Mọi thay đổi bắt buộc mở Pull Request, ghi rõ lý do trong `CHANGELOG.md`, cập nhật đồng bộ `CONTRACT.md`, `frontend/src/shared/{contract,dto}.ts`, `backend/src/shared/{contract,dto}.ts` và chạy kiểm tra `node scripts/check-contract.mjs`.

---

## 2. MVP Scope & Exclusions

### Trong phạm vi MVP
- **2 vai trò kỹ thuật:** `WAITER` và `MANAGER` (chọn tài khoản demo, gửi qua header `X-Role`).
- **6 màn hình nghiệp vụ chính:** 3 màn hình Mobile (`/m/...`) và 3 màn hình Desktop (`/admin/...`). Màn hình chọn tài khoản demo (`/`) là điểm vào ứng dụng, không phải màn hình nghiệp vụ thứ 7.
- **7 Use Case lõi + 1 Use Case bổ trợ:** `UC-01` .. `UC-07` và `UC-06a`.
  - **Phân loại ưu tiên triển khai từ Tuần 4** (chi tiết tại [W4_Implementation_Baseline_v1.md](./docs/W4_Implementation_Baseline_v1.md)):
    - *Trọng tâm (hoàn thiện chiều sâu M1–M4):* `UC-01`, `UC-02`, `UC-04`, `UC-07`.
    - *Hỗ trợ bắt buộc (nối luồng E2E):* `UC-05`, `UC-06`.
    - *Ưu tiên triển khai sau (M5):* `UC-03`, `UC-06a` — giữ nguyên trong baseline và hợp đồng, không tự ý xóa khi chưa có phê duyệt Change Control của TV1.
- **6 thực thể nghiệp vụ:** `Table`, `DiningSession`, `MenuItem`, `Order`, `OrderItem`, `Payment` (kèm 1 bảng hạ tầng `idempotency_keys`).
- **11 API endpoint REST** dưới tiền tố `/api/v1`.
- **12 Business Rules:** `BR-01` .. `BR-12`.
- **Báo hết món (`REJECTED`)** là tính năng bắt buộc (Must Have).

### Ngoài phạm vi MVP (Exclusions)
- Đăng nhập / xác thực tài khoản thật, quản lý 5 tài khoản/vai trò độc lập (`X-Role` chỉ là mô phỏng demo).
- Chuyển bàn, gộp bàn, tách bàn, đặt bàn trước.
- Quản lý kho nguyên liệu, giao diện CRUD thực đơn chuyên biệt.
- Audit log bảo mật nhạy cảm.
- Giao món từng phần, sửa `quantity` sau khi gửi Order, hủy món sau `NEW`.
- Mở lại phiên đã chuyển `BILL_REQUESTED` hoặc `CLOSED`.
- VAT, phụ phí, voucher, chiết khấu/giảm giá (`discount = 0`, `vat = 0`).
- Thanh toán từng phần, tách bill, hoàn tiền, cổng QR thanh toán tự động, in hóa đơn vật lý.

---

## 3. Four-Module Responsibility Matrix

Hệ thống áp dụng kiến trúc **Modular Monolith** (1 ứng dụng Frontend, 1 ứng dụng Backend, 1 cơ sở dữ liệu PostgreSQL dùng chung), chia làm đúng **4 business modules**:

| Module | Trách nhiệm chính | Use Cases | Primary APIs | Frontend Screens |
|---|---|---|---|---|
| **01. `tables`** | Trạng thái bàn dẫn xuất, danh sách bàn, mở phiên phục vụ, tổng quan & chi tiết phiên | `UC-01` & truy vấn phiên dùng chung | `API-01`, `API-02`, `API-05` | `M-01` (`/m/tables`), `D-01` (`/admin/tables`), `M-02` (`/m/sessions/:id`) |
| **02. `ordering`** | Tra cứu thực đơn, giỏ hàng, gọi món lần đầu & gọi thêm lượt mới, snapshot giá, validate tạo Order | `UC-02` | `API-03`, `API-04` | `M-03` (`/m/sessions/:id/order`) |
| **03. `service`** | Mô phỏng Bếp/Quầy bia, cập nhật chế biến, báo hết món (`REJECTED`), hủy món trước chế biến (`CANCELLED`), xác nhận đã mang (`SERVED`), theo dõi tiến độ | `UC-03`, `UC-04`, `UC-05` | `API-06`, `API-07` | `D-02` (`/admin/kitchen`) + thao tác món trên `M-02` |
| **04. `billing`** | Xem phiếu tính tiền, kiểm tra điều kiện thanh toán, gửi yêu cầu thanh toán, xác nhận thanh toán & đóng bàn, đóng phiên không thanh toán, tính tổng tiền phải trả | `UC-06`, `UC-06a`, `UC-07` | `API-08`, `API-09`, `API-10`, `API-11` | `D-03` (`/admin/sessions/:id`) + thao tác bill/đóng trên `M-02` |

> Các module là ranh giới logic sở hữu nghiệp vụ, **không** phải microservices. Module có thể gọi hàm công khai hoặc đọc entity/hợp đồng dùng chung; tuyệt đối không nhân bản entity, quy tắc hay endpoint.
>
> **Ranh giới phân tầng Backend (từ Tuần 4):** `Frontend (TV2) → API Layer & Business Service Layer (TV3) → Repository / Data Access Layer & PostgreSQL 16 (TV4)`. Chi tiết quyền sở hữu file và trách nhiệm transaction xem tại [W4_Implementation_Baseline_v1.md](./docs/W4_Implementation_Baseline_v1.md#4-ranh-giới-backend--quyền-sở-hữu-file-w4c-tv1-02).

---

## 4. Actors & Role Permissions

| Actor | Vai trò kỹ thuật (`X-Role`) | Giao diện | Ghi chú |
|---|---|---|---|
| `ACT-01` — Nhân viên chạy bàn | `WAITER` | Mobile (`/m`) | Mở bàn, gọi món, hủy `NEW`, xác nhận `SERVED`, xem/yêu cầu bill, đóng không thanh toán |
| `ACT-02` — Quản lý nhà hàng | `MANAGER` | Desktop (`/admin`) | Xem bàn/phiên/bill, mô phỏng Bếp/Quầy bia (`ACT-03`), mô phỏng Thu ngân (`ACT-04`) |
| `ACT-03` — Bếp / Quầy bia | Mô phỏng qua `MANAGER` | Desktop `D-02` | Không có tài khoản / UI độc lập |
| `ACT-04` — Thu ngân | Mô phỏng qua `MANAGER` | Desktop `D-03` | Không có tài khoản / UI độc lập |

### Ma trận phân quyền màn hình (6 route công khai)

| Screen | Route | Role sử dụng | Thao tác chính |
|---|---|---|---|
| `M-01` | `/m/tables` | `WAITER` | Sơ đồ bàn, mở bàn `AVAILABLE`, chọn phiên đang mở |
| `M-02` | `/m/sessions/:id` | `WAITER` | Chi tiết/lịch sử phiên, hủy `NEW`, xác nhận `READY → SERVED`, xem bill, gửi yêu cầu bill, đóng phiên không thanh toán |
| `M-03` | `/m/sessions/:id/order` | `WAITER` | Xem thực đơn, chọn giỏ hàng, gửi Order (chỉ khi phiên `OPEN`) |
| `D-01` | `/admin/tables` | `MANAGER` | Sơ đồ bàn, chọn phiên sang `D-03` hoặc đi `D-02`; **không** mở bàn |
| `D-02` | `/admin/kitchen` | `MANAGER` | Danh sách món chờ, lọc nhóm, chuyển `NEW → PREPARING → READY`, báo hết `REJECTED` kèm lý do |
| `D-03` | `/admin/sessions/:id` | `MANAGER` | Chi tiết phiên, phiếu tính tiền, yêu cầu bill hỗ trợ (`API-08`), xác nhận thanh toán (`API-10`), đóng không thanh toán (`API-11`) |

---

## 5. Use Cases & Business Rules

### Use Cases chuẩn

| Mã UC | Tên chuẩn | Actor & Hành vi chính | APIs |
|---|---|---|---|
| `UC-01` | Xem sơ đồ bàn & Mở bàn | Cả 2 role xem; chỉ `WAITER` mở bàn `AVAILABLE` | `API-01`, `API-02` |
| `UC-02` | Gọi món lần đầu & Gọi thêm | Cả 2 role xem menu; chỉ `WAITER` tạo `Order` khi `OPEN` | `API-03`, `API-04` |
| `UC-03` | Hủy món trước khi chế biến | `WAITER` hủy toàn bộ dòng ở trạng thái `NEW` | `API-07` |
| `UC-04` | Mô phỏng Bếp/Quầy bia cập nhật trạng thái & báo hết món | `MANAGER` cập nhật `NEW → PREPARING → READY` hoặc `REJECTED` (từ `NEW`/`PREPARING`) | `API-06`, `API-07` |
| `UC-05` | Theo dõi & Xác nhận phục vụ (đã mang món) | Cả 2 role theo dõi; `WAITER` xác nhận `READY → SERVED` | `API-05`, `API-07` |
| `UC-06` | Xem chi tiết phiên & Gửi yêu cầu thanh toán | Cả 2 role (`WAITER` luồng chính, `MANAGER` hỗ trợ) | `API-05`, `API-08`, `API-09` |
| `UC-06a` | Đóng phiên không thanh toán | Cả 2 role, độc lập với `UC-06` | `API-11` |
| `UC-07` | Xác nhận thanh toán & Đóng bàn | Chỉ `MANAGER` xác nhận thu & đóng nguyên tử; cả 2 role xem bill | `API-09`, `API-10` |

### Business Rules (`BR-01` .. `BR-12`)

| Mã | Quy tắc nghiệp vụ |
|---|---|
| `BR-01` | Thực thể `Table` tách biệt hoàn toàn với `DiningSession`. |
| `BR-02` | Phân cấp dữ liệu `Table → DiningSession → Order → OrderItem`; giữ lịch sử độc lập, không xóa. |
| `BR-03` | Mỗi bàn có tối đa **1** `DiningSession` chưa `CLOSED` tại cùng thời điểm (`DEC-01`). |
| `BR-04` | Chỉ được tạo `Order` khi phiên đang `OPEN`; mỗi lần gọi thêm tạo một `Order` mới với `roundNumber` tăng dần. |
| `BR-05` | Mỗi `OrderItem` có `menuItemId`, `quantity` (1–99), `unitPrice` snapshot tại thời điểm tạo, và `status`. |
| `BR-06` | Desktop (`MANAGER`) mô phỏng chế biến/báo hết; Mobile (`WAITER`) xác nhận phục vụ. |
| `BR-07` | Chỉ cho phép chuyển `READY → SERVED` (phục vụ toàn bộ số lượng của dòng). |
| `BR-08` | `CANCELLED` chỉ từ `NEW`; `REJECTED` từ `NEW` hoặc `PREPARING` (có lý do). Cả hai không tính tiền nhưng vẫn giữ trong lịch sử và đối soát bill (`DEC-03`, `DEC-04`). |
| `BR-09` | Tổng tiền thanh toán = `SUM(quantity × unitPrice)` chỉ tính trên các dòng `SERVED`; đơn vị VND nguyên, `discount = 0`, `vat = 0` (`DEC-02`). |
| `BR-10` | Tối đa **1** `Payment` thành công cho mỗi `DiningSession`, bảo vệ bằng unique constraint và idempotency (`DEC-05`). |
| `BR-11` | Phiên chỉ đóng sau khi thanh toán thành công (`API-10`) hoặc thỏa điều kiện đóng không thanh toán (`API-11`). Phiên `CLOSED` chỉ cho phép tra cứu (trừ replay idempotency hợp lệ). |
| `BR-12` | Mọi thao tác tuân thủ phân quyền 2 vai trò `WAITER` / `MANAGER` (`DEC-06`). |

### Quyết định kỹ thuật (`TECH-01` .. `TECH-06`)
- `TECH-01`: Frontend React + Vite + TypeScript + React Router; Backend Node.js + Express + TypeScript + Zod; Database PostgreSQL 16 + Drizzle ORM.
- `TECH-02`: Một ứng dụng Frontend duy nhất chứa 2 nhóm route (`/m/*`, `/admin/*`), dùng chung API client và DTO.
- `TECH-03`: Polling mỗi 3 giây khi tab hoạt động, tạm dừng khi tab ẩn (`document.hidden`), refresh ngay sau thao tác ghi hoặc khi tab hiện lại.
- `TECH-04`: `Table.displayStatus` là trạng thái dẫn xuất từ `DiningSession` đang hoạt động, **không** lưu cột trong DB.
- `TECH-05`: Chọn vai trò demo ở client, gửi qua header `X-Role`; không xây dựng đăng nhập thật.
- `TECH-06`: Chạy thử nghiệm 2 thiết bị trên cùng Wi-Fi (laptop chạy FE/BE/DB, điện thoại truy cập qua IP laptop); Mock Server chỉ dùng phát triển UI độc lập theo tab.

---

## 6. DiningSession State Machine

- Trạng thái: `OPEN` → `BILL_REQUESTED` → `CLOSED`, hoặc `OPEN` → `CLOSED` (đóng không thanh toán).
- **Không** có chuyển trạng thái quay lại `OPEN` từ `BILL_REQUESTED` hoặc `CLOSED`.
- Trạng thái dẫn xuất của bàn (`Table.displayStatus`):
  - Không có phiên chưa `CLOSED` → `AVAILABLE`
  - Có phiên `OPEN` → `OCCUPIED`
  - Có phiên `BILL_REQUESTED` → `BILLING`

```mermaid
stateDiagram-v2
    [*] --> OPEN: API-02 (WAITER)
    OPEN --> BILL_REQUESTED: API-08 [pending=0, served>0] (W/M)
    BILL_REQUESTED --> CLOSED: API-10 [guards] / Payment PAID (M)
    OPEN --> CLOSED: API-11 [pending=0, served=0] / no Payment (W/M)
    CLOSED --> [*]
```

### Ma trận Guard kết thúc phiên (`pendingCount` = số dòng `NEW|PREPARING|READY`; `servedCount` = số dòng `SERVED`)

| Trạng thái phiên & dữ liệu | `API-08` (Yêu cầu bill) | `API-10` (Thanh toán) | `API-11` (Đóng không thanh toán) |
|---|---|---|---|
| `OPEN`, `pending > 0` | `409 ITEMS_NOT_SERVED` | `409 SESSION_NOT_BILL_REQUESTED` | `409 ITEMS_NOT_SERVED` |
| `OPEN`, `pending = 0`, `served > 0` | `200 → BILL_REQUESTED` | `409 SESSION_NOT_BILL_REQUESTED` | `409 SESSION_NOT_EMPTY` |
| `OPEN`, chưa gọi món (`pending = 0`, `served = 0`) | `409 SESSION_EMPTY` | `409 SESSION_NOT_BILL_REQUESTED` | `200 → CLOSED` (không Payment) |
| `OPEN`, toàn bộ `CANCELLED`/`REJECTED` (`pending = 0`, `served = 0`) | `409 SESSION_EMPTY` | `409 SESSION_NOT_BILL_REQUESTED` | `200 → CLOSED` (giữ lịch sử, không Payment) |
| `BILL_REQUESTED`, `pending = 0`, `served > 0`, chưa Payment | `409 SESSION_NOT_OPEN` | `201 → Payment PAID + CLOSED` | `409 SESSION_NOT_OPEN` |
| `CLOSED`, đã có Payment | `409 SESSION_NOT_OPEN` | `201` nếu đúng key+payload replay; `409 PAYMENT_ALREADY_EXISTS` nếu khác key | `409 SESSION_NOT_OPEN` |
| `CLOSED`, không Payment | `409 SESSION_NOT_OPEN` | `409 SESSION_NOT_BILL_REQUESTED` | `409 SESSION_NOT_OPEN` |

> **Quy tắc bất biến về món 0 đồng:** Một dòng `SERVED` có `unitPrice = 0` vẫn có `servedCount > 0`, nên **bắt buộc** đi qua `API-08` → `API-10` (tạo `Payment` với `totalAmount = 0`) và bị chặn bởi `API-11` (`409 SESSION_NOT_EMPTY`). Tuyệt đối **không** dùng `totalAmount === 0` thay cho `servedCount === 0`.

---

## 7. OrderItem State Machine

- Trạng thái: `NEW`, `PREPARING`, `READY`, `SERVED`, `CANCELLED`, `REJECTED`.
- `Order` không có trạng thái độc lập và không expose `Order.status`.
- Ba trạng thái kết thúc (`SERVED`, `CANCELLED`, `REJECTED`) không có lối ra.
- Mọi cặp chuyển không nằm trong bảng dưới (kể cả tự chuyển sang chính nó) đều trả `409 INVALID_STATUS_TRANSITION`.
- Chuyển sang `REJECTED` **không** tự động đổi `MenuItem.isAvailable`.

| Từ (`from`) | Sang (`to`) | Role được phép | Điều kiện bổ sung |
|---|---|---|---|
| `NEW` | `PREPARING` | `MANAGER` | Phiên `OPEN` |
| `PREPARING` | `READY` | `MANAGER` | Phiên `OPEN` |
| `READY` | `SERVED` | `WAITER` | Phiên `OPEN`, xác nhận toàn bộ `quantity` |
| `NEW` | `CANCELLED` | `WAITER` | Phiên `OPEN`, hủy toàn bộ `quantity` |
| `NEW` | `REJECTED` | `MANAGER` | Phiên `OPEN`, `rejectReason` hợp lệ (1–200 ký tự sau trim) |
| `PREPARING` | `REJECTED` | `MANAGER` | Phiên `OPEN`, `rejectReason` hợp lệ (1–200 ký tự sau trim) |

---

## 8. Data Model & Constraints

- **DBMS & ORM:** PostgreSQL 16 + Drizzle ORM.
- **Quy ước đặt tên:** DB dùng `snake_case`; JSON API dùng `camelCase`.
- **Khóa chính:** Mọi bảng dùng `id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY`.
- **PostgreSQL ENUMs:**
  - `session_status`: `'OPEN'`, `'BILL_REQUESTED'`, `'CLOSED'`
  - `order_item_status`: `'NEW'`, `'PREPARING'`, `'READY'`, `'SERVED'`, `'CANCELLED'`, `'REJECTED'`
  - `menu_category`: `'BEER'`, `'FOOD'`, `'DRINK'`
  - `payment_method`: `'CASH'`, `'TRANSFER'`
  - `payment_status`: `'PAID'`

| Bảng | Cột & Ràng buộc chính (ngoài `id`) |
|---|---|
| `tables` | `code VARCHAR(20) NOT NULL UNIQUE`, `location VARCHAR(100) NOT NULL`, `capacity INTEGER NOT NULL DEFAULT 4 CHECK (capacity > 0)`. **Không** có cột trạng thái. |
| `dining_sessions` | `table_id INTEGER NOT NULL REFERENCES tables(id)`, `guest_count INTEGER NOT NULL CHECK (guest_count BETWEEN 1 AND 50)` (không DB default), `status session_status NOT NULL DEFAULT 'OPEN'`, `opened_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `closed_at TIMESTAMPTZ NULL` (CHECK: `closed_at IS NOT NULL` khi và chỉ khi `status = 'CLOSED'`), `note VARCHAR(200) NULL`. **Partial unique index:** `UNIQUE (table_id) WHERE status <> 'CLOSED'`. |
| `menu_items` | `name VARCHAR(100) NOT NULL`, `category menu_category NOT NULL`, `unit VARCHAR(20) NOT NULL`, `price INTEGER NOT NULL CHECK (price >= 0)`, `is_available BOOLEAN NOT NULL DEFAULT TRUE`. |
| `orders` | `session_id INTEGER NOT NULL REFERENCES dining_sessions(id)`, `round_number INTEGER NOT NULL CHECK (round_number >= 1)`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `note VARCHAR(200) NULL`. **Constraint:** `UNIQUE (session_id, round_number)`. **Không** có cột `status`. |
| `order_items` | `order_id INTEGER NOT NULL REFERENCES orders(id)`, `menu_item_id INTEGER NOT NULL REFERENCES menu_items(id)`, `quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99)`, `unit_price_snapshot INTEGER NOT NULL CHECK (unit_price_snapshot >= 0)`, `status order_item_status NOT NULL DEFAULT 'NEW'`, `reject_reason VARCHAR(200) NULL` (CHECK: khi `status = 'REJECTED'` thì `reject_reason IS NOT NULL AND length(btrim(reject_reason)) BETWEEN 1 AND 200`), `note VARCHAR(200) NULL`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`. **Không** lưu `subtotal`. |
| `payments` | `session_id INTEGER NOT NULL UNIQUE REFERENCES dining_sessions(id)`, `total_amount INTEGER NOT NULL CHECK (total_amount >= 0)`, `method payment_method NOT NULL`, `paid_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `status payment_status NOT NULL DEFAULT 'PAID'`. |
| `idempotency_keys` *(hạ tầng)* | `route VARCHAR(100) NOT NULL`, `session_id INTEGER NOT NULL`, `idempotency_key VARCHAR(128) NOT NULL`, `request_hash VARCHAR(64) NOT NULL`, `status_code INTEGER NOT NULL`, `response_body JSONB NOT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`. **Constraint:** `UNIQUE (route, session_id, idempotency_key)`. |

> Bảng `idempotency_keys` là bảng hạ tầng kỹ thuật, không phải thực thể nghiệp vụ thứ 7. Ràng buộc "mỗi Order có tối thiểu 1 OrderItem" được đảm bảo bởi tầng service & transaction.

---

## 9. Eleven API Contracts

Tiền tố chung: `/api/v1`. Mọi request bắt buộc có header `X-Role: WAITER | MANAGER`; request có body dùng `Content-Type: application/json`.

| Mã | Method & Path (sau `/api/v1`) | Role | Request / Query / Header | Success Response |
|---|---|---|---|---|
| `API-01` | `GET /tables` | `WAITER`, `MANAGER` | — | `200 { data: TableDto[] }` |
| `API-02` | `POST /tables/{tableId}/dining-sessions` | `WAITER` | `{ guestCount, note? }` | `201 { data: DiningSessionDto }` |
| `API-03` | `GET /menu-items` | `WAITER`, `MANAGER` | — | `200 { data: MenuItemDto[] }` (gồm cả món `isAvailable: false`) |
| `API-04` | `POST /dining-sessions/{sessionId}/orders` | `WAITER` | Header `Idempotency-Key`; `{ note?, items: [{ menuItemId, quantity, note? }] }` | `201 { data: OrderDto }` |
| `API-05` | `GET /dining-sessions/{sessionId}` | `WAITER`, `MANAGER` | — | `200 { data: SessionDetailDto }` |
| `API-06` | `GET /order-items` | `MANAGER` | Query `?status=NEW,PREPARING,READY` (tùy chọn, mặc định 3 trạng thái chờ; sắp xếp `orderedAt ASC, id ASC`) | `200 { data: KitchenItemDto[] }` |
| `API-07` | `PATCH /order-items/{itemId}/status` | `WAITER` / `MANAGER` (theo transition) | `{ status, rejectReason? }` | `200 { data: OrderItemDto }` |
| `API-08` | `POST /dining-sessions/{sessionId}/bill-request` | `WAITER`, `MANAGER` | — | `200 { data: DiningSessionDto }` |
| `API-09` | `GET /dining-sessions/{sessionId}/bill` | `WAITER`, `MANAGER` | — | `200 { data: BillDto }` |
| `API-10` | `POST /dining-sessions/{sessionId}/payments` | `MANAGER` | Header `Idempotency-Key`; `{ method: "CASH" \| "TRANSFER" }` | `201 { data: { payment: PaymentDto, session: DiningSessionDto } }` |
| `API-11` | `POST /dining-sessions/{sessionId}/close-empty` | `WAITER`, `MANAGER` | — | `200 { data: DiningSessionDto }` |

> Giữ nguyên path `/close-empty` của `API-11` để tương thích hợp đồng; nhãn hiển thị trên UI là **"Đóng phiên không thanh toán"**.

---

## 10. DTO Conventions

Định nghĩa TypeScript chính thức được đồng bộ 1:1 giữa `frontend/src/shared/dto.ts` và `backend/src/shared/dto.ts`:

- **Response wrapper:** Thành công `{ "data": ... }`; Lỗi `{ "error": { "code": "...", "message": "..." } }`.
- **Kiểu dữ liệu chuẩn:**
  - `ID`: số nguyên dương trong miền `INTEGER` PostgreSQL (`1 .. 2_147_483_647`).
  - `VND`: số nguyên không âm (`number`).
  - `IsoDateTime`: chuỗi ISO 8601 có offset `+07:00` (DB lưu `TIMESTAMPTZ`).
  - Trường nullable trả tường minh `null`, phân biệt với thiếu field.
- **Giữ nguyên tên field đã khóa:**
  - `TableDto`: `id, code, location, capacity, displayStatus, activeSession` (`{ id, status, guestCount, openedAt, pendingItemCount, readyItemCount } | null`).
  - `DiningSessionDto`: `id, tableId, guestCount, status, openedAt, closedAt, note`.
  - `MenuItemDto`: `id, name, category, unit, price, isAvailable`.
  - `OrderItemDto`: `id, orderId, menuItemId, menuItemName, quantity, unitPrice, lineTotal, status, rejectReason, note, updatedAt`.
  - `OrderDto`: `id, sessionId, roundNumber, createdAt, note, items[]`.
  - `PaymentDto`: `id, sessionId, totalAmount, method, paidAt, status`.
  - `SessionDetailDto`: kế thừa `DiningSessionDto` + `table: { id, code }`, `orders[]`, `summary: { servedTotal, pendingItemCount, canRequestBill, canCloseEmpty }`, `payment`.
  - `BillLineDto`: `orderItemId, roundNumber, menuItemName, quantity, unitPrice, lineTotal, status, billable, rejectReason`.
  - `BillDto`: `sessionId, tableCode, sessionStatus, lines[], subtotal, discount: 0, vat: 0, grandTotal, blockingItemCount`.
  - `KitchenItemDto`: kế thừa `OrderItemDto` + `sessionId, tableCode, roundNumber, category, orderedAt`.
- **Không** đổi tên `pendingItemCount` hay `blockingItemCount`; `servedCount` chỉ dùng nội bộ để tính guard. Frontend luôn dựa vào flag từ Backend (`canRequestBill`, `canCloseEmpty`), không tự suy từ `orders.length` hay `grandTotal`.

---

## 11. Validation

- **ID path & foreign key:** số nguyên dương trong miền `1 .. 2_147_483_647`.
- **`guestCount` (`API-02`):** bắt buộc, số nguyên `1 .. 50` (UI mặc định `1`, không ràng buộc theo `Table.capacity`).
- **`items` (`API-04`):** mảng từ `1 .. 30` dòng; mỗi dòng có `quantity` số nguyên `1 .. 99`. Các dòng cùng `menuItemId` trong payload được giữ riêng biệt; không ghi Order dở dang khi có lỗi.
- **`note`:** tùy chọn, tối đa `200` ký tự sau `trim` (không tự cắt cụt).
- **`rejectReason` (`API-07` khi `status = 'REJECTED'`):** bắt buộc, `1 .. 200` ký tự sau `trim` (chuỗi toàn khoảng trắng bị từ chối `400 VALIDATION_ERROR`).
- **`Idempotency-Key` (`API-04`, `API-10`):** bắt buộc, không rỗng/blank (`400 IDEMPOTENCY_KEY_REQUIRED`), độ dài sau trim tối đa `128` ký tự (`400 VALIDATION_ERROR`).
- **Chống tràn số tiền (INT32 overflow guard):** Tổng giá trị gốc (`quantity × unitPrice`) của toàn bộ dòng lịch sử trong phiên cộng với Order mới không được vượt quá `2_147_483_647` VND (tính cả dòng `CANCELLED`/`REJECTED` để bảo toàn tổng lịch sử). Nếu vượt, trả `400 VALIDATION_ERROR` trước khi ghi DB.
- **Đơn giá:** Luôn lấy từ bảng `menu_items` ở Backend; tuyệt đối không nhận đơn giá hay tổng tiền từ client.

---

## 12. Error Catalog & Precedence

### Bảng mã lỗi chuẩn

| HTTP | Error Code | Khi nào phát sinh |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Payload / param / query sai kiểu hoặc giới hạn, `rejectReason` thiếu/blank, `Idempotency-Key` > 128 ký tự, tràn số tiền INT32 |
| `400` | `IDEMPOTENCY_KEY_REQUIRED` | Thiếu hoặc blank `Idempotency-Key` trên `API-04` / `API-10` |
| `403` | `ROLE_REQUIRED` | Thiếu hoặc sai giá trị header `X-Role` |
| `403` | `FORBIDDEN_ROLE` | Role hợp lệ nhưng không có quyền gọi endpoint hoặc chuyển trạng thái hợp lệ |
| `404` | `TABLE_NOT_FOUND` | Không tìm thấy `tableId` |
| `404` | `SESSION_NOT_FOUND` | Không tìm thấy `sessionId` |
| `404` | `MENU_ITEM_NOT_FOUND` | Không tìm thấy `menuItemId` |
| `404` | `ORDER_ITEM_NOT_FOUND` | Không tìm thấy `itemId` |
| `409` | `SESSION_ALREADY_ACTIVE` | Mở trùng phiên trên bàn đang có phiên chưa `CLOSED` |
| `409` | `SESSION_NOT_OPEN` | Thao tác yêu cầu `OPEN` nhưng phiên đang `BILL_REQUESTED` hoặc `CLOSED` |
| `409` | `SESSION_NOT_BILL_REQUESTED` | `API-10` được gọi khi phiên chưa ở `BILL_REQUESTED` |
| `409` | `ITEMS_NOT_SERVED` | Còn dòng `NEW`/`PREPARING`/`READY` trên `API-08`, `API-10` hoặc `API-11` |
| `409` | `SESSION_EMPTY` | Không có dòng `SERVED` trên `API-08` hoặc `API-10` |
| `409` | `SESSION_NOT_EMPTY` | Có ít nhất 1 dòng `SERVED` khi gọi `API-11` |
| `409` | `INVALID_STATUS_TRANSITION` | Cặp chuyển trạng thái `OrderItem` không hợp lệ |
| `409` | `MENU_ITEM_UNAVAILABLE` | Món được gọi có `isAvailable = false` |
| `409` | `PAYMENT_ALREADY_EXISTS` | Phiên đã có `Payment` thành công (với `Idempotency-Key` khác) |
| `409` | `IDEMPOTENCY_KEY_CONFLICT` | Trùng phạm vi `(route, sessionId, idempotencyKey)` đã thành công nhưng khác payload chuẩn hóa |
| `501` | `NOT_IMPLEMENTED` | Chỉ dùng cho backend scaffold thiếu `DATABASE_URL`; không được tồn tại ở môi trường nghiệm thu |

### Mã lỗi hạ tầng máy chủ & mã lỗi phía Client (`CR-06`)

Bổ sung chính thức phân loại mã lỗi kỹ thuật theo `CR-06` (đồng bộ 1:1 với `frontend/src/shared/contract.ts` và `backend/src/shared/contract.ts`). Toàn bộ 18 mã lỗi nghiệp vụ ở bảng trên được giữ nguyên; tuyệt đối **không** dùng mã hạ tầng/client thay cho lỗi tài nguyên `404 *_NOT_FOUND` hay lỗi nghiệp vụ `409`.

**1. Mã lỗi hạ tầng máy chủ (`INFRASTRUCTURE_ERROR_CODES`):**

| HTTP | Error Code | Khi nào phát sinh |
|---|---|---|
| `404` | `ENDPOINT_NOT_FOUND` | Đường dẫn API không tồn tại (với `/api/v1/*`, vẫn qua kiểm tra `X-Role` trước) |
| `500` | `INTERNAL_ERROR` | Lỗi máy chủ ngoài dự kiến; không lộ chi tiết DB, stack trace hay credential cho client |
| `501` | `NOT_IMPLEMENTED` | Chỉ dùng cho backend scaffold chưa cấu hình `DATABASE_URL`; không được tồn tại ở bản nghiệm thu |
| `503` | `SERVICE_UNAVAILABLE` | Cơ sở dữ liệu PostgreSQL hoặc hạ tầng lưu trữ tạm thời không sẵn sàng |

**2. Mã lỗi chỉ phía Client (`CLIENT_ERROR_CODES` — không bao giờ phát ra trong body response của Backend):**

| Client Code | Khi nào phát sinh ở Frontend | Kết quả ghi phía Server |
|---|---|---|
| `NETWORK_ERROR` | Lỗi mạng / không kết nối được máy chủ | Không rõ (`outcomeUnknown = true`) |
| `REQUEST_TIMEOUT` | Quá thời gian chờ phản hồi HTTP | Không rõ (`outcomeUnknown = true`) |
| `INVALID_RESPONSE` | Phản hồi không phải JSON/wrapper `{ data }` hoặc `{ error }` hợp lệ | Không rõ (`outcomeUnknown = true`) |

> Không sử dụng các mã lỗi cũ đã bãi bỏ (`UNSERVED_ITEMS_REMAINING`, `HAS_UNFINISHED_ITEMS`, `ITEM_NOT_AVAILABLE`, `SESSION_CLOSED`).

### Thứ tự ưu tiên lỗi (Error Precedence)
1. Kiểm tra header `X-Role` (`403 ROLE_REQUIRED`)
2. Kiểm tra quyền endpoint (`403 FORBIDDEN_ROLE`)
3. Kiểm tra `Idempotency-Key` bắt buộc (`400 IDEMPOTENCY_KEY_REQUIRED` / `400 VALIDATION_ERROR` nếu > 128 ký tự)
4. Validate `param`, `query`, `body` (`400 VALIDATION_ERROR`)
5. Kiểm tra Idempotency replay / conflict (`201` replay hoặc `409 IDEMPOTENCY_KEY_CONFLICT`)
6. Kiểm tra tồn tại tài nguyên (`404 *_NOT_FOUND`)
7. Kiểm tra Business Guards (`409` / `403`):
   - `API-07`: Phiên `OPEN` (`SESSION_NOT_OPEN`) → cặp chuyển hợp lệ (`INVALID_STATUS_TRANSITION`) → quyền role của cặp chuyển (`FORBIDDEN_ROLE`).
   - `API-08` & `API-11`: Phiên `OPEN` (`SESSION_NOT_OPEN`) → `pending === 0` (`ITEMS_NOT_SERVED`) → `served` (`SESSION_EMPTY` cho API-08 / `SESSION_NOT_EMPTY` cho API-11).
   - `API-10`: `Payment` đã tồn tại (`PAYMENT_ALREADY_EXISTS`) → `BILL_REQUESTED` (`SESSION_NOT_BILL_REQUESTED`) → `pending === 0` (`ITEMS_NOT_SERVED`) → `served > 0` (`SESSION_EMPTY`).

---

## 13. Billing Formulas

- **`OrderItemDto.lineTotal`:** `quantity × unitPrice` cho **mọi** trạng thái (giá trị gốc lịch sử để đối chiếu).
- **`BillLineDto.billable`:** `status === 'SERVED'`. (Món `SERVED` có `unitPrice = 0` vẫn có `billable = true`.)
- **`BillLineDto.lineTotal`:** `billable ? quantity × unitPrice : 0`.
- **`BillDto.subtotal = BillDto.grandTotal = SessionDetailDto.summary.servedTotal`:** `SUM(quantity × unitPrice)` chỉ trên các dòng `SERVED`.
- **`BillDto.discount = 0`**, **`BillDto.vat = 0`**.
- **`Payment.totalAmount`:** Backend tự tính tại thời điểm chốt giao dịch bằng công thức trên.
- **`pendingItemCount` & `blockingItemCount`:** Số **dòng** (`OrderItem`) có trạng thái `NEW`, `PREPARING` hoặc `READY` (không phải tổng `quantity`).

---

## 14. Idempotency

- **Áp dụng cho:** `API-04` (tạo Order) và `API-10` (xác nhận Payment).
- **Phạm vi khóa:** `(route_pattern, sessionId, idempotencyKey)`.
- **Quyền trước replay:** Luôn kiểm tra `X-Role` và quyền endpoint trước khi tra cứu bản ghi replay.
- **Chuẩn hóa & băm payload:** Hash `SHA-256` của chuỗi JSON chuẩn hóa từ payload **sau** khi đã validate Zod (sắp xếp key object theo thứ tự từ điển ổn định, giữ nguyên thứ tự mảng `items`, không băm giá lấy từ DB).
- **Hành vi:**
  - Trùng key + trùng hash của lần gọi đã thành công → replay đúng status `201` và body cũ (kể cả khi phiên đã `CLOSED`).
  - Trùng key + khác hash → `409 IDEMPOTENCY_KEY_CONFLICT`.
  - Khác key → ý định mới (cho phép tạo Order mới ở `API-04`; bị chặn `409 PAYMENT_ALREADY_EXISTS` ở `API-10`).
  - Không lưu các response lỗi (`4xx`/`5xx`) làm kết quả replay.
- **Trách nhiệm Frontend:** Sinh UUID cho mỗi ý định thao tác; khóa nút khi đang gửi; giữ nguyên key và payload khi timeout/lỗi mạng để retry an toàn; chỉ tạo key mới khi bắt đầu ý định mới hoặc đã xác nhận lỗi trước đó không được ghi.

---

## 15. Transaction & Concurrency Requirements

- **`API-02` (Mở bàn):** Dựa vào partial unique index `UNIQUE(table_id) WHERE status <> 'CLOSED'`; bắt lỗi PostgreSQL `23505` đúng constraint để trả `409 SESSION_ALREADY_ACTIVE`.
- **`API-04`, `API-07`, `API-08`, `API-10`, `API-11`:** Chạy trong 1 DB transaction và khóa bi quan hàng phiên ăn (`SELECT ... FROM dining_sessions WHERE id = $1 FOR UPDATE`).
- **Thứ tự khóa nhất quán:** Luôn khóa hàng `dining_sessions` trước khi đọc/ghi `orders`, `order_items`, `payments`, `idempotency_keys` để tránh deadlock.
- **Kiểm tra lại sau khi khóa:** Mọi kiểm tra replay idempotency, trạng thái phiên, `pendingCount`, `servedCount`, `roundNumber` và overflow phải được thực hiện **sau** khi giữ lock.
- **Tính nguyên tử:**
  - `API-04`: Tạo `Order` + toàn bộ `OrderItem` + bản ghi `idempotency_keys` trong cùng transaction.
  - `API-10`: Tạo `Payment` + cập nhật `DiningSession.status = 'CLOSED', closed_at = now()` + bản ghi `idempotency_keys` trong cùng transaction.
  - Mọi lỗi phát sinh phải rollback toàn bộ; không để dữ liệu dở dang.

---

## 16. Polling & Synchronization

- **Cơ chế (`TECH-03`):** Polling chu kỳ `3000 ms` khi tab trình duyệt đang hiển thị (`!document.hidden`); tự dừng khi tab ẩn và gọi lại ngay khi tab hiện trở lại hoặc ngay sau mỗi thao tác ghi (mutation).
- **Endpoint theo màn hình:**
  - `M-01`, `D-01`: poll `API-01`
  - `M-02`: poll `API-05` (đọc `API-09` khi hiển thị phiếu tính tiền)
  - `D-02`: poll `API-06`
  - `D-03`: poll `API-05` và `API-09`
- **Lưu ý đo lường:** Chu kỳ 3 giây là cấu hình polling mục tiêu, không phải cam kết SLA cứng; độ trễ đồng bộ thực tế giữa 2 thiết bị phải được đo trên môi trường BE + DB thật.

---

## 17. Acceptance Invariants

Mọi bản triển khai và Pull Request phải bảo toàn các bất biến sau:

1. Một bàn không bao giờ có quá 1 `DiningSession` chưa `CLOSED`.
2. Giá món trên `OrderItem` là snapshot bất biến theo thời điểm tạo `Order`.
3. `OrderItem` chỉ đi theo đúng 6 cặp chuyển trạng thái hợp lệ; không phục vụ từng phần, không sửa số lượng sau gửi, không hủy sau `NEW`.
4. Phiên đã `BILL_REQUESTED` hoặc `CLOSED` không thể mở lại thành `OPEN` và không nhận thêm `Order` hay cập nhật trạng thái món.
5. `API-08` và `API-10` chỉ thành công khi `pendingCount === 0` và `servedCount > 0`; `API-11` chỉ thành công khi `OPEN`, `pendingCount === 0` và `servedCount === 0`.
6. Phiên chỉ có món `CANCELLED`/`REJECTED` đóng được bằng `API-11` mà không tạo `Payment` và vẫn giữ nguyên lịch sử.
7. Món `SERVED` giá `0` VND vẫn phải đi qua `API-08` → `API-10` (tạo `Payment` bằng `0`), không được đóng bằng `API-11`.
8. Chỉ các dòng `SERVED` đóng góp vào `servedTotal`, `subtotal`, `grandTotal` và `Payment.totalAmount`.
9. Mỗi phiên có tối đa 1 `Payment` thành công; retry cùng `Idempotency-Key` và cùng payload chuẩn hóa luôn trả về đúng kết quả `201` ban đầu.
10. Không có thay đổi nào làm lệch đồng bộ giữa `frontend/src/shared/{contract,dto}.ts` và `backend/src/shared/{contract,dto}.ts`.

> **Tiêu chí nghiệm thu (Definition of Done):** Một Use Case trọng tâm chỉ được đánh dấu `Done` khi chạy xuyên suốt trên Frontend API thật + Backend thật + PostgreSQL 16 thật (không còn `501 NOT_IMPLEMENTED`), vượt qua các test bắt buộc và CI **Merge Gate**, có commit SHA + minh chứng và được Team Leader (`TV1`) phê duyệt (chi tiết tại [W4_Implementation_Baseline_v1.md](./docs/W4_Implementation_Baseline_v1.md#7-definition-of-done-dod--acceptance-gate)).
