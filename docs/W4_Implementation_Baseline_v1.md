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

> Phần này cụ thể hóa và hoàn thiện đặc tả `UC-01` từ `CONTRACT.md v2.1` để toàn nhóm triển khai và nghiệm thu **M1** ngay. Các đặc tả chi tiết cho `UC-02`, `UC-04`, `UC-07` sẽ được hoàn thiện lần lượt trước `M2`, `M3`, `M4`.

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
