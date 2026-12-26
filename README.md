# Hệ thống Quản lý Nhà hàng Bia hơi — Vận hành bàn & Quy trình chạy bàn

Ứng dụng web phục vụ quy trình vận hành bàn tại nhà hàng bia hơi theo thời gian thực trên hai thiết bị: giao diện **Mobile** cho nhân viên chạy bàn (`WAITER`) và giao diện **Desktop** cho quản lý (`MANAGER`, mô phỏng cả Bếp/Quầy bia và Thu ngân).

> **Tài liệu nguồn chuẩn:** [CONTRACT.md](./CONTRACT.md) · **Kế hoạch triển khai & phạm vi W4+:** [docs/W4_Implementation_Baseline_v1.md](./docs/W4_Implementation_Baseline_v1.md) · **Baseline lịch sử W2–W3:** [docs/W2_W3_TEAM_Master_Baseline_v1.md](./docs/W2_W3_TEAM_Master_Baseline_v1.md) · **Quy trình cộng tác Git:** [CONTRIBUTING.md](./CONTRIBUTING.md) · **Hướng dẫn Coding Agent:** [AGENTS.md](./AGENTS.md) · **Lịch sử thay đổi:** [CHANGELOG.md](./CHANGELOG.md)

---

## 1. Tính năng sản phẩm & Phạm vi MVP

### Năng lực cốt lõi (7 Use Case chính + UC-06a)
- **Vận hành bàn (`UC-01`):** Theo dõi sơ đồ bàn theo trạng thái dẫn xuất (`AVAILABLE`, `OCCUPIED`, `BILLING`), mở phiên phục vụ cho bàn trống (tối đa 1 phiên đang hoạt động mỗi bàn).
- **Gọi món nhiều lượt (`UC-02`):** Chọn thực đơn theo nhóm (`BEER`, `FOOD`, `DRINK`), gọi món lần đầu và gọi thêm nhiều lượt độc lập; snapshot đơn giá bất biến tại thời điểm tạo đơn; chống ghi trùng bằng `Idempotency-Key`.
- **Chế biến, hủy món & phục vụ (`UC-03`, `UC-04`, `UC-05`):** Quản lý mô phỏng Bếp/Quầy bia chuyển `NEW → PREPARING → READY` hoặc báo hết món (`REJECTED` kèm lý do); chạy bàn hủy dòng `NEW` (`CANCELLED`) hoặc xác nhận đã mang toàn bộ dòng `READY → SERVED`.
- **Thanh toán & đóng bàn (`UC-06`, `UC-06a`, `UC-07`):** Đối soát phiếu tính tiền (chỉ tính các dòng `SERVED`, VND nguyên, `discount = 0`, `vat = 0`), gửi yêu cầu thanh toán, xác nhận thu tiền mặt/chuyển khoản thủ công và đóng bàn nguyên tử, hoặc đóng phiên không thanh toán khi không có món chờ và không có món `SERVED`.

### Ngoài phạm vi MVP
Không bao gồm đăng nhập thật (chỉ chọn tài khoản demo qua header `X-Role`), chuyển/gộp/đặt bàn, quản lý kho/CRUD menu chuyên biệt, giao món từng phần, sửa số lượng sau gửi, mở lại phiên đã `BILL_REQUESTED`, VAT/giảm giá, tách bill/thanh toán từng phần, hoàn tiền, cổng QR tự động và in hóa đơn.

---

## 2. Giao diện ứng dụng

Một ứng dụng Frontend duy nhất chứa 6 màn hình nghiệp vụ chính và trang chọn tài khoản demo (`/`):

| Giao diện | Vai trò | Route | Mục đích |
|---|---|---|---|
| Mobile | `WAITER` | `/m/tables` | Sơ đồ bàn, mở bàn trống, chọn phiên đang hoạt động |
| Mobile | `WAITER` | `/m/sessions/:id` | Chi tiết phiên, hủy `NEW`, xác nhận `SERVED`, yêu cầu thanh toán, đóng không thanh toán |
| Mobile | `WAITER` | `/m/sessions/:id/order` | Chọn thực đơn, giỏ hàng, gửi lượt gọi món mới |
| Desktop | `MANAGER` | `/admin/tables` | Sơ đồ bàn tổng quan, điều hướng sang Bếp hoặc Chi tiết phiên |
| Desktop | `MANAGER` | `/admin/kitchen` | Bảng Bếp/Quầy bia mô phỏng (`NEW → PREPARING → READY` / `REJECTED`) |
| Desktop | `MANAGER` | `/admin/sessions/:id` | Phiếu tính tiền, yêu cầu bill hỗ trợ, xác nhận thanh toán, đóng không thanh toán |

