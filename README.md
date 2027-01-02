# Hệ thống Quản lý Nhà hàng Bia hơi — Vận hành bàn & Quy trình chạy bàn

Ứng dụng web phục vụ quy trình vận hành bàn tại nhà hàng bia hơi theo thời gian thực trên hai thiết bị: giao diện **Mobile** cho nhân viên chạy bàn (`WAITER`) và giao diện **Desktop** cho quản lý (`MANAGER`, mô phỏng cả Bếp/Quầy bia và Thu ngân).

> **Tài liệu nguồn chuẩn:** [CONTRACT.md](./CONTRACT.md) · **Thiết kế UML v2:** [docs/design/UML_Software_Design_v2.md](./docs/design/UML_Software_Design_v2.md) · **ERD & Data Dictionary v2:** [docs/design/ERD_Data_Dictionary_v2.md](./docs/design/ERD_Data_Dictionary_v2.md) · **Báo cáo nghiệm thu:** [docs/acceptance/FINAL_ACCEPTANCE_REPORT.md](./docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) · **Baseline W4+:** [docs/W4_Implementation_Baseline_v1.md](./docs/W4_Implementation_Baseline_v1.md) · **Quy trình Git:** [CONTRIBUTING.md](./CONTRIBUTING.md) · **Lịch sử thay đổi:** [CHANGELOG.md](./CHANGELOG.md)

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
- **Database:** PostgreSQL 16 + Drizzle ORM (một cơ sở dữ liệu dùng chung, 7 bảng & 25 ràng buộc vật lý).

---

## 4. Trạng thái triển khai hiện tại (đối chiếu `main` — `RELEASE CANDIDATE`)

