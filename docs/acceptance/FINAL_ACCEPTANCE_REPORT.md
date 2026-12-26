# Báo cáo Nghiệm thu Hệ thống Cuối kỳ (Final System Acceptance Report) — PT-TKHT

---

## 1. Thông tin phiên bản nghiệm thu

- **Repository:** `https://github.com/PhamAn56/PT-TKHT`
- **Nhánh & Commit SHA nghiệm thu:** `main` @ `037c4d6bc95b5ec4fddd8f271d1d60779110555a` (`037c4d6`)
- **Ngày nghiệm thu:** 26/12/2026 (UTC) / 27/12/2026 (ICT)
- **GitHub Actions CI trên `037c4d6`:** Run `51987135289` — **5/5 jobs PASS (`Merge Gate: SUCCESS`)**
- **PR đã tích hợp trước nghiệm thu:** `#13` (`0c31781`), `#11` (`5aa707c`), `#14` (`761aa92`), `#15` (`f5eaf23`), `#16` (`037c4d6`) — **0 PR mở**
- **Quyết định nghiệm thu:** **`RELEASE CANDIDATE`** *(chỉ còn `INT-10` — nghiệm thu 2 thiết bị vật lý qua Wi-Fi; chưa gắn tag `v1.0.0-final`)*

---

## 2. Môi trường thực hiện kiểm thử

- **Hệ điều hành:** Linux (Ubuntu 24.04)
- **Node.js / npm:** `v22.23.5` / `12.2.2` (cài dependencies bằng lockfile `npm ci`)
- **Database:** PostgreSQL `16.16` (Docker `postgres:16` cô lập `quan_bia_hoi_accept`, không dùng chung DB demo/production)
- **Trình duyệt & Automation:** `Google Chrome 158.0.8127.36` + Python Playwright (2 browser context độc lập: Mobile `WAITER` `390×844` & Desktop `MANAGER` `1280×800`)
- **Cấu hình chạy thật:** Backend lắng nghe `0.0.0.0:3000`, Frontend chạy `VITE_USE_MOCK=false`, `VITE_API_BASE_URL=/api/v1` (Vite proxy `/api → http://localhost:3000`), `GET /health` trả `{"ok":true}`. Không sử dụng Mock Server trong nghiệm thu chính thức.

---

## 3. Phạm vi nghiệm thu

- **4 cụm Use Case trọng tâm:** `UC-01` (Mở bàn & quản lý phiên), `UC-02` (Gọi món lần đầu & gọi thêm), `UC-04 + UC-05` (Chế biến, báo hết & xác nhận phục vụ), `UC-06 + UC-07` (Yêu cầu hóa đơn, tính tiền & thanh toán `CASH`/`TRANSFER`).
- **2 Use Case bổ trợ (Regression M5):** `UC-03` (Hủy món `NEW → CANCELLED`), `UC-06a` (Đóng phiên không thanh toán `API-11`).
- **Giao diện & API:** Đúng 6 màn hình (`M-01`, `M-02`, `M-03`, `D-01`, `D-02`, `D-03`), 2 vai trò (`WAITER`, `MANAGER` qua `X-Role`), 11 REST API (`/api/v1`), 6 bảng nghiệp vụ + `idempotency_keys`.

---

## 4. Kết quả kiểm thử từng Use Case (Bảng Test Case chính thức)

