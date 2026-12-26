# Báo cáo Nghiệm thu Hậu Tích hợp (Post-Merge Acceptance Report) — PT-TKHT

- **Trạng thái chốt:** **`RELEASE CANDIDATE`** *(Toàn bộ kiểm thử tự động & UI E2E 2 context trên `main` + PostgreSQL 16 thật đã PASS; chỉ còn nghiệm thu thực tế trên 2 thiết bị vật lý qua Wi-Fi `INT-10` trước khi gắn tag `v1.0.0-final`)*
- **Ngày nghiệm thu:** 26/12/2026
- **Mốc `main` đã kiểm chứng toàn bộ:** `f5eaf23` (sau khi merge đủ 4 PR: `#13` `0c31781`, `#11` `5aa707c`, `#14` `761aa92`, `#15` `f5eaf23`)
- **CI trên `main` (`f5eaf23`):** GitHub Actions Run `51986386066` — **5/5 jobs PASS (`Merge Gate: SUCCESS`)**
- **Môi trường kiểm thử thực tế:** Node.js `v22.23.5` · npm `12.2.2` · PostgreSQL `16.16` (container `postgres:16` cô lập) · Chromium + Python Playwright

---

## 1. Kết quả kiểm thử tự động trên `main` (`f5eaf23`)

| Hạng mục kiểm thử | Lệnh thực thi | Tổng | PASS | FAIL | SKIP | Ghi chú |
|---|---|---:|---:|---:|---:|---|
| Contract Parity FE ↔ BE | `node scripts/check-contract.mjs` | 2 files | **2** | 0 | 0 | `contract.ts` & `dto.ts` khớp từng byte |
| Frontend Typecheck | `npm --prefix frontend run typecheck` | 1 | **1** | 0 | 0 | 0 lỗi TypeScript |
| Frontend Unit / Component / Regression | `npm --prefix frontend test` | 49 | **49** | 0 | 0 | 4 test files; gồm `discardConfirmed()` fresh-API guard, cold `sessionStorage` reload, `4xx` snapshot retention, unauth guards |
| Frontend Production Build (Real BE) | `VITE_USE_MOCK=false npm --prefix frontend run build` | 1 | **1** | 0 | 0 | Build sạch |
| Drizzle Schema Drift | `cd backend && npx drizzle-kit generate` | 1 | **1** | 0 | 0 | 0 file migration mới (`SCHEMA_DRIFT: 0`) |
| PostgreSQL 16 Migration + QA Seed + Verify | `db:migrate && db:seed:qa && db:verify:qa` | 9 fixtures | **9** | 0 | 0 | `QA01..QA09`, 7 menu items (1 unavailable, 1 zero-price) |
| PostgreSQL 16 Demo Seed + 25 Constraints | `db:seed && db:verify` | 25 | **25** | 0 | 0 | PK, FK, UNIQUE, CHECK, partial unique index đầy đủ |
| Backend Typecheck | `npm --prefix backend run typecheck` | 1 | **1** | 0 | 0 | 0 lỗi TypeScript |
| Backend Unit + HTTP + PG16 Integration | `DATABASE_URL=... npm --prefix backend test` | 83 | **83** | 0 | 0 | 5 test files (`integration.db.test.ts`, `atomicity.db.test.ts`, `app.test.ts`, `shared-helpers.test.ts`, `schema.test.ts`); gồm fault-injection rollback, concurrency, `AC-04.07c`, `AC-06.16`, legacy/wire idempotency replay |
| **Playwright 2-Context UI E2E (BE + PG16 thật)** | `python3 scripts/e2e_playwright_pg16.py` | 4 cụm UC | **PASS** | 0 | 0 | 2 context độc lập (`WAITER` 390×844 & `MANAGER` 1280×800), 0 unexpected console errors, 0 pageErrors, 0 HTTP 5xx, 9 screenshots |
| **Nghiệm thu 2 thiết bị vật lý Wi-Fi (`INT-10`)** | Laptop + Điện thoại thật cùng Wi-Fi | 10 mẫu | 0 | 0 | **NOT RUN** | Cần thực hiện trực tiếp bằng thiết bị vật lý theo mục 5 |

---