| Thành phần | Trạng thái | Chi tiết |
|---|---|---|
| Hợp đồng hệ thống & DTO dùng chung FE/BE | **Đã hoàn tất & khóa CI** | `CONTRACT.md` (`v2.1` + `CR-01..06`), `frontend/src/shared/{contract,dto}.ts`, `backend/src/shared/{contract,dto}.ts`, kiểm đồng bộ từng byte bằng `node scripts/check-contract.mjs` |
| Frontend 6 màn hình + API client + Polling 3s | **Đã tích hợp trên `main` (PR #13)** | Đủ 6 màn hình Mobile/Desktop, cơ chế giữ `Idempotency-Key` & đối soát tươi `discardConfirmed()`, **49/49 tests PASS**, production build (`VITE_USE_MOCK=false`) PASS |
| Backend Business Services + Repository + PostgreSQL 16 | **Đã tích hợp trên `main` (PR #14)** | Đủ 11 API (`/api/v1`), `withSessionLock`, `withReadSnapshot`, idempotency replay tương thích ngược, 25 DB constraints, 9/9 QA fixtures (`db:verify:qa`), **83/83 tests PASS** (0 skip) |
| Mô hình UML v2, ERD vật lý & QA/RTM | **Đã tích hợp trên `main` (PR #11, #15–#18)** | [UML_Software_Design_v2.md](./docs/design/UML_Software_Design_v2.md), [ERD_Data_Dictionary_v2.md](./docs/design/ERD_Data_Dictionary_v2.md), [TV5-02..05](./TV5-02_Ma_tran_truy_vet_W4.md) |
| Nghiệm thu E2E & Demo 2 thiết bị Wi-Fi | **`RELEASE CANDIDATE` (chờ `INT-10`)** | Đã **PASS Playwright 2-context UI E2E** trên BE + PG16 thật ([FINAL_ACCEPTANCE_REPORT.md](./docs/acceptance/FINAL_ACCEPTANCE_REPORT.md)); còn bước đo ≥10 mẫu độ trễ trên 2 thiết bị vật lý qua Wi-Fi trước khi gắn tag `v1.0.0-final` |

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
│   ├── design/
│   │   ├── UML_Software_Design_v2.md     # Bộ sơ đồ UML v2 đồng bộ (Component, State, Class, SD-01..04)
│   │   └── ERD_Data_Dictionary_v2.md     # ERD vật lý, Data Dictionary 7 bảng & 25 ràng buộc
│   ├── acceptance/
│   │   ├── FINAL_ACCEPTANCE_REPORT.md    # Báo cáo nghiệm thu 16 mục (E2E + 11 mẫu đo độ trễ)
│   │   └── screenshots/                  # 9 ảnh chụp giao diện nghiệm thu (BE + PG16 thật)
│   ├── W4_Implementation_Baseline_v1.md  # Implementation Baseline W4–W5 (4 UC trọng tâm, 4 AD)
│   ├── W2_W3_TEAM_Master_Baseline_v1.md  # Hồ sơ chốt chung Tuần 2 & Kickoff Tuần 3 (lịch sử truy vết)
│   ├── api-contract.md
│   └── mock-data.json                    # Ví dụ request/response sinh tự động từ MockServer
├── scripts/
│   ├── check-contract.mjs       # Kiểm đồng bộ FE/BE contract & DTO
│   ├── e2e_playwright_pg16.py   # Kịch bản Playwright E2E 2 ngữ cảnh (WAITER + MANAGER) trên PG16 thật
│   └── gen-mock-data.ts         # Sinh lại docs/mock-data.json từ MockServer
├── TV5-02_Ma_tran_truy_vet_W4.md
├── TV5-03_Nghiem_thu_M1_UC01.md
├── TV5-04_Kich_ban_kiem_thu_tinh_tien_thanh_toan.md
├── TV5-05_Kich_ban_demo_nghiem_thu.md
├── TV5-05_Khung_bao_cao.md
├── README.md
├── CONTRACT.md
├── AGENTS.md
├── CONTRIBUTING.md
└── CHANGELOG.md
```

---

## 7. Cài đặt & Chạy Demo 2 thiết bị trên cùng Wi-Fi (Laptop + Điện thoại)

Yêu cầu: **Node.js ≥ 20** (khuyến nghị Node 22), **npm** và **PostgreSQL 16**.

### Bước 1 — Chuẩn bị PostgreSQL 16 & Backend trên Laptop

```bash
cd backend
npm ci
cp .env.example .env
# Sửa DATABASE_URL trong backend/.env trỏ tới PostgreSQL 16 cục bộ (KHÔNG commit .env)

npm run db:migrate

# Chọn 1 trong 2 bộ dữ liệu:
# - Chạy Demo thường (B01..B06):
npm run db:seed && npm run db:verify
# - Hoặc chạy Nghiệm thu QA (QA01..QA09, sessionId 1..8):
npm run db:seed:qa && npm run db:verify:qa

npm run dev
```

Backend mặc định lắng nghe tại `http://0.0.0.0:3000/api/v1` (health check: `GET http://localhost:3000/health`).

### Bước 2 — Chạy Frontend trên Laptop (kết nối Backend thật qua Vite Proxy)

Mở terminal thứ 2 tại thư mục gốc:

```bash
cd frontend
npm ci
cp .env.example .env
# Đảm bảo frontend/.env giữ đúng 2 dòng sau (KHÔNG trỏ thẳng sang :3000 để tránh lỗi CORS):
#   VITE_API_BASE_URL=/api/v1
#   VITE_USE_MOCK=false

npm run dev
```

Vite dev server lắng nghe `0.0.0.0:5173` (`--host`) và tự động proxy mọi request `/api/*` sang `http://localhost:3000` (`frontend/vite.config.ts`).

### Bước 3 — Mở 2 thiết bị trên cùng mạng Wi-Fi

1. **Lấy địa chỉ IP LAN của Laptop:**
   - Windows: `ipconfig` → tìm `IPv4 Address` của Wi-Fi (ví dụ `192.168.1.15`).
   - macOS: `ipconfig getifaddr en0`.
   - Linux: `hostname -I`.
   - *(Nếu điện thoại không vào được, cho phép cổng TCP `5173` qua tường lửa trên Laptop.)*
2. **Trên Laptop (`MANAGER`):** Mở `http://localhost:5173` → chọn tài khoản **Quản lý (`MANAGER`)**.
3. **Trên Điện thoại (`WAITER`, cùng Wi-Fi):** Mở `http://<IP-LAN-laptop>:5173` → chọn tài khoản **Chạy bàn (`WAITER`)**.
4. Thực hiện kịch bản demo theo [TV5-05_Kich_ban_demo_nghiem_thu.md](./TV5-05_Kich_ban_demo_nghiem_thu.md) và ghi log độ trễ theo [docs/acceptance/FINAL_ACCEPTANCE_REPORT.md](./docs/acceptance/FINAL_ACCEPTANCE_REPORT.md).

### Chạy nhanh Frontend ở chế độ Mock (chỉ dùng phát triển UI, không dùng nghiệm thu)

```bash
cd frontend
npm ci
npm run dev:mock
```

---

## 8. Cấu hình môi trường

- `frontend/.env.example`:
  - `VITE_API_BASE_URL=/api/v1` — giữ đường dẫn tương đối để Vite proxy sang Backend `:3000` (hoạt động đồng nhất trên cả `localhost` và điện thoại qua IP LAN mà không cần CORS).
  - `VITE_USE_MOCK=false` — kết nối Backend + PostgreSQL 16 thật (`true` chỉ dùng để phát triển UI độc lập).
- `backend/.env.example`:
  - `PORT=3000` — cổng HTTP Backend (lắng nghe `0.0.0.0`).
  - `DATABASE_URL` — chuỗi kết nối PostgreSQL 16 (bắt buộc khi chạy thật; nếu thiếu, Backend trả `501 NOT_IMPLEMENTED` thay vì giả lập dữ liệu).

Tuyệt đối không commit file `.env` chứa thông tin cục bộ hoặc bí mật.

---

## 9. Lệnh kiểm tra, test và build

| Mục đích | Thư mục chạy | Lệnh |
|---|---|---|
| Kiểm đồng bộ contract & DTO FE/BE | Root | `node scripts/check-contract.mjs` |
| Typecheck Frontend | `frontend/` | `npm run typecheck` |
| Chạy test Frontend (49 tests) | `frontend/` | `npm test` |
| Build production Frontend (Real BE) | `frontend/` | `VITE_USE_MOCK=false npm run build` |
| Typecheck Backend | `backend/` | `npm run typecheck` |
| Migrate, QA Seed & Verify QA (9/9 fixtures) | `backend/` | `npm run db:migrate && npm run db:seed:qa && npm run db:verify:qa` |
| Demo Seed & Verify 25 DB Constraints | `backend/` | `npm run db:seed && npm run db:verify` |
| Chạy toàn bộ test Backend + PG16 (83 tests) | `backend/` | `DATABASE_URL=... npm test` |
| Chạy Playwright 2-Context UI E2E (BE + PG16 thật) | Root | `E2E_FE_URL=http://127.0.0.1:5173 E2E_SHOT_DIR=docs/acceptance/screenshots python3 scripts/e2e_playwright_pg16.py` |

---

## 10. Kiểm tra chất lượng tự động (GitHub Actions CI)

Kho lưu trữ sử dụng workflow [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) (**PR Quality Checks**) làm cổng kiểm soát chất lượng bắt buộc trên `main`:

- **Contract Check:** Kiểm tra đồng bộ `contract.ts` và `dto.ts` giữa Frontend và Backend (`node scripts/check-contract.mjs`) và chặn Git merge conflict markers chưa xử lý.
- **Frontend Check:** `npm ci` → `npm run typecheck` → `npm test` → `npm run build` (Node.js 22).
- **Backend Check:** `npm ci` → `npm run typecheck` → `npm test` (Node.js 22).
- **Database Check (PostgreSQL 16):** Service container `postgres:16` cô lập — kiểm tra schema drift (`drizzle-kit generate`), `db:migrate`, `db:seed:qa`, **`db:verify:qa`**, `db:seed`, `db:verify` (25 DB constraints) và toàn bộ integration/atomicity tests.
- **Merge Gate:** Tổng hợp bắt buộc — chỉ vượt qua khi cả 4 job trên đều thành công (`success`).

Chi tiết quy trình cập nhật nhánh, xử lý xung đột và đọc log CI xem tại [CONTRIBUTING.md](./CONTRIBUTING.md).

---

## 11. Quy trình phát triển & Phân công nhóm

Xem chi tiết quy trình nhánh, commit và Pull Request tại [CONTRIBUTING.md](./CONTRIBUTING.md).

| Thành viên | Vai trò chính | Trọng tâm đóng góp |
|---|---|---|
| **TV1 — An** | Team Leader & Business Analyst | Quản lý `CONTRACT.md` & Baseline, đặc tả Use Case, Activity Diagram, Acceptance Criteria, review PR/CI, nghiệm thu cuốn chiếu từng UC và merge vào `main` |
| **TV2 — Thanh** | Frontend & UI/UX | Hoàn thiện 6 màn hình (3 Mobile + 3 Desktop), hiển thị trạng thái đúng Contract, tích hợp API thật, polling 3s, retry/idempotency phía client |
| **TV3 — Huy** | Technical Architecture & Backend Business Service | Kiến trúc, UML kỹ thuật (Sequence, Class, Component, State, Deployment), hoàn thiện API Layer & **Business Service Layer** (11 service nghiệp vụ), Backend unit & HTTP tests |
| **TV4 — Hữu Việt** | Database & Data Access | ERD, Data Dictionary, PostgreSQL 16 + Drizzle schema/migrations/seed, **Repository / Data Access Layer**, Transaction Helper (`withSessionLock`), DB locks, QA fixtures & DB integration tests |
| **TV5 — Đức Anh** | QA, Testing & Documentation | RTM, Test Case, Acceptance Test theo từng UC, E2E 2 vai trò, Bug Report/Retest/Regression, minh chứng kiểm thử và tổng hợp báo cáo |
