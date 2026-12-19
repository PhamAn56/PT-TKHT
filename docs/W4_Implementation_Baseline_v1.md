# W4 IMPLEMENTATION BASELINE — Kế hoạch Triển khai & Nghiệm thu (v1.0)

- **Dự án:** Hệ thống Quản lý Nhà hàng Bia hơi — Vận hành bàn & Quy trình phục vụ (MVP)
- **Owner:** TV1 – An (Team Leader / Business Analyst)
- **Phiên bản Implementation Baseline:** `W4 Implementation Baseline v1.0` — 18/12/2026
- **Hợp đồng nghiệp vụ & kỹ thuật hiện hành:** [CONTRACT.md](../CONTRACT.md) (`00_CONTRACT v2.1` + `CR-01..05` — **giữ nguyên, không thay đổi**)
- **Tài liệu lịch sử tham chiếu:** [W2_W3_TEAM_Master_Baseline_v1.md](./W2_W3_TEAM_Master_Baseline_v1.md) (giữ nguyên để truy vết lịch sử)
- **Trạng thái phê duyệt:** **Đề xuất chính thức của Team Leader — đang chờ 5/5 thành viên xác nhận đồng thuận trước khi đóng `W4C-TV1-01` và `W4C-TV1-02`.**

> **Mục đích tài liệu:** Thống nhất phạm vi triển khai theo chiều sâu từ Tuần 4 trở đi, phân chia trách nhiệm rõ ràng giữa các thành viên (đặc biệt là ranh giới Backend giữa TV3 và TV4), lộ trình cuốn chiếu `M0–M5`, đặc tả chi tiết & Acceptance Criteria cho `UC-01`, và tiêu chuẩn Definition of Done để mọi thành viên và coding agent làm việc đồng bộ, không chồng chéo.

---

## 1. Quan hệ với Master Baseline cũ (Superseding Map)

Toàn bộ quy tắc nghiệp vụ, mã định danh (`UC`, `FR`, `BR`, `API`), DTO, Enum, Error Code, công thức tính tiền và State Machine trong [CONTRACT.md](../CONTRACT.md) (`v2.1`) và [W2_W3_TEAM_Master_Baseline_v1.md](./W2_W3_TEAM_Master_Baseline_v1.md) được **giữ nguyên 100%**.

Bản `W4 Implementation Baseline v1.0` này **chỉ cập nhật các quyết định quản lý triển khai và phân công kỹ thuật** sau:

| Quyết định quản lý | Trong W2–W3 Master Baseline / comment cũ | Trong W4 Implementation Baseline v1.0 (hiệu lực mới) |
|---|---|---|
| Thứ tự ưu tiên Use Case | Triển khai đồng đều toàn bộ 8 UC | Tập trung chiều sâu **4 UC trọng tâm** (`UC-01`, `UC-02`, `UC-04`, `UC-07`), **2 UC hỗ trợ bắt buộc** (`UC-05`, `UC-06`), **2 UC ưu tiên sau** (`UC-03`, `UC-06a`) — không xóa khỏi baseline |
| Phân chia Backend (TV3 vs TV4) | Comment cũ ở `services.ts` / `CONTRIBUTING.md` ghi TV4 làm toàn bộ Backend business services | **TV3 (Huy)** chủ trì API Layer + **Business Service Layer**; **TV4 (Việt)** chủ trì Database + **Repository / Data Access Layer** + Transaction Helper |
| Chiến lược nhánh Git | Tạo nhiều nhánh nhỏ theo từng module/task | Hạn chế tạo branch mới; **không** tạo branch riêng cho từng UC; tái sử dụng các branch hiện có và phối hợp theo quyền sở hữu file |
| Hình thức nghiệm thu | Chờ tích hợp cuối kỳ | **Nghiệm thu cuốn chiếu (Vertical Slice)** theo từng mốc `M1 → M4` trên API thật + PostgreSQL 16 thật, tổng hợp E2E tại `M5` |

---

## 2. Quyết định Phạm vi Triển khai (W4C-TV1-01)

### 2.1. Phân loại ưu tiên Use Case

| Mã UC | Tên chuẩn (CONTRACT v2.1) | Phân loại W4+ | Giá trị trọng tâm & yêu cầu hoàn thiện |
|---|---|---|---|
| `UC-01` | Xem sơ đồ bàn & Mở bàn | **Trọng tâm (M1)** | Vòng đời phiên bàn, trạng thái dẫn xuất, phân quyền, ràng buộc duy nhất & concurrency |
| `UC-02` | Gọi món lần đầu & Gọi thêm | **Trọng tâm (M2)** | Nhiều lượt gọi (`roundNumber`), snapshot giá bất biến, validation, transaction & idempotency |
| `UC-04` | Mô phỏng Bếp/Quầy bia cập nhật trạng thái & báo hết món | **Trọng tâm (M3)** | State Machine `OrderItem`, chuyển trạng thái hợp lệ, ngoại lệ `REJECTED`, phân quyền 2 role |
| `UC-07` | Xác nhận thanh toán & Đóng bàn | **Trọng tâm (M4)** | Tính tiền chỉ `SERVED`, điều kiện thanh toán, `Payment` duy nhất, transaction nguyên tử & idempotency |
| `UC-05` | Theo dõi & Xác nhận phục vụ (đã mang món) | **Hỗ trợ bắt buộc (M3)** | Bắt buộc triển khai để nối từ `READY → SERVED` cho luồng End-to-End |
| `UC-06` | Xem chi tiết phiên & Gửi yêu cầu thanh toán | **Hỗ trợ bắt buộc (M4)** | Bắt buộc triển khai để nối `OPEN → BILL_REQUESTED` và xem phiếu tính tiền cho `UC-07` |
| `UC-03` | Hủy món trước khi chế biến | **Ưu tiên sau (M5)** | Triển khai sau khi 4 UC trọng tâm ổn định; **không** xóa ID/API/Use Case khỏi baseline |
| `UC-06a` | Đóng phiên không thanh toán | **Ưu tiên sau (M5)** | Triển khai sau khi luồng chính ổn định nếu đủ thời gian; **không** tự ý cắt giảm khỏi Contract nếu chưa có phê duyệt Change Control của TV1 |

> **Yêu cầu chiều sâu đối với 4 UC trọng tâm:** Hoàn thiện trọn vẹn từ Đặc tả nghiệp vụ (luồng chính, thay thế, ngoại lệ, tiền/hậu điều kiện) → Activity Diagram → Sequence Diagram → Class Diagram → API → Database → Frontend → Backend → Test Case → Minh chứng hoạt động thực tế.

### 2.2. Phạm vi hệ thống giữ nguyên

- **2 role kỹ thuật:** `WAITER` (Mobile `/m/*`) và `MANAGER` (Desktop `/admin/*`), mô phỏng qua header `X-Role`.
- **6 màn hình nghiệp vụ chính:** `M-01`, `M-02`, `M-03` (Mobile) và `D-01`, `D-02`, `D-03` (Desktop), thuộc **1 ứng dụng Frontend duy nhất**.
- **1 Backend Modular Monolith** gồm **4 business modules:** `tables`, `ordering`, `service`, `billing` và **11 API REST** dưới `/api/v1`.
- **1 PostgreSQL 16 Database** gồm **6 thực thể nghiệp vụ** (`Table`, `DiningSession`, `MenuItem`, `Order`, `OrderItem`, `Payment`) và **1 bảng hạ tầng** (`idempotency_keys`).

### 2.3. Phạm vi tuyệt đối không mở rộng

Không xây dựng đăng nhập/tài khoản thật, vai trò kỹ thuật độc lập cho Bếp/Thu ngân, quản lý kho, CRUD thực đơn chuyên biệt, đặt/chuyển/gộp bàn, thanh toán QR ngân hàng thực tế, VAT/giảm giá/voucher/phụ phí, ứng dụng Mobile Native riêng, hoặc bất kỳ API/thực thể nào ngoài [CONTRACT.md](../CONTRACT.md).

---

## 3. Phân công Trách nhiệm Chính thức (5 Role)

