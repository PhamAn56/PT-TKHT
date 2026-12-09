# W3 · TV3-05 — Architecture & Integration Map v1

| Mục | Giá trị |
|---|---|
| Owner | TV3 — Phạm Quốc Huy |
| Phiên bản | v1 · 09/12/2026 |
| Baseline | [`CONTRACT.md`](../../../CONTRACT.md) v2.1 · Master Baseline A.4–A.8, C.3, E.2 |
| Đối chiếu code | `main` @ `e9c695d` |
| Reviewer | TV1 · TV4 |
| Sơ đồ liên quan | [Component Diagram](../../week-02/TV3/W2_TV3_Component_Diagram_v1.md) · [State Diagrams](../../week-02/TV3/W2_TV3_State_Diagram_v1.md) · [Sequence SD-01..04](./W3_TV3_Sequence_Diagrams_v1.md) |

## 1. Kiến trúc tổng thể

**Modular Monolith:** 1 ứng dụng Frontend, 1 ứng dụng Backend, 1 PostgreSQL dùng chung, chia đúng 4 module nghiệp vụ `tables`, `ordering`, `service`, `billing` (CONTRACT §3). Module là ranh giới sở hữu logic, **không** phải microservice.

| Tầng | Công nghệ (TECH-01) | Vị trí trong repo |
|---|---|---|
| Frontend SPA | React 18 + Vite 5 + TypeScript + React Router 6 | `frontend/src/{App.tsx, modules/*, shared/*}` |
| API client | `fetch` + hook polling/idempotency | `frontend/src/shared/api/` |
| Backend API | Node.js + Express 4 + TypeScript + Zod | `backend/src/{app.ts, shared/*, modules/*/routes.ts}` |
| Business service | Interface `*Service` theo module | `backend/src/modules/*/routes.ts`, `backend/src/shared/services.ts` |
| Data access | Drizzle ORM (TV4, chưa có trên `main`) | `backend/src/db/` |
| Database | PostgreSQL 16 | máy demo |

## 2. Triển khai demo 2 thiết bị (TECH-06)

![Deployment](./W3_TV3_Deployment.svg)

```mermaid
flowchart LR
    classDef dev fill:#eef4ff,stroke:#3b6fd8,color:#111
    classDef db fill:#e9f7ee,stroke:#2f8f4e,color:#111
    classDef mock fill:#f4f4f4,stroke:#999,color:#555,stroke-dasharray: 4 3

    subgraph PHONE["«device» Điện thoại — WAITER"]
        B1["Trình duyệt Mobile<br/>http://IP-laptop:5173/m/*"]:::dev
    end
    subgraph LAPTOP["«device» Laptop demo — cùng Wi-Fi"]
        B2["Trình duyệt Desktop — MANAGER<br/>http://localhost:5173/admin/*"]:::dev
        VITE["«process» Vite dev server :5173<br/>host 0.0.0.0 · proxy /api → :3000"]:::dev
        API["«process» Express API :3000<br/>listen 0.0.0.0 · /api/v1 · /health"]:::dev
        PG[("«process» PostgreSQL 16 :5432<br/>DATABASE_URL")]:::db
    end
    B1 -->|"HTTP · tải SPA + gọi /api/v1/* (polling 3 s)"| VITE
    B2 -->|"HTTP"| VITE
    VITE -->|"proxy /api/*"| API
    API -->|"TCP · pg driver · transaction"| PG

    subgraph DEV["Chỉ dùng khi phát triển UI (không dùng cho demo 2 thiết bị)"]
        MK["MockServer in-memory<br/>VITE_USE_MOCK=true · dữ liệu riêng từng tab"]:::mock
    end
    B2 -.-> MK
```

**Vì sao demo phải chạy BE + DB thật:** MockServer nằm trong tab trình duyệt, nên điện thoại và laptop có dữ liệu riêng, không đồng bộ. Đồng bộ 2 thiết bị chỉ có khi cả hai cùng gọi một Express API đọc/ghi một PostgreSQL.

## 3. Cấu hình môi trường