## 2. Minh chứng Playwright 2-Context UI E2E & PostgreSQL 16 (`main` `f5eaf23`)

> **Lưu ý minh bạch môi trường:** Kết quả này chạy trên **2 browser context Chromium độc lập trên 1 máy (`localhost`)** kết nối Frontend (`:5173`, `VITE_USE_MOCK=false`) → Vite proxy `/api` → Backend (`:3000`) → **PostgreSQL 16.16**. Đây là kiểm thử mô phỏng 2 client, **không thay thế** cho nghiệm thu 2 thiết bị vật lý qua Wi-Fi (`INT-10`).

### 2.1. Dữ liệu thực thi & Idempotency Replay
- **Bàn & Phiên:** `QA09` → mở phiên `sessionId = 9` (`guestCount = 4`).
- **Kịch bản mất HTTP 201 khi gọi món (`UC-02`):** Request đầu `POST /api/v1/dining-sessions/9/orders` commit thành công `HTTP 201` rồi bị ngắt mạng (`route.abort("failed")`); UI khóa giỏ hàng, giữ nguyên `Idempotency-Key: 58ad39af-e9de-4490-bfc4-09d64bf29a48` và payload gốc; bấm *"Gửi lại đúng lượt này"* replay thành công, **không tạo trùng Order** (`order_count = 1`).
- **Chế biến & Báo hết (`UC-04` / `UC-05`):** `Bia hơi` (`2 × 15.000₫`) chuyển `NEW → PREPARING → READY → SERVED`; `Gà nướng` (`1 × 80.000₫`) chuyển `NEW → REJECTED` với lý do `"Hết gà"`.
- **Tính tiền & Thanh toán (`UC-06` / `UC-07`):** Hóa đơn chỉ tính món `SERVED` = **`30.000 ₫`** (`Gà nướng` `REJECTED` = `0₫`); `MANAGER` thanh toán `CASH` → tạo đúng 1 `Payment`, phiên `9` → `CLOSED`, bàn `QA09` trở về `AVAILABLE`.
- **Độ trễ đồng bộ polling (mô phỏng localhost, 5 sự kiện chéo client):** `min = 195.3 ms` · `avg = 1907.1 ms` · `max = 3084.5 ms`.

### 2.2. Đối chiếu trực tiếp bảng dữ liệu PostgreSQL 16.16 sau E2E

```text
 table_code | derived_table_status | session_id | session_status | guest_count | order_count | payment_count | paid_amount | pay_method
------------+----------------------+------------+----------------+-------------+-------------+---------------+-------------+------------
 QA09       | AVAILABLE            |          9 | CLOSED         |           4 |           1 |             1 |       30000 | CASH
(1 row)

 id |   name   | quantity | unit_price_snapshot |  status  | reject_reason
----+----------+----------+---------------------+----------+---------------
 13 | Bia hơi  |        2 |               15000 | SERVED   |
 14 | Gà nướng |        1 |               80000 | REJECTED | Hết gà
(2 rows)
```

### 2.3. Ảnh chụp màn hình minh chứng (9 bước)
- [01 — WAITER Mobile: Bàn QA09 trống](./screenshots/01_waiter_tables_available.png)
- [02 — MANAGER Desktop: Sơ đồ bàn trước khi mở](./screenshots/02_manager_tables_before.png)
- [03 — MANAGER Desktop: Đồng bộ QA09 sang OCCUPIED sau UC-01](./screenshots/03_manager_sees_qa09_occupied.png)
- [04 — WAITER Mobile: Mất HTTP 201, khóa giỏ chờ retry cùng key](./screenshots/04_waiter_lost201_recovery.png)
- [05 — WAITER Mobile: Replay cùng Idempotency-Key thành công](./screenshots/05_waiter_order_replayed_ok.png)
- [06 — MANAGER Desktop: Bảng chế biến nhận 2 món QA09](./screenshots/06_manager_kitchen_qa09_new.png)
- [07 — MANAGER Desktop: Bia hơi READY & Gà nướng REJECTED ("Hết gà")](./screenshots/07_manager_kitchen_ready_and_rejected.png)
- [08 — WAITER Mobile: Xác nhận phục vụ Bia hơi, sẵn sàng yêu cầu hóa đơn](./screenshots/08_waiter_served_ready_for_bill.png)
- [09 — MANAGER Desktop: Đã thu 30.000 ₫ CASH, phiên CLOSED & bàn AVAILABLE](./screenshots/09_manager_paid_30000_closed.png)