| TC ID | UC/AC | Nội dung kiểm thử | Expected | Actual | Status | Evidence | SHA |
|---|---|---|---|---|---|---|---|
| `TC-M1-01` | `UC-01` / `AC-01..04` | Hiển thị sơ đồ bàn phân biệt `AVAILABLE` / `OCCUPIED` / `BILLING` trên `M-01` & `D-01` | `QA09`=Trống, `QA03`=Đang phục vụ, `QA06`=Chờ thanh toán | Khớp 100% trên cả Mobile `M-01` & Desktop `D-01` | **PASS** | [01](./screenshots/01_waiter_tables_available.png), [02](./screenshots/02_manager_tables_before.png) | `037c4d6` |
| `TC-M1-02` | `UC-01` / `AC-05..10` | `WAITER` mở bàn `QA09` (4 khách), xem chi tiết phiên & đồng bộ sang Desktop | `HTTP 201 sessionId=9`, `QA09` chuyển `OCCUPIED` trên Mobile & Desktop | `HTTP 201 sessionId=9`, Desktop đồng bộ `OCCUPIED` sau `2869.8 ms` (`S01`) | **PASS** | [03](./screenshots/03_manager_sees_qa09_occupied.png) | `037c4d6` |
| `TC-UC02-01` | `UC-02` / `AC-02.01..15` | Lọc/tìm thực đơn, gọi lượt 1 (`2× Bia hơi`, `1× Gà nướng`), mất `HTTP 201`, **reload trang** & retry cùng `Idempotency-Key` | Reload giữ giỏ khóa & cùng key; retry replay `201`, không tạo trùng Order | `HTTP 201` → abort → reload giữ nguyên trạng thái → replay `201` cùng key `87ccd0d4-5c61-4e62-a9ce-fa134ffa2f7b`, DB `orders=1` cho lượt 1 | **PASS** | [04](./screenshots/04_waiter_lost201_recovery.png), [05](./screenshots/05_waiter_order_replayed_ok.png), [06](./screenshots/06_manager_kitchen_qa09_new.png) | `037c4d6` |
| `TC-UC02-02` | `UC-02` / `AC-02.08` | Gọi thêm lượt 2 (`1× Trà đá`) độc lập không gộp lượt 1 | Tạo `Order round_number=2`, Kitchen tăng `2 → 3` dòng `QA09` | `HTTP 201` lượt 2, Kitchen tăng lên 3 dòng (`S03`, `2818.3 ms`) | **PASS** | DB `order_items` (`round_number=2`) | `037c4d6` |
| `TC-UC04-05` | `UC-04, UC-05` / `AC-03..04` | Bếp chuyển `Bia hơi` `NEW→PREPARING→READY`, báo hết `Gà nướng` (chặn blank `rejectReason`, nhận `"Hết gà"`), `WAITER` phục vụ `SERVED` | Đúng thứ tự chuyển trạng thái, chặn lý do rỗng, đồng bộ 2 chiều, Kitchen còn `0` món `QA09` sau `SERVED` | Tất cả `HTTP 200`, `blank_disabled=True`, Kitchen còn `0` món `QA09` (`S05..S08`) | **PASS** | [07](./screenshots/07_manager_kitchen_ready_and_rejected.png), [08](./screenshots/08_waiter_served_ready_for_bill.png) | `037c4d6` |
| `TC-UC06-07-CASH` | `UC-06, UC-07` / `AC-05..06` | Yêu cầu hóa đơn (`API-08`) & thanh toán `CASH` trên `QA09` (chỉ tính `SERVED`, loại `REJECTED`/`CANCELLED`) | Bill `30.000 ₫` (`2× Bia hơi`), `Payment CASH 201`, phiên `CLOSED`, bàn `AVAILABLE` | Bill hiển thị `30.000 ₫`, `HTTP 201 CASH`, Mobile thấy `CLOSED` (`S09`, `S10`) | **PASS** | [09](./screenshots/09_manager_paid_30000_closed.png) | `037c4d6` |
| `TC-UC07-TRANSFER` | `UC-07` / `AC-06.05` | Thanh toán `TRANSFER` (xác nhận thủ công) trên `QA06` (`sessionId=6`, `170.000 ₫`) | `HTTP 201 Payment TRANSFER 170000`, `QA06` về `AVAILABLE` trên Mobile | `HTTP 201 TRANSFER 170000`, Mobile đồng bộ `QA06` về `Mở bàn` (`S11`, `2829.7 ms`) | **PASS** | DB `payments` (`session_id=6`) | `037c4d6` |
| `TC-M5-UC03` | `UC-03` / Regression M5 | `WAITER` hủy món `Trà đá` đang `NEW` trên Mobile | `HTTP 200 CANCELLED`, Kitchen giảm `3 → 2`, không tính tiền | `HTTP 200 CANCELLED`, Kitchen giảm `3 → 2` (`S04`, `2807.4 ms`), `paid_amount` không cộng `5.000₫` | **PASS** | DB `order_items` (`id=15, CANCELLED`) | `037c4d6` |
| `TC-M5-UC06A` | `UC-06a` / `AC-06.16` | Đóng phiên không thanh toán (`QA01` bởi `WAITER`, `QA07` bởi `MANAGER`) & chặn `API-08` trên `QA07` | `QA07 API-08 → 409 SESSION_EMPTY`; `API-11 → 200 CLOSED` không tạo `Payment` | `qa07_br=409/SESSION_EMPTY`, `qa07_close=200`, `qa01_close=200`, DB `payments=0` | **PASS** | DB `dining_sessions` (`id=1, 7`) | `037c4d6` |
| `TC-INT10-WIFI` | `INT-10` / 2 thiết bị vật lý | Chạy `DEMO-01..14` & đo ≥10 mẫu độ trễ trên 1 Laptop + 1 Điện thoại cùng Wi-Fi | ≥10 mẫu độ trễ thật `min/avg/max`, ảnh/video 2 màn hình | Chưa chạy (agent không có thiết bị vật lý) | **NOT RUN** | Xem mục 15 | `037c4d6` |