| Biến | Nơi dùng | Giá trị mặc định | Ghi chú |
|---|---|---|---|
| `VITE_API_BASE_URL` | `frontend/.env*` → `shared/api/http.ts` | `/api/v1` | Giữ đường dẫn tương đối để đi qua proxy Vite (không lộ IP vào code) |
| `VITE_USE_MOCK` | `frontend/.env.mock` | `false` | `npm run dev:mock` bật mock, **không** dùng khi demo |
| `PORT` | `backend/.env` → `server.ts` | `3000` | Phải khớp `server.proxy['/api']` trong `vite.config.ts` |
| `DATABASE_URL` | `backend/.env` → `db/` (TV4) | — | Chưa có trên `main`, TV4 bổ sung vào `.env.example` khi có Data Access. Không commit `.env` |

## 4. Hợp đồng HTTP (tóm tắt từ CONTRACT §9–§14)

| Hạng mục | Quy ước | Thành phần thực thi |
|---|---|---|
| Header | `X-Role: WAITER \| MANAGER` (mọi request) · `Idempotency-Key` (API-04, API-10) · `Content-Type: application/json` | FE: `shared/api/http.ts`, `session.ts` · BE: `readRole`, `requireIdempotencyKey` |
| Response | Thành công `{ data }` · Lỗi `{ error: { code, message } }` | BE: `errorHandler` · FE: `ApiError` |
| Thứ tự kiểm lỗi | role → quyền endpoint → key → validate → replay/conflict → 404 → guard 409 | Bước 1–4: middleware; bước 5–7: service (sau khi khóa phiên) |
| Idempotency | Khóa `(route, sessionId, key)`, SHA-256 payload chuẩn hóa sau Zod, chỉ lưu kết quả thành công | `shared/idempotency.ts` + bảng `idempotency_keys` |
| Thời gian / tiền | ISO 8601 `+07:00` · VND nguyên, BE tự tính | `shared/contract.ts` (`calcGrandTotal`, `lineTotal`) |

## 5. Integration Map — màn hình ↔ API ↔ service ↔ dữ liệu

| Màn hình (route · role) | Poll (TECH-03) | Thao tác ghi | Module · method service | Bảng đọc / ghi | Transaction · lock · idempotency |
|---|---|---|---|---|---|
| M-01 `/m/tables` · WAITER | API-01 | API-02 mở bàn | tables · `listTables`, `openSession` | R: tables, dining_sessions, orders, order_items · W: dining_sessions | INSERT đơn lẻ · partial unique → `23505` → 409 |
| D-01 `/admin/tables` · MANAGER | API-01 | — (không mở bàn) | tables · `listTables` | R: như trên | — |
| M-02 `/m/sessions/:id` · WAITER | API-05 (+ API-09 khi xem bill) | API-07 (`CANCELLED`, `SERVED`) · API-08 · API-11 | service · `updateOrderItemStatus` · billing · `requestBill`, `closeEmpty`, `getBill` · tables · `getSessionDetail` | W: order_items, dining_sessions | Tx + `FOR UPDATE` dining_sessions (API-07/08/11) |
| M-03 `/m/sessions/:id/order` · WAITER | — (đọc API-03 khi mở) | API-04 gọi món | ordering · `listMenuItems`, `createOrder` | R: menu_items · W: orders, order_items, idempotency_keys | Tx + lock phiên + replay sau lock · `Idempotency-Key` |
| D-02 `/admin/kitchen` · MANAGER | API-06 | API-07 (`PREPARING`, `READY`, `REJECTED`) | service · `listKitchenItems`, `updateOrderItemStatus` | W: order_items | Tx + lock phiên → lock dòng món |
| D-03 `/admin/sessions/:id` · MANAGER | API-05 + API-09 | API-08 · API-10 · API-11 | billing · `requestBill`, `pay`, `closeEmpty`, `getBill` | W: dining_sessions, payments, idempotency_keys | API-10: Payment + CLOSED + idempotency **nguyên tử** · `Idempotency-Key` |

**Quy tắc đồng bộ phía FE (§16):** poll 3 000 ms khi `!document.hidden`, dừng khi tab ẩn, gọi lại ngay khi tab hiện lại và **ngay sau mỗi mutation**. Nút thao tác bật/tắt theo flag BE (`summary.canRequestBill`, `summary.canCloseEmpty`, `nextStatusesFor`), không tự suy từ `orders.length` hay `grandTotal`.