---

## 3. Trạng thái chính thức `INT-01` đến `INT-12` (giữ đúng định nghĩa `W4_Implementation_Baseline_v1.md §9.1`)

| ID | Nội dung chính thức (`W4 §9.1`) | Trạng thái trên `main` (`f5eaf23`) | Bằng chứng |
|---|---|---|---|
| `INT-01` | 5 file FE giao nhau & chuẩn hóa hook `useIdempotentAction` | **Closed** | PR #13 (`0c31781`) + đối soát tươi `discardConfirmed()`, 49/49 FE tests PASS |
| `INT-02` | `idempotency_keys.response_body` lưu wire wrapper `{ data }` + `status_code` | **Closed** | PR #14 (`761aa92`), tương thích ngược cả bản ghi legacy & wire format, 83/83 BE tests PASS |
| `INT-03` | Mã lỗi hạ tầng/client trong `shared/contract.ts` đồng bộ `CONTRACT.md` (`CR-06`) | **Closed** | PR #12 (`1b450f4`), `check-contract.mjs` PASS |
| `INT-04` | Bàn giao quyền sở hữu Repository (`repository.ts`, `repository-common.ts`) | **Closed** | `feature/TV4-database-schema` đã tích hợp hoàn chỉnh qua PR #14 (`761aa92`) |
| `INT-05` | Tài liệu QA/RTM (`TV5-02..05`) thiếu `API-05` M1, AC, sai mục số, còn `501` | **Closed** | PR #11 (`5aa707c`), 5/5 file LF sạch, 0 conflict markers |
| `INT-06` | Test rollback fault-injection giữa transaction & same-key concurrency | **Closed** | PR #14 (`761aa92`), `atomicity.db.test.ts` (9 tests) + `integration.db.test.ts` PASS trên PG16 |
| `INT-07` | Đồng bộ UML cũ (`SD-01..04`, Class, State, Component) & ERD/Data Dictionary | **Closed** | PR #14 + PR #15 (`f5eaf23`), `docs/design/UML_Software_Design_v2.md` & `ERD_Data_Dictionary_v2.md` |
| `INT-08` | Cưỡng chế bảo vệ nhánh `main` (`A-03`) | **Closed (Active)** | Branch Protection + Ruleset `30571737` đang bật (`Merge Gate` strict, PR required, conversation resolution, khóa force-push/deletion, 0 approval theo quyết định Leader) |
| `INT-09` | CI chạy `db:verify:qa` ngay sau `db:seed:qa` trước khi `db:seed` ghi đè | **Closed** | PR #14 (`.github/workflows/ci.yml`), CI `Database Check (PostgreSQL 16)` PASS 9/9 fixtures |
| `INT-10` | E2E 2 thiết bị thật cùng Wi-Fi trên UI cuối + BE/PG thật (≥10 mẫu độ trễ) | **Pending Physical Wi-Fi** | Đã PASS mô phỏng 2-context Playwright trên PG16 (`f5eaf23`); còn bước đo thực tế trên 2 thiết bị vật lý |
| `INT-11` | Loại bỏ mô tả cũ `501 NOT_IMPLEMENTED` / TV4 làm Business Service | **Closed** | Đã đồng bộ trên `TV5-02..05`, `UML_Software_Design_v2.md` và `README.md` |
| `INT-12` | Read consistency cho multi-query read (`API-01`, `API-05`, `API-09`) | **Closed** | PR #14 (`withReadSnapshot` `REPEATABLE READ`), đã test concurrent trên PG16 |

---

## 4. Trạng thái mốc `M0` đến `M5`