---

## 5. Kết quả kiểm thử ngoại lệ, Concurrency & Transaction Integrity

| TC ID | UC/AC | Nội dung kiểm thử | Expected | Actual | Status | Evidence | SHA |
|---|---|---|---|---|---|---|---|
| `TC-EX-ROLE` | `BR-12` / Security | Thiếu `X-Role`, `MANAGER` mở bàn (`API-02`), `WAITER` thanh toán (`API-10`) | `403 ROLE_REQUIRED` (thiếu header); `403 FORBIDDEN_ROLE` (sai vai trò) | `403/ROLE_REQUIRED`, `403/FORBIDDEN_ROLE`, `403/FORBIDDEN_ROLE` | **PASS** | `scripts/e2e_playwright_pg16.py` + `app.test.ts` | `037c4d6` |
| `TC-EX-VAL` | `UC-01, UC-02` Validation | `guestCount=0/51`, session `99999`, gọi `Món tạm hết` (`isAvailable=false`) | `400 VALIDATION_ERROR`, `404 SESSION_NOT_FOUND`, `409 MENU_ITEM_UNAVAILABLE` | `400`, `400`, `404/SESSION_NOT_FOUND`, `409/MENU_ITEM_UNAVAILABLE` | **PASS** | `scripts/e2e_playwright_pg16.py` | `037c4d6` |
| `TC-BILL-04B` | `UC-06` / `AC-05.03` | Chặn yêu cầu hóa đơn khi còn món chờ (`QA04`) | `409 ITEMS_NOT_SERVED` | `409 ITEMS_NOT_SERVED` | **PASS** | Live HTTP trên `QA04` | `037c4d6` |
| `TC-BILL-09-ZERO` | `UC-07` / `AC-06.10,14,15` | Món `SERVED` giá `0đ` (`QA05` Nước lọc): chặn `API-11`, `API-10` tạo `Payment=0`, replay `201` & conflict payload khác `409` | `409 SESSION_NOT_EMPTY`, `201 totalAmount=0`, replay `201`, `409 IDEMPOTENCY_KEY_CONFLICT` | `close=409`, `pay=201(total=0)`, `replay=201`, `conf=409/IDEMPOTENCY_KEY_CONFLICT` | **PASS** | Live HTTP + DB `session_id=5` | `037c4d6` |
| `TC-BILL-07` | `UC-07` / `AC-06.12` | Thanh toán lại phiên đã `CLOSED` có `Payment` (`QA08`, key mới) | `409 PAYMENT_ALREADY_EXISTS` | `409 PAYMENT_ALREADY_EXISTS` | **PASS** | Live HTTP trên `QA08` | `037c4d6` |
| `TC-CONC-ALL` | Concurrency / Locking | Race mở bàn (`QA09`), same-key `API-04` (`QA02`), 2-key `API-10` (`QA03`) đồng thời (`ThreadPoolExecutor`) | Open `[201,409]`; Same-key `[201,201]` cùng `orderId`; Pay `[201,409 PAYMENT_ALREADY_EXISTS]` | `Open=[201,409]`; `SameKey=(201,201,id=11)`; `Pay=[201,409]/PAYMENT_ALREADY_EXISTS` | **PASS** | Live HTTP + `integration.db.test.ts` | `037c4d6` |
| `TC-TX-ROLLBACK` | `INT-06` / Atomicity | Fault-injection PL/pgSQL trigger lỗi giữa tx (`insertOrder`, `insertOrderItems`, `updateSessionStatus`, `insertIdempotencyRecord`) | Toàn bộ transaction rollback, 0 dữ liệu rác | 9/9 tests trong `backend/src/db/atomicity.db.test.ts` PASS trên PG16 thật | **PASS** | `atomicity.db.test.ts` (9/9) | `037c4d6` |
| `TC-INT32-SNAP` | `BR-04` / Overflow & Snapshot | INT32 overflow, đơn giá thay đổi sau gọi món, nhiều dòng cùng `menuItemId` khác ghi chú, `withReadSnapshot` | Chặn `400`, giữ `unit_price_snapshot`, không torn snapshot | Đã kiểm chứng đầy đủ trong `integration.db.test.ts` (49 tests) | **PASS** | `integration.db.test.ts` | `037c4d6` |