---

## 3. Công nghệ sử dụng

- **Frontend:** React 18, Vite 5, TypeScript, React Router 6, Vitest (chạy được với Mock Server độc lập hoặc gọi Backend REST API).
- **Backend:** Node.js, Express 4, TypeScript, Zod validation, Vitest + Supertest.
- **Database (kiến trúc đích):** PostgreSQL 16 + Drizzle ORM (một cơ sở dữ liệu dùng chung).

---

## 4. Trạng thái triển khai hiện tại (đối chiếu `main` `7d2a2cf`)

| Thành phần | Trạng thái | Chi tiết |
|---|---|---|
| Hợp đồng hệ thống & DTO dùng chung FE/BE | **Đã có & đã kiểm chứng** | `CONTRACT.md` (`v2.1` + `CR-01..06`), `frontend/src/shared/{contract,dto}.ts`, `backend/src/shared/{contract,dto}.ts`, kiểm đồng bộ bằng `node scripts/check-contract.mjs` |
| Frontend 6 màn hình + API client + Polling 3s | **Đang tích hợp UI cuối (G3)** | Đã có bản nền trên `main` và bản UI nâng cấp trên `feature/TV2-ui-4uc` (`771b48c`, chờ đồng bộ 5 file giao nhau & mở PR UI) |
| Mock Server in-memory & bộ test hợp đồng | **Mock / Đã kiểm chứng** | Đã đồng bộ các guard thanh toán, đóng không Payment, món 0 đồng, idempotency conflict; chỉ dùng cho phát triển UI và test đơn luồng (không thay thế BE/DB thật cho demo 2 thiết bị) |
| Backend Business Services + Repository + PostgreSQL 16 (Drizzle ORM) | **Đã tích hợp trên `main`** | PR #7 và PR #10 đã hợp nhất schema/migration/seed (`QA01–QA09`), 25 DB constraints và `createDbServices()` cho cả 4 module khi cấu hình `DATABASE_URL` (`notImplementedServices` `501` chỉ còn là fallback khi thiếu `DATABASE_URL`). Đang bổ sung các ca rollback/concurrency `INT-06`, wire wrapper `INT-02` và read consistency `INT-12` |
| Nghiệm thu cuốn chiếu `M1–M4` & E2E 2 thiết bị Wi-Fi | **Chưa Done (`Not Run`)** | Chờ hợp nhất PR UI (`feature/TV2-ui-4uc`), hoàn thiện QA/RTM (`INT-05`) và chạy E2E thật 2 thiết bị trên cùng Wi-Fi theo [W4_Implementation_Baseline_v1.md](./docs/W4_Implementation_Baseline_v1.md) |

---

## 5. Kiến trúc Modular Monolith (4 Business Modules)

Hệ thống được tổ chức thành một khối triển khai Frontend và một khối triển khai Backend dùng chung một cơ sở dữ liệu PostgreSQL, phân tách rõ 4 ranh giới nghiệp vụ:

1. **`tables`**: Trạng thái bàn dẫn xuất, danh sách bàn, mở phiên phục vụ, truy vấn tổng quan & chi tiết phiên (`API-01`, `API-02`, `API-05`).
2. **`ordering`**: Tra cứu thực đơn, giỏ hàng, gọi món nhiều lượt, snapshot giá, validate & idempotency tạo Order (`API-03`, `API-04`).
3. **`service`**: Mô phỏng Bếp/Quầy bia, chuyển trạng thái chế biến, báo hết món, hủy trước chế biến, xác nhận phục vụ (`API-06`, `API-07`).
4. **`billing`**: Phiếu tính tiền, kiểm tra điều kiện thanh toán, yêu cầu thanh toán, xác nhận thu tiền & đóng phiên nguyên tử, đóng phiên không thanh toán (`API-08`, `API-09`, `API-10`, `API-11`).