| Milestone | Trạng thái trên `main` (`f5eaf23`) | Ghi chú |
|---|---|---|
| **M0 – Foundation** | **Done** | Contract, CI 5 jobs, Branch Protection, 25 DB constraints, 9/9 QA fixtures |
| **M1 – UC-01** | **Release Candidate** | BE + FE + DB + Playwright 2-context PASS; chờ xác nhận 2 thiết bị vật lý (`INT-10`) |
| **M2 – UC-02** | **Release Candidate** | BE + FE + DB + Playwright lost-201 retry PASS; chờ `INT-10` |
| **M3 – UC-04 / UC-05** | **Release Candidate** | BE + FE + DB + Playwright prepare/reject/serve PASS; chờ `INT-10` |
| **M4 – UC-06 / UC-07** | **Release Candidate** | BE + FE + DB + Playwright bill/pay 30.000₫ CASH PASS; chờ `INT-10` |
| **M5 – Regression & Final** | **Release Candidate** | Regression `UC-03`, `UC-06a`, rollback, concurrency, UML/ERD/RTM hoàn tất; chờ `INT-10` & gắn tag `v1.0.0-final` |

---

## 5. Checklist Nghiệm thu 2 thiết bị vật lý qua Wi-Fi (`INT-10`)

Thực hiện trên **1 Laptop (`MANAGER`)** và **1 Điện thoại (`WAITER`)** kết nối cùng mạng Wi-Fi (xem hướng dẫn khởi chạy tại [README.md](../../README.md#7-cài-đặt--chạy-cục-bộ)):

1. [ ] Khởi động PostgreSQL 16 sạch, chạy `npm --prefix backend run db:migrate && npm --prefix backend run db:seed:qa && npm --prefix backend run db:verify:qa`.
2. [ ] Chạy Backend (`npm --prefix backend run dev` — cổng `3000`, `0.0.0.0`) và Frontend (`npm --prefix frontend run dev` — cổng `5173`, `VITE_USE_MOCK=false`, `VITE_API_BASE_URL=/api/v1`).
3. [ ] Laptop mở `http://localhost:5173` (chọn `MANAGER`); Điện thoại mở `http://<IP-LAN-laptop>:5173` (chọn `WAITER`).
4. [ ] Chạy trọn vòng đời `DEMO-01 → DEMO-14` theo [TV5-05_Kich_ban_demo_nghiem_thu.md](../../TV5-05_Kich_ban_demo_nghiem_thu.md).
5. [ ] Ghi nhận tối thiểu **10 mẫu độ trễ đồng bộ** giữa Điện thoại và Laptop (đơn vị giây hoặc ms) vào bảng dưới đây và chụp ảnh/quay video 2 màn hình cùng khung hình:

| Mẫu # | Sự kiện đồng bộ (Thiết bị nguồn → Thiết bị đích) | Độ trễ đo được (s) | Kết quả |
|---:|---|---:|---|
| 1 | Mobile mở `QA09` → Desktop thấy `OCCUPIED` | ___ s | ☐ |
| 2 | Mobile gửi lượt 1 → Desktop Kitchen thấy món `NEW` | ___ s | ☐ |
| 3 | Desktop `PREPARING` → Mobile thấy `Đang làm` | ___ s | ☐ |
| 4 | Desktop `READY` → Mobile hiện nút `Xác nhận đã phục vụ` | ___ s | ☐ |
| 5 | Desktop `REJECTED` → Mobile hiện lý do báo hết | ___ s | ☐ |
| 6 | Mobile `SERVED` → Desktop Kitchen xóa khỏi hàng đợi | ___ s | ☐ |
| 7 | Mobile gọi thêm lượt 2 → Desktop Kitchen nhận lượt 2 | ___ s | ☐ |
| 8 | Mobile `Yêu cầu thanh toán` → Desktop thấy `BILLING` | ___ s | ☐ |
| 9 | Desktop `Xác nhận thanh toán` → Mobile thấy phiên `CLOSED` | ___ s | ☐ |
| 10 | Mobile mở bàn mới / `UC-03` hủy món → Desktop cập nhật | ___ s | ☐ |
| **Tổng hợp** | **Min = ___ s · Avg = ___ s · Max = ___ s** | | ☐ Đạt |

6. [ ] Sau khi hoàn tất bảng trên → cập nhật trạng thái sang **`READY FOR FINAL ACCEPTANCE`** và gắn tag `git tag -a v1.0.0-final -m "PT-TKHT Final Acceptance" && git push origin v1.0.0-final`.