---

## 6. Kết quả bộ kiểm thử tự động trên `main` (`037c4d6`)

| Hạng mục | Lệnh thực thi | Mốc trước | Hiện tại (`037c4d6`) | Kết quả |
|---|---|---:|---:|---|
| Contract Parity | `node scripts/check-contract.mjs` | 2/2 | **2/2** | **PASS** |
| Frontend Typecheck | `npm --prefix frontend run typecheck` | PASS | **PASS** | **PASS** |
| Frontend Unit / Component / Regression | `npm --prefix frontend test` | 49/49 | **49/49** (4 files, 0 skip) | **PASS** |
| Frontend Production Build | `VITE_USE_MOCK=false npm --prefix frontend run build` | PASS | **PASS** | **PASS** |
| Drizzle Schema Drift | `cd backend && npx drizzle-kit generate` | 0 drift | **0 drift** | **PASS** |
| PostgreSQL 16 Migration + QA Seed + Verify | `db:migrate && db:seed:qa && db:verify:qa` | 9/9 | **9/9** | **PASS** |
| PostgreSQL 16 Demo Seed + DB Constraints | `db:seed && db:verify` | 25/25 | **25/25** | **PASS** |
| Backend Typecheck | `npm --prefix backend run typecheck` | PASS | **PASS** | **PASS** |
| Backend Unit + HTTP + PG16 Integration + Atomicity | `DATABASE_URL=... npm --prefix backend test` | 83/83 | **83/83** (5 files, 0 skip) | **PASS** |
| GitHub Actions CI (`main`) | Run `51987135289` | 5/5 | **5/5 (`Merge Gate: SUCCESS`)** | **PASS** |

---

## 7. Kết quả E2E 6 màn hình & 11 mẫu đo độ trễ đồng bộ (Mô phỏng 2 Browser Context)

> **Minh bạch môi trường đo:** Đo trên **2 browser context Chromium 158 độc lập trên 1 VM (`localhost`)** kết nối Backend + PostgreSQL 16.16 thật. **Không phải** số liệu đo 2 thiết bị vật lý qua Wi-Fi (`INT-10`).

- **Kiểm tra 6 màn hình & lỗi runtime:**
  - `M-01` (`390/390`), `M-02` (`390/390`), `M-03` (`390/390`), `D-01` (`1280/1280`), `D-02` (`1280/1280`), `D-03` (`1280/1280`) — **0 lỗi tràn ngang (`scrollWidth === clientWidth`)**.
  - `unexpectedConsoleErrors: []`, `pageErrors: []`, `http5xx: []`.

