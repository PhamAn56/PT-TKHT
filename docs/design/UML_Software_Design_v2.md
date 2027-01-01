# Thiết kế Phần mềm & Bộ sơ đồ UML Đồng bộ — PT-TKHT (v2.0)

- **Chủ sở hữu kỹ thuật:** TV3 — Huy (đồng rà soát TV1 — An & TV4 — Việt)
- **Nguồn chuẩn:** [CONTRACT.md](../../CONTRACT.md) (`v2.1` + `CR-01..06`), [W4_Implementation_Baseline_v1.md](../W4_Implementation_Baseline_v1.md) (`v1.1`)
- **Mốc đồng bộ mã nguồn:** `main` `761aa92` (đã tích hợp đầy đủ PR #13 `0c31781` / FE `6d6b308` kèm đối soát tươi `discardConfirmed()`, PR #11 `5aa707c` / QA, và PR #14 `761aa92` / BE + DB `ce65ba6`)
- **Ghi chú thay thế:** Thay thế các sơ đồ scaffold cũ trên nhánh lịch sử `feature/TV3-04-sequence-architecture` (`d2ffcae`, vốn mô tả `501 NOT_IMPLEMENTED` / chưa có `withSessionLock` & `withReadSnapshot`). Không đưa mã mock cũ trở lại `main`.

---

## 1. Component & Modular Monolith Diagram

```mermaid
flowchart LR
  subgraph FE["Frontend SPA — React 18, Vite 5, TypeScript (1 App, 6 Routes)"]
    M["Mobile WAITER\nM-01 /m/tables\nM-02 /m/sessions/:id\nM-03 /m/sessions/:id/order"]
    D["Desktop MANAGER\nD-01 /admin/tables\nD-02 /admin/kitchen\nD-03 /admin/sessions/:id"]
    HOOKS["Shared Hooks & API Client\nusePolling (3s, seq guard)\nuseIdempotentAction (scope, sessionStorage, discardConfirmed)\nhttp.ts · endpoints.ts (CR-06 errorCategory)"]
    M --> HOOKS
    D --> HOOKS
  end

  subgraph BE["Backend Modular Monolith — Express 4, TS, Zod · /api/v1"]
    MW["HTTP Middleware\nreadRole (X-Role) · requireIdempotencyKey\nerrorHandler (CR-06: 404/500/503)"]
    MODS["4 Module nghiệp vụ\ntables (API-01,02,05)\nordering (API-03,04)\nservice (API-06,07)\nbilling (API-08,09,10,11)"]
    SHARED["Shared Core\nidempotent.ts (WireResponse, SHA-256)\nrepository-common.ts · mappers.ts"]
    TX["Tầng Transaction\nwithSessionLock (FOR UPDATE)\nwithReadSnapshot (REPEATABLE READ READ ONLY)"]
    MW --> MODS --> SHARED --> TX
  end

  PG[("PostgreSQL 16 + Drizzle ORM\n6 bảng nghiệp vụ + idempotency_keys\n25 ràng buộc DB")]

  HOOKS -->|"REST JSON + X-Role + Idempotency-Key"| MW
  TX --> PG
```

### 1.2. Phân bổ trách nhiệm Frontend – Backend

| Nhóm trách nhiệm | Frontend (React 18 + Vite + TypeScript) | Backend (Express 4 + Drizzle ORM + PostgreSQL 16) |
|---|---|---|
| Giao diện & Trạng thái UI | Hiển thị 6 màn hình (`M-01..03`, `D-01..03`), lọc/tìm món, giỏ hàng tạm, loading/empty/error, polling 3s (`usePolling`). | Không quản lý state giao diện; chỉ trả về DTO chuẩn JSON theo `CONTRACT.md`. |
| Kiểm tra dữ liệu (Validation) | Kiểm tra sơ bộ trên form (số khách 1–50, số lượng 1–50, `rejectReason` bắt buộc). | Validate nghiêm ngặt bằng Zod; trả `400 VALIDATION_ERROR` nếu sai. |
| Phân quyền (Authorization) | Điều hướng theo vai trò (`WAITER → /m/*`, `MANAGER → /admin/*`), đính kèm header `X-Role`. | Bắt buộc kiểm tra trên mọi endpoint qua `readRole` / `requireRole`; trả `403 FORBIDDEN_ROLE` nếu vượt quyền. |
| Luật nghiệp vụ & State Machine | Hiển thị trạng thái từ server; không tự tính tổng tiền cuối cùng hay tự chuyển trạng thái cục bộ. | Thực thi Business Guards theo đúng Error Precedence, state machine 6 transition của `OrderItem` và 3 trạng thái của `DiningSession`. |
| Chống ghi trùng & Phục hồi lỗi mạng | Giữ cố định `(Idempotency-Key, payload)` trong `sessionStorage` qua `useIdempotentAction`; đối soát tươi trước `discardConfirmed()`. | Khóa phiên `withSessionLock (FOR UPDATE)`, kiểm tra SHA-256 hash trên `idempotency_keys` để replay `201` hoặc trả `409 IDEMPOTENCY_KEY_CONFLICT`. |
| Toàn vẹn dữ liệu & Tính tiền | Hiển thị bảng kê và tổng tiền từ `API-09` (`BillDto`). | Snapshot đơn giá (`unit_price_snapshot`), chỉ tính dòng `SERVED`, transaction nguyên tử và 25 ràng buộc vật lý DB. |

---

## 2. State Machine Diagrams

### 2.1. `DiningSession` & Trạng thái dẫn xuất `Table.displayStatus`

```mermaid
stateDiagram-v2
  [*] --> OPEN: API-02 (WAITER)<br/>[Table.displayStatus = OCCUPIED]
  OPEN --> BILL_REQUESTED: API-08 (WAITER / MANAGER)<br/>[pendingCount=0, servedCount>0]<br/>[Table.displayStatus = BILLING]
  BILL_REQUESTED --> CLOSED: API-10 (MANAGER, Idempotency-Key)<br/>[Payment PAID + closed_at atomic]<br/>[Table.displayStatus = AVAILABLE]
  OPEN --> CLOSED: API-11 (WAITER / MANAGER)<br/>[pendingCount=0, servedCount=0, no Payment]<br/>[Table.displayStatus = AVAILABLE]
  CLOSED --> [*]
```

### 2.2. `OrderItem` (6 trạng thái, đúng 6 transition hợp lệ)

```mermaid
stateDiagram-v2
  [*] --> NEW: API-04 (WAITER)
  NEW --> PREPARING: API-07 (MANAGER · OPEN)
  PREPARING --> READY: API-07 (MANAGER · OPEN)
  READY --> SERVED: API-07 (WAITER · OPEN · full qty)
  NEW --> CANCELLED: API-07 (WAITER · OPEN · full qty)
  NEW --> REJECTED: API-07 (MANAGER · OPEN · rejectReason 1..200)
  PREPARING --> REJECTED: API-07 (MANAGER · OPEN · rejectReason 1..200)
  SERVED --> [*]
  CANCELLED --> [*]
  REJECTED --> [*]
```

---

## 3. Class Diagram

### 3.1. Thực thể nghiệp vụ (khớp `backend/src/db/schema.ts`, xem [ERD v2](./ERD_Data_Dictionary_v2.md))

```mermaid
classDiagram
  direction LR
  class Table {
    +id: int
    +code: string
    +location: string
    +capacity: int
    +/displayStatus: TableDisplayStatus
  }
  class DiningSession {
    +id: int
    +tableId: int
    +guestCount: int
    +status: SessionStatus
    +openedAt: timestamptz
    +closedAt: timestamptz [0..1]
    +note: string [0..1]
  }
  class Order {
    +id: int
    +sessionId: int
    +roundNumber: int
    +createdAt: timestamptz
    +note: string [0..1]
  }
  class OrderItem {
    +id: int
    +orderId: int
    +menuItemId: int
    +quantity: int
    +unitPriceSnapshot: int
    +status: OrderItemStatus
    +rejectReason: string [0..1]
    +note: string [0..1]
    +updatedAt: timestamptz
  }
  class MenuItem {
    +id: int
    +name: string
    +category: MenuCategory
    +unit: string
    +price: int
    +isAvailable: boolean
  }
  class Payment {
    +id: int
    +sessionId: int
    +totalAmount: int
    +method: PaymentMethod
    +paidAt: timestamptz
    +status: PaymentStatus
  }
  Table "1" --> "0..*" DiningSession : tối đa 1 phiên chưa CLOSED
  DiningSession "1" *-- "0..*" Order
  Order "1" *-- "1..30" OrderItem
  MenuItem "1" <-- "0..*" OrderItem : snapshot giá
  DiningSession "1" --> "0..1" Payment
```

- `/displayStatus` là thuộc tính dẫn xuất từ phiên đang hoạt động (`deriveTableStatus`), không có cột trong DB.
- DTO đổi tên `unitPriceSnapshot` thành `unitPrice`; `lineTotal` tính khi trả về, không lưu. `Order` không có trạng thái.
- `idempotency_keys` là bảng hạ tầng, không phải thực thể nghiệp vụ.

### 3.2. Service, Shared và Repository

Service và Shared do TV3 sở hữu; Repository và helper transaction do TV4 sở hữu. Các lớp là interface hoặc module TypeScript, không phải class khởi tạo bằng `new`.

```mermaid
classDiagram
  class TablesService {
    <<interface>>
    +listTables() TableDto[]
    +openSession(tableId, body) DiningSessionDto
    +getSessionDetail(sessionId) SessionDetailDto
  }
  class OrderingService {
    <<interface>>
    +listMenuItems() MenuItemDto[]
    +createOrder(sessionId, body, idempotencyKey) WireResponse~OrderDto~
  }
  class ServiceModuleService {
    <<interface>>
    +listKitchenItems(statuses) KitchenItemDto[]
    +updateOrderItemStatus(itemId, role, body) OrderItemDto
  }
  class BillingService {
    <<interface>>
    +requestBill(sessionId) DiningSessionDto
    +getBill(sessionId) BillDto
    +pay(sessionId, body, idempotencyKey) WireResponse~PaymentAndSession~
    +closeEmpty(sessionId) DiningSessionDto
  }
  class Idempotent {
    <<module>>
    +idempotencyScope(route, sessionId, key, payload) IdempotencyScope
    +findReplay(tx, scope) WireResponse [0..1]
    +saveReplay(tx, scope, data) WireResponse
  }
  class DbHelpers {
    <<module>>
    +withSessionLock(sessionId, callback)
    +withReadSnapshot(callback)
  }
  class TablesRepository {
    <<module>>
    +findTablesWithActiveSessions(q)
    +insertDiningSession(q, values)
    +findSessionWithTable(q, sessionId)
    +updateSessionStatus(q, sessionId, status, closedAt)
  }
  class OrderingRepository {
    <<module>>
    +findAllMenuItems(q)
    +findMenuItemsByIds(q, ids)
    +findMaxRoundNumber(tx, sessionId)
    +sumHistoricalLineValue(tx, sessionId)
    +insertOrder(tx, values)
    +insertOrderItems(tx, values)
  }
  class BillingRepository {
    <<module>>
    +insertPayment(tx, values)
  }
  class RepositoryCommon {
    <<module>>
    +findTableById(q, tableId)
    +findOrdersBySession(q, sessionId)
    +findItemsBySession(q, sessionId)
    +findItemsByOrder(q, orderId)
    +findItemById(q, itemId)
    +findKitchenItems(q, statuses)
    +findPaymentBySession(q, sessionId)
    +lockItem(tx, itemId)
    +updateItemStatus(tx, itemId, status, rejectReason)
    +findIdempotencyRecord(tx, route, sessionId, key)
    +insertIdempotencyRecord(tx, record)
  }
  TablesService ..> TablesRepository
  TablesService ..> RepositoryCommon
  TablesService ..> DbHelpers : snapshot
  OrderingService ..> OrderingRepository
  OrderingService ..> RepositoryCommon
  OrderingService ..> DbHelpers : khóa phiên
  OrderingService ..> Idempotent
  ServiceModuleService ..> RepositoryCommon
  ServiceModuleService ..> DbHelpers : khóa phiên
  BillingService ..> TablesRepository
  BillingService ..> BillingRepository
  BillingService ..> RepositoryCommon
  BillingService ..> DbHelpers : khóa phiên và snapshot
  BillingService ..> Idempotent
  Idempotent ..> RepositoryCommon
```

Mọi phương thức service và repository đều bất đồng bộ; sơ đồ lược bỏ `Promise` và chỉ liệt kê hàm mà service đang gọi.

### 3.3. Tầng Frontend, Ánh xạ Lớp phân tích → Thiết kế & Quy ước Stereotype

```mermaid
classDiagram
  direction LR
  namespace Frontend_React {
    class MobilePages {
      <<component>>
      +MobileTables: M-01
      +MobileSession: M-02
      +MobileOrder: M-03
    }
    class DesktopPages {
      <<component>>
      +AdminTables: D-01
      +AdminKitchen: D-02
      +AdminSession: D-03
    }
    class SharedHooks {
      <<hook>>
      +usePolling(fetcher, deps)
      +useIdempotentAction(scope, send)
    }
    class ApiClient {
      <<module>>
      +api: 11 endpoints
      +request(method, path, opts)
    }
  }
  class BackendAPI {
    <<route>>
    +/api/v1/tables
    +/api/v1/menu-items
    +/api/v1/dining-sessions
    +/api/v1/order-items
  }
  MobilePages ..> SharedHooks
  DesktopPages ..> SharedHooks
  MobilePages ..> ApiClient
  DesktopPages ..> ApiClient
  ApiClient ..> BackendAPI : HTTP / JSON API
```

**Bảng ánh xạ lớp phân tích (`«boundary»`, `«control»`, `«entity»`) → Phần tử thiết kế:**

| Lớp phân tích (UML) | Phần tử thiết kế Frontend (React + TS) | Phần tử thiết kế Backend (Express + PG16) | Phạm vi Use Case |
|---|---|---|---|
| `«boundary»` TableMapView / SessionView | `«component»` MobileTables (M-01), MobileSession (M-02), AdminTables (D-01) + `«hook»` usePolling | `«route»` `modules/tables/routes.ts` (API-01, 02, 05) + `«module»` `shared/http.ts` | UC-01 |
| `«boundary»` OrderMenuView | `«component»` MobileOrder (M-03) + `«hook»` useIdempotentAction + `«module»` `endpoints.ts` | `«route»` `modules/ordering/routes.ts` (API-03, 04) + `requireIdempotencyKey` | UC-02 |
| `«boundary»` KitchenBoardView | `«component»` AdminKitchen (D-02) + `«hook»` usePolling | `«route»` `modules/service/routes.ts` (API-06, 07) | UC-03, UC-04, UC-05 |
| `«boundary»` BillingPaymentView | `«component»` AdminSession (D-03), MobileSession (M-02) + `«hook»` useIdempotentAction | `«route»` `modules/billing/routes.ts` (API-08, 09, 10, 11) | UC-06, UC-06a, UC-07 |
| `«control»` TableSession / Ordering / Kitchen / Billing Controller | `«module»` `endpoints.ts`, `http.ts` | `«interface»` TablesService, OrderingService, ServiceModuleService, BillingService + `«module»` Idempotent, DbHelpers | UC-01 .. UC-07, UC-06a |
| `«entity»` Table, DiningSession, MenuItem, Order, OrderItem, Payment | `«type»` `shared/dto.ts` | `«module»` Repositories + 6 bảng nghiệp vụ (`backend/src/db/schema.ts`) | Toàn hệ thống |

**Quy ước Stereotype sử dụng trong Design Class Diagram:**

| Stereotype | Tầng | Ý nghĩa | Ví dụ thực tế |
|---|---|---|---|
| `«component»` | Frontend | React functional component cho màn hình/thành phần UI | `MobileTables`, `MobileSession`, `MobileOrder`, `AdminTables`, `AdminKitchen`, `AdminSession` |
| `«hook»` | Frontend | React custom hook đóng gói polling và idempotency | `usePolling`, `useIdempotentAction` |
| `«module»` | FE & BE | Module TypeScript xuất hàm tiện ích, API client, repository, DB helper | `ApiClient`, `Repositories`, `DbHelpers`, `Idempotent` |
| `«interface»` | Backend | Hợp đồng service nghiệp vụ tách route khỏi tầng dữ liệu | `TablesService`, `OrderingService`, `ServiceModuleService`, `BillingService` |
| `«route»` | Backend | Express Router gắn middleware `X-Role`, `Idempotency-Key` và Zod | `modules/{tables,ordering,service,billing}/routes.ts` |
| *(Entity)* | Database | Thực thể nghiệp vụ khớp Drizzle ORM và bảng PostgreSQL 16 | `Table`, `DiningSession`, `Order`, `OrderItem`, `MenuItem`, `Payment` |

---

## 4. Sequence Diagrams (`SD-01` .. `SD-04` — Giữ nguyên mã Master Baseline)

Quy ước chung: `API` là boundary, gồm middleware `X-Role` → quyền endpoint → `Idempotency-Key` (API-04/10) → Zod. Lỗi ở các bước này trả `403`/`400` trước khi gọi service nên không vẽ lại. Mọi `AppError` hoặc lỗi DB trong transaction đều dẫn tới `ROLLBACK` và không lưu replay.

### 4.1. `SD-01` — Mở bàn & Gọi món (`UC-01`, `UC-02` · `API-01..05`)

```mermaid
sequenceDiagram
  autonumber
  actor W as WAITER
  participant FE as Frontend M-01, M-02, M-03
  participant API as Express Routes
  participant SVC as TablesService, OrderingService
  participant R as Repository
  participant PG as PostgreSQL

  FE->>API: GET /tables (API-01, polling 3 giây)
  API->>SVC: listTables()
  SVC->>R: withReadSnapshot, findTablesWithActiveSessions
  R->>PG: SELECT trong REPEATABLE READ, READ ONLY
  API-->>FE: 200 TableDto[]

  W->>FE: Chọn bàn AVAILABLE, nhập số khách
  FE->>API: POST /tables/:tableId/dining-sessions (API-02)
  API->>SVC: openSession(tableId, body)
  SVC->>R: findTableById
  alt Không có bàn
    API-->>FE: 404 TABLE_NOT_FOUND
  else Có bàn
    SVC->>R: insertDiningSession
    R->>PG: INSERT dining_sessions
    alt 23505 trên dining_sessions_one_active_per_table_idx
      API-->>FE: 409 SESSION_ALREADY_ACTIVE
    else Thành công
      API-->>FE: 201 DiningSessionDto (OPEN)
    end
  end

  FE->>API: GET /dining-sessions/:sessionId (API-05), GET /menu-items (API-03)
  API-->>FE: 200 SessionDetailDto, 200 MenuItemDto[]
  W->>FE: Xác nhận giỏ hàng
  FE->>FE: Lưu key và payload cố định vào sessionStorage
  FE->>API: POST /dining-sessions/:sessionId/orders (API-04)
  API->>SVC: createOrder(sessionId, body, idempotencyKey)
  SVC->>PG: BEGIN, SELECT dining_sessions FOR UPDATE (withSessionLock)
  SVC->>R: findReplay → findIdempotencyRecord
  alt Trùng key, trùng hash
    API-->>FE: 201 với body đã lưu (replay)
  else Trùng key, khác hash
    API-->>FE: 409 IDEMPOTENCY_KEY_CONFLICT
  else Key mới
    SVC->>R: findMenuItemsByIds, sumHistoricalLineValue, findMaxRoundNumber
    alt Vi phạm guard, lấy lỗi đầu tiên
      SVC->>PG: ROLLBACK
      API-->>FE: 404 SESSION_NOT_FOUND → 404 MENU_ITEM_NOT_FOUND → 409 SESSION_NOT_OPEN → 409 MENU_ITEM_UNAVAILABLE → 400 VALIDATION_ERROR
    else Hợp lệ
      SVC->>R: insertOrder, insertOrderItems, saveReplay
      R->>PG: INSERT orders, order_items, idempotency_keys
      SVC->>PG: COMMIT
      API-->>FE: 201 OrderDto
    end
  end
  opt Mất phản hồi hoặc 5xx
    FE->>API: Gửi lại đúng key và payload cũ
  end
```

### 4.2. `SD-02` — Chế biến, Hủy món & Phục vụ (`UC-03`, `UC-04`, `UC-05` · `API-05..07`)

```mermaid
sequenceDiagram
  autonumber
  actor M as MANAGER (D-02)
  actor W as WAITER (M-02)
  participant FE as Frontend D-02, M-02
  participant API as Express Routes
  participant SVC as ServiceModuleService
  participant R as RepositoryCommon
  participant PG as PostgreSQL

  FE->>API: GET /order-items (API-06, polling 3 giây)
  API->>SVC: listKitchenItems(statuses)
  SVC->>R: findKitchenItems
  API-->>FE: 200 KitchenItemDto[] (orderedAt ASC, id ASC)

  alt UC-04
    M->>FE: Bắt đầu, Hoàn tất hoặc Báo hết kèm lý do
  else UC-03, UC-05
    W->>FE: Hủy món hoặc Xác nhận đã phục vụ
  end
  FE->>API: PATCH /order-items/:itemId/status (API-07)
  API->>SVC: updateOrderItemStatus(itemId, role, body)
  SVC->>R: findItemById, ngoài transaction, chỉ để biết sessionId
  alt Không có món
    API-->>FE: 404 ORDER_ITEM_NOT_FOUND
  else Có món
    SVC->>PG: BEGIN, SELECT dining_sessions FOR UPDATE (withSessionLock)
    SVC->>R: lockItem
    R->>PG: SELECT order_items FOR UPDATE, đọc lại trạng thái
    alt Vi phạm guard, lấy lỗi đầu tiên
      SVC->>PG: ROLLBACK
      API-->>FE: 409 SESSION_NOT_OPEN → 409 INVALID_STATUS_TRANSITION → 403 FORBIDDEN_ROLE
    else Hợp lệ
      SVC->>R: updateItemStatus, findItemById
      R->>PG: UPDATE order_items, không đổi menu_items.is_available
      SVC->>PG: COMMIT
      API-->>FE: 200 OrderItemDto
    end
  end
  FE->>API: GET /dining-sessions/:sessionId (API-05, polling 3 giây)
  API-->>FE: 200 SessionDetailDto với trạng thái món mới
```

### 4.3. `SD-03` — Yêu cầu hóa đơn & Thanh toán (`UC-06`, `UC-07` · `API-05, 08, 09, 10`)

```mermaid
sequenceDiagram
  autonumber
  actor U as WAITER hoặc MANAGER
  actor M as MANAGER (D-03)
  participant FE as Frontend M-02, D-03
  participant API as Express Routes
  participant SVC as BillingService
  participant R as Repository
  participant PG as PostgreSQL

  U->>FE: Xem phiếu tính tiền
  FE->>API: GET /dining-sessions/:sessionId/bill (API-09)
  API->>SVC: getBill(sessionId)
  SVC->>R: withReadSnapshot, findSessionWithTable, findItemsBySession
  alt Không có phiên
    API-->>FE: 404 SESSION_NOT_FOUND
    FE-->>U: Thông báo không tìm thấy phiên
  else Có phiên
    API-->>FE: 200 BillDto (chỉ SERVED billable, kể cả giá 0đ)
    FE-->>U: Hiển thị hóa đơn tạm tính
  end

  U->>FE: Yêu cầu hóa đơn
  FE->>API: POST /dining-sessions/:sessionId/bill-request (API-08)
  API->>SVC: requestBill(sessionId)
  SVC->>PG: BEGIN, SELECT dining_sessions FOR UPDATE (withSessionLock)
  SVC->>R: findItemsBySession
  alt Vi phạm guard, lấy lỗi đầu tiên
    SVC->>PG: ROLLBACK
    API-->>FE: 404 SESSION_NOT_FOUND → 409 SESSION_NOT_OPEN → 409 ITEMS_NOT_SERVED → 409 SESSION_EMPTY
    FE-->>U: Hiển thị lỗi nghiệp vụ
  else Hợp lệ
    SVC->>R: updateSessionStatus(BILL_REQUESTED)
    SVC->>PG: COMMIT
    API-->>FE: 200 DiningSessionDto (BILL_REQUESTED)
    FE-->>U: Cập nhật trạng thái BILLING
  end

  M->>FE: Chọn CASH/TRANSFER, xác nhận thanh toán
  FE->>FE: Lưu key & payload (sessionStorage)
  FE->>API: POST /dining-sessions/:sessionId/payments (API-10, Idempotency-Key)
  API->>SVC: pay(sessionId, body, idempotencyKey)
  SVC->>PG: BEGIN, SELECT dining_sessions FOR UPDATE (withSessionLock)
  SVC->>R: findReplay → findIdempotencyRecord
  alt Trùng key, trùng hash
    API-->>FE: 201 với body đã lưu, kể cả khi phiên CLOSED
    FE-->>M: Xóa intent, hiển thị kết quả replay
  else Trùng key, khác hash
    API-->>FE: 409 IDEMPOTENCY_KEY_CONFLICT
    FE-->>M: Báo xung đột Idempotency-Key
  else Key mới
    SVC->>R: findPaymentBySession, findItemsBySession
    alt Vi phạm guard, lấy lỗi đầu tiên
      SVC->>PG: ROLLBACK
      API-->>FE: 404 SESSION_NOT_FOUND → 409 PAYMENT_ALREADY_EXISTS → 409 SESSION_NOT_BILL_REQUESTED → 409 ITEMS_NOT_SERVED → 409 SESSION_EMPTY
      FE-->>M: Hiển thị lỗi nghiệp vụ
    else Hợp lệ
      SVC->>SVC: calcGrandTotal, chỉ cộng dòng SERVED
      SVC->>R: insertPayment, updateSessionStatus(CLOSED), saveReplay
      R->>PG: INSERT payments, UPDATE dining_sessions, INSERT idempotency_keys
      SVC->>PG: COMMIT
      API-->>FE: 201 payment và session (CLOSED)
      FE-->>M: Xóa intent, đóng phiên & trả bàn AVAILABLE
    end
  end
  opt Mất phản hồi hoặc 5xx
    FE->>API: Gửi lại đúng Idempotency-Key và payload cũ
  end
```

### 4.4. `SD-04` — Đóng phiên không thanh toán (`UC-06a` · M5 · `API-11`)

```mermaid
sequenceDiagram
  autonumber
  actor U as WAITER hoặc MANAGER
  participant FE as Frontend M-02, D-03
  participant API as Express Routes
  participant SVC as BillingService
  participant R as Repository
  participant PG as PostgreSQL

  U->>FE: Chọn Đóng bàn không thanh toán
  FE->>API: POST /dining-sessions/:sessionId/close-empty (API-11)
  API->>SVC: closeEmpty(sessionId)
  SVC->>PG: BEGIN, SELECT dining_sessions FOR UPDATE (withSessionLock)
  SVC->>R: findItemsBySession
  alt Vi phạm guard, lấy lỗi đầu tiên
    SVC->>PG: ROLLBACK
    API-->>FE: 404 SESSION_NOT_FOUND → 409 SESSION_NOT_OPEN → 409 ITEMS_NOT_SERVED → 409 SESSION_NOT_EMPTY
    FE-->>U: Hiển thị lỗi nghiệp vụ
  else OPEN, pending = 0, served = 0 (kể cả món 0đ)
    SVC->>R: updateSessionStatus(CLOSED, closedAt)
    SVC->>PG: COMMIT, giữ lịch sử, không tạo Payment
    API-->>FE: 200 DiningSessionDto (CLOSED)
    FE-->>U: Cập nhật bàn về AVAILABLE
  end
```

---

## 5. Deployment Diagram (`TECH-06`)

```mermaid
flowchart LR
  subgraph PHONE["Điện thoại · WAITER"]
    B1["Trình duyệt /m/*"]
  end
  subgraph LAPTOP["Laptop · cùng Wi-Fi"]
    B2["Trình duyệt /admin/* · MANAGER"]
    VITE["Vite dev server :5173, proxy /api"]
    API["Express API :3000"]
    PG[("PostgreSQL 16 :5432")]
    VITE --> API --> PG
  end
  B1 -->|"HTTP qua IP laptop"| VITE
  B2 -->|"HTTP localhost"| VITE
```

---

## 6. Mapping SD → Class → API → Repository

| SD | UC | API | Phương thức service | Repository | Transaction |
|---|---|---|---|---|---|
| SD-01 | UC-01 | API-01 | `TablesService.listTables` | `findTablesWithActiveSessions` | Snapshot chỉ đọc |
| SD-01 | UC-01 | API-02 | `TablesService.openSession` | `findTableById`, `insertDiningSession` | Một câu `INSERT`, partial unique index |
| SD-01 | UC-02 | API-03 | `OrderingService.listMenuItems` | `findAllMenuItems` | Một câu `SELECT` |
| SD-01 | UC-02 | API-04 | `OrderingService.createOrder` | `findMenuItemsByIds`, `sumHistoricalLineValue`, `findMaxRoundNumber`, `insertOrder`, `insertOrderItems`, `findItemsByOrder` + replay | Khóa phiên |
| SD-01, 02, 03 | UC-01, 05, 06 | API-05 | `TablesService.getSessionDetail` | `findSessionWithTable`, `findOrdersBySession`, `findItemsBySession`, `findPaymentBySession` | Snapshot chỉ đọc |
| SD-02 | UC-04 | API-06 | `ServiceModuleService.listKitchenItems` | `findKitchenItems` | Một câu `SELECT` |
| SD-02 | UC-03, 04, 05 | API-07 | `ServiceModuleService.updateOrderItemStatus` | `findItemById`, `lockItem`, `updateItemStatus` | Khóa phiên rồi khóa dòng món |
| SD-03 | UC-06 | API-08 | `BillingService.requestBill` | `findItemsBySession`, `updateSessionStatus` | Khóa phiên |
| SD-03 | UC-06, 07 | API-09 | `BillingService.getBill` | `findSessionWithTable`, `findItemsBySession` | Snapshot chỉ đọc |
| SD-03 | UC-07 | API-10 | `BillingService.pay` | `findPaymentBySession`, `findItemsBySession`, `insertPayment`, `updateSessionStatus` + replay | Khóa phiên |
| SD-04 | UC-06a | API-11 | `BillingService.closeEmpty` | `findItemsBySession`, `updateSessionStatus` | Khóa phiên |

"+ replay" là `findIdempotencyRecord` và `insertIdempotencyRecord`, gọi qua `shared/idempotent.ts`.