## 6. Một nguồn duy nhất cho contract/DTO

```text
frontend/src/shared/contract.ts  ≡  backend/src/shared/contract.ts   (enum, transition, guard, error catalog, công thức tiền)
frontend/src/shared/dto.ts       ≡  backend/src/shared/dto.ts        (DTO request/response)
                └──── node scripts/check-contract.mjs (bắt buộc trước PR) ────┘
```

Thay đổi một trong hai file phải sửa cả hai bản, cập nhật `CONTRACT.md` và `CHANGELOG.md`, có review TV1 (nghiệp vụ) và TV3/TV4 (kỹ thuật).

## 7. Hiện trạng tích hợp (trung thực theo `main` @ `e9c695d`)

| Thành phần | Trạng thái | Bằng chứng |
|---|---|---|
| 6 route FE + API client + polling + idempotency hook | Có, chạy được với mock | `frontend/src/App.tsx`, `shared/api/*` |
| MockServer theo v2.1 | Có (chỉ phát triển UI) | `frontend/src/mock/mockServer.ts` |
| Express app, middleware thứ tự lỗi bước 1–4, 4 module router, Zod | Có | `backend/src/app.ts`, `shared/http.ts`, `modules/*/routes.ts` |
| Business services | **Chưa** — `notImplementedServices` trả `501 NOT_IMPLEMENTED` | `backend/src/shared/services.ts` |
| Data Access (Drizzle schema, migration, seed, transaction helper) | **Chưa** trên `main` — việc của TV4 (TV4-04/05) | `backend/src/db/README.md` |
| Demo 2 thiết bị với dữ liệu thật | **Chưa thể chạy** cho tới khi có 2 dòng trên | — |

Kết quả lệnh kiểm tra trên nhánh này được ghi ở mô tả Pull Request (chỉ ghi lệnh đã thực sự chạy).

## 8. Kế hoạch tích hợp W3 → W4

| Bước | Việc | Owner | Điều kiện xong |
|---|---|---|---|
| 1 | Chốt schema Drizzle + migration + seed theo §8 | TV4 (TV3 review) | `npm run typecheck`/`test` xanh, migration chạy trên PostgreSQL 16 sạch |
| 2 | Transaction helper: `BEGIN` → `SELECT … FOR UPDATE` dining_sessions → re-check → `COMMIT/ROLLBACK` | TV4 (TV3 review) | Dùng chung cho API-04/07/08/10/11 |
| 3 | Hiện thực service theo module, thay dần `notImplementedServices` | TV4 | Từng module qua test HTTP + DB |
| 4 | Chạy bộ test hợp đồng trên BE thật (cùng kịch bản với mock) | TV3 + TV5 | Kết quả mock và BE thật trùng nhau |
| 5 | Test tranh chấp: mở trùng bàn, gọi thêm song song, thanh toán trùng, retry cùng key | TV5 (TV3 hỗ trợ) | Chạy trên PostgreSQL thật, ghi kết quả thực tế |
| 6 | Demo 2 thiết bị qua Wi-Fi, đo độ trễ đồng bộ thực tế | Cả nhóm | Luồng UC-01 → UC-07 và UC-06a chạy hết |

## 9. Rủi ro tích hợp

| Rủi ro | Ảnh hưởng | Giảm thiểu |
|---|---|---|
| Lệch `contract.ts` / `dto.ts` giữa FE và BE | FE hiểu sai dữ liệu | `check-contract.mjs` bắt buộc trong PR |
| Kiểm replay hoặc guard **trước** khi khóa phiên | Race tạo Order/Payment trùng | Theo SD-01/SD-03: khóa trước, kiểm sau |
| Khóa bảng theo thứ tự khác nhau | Deadlock | Luôn khóa `dining_sessions` trước bảng khác (§15) |
| FE đổi `Idempotency-Key` khi retry sau timeout | Gọi món / thu tiền 2 lần | `useIdempotentAction` giữ key + payload tới khi xác nhận kết quả |
| Demo nhầm sang mock | 2 thiết bị không đồng bộ | Kiểm `VITE_USE_MOCK=false` và `/health` của API trước demo |
| Firewall laptop chặn cổng 5173 | Điện thoại không vào được | Mở cổng trong mạng riêng, thử trước buổi demo |