| Thành viên | Vai trò chính | Trách nhiệm chính thức từ Tuần 4 |
|---|---|---|
| **TV1 – An** | Team Leader / Business Analyst | Quản lý `CONTRACT.md` và Baseline; phân tích nghiệp vụ, Use Case Specification, Activity Diagram, Acceptance Criteria; review tính đồng nhất UML–sản phẩm; review PR, CI & Merge Gate; nghiệm thu cuốn chiếu từng UC (`M1–M4`); tổng hợp & review báo cáo. |
| **TV2 – Thanh** | Frontend / UI-UX | Hoàn thiện 3 màn hình Mobile (`M-01..03`) và 3 màn hình Desktop (`D-01..03`); hiển thị trạng thái đúng Contract; validation UI; tích hợp API thật; xử lý lỗi, polling 3s & đồng bộ trạng thái; xử lý retry & idempotency trên client; chụp minh chứng giao diện hoạt động thật. |
| **TV3 – Huy** | Technical Architecture / Backend Business Service | API Route, Controller/HTTP Handler, Validation Zod, phân quyền, **Business Service Layer** (Business Rules, State Transition, Error Handling, Idempotency nghiệp vụ, điều phối transaction); tích hợp Repository vào Service; thay thế `notImplementedServices` theo từng milestone; Sequence, Class, Component, State Machine & Deployment Diagrams; Backend Unit & HTTP Tests. |
| **TV4 – Việt** | Database / Data Access | ERD & Data Dictionary; PostgreSQL 16 Schema & Drizzle ORM; Migration & Seed Data; **Repository / Data Access Layer**; Database Query, Data Constraints, Transaction Helper (`withSessionLock`), Database Lock, xử lý Race Condition & Rollback ở tầng DB; Manifest Fixture QA (`QA01–QA09`); Database Integration Tests. |
| **TV5 – Đức Anh** | QA / Testing / Documentation | Requirement Traceability Matrix (RTM — cập nhật xuyên suốt `M0–M5`); Test Case, Acceptance Test theo từng UC (`M1–M4`), End-to-End Test 2 vai trò (`M5`); Bug Report, Retest & Regression xuyên suốt từ `M1`; thu thập minh chứng kiểm thử; kiểm tra tính đồng nhất tài liệu; tổng hợp báo cáo & kịch bản demo. |

---

## 4. Ranh giới Backend & Quyền sở hữu File (W4C-TV1-02)

### 4.1. Kiến trúc phân tầng Backend

```text
Frontend (Thanh)
   └──► API Layer: Express Route · Validation · Role · HTTP Response (Huy)
           └──► Business Service Layer: Business Rules · State Transition · Idempotency · Điều phối Transaction (Huy)
                   └──► Repository / Data Access Layer: Drizzle Query · DB Lock · Transaction Helper (Việt)
                           └──► PostgreSQL 16: Schema · Migration · Constraints · Seed (Việt)
```

- **Nguyên tắc phân định:**
  - **Không** triển khai hai bộ Business Service độc lập.
  - **Không** đặt business logic trùng lặp vào trong Repository.
  - **Giữ nguyên** các public service interface (`TablesService`, `OrderingService`, `ServiceModuleService`, `BillingService`, `Services`) và API Contract hiện có.
  - **Tận dụng** hạ tầng đã có trên nhánh DB của TV4 (`getDb()`, Drizzle schema, `withSessionLock`) và helper đã có trên `main` (`toIsoDateTime`, `isUniqueViolation`).

### 4.2. Trách nhiệm Transaction (Huy & Việt)

- **Huy (Business Service)** quyết định một nghiệp vụ gồm những bước nào và phạm vi các thao tác nào phải được thực hiện nguyên tử.
- **Việt (Data Access)** cung cấp cơ chế transaction (`withSessionLock` / transaction context `AppTransaction`) và các hàm Repository có thể chạy chung trong cùng một `tx`, đảm bảo khóa đúng thứ tự (`dining_sessions FOR UPDATE` trước các bảng con), kiểm soát constraint và rollback toàn bộ khi có lỗi.
- **Cả hai** đồng review khi tích hợp từng UC để tránh tình trạng kiểm tra trạng thái ở Service nhưng ghi dữ liệu ngoài transaction gây race condition.

### 4.3. Quyền sở hữu File (File Ownership)

| File / Thư mục | Owner chính | Reviewer | Ghi chú |
|---|---|---|---|
| `backend/src/modules/*/routes.ts` | TV3 – Huy | TV1 – An | Đã tồn tại |
| `backend/src/modules/*/service.ts` | TV3 – Huy | TV4 – Việt | Vị trí đề xuất bổ sung theo từng UC |
| `backend/src/modules/*/repository.ts` | TV4 – Việt | TV3 – Huy | Vị trí đề xuất bổ sung theo từng UC |
| `backend/src/db/**`, migrations & seed | TV4 – Việt | TV3 – Huy | Schema, Drizzle config, `withSessionLock`, seed |
| `backend/src/shared/services.ts`, `http.ts`, `app.ts`, `server.ts` | TV3 – Huy | TV4 – Việt / TV1 – An | Thay thế `notImplementedServices` theo từng module |
| `frontend/src/shared/{contract,dto}.ts` & `backend/src/shared/{contract,dto}.ts` | TV3 & TV4 đồng thẩm định | TV1 – An | Bắt buộc khớp 100% qua `node scripts/check-contract.mjs` |
| `frontend/src/modules/**` | TV2 – Thanh | TV3 – Huy | 6 màn hình trong 4 module |
| Backend Unit & HTTP Tests | TV3 – Huy | TV5 – Đức Anh | Viết và chạy cuốn chiếu `M1–M4` |
| Database Integration & Constraint Tests | TV4 – Việt | TV5 – Đức Anh | Chạy trên PostgreSQL 16 thật |

---

## 5. Lộ trình Triển khai Cuốn chiếu (Milestones M0–M5)

Nhóm triển khai theo mô hình **Vertical Slice** — hoàn thành và nghiệm thu từng lát cắt nghiệp vụ xuyên suốt `FE → BE → PostgreSQL` thay vì chờ tới cuối kỳ:

| Mốc | Trọng tâm | Nội dung & đầu ra bắt buộc |
|---|---|---|
| **M0 – Foundation** | Chốt nền tảng | Chốt phạm vi 4 UC (`W4C-TV1-01`), chốt phân chia Backend (`W4C-TV1-02`), chốt đặc tả & AC `UC-01` (`W4C-TV1-04`), nghiệm thu & merge Database trên PostgreSQL 16 thật, review & merge UML, hoàn thiện PR #4 QA, thống nhất interface Service–Repository & cơ chế wiring theo module, bắt đầu RTM & Class Diagram. |
| **M1 – UC-01** | Xem bàn & Mở bàn | `API-01`, `API-02`, `API-05` chạy thật; Mobile (`M-01`) mở bàn lưu `DiningSession` trong PostgreSQL 16; Desktop (`D-01`) cập nhật `OCCUPIED`; kiểm thử concurrency mở bàn đồng thời; nghiệm thu M1. |
| **M2 – UC-02** | Gọi món & Gọi thêm | `API-03`, `API-04` chạy thật; gọi nhiều lượt (`roundNumber`), snapshot giá, validation, idempotency replay/conflict & rollback; retry gọi món trên `M-03`; nghiệm thu M2. |
| **M3 – UC-04 & UC-05** | Chế biến, Báo hết & Phục vụ | `API-06`, `API-07` chạy thật; Desktop (`D-02`) chuyển `NEW → PREPARING → READY` / `REJECTED` kèm lý do; Mobile (`M-02`) xác nhận `READY → SERVED`; kiểm tra phân quyền, State Transition & đồng bộ trạng thái; nghiệm thu M3. |
| **M4 – UC-06 & UC-07** | Hóa đơn, Thanh toán & Đóng bàn | `API-08`, `API-09`, `API-10` chạy thật; hiển thị bill trên `M-02` & `D-03`; tính tiền chỉ `SERVED` (kể cả món 0đ); thanh toán `CASH`/`TRANSFER` trong transaction, chống thanh toán trùng, đóng phiên & giải phóng bàn; nghiệm thu M4. |
| **M5 – Final Integration** | E2E, Đồng bộ & Bảo vệ | Chạy E2E 2 thiết bị xuyên suốt vòng đời phiên bàn trên cùng 1 phiên thật; triển khai `UC-03`/`UC-06a` nếu đủ thời gian; đồng bộ UML–Class–ERD–API–Code; Regression Test; hoàn thiện báo cáo & minh chứng bảo vệ. |

---

## 6. Đặc tả Chi tiết & Acceptance Criteria — UC-01 (W4C-TV1-04 / M1)

> Phần này cụ thể hóa và hoàn thiện đặc tả `UC-01` (M1) và `UC-02` (M2) từ `CONTRACT.md v2.1` để toàn nhóm triển khai và nghiệm thu cuốn chiếu. Đặc tả chi tiết cho `UC-04` và `UC-07` sẽ được hoàn thiện lần lượt trước `M3` và `M4` (task `W4C-TV1-04` chưa đánh dấu Done cho tới khi đủ 4 UC).

