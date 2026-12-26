# Thiết kế Phần mềm & Bộ sơ đồ UML Đồng bộ — PT-TKHT (v2.0)

- **Chủ sở hữu kỹ thuật:** TV3 — Huy (đồng rà soát TV1 — An & TV4 — Việt)
- **Nguồn chuẩn:** [CONTRACT.md](../../CONTRACT.md) (`v2.1` + `CR-01..06`), [W4_Implementation_Baseline_v1.md](../W4_Implementation_Baseline_v1.md) (`v1.1`)
- **Mốc đồng bộ mã nguồn:** `main` `1b450f4` + PR #14 (`feature/integration-fe-be` `19ccd3e`) + PR #13 (`feature/TV2-ui-4uc` `cd43cca`)
- **Ghi chú thay thế:** Thay thế các sơ đồ scaffold cũ trên nhánh lịch sử `feature/TV3-04-sequence-architecture` (`d2ffcae`, vốn mô tả `501 NOT_IMPLEMENTED` / chưa có `withSessionLock` & `withReadSnapshot`). Không đưa mã mock cũ trở lại `main`.

---

## 1. Component & Modular Monolith Diagram

```mermaid
flowchart LR
  subgraph FE["Frontend SPA (React 18 + Vite 5 + TS · 1 App, 6 Routes)"]
    M["Mobile WAITER\nM-01 /m/tables\nM-02 /m/sessions/:id\nM-03 /m/sessions/:id/order"]
    D["Desktop MANAGER\nD-01 /admin/tables\nD-02 /admin/kitchen\nD-03 /admin/sessions/:id"]
    HOOKS["Shared Hooks & API Client\nusePolling (3s, seq guard)\nuseIdempotentAction (scope, sessionStorage, discardConfirmed)\nhttp.ts (CR-06 errorCategory)"]
    M --> HOOKS
    D --> HOOKS
  end

  subgraph BE["Backend Modular Monolith (Express 4 + TS + Zod · /api/v1)"]
    MW["HTTP Middleware\nreadRole (X-Role) · requireIdempotencyKey\nerrorHandler (CR-06: 404/500/503)"]
    MODS["4 Business Modules\ntables (API-01,02,05)\nordering (API-03,04)\nservice (API-06,07)\nbilling (API-08,09,10,11)"]
    SHARED["Shared Core\nidempotent.ts (WireResponse, SHA-256)\nrepository-common.ts · mappers.ts"]
    TX["DB Transaction Layer\nwithSessionLock (FOR UPDATE)\nwithReadSnapshot (REPEATABLE READ READ ONLY)"]
    MW --> MODS --> SHARED --> TX
  end

  PG[("PostgreSQL 16 + Drizzle ORM\n6 Core Tables + idempotency_keys\n25 DB Constraints")]

  HOOKS -->|"REST JSON + X-Role + Idempotency-Key"| MW
  TX --> PG
```

---

## 2. State Machine Diagrams

### 2.1. `DiningSession` & Trạng thái dẫn xuất `Table.displayStatus`