```mermaid
flowchart LR
    subgraph Client["Frontend SPA (React + Vite + TS)"]
        M["Mobile UI (/m/*)<br/>WAITER"]
        D["Desktop UI (/admin/*)<br/>MANAGER"]
        FEMods["4 Modules: tables · ordering · service · billing"]
        API["Shared API Client & Polling 3s"]
        MOCK["Isolated Mock Server<br/>(VITE_USE_MOCK=true)"]
        M --> FEMods
        D --> FEMods
        FEMods --> API
        API -.->|Dev UI mode| MOCK
    end

    subgraph Server["Backend Modular Monolith (Express + TS + Zod)"]
        MW["Shared Middleware<br/>X-Role · Idempotency · ErrorHandler"]
        BEMods["4 Module Routers & Services<br/>tables · ordering · service · billing"]
        DBLayer["Repository & Drizzle ORM<br/>withSessionLock (FOR UPDATE)"]
        MW --> BEMods --> DBLayer
    end

    DB[("PostgreSQL 16<br/>6 Core Entities + idempotency_keys")]

    API -->|REST /api/v1| MW
    DBLayer --> DB
```

---

## 6. Cấu trúc thư mục thực tế

```text
PT-TKHT/
├── .github/
│   ├── workflows/ci.yml         # PR Quality Checks (4 jobs + Merge Gate)
│   └── pull_request_template.md
├── frontend/
│   ├── src/
│   │   ├── modules/
│   │   │   ├── tables/          # MobileTables, AdminTables, MobileSession
│   │   │   ├── ordering/        # MobileOrder
│   │   │   ├── service/         # AdminKitchen
│   │   │   └── billing/         # AdminSession
│   │   ├── shared/              # contract.ts, dto.ts, api/, components/, AccountPicker
│   │   ├── mock/                # mockServer.ts, seed.ts, contract.test.ts
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── styles.css
│   ├── .env.example
│   ├── .env.mock
│   ├── package.json
│   └── package-lock.json
├── backend/
│   ├── drizzle/                 # Migration SQL & metadata (Drizzle Kit)
│   ├── src/
│   │   ├── modules/
│   │   │   ├── tables/          # routes.ts, service.ts, repository.ts (API-01, 02, 05)
│   │   │   ├── ordering/        # routes.ts, service.ts, repository.ts (API-03, 04)
│   │   │   ├── service/         # routes.ts, service.ts (API-06, 07)
│   │   │   └── billing/         # routes.ts, service.ts, repository.ts (API-08, 09, 10, 11)
│   │   ├── shared/              # contract.ts, dto.ts, http.ts, idempotency.ts, idempotent.ts, mappers.ts, repository-common.ts, services.ts
│   │   ├── db/                  # schema.ts, index.ts, seed.ts, seed-data.ts, verify-constraints.ts, schema.test.ts
│   │   ├── app.ts
│   │   ├── app.test.ts
│   │   ├── integration.db.test.ts
│   │   └── server.ts
│   ├── .env.example
│   ├── drizzle.config.ts
│   ├── package.json
│   └── package-lock.json
├── docs/
│   ├── W4_Implementation_Baseline_v1.md  # Implementation Baseline W4–W5 (4 UC trọng tâm, INT-01..12, 4 AD, Tracker, Rubric)
│   ├── W2_W3_TEAM_Master_Baseline_v1.md  # Hồ sơ chốt chung Tuần 2 & Kickoff Tuần 3 (lịch sử truy vết)
│   ├── api-contract.md
│   └── mock-data.json                    # Ví dụ request/response sinh tự động từ MockServer
├── scripts/
│   ├── check-contract.mjs       # Kiểm đồng bộ FE/BE contract & DTO
│   └── gen-mock-data.ts         # Sinh lại docs/mock-data.json từ MockServer
├── README.md
├── CONTRACT.md
├── AGENTS.md
├── CONTRIBUTING.md
└── CHANGELOG.md
```

---

## 7. Cài đặt & Chạy cục bộ

Yêu cầu: **Node.js ≥ 20** (CI dùng Node 22), **npm** và **PostgreSQL 16** (khi chạy Backend thật).

### Chạy Frontend ở chế độ Mock (không cần Backend/DB)

```bash
cd frontend
npm ci
npm run dev:mock
```

Mở trình duyệt tại `http://localhost:5173`. Chọn tài khoản demo (`Chạy bàn Minh` / `Quản lý Hùng`) để kiểm thử giao diện.

### Chạy Backend (kết nối PostgreSQL 16 thật)

```bash
cd backend
npm ci
# Cấu hình DATABASE_URL trong backend/.env (không commit .env)
npm run db:migrate
npm run db:seed
npm run dev
```

Mặc định lắng nghe tại `http://0.0.0.0:3000/api/v1` (health check: `GET /health`). Khi có `DATABASE_URL`, Backend tự động kích hoạt `createDbServices()` cho cả 4 module; nếu thiếu `DATABASE_URL`, server rơi về scaffold `501 NOT_IMPLEMENTED` (không dùng cho nghiệm thu).

