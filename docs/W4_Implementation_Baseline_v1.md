# W4 IMPLEMENTATION BASELINE — Kế hoạch Triển khai & Nghiệm thu (v1.0)

- **Dự án:** Hệ thống Quản lý Nhà hàng Bia hơi — Vận hành bàn & Quy trình phục vụ (MVP)
- **Owner:** TV1 – An (Team Leader / Business Analyst)
- **Phiên bản Implementation Baseline:** `W4 Implementation Baseline v1.1` — cập nhật tích hợp W4–W5 ngày 22/12/2026 (bảo toàn lịch sử v1.0 ngày 18/12/2026)
- **Hợp đồng nghiệp vụ & kỹ thuật hiện hành:** [CONTRACT.md](../CONTRACT.md) (`00_CONTRACT v2.1` + `CR-01..06` — toàn bộ 18 mã lỗi nghiệp vụ, API, DTO, State Machine giữ nguyên)
- **Tài liệu lịch sử tham chiếu:** [W2_W3_TEAM_Master_Baseline_v1.md](./W2_W3_TEAM_Master_Baseline_v1.md) (giữ nguyên để truy vết lịch sử)
- **Mốc SHA đối chiếu gần nhất:** `main` `7d2a2cf` (sau merge PR #9 và PR #10; CI `PR Quality Checks` xanh); `feature/TV2-ui-4uc` `771b48c` (chưa mở PR UI).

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

## 6C. Đặc tả Chi tiết & Acceptance Criteria — UC-04 và UC-05 (W4C-TV1-04 / M3 — Sẵn sàng review)

> **Trạng thái đặc tả:** Đã hoàn thiện phần `UC-04` (Xử lý chế biến & báo hết món) và `UC-05` (Theo dõi & xác nhận phục vụ) sẵn sàng review trước `M3`. **Không** thay đổi bất kỳ Business Rule, ID, DTO, Enum, Error Code hay API nào của `CONTRACT.md v2.1`, và **không** mở rộng nhánh hủy món `NEW → CANCELLED` (`UC-03`).

### 6C.1. Tổng quan, Actor và Phân quyền

| Thuộc tính | `UC-04` — Xử lý chế biến & báo hết món | `UC-05` — Theo dõi & xác nhận phục vụ |
|---|---|---|
| **Tên chuẩn (`CONTRACT v2.1`)** | Mô phỏng Bếp/Quầy bia cập nhật trạng thái & báo hết món | Theo dõi & Xác nhận phục vụ (đã mang món) |
| **Module** | `service` | `service` (phối hợp hiển thị trên `tables`) |
| **Mức độ ưu tiên** | **Must Have — Trọng tâm (M3)** | **Must Have — Hỗ trợ bắt buộc (M3)** |
| **Tác nhân & role kỹ thuật** | `ACT-02` (`MANAGER`, mô phỏng Bếp/Quầy bia `ACT-03`) | Cả `WAITER` & `MANAGER` theo dõi; **chỉ `WAITER`** xác nhận `READY → SERVED` |
| **API sử dụng** | `API-06` (`GET /api/v1/order-items`), `API-07` (`PATCH /api/v1/order-items/{itemId}/status`) | `API-05` (`GET /api/v1/dining-sessions/{sessionId}`), `API-07` (`PATCH /api/v1/order-items/{itemId}/status`) |
| **Màn hình chính / liên quan** | `D-02` (`/admin/kitchen`) / `M-02`, `D-03` | `M-02` (`/m/sessions/:id`) / `D-02`, `D-03` |
| **Thực thể chính** | `DiningSession`, `Order`, `OrderItem`, `MenuItem` *(chỉ đọc `isAvailable`/tên)* | `DiningSession`, `Order`, `OrderItem` |
| **FR / BR / DEC liên quan** | `FR-05`, `FR-06`, `FR-14` (`FR-13`) / `BR-06`, `BR-08`, `BR-12` / `DEC-03`, `DEC-04`, `DEC-06` | `FR-07`, `FR-08` (`FR-13`) / `BR-06`, `BR-07`, `BR-09`, `BR-12` / `DEC-03`, `DEC-04`, `DEC-06` |
| **AC / DEMO / TC chuẩn** | `AC-03` · `DEMO-07`, `DEMO-09` · `TC-07`, `TC-09`, `TC-C01..03`, `TC-C06`, `TC-D04`, `TC-D05` | `AC-04` · `DEMO-08` (theo dõi `REJECTED`: `DEMO-09`) · `TC-08`, `TC-09`, `TC-C04..06`, `TC-D04`, `TC-D05` |

- **Phân quyền API:**
  - `API-06` (`GET /api/v1/order-items?status=NEW,PREPARING,READY`): **chỉ `MANAGER`**.
  - `API-07` (`PATCH /api/v1/order-items/{itemId}/status`): cả `WAITER` và `MANAGER` đều gọi được endpoint, nhưng quyền thực thi phụ thuộc **cặp chuyển trạng thái (`from → to`)** theo mục `6C.4`.
- **Phạm vi loại trừ trong M3:** Transition `NEW → CANCELLED` (`WAITER`) thuộc `UC-03` (ưu tiên sau ở `M5`) vẫn giữ nguyên trong Contract/State Machine, **không** mở rộng đặc tả trong mục `6C` này.

### 6C.2. Tiền điều kiện & Hậu điều kiện (tách thao tác đọc vs ghi)

- **Tiền điều kiện:**
  1. *(Chung)* Header `X-Role` hợp lệ (`MANAGER` cho `API-06`; `WAITER` hoặc `MANAGER` cho `API-07`).
  2. *(`API-06` — đọc)* Không phụ thuộc trạng thái phiên; tham số query `?status=` (nếu truyền) phải gồm ít nhất 1 giá trị thuộc `ORDER_ITEM_STATUSES`.
  3. *(`API-07` — ghi)* Dòng `OrderItem` (`itemId`) tồn tại; **phiên bàn chứa dòng món phải đang ở trạng thái `OPEN`**; cặp chuyển trạng thái hợp lệ; đúng role cho phép của cặp chuyển; nếu `status = 'REJECTED'` thì bắt buộc có `rejectReason` hợp lệ (`1..200` ký tự sau trim).
- **Hậu điều kiện thành công:**
  - **(`API-06` — đọc):** Trả `200 { data: KitchenItemDto[] }` theo đúng danh sách trạng thái lọc (mặc định `NEW,PREPARING,READY`), sắp xếp `orderedAt ASC, id ASC`. **Không** làm thay đổi dữ liệu DB.
  - **(`API-07` — ghi):**
    1. Cập nhật đúng `order_items.status` sang trạng thái đích, cập nhật `order_items.updated_at = now()` (`+07:00` khi serialize), và lưu `order_items.reject_reason` (sau trim) nếu chuyển sang `REJECTED`.
    2. **Không** thay đổi `quantity`, `unit_price_snapshot`, `menu_item_id`, `order_id` hay `note`.
    3. **Không** tự động thay đổi `menu_items.is_available` khi chuyển sang `REJECTED` (`CONTRACT.md §7`).
    4. Khi chuyển sang `SERVED`, `summary.servedTotal` và `BillDto.grandTotal` tăng đúng `quantity × unitPrice` của dòng đó; `pendingItemCount` (số dòng chờ) giảm 1.
    5. Khi chuyển sang `REJECTED`, dòng món rời khỏi danh sách chờ mặc định của `API-06`, vẫn giữ nguyên lịch sử trong `Order`, `pendingItemCount` giảm 1 và **không** đóng góp vào `servedTotal`/`grandTotal`.
    6. Trả `200 { data: OrderItemDto }`.
- **Hậu điều kiện thất bại:**
  1. Rollback toàn bộ transaction: trạng thái, `updatedAt` và `rejectReason` của `OrderItem` giữ nguyên như trước request; không để lại dữ liệu cập nhật dở dang.
  2. Trả đúng HTTP status & error code theo `CONTRACT.md §12`.

### 6C.3. Main Flow, Alternative Flow & Exception Flow

#### Main Flow — `UC-04` (Xử lý chế biến trên `D-02`)
1. `MANAGER` mở màn hình `D-02` (`/admin/kitchen`).
2. Frontend gọi `API-06` (`GET /api/v1/order-items`, mặc định `?status=NEW,PREPARING,READY`) và duy trì polling 3000ms khi tab hiển thị.
3. `D-02` hiển thị các dòng món cần xử lý theo thứ tự `orderedAt ASC, id ASC`, gồm `tableCode`, `roundNumber`, `category`, `menuItemName`, `quantity`, trạng thái và ghi chú.
4. `MANAGER` bấm *"Nhận làm"* trên dòng `NEW` → Frontend gọi `API-07` với `{ status: "PREPARING" }`.
5. Backend kiểm tra theo Error Precedence `CONTRACT.md §12`, thực hiện trong transaction khóa `dining_sessions`, cập nhật `NEW → PREPARING` và `updated_at`, trả `200 { data: OrderItemDto }`.
6. Khi hoàn tất chế biến/pha bia, `MANAGER` bấm *"Xong"* trên dòng `PREPARING` → Frontend gọi `API-07` với `{ status: "READY" }`.
7. Backend kiểm tra & cập nhật `PREPARING → READY` và `updated_at`, trả `200`. Frontend refresh ngay `API-06`.

#### Main Flow — `UC-05` (Theo dõi & xác nhận phục vụ trên `M-02`)
1. `WAITER` (hoặc `MANAGER`) mở màn hình `M-02` (hoặc `D-03`) để theo dõi trạng thái từng món qua `API-05` (polling 3000ms khi tab hiển thị).
2. Khi một dòng món chuyển sang `READY`, `WAITER` mang **toàn bộ số lượng** (`quantity`) ra bàn.
3. `WAITER` bấm *"Đã mang"* → Frontend gọi `API-07` với `{ status: "SERVED" }`.
4. Backend kiểm tra Error Precedence & khóa phiên `dining_sessions`, cập nhật `READY → SERVED` và `updated_at`, trả `200 { data: OrderItemDto }`.
5. Frontend refresh ngay `API-05`; `servedTotal` tăng tương ứng, `pendingItemCount` giảm 1; dòng món biến mất khỏi danh sách chờ mặc định của `D-02` sau lần refresh/polling kế tiếp.

#### Alternative Flow (Luồng thay thế)
- **Từ chối món (`REJECTED` — `DEMO-09`):** Từ trạng thái `NEW` hoặc `PREPARING`, `MANAGER` chọn *"Hết món"*, nhập lý do (`1..200` ký tự sau trim) → `API-07` chuyển sang `REJECTED`, lưu `rejectReason`, giữ nguyên lịch sử và **không** đổi `MenuItem.isAvailable`.
- **Gọi món thay thế:** Sau khi một dòng bị `REJECTED`, miễn phiên vẫn `OPEN`, `WAITER` có thể gọi món khác ở `M-03` (`UC-02`).
- **Lọc trạng thái ở `API-06`:** `MANAGER` có thể truyền `?status=READY` hoặc danh sách nhiều trạng thái phân tách bởi dấu phẩy; mặc định là `NEW,PREPARING,READY`.
- **Hủy thao tác từ chối:** Nếu `MANAGER` đóng hộp thoại nhập lý do trên `D-02`, Frontend không gửi `API-07`.

#### Exception Flow (Giữ nguyên hệ mã `EX` chuẩn)

| Mã EX | Tình huống ngoại lệ | HTTP | Error Code | Hành vi hệ thống bắt buộc |
|---|---|---|---|---|
| `EX-10a` | Thiếu/sai `X-Role`, hoặc `WAITER` gọi `API-06` | `403` | `ROLE_REQUIRED` / `FORBIDDEN_ROLE` | Chặn trước khi truy vấn/cập nhật DB |
| `EX-03` | `itemId` sai miền INT32; `status` không thuộc enum; `?status=` không hợp lệ; chuyển sang `REJECTED` nhưng thiếu/blank hoặc `rejectReason` > 200 ký tự sau trim | `400` | `VALIDATION_ERROR` | Không cập nhật DB; UI giữ nguyên trạng thái cũ và hiển thị lỗi rõ ràng |
| `EX-10b` | `itemId` không tồn tại | `404` | `ORDER_ITEM_NOT_FOUND` | Không cập nhật DB; UI refresh danh sách |
| `EX-06` *(guard phiên)* | Phiên chứa dòng món không còn `OPEN` (`BILL_REQUESTED` hoặc `CLOSED`) | `409` | `SESSION_NOT_OPEN` | Kiểm **trước** cặp chuyển trạng thái và quyền transition; UI refresh phiên/bếp |
| `EX-06` *(transition)* | Chuyển trạng thái sai (kể cả tự chuyển sang chính nó hoặc chuyển từ trạng thái kết thúc `SERVED`/`REJECTED`/`CANCELLED`) | `409` | `INVALID_STATUS_TRANSITION` | Không cập nhật DB; UI refresh để đồng bộ trạng thái mới nhất |
| `EX-06` *(role transition)* | Cặp chuyển **hợp lệ** nhưng sai role (vd: `WAITER` gọi `PREPARING`/`READY`/`REJECTED`, hoặc `MANAGER` gọi `SERVED`) | `403` | `FORBIDDEN_ROLE` | Kiểm **sau** khi đã xác định cặp chuyển hợp lệ; không cập nhật DB |
| `EX-04b` | Báo hết món hợp lệ (`NEW`/`PREPARING → REJECTED` có `rejectReason` 1–200 ký tự sau trim) nhưng `rejectReason` bị rỗng/toàn khoảng trắng | `400` | `VALIDATION_ERROR` | Bắt cả ở UI và Zod Backend (`EX-04b` / `EX-03`) |
| `EX-10b` *(stale/race)* | Hai thiết bị thao tác đồng thời trên cùng một món, hoặc UI dùng dữ liệu cũ do polling | `200` / `409` | `INVALID_STATUS_TRANSITION` / `SESSION_NOT_OPEN` | Request sau đọc lại trạng thái thực tế trong lock `dining_sessions` và kiểm tra đầy đủ guard: nếu transition mới vẫn hợp lệ (và phiên `OPEN`, đúng role) thì **có thể thành công (`200`)**; nếu không hợp lệ hoặc loại trừ lẫn nhau thì bị từ chối `409` và UI tự refresh |
| `EX-10c` | Lỗi mạng hoặc mất response sau khi gửi `API-07` | — | *(Client network error)* | Frontend **không** tự giả định thành công hay thất bại; refresh `API-06`/`API-05` để đối soát trạng thái thật trong DB trước khi thao tác lại |

### 6C.4. Business Rules, State Machine, Validation & Transaction

#### Bảng State Transition đầy đủ của `OrderItem` (`CONTRACT.md §7`)

| Từ (`from`) | Sang (`to`) | Role được phép | Điều kiện bổ sung | Phạm vi M3 |
|---|---|---|---|---|
| `NEW` | `PREPARING` | `MANAGER` | Phiên `OPEN` | **`UC-04` (M3)** |
| `PREPARING` | `READY` | `MANAGER` | Phiên `OPEN` | **`UC-04` (M3)** |
| `NEW` | `REJECTED` | `MANAGER` | Phiên `OPEN`, `rejectReason` hợp lệ (`1..200` ký tự sau trim) | **`UC-04` (M3)** |
| `PREPARING` | `REJECTED` | `MANAGER` | Phiên `OPEN`, `rejectReason` hợp lệ (`1..200` ký tự sau trim) | **`UC-04` (M3)** |
| `READY` | `SERVED` | `WAITER` | Phiên `OPEN`, xác nhận **toàn bộ `quantity`** | **`UC-05` (M3)** |
| `NEW` | `CANCELLED` | `WAITER` | Phiên `OPEN`, hủy toàn bộ `quantity` | *`UC-03` (giữ trong Contract, ưu tiên M5)* |

- **Trạng thái kết thúc:** `SERVED`, `REJECTED`, `CANCELLED` **không có lối ra**. Mọi cặp khác (kể cả `from === to`) đều trả `409 INVALID_STATUS_TRANSITION`.
- **Cấm nghiệp vụ ngoài phạm vi:** Không phục vụ từng phần, không sửa `quantity` sau khi gửi Order, từ chối một `OrderItem` **không** tự đổi `MenuItem.isAvailable`.
- **Không dùng `Idempotency-Key` cho `API-07`:** Theo `CONTRACT.md §14`, `Idempotency-Key` chỉ áp dụng cho `API-04` và `API-10`. Không tự bổ sung cơ chế này cho `API-07`.
- **Error Precedence bắt buộc (`CONTRACT.md §12`) cho `API-07`:**
  1. Header `X-Role` (`403 ROLE_REQUIRED`)
  2. Validate `param` (`itemId`) & `body` (`status`, `rejectReason` khi `REJECTED`) (`400 VALIDATION_ERROR`)
  3. Tồn tại tài nguyên `OrderItem` (`404 ORDER_ITEM_NOT_FOUND`)
  4. Business Guards (sau khi đã giữ lock `dining_sessions`):
     - Phiên đang `OPEN` (`409 SESSION_NOT_OPEN`)
     - Cặp chuyển `from → to` hợp lệ (`409 INVALID_STATUS_TRANSITION`)
     - Quyền `role` của cặp chuyển hợp lệ (`403 FORBIDDEN_ROLE`)
- **Transaction & Locking (`CONTRACT.md §15`):**
  - `API-07` phải chạy trong **1 transaction** và **khóa hàng `dining_sessions` (`FOR UPDATE`)** trước khi đọc lại trạng thái hiện tại của `OrderItem` (`SELECT` mới nhất bên trong lock) và thực hiện cập nhật `status`, `updated_at`, `reject_reason`.
  - **Race condition bắt buộc kiểm chứng (mô tả rõ dữ liệu khởi tạo, thứ tự lock và kết quả hợp lệ):**
    1. **Hai lần cập nhật đồng thời trên cùng `OrderItem` (`AC-03.11`):**
       - *Nguyên tắc chung:* Không mặc định hai request luôn cho đúng một `200` và một `409`. Request giữ lock sau **phải đọc lại trạng thái thực tế của `OrderItem` bên trong lock** và kiểm tra lại đầy đủ guard (`OPEN → transition hợp lệ → role`). Nếu transition mới từ trạng thái đã đổi vẫn hợp lệ (vd request 1 `NEW → PREPARING`, request 2 `PREPARING → READY` hoặc `PREPARING → REJECTED`) thì request 2 vẫn có thể trả `200`.
       - *Các cặp thực sự loại trừ lẫn nhau / lặp transition:* Dữ liệu khởi tạo phiên `OPEN`, cặp lặp `NEW → PREPARING` vs `NEW → PREPARING` (trên 1 dòng `NEW`) hoặc `PREPARING → READY` vs `PREPARING → REJECTED` (trên 1 dòng `PREPARING`). Cả hai đều khóa `dining_sessions FOR UPDATE` → request vào lock trước commit `200`; request sau đọc lại trạng thái mới trong lock và bị từ chối `409 INVALID_STATUS_TRANSITION`. *(Lưu ý: cặp `NEW → PREPARING` vs `NEW → REJECTED` **không** luôn loại trừ lẫn nhau — nếu `PREPARING` được ghi trước thì `REJECTED` chạy sau vẫn hợp lệ `200` vì `PREPARING → REJECTED` được phép; ngược lại, nếu `REJECTED` được ghi trước thì `PREPARING` chạy sau trả `409 INVALID_STATUS_TRANSITION`.)*
    2. **`API-07` cạnh tranh với `API-08`, `API-10`, `API-11` *(liên milestone M4/M5 — `AC-04.07`)*:** Mọi thao tác đều khóa cùng hàng `dining_sessions FOR UPDATE` trước khi đọc lại trạng thái phiên và các dòng món.
       - *`API-07` vs `API-08` (phiên `OPEN`, 1 dòng `READY` cuối cùng, `pendingCount = 1`):* Nếu `API-07` (`READY → SERVED`) chạy trước → `pendingCount = 0, servedCount > 0` → `API-08` chạy sau **thành công `200 → BILL_REQUESTED`**. Ngược lại, nếu `API-08` chạy trước khi còn `READY` → `API-08` trả **`409 ITEMS_NOT_SERVED`**; `API-07` chạy sau vẫn **có thể thành công `200 → SERVED`**.
       - *`API-07` vs `API-11` (phiên `OPEN`, 1 dòng chờ cuối cùng `NEW`/`PREPARING`, `servedCount = 0`):* Nếu `API-07` (`NEW/PREPARING → REJECTED`) chạy trước → `pendingCount = 0, servedCount = 0` → `API-11` chạy sau **thành công `200 → CLOSED` (không tạo `Payment`)**. Ngược lại, nếu `API-11` chạy trước khi còn món chờ → `API-11` trả **`409 ITEMS_NOT_SERVED`**; `API-07` chạy sau vẫn có thể thành công `200 → REJECTED`.
       - *`API-07` vs `API-10` (tuân thủ đúng Error Precedence `CONTRACT.md §12`):* Thứ tự guard của `API-10` luôn là **`PAYMENT_ALREADY_EXISTS → SESSION_NOT_BILL_REQUESTED → ITEMS_NOT_SERVED → SESSION_EMPTY`**. Vì vậy, khi phiên còn `OPEN`, `API-10` trả **`409 SESSION_NOT_BILL_REQUESTED`** (không mặc định trả `ITEMS_NOT_SERVED`). Chỉ khi dữ liệu bất thường phiên đã `BILL_REQUESTED` mà vẫn còn dòng chờ thì `API-10` mới trả `409 ITEMS_NOT_SERVED`; khi phiên đã `BILL_REQUESTED` hoặc `CLOSED` thì `API-07` trả `409 SESSION_NOT_OPEN`.
- **Quy tắc hiển thị & tính tiền (`CONTRACT.md §13`):**
  - `OrderItemDto.lineTotal = quantity × unitPrice` cho **mọi** trạng thái (giá trị gốc lịch sử).
  - `BillLineDto.lineTotal = (status === 'SERVED') ? quantity × unitPrice : 0` (giá trị trên hóa đơn).
  - `pendingItemCount` (và `blockingItemCount`) đếm **số dòng (`OrderItem`)** đang ở `NEW | PREPARING | READY`, **không** phải tổng `quantity`.
  - Chỉ các dòng `SERVED` đóng góp vào `summary.servedTotal` / `BillDto.grandTotal`.
- **Polling (`CONTRACT.md §16`):** `D-02` poll `API-06`, `M-02` poll `API-05` chu kỳ `3000 ms` khi `!document.hidden`, tạm dừng khi ẩn tab và refresh ngay sau mỗi mutation. Đây là cấu hình mục tiêu, **không** phải cam kết SLA cứng (cần đo thực tế khi chạy 2 thiết bị).

### 6C.5. Giao diện Service & Repository đề xuất cho UC-04 / UC-05 (Huy & Việt chốt trước M3)

Giữ nguyên public interface `ServiceModuleService` trong `backend/src/modules/service/routes.ts` (`listKitchenItems`, `updateOrderItemStatus`).

- **Huy (Business Service — `backend/src/modules/service/service.ts`):** điều phối validation, Error Precedence (`SESSION_NOT_OPEN → INVALID_STATUS_TRANSITION → FORBIDDEN_ROLE`), chuẩn hóa `updatedAt` ISO `+07:00`, trả DTO đúng Contract và gọi `withSessionLock`.
- **Việt (Data Access — `backend/src/modules/service/repository.ts`, đề xuất):**
  - `findKitchenItems(statuses)`: truy vấn `order_items` join `orders`, `dining_sessions`, `tables`, `menu_items`, lọc theo `statuses`, sắp xếp `orders.created_at ASC, order_items.id ASC`.
  - `findOrderItemSessionId(itemId)`: tìm `session_id` của `itemId` để xác định khóa phiên (hoặc trả `undefined` → `404 ORDER_ITEM_NOT_FOUND`).
  - `findOrderItemForUpdate(tx, itemId)`: đọc lại bản ghi `order_items` mới nhất **sau khi** đã giữ lock `dining_sessions`.
  - `updateOrderItemStatus(tx, itemId, status, rejectReason, updatedAt)`: cập nhật đúng 3 cột `status`, `reject_reason`, `updated_at` (không đụng `quantity`, `unit_price_snapshot` hay `menu_items.is_available`).

> *Lưu ý:* Tên các hàm Repository trên là đề xuất để Huy và Việt thống nhất trước khi implement `M3`; public interface `ServiceModuleService` và API Contract giữ nguyên.

### 6C.6. Acceptance Criteria — UC-04 (`AC-03`) và UC-05 (`AC-04`)

*(Giữ nguyên mã chuẩn **`AC-03`** cho `UC-04` và **`AC-04`** cho `UC-05`. Tách rõ phạm vi **M3** vs **Liên milestone M4/M5** để không chặn hoàn thành `M3` bởi API thanh toán.)*

| Mã tiêu chí | Phạm vi | Kịch bản kiểm chứng | Kết quả mong đợi |
|---|---|---|---|
| `AC-03.01` | M3 | `MANAGER` gọi `API-06` không truyền `?status=` | `200`, trả các dòng `NEW`, `PREPARING`, `READY` sắp xếp `orderedAt ASC, id ASC` |
| `AC-03.02` | M3 | `MANAGER` gọi `API-06?status=READY` (hoặc nhiều trạng thái hợp lệ) | `200`, lọc đúng trạng thái yêu cầu; `?status=` rỗng/sai enum trả `400 VALIDATION_ERROR` |
| `AC-03.03` | M3 | `WAITER` gọi `API-06`, hoặc thiếu/sai `X-Role` | `403 FORBIDDEN_ROLE` / `403 ROLE_REQUIRED` |
| `AC-03.04` | M3 | `MANAGER` chuyển `NEW → PREPARING` và `PREPARING → READY` (`DEMO-07`) | `200`, cập nhật `status` & `updatedAt` (`+07:00`), giữ nguyên `quantity` & `unitPrice` |
| `AC-03.05` | M3 | `MANAGER` chuyển `NEW → REJECTED` hoặc `PREPARING → REJECTED` kèm `rejectReason` hợp lệ (`DEMO-09`) | `200`, lưu `rejectReason` (sau trim), dòng món rời danh sách chờ mặc định `API-06`, giữ nguyên lịch sử, **`MenuItem.isAvailable` không tự đổi**, không cộng vào `servedTotal` |
| `AC-03.06` | M3 | `REJECTED` thiếu `rejectReason`, toàn khoảng trắng hoặc > 200 ký tự sau trim (`EX-04b`) | `400 VALIDATION_ERROR`, không cập nhật DB |
| `AC-03.07` | M3 | `itemId` sai miền INT32 / không tồn tại | `400 VALIDATION_ERROR` / `404 ORDER_ITEM_NOT_FOUND` |
| `AC-03.08` | M3 *(seed/DB)* | Gọi `API-07` khi phiên đang `BILL_REQUESTED` hoặc `CLOSED` | `409 SESSION_NOT_OPEN` (kiểm trước transition & role transition) |
| `AC-03.09` | M3 | Chuyển trạng thái sai (vd `NEW → READY`, `NEW → SERVED`, `PREPARING → PREPARING`, hoặc từ `SERVED`/`REJECTED`/`CANCELLED`) | `409 INVALID_STATUS_TRANSITION`, không cập nhật DB |
| `AC-03.10` | M3 | `WAITER` gọi `NEW → PREPARING`, `PREPARING → READY` hoặc `NEW/PREPARING → REJECTED` | `403 FORBIDDEN_ROLE` (sau khi đã xác định cặp chuyển hợp lệ) |
| `AC-03.11` | M3 | Hai request cập nhật đồng thời cùng `OrderItem` (các cặp loại trừ/lặp transition: `NEW → PREPARING` vs `NEW → PREPARING` trên 1 dòng `NEW`, hoặc `PREPARING → READY` vs `PREPARING → REJECTED` trên 1 dòng `PREPARING`, phiên `OPEN`) | Request giữ lock trước trả `200`; request sau đọc lại trạng thái trong lock và trả `409 INVALID_STATUS_TRANSITION`. *(Lưu ý: cặp `NEW → PREPARING` vs `NEW → REJECTED` **không** luôn loại trừ lẫn nhau: nếu `PREPARING` ghi trước thì `REJECTED` sau vẫn `200`; nếu `REJECTED` ghi trước thì `PREPARING` sau trả `409 INVALID_STATUS_TRANSITION`)* |
| `AC-03.12` | M3 | Lỗi DB trong lúc thực thi `API-07` | Rollback toàn bộ; `status`, `updatedAt`, `rejectReason` không thay đổi dở dang |
| `AC-04.01` | M3 | `WAITER` xác nhận `READY → SERVED` (`DEMO-08`) | `200`, xác nhận toàn bộ `quantity`, cập nhật `status = 'SERVED'` & `updatedAt` (`+07:00`), `pendingItemCount` giảm 1 dòng |
| `AC-04.02` | M3 | `MANAGER` gọi `READY → SERVED` | `403 FORBIDDEN_ROLE` (cặp chuyển hợp lệ nhưng sai role) |
| `AC-04.03` | M3 | `WAITER` gọi `NEW → SERVED` hoặc `PREPARING → SERVED` | `409 INVALID_STATUS_TRANSITION` |
| `AC-04.04` | M3 | Kiểm tra tính tiền sau khi `SERVED` và `REJECTED` (`API-05`) | `OrderItemDto.lineTotal` giữ `quantity × unitPrice` cho mọi trạng thái; **chỉ `SERVED`** cộng vào `summary.servedTotal`; `pendingItemCount` đếm số **dòng**, không phải tổng `quantity` |
| `AC-04.05` | M3 | Đồng bộ 2 thiết bị `D-02` ↔ `M-02` trên API + PostgreSQL thật | `MANAGER` đổi `NEW → PREPARING → READY` / `REJECTED` → `M-02` cập nhật trạng thái & `rejectReason`; `WAITER` bấm `READY → SERVED` → `D-02` gỡ dòng khỏi danh sách chờ sau polling/refresh (ghi độ trễ thực tế, không SLA cứng) |
| `AC-04.06` | M3 | Lỗi mạng / mất response sau khi bấm `API-07` trên `D-02` hoặc `M-02` | UI không giả định thành công/thất bại, gọi refresh `API-06`/`API-05` để đồng bộ trạng thái thật từ DB |
| `AC-04.07` | **Liên milestone (M4/M5)** | `API-07` cạnh tranh đồng thời với `API-08`, `API-10` hoặc `API-11` *(khóa `dining_sessions FOR UPDATE`)* | **(a) `API-07` vs `API-08`** *(phiên `OPEN`, 1 dòng `READY` cuối)*: nếu `API-07` (`READY→SERVED`) trước → `API-08` trả `200 BILL_REQUESTED`; nếu `API-08` trước → `409 ITEMS_NOT_SERVED` và `API-07` sau vẫn `200`. **(b) `API-07` vs `API-11`** *(phiên `OPEN`, 1 dòng chờ cuối, `served=0`)*: nếu `API-07` (`→REJECTED`) trước → `API-11` trả `200 CLOSED`; nếu `API-11` trước → `409 ITEMS_NOT_SERVED` và `API-07` sau vẫn `200`. **(c) `API-07` vs `API-10`**: `API-10` theo đúng precedence `PAYMENT_ALREADY_EXISTS → SESSION_NOT_BILL_REQUESTED → ITEMS_NOT_SERVED → SESSION_EMPTY` (khi phiên còn `OPEN`, `API-10` trả `409 SESSION_NOT_BILL_REQUESTED`, không mặc định `ITEMS_NOT_SERVED`); nếu phiên đã `BILL_REQUESTED`/`CLOSED`, `API-07` trả `409 SESSION_NOT_OPEN` *(không chặn M3)* |
| `AC-04.08` | **Liên milestone (M4)** | Đối chiếu `BillLineDto.lineTotal` trên `API-09` (`D-03`/`M-02`) | Dòng `SERVED` (kể cả **`unitPrice = 0`**) có `billable = true` và `lineTotal = quantity × unitPrice`; các dòng `NEW`, `PREPARING`, `READY`, `CANCELLED`, `REJECTED` có `billable = false` và `lineTotal = 0` *(không chặn M3)* |

### 6C.7. Traceability — UC-04 & UC-05

| UC | FR | BR / DEC | API | Screen | Entity | Exception | AC | DEMO | TC |
|---|---|---|---|---|---|---|---|---|---|
| `UC-04` | `FR-05`, `FR-06`, `FR-14` (`FR-13`) | `BR-06`, `BR-08`, `BR-12`; `DEC-03`, `DEC-04`, `DEC-06` | `API-06`, `API-07` | `D-02` *(phản ánh sang `M-02`, `D-03`)* | `DiningSession`, `Order`, `OrderItem`, `MenuItem` *(đọc)* | `EX-03`, `EX-04b`, `EX-06`, `EX-10a..c` | `AC-03` (`AC-03.01..12`) | `DEMO-07`, `DEMO-09` | `TC-07`, `TC-09`, `TC-C01..03`, `TC-C06`, `TC-D04`, `TC-D05` |
| `UC-05` | `FR-07`, `FR-08` (`FR-13`) | `BR-06`, `BR-07`, `BR-09`, `BR-12`; `DEC-03`, `DEC-04`, `DEC-06` | `API-05`, `API-07` | `M-02` *(phối hợp `D-02`, `D-03`)* | `DiningSession`, `Order`, `OrderItem` | `EX-03`, `EX-06`, `EX-10a..c` | `AC-04` (`AC-04.01..08`) | `DEMO-08` *(kèm `DEMO-09`)* | `TC-08`, `TC-09`, `TC-C04..06`, `TC-D04`, `TC-D05` |

### 6C.8. Khoảng thiếu triển khai hiện tại & Yêu cầu bàn giao (dựa trên code `main`)

Qua rà soát mã nguồn thực tế (`backend/src/modules/service/routes.ts`, `frontend/src/modules/service/AdminKitchen.tsx`, `frontend/src/modules/tables/MobileSession.tsx`, `frontend/src/modules/billing/AdminSession.tsx`), các hạng mục sau **chưa hoàn thiện** và được bàn giao cho `M3`:

- **Bàn giao TV2 – Thanh (Frontend):**
  1. **`AdminKitchen.tsx` (`D-02`):** Giữ bảng 3 cột `NEW` / `PREPARING` / `READY`; bổ sung **bộ lọc `Tất cả` / `BEER` / `FOOD` / `DRINK`** theo `CONTRACT.md §4` (lọc trực tiếp ở Frontend từ `KitchenItemDto.category`, **không** thêm API, màn hình hay role mới); thay `prompt()` bằng modal/inline form có trim validation `1..200` ký tự (hiện chuỗi `"   "` lọt qua `if (!rejectReason) return;`); thêm khóa nút in-flight chống bấm đúp khi gọi `API-07`; hiển thị `item.note` trên thẻ món.
  2. **`MobileSession.tsx` (`M-02`):** Thêm khóa nút in-flight cho nút *"Đã mang"* (`READY → SERVED`) để tránh double-click gây lỗi `409` trên lần bấm thứ 2; hiển thị `item.note` và `order.note`.
  3. **`AdminSession.tsx` (`D-03`):** Hiển thị `l.rejectReason` cho các dòng `REJECTED` (hiện đang thiếu).
- **Bàn giao TV3 – Huy (Backend `modules/service/service.ts`):**
  1. Triển khai `ServiceModuleService` (`listKitchenItems`, `updateOrderItemStatus`) thay thế `notImplementedServices` (hiện vẫn trả `501`).
  2. Đảm bảo `API-07` khóa `dining_sessions` trước khi đọc lại `OrderItem`, giữ đúng Error Precedence `CONTRACT.md §12`, cập nhật `updatedAt` (`+07:00`) và **không** đổi `menu_items.is_available` khi `REJECTED`.
  3. Error handler (`backend/src/shared/http.ts`) đã có nhánh xử lý `ZodError → 400 VALIDATION_ERROR`; cần viết HTTP test xác minh hành vi cho query `?status=` sai/rỗng tại `KitchenQuerySchema.parse(...)` (chưa kết luận là lỗi đã xác định).
  4. Xác nhận cùng Việt interface 4 hàm đề xuất của `service/repository.ts`; viết Backend unit + HTTP integration test cho `AC-03.01..12` và `AC-04.01..06`; cập nhật `SD-02` khớp mã nguồn thật.
- **Bàn giao TV4 – Việt (Database `modules/service/repository.ts`):**
  1. Triển khai Data Access `service/repository.ts` dùng chung `AppTransaction` từ `withSessionLock`, đảm bảo sắp xếp `orderedAt ASC, id ASC` và đọc lại `OrderItem` trong lock.
  2. Kiểm thử concurrency trên PostgreSQL 16 thật: 2 lần cập nhật đồng thời cùng `OrderItem` (`AC-03.11`) và rollback khi lỗi ghi (`AC-03.12`).
- **Bàn giao TV5 – Đức Anh (QA):**
  1. Cập nhật RTM cho `UC-04`/`UC-05` theo bảng `6C.7`, bổ sung test cases cho khoảng trống hiện có (`rejectReason` blank/trắng/quá 200 ký tự, `itemId` không tồn tại, `SESSION_NOT_OPEN`, sai role của transition hợp lệ, trạng thái kết thúc, concurrency 2 thiết bị, đo độ trễ polling thực tế trên Wi-Fi).
  2. Tách rõ tiêu chí `M3` khỏi ca liên milestone (`AC-04.07`, `AC-04.08`).

---

## 6D. Đặc tả Chi tiết & Acceptance Criteria — UC-06 và UC-07 (W4C-TV1-04 / M4 — Sẵn sàng review)

> **Trạng thái đặc tả:** Đã hoàn thiện phần cuối cùng của `W4C-TV1-04` (`UC-06` & `UC-07` cho **M4**). **Không** thay đổi bất kỳ Business Rule, ID, DTO, Enum, Error Code hay API nào của `CONTRACT.md v2.1`. `UC-06a` (đóng phiên không thanh toán, `API-11`) vẫn là Use Case độc lập thuộc phạm vi ưu tiên sau (`M5`) — mục này chỉ đối chiếu guard `API-11` và các tình huống cạnh tranh liên quan.

### 6D.1. Tổng quan, Actor và Phân quyền

| Thuộc tính | `UC-06` — Xem phiên & yêu cầu thanh toán | `UC-07` — Xác nhận thanh toán & đóng bàn |
|---|---|---|
| **Tên chuẩn (`CONTRACT v2.1`)** | Xem chi tiết phiên & Gửi yêu cầu thanh toán | Xác nhận thanh toán & Đóng bàn |
| **Module** | `billing` (dùng chung truy vấn `tables` qua `API-05`) | `billing` |
| **Mức độ ưu tiên** | **Must Have — Hỗ trợ bắt buộc (M4)** | **Must Have — Trọng tâm (M4)** |
| **Tác nhân & role kỹ thuật** | `WAITER` (luồng chính) & `MANAGER` (hỗ trợ) | Cả hai xem bill (`API-09`); **chỉ `MANAGER`** xác nhận thanh toán (`API-10`) |
| **API sử dụng** | `API-05` (`GET /api/v1/dining-sessions/{sessionId}`), `API-08` (`POST .../bill-request`), `API-09` (`GET .../bill`) | `API-09` (`GET .../bill`), `API-10` (`POST .../payments`) |
| **Màn hình chính / liên quan** | `M-02` (`/m/sessions/:id`), `D-03` (`/admin/sessions/:id`) *(phản ánh sang `M-01`/`D-01`)* | `D-03` (`/admin/sessions/:id`) *(phản ánh về `M-01`/`D-01` trạng thái `AVAILABLE`)* |
| **Thực thể chính** | `DiningSession`, `Table`, `Order`, `OrderItem` | `DiningSession`, `Payment`, `Order`, `OrderItem` (+ bảng hạ tầng `idempotency_keys`) |
| **FR / BR / DEC liên quan** | `FR-09`, `FR-10` (`FR-13`) / `BR-02`, `BR-04`, `BR-08`, `BR-09`, `BR-11`, `BR-12` / `DEC-02`, `DEC-06`, `DEC-07` | `FR-12` (`FR-13`) / `BR-09`, `BR-10`, `BR-11`, `BR-12` / `DEC-02`, `DEC-05`, `DEC-06`, `DEC-07` |
| **AC / DEMO / TC chuẩn** | `AC-05` · `DEMO-10`, `DEMO-14` · `TC-10`, `TC-14`, `TC-BILL-01..03`, `TC-BILL-04b` | `AC-05`, `AC-06` · `DEMO-11`, `DEMO-12`, `DEMO-14` · `TC-11..14`, `TC-BILL-04..07`, `TC-BILL-09..10` |

- **Phân quyền API:**
  - `API-05`, `API-08`, `API-09`: `WAITER` và `MANAGER`.
  - `API-10`: **chỉ `MANAGER`** (bắt buộc header `Idempotency-Key`).
  - `API-11` *(đối chiếu liên quan `UC-06a`)*: `WAITER` và `MANAGER`.

### 6D.2. Tiền điều kiện & Hậu điều kiện (tách riêng 4 thao tác)

- **Tiền điều kiện:**
  1. *(Chung)* Header `X-Role` hợp lệ (`WAITER`/`MANAGER` cho `API-05`/`08`/`09`; **chỉ `MANAGER`** cho `API-10`).
  2. *(`API-05`, `API-09` — đọc)* Phiên bàn (`sessionId`) tồn tại. **Không** phụ thuộc trạng thái phiên (đọc được cả `OPEN`, `BILL_REQUESTED` và **`CLOSED`**).
  3. *(`API-08` — gửi yêu cầu bill)* Phiên `OPEN`, `pendingCount = 0` và `servedCount > 0`.
  4. *(`API-10` — tạo `Payment` mới)* Header `Idempotency-Key` hợp lệ (không blank, `<= 128` ký tự sau trim), `method` thuộc `CASH | TRANSFER`, phiên **chưa có `Payment` thành công**, phiên đang `BILL_REQUESTED`, `pendingCount = 0` và `servedCount > 0`.
  5. *(`API-10` — replay hợp lệ)* Có bản ghi thành công trong `idempotency_keys` cùng `(route, sessionId, idempotencyKey)` và cùng `requestHash`. **Không** yêu cầu phiên còn `BILL_REQUESTED`.
- **Hậu điều kiện thành công (tách 4 trường hợp):**
  - **(a) Đọc chi tiết phiên (`API-05`) & phiếu tính tiền (`API-09`):** Trả `200 { data: SessionDetailDto }` / `{ data: BillDto }` gồm toàn bộ các lượt & dòng lịch sử; đọc được cả phiên `CLOSED`; **không** thay đổi dữ liệu DB.
  - **(b) Gửi yêu cầu thanh toán (`API-08`):** Chuyển `DiningSession.status` từ `OPEN → BILL_REQUESTED` (`closed_at` vẫn `null`), khóa mọi thao tác tạo Order mới (`API-04`) và đổi trạng thái món (`API-07`); `Table.displayStatus` dẫn xuất thành `BILLING`; **chưa tạo `Payment`**; trả `200 { data: DiningSessionDto }`.
  - **(c) Tạo `Payment` mới (`API-10` — key mới hợp lệ):** Trong **1 transaction duy nhất**:
    1. Tạo đúng **1** bản ghi `payments` (`status = 'PAID'`, `method = CASH | TRANSFER`, `total_amount` do Backend tự tính lại trong lock, `paid_at = now()`).
    2. Cập nhật `dining_sessions`: `status = 'CLOSED'`, `closed_at = now()`.
    3. Dựng `{ payment: PaymentDto, session: DiningSessionDto }` **thực tế** từ ID và dữ liệu DB vừa ghi, rồi lưu `response_body = { data: { payment, session } }` vào `idempotency_keys` với `status_code = 201` **trong cùng transaction**.
    4. `Table.displayStatus` dẫn xuất trở về `AVAILABLE` (nếu không còn phiên chưa `CLOSED`); toàn bộ lịch sử `orders`, `order_items`, `payments` được bảo toàn; trả `201 Created`.
  - **(d) Replay hợp lệ (`API-10` — cùng key & payload đã thành công):** Trả đúng `201` và `response_body` cũ từ `idempotency_keys`; **không** yêu cầu phiên còn `BILL_REQUESTED`, **không** tạo `Payment` thứ hai, **không** cập nhật `closed_at` hay `idempotency_keys`.
- **Hậu điều kiện thất bại:** Rollback toàn bộ transaction (không tạo `Payment` nửa chừng, không đóng phiên dở dang, không lưu response lỗi `4xx`/`5xx` vào `idempotency_keys`); trả đúng HTTP status & error code theo `CONTRACT.md §12`.

### 6D.3. Main Flow, Alternative Flow & Exception Flow

#### Main Flow — `UC-06` (Xem chi tiết phiên, bill & yêu cầu thanh toán)
1. `WAITER` (trên `M-02`) hoặc `MANAGER` (trên `D-03`) mở chi tiết phiên; Frontend gọi `API-05` và `API-09` (polling 3000ms khi tab hiển thị).
2. Hệ thống hiển thị cây **lượt gọi → dòng món** (giữ đầy đủ `NEW`/`PREPARING`/`READY`/`SERVED`/`CANCELLED`/`REJECTED`, lý do từ chối `rejectReason`, đơn giá snapshot, thành tiền hóa đơn và `grandTotal`).
3. Khi `canRequestBill === true` (`OPEN`, `pendingCount === 0`, `servedCount > 0`), `WAITER` (hoặc `MANAGER` hỗ trợ) bấm *"Yêu cầu thanh toán"* → gọi `API-08`.
4. Backend khóa `dining_sessions`, kiểm tra guard (`OPEN → pending === 0 → served > 0`), cập nhật `status = 'BILL_REQUESTED'`, commit và trả `200 { data: DiningSessionDto }`.
5. `M-02`/`D-03` cập nhật `BILL_REQUESTED` (khóa gọi món thêm); `M-01`/`D-01` chuyển bàn sang `BILLING`.

#### Main Flow — `UC-07` (Xác nhận thanh toán & đóng bàn)
1. `MANAGER` mở `D-03` (`/admin/sessions/:id`) của phiên `BILL_REQUESTED`; đối chiếu `BillDto` từ `API-09`.
2. `MANAGER` chọn phương thức `CASH` (tiền mặt) hoặc `TRANSFER` (chuyển khoản xác nhận thủ công — **không** tích hợp cổng thanh toán/QR tự động).
3. `MANAGER` bấm xác nhận đã thu tiền & đóng bàn. Frontend sinh/giữ `Idempotency-Key` (UUID), snapshot `{ method }`, khóa nút chống double-click và gọi `API-10`.
4. Backend kiểm tra Error Precedence (bước 1–4), mở transaction khóa `dining_sessions` (`withSessionLock`), kiểm tra bước 5–7, tự tính lại `totalAmount` chỉ trên dòng `SERVED`, ghi nguyên tử `payments` (`PAID`) + cập nhật `dining_sessions` (`CLOSED`, `closed_at = now()`) + ghi `response_body` thực tế vào `idempotency_keys` → commit.
5. Backend trả `201 { data: { payment, session } }`. Frontend điều hướng về `/admin/tables`; `M-01`/`D-01` cập nhật bàn về `AVAILABLE` sau lần refresh/polling tiếp theo.

#### Alternative Flow (Luồng thay thế)
- **Món `CANCELLED` / `REJECTED` trong phiên:** Vẫn hiển thị trong lịch sử đơn và bảng đối soát bill với `billable = false`, `BillLineDto.lineTotal = 0`, không cộng vào `grandTotal`.
- **Món `SERVED` có đơn giá `0` VND (`DEMO-14`, `TC-BILL-09`):** Vẫn có `servedCount > 0` và `billable = true` → **bắt buộc** đi qua `API-08 → API-10` để tạo `Payment` với `totalAmount = 0` và đóng phiên `CLOSED` (tuyệt đối không dùng `API-11`).
- **Đọc bill phiên đã `CLOSED`:** Cả `WAITER` và `MANAGER` vẫn gọi được `API-05` và `API-09` để đối soát lịch sử thanh toán.
- **Phiên rỗng hoặc toàn `CANCELLED`/`REJECTED` (`pendingCount = 0`, `servedCount = 0`):** Bị chặn `409 SESSION_EMPTY` khi gọi `API-08` → hướng người dùng sang `UC-06a` (`API-11`, phạm vi ưu tiên sau `M5`).

#### Exception Flow (Giữ nguyên hệ mã `EX` từ Master Baseline)

| Mã EX | Tình huống ngoại lệ | HTTP | Error Code | Hành vi hệ thống bắt buộc |
|---|---|---|---|---|
| `EX-10a` | Thiếu/sai `X-Role`, hoặc `WAITER` gọi `API-10` | `403` | `ROLE_REQUIRED` / `FORBIDDEN_ROLE` | Chặn trước tra cứu idempotency; không ghi DB |
| `EX-09a` | Thiếu hoặc blank `Idempotency-Key` trên `API-10` | `400` | `IDEMPOTENCY_KEY_REQUIRED` | Chặn trước validate body |
| `EX-03` | `sessionId` sai miền INT32; `Idempotency-Key` > 128 ký tự; `method` không thuộc `CASH \| TRANSFER` | `400` | `VALIDATION_ERROR` | Không ghi DB; không lưu replay |
| `EX-09b` | Replay `API-10` cùng key + cùng payload chuẩn hóa đã thành công (kể cả khi `CLOSED`) | `201` | *(Replay)* | Trả đúng `{ payment, session }` cũ, không tạo `Payment` thứ 2 |
| `EX-09c` | `API-10` cùng key đã thành công nhưng **khác payload** (vd `CASH` vs `TRANSFER`) | `409` | `IDEMPOTENCY_KEY_CONFLICT` | Chặn ghi, giữ nguyên `Payment` & phiên cũ |
| `EX-10b` | `sessionId` không tồn tại (`API-05`, `API-08`, `API-09`, `API-10`) | `404` | `SESSION_NOT_FOUND` | Không ghi DB; UI thông báo không tìm thấy phiên |
| `EX-07a` | `API-08` khi phiên không `OPEN` / còn món chờ / không có `SERVED` | `409` | `SESSION_NOT_OPEN` / `ITEMS_NOT_SERVED` / `SESSION_EMPTY` | Theo đúng thứ tự guard; phiên giữ nguyên |
| `EX-07b` | `API-10` với key mới khi đã có `Payment` / chưa `BILL_REQUESTED` / còn món chờ / không có `SERVED` | `409` | `PAYMENT_ALREADY_EXISTS` / `SESSION_NOT_BILL_REQUESTED` / `ITEMS_NOT_SERVED` / `SESSION_EMPTY` | Theo đúng thứ tự guard `CONTRACT.md §12`; không tạo `Payment` mới |
| `EX-09e` / `EX-10c` | Timeout / mất response khi gửi `API-10` hoặc dữ liệu UI cũ | — | *(Client network error)* | Frontend **giữ nguyên cả `Idempotency-Key` và snapshot `{ method }`** để retry hoặc đối soát qua `API-05`; **không** tự sinh key mới cho cùng ý định chưa được đối soát |
| `EX-10b` *(DB error)* | Lỗi DB giữa quá trình ghi `payments`, đóng `dining_sessions` hoặc lưu `idempotency_keys` | `500` | `INTERNAL_ERROR` *(runtime)* | Rollback toàn bộ; phiên giữ nguyên `BILL_REQUESTED`, không lưu replay. *(Lưu ý: `INTERNAL_ERROR` là mã lỗi runtime hiện trả từ `errorHandler` tại `backend/src/shared/http.ts`, chưa nằm trong `ErrorCode` dùng chung — bàn giao TV3/TV4 xử lý theo Change Control, không sửa `CONTRACT.md` trong PR này)* |

### 6D.4. Business Rules, Công thức tính tiền, State Machine, Idempotency & Transaction

- **Công thức tính tiền (`CONTRACT.md §13`):**
  - `OrderItemDto.lineTotal = quantity × unitPrice` cho **mọi** trạng thái (giá trị gốc lịch sử).
  - `BillLineDto.billable = (status === 'SERVED')` (món `SERVED` giá `0` vẫn `billable = true`).
  - `BillLineDto.lineTotal = billable ? quantity × unitPrice : 0`.
  - `BillDto.subtotal = BillDto.grandTotal = SessionDetailDto.summary.servedTotal = SUM(quantity × unitPrice)` chỉ trên các dòng `SERVED`; `discount = 0`, `vat = 0`.
  - `Payment.totalAmount` do Backend **tự tính lại trong transaction có khóa phiên**, tuyệt đối không nhận số tiền từ client.
  - `pendingItemCount` / `blockingItemCount` đếm **số dòng (`OrderItem`)** đang `NEW | PREPARING | READY` (không đếm tổng `quantity`).
  - `servedCount > 0` **khác** `grandTotal > 0` (vì món `SERVED` giá `0` vẫn có `servedCount > 0`).
  - Frontend **bắt buộc** dùng `summary.canRequestBill` và `summary.canCloseEmpty` từ Backend, không tự suy theo `orders.length` hay `grandTotal`.
- **State Machine:** `DiningSession`: `OPEN → BILL_REQUESTED` (`API-08`) `→ CLOSED` (`API-10` kèm `Payment PAID`). `Table.displayStatus` dẫn xuất: `OCCUPIED → BILLING → AVAILABLE` (không lưu cột `Table.status` trong DB). Không có transition quay lại `OPEN`.
- **Error Precedence (`CONTRACT.md §12`):**
  - **`API-08`:** `X-Role` → Zod `sessionId` → `404 SESSION_NOT_FOUND` → `409 SESSION_NOT_OPEN` → `409 ITEMS_NOT_SERVED` → `409 SESSION_EMPTY`.
  - **`API-10`:** `X-Role` → quyền `MANAGER` → `Idempotency-Key` → Zod `sessionId`/`body` → **Idempotency replay/conflict** → `404 SESSION_NOT_FOUND` → `409 PAYMENT_ALREADY_EXISTS` → `409 SESSION_NOT_BILL_REQUESTED` → `409 ITEMS_NOT_SERVED` → `409 SESSION_EMPTY`.
- **Idempotency (`CONTRACT.md §14`):**
  - Phạm vi: `UNIQUE(route, session_id, idempotency_key)`.
  - `request_hash`: `SHA-256` của JSON chuẩn hóa từ payload `{ method }` **sau** khi validate Zod (**không** băm số tiền lấy từ DB).
  - Kiểm role, `Idempotency-Key`, validation **trước** khi tra cứu replay.
  - Lưu **response thực tế** (`{ data: { payment, session } }` dựng từ `Payment` & `DiningSession` vừa insert/update) vào `idempotency_keys` **trong cùng transaction**. Không lưu response lỗi.
  - Khi timeout/mất response, Frontend **giữ nguyên cả `Idempotency-Key` và snapshot `{ method }`** để retry hoặc đối soát; không sinh key mới cho cùng ý định.
- **Transaction & Concurrency (`CONTRACT.md §15`):**
  - Cả `API-08` và `API-10` chạy trong `withSessionLock(sessionId, ...)` (`SELECT ... FROM dining_sessions WHERE id = $1 FOR UPDATE`) trước khi kiểm replay và mọi Business Guard.
  - **Không mặc định** request giữ lock sau luôn thất bại — kết quả luôn xác định theo **trạng thái và dữ liệu thực tế đọc lại bên trong lock**:
    1. **Hai request `API-08` đồng thời (phiên `OPEN`, `pending=0`, `served>0`):** Request giữ lock trước chuyển `OPEN → BILL_REQUESTED` (`200`); request sau đọc lại thấy `BILL_REQUESTED` → `409 SESSION_NOT_OPEN`.
    2. **Hai request `API-10` đồng thời cùng key, cùng payload:** Request trước tạo `Payment` + `CLOSED` + `idempotency_keys` (`201`); request sau đọc thấy bản ghi replay → trả `201` y hệt (chỉ 1 `Payment` trong DB).
    3. **Hai request `API-10` đồng thời cùng key, khác payload (`CASH` vs `TRANSFER`):** Request hợp lệ giữ lock và ghi trước trả `201`; request còn lại trả `409 IDEMPOTENCY_KEY_CONFLICT`.
    4. **Hai request `API-10` đồng thời khác key:** Request trước trả `201` (`Payment` + `CLOSED`); request sau đọc thấy đã có `Payment` → `409 PAYMENT_ALREADY_EXISTS` (không trả `SESSION_NOT_BILL_REQUESTED` nhờ precedence bước 7).
    5. **`API-04`/`API-07` cạnh tranh với `API-08`:** Tham chiếu đúng `6B.4` và `6C.4` — `API-08` thắng trước → `API-04`/`API-07` nhận `409 SESSION_NOT_OPEN`. Ngược lại, nếu `API-04` thắng trước → `API-08` nhận `409 ITEMS_NOT_SERVED`; riêng `API-07`: nếu `API-07` hoàn tất món chờ cuối cùng (`READY → SERVED`) và làm phiên đạt `pendingCount = 0, servedCount > 0` thì **`API-08` chạy sau có thể thành công `200 → BILL_REQUESTED`**; còn nếu vẫn còn món chờ thì `API-08` trả `409 ITEMS_NOT_SERVED`.
    6. **`API-08` cạnh tranh với `API-10` (phiên `OPEN`, `pending=0`, `served>0`):** Nếu `API-08` chạy trước → `200 BILL_REQUESTED`, sau đó `API-10` chạy sau **thành công `201`**; nếu `API-10` chạy trước khi phiên còn `OPEN` → `API-10` trả `409 SESSION_NOT_BILL_REQUESTED` và `API-08` chạy sau vẫn **thành công `200`**.
    7. **`API-08` cạnh tranh với `API-11` (`UC-06a` — tham chiếu M5, theo đúng thứ tự lock):**
       - *Khởi tạo `OPEN, pending=0, served>0`:* Nếu `API-08` giữ lock trước → `API-08` thành công `200 → BILL_REQUESTED`, `API-11` chạy sau trả **`409 SESSION_NOT_OPEN`**. Ngược lại, nếu `API-11` giữ lock trước → `API-11` trả **`409 SESSION_NOT_EMPTY`**, `API-08` chạy sau **thành công `200 → BILL_REQUESTED`**.
       - *Khởi tạo `OPEN, pending=0, served=0`:* Nếu `API-08` giữ lock trước → `API-08` trả **`409 SESSION_EMPTY`**, `API-11` chạy sau **thành công `200 → CLOSED` (không tạo `Payment`)**. Ngược lại, nếu `API-11` giữ lock trước → `API-11` đóng phiên `200 → CLOSED`, `API-08` chạy sau trả **`409 SESSION_NOT_OPEN`**.
    8. **`API-10` cạnh tranh với `API-11` (`UC-06a` — tham chiếu M5, theo Error Precedence `CONTRACT.md §12`):**
       - *Khởi tạo `OPEN, pending=0, served>0`:* Nếu `API-10` chạy trước → **`409 SESSION_NOT_BILL_REQUESTED`**; `API-11` chạy sau → **`409 SESSION_NOT_EMPTY`**. (Hai request độc lập nhau, phiên vẫn `OPEN`.)
       - *Khởi tạo `OPEN, pending=0, served=0`:* Nếu `API-10` chạy trước → **`409 SESSION_NOT_BILL_REQUESTED`**; `API-11` chạy sau → **`200 → CLOSED` (không tạo `Payment`)**. Nếu `API-11` chạy trước → **`200 → CLOSED`**; `API-10` chạy sau (key mới, chưa có `Payment`) → **`409 SESSION_NOT_BILL_REQUESTED`**.
       - *Khởi tạo `BILL_REQUESTED, pending=0, served>0` (chưa có `Payment`):* Nếu `API-10` chạy trước → **`201` (`Payment PAID` + `CLOSED`)**; `API-11` chạy sau → **`409 SESSION_NOT_OPEN`**. Nếu `API-11` chạy trước → **`409 SESSION_NOT_OPEN`**; `API-10` chạy sau vẫn **thành công `201`**.
    9. **Rollback:** Lỗi DB tại bất kỳ bước nào (insert `payments`, update `dining_sessions`, insert `idempotency_keys`) đều rollback toàn bộ, giữ nguyên phiên `BILL_REQUESTED`.

### 6D.5. Giao diện Service & Repository đề xuất cho UC-06 / UC-07 (Huy & Việt chốt trước M4)

Giữ nguyên public interface `BillingService` trong `backend/src/modules/billing/routes.ts` (`requestBill`, `getBill`, `pay`, `closeEmpty`).

- **Huy (Business Service — `backend/src/modules/billing/service.ts`):** điều phối validation, Error Precedence, công thức tính tiền tập trung (dùng lại helper dùng chung trong `shared/contract.ts` — **không** nhân bản công thức giữa Service, Repository và Frontend), băm payload SHA-256, gọi `withSessionLock` và dựng `BillDto` / `{ payment, session }`.
- **Việt (Data Access — `backend/src/modules/billing/repository.ts`, đề xuất):**
  - `findSessionItemsForBill(sessionId, tx?)`: truy vấn toàn bộ `orders` + `order_items` + `menu_items` của phiên để dựng `BillDto` và tính tổng trong lock.
  - `getSessionGuardCounts(tx, sessionId)`: đếm `pendingCount` và `servedCount` (số **dòng**) bên trong lock.
  - `findPaymentBySessionId(tx, sessionId)`: kiểm tra phiên đã có `Payment` chưa.
  - `findPaymentIdempotencyRecord(tx, route, sessionId, key)`: tra cứu bản ghi replay `API-10` trong lock.
  - `updateSessionStatus(tx, sessionId, status, closedAt)`: cập nhật `BILL_REQUESTED` hoặc `CLOSED` + `closed_at`.
  - `insertPaymentAndCloseSessionWithIdempotency(tx, paymentData, sessionId, closedAt, idempotencyData)`: ghi nguyên tử `payments`, đóng `dining_sessions` và lưu `idempotency_keys` trong cùng `AppTransaction`.

> *Lưu ý:* Tên các hàm Repository trên là đề xuất để Huy và Việt thống nhất trước khi implement `M4`.

### 6D.6. Acceptance Criteria — UC-06 (`AC-05`) và UC-07 (`AC-06`)

*(Giữ nguyên mã chuẩn **`AC-05`** và **`AC-06`**. Tách rõ ca **M4** vs ca liên milestone **M5** liên quan `API-11`.)*

| Mã tiêu chí | Phạm vi | Kịch bản kiểm chứng | Kết quả mong đợi (HTTP / UI / DB) |
|---|---|---|---|
| `AC-05.01` | M4 | `WAITER` & `MANAGER` gọi `API-05` / `API-09` trên phiên `OPEN` (có đủ `SERVED`, `NEW`, `PREPARING`, `READY`, `CANCELLED`, `REJECTED`) | `200`; `OrderItemDto.lineTotal = qty × price` mọi trạng thái; `BillLineDto.billable = true` chỉ cho `SERVED`; `grandTotal = subtotal = servedTotal`; `discount = 0, vat = 0` |
| `AC-05.02` | M4 | Đổi `menu_items.price` sau khi gọi món rồi gọi `API-09` (`TC-BILL-03`) | Hóa đơn giữ nguyên đơn giá snapshot cũ, không theo giá Menu mới |
| `AC-05.03` | M4 | `WAITER` hoặc `MANAGER` gọi `API-08` khi `OPEN`, `pending=0`, `served>0` | `200`, phiên `→ BILL_REQUESTED`, bàn `→ BILLING`, khóa gọi món trên `M-02`, chưa tạo `Payment` |
| `AC-05.04` | M4 | `API-08` khi còn dòng `NEW`/`PREPARING`/`READY` (`TC-14`, `TC-BILL-04b`) | `409 ITEMS_NOT_SERVED`; phiên giữ nguyên `OPEN`; nút gửi bill trên UI bị disabled theo `canRequestBill` |
| `AC-05.05` | M4 | `API-08` khi `OPEN`, `pending=0`, `served=0` (chưa gọi món hoặc toàn `CANCELLED`/`REJECTED`) | `409 SESSION_EMPTY`; phiên giữ nguyên `OPEN` |
| `AC-05.06` | M4 | `API-08` khi phiên không `OPEN` / `sessionId` không tồn tại / sai miền INT32 | `409 SESSION_NOT_OPEN` / `404 SESSION_NOT_FOUND` / `400 VALIDATION_ERROR` |
| `AC-05.07` | M4 | Đọc `API-05` & `API-09` trên phiên đã `CLOSED` | `200`: **`API-05`** (`SessionDetailDto`) trả đầy đủ lịch sử đơn và thông tin `payment` (nếu có); **`API-09`** (`BillDto`) trả chi tiết phiếu tính tiền (`lines`, `subtotal`, `grandTotal`, `blockingItemCount`, **không** bổ sung `payment` vào `BillDto`) |
| `AC-06.01` | M4 | `MANAGER` gọi `API-10` (`CASH` hoặc `TRANSFER`) khi `BILL_REQUESTED`, `pending=0`, `served>0` (`DEMO-11`, `DEMO-12`) | `201`, tạo đúng 1 `Payment PAID`, `totalAmount` Backend tự tính, phiên `→ CLOSED` (`closed_at != null`), lưu `idempotency_keys`, bàn `→ AVAILABLE` trên `M-01`/`D-01` |
| `AC-06.02` | M4 | `WAITER` gọi `API-10`, hoặc thiếu/sai `X-Role` | `403 FORBIDDEN_ROLE` / `403 ROLE_REQUIRED` (kiểm trước idempotency) |
| `AC-06.03` | M4 | Thiếu/blank `Idempotency-Key`, key > 128 ký tự, hoặc `method` sai enum | `400 IDEMPOTENCY_KEY_REQUIRED` / `400 VALIDATION_ERROR`, không ghi DB |
| `AC-06.04` | M4 | `API-10` phiên có món `SERVED` **giá `0` VND** (`DEMO-14`, `TC-BILL-09` theo `TV5-04`) | `servedCount > 0` nên vẫn đi `API-08 → API-10`: `201`, tạo `Payment` `totalAmount = 0`, phiên `→ CLOSED` |
| `AC-06.05` | M4 | `API-10` với key mới khi đã có `Payment` (`TC-BILL-07` theo `TV5-04`) | `409 PAYMENT_ALREADY_EXISTS`, không tạo `Payment` thứ 2 |
| `AC-06.06` | M4 | `API-10` khi phiên còn `OPEN` (kể cả khi còn món chờ) | `409 SESSION_NOT_BILL_REQUESTED` (đúng Error Precedence `CONTRACT.md §12`) |
| `AC-06.07` | M4 | `API-10` replay cùng key + cùng payload sau khi đã `CLOSED` (`TC-BILL-06` theo `TV5-04`) | `201`, trả đúng `{ payment, session }` cũ đã lưu trong `idempotency_keys`, không tạo `Payment` thứ 2 |
| `AC-06.08` | M4 | `API-10` cùng key nhưng khác payload (`CASH` vs `TRANSFER`) | `409 IDEMPOTENCY_KEY_CONFLICT`, giữ nguyên `Payment` cũ |
| `AC-06.09` | M4 | Timeout / mất response khi gửi `API-10` trên `D-03` | Frontend giữ nguyên **cả `Idempotency-Key` và snapshot `{ method }`** để retry hoặc đối soát qua `API-05`; không sinh key mới |
| `AC-06.10` | M4 | Concurrency: 2 `API-08` đồng thời | Đúng 1 request `200 BILL_REQUESTED`, 1 request `409 SESSION_NOT_OPEN` |
| `AC-06.11` | M4 | Concurrency: 2 `API-10` đồng thời cùng key + cùng payload | Cả 2 trả `201` cùng `Payment`/`DiningSession` thực tế; DB có đúng 1 `Payment` |
| `AC-06.12` | M4 | Concurrency: 2 `API-10` đồng thời cùng key + khác payload | Request hợp lệ ghi trước trả `201`; request còn lại `409 IDEMPOTENCY_KEY_CONFLICT` |
| `AC-06.13` | M4 | Concurrency: 2 `API-10` đồng thời khác key (`DEMO-14`, `TC-BILL-10` theo `TV5-04`) | Request trước trả `201`; request sau `409 PAYMENT_ALREADY_EXISTS`; DB có đúng 1 `Payment` |
| `AC-06.14` | M4 | Concurrency: `API-08` vs `API-10` khi phiên đang `OPEN`, `pending=0`, `served>0` | Nếu `API-08` trước → `API-10` sau `201`; nếu `API-10` trước → `409 SESSION_NOT_BILL_REQUESTED` và `API-08` sau `200` |
| `AC-06.15` | M4 | Rollback khi lỗi DB ở bất kỳ bước nào của `API-10` (`payments` / `dining_sessions` / `idempotency_keys`) | Rollback toàn bộ; không có `Payment` mồ côi, phiên giữ nguyên `BILL_REQUESTED`, không lưu replay |
| `AC-06.16` | **Liên milestone (M5)** | Cạnh tranh `API-08`/`API-10` với `API-11` (`UC-06a` — không bắt buộc triển khai `API-11` tại M4) | **(a) `API-08` vs `API-11` — `OPEN, pending=0, served>0`:** `API-08` trước → `200`, `API-11` sau `409 SESSION_NOT_OPEN`; `API-11` trước → `409 SESSION_NOT_EMPTY`, `API-08` sau `200`. **(b) `API-08` vs `API-11` — `OPEN, pending=0, served=0`:** `API-08` trước → `409 SESSION_EMPTY`, `API-11` sau `200 CLOSED`; `API-11` trước → `200 CLOSED`, `API-08` sau `409 SESSION_NOT_OPEN`. **(c) `API-10` vs `API-11`:** khớp chi tiết mục `6D.4` (bước 8) theo đúng Error Precedence `CONTRACT.md §12` *(không chặn M4)* |
| `AC-06.17` | M4 *(fixture phòng vệ)* | `API-10` khi phiên ở trạng thái bất thường `BILL_REQUESTED` nhưng còn `pendingCount > 0` *(fixture kiểm thử phòng vệ có chủ đích)* | `409 ITEMS_NOT_SERVED`; không tạo `Payment`, không đóng phiên |
| `AC-06.18` | M4 *(fixture phòng vệ)* | `API-10` khi phiên ở trạng thái bất thường `BILL_REQUESTED`, `pendingCount = 0`, `servedCount = 0` *(fixture kiểm thử phòng vệ có chủ đích)* | `409 SESSION_EMPTY`; không tạo `Payment`, không đóng phiên |
| `AC-06.19` | M4 | `API-10` với `sessionId` hợp lệ (số nguyên `1..2_147_483_647`), `X-Role: MANAGER`, `Idempotency-Key` & `method` hợp lệ nhưng không tồn tại trong DB | `404 SESSION_NOT_FOUND`; không ghi DB, không lưu replay |

### 6D.7. Traceability — UC-06 & UC-07

| UC | FR | BR / DEC | API | Screen | Entity | EX | AC | DEMO | TC (theo Master Baseline & `TV5-04`) |
|---|---|---|---|---|---|---|---|---|---|
| `UC-06` | `FR-09`, `FR-10` (`FR-13`) | `BR-02`, `BR-04`, `BR-08`, `BR-09`, `BR-11`, `BR-12`; `DEC-02`, `DEC-06`, `DEC-07` | `API-05`, `API-08`, `API-09` | `M-02`, `D-03` *(phản ánh `M-01`/`D-01`)* | `DiningSession`, `Table`, `Order`, `OrderItem` | `EX-03`, `EX-07a`, `EX-10a..c` | `AC-05` (`AC-05.01..07`) | `DEMO-10`, `DEMO-14` | `TC-10`, `TC-14` *(chặn bill khi còn món chưa hoàn tất)* · **`TV5-04`:** `TC-BILL-01..03`, `TC-BILL-04b` · **`Master Baseline §B.2`:** `TC-BILL-02..04` |
| `UC-07` | `FR-12` (`FR-13`) | `BR-09`, `BR-10`, `BR-11`, `BR-12`; `DEC-02`, `DEC-05`, `DEC-06`, `DEC-07` | `API-09`, `API-10` | `D-03` *(phản ánh `M-01`/`D-01`)* | `DiningSession`, `Payment`, `Order`, `OrderItem`, `idempotency_keys` | `EX-03`, `EX-07b`, `EX-09a..e`, `EX-10a..c` | `AC-06` (`AC-06.01..19`) | `DEMO-11`, `DEMO-12` *(chống thanh toán trùng)*, `DEMO-14` | `TC-11`, `TC-12` *(chống thanh toán trùng)*, `TC-13` · **`TV5-04`:** `TC-BILL-04..07`, `TC-BILL-09..10` · **`Master Baseline §B.2`:** `TC-BILL-07/08/10` *(riêng `TC-BILL-01` của Master Baseline thuộc `UC-06a`)* |

> **Cảnh báo lệch đánh số `TC-BILL` (cần TV5 đối chiếu, không tự đổi mã trong tài liệu này):**
> - Trong `W2_W3_TEAM_Master_Baseline_v1.md §B.2`: **`TC-BILL-01`** = đóng không Payment (`UC-06a`, **không** gộp vào luồng chính `UC-07`), chống thanh toán trùng = `DEMO-12` / `TC-12` / `TC-BILL-08`.
> - Trong `TV5-04_Kich_ban_kiem_thu_tinh_tien_thanh_toan.md` (đã merge PR #4): **`TC-BILL-01`** là tính tổng chỉ `SERVED`, **`TC-BILL-06`** là replay/conflict (còn ghi `200.000` thay vì seed QA06 `170.000`), **`TC-BILL-07`** là `PAYMENT_ALREADY_EXISTS`, **`TC-BILL-08`** là đóng không Payment (`API-11`), và dòng 13 ghi nhầm *"chỉ MANAGER được ... yêu cầu hóa đơn hỗ trợ (API-08)"* (thực tế `API-08` cho phép cả `WAITER` và `MANAGER`).

### 6D.8. Khoảng thiếu triển khai hiện tại & Yêu cầu bàn giao (dựa trên code `main`)

Qua rà soát mã nguồn thực tế (`backend/src/modules/billing/routes.ts`, `frontend/src/modules/billing/AdminSession.tsx`, `frontend/src/modules/tables/MobileSession.tsx`, `frontend/src/shared/api/hooks.ts`), các hạng mục sau **chưa hoàn thiện** và được bàn giao cho `M4`:

- **Bàn giao TV2 – Thanh (Frontend):**
  1. **`AdminSession.tsx` (`D-03`) & `hooks.ts`:** Snapshot `{ method }` tại lần gửi đầu tiên (hiện `useIdempotentAction` giữ `keyRef` nhưng vẫn đọc live state `method` → nếu đổi `CASH ↔ TRANSFER` rồi retry sau timeout sẽ gây `409 IDEMPOTENCY_KEY_CONFLICT`); hiển thị `l.rejectReason` cho dòng `REJECTED`; thêm khóa nút in-flight cho *"Chuyển sang chờ thanh toán"* và *"Đóng phiên không thanh toán"*.
  2. **`MobileSession.tsx` (`M-02`):** Bổ sung hiển thị phiếu tính tiền từ `API-09` ngay trong `M-02` (theo `CONTRACT.md §16`, không cần mở thêm màn hình độc lập); dùng đúng `summary.canRequestBill` / `summary.canCloseEmpty` từ Backend.
- **Bàn giao TV3 – Huy (Backend `modules/billing/service.ts`):**
  1. Triển khai `BillingService` (`requestBill`, `getBill`, `pay`, `closeEmpty`) thay thế `notImplementedServices` (hiện vẫn trả `501`).
  2. Tái sử dụng công thức tính tiền từ `shared/contract.ts`, tự tính lại `Payment.totalAmount` trong `withSessionLock`, lưu response thực tế vào `idempotency_keys` trong cùng transaction, giữ đúng Error Precedence `CONTRACT.md §12`.
  3. Cập nhật `SD-03` khớp mã nguồn thật; viết Backend unit + HTTP integration test cho `AC-05.01..07` và `AC-06.01..15`, `AC-06.17..19`; cùng Việt xử lý đề xuất bổ sung `INTERNAL_ERROR` vào `ErrorCode` dùng chung theo Change Control (không sửa `CONTRACT.md` trong PR này).
- **Bàn giao TV4 – Việt (Database `modules/billing/repository.ts`):**
  1. Triển khai `billing/repository.ts` dùng chung `AppTransaction` từ `withSessionLock`, tận dụng `payments_session_id_unique` và `UNIQUE(route, session_id, idempotency_key)` trên PostgreSQL 16 thật.
  2. Kiểm thử concurrency & rollback trên PostgreSQL 16 thật (`AC-06.10..15`), chuẩn bị fixture kiểm thử phòng vệ có chủ đích cho `AC-06.17..18` (`BILL_REQUESTED` bất thường); cùng Huy xử lý `INTERNAL_ERROR` theo Change Control.
- **Bàn giao TV5 – Đức Anh (QA):**
  1. Đồng bộ bảng ánh xạ mã `TC-BILL` giữa `Master Baseline §B.2` và `TV5-04` (không tự đổi mã test chính thức nếu chưa chốt), sửa ghi chú sai phân quyền `API-08` tại dòng 13 `TV5-04`, đồng bộ fixture `TC-BILL-06` với seed QA06 và sửa typo `PAYMENT_ALWAYS_EXISTS` → `PAYMENT_ALREADY_EXISTS` trong tài liệu demo (nếu còn xuất hiện ở bản đang rà soát).
  2. Cập nhật RTM theo `6D.7` và thực thi bộ test + minh chứng thật cho `M4` (tách riêng `AC-06.16` sang `M5`; không bắt buộc triển khai `API-11` tại `M4`).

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

---

## 9. Chốt Xung đột Tích hợp (`INT-01..INT-12`), `CR-06` & Điều phối FE–BE (`A-01`, `A-02`, `A-04`, `A-05`)

> **Mốc đối chiếu thực tế:** `main` `7d2a2cf` (PR #9 và PR #10 đã merge ngày 21/12/2026, CI `PR Quality Checks` xanh trên `main`). Các phát hiện hậu merge dưới đây được lập để các owner xử lý bằng PR nhỏ trên nhánh đã phân công; TV1 không tự sửa code module của thành viên khác.

### 9.1. Bảng quyết định xung đột tích hợp (`INT-01..INT-12`)

| ID | Vấn đề / Rủi ro | Expected vs Actual trên `main` (`7d2a2cf`) | Quyết định chốt của Leader (TV1) | Owner / Reviewer | Trạng thái & Gate |
|---|---|---|---|---|---|
| `INT-01` | 5 file FE giao nhau giữa `main` (PR #10) và `feature/TV2-ui-4uc` (`771b48c`) | `main` dùng `useIdempotentAction(send)` (có `outcomeUnknown`, `usePolling` seq guard, không lưu `sessionStorage`); TV2 dùng `useIdempotentAction(scope, action)` (có `sessionStorage`, `UNKNOWN_ERROR` ngoài catalog) | Hợp nhất theo signature chuẩn §9.2: giữ UI mới của Thanh + `usePolling` seq guard & `errorCategory` của Huy + snapshot bền `sessionStorage` theo `scope`. Cấm `--ours`/`--theirs` nguyên file | Thanh + Huy / An | **Closed (`main` `0c31781`, PR #13)** |
| `INT-02` | `idempotency_keys.response_body` lưu DTO thô vs wire wrapper | Expected (§6B.4/§6D.4): lưu wire wrapper `{ data: ... }` + `status_code` 201 và trả thẳng không double-wrap. Actual (`idempotent.ts:30-42`, `ordering/service.ts:89`, `billing/service.ts:101`): đang lưu DTO thô, route bọc `{ data }` (không bị double-wrap nhưng lệch spec và bỏ qua `rec.statusCode`) | Yêu cầu Huy + Việt chuẩn hóa lưu wire wrapper `{ data: ... }` và đọc lại `statusCode` khi replay, route không bọc hai lần | Huy + Việt / An | **Closed (`main` `761aa92`, PR #14)** |
| `INT-03` | Mã lỗi hạ tầng/client trong `shared/contract.ts` chưa có trong `CONTRACT.md` | Actual: `contract.ts` đã có `ENDPOINT_NOT_FOUND`, `INTERNAL_ERROR`, `SERVICE_UNAVAILABLE` và `CLIENT_ERROR_CODES` | **Accepted `CR-06`:** Đã cập nhật `CONTRACT.md §12` và `CHANGELOG.md`; giữ nguyên 18 mã nghiệp vụ; xác minh đồng bộ FE/BE bằng `check-contract.mjs` | An / Huy + Việt + Đức Anh | **Closed (`main` `1b450f4`, PR #12)** |
| `INT-04` | Bàn giao quyền sở hữu Repository (`repository.ts`, `repository-common.ts`) | Audit `main`: không có nested tx, không import singleton `db` trong repo, lock `FOR UPDATE` đúng thứ tự; còn 2 ghi chú P2 (`updateSessionStatus` nhận `Q` thay vì `AppTransaction`; `withSessionLock` gọi `getDb()` thay vì `db` inject; API-11 dùng `new Date()`) | Việt chính thức tiếp quản `backend/src/modules/*/repository.ts` và `backend/src/shared/repository-common.ts` trên `feature/TV4-database-schema`; giữ hiện thực đúng, siết 2 điểm P2 khi thuận tiện | Việt / Huy | **Closed (`main` `761aa92`, PR #14)** |
| `INT-05` | Tài liệu QA/RTM từ PR #9 còn thiếu `API-05` ở M1, thiếu cột AC, sai số mục AC `6/6B/6C` ở `TV5-04`, còn ghi `Blocked / 501` | Audit 5 file `TV5-*`: không có Pass giả, đã sửa `QA06=170k`, `0đ SERVED`, `API-08 W/M`; nhưng còn thiếu `API-05` ở M1, thiếu 9+ AC của M1, sai số mục AC ở `TV5-04`, lẫn M4/M5 (`TC-BILL-08A/08B`), `TV5-05` còn ghi `501` và `pagination` | Đức Anh cập nhật trên `feature/TV5_QA_BAO_CAO` theo danh sách lỗi mục 9.3, chuyển trạng thái `Blocked` → `Not Run` và chỉ ghi `Pass` khi có bằng chứng PG + SHA | Đức Anh / An | **Closed (`main` `5aa707c`, PR #11)** |
| `INT-06` | Thiếu test rollback fault-injection giữa transaction và same-key concurrency | Audit `integration.db.test.ts`: đã có concurrent API-02, concurrent API-04/10 **khác key**, replay tuần tự; **thiếu** fault-injection rollback sau `insertOrder`/`insertPayment` và same-key concurrent `Promise.all` cho API-04/API-10 | Huy + Việt bổ sung test fault-injection rollback và same-key concurrency trên PostgreSQL 16 thật (không dùng mock hay lỗi validation trước tx) | Huy + Việt / Đức Anh | **Closed (`main` `761aa92`, PR #14 · 83/83 PASS)** |
| `INT-07` | Đồng bộ UML cũ với code `main` | Đã bổ sung 4 Activity Diagram chuẩn hóa trong §10; Sequence/Class/State/ERD cần đối chiếu lại `main 7d2a2cf` | Huy đồng bộ Sequence/Class/State (chỉ docs từ nhánh UML cũ, không ghi đè code); Việt đối chiếu ERD/Data Dictionary | An + Huy + Việt | **Closed (`main` `f5eaf23`, PR #14 & #15)** |
| `INT-08` | Cưỡng chế bảo vệ nhánh `main` (`A-03`) | `.github/workflows/ci.yml` có đủ 4 job + `Merge Gate` + kiểm conflict markers (`LF`/`CRLF`); đã bật Branch Protection + Ruleset trên `main` (`strict: true`, `Merge Gate`, `required_conversation_resolution: true`, khóa force-push/deletion; điều chỉnh `required_approving_review_count: 0` ngày 26/12 theo quyết định Leader) | Duy trì cấu hình cưỡng chế trên `main`; kiểm tra CI trên HEAD mới nhất của từng PR và sau mỗi lần merge | An / Huy + Việt | **Closed & Active (26/12/2026)** |
| `INT-09` | CI chạy `db:seed:qa` rồi chạy ngay `db:seed` làm ghi đè fixture QA trước khi kiểm tra | `ci.yml:125-130` chạy `db:seed:qa` → `db:seed` → `db:verify` | Việt + Đức Anh xác minh QA fixture (`QA01–QA09`) ngay sau `db:seed:qa` hoặc trên DB test riêng; không coi dữ liệu sau `db:seed` là QA fixture | Việt + Đức Anh / An | **Closed (`main` `761aa92`, PR #14 · `db:verify:qa` 9/9 PASS)** |
| `INT-10` | Chưa chạy E2E 2 thiết bị cùng Wi-Fi trên UI cuối + BE/PG thật | Đã PASS Playwright 2-context UI E2E trên `main` `f5eaf23` + PG16 thật (mô phỏng localhost); chưa có 10 mẫu độ trễ trên 2 thiết bị vật lý Wi-Fi | Sau khi chốt `RELEASE CANDIDATE`, nhóm chạy E2E 2 thiết bị thật (Mobile + Laptop), đo 10 mẫu min/avg/max theo `docs/acceptance/FINAL_ACCEPTANCE_REPORT.md` | Đức Anh + Thanh + Huy / An | **Pending Physical Wi-Fi** — Chặn tag `v1.0.0-final` |
| `INT-11` | Tài liệu cũ còn ghi `501 NOT_IMPLEMENTED` / TV4 làm Business Service | `main f5eaf23` đã dùng `createDbServices()` cho cả 4 module; `TV5-02..05`, `UML_Software_Design_v2.md` & `README.md` đã đồng bộ | Cập nhật trạng thái theo SHA thực tế, giữ lịch sử không xóa; mọi bản nghiệm thu không còn `501` | Huy + Đức Anh + An | **Closed (`main` `f5eaf23`)** |
| `INT-12` | Multi-query read (`API-01`, `API-05`, `API-09`) chạy autocommit riêng lẻ | Audit `main`: `API-05` (`tables/service.ts:62-69`) chạy 4 query riêng; `API-09` (`billing/service.ts:43-46`) chạy 2 query riêng; `API-01` chạy 2 query riêng — có rủi ro torn snapshot khi mutation đồng thời | Việt + Huy review & bọc read-only transaction `REPEATABLE READ` (không thêm lock ghi) cho `API-05`/`API-09` nếu cần và kiểm thử concurrent | Việt + Huy / An | **Closed (`main` `761aa92`, PR #14 · `withReadSnapshot`)** |

### 9.2. Quy chuẩn điều phối 5 file FE giao nhau & Hook `useIdempotentAction` (`A-04` / `INT-01`)

5 file giao nhau giữa `main` (`7d2a2cf`) và `feature/TV2-ui-4uc` (`771b48c`):
1. `frontend/src/shared/api/hooks.ts`
2. `frontend/src/shared/api/http.ts`
3. `frontend/src/shared/api/http.test.ts`
4. `frontend/src/modules/ordering/MobileOrder.tsx`
5. `frontend/src/modules/billing/AdminSession.tsx`

**Signature chuẩn duy nhất cho `useIdempotentAction` (Thanh & Huy đồng thuận khi merge G3):**

```ts
useIdempotentAction<P, R>(
  scope: string,
  send: (key: string, payload: P) => Promise<R>
)
// Return: { run, pending, error, unresolved, discardConfirmed }
```

- **Quy tắc bắt buộc khi hợp nhất 3 file `frontend/src/shared/api/*`:**
  - `scope` ổn định theo `apiBase + role + endpoint + sessionId`; lưu snapshot immutable `{ key, payload }` vào `sessionStorage` trước khi gửi (fallback `Map` in-memory nếu storage bị chặn), không lưu credential/key lên UI hay log công khai.
  - Khóa double-click đồng bộ theo `scope` (ref / `inFlight` Set); khi `unresolved !== null`, khóa sửa giỏ hàng / phương thức thanh toán và retry **luôn dùng snapshot cũ**.
  - Phân loại lỗi bằng `errorCategory` (`CR-06`): `NETWORK_ERROR`, `REQUEST_TIMEOUT`, `INVALID_RESPONSE`, `5xx` → giữ snapshot. Chỉ tự xóa snapshot trên `4xx` nghiệp vụ ở **lần gửi đầu tiên** chưa từng rơi vào trạng thái unknown; nếu đã từng unknown trước đó thì **không** tự xóa snapshot khi nhận `4xx`, buộc đối soát `API-05`/`API-09` hoặc người dùng gọi `discardConfirmed()`.
  - Giữ `usePolling` của Huy (`latest` sequence guard + `AbortController` + dừng khi `document.hidden` + refresh ngay khi hiện lại/sau mutation, 3000ms).
  - Thanh cập nhật callsites tại `MobileOrder.tsx` và `Session.tsx`/`AdminSession.tsx`; giữ toàn bộ giao diện mới và toàn bộ test có ý nghĩa (`hooks.test.ts`, `http.test.ts`, `retry.test.tsx`).

### 9.3. Tóm tắt hạng mục cần khắc phục sau Audit QA/RTM (`A-05`)

> **Cập nhật review PR #11 (`feature/TV5_QA_BAO_CAO`, HEAD `0bc73bec`, mở ngày 23/12/2026) — BLOCKED (`Request Changes`):**
> - **Blocker P0:** `TV5-05_Khung_bao_cao.md` chứa **Git merge conflict markers chưa xử lý** (`<<<<<<<`, `=======`, `>>>>>>> e65becf...`), làm nhân đôi 119 dòng khung báo cáo W2/W3 cũ; nhánh chưa sync `origin/main` (`7d2a2cf`).
> - **Blocker P1:** 4 file còn lại chỉ thay đổi ký tự xuống dòng (CRLF/LF), chưa sửa các mục `INT-05` bên dưới; mô tả PR để trống mẫu mặc định.

Bàn giao cho TV5 (Đức Anh) xử lý trên `feature/TV5_QA_BAO_CAO`:
1. **`TV5-03_Nghiem_thu_M1_UC01.md` (P0):** Bổ sung `API-05` + `M-02` vào phạm vi M1; bổ sung test phủ đủ 17 AC (`AC-01..AC-17`, đặc biệt `AC-03` `+07:00`, `AC-05` `BILLING`, `AC-06` `QA08`, `AC-09..13`, `AC-14` `BILL_REQUESTED`, `AC-17` `API-05`); bỏ ghi chú lỗi thời `501 NOT_IMPLEMENTED / Blocked`, chuyển `Not Run` cho tới khi chạy PG16 có SHA + log.
2. **`TV5-02_Ma_tran_truy_vet_W4.md` (P0):** Thêm `API-05` vào M1/`UC-01`; thêm cột `Milestone` và `AC` đối chiếu đủ `AC-01..17`, `AC-02..06`; tách rạch ròi `UC-06` (`API-08/09`), `UC-07` (`API-09/10`), `UC-06a` M5 (`API-11`, `TC-BILL-08A/08B`); bỏ tham chiếu cũ `TC-BILL-04b`/`TC-BILL-08`; ghi rõ trạng thái `Planned/Pending` với các file `TC-B/C/D` chưa commit lên repo.
3. **`TV5-04_Kich_ban_kiem_thu_tinh_tien_thanh_toan.md` (P1):** Sửa số mục AC bị lệch (`TC-BILL-06A/06B/07` → `6D` `AC-06.07/08/05`; `TC-BILL-10A` → `6D` `AC-06.13`; `TC-BILL-10B` → `6B` `AC-02.17`; `TC-BILL-11` → `6D` `AC-06.15`; `TC-BILL-09` → `AC-06.04`); gắn nhãn `[M5]` cho `TC-BILL-08A/08B`; bổ sung các AC M4 còn thiếu (`AC-05.06..07`, `AC-06.02..03`, `AC-06.06`, `AC-06.09..12`, `AC-06.14`, `AC-06.17..19`); đổi nhãn UI `"Đóng bàn trống"` → `"Đóng phiên không thanh toán"`; bỏ tham chiếu PDF ngoài repo.
4. **`TV5-05_Khung_bao_cao.md` & `TV5-05_Kich_ban_demo_nghiem_thu.md` (P1/P2):** Bỏ `"BE scaffold 501"` và `"pagination"`; cập nhật đúng W4 Baseline (`7 UC lõi + UC-06a`, `TECH-01..06`, `Class Diagram`, tên file thực tế `TV5-02_Ma_tran_truy_vet_W4.md`, `TV5-03_Nghiem_thu_M1_UC01.md`, 15 TC `TV5-04`); sửa nhãn `"Đóng phiên không thanh toán"` tại `DEMO-13` và gắn tag M5 cho `DEMO-05/06/13`.

---

## 10. Sơ đồ Activity / Swimlane 4 UC Trọng tâm & Bảng đối chiếu (`A-06`)

> Nguồn editable bằng Mermaid khớp 100% [CONTRACT.md](../CONTRACT.md): chỉ 2 role kỹ thuật `WAITER` và `MANAGER` (không vẽ actor Bếp riêng, không vẽ cổng thanh toán QR, không tạo trạng thái ngoài Contract). `UC-05` được lồng trong `AD-04`; `UC-06` được lồng trong `AD-07`. Mọi nhánh ngoại lệ, replay, timeout (`outcomeUnknown`) và điểm kết thúc đều được đóng kín.

### 10.1. `AD-01` — Xem sơ đồ bàn & Mở bàn (`UC-01` · M1)

```mermaid
flowchart TD
  subgraph WAITER["WAITER (Mobile M-01 / M-02)"]
    A1(["Bắt đầu UC-01 (WAITER)"]) --> A2["Gọi API-01 GET /tables (poll 3s)"]
    A2 --> A3{"Chọn bàn AVAILABLE?"}
    A3 -- "Không (OCCUPIED / BILLING)" --> A4["Điều hướng sang M-02 gọi API-05 xem phiên hiện có"]
    A4 --> AEND(["Kết thúc UC-01"])
    A3 -- "Có" --> A5["Nhập guestCount (1..50, mặc định 1) & note (<=200)"]
    A5 --> A6["Khóa nút in-flight, gửi API-02 POST /tables/{tableId}/dining-sessions"]
  end

  subgraph BE["Backend Service & PostgreSQL 16"]
    A6 --> B1{"X-Role = WAITER?"}
    B1 -- "Sai / Thiếu" --> E1["403 ROLE_REQUIRED / FORBIDDEN_ROLE"]
    B1 -- "Đúng" --> B2{"Validate tableId, guestCount, note?"}
    B2 -- "Lỗi" --> E2["400 VALIDATION_ERROR"]
    B2 -- "Hợp lệ" --> B3{"Bàn tồn tại?"}
    B3 -- "Không" --> E3["404 TABLE_NOT_FOUND"]
    B3 -- "Có" --> B4["INSERT dining_sessions (status=OPEN)\nPartial unique index WHERE status <> CLOSED"]
    B4 --> B5{"Vi phạm unique 23505?"}
    B5 -- "Có" --> E4["409 SESSION_ALREADY_ACTIVE"]
    B5 -- "Không" --> B6["201 { data: DiningSessionDto }"]
  end

  subgraph MGR["MANAGER (Desktop D-01 / D-03 — Luồng xem bàn độc lập)"]
    M0(["Bắt đầu UC-01 (MANAGER)"]) --> M1["Gọi API-01 GET /tables (poll 3s)\nXem trạng thái dẫn xuất (không có nút mở bàn)"]
    M1 --> M2{"Chọn bàn có phiên active\n(OCCUPIED / BILLING)?"}
    M2 -- "Có" --> M3["Điều hướng sang D-03 gọi API-05 xem chi tiết phiên"]
    M2 -- "Không (chỉ quan sát)" --> MEND(["Kết thúc xem bàn (MANAGER)"])
    M3 --> MEND
  end

  B6 -. "Poll 3s cập nhật OCCUPIED" .-> M1
  A6 -. "Timeout / Mất mạng / 5xx\n(API-02 không có Idempotency-Key)" .-> T1["Không tự retry mù; refresh API-01 đối soát bàn"]
  T1 --> A2
  E1 & E2 & E3 & E4 --> AERR["Hiển thị lỗi, mở khóa nút & refresh API-01"]
  AERR --> AEND
  B6 --> A7["Chuyển sang M-02 gọi API-05 xác nhận chi tiết phiên"]
  A7 --> AEND
```

### 10.2. `AD-02` — Gọi món lần đầu & Gọi thêm (`UC-02` · M2)

```mermaid
flowchart TD
  subgraph WAITER["WAITER (Mobile M-03)"]
    O1(["Bắt đầu UC-02 từ phiên OPEN"]) --> O2["Gọi API-03 GET /menu-items"]
    O2 --> O3["Chọn 1..30 dòng (qty 1..99, note <=200)\nKhóa món isAvailable=false"]
    O3 --> O4["useIdempotentAction chụp snapshot (Idempotency-Key + payload)\nLưu sessionStorage theo scope, khóa nút gửi"]
    O4 --> O5["Gửi API-04 POST /dining-sessions/{id}/orders"]
  end

  subgraph BE["Backend Service & PostgreSQL 16"]
    O5 --> C1{"X-Role=WAITER & Idempotency-Key & Zod?"}
    C1 -- "Lỗi" --> OE1["403 / 400 IDEMPOTENCY_KEY_REQUIRED / VALIDATION_ERROR"]
    C1 -- "Hợp lệ" --> C2["BEGIN TX + SELECT dining_sessions FOR UPDATE"]
    C2 --> C3{"Check idempotency_keys (route, sessionId, key)?"}
    C3 -- "Trùng key + trùng hash" --> R1["201 Replay kết quả cũ (kể cả CLOSED)"]
    C3 -- "Trùng key + khác hash" --> OE2["409 IDEMPOTENCY_KEY_CONFLICT"]
    C3 -- "Chưa có" --> C4{"Session tồn tại? MenuItem tồn tại?"}
    C4 -- "Không" --> OE3["404 SESSION_NOT_FOUND / MENU_ITEM_NOT_FOUND"]
    C4 -- "Có" --> C5{"Session = OPEN & mọi món isAvailable=true?"}
    C5 -- "Không" --> OE4["409 SESSION_NOT_OPEN / MENU_ITEM_UNAVAILABLE"]
    C5 -- "Có" --> C6{"Tổng lịch sử + Order mới <= MAX_INT32?"}
    C6 -- "Vượt" --> OE5["400 VALIDATION_ERROR (overflow)"]
    C6 -- "Đạt" --> C7["Tính roundNumber = max + 1; snapshot unit_price\nINSERT orders + order_items + idempotency_keys"]
    C7 --> C8{"Ghi DB thành công?"}
    C8 -- "Lỗi DB / Constraint" --> RB1["ROLLBACK toàn bộ transaction\n500 / 503 (không lưu replay)"]
    C8 -- "Thành công" --> C9["COMMIT → 201 { data: OrderDto }"]
  end

  C9 & R1 --> OOK["Xóa snapshot scope, mở khóa nút, refresh API-05 trên M-02"]
  OOK --> OEND(["Kết thúc UC-02"])

  O5 -. "Timeout / Mất mạng / 5xx / Invalid Response" .-> OUNK["outcomeUnknown = true\nGiữ nguyên snapshot (key + payload), khóa sửa giỏ"]
  RB1 --> OUNK
  OUNK --> OACT{"Người dùng chọn hành động?"}
  OACT -- "Thử lại an toàn" --> O5
  OACT -- "Đối soát API-05 & xác nhận bỏ" --> ODIS["discardConfirmed() xóa snapshot"]
  ODIS --> OEND

  OE1 & OE2 & OE3 & OE4 & OE5 --> O4XX{"Trước đó đã từng outcomeUnknown?"}
  O4XX -- "Chưa (4xx chắc chắn lần gửi đầu)" --> OCLR["Xóa snapshot, hiển thị lỗi để WAITER sửa hoặc dừng"]
  OCLR --> OEND
  O4XX -- "Có (4xx sau unknown)" --> OKEEP["Giữ snapshot, yêu cầu refresh API-05 đối soát\nChỉ bỏ qua discardConfirmed()"]
  OKEEP --> OACT
```

### 10.3. `AD-04` — Chế biến, Báo hết món (`UC-04`) & Xác nhận phục vụ (`UC-05` · M3)

```mermaid
flowchart TD
  subgraph MGR["MANAGER (Desktop D-02 — Mô phỏng Bếp/Quầy bia)"]
    K1(["Bắt đầu UC-04"]) --> K2["Poll API-06 GET /order-items (mặc định NEW,PREPARING,READY; sort orderedAt ASC, id ASC)"]
    K2 --> K3{"Chọn thao tác món (khóa nút in-flight)"}
    K3 -- "Bắt đầu làm" --> K4["API-07 PATCH: NEW -> PREPARING"]
    K3 -- "Hoàn tất" --> K5["API-07 PATCH: PREPARING -> READY"]
    K3 -- "Báo hết món" --> K6["Nhập rejectReason (1..200 sau trim)\nAPI-07 PATCH: NEW/PREPARING -> REJECTED"]
  end

  subgraph BE["Backend Service & PostgreSQL 16"]
    K4 & K5 & K6 & W3 --> S1{"X-Role & Validate body / rejectReason?"}
    S1 -- "Lỗi" --> SE1["403 ROLE_REQUIRED / 400 VALIDATION_ERROR"]
    S1 -- "Hợp lệ" --> S2["Tìm item → BEGIN TX\nLOCK dining_sessions FOR UPDATE → LOCK order_item FOR UPDATE"]
    S2 --> S3{"Item tồn tại?"}
    S3 -- "Không" --> SE2["404 ORDER_ITEM_NOT_FOUND"]
    S3 -- "Có" --> S4{"Session = OPEN?"}
    S4 -- "Không" --> SE3["409 SESSION_NOT_OPEN"]
    S4 -- "Có" --> S5{"Transition hợp lệ trong 6 cặp chuẩn?"}
    S5 -- "Không" --> SE4["409 INVALID_STATUS_TRANSITION"]
    S5 -- "Có" --> S6{"Role khớp cặp chuyển?"}
    S6 -- "Không" --> SE5["403 FORBIDDEN_ROLE"]
    S6 -- "Có" --> S7["UPDATE order_items.status (không đổi menu_items.is_available)"]
    S7 --> S7OK{"Ghi DB thành công?"}
    S7OK -- "Lỗi DB / Constraint" --> SRB["ROLLBACK toàn bộ transaction\n500 / 503 (giữ nguyên trạng thái cũ)"]
    S7OK -- "Thành công" --> S8["COMMIT → 200 { data: OrderItemDto }"]
  end

  subgraph WAITER["WAITER (Mobile M-02 — UC-05 hỗ trợ bắt buộc)"]
    S8 --> SSTATE{"Phân loại trạng thái mới của dòng món?"}
    SSTATE -- "Đang chế biến (PREPARING)" --> K2
    SSTATE -- "Chờ phục vụ (READY)" --> W1["M-02 poll API-05 thấy món READY"]
    W1 --> W3["Khóa nút in-flight, xác nhận mang đủ quantity\nAPI-07 PATCH: READY -> SERVED"]
    SSTATE -- "Trạng thái kết thúc (SERVED / REJECTED)" --> WEND(["Cập nhật tiến độ / rejectReason / servedTotal & kết thúc vòng UC-04/05"])
  end

  K4 & K5 & K6 & W3 -. "Timeout / Mất mạng / 5xx\n(API-07 không có Idempotency-Key)" .-> ST1["Không tự retry mù; refresh API-06 / API-05 đối soát trạng thái mới"]
  SRB --> ST1
  SE1 & SE2 & SE3 & SE4 & SE5 --> SERR["Hiển thị lỗi (stale state / sai role / phiên đóng) & refresh API-06 / API-05"]
  ST1 & SERR --> WEND
```

### 10.4. `AD-07` — Yêu cầu tính tiền (`UC-06`) & Xác nhận thanh toán, Đóng bàn (`UC-07` · M4)

```mermaid
flowchart TD
  subgraph REQ["WAITER / MANAGER (M-02 hoặc D-03 — UC-06 hỗ trợ bắt buộc)"]
    P1(["Bắt đầu UC-06 / UC-07"]) --> P2["Gọi API-05 & API-09 xem chi tiết & phiếu tính tiền\n(billable = SERVED, discount=0, vat=0)"]
    P2 --> PCHK{"Phiên đã BILL_REQUESTED?"}
    PCHK -- "Chưa (OPEN)" --> P3["Khóa nút in-flight, gửi API-08 POST /dining-sessions/{id}/bill-request"]
    PCHK -- "Đã BILL_REQUESTED (MANAGER trên D-03)" --> P4
  end

  subgraph BE8["Backend & PG16 (API-08)"]
    P3 --> G1{"X-Role & Validate sessionId?"}
    G1 -- "Lỗi" --> GE0["403 / 400 VALIDATION_ERROR"]
    G1 -- "Hợp lệ" --> G2["BEGIN TX + LOCK dining_sessions FOR UPDATE"]
    G2 --> G3{"Session tồn tại?"}
    G3 -- "Không" --> GE1["404 SESSION_NOT_FOUND"]
    G3 -- "Có" --> G4{"OPEN & pendingCount=0 & servedCount>0?"}
    G4 -- "Không" --> GE2["409 SESSION_NOT_OPEN / ITEMS_NOT_SERVED / SESSION_EMPTY"]
    G4 -- "Đạt (kể cả món SERVED 0đ)" --> G5["UPDATE status = BILL_REQUESTED"]
    G5 --> G5OK{"Ghi DB thành công?"}
    G5OK -- "Lỗi DB" --> GRB["ROLLBACK → 500 / 503"]
    G5OK -- "Thành công" --> G6["COMMIT → 200 { data: DiningSessionDto }"]
  end

  P3 -. "Timeout / Mất mạng / 5xx (API-08)" .-> GT1["Không tự retry mù; refresh API-05 đối soát trạng thái phiên"]
  GRB --> GT1
  GE0 & GE1 & GE2 & GT1 --> GERR["Hiển thị lỗi / trạng thái thực tế"]
  GERR --> PEND(["Kết thúc UC-06 / UC-07"])

  subgraph PAY["MANAGER (Desktop D-03 — Mô phỏng Thu ngân · UC-07)"]
    G6 --> P4["Phiên ở BILL_REQUESTED (qua poll API-05/09 hoặc vừa chuyển)\nChọn CASH hoặc TRANSFER (xác nhận thủ công)"]
    P4 --> P5["useIdempotentAction chụp snapshot (Idempotency-Key + method)\nLưu sessionStorage theo scope, khóa đổi phương thức"]
    P5 --> P6["Gửi API-10 POST /dining-sessions/{id}/payments"]
  end

  subgraph BE10["Backend & PG16 (API-10)"]
    P6 --> X1{"X-Role=MANAGER & Idempotency-Key & Zod?"}
    X1 -- "Lỗi" --> XE1["403 / 400 IDEMPOTENCY_KEY_REQUIRED / VALIDATION_ERROR"]
    X1 -- "Hợp lệ" --> X2["BEGIN TX + LOCK dining_sessions FOR UPDATE"]
    X2 --> X3{"Check idempotency_keys (route, sessionId, key)?"}
    X3 -- "Trùng key + trùng hash" --> XR1["201 Replay { payment, session } (kể cả CLOSED)"]
    X3 -- "Trùng key + khác hash" --> XE2["409 IDEMPOTENCY_KEY_CONFLICT"]
    X3 -- "Chưa có" --> X4{"Session tồn tại?"}
    X4 -- "Không" --> XE3["404 SESSION_NOT_FOUND"]
    X4 -- "Có" --> X5{"Chưa Payment & BILL_REQUESTED & pending=0 & served>0?"}
    X5 -- "Không" --> XE4["409 PAYMENT_ALREADY_EXISTS / SESSION_NOT_BILL_REQUESTED / ITEMS_NOT_SERVED / SESSION_EMPTY"]
    X5 -- "Đạt" --> X6["BE tự tính totalAmount = SUM(SERVED)\nINSERT payments (PAID) + UPDATE session CLOSED & closed_at\n+ INSERT idempotency_keys"]
    X6 --> X7{"Ghi DB thành công?"}
    X7 -- "Lỗi DB / Constraint" --> XRB["ROLLBACK toàn bộ transaction\n500 / 503 (không lưu replay)"]
    X7 -- "Thành công" --> X8["COMMIT → 201 { data: { payment, session } }"]
  end

  X8 & XR1 --> POK["Xóa snapshot scope; M-01 & D-01 poll API-01 thấy bàn AVAILABLE\nGiữ nguyên lịch sử phiên cũ"]
  POK --> PEND

  P6 -. "Timeout / Mất mạng / 5xx / Invalid Response" .-> PUNK["outcomeUnknown = true\nGiữ nguyên snapshot (key + method), khóa đổi CASH/TRANSFER"]
  XRB --> PUNK
  PUNK --> PACT{"Người dùng chọn hành động?"}
  PACT -- "Thử lại an toàn đúng key + method" --> P6
  PACT -- "Đối soát API-05/09 & xác nhận bỏ" --> PDIS["discardConfirmed() xóa snapshot"]
  PDIS --> PEND

  XE1 & XE2 & XE3 & XE4 --> P4XX{"Trước đó đã từng outcomeUnknown?"}
  P4XX -- "Chưa (4xx chắc chắn lần gửi đầu)" --> PCLR["Xóa snapshot, hiển thị lỗi & refresh API-05/09"]
  PCLR --> PEND
  P4XX -- "Có (4xx sau unknown)" --> PKEEP["Giữ snapshot, yêu cầu refresh API-05/09 đối soát\nChỉ bỏ qua discardConfirmed()"]
  PKEEP --> PACT
```

### 10.5. Bảng đối chiếu `UC → AD → SD → FR/BR/DEC/EX → AC → API → Screen`

> Giữ nguyên hệ mã `SD-01..SD-04` từ [W2_W3_TEAM_Master_Baseline_v1.md](./W2_W3_TEAM_Master_Baseline_v1.md) (`SD-01` = `UC-01/02`; `SD-02` = `UC-03/04/05`; `SD-03` = `UC-06/07`; `SD-04` = `UC-06a`) và đối chiếu 1:1 bộ mã `FR/BR/DEC/EX` đã chốt tại `§6–§6D`.

| UC | Milestone | Activity | Sequence (Master Baseline) | FR / BR / DEC / EX (khớp §6–§6D) | Acceptance Criteria | APIs | Màn hình | Trạng thái đồng bộ UML |
|---|---|---|---|---|---|---|---|---|
| `UC-01` | M1 | `AD-01` (§10.1) | `SD-01` | `FR-01`, `FR-02` (`FR-13`); `BR-01`, `BR-02`, `BR-03`, `BR-12`; `DEC-01`, `DEC-06`; `EX-01`, `EX-03`, `EX-10a..c` | `AC-01..AC-17` (§6.6) | `API-01, 02, 05` | `M-01`, `D-01`, `M-02` *(và `D-03`)* | `AD-01` đã chốt; `SD-01` đồng bộ ở G6 |
| `UC-02` | M2 | `AD-02` (§10.2) | `SD-01` | `FR-03`, `FR-04`, `FR-05`, `FR-14` (`FR-13`); `BR-02`, `BR-04`, `BR-05`, `BR-12`; `DEC-02`, `DEC-06`; `EX-02`, `EX-03`, `EX-04a`, `EX-09a..e`, `EX-10a..c` | `AC-02.01..AC-02.21` (§6B.6; `02.17` liên M4/M5) | `API-03, 04` *(hỗ trợ `API-05`)* | `M-03`, `M-02`, `D-02`, `D-03` | `AD-02` đã chốt; `SD-01` đồng bộ ở G6 |
| `UC-04` | M3 | `AD-04` (§10.3) | `SD-02` | `FR-05`, `FR-06`, `FR-14` (`FR-13`); `BR-06`, `BR-08`, `BR-12`; `DEC-03`, `DEC-04`, `DEC-06`; `EX-03`, `EX-04b`, `EX-06`, `EX-10a..c` | `AC-03.01..12` (§6C.6) | `API-06, 07` | `D-02` *(phản ánh `M-02`, `D-03`)* | `AD-04` đã chốt; `SD-02` & State đồng bộ ở G6 |
| `UC-05` | M3 *(hỗ trợ)* | Lồng `AD-04` (§10.3) | `SD-02` | `FR-07`, `FR-08` (`FR-13`); `BR-06`, `BR-07`, `BR-09`, `BR-12`; `DEC-03`, `DEC-04`, `DEC-06`; `EX-03`, `EX-06`, `EX-10a..c` | `AC-04.01..06` (§6C.6; `04.07/08` liên M4/M5) | `API-05, 07` | `M-02` *(phối hợp `D-02`, `D-03`)* | Lồng `AD-04`; `SD-02` đồng bộ ở G6 |
| `UC-06` | M4 *(hỗ trợ)* | Lồng `AD-07` (§10.4) | `SD-03` | `FR-09`, `FR-10` (`FR-13`); `BR-02`, `BR-04`, `BR-08`, `BR-09`, `BR-11`, `BR-12`; `DEC-02`, `DEC-06`, `DEC-07`; `EX-03`, `EX-07a`, `EX-10a..c` | `AC-05.01..07` (§6D.6) | `API-05, 08, 09` | `M-02`, `D-03` *(phản ánh `M-01`/`D-01`)* | Lồng `AD-07`; `SD-03` đồng bộ ở G6 |
| `UC-07` | M4 | `AD-07` (§10.4) | `SD-03` | `FR-12` (`FR-13`); `BR-09`, `BR-10`, `BR-11`, `BR-12`; `DEC-02`, `DEC-05`, `DEC-06`, `DEC-07`; `EX-03`, `EX-07b`, `EX-09a..e`, `EX-10a..c` | `AC-06.01..15, 17..19` (§6D.6; `06.16` M5) | `API-09, 10` | `D-03` *(phản ánh `M-01`/`D-01`)* | `AD-07` đã chốt; `SD-03` đồng bộ ở G6 |
| `UC-03` | M5 *(ưu tiên sau)* | Lồng `AD-04` | `SD-02` | `FR-11` (`FR-13`); `BR-08`, `BR-12`; `DEC-03`, `DEC-06`; `EX-05`, `EX-10a..c` | Regression M5 (`API-07 NEW→CANCELLED`) | `API-07` | `M-02` | Giữ nguyên trong Contract, nghiệm thu M5 |
| `UC-06a` | M5 *(ưu tiên sau)* | Nhánh `OPEN → CLOSED` | `SD-04` | `FR-12` (`FR-13`); `BR-08`, `BR-11`, `BR-12`; `DEC-03`, `DEC-06`; `EX-08`, `EX-10a..c` | Regression M5 (`API-11`, `AC-06.16`) | `API-11` | `M-02`, `D-03` | Giữ nguyên trong Contract, nghiệm thu M5 (`SD-04`) |

---

## 11. Leader Milestone Acceptance Tracker (`A-07`)

> **Trạng thái thực tế tại SHA `main f5eaf23` (26/12/2026 — `RELEASE CANDIDATE`):** Toàn bộ 4 PR (`#13` FE, `#11` QA/RTM, `#14` BE+DB+CI, `#15` UML/ERD v2) đã merge vào `main` và **PASS 5/5 CI jobs (`Merge Gate`)**. Kiểm thử hậu tích hợp trực tiếp trên `main f5eaf23` + PostgreSQL 16.16 đạt: **49/49 FE tests**, **83/83 BE+PG16 tests**, **9/9 QA fixtures**, **25/25 DB constraints**, **0 schema drift**, và **Playwright 2-context UI E2E PASS** ([docs/acceptance/FINAL_ACCEPTANCE_REPORT.md](./acceptance/FINAL_ACCEPTANCE_REPORT.md)). Chỉ còn bước đo ≥10 mẫu độ trễ trên 2 thiết bị vật lý qua Wi-Fi (`INT-10`) trước khi chốt `READY FOR FINAL ACCEPTANCE` và gắn tag `v1.0.0-final`.

| Milestone | Phạm vi UC / API | Trạng thái Backend (`main f5eaf23`) | Trạng thái Frontend (`main f5eaf23`) | Trạng thái QA / E2E | Blocker mở | Trạng thái Leader |
|---|---|---|---|---|---|---|
| **M0 – Foundation** | Baseline, Contract, DB schema/seed, CI, Branch Protection | **Done** (`f5eaf23`, 25 DB constraints, 9/9 QA fixtures, `INT-08/09` active) | **Done** (`INT-01` closed, 49/49 tests) | **Done** (`INT-05` closed, `CR-06` synced) | Không | **Done** |
| **M1 – UC-01** | `API-01, 02, 05` · `M-01, D-01, M-02` | **Done & PG16 tested** (83/83) | **Done & tested** (49/49) | **PASS** (Playwright 2-context trên PG16 thật) | `INT-10` (2 thiết bị vật lý Wi-Fi) | **Release Candidate** |
| **M2 – UC-02** | `API-03, 04, 05` · `M-03, M-02` | **Done & PG16 tested** (`INT-02/06` closed) | **Done & tested** (lost-201 retry + `discardConfirmed()` guard) | **PASS** (Playwright 2-context lost-201 replay PASS) | `INT-10` | **Release Candidate** |
| **M3 – UC-04/05** | `API-05, 06, 07` · `D-02, M-02` | **Done & PG16 tested** | **Done & tested** | **PASS** (Playwright 2-context prepare/reject/serve PASS) | `INT-10` | **Release Candidate** |
| **M4 – UC-06/07** | `API-05, 08, 09, 10` · `M-02, D-03` | **Done & PG16 tested** (`INT-02/06/09/12` closed) | **Done & tested** | **PASS** (Playwright 2-context bill/pay 30k CASH PASS) | `INT-10` | **Release Candidate** |
| **M5 – Final & Regression** | `UC-03`, `UC-06a`, E2E 2 thiết bị, UML/RTM final | **Done & PG16 tested** (`AC-06.16`, rollback, concurrency) | **Done & tested** | **Automated Regression PASS** (`INT-07/11` closed) | `INT-10` (chặn tag `v1.0.0-final`) | **Release Candidate** |

---

## 12. Khung chốt Báo cáo & Đối chiếu Rubric Bảo vệ (`A-08`)

- **Cấu trúc 7 chương thống nhất** (báo cáo chính tập trung 4 cụm UC trọng tâm `UC-01`, `UC-02`, `UC-04/05`, `UC-07/06`; tài liệu kỹ thuật dài, ma trận AC đầy đủ, log test và `SD-04` (`UC-06a`/M5) đưa vào Appendix & repo):
  1. **Chương 1 — Tổng quan đề tài & Bài toán:** Bối cảnh vận hành nhà hàng bia hơi, mục tiêu MVP, phạm vi & ngoại lệ (`CONTRACT.md §2`), 2 vai trò demo (`WAITER`, `MANAGER`).
  2. **Chương 2 — Phân tích yêu cầu:** Danh sách Actor, FR, 12 BR, 4 cụm UC trọng tâm (lồng `UC-05/06`, giữ `UC-03/06a` ở M5), đặc tả chi tiết luồng chính/thay thế/ngoại lệ và 4 Activity Diagram (§10).
  3. **Chương 3 — Thiết kế hệ thống:** Kiến trúc Modular Monolith 4 module (`tables`, `ordering`, `service`, `billing`), 3 Sequence Diagram chính (`SD-01` = `UC-01/02`, `SD-02` = `UC-03/04/05`, `SD-03` = `UC-06/07`) và `SD-04` (`UC-06a`, appendix/M5), State Machine (`DiningSession`, `OrderItem`), Class Diagram thực tế, ERD & Data Dictionary (6 bảng nghiệp vụ + `idempotency_keys`), quyết định kỹ thuật (`FOR UPDATE`, `Idempotency-Key`, polling 3s).
  4. **Chương 4 — Hiện thực hóa & Tích hợp:** Ánh xạ kiến trúc vào mã nguồn FE/BE/DB, xử lý xung đột tích hợp (`INT-01..INT-12`, `CR-06`), CI/CD 4-job Merge Gate trên GitHub Actions.
  5. **Chương 5 — Kiểm thử & Nghiệm thu:** Chiến lược kiểm thử cuốn chiếu `M1–M5`, RTM, kết quả Unit/HTTP/PostgreSQL 16 (25 constraints + integration + rollback/concurrency), kịch bản demo & kết quả đo đồng bộ 2 thiết bị trên cùng Wi-Fi (10 mẫu min/avg/max).
  6. **Chương 6 — Đánh giá & Phân công đóng góp:** Đối chiếu DoD, hạn chế đã biết (Known Limitations — không che giấu), bảng đóng góp từng thành viên gắn PR/commit SHA thực tế.
  7. **Chương 7 — Kết luận & Hướng phát triển** + **Phụ lục** (RTM đầy đủ, AC chi tiết, log test, link PR/CI).

| Tiêu chí chấm điểm | Trọng số | Minh chứng bắt buộc gắn vào báo cáo |
|---|---|---|
| Phân tích yêu cầu | `1.0` | FR, Actor, 12 BR, đặc tả 4 cụm UC (main/alt/exception) trong `CONTRACT.md` & `W4_Implementation_Baseline_v1.md` |
| Tính đồng bộ | `2.0` | RTM (`TV5-02`) + bảng đối chiếu `UC → AD → SD → Class → ERD → Code` (§10.5), `check-contract.mjs` xanh |
| Độ chi tiết | `2.0` | Đặc tả guard, error precedence (`CONTRACT.md §12`), 4 AD, SD, State, Class, ERD & 25 DB constraints (`verify-constraints.ts`) |
| Thiết kế kiến trúc | `1.0` | Modular Monolith 4 module, transaction `FOR UPDATE`, idempotency `SHA-256`, polling `TECH-03`, `CR-06` |
| Mức độ hoàn thiện | `2.0` | Demo E2E thật 2 thiết bị Wi-Fi (Mobile + Desktop chung PostgreSQL 16), AC `M1–M4` Pass, CI Merge Gate xanh |
| Khối lượng & độ phức tạp | `1.0` | Đa lượt gọi món, State Machine 6 trạng thái + báo hết món, bằng chứng concurrency & rollback PG16 |
| Chất lượng báo cáo | `0.5` | Sơ đồ rõ nét, không lặp, không tuyên bố tính năng chưa chạy thật |
| Phân công & đóng góp | `0.5` | Bảng ownership, lịch sử PR/commit SHA, review comments & bằng chứng kiểm thử từng thành viên |