```mermaid
stateDiagram-v2
  [*] --> OPEN: API-02 (WAITER)\n[Table.displayStatus = OCCUPIED]
  OPEN --> BILL_REQUESTED: API-08 (WAITER / MANAGER)\n[pendingCount=0, servedCount>0]\n[Table.displayStatus = BILLING]
  BILL_REQUESTED --> CLOSED: API-10 (MANAGER, Idempotency-Key)\n[Payment PAID + closed_at atomic]\n[Table.displayStatus = AVAILABLE]
  OPEN --> CLOSED: API-11 (WAITER / MANAGER)\n[pendingCount=0, servedCount=0, no Payment]\n[Table.displayStatus = AVAILABLE]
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

## 3. Class Diagram (Đồng bộ Service · Repository · Shared · DTO)

```mermaid
classDiagram
  class Services {
    +tables: TablesService
    +ordering: OrderingService
    +service: ServiceModuleService
    +billing: BillingService
  }
  class TablesService {
    +listTables() Promise~TableDto[]~
    +openSession(tableId, body) Promise~DiningSessionDto~
    +getSessionDetail(sessionId) Promise~SessionDetailDto~
  }
  class OrderingService {
    +listMenuItems() Promise~MenuItemDto[]~
    +createOrder(sessionId, key, body) Promise~WireResponse~OrderDto~~
  }
  class ServiceModuleService {
    +listKitchenItems(statuses) Promise~KitchenItemDto[]~
    +updateOrderItemStatus(itemId, role, body) Promise~OrderItemDto~
  }
  class BillingService {
    +requestBill(sessionId) Promise~DiningSessionDto~
    +getBill(sessionId) Promise~BillDto~
    +pay(sessionId, key, body) Promise~WireResponse~PaymentResult~~
    +closeEmpty(sessionId) Promise~DiningSessionDto~
  }
  class DbTransactionHelpers {
    +withSessionLock(sessionId, fn) Promise~T~
    +withReadSnapshot(fn) Promise~T~
  }
  class IdempotentHelper {
    +idempotencyScope(route, sessionId, key, payload) IdempotencyScope
    +findReplay(tx, scope) Promise~WireResponse~T~ | undefined~
    +saveReplay(tx, scope, data) Promise~WireResponse~T~~
  }
  class Repositories {
    +tables/repository.ts
    +ordering/repository.ts
    +billing/repository.ts
    +shared/repository-common.ts
  }

  Services --> TablesService
  Services --> OrderingService
  Services --> ServiceModuleService
  Services --> BillingService
  TablesService --> DbTransactionHelpers
  OrderingService --> DbTransactionHelpers
  ServiceModuleService --> DbTransactionHelpers
  BillingService --> DbTransactionHelpers
  OrderingService --> IdempotentHelper
  BillingService --> IdempotentHelper
  TablesService --> Repositories
  OrderingService --> Repositories
  ServiceModuleService --> Repositories
  BillingService --> Repositories
```

---

## 4. Sequence Diagrams (`SD-01` .. `SD-04` — Giữ nguyên mã Master Baseline)

### 4.1. `SD-01` — Mở bàn & Gọi món (`UC-01`, `UC-02` · `API-01..05`)

```mermaid
sequenceDiagram
  autonumber
  actor W as WAITER (M-01/M-03)
  participant FE as Frontend (hooks.ts)
  participant API as Express Routes + Zod
  participant SVC as Tables/Ordering Service
  participant PG as PostgreSQL 16

  W->>FE: Mở bàn AVAILABLE (guestCount, note)
  FE->>API: POST /api/v1/tables/:id/dining-sessions (X-Role: WAITER)
  API->>SVC: openSession(tableId, body)
  SVC->>PG: INSERT dining_sessions (partial unique index WHERE status<>CLOSED)
  alt Trùng phiên active (23505)
    PG-->>SVC: unique_violation
    SVC-->>FE: 409 SESSION_ALREADY_ACTIVE
  else Thành công
    PG-->>SVC: DiningSession (OPEN)
    SVC-->>FE: 201 { data: DiningSessionDto }
  end

  W->>FE: Gửi giỏ hàng (1..30 dòng)
  FE->>FE: useIdempotentAction chụp snapshot (key, payload) vào sessionStorage
  FE->>API: POST /api/v1/dining-sessions/:id/orders (Idempotency-Key)
  API->>SVC: createOrder(sessionId, key, body)
  SVC->>PG: BEGIN TX + SELECT dining_sessions FOR UPDATE
  SVC->>PG: findReplay(tx, route, sessionId, key)
  alt Trùng key + trùng hash
    PG-->>SVC: WireResponse (201, { data })
    SVC-->>FE: 201 Replay (không bọc đôi)
  else Trùng key + khác hash
    SVC-->>FE: 409 IDEMPOTENCY_KEY_CONFLICT
  else Ý định mới hợp lệ (OPEN, available, không overflow INT32)
    SVC->>PG: INSERT orders + order_items (unit_price_snapshot) + idempotency_keys
    PG-->>SVC: COMMIT (lỗi bất kỳ bước nào → ROLLBACK)
    SVC-->>FE: 201 { data: OrderDto }
  end