| Mẫu | Sự kiện đồng bộ | Thời điểm Backend xác nhận (UTC) | Thời điểm Client đích hiển thị (UTC) | Độ trễ (ms) |
|---:|---|---|---|---:|
| 1 | `S01`: Mobile mở `QA09` (`UC-01`) → Desktop thấy `OCCUPIED` | `18:25:16.511` | `18:25:19.380` | `2869.8` |
| 2 | `S02`: Mobile gửi lượt 1 (`UC-02`) → Desktop Kitchen nhận 2 món | `18:25:20.459` | `18:25:20.544` | `85.6` |
| 3 | `S03`: Mobile gọi thêm lượt 2 Trà đá (`UC-02`) → Kitchen lên 3 món | `18:25:21.048` | `18:25:23.866` | `2818.3` |
| 4 | `S04`: Mobile hủy Trà đá (`UC-03`) → Kitchen giảm còn 2 món | `18:25:23.962` | `18:25:26.769` | `2807.4` |
| 5 | `S05`: Desktop `NEW→PREPARING` Bia hơi → Mobile thấy `Đang làm` | `18:25:26.814` | `18:25:27.003` | `188.5` |
| 6 | `S06`: Desktop `PREPARING→READY` Bia hơi → Mobile hiện nút phục vụ | `18:25:27.059` | `18:25:30.451` | `3391.4` |
| 7 | `S07`: Desktop báo hết Gà nướng (`REJECTED`) → Mobile thấy `"Hết gà"` | `18:25:30.579` | `18:25:33.480` | `2901.6` |
| 8 | `S08`: Mobile phục vụ Bia hơi (`SERVED`) → Kitchen còn `0` món `QA09` | `18:25:33.577` | `18:25:33.639` | `62.1` |
| 9 | `S09`: Mobile yêu cầu thanh toán `QA09` → Desktop thấy `Chờ thanh toán` | `18:25:33.806` | `18:25:37.151` | `3344.4` |
| 10 | `S10`: Desktop thanh toán `CASH` `QA09` → Mobile thấy phiên `CLOSED` | `18:25:37.404` | `18:25:40.303` | `2898.9` |
| 11 | `S11`: Desktop thanh toán `TRANSFER` `QA06` (`170k`) → Mobile thấy `AVAILABLE` | `18:25:40.712` | `18:25:43.542` | `2829.7` |
| **Tổng hợp** | **11 mẫu (mô phỏng localhost, chu kỳ polling 3s)** | | **Min = `62.1 ms` · Avg = `2199.8 ms` · Max = `3391.4 ms`** | |

---

## 8. Đối chiếu trực tiếp API và PostgreSQL 16 sau toàn bộ kịch bản

```text
 table_code | session_id | status | guest_count | orders | payments | paid_amount |  method
------------+------------+--------+-------------+--------+----------+-------------+----------
 QA01       |          1 | CLOSED |           2 |      0 |        0 |             |
 QA02       |          2 | OPEN   |           2 |      1 |        0 |             |
 QA03       |          3 | CLOSED |           4 |      2 |        1 |       45000 | CASH
 QA04       |          4 | OPEN   |           4 |      2 |        0 |             |
 QA05       |          5 | CLOSED |           2 |      1 |        1 |           0 | CASH
 QA06       |          6 | CLOSED |           4 |      1 |        1 |      170000 | TRANSFER
 QA07       |          7 | CLOSED |           3 |      1 |        0 |             |
 QA08       |          8 | CLOSED |           2 |      1 |        1 |       45000 | TRANSFER
 QA09       |          9 | CLOSED |           4 |      2 |        1 |       30000 | CASH
 QA09       |         10 | OPEN   |           3 |      0 |        0 |             |
(10 rows)

 id | round_number |   name   | quantity | unit_price_snapshot |  status   | reject_reason
----+--------------+----------+----------+---------------------+-----------+---------------
 13 |            1 | Bia hơi  |        2 |               15000 | SERVED    |
 14 |            1 | Gà nướng |        1 |               80000 | REJECTED  | Hết gà
 15 |            2 | Trà đá   |        1 |                5000 | CANCELLED |
(3 rows)
```

---

## 9. Minh chứng hình ảnh (9 Screenshots chụp thật từ `main` `037c4d6`)

- [01 — M-01 WAITER: Bàn QA09 trống](./screenshots/01_waiter_tables_available.png)
- [02 — D-01 MANAGER: Sơ đồ bàn phân biệt AVAILABLE / OCCUPIED / BILLING](./screenshots/02_manager_tables_before.png)
- [03 — D-01 MANAGER: Đồng bộ QA09 sang OCCUPIED sau UC-01](./screenshots/03_manager_sees_qa09_occupied.png)
- [04 — M-03 WAITER: Mất HTTP 201, khóa giỏ chờ retry cùng key](./screenshots/04_waiter_lost201_recovery.png)
- [05 — M-02 WAITER: Replay cùng Idempotency-Key sau reload thành công](./screenshots/05_waiter_order_replayed_ok.png)
- [06 — D-02 MANAGER: Bảng chế biến nhận đơn QA09](./screenshots/06_manager_kitchen_qa09_new.png)
- [07 — D-02 MANAGER: Bia hơi READY & Gà nướng REJECTED ("Hết gà")](./screenshots/07_manager_kitchen_ready_and_rejected.png)
- [08 — M-02 WAITER: Xác nhận phục vụ Bia hơi, sẵn sàng yêu cầu hóa đơn](./screenshots/08_waiter_served_ready_for_bill.png)
- [09 — D-03 MANAGER: Đã thu 30.000 ₫ CASH, phiên CLOSED & bàn AVAILABLE](./screenshots/09_manager_paid_30000_closed.png)