### 6.1. Thông tin tổng quan

| Thuộc tính | Nội dung |
|---|---|
| **Mã Use Case** | `UC-01` |
| **Tên chuẩn** | Xem sơ đồ bàn & Mở bàn |
| **Module** | `tables` |
| **Mức độ ưu tiên** | Must Have — Trọng tâm (M1) |
| **Tác nhân chính / liên quan** | `ACT-01` (Nhân viên chạy bàn — `WAITER`) / `ACT-02` (Quản lý nhà hàng — `MANAGER`) |
| **Màn hình chính / liên quan** | `M-01` (`/m/tables`), `D-01` (`/admin/tables`) / `M-02` (`/m/sessions/:id`), `D-03` (`/admin/sessions/:id`) |
| **FR / BR liên quan** | `FR-01`, `FR-02`, phần phân quyền `FR-13` / `BR-01`, `BR-02`, `BR-03`, `BR-12` |
| **API chính / hỗ trợ** | `API-01` (`GET /api/v1/tables`), `API-02` (`POST /api/v1/tables/{tableId}/dining-sessions`) / `API-05` (`GET /api/v1/dining-sessions/{sessionId}`) |
| **Thực thể chính** | `Table`, `DiningSession` |

### 6.2. Tiền điều kiện & Hậu điều kiện

- **Tiền điều kiện (Precondition):**
  1. Danh mục bàn (`tables`) đã tồn tại trong PostgreSQL.
  2. Người dùng đã chọn role demo hợp lệ (`WAITER` hoặc `MANAGER`) gửi qua header `X-Role`.
  3. Riêng thao tác mở bàn (`API-02`) bắt buộc có `X-Role: WAITER` và bàn được chọn không có `DiningSession` nào chưa `CLOSED`.
- **Hậu điều kiện thành công (Success Postcondition):**
  1. Tạo đúng **1** `DiningSession` mới với `status = 'OPEN'`, `guestCount`, `openedAt` (ISO 8601 `+07:00`), `closedAt = null`, `note` (sau trim hoặc `null`).
  2. `Table.displayStatus` được suy ra là `OCCUPIED` (không lưu cột `Table.status` trong DB).
  3. Các phiên lịch sử `CLOSED` trước đó của bàn vẫn được bảo toàn nguyên vẹn (`BR-02`).
  4. `API-05` truy vấn được chi tiết phiên vừa tạo (`orders: []`, `summary: { servedTotal: 0, pendingItemCount: 0, canRequestBill: false, canCloseEmpty: true }`, `payment: null`).
- **Hậu điều kiện thất bại (Failure Postcondition):** Không tạo `DiningSession`, không thay đổi dữ liệu hiện có, trả đúng HTTP status & error code theo `CONTRACT.md §12`.

### 6.3. Quy tắc nghiệp vụ & Luồng xử lý

- **Trạng thái bàn dẫn xuất (`TECH-04`):** Không có phiên chưa `CLOSED` → `AVAILABLE`; có phiên `OPEN` → `OCCUPIED`; có phiên `BILL_REQUESTED` → `BILLING`.
- **Validation (`CONTRACT.md §11`):**
  - `tableId`: số nguyên dương trong miền `INTEGER` (`1 .. 2_147_483_647`).
  - `guestCount`: bắt buộc, số nguyên `1 .. 50` (**không** ràng buộc theo `Table.capacity`).
  - `note`: tùy chọn, tối đa `200` ký tự sau `trim`.
- **Concurrency (`BR-03`):** Hai request đồng thời mở cùng một bàn trống phải cho kết quả **1 request `201 Created`** và **1 request `409 SESSION_ALREADY_ACTIVE`**. Bắt buộc bảo vệ bằng partial unique index `dining_sessions_one_active_per_table_idx` trong PostgreSQL và ánh xạ đúng lỗi PostgreSQL `23505` của constraint này (không ánh xạ mù mọi lỗi `23505`).
- **Idempotency & Timeout:** `API-02` **không** sử dụng header `Idempotency-Key`. Khi timeout/mất mạng, Frontend refresh danh sách bàn (`API-01`) để xác định phiên đã được tạo hay chưa, không mặc định thất bại.

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Truy cập sơ đồ bàn M-01 / D-01]
    B --> C[Gọi API-01 lấy danh sách bàn + phiên đang mở]
    C --> D[Suy ra displayStatus: AVAILABLE / OCCUPIED / BILLING]
    D --> E{Chọn một bàn?}
    E -- Không --> Z([Kết thúc])
    E -- Có --> F{Bàn có phiên hoạt động?}
    F -- Có --> G[Mở chi tiết phiên M-02 / D-03 qua API-05] --> Z
    F -- Không --> H{Role là WAITER?}
    H -- Không --> I[MANAGER chỉ xem, không mở bàn] --> Z
    H -- Có --> J[Nhập guestCount 1..50 và note <= 200]
    J --> K{Xác nhận mở bàn?}
    K -- Hủy --> Z
    K -- Gửi API-02 --> L[Backend kiểm tra X-Role, quyền, tableId, body]
    L --> M{Hợp lệ?}
    M -- Không --> N[Trả 400 / 403 / 404 và hiển thị lỗi] --> Z
    M -- Có --> O[PostgreSQL insert DiningSession OPEN<br/>Bảo vệ bằng partial unique index]
    O --> P{Thành công?}
    P -- 23505 active session --> Q[Trả 409 SESSION_ALREADY_ACTIVE & refresh sơ đồ] --> Z
    P -- 201 Created --> R[Chuyển sang M-02 gọi API-05;<br/>Desktop cập nhật OCCUPIED qua polling/refresh] --> Z