```

### 4.2. `SD-02` — Chế biến, Hủy món & Phục vụ (`UC-03`, `UC-04`, `UC-05` · `API-05..07`)

```mermaid
sequenceDiagram
  autonumber
  actor M as MANAGER (D-02)
  actor W as WAITER (M-02)
  participant API as Express Routes + Zod
  participant SVC as ServiceModuleService
  participant PG as PostgreSQL 16

  M->>API: GET /api/v1/order-items (X-Role: MANAGER)
  API->>PG: SELECT NEW/PREPARING/READY ORDER BY orderedAt ASC, id ASC
  PG-->>M: 200 { data: KitchenItemDto[] }

  M->>API: PATCH /api/v1/order-items/:id/status { status: PREPARING|READY|REJECTED, rejectReason? }
  API->>SVC: updateOrderItemStatus(itemId, MANAGER, body)
  SVC->>PG: BEGIN TX + LOCK dining_sessions FOR UPDATE + LOCK order_items FOR UPDATE
  alt Guard vi phạm (not OPEN / invalid transition / forbidden role)
    SVC-->>M: 409 SESSION_NOT_OPEN / INVALID_STATUS_TRANSITION hoặc 403 FORBIDDEN_ROLE
  else Hợp lệ
    SVC->>PG: UPDATE order_items (không đổi menu_items.is_available) + COMMIT
    SVC-->>M: 200 { data: OrderItemDto }
  end

  W->>API: GET /api/v1/dining-sessions/:id (withReadSnapshot REPEATABLE READ)
  API-->>W: 200 { data: SessionDetailDto }
  W->>API: PATCH /api/v1/order-items/:id/status { status: SERVED | CANCELLED }
  API->>SVC: updateOrderItemStatus(itemId, WAITER, body)
  SVC->>PG: LOCK dining_sessions + order_items → UPDATE → COMMIT
  SVC-->>W: 200 { data: OrderItemDto }
```

### 4.3. `SD-03` — Yêu cầu hóa đơn & Thanh toán (`UC-06`, `UC-07` · `API-05, 08, 09, 10`)

```mermaid
sequenceDiagram
  autonumber
  actor REQ as WAITER / MANAGER (M-02/D-03)
  actor M as MANAGER (D-03)
  participant API as Express Routes + Zod
  participant SVC as BillingService
  participant PG as PostgreSQL 16

  REQ->>API: GET /api/v1/dining-sessions/:id/bill
  API->>PG: withReadSnapshot (REPEATABLE READ READ ONLY)
  PG-->>REQ: 200 { data: BillDto (chỉ SERVED billable, discount=0, vat=0) }

  REQ->>API: POST /api/v1/dining-sessions/:id/bill-request
  API->>SVC: requestBill(sessionId)
  SVC->>PG: withSessionLock (OPEN, pending=0, served>0 kể cả 0đ) → UPDATE BILL_REQUESTED
  PG-->>REQ: 200 { data: DiningSessionDto }

  M->>API: POST /api/v1/dining-sessions/:id/payments (Idempotency-Key, method: CASH|TRANSFER)
  API->>SVC: pay(sessionId, key, body)
  SVC->>PG: withSessionLock → findReplay → check no Payment, BILL_REQUESTED, pending=0, served>0
  alt Replay hợp lệ
    PG-->>M: 201 WireResponse cũ (kể cả khi CLOSED)
  else Thanh toán mới
    SVC->>PG: Tính SUM(SERVED) → INSERT payments(PAID) + UPDATE session CLOSED + INSERT idempotency_keys → COMMIT
    PG-->>M: 201 { data: { payment, session } }
  end
```

### 4.4. `SD-04` — Đóng phiên không thanh toán (`UC-06a` · M5 · `API-11`)

```mermaid
sequenceDiagram
  autonumber
  actor U as WAITER / MANAGER (M-02/D-03)
  participant API as Express Routes
  participant SVC as BillingService
  participant PG as PostgreSQL 16

  U->>API: POST /api/v1/dining-sessions/:id/close-empty
  API->>SVC: closeEmpty(sessionId)
  SVC->>PG: withSessionLock (FOR UPDATE)
  alt Không OPEN / còn pending / có SERVED (kể cả 0đ)
    SVC-->>U: 409 SESSION_NOT_OPEN / ITEMS_NOT_SERVED / SESSION_NOT_EMPTY
  else OPEN & pending=0 & served=0
    SVC->>PG: UPDATE dining_sessions SET status=CLOSED, closed_at=now() (không tạo Payment, giữ lịch sử)
    PG-->>U: 200 { data: DiningSessionDto }
  end
```