---

## 10. Bảng lỗi phát hiện & kết quả Retest

| ID | Mức độ | Mô tả | Nguyên nhân | Cách xử lý & Retest | Trạng thái |
|---|---|---|---|---|---|
| `DEF-01` | **P2 (Doc)** | Anchor mục 7 của `README.md` trong `FINAL_ACCEPTANCE_REPORT.md` cũ còn trỏ `#7-cài-đặt--chạy-cục-bộ` | Tiêu đề mục 7 đổi tên sang hướng dẫn 2 thiết bị Wi-Fi ở PR #16 | Đã cập nhật đúng link `[README.md](../../README.md)` | **Fixed** |
| — | **P0 / P1** | Không phát hiện lỗi P0 hoặc P1 nào trên `main` (`037c4d6`) | — | 83/83 BE+PG16, 49/49 FE, 15/15 live E2E/Exception/Concurrency PASS | **0 Open** |

---

## 11. Trạng thái Acceptance Criteria

| Cụm AC (`W4_Implementation_Baseline_v1.md §6–6D`) | Automated BE+PG16 / FE | Live UI E2E (2-Context) | Physical 2-Device Wi-Fi (`INT-10`) | Trạng thái tổng |
|---|---|---|---|---|
| `M1`: `AC-01..AC-17` (`UC-01`) | PASS | PASS | NOT RUN | **Release Candidate** |
| `M2`: `AC-02.01..AC-02.21` (`UC-02`) | PASS | PASS (gồm lost-201 + reload + multi-round) | NOT RUN | **Release Candidate** |
| `M3`: `AC-03.01..12` (`UC-04`) & `AC-04.01..08` (`UC-05`) | PASS (gồm `AC-04.07c`) | PASS | NOT RUN | **Release Candidate** |
| `M4`: `AC-05.01..07` (`UC-06`) & `AC-06.01..19` (`UC-07`) | PASS (gồm `0đ`, `CASH`, `TRANSFER`, `AC-06.16`) | PASS (`CASH` + `TRANSFER`) | NOT RUN | **Release Candidate** |
| `M5`: Regression `UC-03`, `UC-06a`, Atomicity, Concurrency | PASS (83 BE + 49 FE) | PASS (`UC-03` UI + `UC-06a` HTTP) | NOT RUN | **Release Candidate** |

---

## 12. Trạng thái chính thức `INT-01` đến `INT-12` (giữ đúng định nghĩa `W4 §9.1`)

| ID | Nội dung chính thức (`W4 §9.1`) | Trạng thái trên `main` (`037c4d6`) |
|---|---|---|
| `INT-01` | 5 file FE giao nhau & chuẩn hóa hook `useIdempotentAction` | **Closed** (`0c31781`, 49/49 FE PASS) |
| `INT-02` | `idempotency_keys.response_body` lưu wire wrapper `{ data }` + `status_code` | **Closed** (`761aa92`, legacy + wire tested) |
| `INT-03` | Mã lỗi hạ tầng/client trong `shared/contract.ts` đồng bộ `CONTRACT.md` (`CR-06`) | **Closed** (`1b450f4`, `check-contract.mjs` PASS) |
| `INT-04` | Bàn giao quyền sở hữu Repository (`repository.ts`, `repository-common.ts`) | **Closed** (`761aa92`) |
| `INT-05` | Tài liệu QA/RTM (`TV5-02..05`) thiếu `API-05` M1, AC, sai mục số, còn `501` | **Closed** (`5aa707c`) |
| `INT-06` | Test rollback fault-injection giữa transaction & same-key concurrency | **Closed** (`761aa92`, `atomicity.db.test.ts` 9/9 PASS) |
| `INT-07` | Đồng bộ UML cũ (`SD-01..04`, Class, State, Component) & ERD/Data Dictionary | **Closed** (`f5eaf23`, Phase 7 audit 100% khớp) |
| `INT-08` | Cưỡng chế bảo vệ nhánh `main` (`A-03`) | **Closed & Active** (Branch Protection + Ruleset `30571737`) |
| `INT-09` | CI chạy `db:verify:qa` ngay sau `db:seed:qa` trước khi `db:seed` ghi đè | **Closed** (`761aa92`, CI 9/9 QA PASS) |
| `INT-10` | E2E 2 thiết bị thật cùng Wi-Fi trên UI cuối + BE/PG thật (≥10 mẫu độ trễ) | **NOT RUN (Pending Physical Wi-Fi)** |
| `INT-11` | Loại bỏ mô tả cũ `501 NOT_IMPLEMENTED` / TV4 làm Business Service | **Closed** (`037c4d6`) |
| `INT-12` | Read consistency cho multi-query read (`API-01`, `API-05`, `API-09`) | **Closed** (`761aa92`, `withReadSnapshot`) |