```

### 6.4. Luồng thay thế & Ngoại lệ chính

- **Thay thế:** `MANAGER` xem sơ đồ bàn nhưng không có thao tác mở bàn; chọn bàn `OCCUPIED`/`BILLING` đi tới chi tiết phiên; hủy dialog mở bàn không gửi request; bàn có lịch sử `CLOSED` vẫn mở được phiên mới.
- **Ngoại lệ (đối chiếu `CONTRACT.md §12`):**
  - Thiếu/sai `X-Role` → `403 ROLE_REQUIRED`
  - `MANAGER` gọi `API-02` → `403 FORBIDDEN_ROLE`
  - `tableId` sai miền / `guestCount` ngoài `1..50` / `note` > 200 ký tự sau trim → `400 VALIDATION_ERROR`
  - Bàn không tồn tại → `404 TABLE_NOT_FOUND`
  - Bàn đã có phiên `OPEN` hoặc `BILL_REQUESTED`, hoặc thua trong race condition mở bàn đồng thời → `409 SESSION_ALREADY_ACTIVE`
  - Timeout / lỗi mạng → Frontend hiển thị thông báo mạng và refresh `API-01` để kiểm tra trạng thái thật.

### 6.5. Giao diện Repository đề xuất cho UC-01 (Huy & Việt chốt trước M1)

Giữ nguyên public interface `TablesService` trong `backend/src/modules/tables/routes.ts` (`listTables`, `openSession`, `getSessionDetail`).

Đề xuất các hàm Data Access trong `backend/src/modules/tables/repository.ts` (Việt cung cấp, Huy gọi từ `service.ts`):
- `findTablesWithActiveSessions()`: truy vấn toàn bộ bàn kèm phiên chưa `CLOSED` và số liệu đếm món chờ/sẵn sàng.
- `findTableById(tableId)`: kiểm tra và lấy thông tin bàn.
- `findActiveSessionByTableId(tableId)`: tìm phiên chưa `CLOSED` của bàn.
- `insertDiningSession(input)`: insert `dining_sessions` trạng thái `OPEN`, giữ nguyên bảo vệ bởi `dining_sessions_one_active_per_table_idx`.
- `findSessionDetail(sessionId)`: truy vấn phiên, bàn, danh sách `orders` + `order_items` và `payment` liên quan.

### 6.6. Acceptance Criteria — UC-01 (Bàn giao cho QA / M1)

| Mã AC | Kịch bản kiểm chứng | Kết quả mong đợi |
|---|---|---|
| `AC-01` | `WAITER` gọi `API-01` | `200`, trả danh sách bàn đúng `TableDto[]` |
| `AC-02` | `MANAGER` gọi `API-01` | `200`, trả danh sách bàn đúng `TableDto[]` |
| `AC-03` | `WAITER` mở bàn `AVAILABLE` hợp lệ | `201`, tạo đúng 1 `DiningSession` (`OPEN`, `closedAt: null`, `openedAt` `+07:00`) |
| `AC-04` | Bàn đang có phiên `OPEN` | `displayStatus = OCCUPIED`, có `activeSession` |
| `AC-05` | Bàn đang có phiên `BILL_REQUESTED` | `displayStatus = BILLING`, có `activeSession` |
| `AC-06` | Bàn chỉ có các phiên lịch sử `CLOSED` | `displayStatus = AVAILABLE`, cho phép mở phiên mới và giữ nguyên lịch sử cũ |
| `AC-07` | `MANAGER` gọi `API-02` | `403 FORBIDDEN_ROLE` |
| `AC-08` | Thiếu hoặc sai `X-Role` | `403 ROLE_REQUIRED` |
| `AC-09` | `tableId` không tồn tại | `404 TABLE_NOT_FOUND` |
| `AC-10` | `guestCount` thiếu, sai kiểu, `<= 0` hoặc `> 50`; hoặc `tableId` sai miền `INTEGER` | `400 VALIDATION_ERROR` |
| `AC-11` | `guestCount = 1` hoặc `50` | `201` nếu các điều kiện khác hợp lệ |
| `AC-12` | `guestCount > Table.capacity` nhưng `<= 50` | `201` (không ràng buộc theo `capacity`) |
| `AC-13` | `note` > 200 ký tự sau trim | `400 VALIDATION_ERROR` |
| `AC-14` | Mở bàn đang có phiên `OPEN` hoặc `BILL_REQUESTED` | `409 SESSION_ALREADY_ACTIVE` |
| `AC-15` | 2 request đồng thời mở cùng 1 bàn trống | Đúng **1** `201` và **1** `409 SESSION_ALREADY_ACTIVE`; DB chỉ có đúng 1 phiên chưa `CLOSED` |
| `AC-16` | Mobile mở bàn thành công trên API thật | Desktop (`D-01`) cập nhật `OCCUPIED` từ cùng Backend + PostgreSQL thật |
| `AC-17` | `API-05` truy vấn phiên vừa tạo | `200`, `orders: []`, `servedTotal: 0`, `pendingItemCount: 0`, `canRequestBill: false`, `canCloseEmpty: true`, `payment: null` |

---

## 6B. Đặc tả Chi tiết & Acceptance Criteria — UC-02 (W4C-TV1-04 / M2 — Sẵn sàng review)

> **Trạng thái đặc tả:** Đã hoàn thiện phần `UC-02` sẵn sàng review trước `M2`. **Không** thay đổi bất kỳ Business Rule, ID, DTO, Enum, Error Code hay API nào của `CONTRACT.md v2.1`.

### 6B.1. Thông tin tổng quan, Actor & Phân quyền

| Thuộc tính | Nội dung |
|---|---|
| **Mã Use Case** | `UC-02` |
| **Tên chuẩn** | Gọi món lần đầu & Gọi thêm |
| **Module** | `ordering` (hiển thị kết quả sang `tables` & `service`) |
| **Mức độ ưu tiên** | Must Have — Trọng tâm (M2) |
| **Tác nhân chính / liên quan** | `ACT-01` (Nhân viên chạy bàn — `WAITER`) / `ACT-02` (Quản lý — `MANAGER`, mô phỏng Bếp/Quầy bia `ACT-03` nhận món mới) |
| **Phân quyền API** | `API-03` (`GET /api/v1/menu-items`): `WAITER`, `MANAGER` · `API-04` (`POST /api/v1/dining-sessions/{sessionId}/orders`): **chỉ `WAITER`** |
| **Màn hình chính / liên quan** | `M-03` (`/m/sessions/:id/order`) / `M-02` (`/m/sessions/:id`), `D-02` (`/admin/kitchen`), `D-03` (`/admin/sessions/:id`) |
| **FR / BR / DEC liên quan** | `FR-03`, `FR-04`, `FR-05`, `FR-14` (và phân quyền `FR-13`) / `BR-02`, `BR-04`, `BR-05`, `BR-12` / `DEC-02`, `DEC-06` |
| **API chính** | `API-03` (`GET /api/v1/menu-items`), `API-04` (`POST /api/v1/dining-sessions/{sessionId}/orders`) |
| **Thực thể chính** | `DiningSession`, `MenuItem`, `Order`, `OrderItem` (+ bảng hạ tầng `idempotency_keys`) |
| **Demo & AC chuẩn** | `AC-02`, `DEMO-03` (gọi món lần đầu), `DEMO-04` (gọi thêm nhiều lượt) |

- **Mô tả nghiệp vụ:** Cho phép nhân viên chạy bàn xem danh sách thực đơn (phân nhóm `BEER`, `FOOD`, `DRINK`, hiển thị rõ cả món tạm hết `isAvailable = false`), lập giỏ món có số lượng và ghi chú, gửi lượt gọi món lần đầu hoặc gọi bổ sung nhiều lượt cho một phiên bàn đang `OPEN`. Mỗi lần gửi hợp lệ tạo ra **1 `Order` mới** với `roundNumber` tăng tuần tự, chụp bất biến đơn giá tại thời điểm gọi (`unit_price_snapshot`), chống ghi trùng bằng `Idempotency-Key` và đồng bộ món mới sang bảng Bếp/Quầy bia (`D-02`).
- **Sự kiện kích hoạt:** Nhân viên chạy bàn từ chi tiết phiên `M-02` (trạng thái `OPEN`) chọn thao tác *"Gọi món"* / *"Gọi thêm"* để mở `M-03` (`/m/sessions/:id/order`).

### 6B.2. Tiền điều kiện & Hậu điều kiện (tách theo thao tác)

- **Tiền điều kiện (Precondition):**
  1. Danh mục thực đơn (`menu_items`) tồn tại trong PostgreSQL.
  2. Header `X-Role` hợp lệ (`WAITER` hoặc `MANAGER` cho `API-03`; **bắt buộc `WAITER`** cho `API-04`).
  3. **Chỉ áp dụng khi tạo `Order` mới (`API-04` với `Idempotency-Key` chưa thành công):** phiên bàn (`sessionId`) tồn tại và đang ở trạng thái `OPEN`.
     - **Không** áp dụng điều kiện `OPEN` cho tra cứu thực đơn (`API-03`).
     - **Không** áp dụng điều kiện `OPEN` cho **replay hợp lệ** (`API-04` cùng `Idempotency-Key` và cùng payload chuẩn hóa đã thành công trước đó — vẫn trả `201` kể cả khi phiên đã `BILL_REQUESTED` hoặc `CLOSED`).
  4. Mọi request `API-04` bắt buộc có header `Idempotency-Key` hợp lệ (không rỗng/blank, sau trim `<= 128` ký tự).
- **Hậu điều kiện thành công (Success Postcondition) — phân biệt 3 trường hợp:**
  - **(a) Tra cứu thực đơn (`API-03`):** Trả `200 { data: MenuItemDto[] }` (gồm cả món `isAvailable = false`); **không** phụ thuộc trạng thái phiên và **không** làm thay đổi dữ liệu DB.
  - **(b) Tạo `Order` mới (`API-04` — key mới hợp lệ):**
    1. Tạo đúng **1** bản ghi `Order` mới gắn với `sessionId`, `roundNumber = MAX(round_number của phiên) + 1` (bắt đầu từ `1`), `createdAt` (`+07:00`), `note` (sau trim hoặc `null`).
    2. Tạo đầy đủ các `OrderItem` tương ứng theo đúng thứ tự mảng `items[]` trong payload, mỗi dòng có `status = 'NEW'`, `unit_price_snapshot` lấy từ `menu_items.price` tại thời điểm ghi, `updated_at = now()`, giữ riêng từng dòng kể cả khi trùng `menuItemId`.
    3. Xây dựng `OrderDto` **thực tế** từ ID và dữ liệu `Order`/`OrderItem` vừa insert trong DB, rồi lưu response thực tế đó vào `idempotency_keys` (`route, sessionId, idempotencyKey, requestHash, 201, responseBody`) trong **cùng một transaction**.
    4. Không thay đổi, không gộp hay ghi đè các `Order` lượt trước (`BR-02`, `BR-04`).
    5. Desktop `D-02` (`/admin/kitchen`) nhìn thấy các món `NEW` mới sau lần refresh/polling tiếp theo; `M-02`/`D-03` hiển thị thêm lượt mới.
  - **(c) Replay hợp lệ (`API-04` — cùng key & cùng payload chuẩn hóa đã thành công):**
    1. Trả đúng `201` và `responseBody` (`OrderDto`) đã lưu trước đó trong `idempotency_keys` (kể cả khi phiên hiện đã `BILL_REQUESTED` hoặc `CLOSED`).
    2. **Không** tạo thêm `Order`, **không** tạo thêm `OrderItem`, **không** tăng `roundNumber` và **không** cập nhật hay ghi đè bản ghi `idempotency_keys`.
- **Hậu điều kiện thất bại (Failure Postcondition):**
  1. Rollback toàn bộ transaction: **không** tạo `Order` rỗng, **không** tạo `OrderItem` dở dang, **không** lưu bản ghi lỗi (`4xx`/`5xx`) vào `idempotency_keys`.
  2. Trả đúng HTTP status & error code theo `CONTRACT.md §12`.
  3. Frontend giữ nguyên giỏ món để nhân viên xử lý (riêng khi timeout/lỗi mạng chưa rõ kết quả, phải giữ nguyên **cả `Idempotency-Key` và snapshot payload** để retry hoặc đối soát, **không** tự sinh key mới cho cùng ý định).

### 6B.3. Main Flow, Alternative Flow & Exception Flow

#### Main Flow (Luồng chính)
1. `WAITER` mở màn hình `M-03` (`/m/sessions/:id/order`) từ phiên `OPEN` trên `M-02`.
2. Frontend gọi `API-03` (`GET /api/v1/menu-items`) và xác minh trạng thái phiên (`API-05` khi vào trực tiếp).
3. Frontend hiển thị thực đơn theo 3 nhóm `BEER`, `FOOD`, `DRINK`; đánh dấu rõ món tạm hết (`isAvailable = false`) và khóa không cho chọn.
4. `WAITER` chọn từ `1..30` dòng món khả dụng, nhập `quantity` (`1..99`), tùy chọn ghi chú từng món (`item.note <= 200`) và ghi chú chung của lượt (`order.note <= 200`), rồi xác nhận gửi bếp/quầy.
5. Frontend sinh (hoặc tái sử dụng khi retry) `Idempotency-Key` (UUID), chụp snapshot payload, khóa nút gửi chống double-click và gửi `API-04` (`POST /api/v1/dining-sessions/{sessionId}/orders`).
6. Backend thực thi kiểm tra tiền xử lý theo đúng **Error Precedence (`CONTRACT.md §12`, bước 1–4)**: `X-Role` (`403 ROLE_REQUIRED`) → quyền `WAITER` (`403 FORBIDDEN_ROLE`) → `Idempotency-Key` (`400 IDEMPOTENCY_KEY_REQUIRED` / `400 VALIDATION_ERROR` nếu > 128 ký tự) → validate Zod `param`/`body` (`400 VALIDATION_ERROR`).
7. Backend mở transaction và khóa bi quan hàng `dining_sessions` (`withSessionLock` — `SELECT ... FOR UPDATE`).
8. **Bên trong lock**, Backend thực thi theo đúng **Error Precedence (`CONTRACT.md §12`, bước 5–7)**:
   - *(Bước 5)* Kiểm replay / conflict trong `idempotency_keys`: cùng payload → trả `201` replay; khác payload → `409 IDEMPOTENCY_KEY_CONFLICT`.
   - *(Bước 6)* Kiểm tra tồn tại tài nguyên: `sessionId` tồn tại (`404 SESSION_NOT_FOUND`) và toàn bộ `menuItemId` tồn tại (`404 MENU_ITEM_NOT_FOUND`).
   - *(Bước 7)* Kiểm tra Business Guards: phiên `status === 'OPEN'` (`409 SESSION_NOT_OPEN`) → toàn bộ món `isAvailable === true` (`409 MENU_ITEM_UNAVAILABLE`) → chống tràn INT32 tổng giá trị gốc lịch sử + Order mới `<= 2_147_483_647` VND (`400 VALIDATION_ERROR`).
   - Cấp `roundNumber` mới trong lock → insert `orders` và `order_items` (`NEW`, `unit_price_snapshot` từ DB) → dựng `OrderDto` thực tế từ các ID/dữ liệu vừa insert → lưu `responseBody` thực tế vào `idempotency_keys` trong **cùng transaction** → commit.
9. Backend trả `201 Created` với `{ data: OrderDto }`.
10. Frontend sinh `Idempotency-Key` mới cho ý định kế tiếp, xóa giỏ hiện tại và điều hướng về `M-02` (refresh ngay `API-05`). `MANAGER` trên `D-02` nhận món mới sau chu kỳ polling/refresh.

#### Alternative Flow (Luồng thay thế)
- **Gọi thêm nhiều lượt (`DEMO-04`):** Sau khi đã có lượt 1 (kể cả khi các món lượt 1 đang `NEW`/`PREPARING`/`READY`/`SERVED`/`CANCELLED`/`REJECTED`), miễn phiên vẫn `OPEN`, `WAITER` tiếp tục vào `M-03` gửi lượt mới → tạo `Order` mới (`roundNumber = 2, 3, ...`) với `Idempotency-Key` mới, không gộp vào đơn cũ.
- **Nhiều dòng cùng `menuItemId` trong cùng payload:** Nếu payload gửi 2 dòng cùng `menuItemId` (ví dụ ghi chú khác nhau), Backend **giữ nguyên 2 bản ghi `OrderItem` riêng biệt** theo đúng thứ tự mảng `items[]`; Frontend chỉ gộp trước gửi nếu cùng `menuItemId` **và** cùng ghi chú và tổng `quantity <= 99`.
- **Tra cứu thực đơn bởi `MANAGER`:** `MANAGER` có quyền gọi `API-03` (`200`), nhưng không có quyền gọi `API-04` (`403 FORBIDDEN_ROLE`).
- **Thực đơn rỗng hoặc không chọn món:** Nếu thực đơn rỗng chỉ hiển thị trạng thái rỗng; nút gửi bị khóa khi giỏ chưa có dòng món nào.

#### Exception Flow (Giữ nguyên hệ mã `EX` chuẩn từ Master Baseline W2–W3)

| Mã EX | Tình huống ngoại lệ | HTTP | Error Code | Hành vi hệ thống bắt buộc |
|---|---|---|---|---|
| `EX-10a` | Thiếu/sai `X-Role` hoặc `MANAGER` gọi `API-04` | `403` | `ROLE_REQUIRED` / `FORBIDDEN_ROLE` | Chặn trước khi tra cứu idempotency; không ghi DB |
| `EX-09a` | Thiếu hoặc blank `Idempotency-Key` trên `API-04` | `400` | `IDEMPOTENCY_KEY_REQUIRED` | Chặn trước khi validate body; không ghi DB |
| `EX-03` | `Idempotency-Key` > 128 ký tự sau trim; `sessionId` sai miền INT32; `items` rỗng hoặc > 30 dòng; `quantity` ngoài `1..99`; `note` > 200 ký tự sau trim; tổng giá trị gốc lịch sử + Order mới > `2_147_483_647` VND (INT32 overflow) | `400` | `VALIDATION_ERROR` | Rollback / không ghi `Order` dở dang; không lưu replay |
| `EX-09b` | Gửi lại cùng `(route, sessionId, idempotencyKey)` và **cùng payload chuẩn hóa** đã thành công (kể cả khi phiên đã `BILL_REQUESTED` hoặc `CLOSED`) | `201` | *(Replay)* | Trả đúng `201` và body `OrderDto` cũ, không tạo `Order` mới |
| `EX-09c` | Gửi lại cùng `(route, sessionId, idempotencyKey)` nhưng **khác payload chuẩn hóa** | `409` | `IDEMPOTENCY_KEY_CONFLICT` | Chặn ghi, không tạo `Order` mới |
| `EX-10b` | `sessionId` không tồn tại | `404` | `SESSION_NOT_FOUND` | Không ghi DB; UI báo lỗi phiên không tồn tại |
| `EX-02` | Phiên không ở trạng thái `OPEN` (`BILL_REQUESTED` hoặc `CLOSED`) khi gọi `API-04` với key mới | `409` | `SESSION_NOT_OPEN` | Kiểm tra `OPEN` **trước** `isAvailable`; không ghi DB; UI khóa gọi món & refresh phiên |
| `EX-10b` | Có bất kỳ `menuItemId` nào trong `items[]` không tồn tại trong DB | `404` | `MENU_ITEM_NOT_FOUND` | Rollback toàn bộ Order; không ghi phần còn lại |
| `EX-04a` | Có bất kỳ món nào trong `items[]` có `isAvailable = false` (kể cả vừa bị đổi sang hết trước lúc gửi) | `409` | `MENU_ITEM_UNAVAILABLE` | Rollback toàn bộ Order; không ghi phần còn lại; UI refresh menu |
| `EX-09e` / `EX-10c` | Timeout hoặc lỗi mạng chưa xác định được kết quả sau khi gửi `API-04` | — | *(Client network error)* | Frontend **bắt buộc giữ nguyên cả `Idempotency-Key` và snapshot payload** để retry hoặc đối soát (refresh `API-05`); **tuyệt đối không** tự động sinh key mới cho cùng ý định. Chỉ tạo key mới khi người dùng bắt đầu ý định gọi mới hoặc đã xác nhận chắc chắn lần trước chưa được ghi |

### 6B.4. Quy tắc Validation, Snapshot đơn giá, Idempotency, Transaction & Race Condition

- **Validation (`CONTRACT.md §11`):**
  - `sessionId`, `menuItemId`: số nguyên dương `1 .. 2_147_483_647`.
  - `items`: mảng `1 .. 30` dòng; mỗi dòng `quantity` số nguyên `1 .. 99`.
  - `order.note`, `item.note`: tùy chọn, tối đa `200` ký tự sau `trim` (không tự cắt cụt).
  - `Idempotency-Key`: bắt buộc, không rỗng/blank (`400 IDEMPOTENCY_KEY_REQUIRED`), tối đa `128` ký tự sau `trim` (`400 VALIDATION_ERROR`).
  - **Chống tràn INT32 (bảo thủ):** Kiểm tra bằng số học an toàn (BigInt/number trước khi ghi `INTEGER`) sao cho `SUM(tất cả dòng lịch sử phiên kể cả CANCELLED/REJECTED) + SUM(Order mới) <= 2_147_483_647` VND. Vượt ngưỡng → `400 VALIDATION_ERROR` trước khi insert.
- **Snapshot đơn giá (`BR-05`, `DEC-02`):**
  - Đơn giá luôn đọc từ bảng `menu_items` ở Backend tại thời điểm tạo Order; tuyệt đối bỏ qua/không nhận giá hoặc tổng tiền từ client.
  - Sau khi tạo `OrderItem`, nếu `menu_items.price` thay đổi về sau, `order_items.unit_price_snapshot` của các dòng đã tạo **không bao giờ thay đổi**.
- **Idempotency (`CONTRACT.md §14`):**
  - Phạm vi khóa: `UNIQUE(route, session_id, idempotency_key)` trên `idempotency_keys`.
  - `request_hash`: `SHA-256` của JSON chuẩn hóa từ payload **sau** khi validate Zod (sort key object ổn định, giữ nguyên thứ tự mảng `items`, không băm giá lấy từ DB — dùng helper `backend/src/shared/idempotency.ts`).
  - **Response thực tế trong cùng transaction:** Sau khi insert `orders` và `order_items`, Backend dựng `OrderDto` thực tế từ các ID và giá trị DB vừa sinh (`order.id`, `roundNumber`, `createdAt` `+07:00`, `item.id`, `unitPrice`, `lineTotal`, `updatedAt`) rồi lưu chính `{ data: OrderDto }` đó vào cột `response_body` của `idempotency_keys` **trong cùng transaction** trước khi commit.
  - **Quyền trước replay:** Kiểm tra `X-Role` và quyền `WAITER` trước khi tra cứu `idempotency_keys`.
  - **Không lưu lỗi:** Không ghi response `4xx`/`5xx` vào `idempotency_keys`.
  - **Khi timeout chưa rõ kết quả:** Client **phải** giữ nguyên cả `Idempotency-Key` và snapshot payload đã gửi để retry hoặc đối soát (`API-05`). Không tự động sinh `Idempotency-Key` mới cho cùng ý định gọi món.
- **Transaction bắt buộc & đồng bộ Error Precedence (`CONTRACT.md §12`, `§15`):**
  - Toàn bộ luồng ghi `API-04` chạy trong **1 transaction duy nhất** dùng `withSessionLock(sessionId, ...)` (`SELECT ... FROM dining_sessions WHERE id = $1 FOR UPDATE`).
  - **Thứ tự bắt buộc sau khi đã giữ lock phiên (khớp 1:1 `CONTRACT.md §12` — cần đồng bộ giữa đặc tả UC-02, Sequence Diagram `SD-01` và Backend):**
    1. *(Bước 5)* Kiểm tra replay / conflict trong `idempotency_keys` (trả `201` replay hoặc `409 IDEMPOTENCY_KEY_CONFLICT`).
    2. *(Bước 6 — Resource Existence)* Kiểm tra `sessionId` tồn tại (`404 SESSION_NOT_FOUND`), rồi truy vấn & kiểm tra toàn bộ `menuItemId` tồn tại (`404 MENU_ITEM_NOT_FOUND`).
    3. *(Bước 7 — Business Guards)* Kiểm tra phiên đang `OPEN` (`409 SESSION_NOT_OPEN`) → kiểm toàn bộ món có `isAvailable === true` (`409 MENU_ITEM_UNAVAILABLE`, lấy `price` snapshot) → kiểm tổng giá trị gốc lịch sử + Order mới không vượt `2_147_483_647` VND (`400 VALIDATION_ERROR`).
    4. Cấp `roundNumber = MAX(round_number) + 1` (trong lock, bảo vệ thêm bởi `UNIQUE(session_id, round_number)`).
    5. Insert `orders`, insert toàn bộ `order_items` (`status = 'NEW'`), dựng `OrderDto` thực tế từ ID/dữ liệu đã insert, rồi insert `idempotency_keys` (`status_code = 201`, `response_body = { data: OrderDto }`) trong cùng `tx` → commit. Lỗi bất kỳ bước nào (ghi `Order`, `OrderItem` hoặc `idempotency_keys`) → rollback toàn bộ.
  - > **Lưu ý đối chiếu:** Bản `W2_W3_TEAM_Master_Baseline_v1.md` §A.5 từng diễn đạt *"kiểm OPEN trước availability, rồi validate tài nguyên món"*. Theo `CONTRACT.md §12`, thứ tự chuẩn hóa là **Bước 6 (`404 *_NOT_FOUND`) trước Bước 7 (Business Guards: `SESSION_NOT_OPEN` → `MENU_ITEM_UNAVAILABLE` → overflow)**. Sequence Diagram (`SD-01`) và Backend `modules/ordering/service.ts` bắt buộc bám theo `CONTRACT.md §12`.
- **3 kịch bản Race Condition bắt buộc kiểm chứng:**
  1. **Hai lượt gọi đồng thời (khác `Idempotency-Key`):** Khóa `dining_sessions FOR UPDATE` tuần tự hóa 2 transaction → cả 2 đều `201`, được cấp `roundNumber` kế tiếp nhau (vd `round 1` và `round 2`), không lỗi trùng `UNIQUE(session_id, round_number)`.
  2. **Hai request đồng thời cùng `Idempotency-Key`:** Khóa phiên tuần tự hóa → request 1 commit và ghi `idempotency_keys`; request 2 sau khi nhận lock đọc thấy bản ghi vừa lưu → trả `201` replay (nếu cùng payload) hoặc `409 IDEMPOTENCY_KEY_CONFLICT` (nếu khác payload), không bao giờ tạo 2 Order hay trả `500`.
  3. **`API-04` cạnh tranh với `API-08` (yêu cầu bill) hoặc `API-11` (đóng phiên không thanh toán):** Vì cả 3 endpoint đều khóa cùng hàng `dining_sessions FOR UPDATE`:
     - Nếu `API-08` hoặc `API-11` giữ lock trước và commit (`BILL_REQUESTED`/`CLOSED`) → `API-04` nhận `409 SESSION_NOT_OPEN`.
     - Nếu `API-04` giữ lock trước và commit (tạo thêm món `NEW`, `pendingCount > 0`) → `API-08` / `API-11` nhận `409 ITEMS_NOT_SERVED`.

### 6B.5. Giao diện Service & Repository đề xuất cho UC-02 (Huy & Việt chốt trước M2)

Giữ nguyên public interface `OrderingService` trong `backend/src/modules/ordering/routes.ts` (`listMenuItems`, `createOrder`).

Đề xuất các hàm Data Access trong `backend/src/modules/ordering/repository.ts` (Việt cung cấp, hỗ trợ nhận `tx: AppTransaction` từ `withSessionLock`, Huy gọi từ `service.ts`):
- `findAllMenuItems()`: trả toàn bộ `menu_items` (bao gồm `isAvailable = false`).
- `findIdempotencyRecord(tx, route, sessionId, key)`: tra cứu bản ghi replay trong lock.
- `findMenuItemsByIds(tx, ids)`: lấy danh sách món theo ID để kiểm tồn tại, `isAvailable` và `price`.
- `getSessionOrderAggregates(tx, sessionId)`: lấy `maxRoundNumber` và tổng giá trị gốc lịch sử hiện tại của phiên (phục vụ cấp `roundNumber` và kiểm INT32 overflow).
- `insertOrderWithItemsAndIdempotency(tx, orderData, itemsData, idempotencyData)`: ghi nguyên tử `orders`, `order_items` và `idempotency_keys` trong cùng `tx`.

### 6B.6. Acceptance Criteria — UC-02 (`AC-02` — Bàn giao cho QA / M2)

*(Bảo toàn mã chuẩn `AC-02` và đối chiếu với `DEMO-03`, `DEMO-04`, `TC-03`, `TC-04`, `TC-B01..B10`, `TC-BILL-02..04, 09`.)*

> **Phân loại phạm vi nghiệm thu:** Các tiêu chí được chia rõ thành **M2 (nghiệm thu trực tiếp module `ordering`)** và **Tích hợp liên milestone (`M3`/`M4`/`M5`)** để hoàn thành `M2` **không** bị chặn bởi việc chưa triển khai toàn bộ `API-06`/`API-08`/`API-11`.

| Mã tiêu chí | Phạm vi | Kịch bản kiểm chứng | Kết quả mong đợi |
|---|---|---|---|
| `AC-02.01` | M2 | `WAITER` và `MANAGER` gọi `API-03` | `200`, trả đầy đủ `MenuItemDto[]` gồm cả món `isAvailable = false` (không phụ thuộc trạng thái phiên) |
| `AC-02.02` | M2 | `MANAGER` gọi `API-04`, hoặc thiếu/sai `X-Role` | `403 FORBIDDEN_ROLE` / `403 ROLE_REQUIRED` (kiểm trước idempotency) |
| `AC-02.03` | M2 | `WAITER` gọi món lần đầu hợp lệ (`DEMO-03`) | `201`, tạo `Order` `roundNumber = 1`, toàn bộ `OrderItem` trạng thái `NEW`, `OrderDto.createdAt` và `OrderItemDto.updatedAt` đúng ISO 8601 `+07:00` (không yêu cầu `openedAt` trong `OrderDto`) |
| `AC-02.04` | M2 | `WAITER` gọi thêm nhiều lượt với `Idempotency-Key` mới (`DEMO-04`) | Tạo `Order` mới độc lập (`roundNumber = 2, 3, ...`), giữ nguyên lịch sử các lượt cũ |
| `AC-02.05` | M2 | Payload chứa nhiều dòng cùng `menuItemId` (vd khác ghi chú) | Backend giữ riêng từng dòng `OrderItem` đúng thứ tự `items[]`, không tự gộp mất ghi chú |
| `AC-02.06` | M2 | Thay đổi `menu_items.price` sau khi đã tạo Order | `OrderItemDto.unitPrice` (`unit_price_snapshot`) và `lineTotal` của lượt cũ không thay đổi |
| `AC-02.07` | M2 | Validation lỗi (`items` 0 hoặc 31 dòng, `quantity` 0 hoặc 100, `note` > 200 ký tự sau trim, `sessionId`/`menuItemId` sai miền INT32, `Idempotency-Key` > 128 ký tự) | `400 VALIDATION_ERROR`, rollback/không ghi DB, không lưu replay |
| `AC-02.08` | M2 | Thiếu hoặc blank `Idempotency-Key` trên `API-04` | `400 IDEMPOTENCY_KEY_REQUIRED` |
| `AC-02.09` | M2 | Phiên không tồn tại / `menuItemId` không tồn tại | `404 SESSION_NOT_FOUND` / `404 MENU_ITEM_NOT_FOUND` (kiểm trước Business Guards theo `CONTRACT.md §12`; rollback toàn bộ nếu 1 dòng lỗi) |
| `AC-02.10` | M2 *(seed/DB trực tiếp)* | Phiên đang `BILL_REQUESTED` hoặc `CLOSED` với key mới (`EX-02`) | `409 SESSION_NOT_OPEN` (sau bước 6 tồn tại tài nguyên, kiểm trước `isAvailable`) |
| `AC-02.11` | M2 | Gọi món có `isAvailable = false` (`EX-04a`) | UI khóa chọn; gọi API trực tiếp trả `409 MENU_ITEM_UNAVAILABLE`, rollback toàn bộ Order |
| `AC-02.12` | M2 | Tổng giá trị gốc lịch sử (kể cả `CANCELLED`/`REJECTED`) + Order mới > `2_147_483_647` VND | `400 VALIDATION_ERROR` trước khi ghi DB |
| `AC-02.13` | M2 | Replay cùng `(route, sessionId, idempotencyKey)` + cùng payload chuẩn hóa (kể cả khi phiên đã `BILL_REQUESTED`/`CLOSED`) | `201` trả đúng `OrderDto` thực tế đã lưu trong `idempotency_keys`, DB không tạo `Order` thứ hai |
| `AC-02.14` | M2 | Gửi lại cùng `(route, sessionId, idempotencyKey)` + khác payload chuẩn hóa | `409 IDEMPOTENCY_KEY_CONFLICT`, không tạo `Order` mới |
| `AC-02.15` | M2 | Timeout/lỗi mạng chưa rõ kết quả khi gửi `API-04` trên Mobile `M-03` | Frontend giữ nguyên **cả `Idempotency-Key` và snapshot payload** để retry hoặc đối soát (`API-05`); không tự sinh key mới cho cùng ý định |
| `AC-02.16` | M2 | Hai request `API-04` đồng thời (khác key) trên cùng phiên `OPEN` | Cả 2 trả `201` với 2 `roundNumber` liên tiếp khác nhau, không lỗi duplicate key |
| `AC-02.17` | **Liên milestone (M4/M5)** | `API-04` cạnh tranh đồng thời với `API-08` hoặc `API-11` | Tuần tự hóa qua `FOR UPDATE`: nếu `API-08`/`API-11` thắng → `API-04` trả `409 SESSION_NOT_OPEN`; nếu `API-04` thắng → `API-08`/`API-11` trả `409 ITEMS_NOT_SERVED` *(nghiệm thu khi `API-08`/`API-11` sẵn sàng; không chặn M2)* |
| `AC-02.18` | **M2 (`M-02`/`API-05`) · Liên milestone (`D-02`/`API-06`, M3)** | Đồng bộ 2 thiết bị trên API + PostgreSQL thật | Ở M2 nghiệm thu `M-03 → M-02` (`API-05`) & dữ liệu DB; kiểm chứng hiển thị trên `D-02` (`API-06`) thực hiện khi `M3` sẵn sàng |
| `AC-02.19` | M2 | Hai request `API-04` đồng thời cùng `Idempotency-Key` và cùng payload chuẩn hóa | Cả 2 trả `201` với cùng `OrderDto` thực tế (cùng `id`, `roundNumber`, `items[]`); DB chỉ tồn tại **đúng 1 `Order`**, không trả `500` |
| `AC-02.20` | M2 | Hai request `API-04` đồng thời cùng `Idempotency-Key` nhưng khác payload chuẩn hóa | Request hợp lệ giữ lock và ghi trước trả `201` (lưu `Order` + `idempotency_keys`); request còn lại trả `409 IDEMPOTENCY_KEY_CONFLICT`, không tạo `Order` thứ hai |
| `AC-02.21` | M2 | Phát sinh lỗi DB giữa quá trình ghi `orders`, `order_items` hoặc `idempotency_keys` | Rollback toàn bộ transaction: **không** để lại `Order` rỗng, `OrderItem` dở dang hoặc bản ghi `idempotency_keys` mồ côi |

### 6B.7. Traceability — UC-02

| Chiều truy vết | Mã chuẩn được giữ nguyên |
|---|---|
| **Use Case** | `UC-02` (Gọi món lần đầu & Gọi thêm) |
| **Functional Requirements** | `FR-03`, `FR-04`, `FR-05`, `FR-14` (và phân quyền `FR-13`) |
| **Business Rules & Decisions** | `BR-02`, `BR-04`, `BR-05`, `BR-12` · `DEC-02`, `DEC-06` · `NFR-02`, `NFR-03`, `NFR-04` |
| **APIs & Screens** | `API-03`, `API-04` · `M-03` (`/m/sessions/:id/order`), `M-02`, `D-02`, `D-03` |
| **Exception Codes** | `EX-02`, `EX-03`, `EX-04a`, `EX-09a..e`, `EX-10a..c` |
| **Acceptance / Demo / Test** | `AC-02` (`AC-02.01..21`) · `DEMO-03`, `DEMO-04` · `TC-03`, `TC-04`, `TC-B01..B10`, `TC-BILL-02..04, 09` |

### 6B.8. Khoảng thiếu triển khai hiện tại & Yêu cầu bàn giao (không sửa code trong task BA)

Qua rà soát mã nguồn hiện tại trên `main` (`39011d8`), các hạng mục sau **chưa được triển khai** và được bàn giao trực tiếp cho các thành viên thực hiện trong `M2`:

- **Bàn giao TV2 – Thanh (Frontend `frontend/src/modules/ordering/MobileOrder.tsx` & `shared/api/hooks.ts`):**
  1. **Giữ snapshot payload khi retry:** Hiện `useIdempotentAction` giữ `keyRef` nhưng vẫn đọc trực tiếp `cart` state hiện tại → cần snapshot payload tại lần gửi đầu, khóa sửa giỏ khi đang chờ retry cùng key (hoặc cho người dùng chọn *"Thử lại đúng đơn vừa gửi"* vs *"Tạo đơn mới với key mới"*).
  2. **Hỗ trợ ghi chú đầy đủ:** Hiện chưa có input cho `order.note` và `item.note` (tối đa `200` ký tự sau trim).
  3. **Cấu trúc giỏ hàng không gộp cứng theo `menuItemId`:** Hiện dùng `Record<number, number>` theo `menuItemId` → cần hỗ trợ nhiều dòng cùng `menuItemId` khi ghi chú khác nhau (chỉ gộp khi cùng `menuItemId` **và** cùng ghi chú và `quantity <= 99`).
  4. **Giới hạn tối đa 30 dòng mỗi Order trên UI:** Hiện chỉ clamp `quantity` `1..99`, chưa chặn/cảnh báo khi số dòng `> 30`.
  5. **Kiểm soát trạng thái phiên khi vào `M-03` trực tiếp:** Hiện chỉ gọi `api.listMenuItems()`, chưa kiểm tra `api.getSessionDetail(sessionId)` để xác nhận phiên tồn tại và đang `OPEN` trước khi cho gửi đơn.
- **Bàn giao TV3 – Huy (Backend `modules/ordering/service.ts`):**
  - Triển khai `OrderingService` (`listMenuItems`, `createOrder`) thay thế `notImplementedServices` (hiện vẫn trả `501`), đảm bảo thứ tự Error Precedence khớp `CONTRACT.md §12` (`idempotency → tồn tại tài nguyên → Business Guards`) trong `withSessionLock`, snapshot giá từ DB, INT32 overflow guard, lưu **response `OrderDto` thực tế** (từ ID/dữ liệu vừa insert) vào `idempotency_keys` trong cùng transaction, và giữ riêng từng dòng `items[]`.
  - Viết Backend unit + HTTP integration test cho các AC thuộc phạm vi **M2** (`AC-02.01..16`, `AC-02.19..21`); `AC-02.17` kiểm chứng khi `API-08`/`API-11` sẵn sàng.
- **Bàn giao TV4 – Việt (Database `modules/ordering/repository.ts`):**
  - Triển khai các hàm Data Access `ordering/repository.ts` hỗ trợ chạy chung `AppTransaction` từ `withSessionLock`, đảm bảo `UNIQUE(session_id, round_number)` và `UNIQUE(route, session_id, idempotency_key)` trên PostgreSQL 16 thật.
  - Kiểm thử toàn vẹn dữ liệu cho `M2`: 2 lượt gọi đồng thời (`AC-02.16`), replay đồng thời cùng key+payload (`AC-02.19`), cạnh tranh cùng key khác payload (`AC-02.20`), rollback toàn bộ khi lỗi ghi `Order`/`OrderItem`/`idempotency_keys` (`AC-02.21`); phối hợp kiểm thử `AC-02.17` liên milestone ở M4/M5.
- **Bàn giao TV5 – Đức Anh (QA):**
  - Cập nhật RTM cho `UC-02` theo bảng `6B.7`, đối chiếu `TC-B01..B10` và phân tách ca **M2** (`AC-02.01..16`, `AC-02.19..21`, gồm đổi giá `AC-02.06`, overflow `AC-02.12`, khác payload `AC-02.14`, timeout giữ key+payload `AC-02.15`, concurrency & rollback `AC-02.19..21`) khỏi ca **liên milestone** (`AC-02.17`, phần `D-02`/`API-06` của `AC-02.18`).

---

## 7. Definition of Done (DoD) & Acceptance Gate

### 7.1. Definition of Done cho một Use Case trọng tâm

Một Use Case trọng tâm chỉ được đánh dấu **Done** khi đáp ứng **đầy đủ** các điều kiện sau:
1. Đặc tả nghiệp vụ và Acceptance Criteria được Team Leader phê duyệt.
2. Sơ đồ UML liên quan (Activity, Sequence, Class, State, ERD) thống nhất với nghiệp vụ và mã nguồn.
3. Frontend kết nối **API thật** (không nghiệm thu trên Mock Server).
4. Backend chạy trên **PostgreSQL 16 thật** (không còn `501 NOT_IMPLEMENTED` ở module liên quan).
5. Toàn bộ Business Rules bắt buộc của UC được thực thi và kiểm chứng.
6. Các test nghiệp vụ bắt buộc (bao gồm biên và concurrency nếu có) đạt **Pass**; không còn lỗi nghiêm trọng chặn nghiệp vụ.
7. Có minh chứng thực tế gắn đúng **commit SHA** (ảnh màn hình, log API/test, dữ liệu DB).
8. GitHub Actions CI (**Merge Gate**) đạt **Passed**.
9. Team Leader (`TV1`) xác nhận nghiệm thu (**Approved**).

> **Nguyên tắc trung thực:** Không tuyên bố Done khi mới chỉ có UI mock, API scaffold, UML, schema hoặc tài liệu. Phần chưa triển khai phải ghi rõ `Not Implemented`, `Not Run`, `Waiting Dependency` hoặc `Blocked`.

### 7.2. M1 Acceptance Gate (UC-01)

- **TV1 (An):** Đặc tả UC-01 được phê duyệt; AC được xác nhận; Activity & Sequence đồng nhất.
- **TV2 (Thanh):** Mobile (`M-01`) mở bàn qua API thật; Desktop (`D-01`) đồng bộ trạng thái; UI xử lý lỗi & phân quyền đúng.
- **TV3 (Huy):** `API-01`, `API-02`, `API-05` hoạt động thật; không còn `501` trong module `tables`.
- **TV4 (Việt):** Migration & seed chạy thành công trên PostgreSQL 16 thật; Repository `tables` hoàn thành; ràng buộc 1 phiên hoạt động được kiểm thử concurrency.
- **TV5 (Đức Anh):** Test nghiệp vụ bắt buộc + test concurrency **Passed** trên môi trường thật; có log, ảnh và commit SHA.
- **Nghiệm thu chung:** CI **Passed**, không còn lỗi nghiêm trọng, Team Leader **Approved**.

---

## 8. Chính sách Review, Release & Xác nhận Chưa hoàn tất

- **Review & Merge Policy:** Mọi PR vào `main` yêu cầu cập nhật mới nhất với `main`, CI **Merge Gate** xanh, tối thiểu 1 approval và được **Team Leader (TV1)** phê duyệt merge. Không bypass branch protection.
- **Các nội dung đang chờ xác nhận chính thức của thành viên (chưa đánh dấu đã đồng thuận):**
  1. Xác nhận đồng thuận của cả 5 thành viên về phạm vi 4 UC trọng tâm (`W4C-TV1-01`).
  2. Xác nhận chính thức của **TV3 (Huy)** và **TV4 (Việt)** về phân chia tầng Backend và tên hàm Repository cho `UC-01` (`W4C-TV1-02`).
  3. Xác minh code Frontend thực tế của **TV2 (Thanh)** sau khi push lên remote branch (`W4C-TV2-01`).
  4. Đối chiếu mã `AF-xx` / `EF-xx` trong mục 6.4 với bộ mã ngoại lệ cũ của TV1 trước khi đưa vào báo cáo cuối kỳ.
  5. Chốt mốc thời gian (deadline) cụ thể cho từng milestone `M0–M5` sau khi nhóm thống nhất ngày bảo vệ.