---

## 8. Cấu hình môi trường

- `frontend/.env.example`:
  - `VITE_API_BASE_URL`: URL gốc của Backend (ví dụ `http://192.168.1.10:3000` khi chạy 2 thiết bị cùng Wi-Fi).
  - `VITE_USE_MOCK`: `true` để chạy Mock Server trong trình duyệt, `false` để gọi Backend thật.
- `backend/.env.example`:
  - `PORT`: cổng HTTP (mặc định `3000`).
  - `DATABASE_URL`: chuỗi kết nối PostgreSQL 16 (dùng khi tích hợp Drizzle ORM).

Không commit file `.env` chứa thông tin cấu hình cục bộ hoặc bí mật.

---

## 9. Lệnh kiểm tra, test và build

| Mục đích | Thư mục chạy | Lệnh |
|---|---|---|
| Kiểm đồng bộ contract & DTO FE/BE | Root | `node scripts/check-contract.mjs` |
| Sinh lại fixture `docs/mock-data.json` | `backend/` | `npx tsx ../scripts/gen-mock-data.ts` |
| Typecheck Frontend | `frontend/` | `npm run typecheck` |
| Chạy test hợp đồng & regression (Mock) | `frontend/` | `npm test` |
| Build production Frontend | `frontend/` | `npm run build` |
| Typecheck Backend | `backend/` | `npm run typecheck` |
| Chạy test lớp HTTP Backend | `backend/` | `npm test` |

---

## 10. Kiểm tra chất lượng tự động (GitHub Actions CI)

Kho lưu trữ sử dụng workflow [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) (**PR Quality Checks**) làm cổng kiểm soát chất lượng trước khi merge vào `main`:

- **Contract Check:** Kiểm tra đồng bộ `contract.ts` và `dto.ts` giữa Frontend và Backend (`node scripts/check-contract.mjs`) và chặn Git merge conflict markers chưa xử lý.
- **Frontend Check:** `npm ci` → `npm run typecheck` → `npm test` → `npm run build` (Node.js 22).
- **Backend Check:** `npm ci` → `npm run typecheck` → `npm test` (Node.js 22).
- **Database Check (PostgreSQL 16):** Service container `postgres:16` cô lập — kiểm tra schema drift (`drizzle-kit generate`), `db:migrate`, `db:seed:qa`, `db:seed`, `db:verify` (25 DB constraints) và toàn bộ `integration.db.test.ts`.
- **Merge Gate:** Tổng hợp bắt buộc — chỉ vượt qua khi cả 4 job trên đều thành công (`success`).

Chi tiết quy trình cập nhật nhánh, xử lý xung đột và đọc log CI xem tại [CONTRIBUTING.md](./CONTRIBUTING.md).

---

## 11. Quy trình phát triển & Phân công nhóm

Xem chi tiết quy trình nhánh, commit và Pull Request tại [CONTRIBUTING.md](./CONTRIBUTING.md).

| Thành viên | Vai trò chính | Trọng tâm đóng góp |
|---|---|---|
| **TV1 — An** | Team Leader & Business Analyst | Quản lý `CONTRACT.md` & Baseline, đặc tả Use Case, Activity Diagram, Acceptance Criteria, review PR/CI, nghiệm thu cuốn chiếu từng UC và merge vào `main` |
| **TV2 — Thanh** | Frontend & UI/UX | Hoàn thiện 6 màn hình (3 Mobile + 3 Desktop), hiển thị trạng thái đúng Contract, tích hợp API thật, polling 3s, retry/idempotency phía client |
| **TV3 — Huy** | Technical Architecture & Backend Business Service | Kiến trúc, UML kỹ thuật (Sequence, Class, Component, State, Deployment), API Layer & **Business Service Layer** (11 service nghiệp vụ), thay thế `notImplementedServices`, Backend tests |
| **TV4 — Hữu Việt** | Database & Data Access | ERD, Data Dictionary, PostgreSQL 16 + Drizzle schema/migrations/seed, **Repository / Data Access Layer**, Transaction Helper (`withSessionLock`), DB locks, QA fixtures & DB integration tests |
| **TV5 — Đức Anh** | QA, Testing & Documentation | RTM, Test Case, Acceptance Test theo từng UC, E2E 2 vai trò, Bug Report/Retest/Regression, minh chứng kiểm thử và tổng hợp báo cáo |