---

## 13. Trạng thái `M0` đến `M5`

- **M0 – Foundation:** **Done**
- **M1 (`UC-01`), M2 (`UC-02`), M3 (`UC-04/05`), M4 (`UC-06/07`), M5 (Regression & Final):** **Release Candidate** *(chờ hoàn tất `INT-10` trên 2 thiết bị vật lý)*

---

## 14. Đánh giá tính đồng nhất Tài liệu ↔ Mô hình ↔ Implementation (Phase 7 Audit)

Đã kiểm tra chéo tự động trên `main` (`037c4d6`):
- **Database (7 bảng):** `schema.ts` ↔ `0000_wide_stryfe.sql` ↔ `docs/design/ERD_Data_Dictionary_v2.md` — **KHỚP 100%** (0 schema drift, 25/25 constraints).
- **Backend API (11 endpoints):** `CONTRACT.md` ↔ `backend/src/modules/*/routes.ts` ↔ `docs/design/UML_Software_Design_v2.md` — **KHỚP 100%**.
- **Frontend Routes (6 màn hình):** `CONTRACT.md` ↔ `frontend/src/App.tsx` ↔ `TV5-02_Ma_tran_truy_vet_W4.md` — **KHỚP 100%**.
- **Error Codes:** `CONTRACT.md §12` ↔ `frontend/src/shared/contract.ts` ↔ `backend/src/shared/contract.ts` — **KHỚP 100%** (`missing_in_md = []`).
- **UML & Activity Diagrams:** `AD-01/02/04/07` (`W4 Baseline`) ↔ `SD-01..04` (`UML v2`) — **KHỚP 100%**, 0 conflict markers.

---

## 15. Giới hạn còn tồn tại & Hướng dẫn Nghiệm thu 2 thiết bị vật lý Wi-Fi (`INT-10`)

### Giới hạn hiện tại
1. Chưa chạy đo độ trễ đồng bộ ≥10 mẫu trên **2 thiết bị vật lý thật** (Laptop + Điện thoại qua Wi-Fi — `INT-10`).
2. Chưa gắn tag `v1.0.0-final` và chưa dọn các branch lịch sử (giữ nguyên cho đến khi hoàn tất `INT-10`).

### Hướng dẫn chạy trên Laptop cá nhân + Điện thoại cùng Wi-Fi
1. **Cài đặt & khởi động PostgreSQL 16** trên Laptop, tạo DB nghiệm thu riêng: `CREATE DATABASE quan_bia_hoi_qa;`
2. **Migration & QA Seed (Terminal 1 — `backend/`):**
   ```bash
   cd backend && npm ci && cp .env.example .env
   # Sửa DATABASE_URL=postgres://postgres:<pass>@localhost:5432/quan_bia_hoi_qa
   npm run db:migrate && npm run db:seed:qa && npm run db:verify:qa
   npm run dev
   ```
   *(Kiểm tra `http://localhost:3000/health` trả `{"ok":true}`.)*
3. **Khởi chạy Frontend qua Vite Proxy (Terminal 2 — `frontend/`):**
   ```bash
   cd frontend && npm ci && cp .env.example .env
   # Giữ nguyên: VITE_API_BASE_URL=/api/v1 và VITE_USE_MOCK=false
   npm run dev
   ```
4. **Lấy IP LAN của Laptop & mở Firewall (nếu cần):**
   - Windows: `ipconfig` (lấy `IPv4 Address` Wi-Fi, ví dụ `192.168.1.15`); nếu điện thoại không kết nối được, mở Windows Defender Firewall → Inbound Rules → Allow TCP port `5173`.
   - macOS: `ipconfig getifaddr en0` | Linux: `hostname -I`.
5. **Mở 2 thiết bị cùng Wi-Fi:**
   - Laptop (`MANAGER`): `http://localhost:5173` → chọn **Quản lý**.
   - Điện thoại (`WAITER`): `http://<IP-LAN-laptop>:5173` → chọn **Chạy bàn**.
6. **Chạy kịch bản `DEMO-01 → DEMO-14`** ([TV5-05_Kich_ban_demo_nghiem_thu.md](../../TV5-05_Kich_ban_demo_nghiem_thu.md)), quay video / chụp ảnh 2 thiết bị cùng khung hình và điền đủ 10 mẫu độ trễ thật:

| Mẫu # | Sự kiện đồng bộ (Thiết bị nguồn → Thiết bị đích) | Kỳ vọng | Độ trễ đo được (s) | Kết quả |
|---:|---|---|---:|---|
| 1 | Mobile mở `QA09` (4 khách) → Laptop thấy `OCCUPIED` | `QA09` đổi vàng | ___ s | ☐ |
| 2 | Mobile gửi lượt 1 (`2× Bia hơi`, `1× Gà nướng`) → Laptop Kitchen thấy 2 món | Hiện đủ 2 món `NEW` | ___ s | ☐ |
| 3 | Mobile gọi thêm lượt 2 (`1× Trà đá`) → Laptop Kitchen lên 3 món | Hiện lượt 2 độc lập | ___ s | ☐ |
| 4 | Mobile hủy `Trà đá` (`UC-03`) → Laptop Kitchen giảm còn 2 món | Mất khỏi hàng đợi | ___ s | ☐ |
| 5 | Laptop `Bắt đầu` Bia hơi → Mobile thấy `Đang làm` | Đổi trạng thái `PREPARING` | ___ s | ☐ |
| 6 | Laptop `Hoàn tất` Bia hơi → Mobile hiện nút `Xác nhận đã phục vụ` | Đổi trạng thái `READY` | ___ s | ☐ |
| 7 | Laptop `Báo hết` Gà nướng (`"Hết gà"`) → Mobile thấy lý do | Hiện `REJECTED` + `"Hết gà"` | ___ s | ☐ |
| 8 | Mobile `Xác nhận đã phục vụ` Bia hơi → Laptop Kitchen còn 0 món `QA09` | Mất khỏi hàng đợi | ___ s | ☐ |
| 9 | Mobile `Yêu cầu thanh toán` → Laptop thấy `QA09` `Chờ thanh toán` | Đổi cam (`BILLING`) | ___ s | ☐ |
| 10 | Laptop thu `30.000 ₫ CASH` → Mobile thấy phiên `CLOSED` & `QA09` trống | Đóng phiên, bàn về xanh | ___ s | ☐ |
| **Tổng hợp** | **Min = ___ s · Avg = ___ s · Max = ___ s** | **≤ 4–5s/mẫu (polling 3s)** | | ☐ Đạt |

---

## 16. Kết luận nghiệm thu (Phase 10)

- **Phân loại chính thức:** **`RELEASE CANDIDATE`**
- **Cơ sở:** Toàn bộ kiểm thử tự động (`83/83` BE+PG16, `49/49` FE, `25/25` DB constraints, `9/9` QA fixtures, `0` schema drift, CI `5/5`), kiểm thử sống Playwright 2-context UI E2E (4 cụm UC + `UC-03` + `UC-06a` + 11 mẫu đo độ trễ + `CASH`/`TRANSFER`/`0đ` + reload recovery + concurrency) và kiểm tra đồng nhất mô hình–tài liệu–code đều **PASS 100%** trên `main` (`037c4d6`) với **0 lỗi P0/P1**.
- **Điều kiện chuyển sang `READY FOR FINAL ACCEPTANCE`:** Hoàn tất bảng đo 10 mẫu trên 2 thiết bị vật lý Wi-Fi (`INT-10`), cập nhật số liệu vào mục 15 của báo cáo này, sau đó gắn tag `v1.0.0-final`.
