# Ma trận truy vết yêu cầu (RTM) — W4–W5 Vertical Slice
**Phiên bản:** W4C-TV5-02 (v1.2 — Post-Merge `main` `f5eaf23`) | **Ngày:** 26/12/2026 | **Baseline:** `CONTRACT.md` (v2.1 + `CR-01..06`) & `docs/W4_Implementation_Baseline_v1.md` (v1.1) | **Trạng thái thực thi:** `RELEASE CANDIDATE` (49/49 FE, 83/83 BE+PG16, Playwright 2-context UI E2E PASS trên `main` `f5eaf23`; còn bước đo 2 thiết bị vật lý Wi-Fi `INT-10`)

---

## 1. Phân loại phạm vi

| Nhóm | Milestone | Use Case | Mô tả | API & Màn hình chính |
|------|-----------|----------|-------|----------------------|
| **Trọng tâm (Vertical Slice)** | `M1` | `UC-01` | Xem sơ đồ bàn & Mở bàn / tạo phiên ăn | `API-01`, `API-02`, **`API-05`**; `M-01`, `D-01`, `M-02` *(và `D-03`)* |
| | `M2` | `UC-02` | Gọi món lần đầu & Gọi thêm (`Order`, `OrderItem`) | `API-03`, `API-04` *(hỗ trợ `API-05`)*; `M-03`, `M-02` |
| | `M3` | `UC-04` | Bếp/Quầy bia cập nhật trạng thái (`PREPARING` → `READY`, `REJECTED`) | `API-06`, `API-07`; `D-02` |
| | `M4` | `UC-07` | Xác nhận thanh toán & Đóng bàn (`Payment PAID`, `CLOSED`) | `API-09`, `API-10`; `D-03` |
| **Hỗ trợ bắt buộc** | `M3` | `UC-05` | Theo dõi & xác nhận phục vụ (`READY` → `SERVED`) | `API-05`, `API-07`; `M-02`, `D-02` |
| | `M4` | `UC-06` | Xem chi tiết phiên, hóa đơn `SUM SERVED` & yêu cầu thanh toán | `API-05`, `API-08`, `API-09`; `M-02`, `D-03` |
| **Ưu tiên sau (M5 — giữ nguyên Contract)** | `M5` | `UC-03` | Hủy món trước chế biến (`NEW` → `CANCELLED`) | `API-07`; `M-02` *(giữ nguyên trong Contract/Baseline, regression M5)* |
| | `M5` | `UC-06a` | Đóng phiên không thanh toán (`API-11`) | `API-11`; `M-02`, `D-03` *(giữ nguyên trong Contract/Baseline, regression M5)* |

---

## 2. Ma trận truy vết chi tiết (đồng bộ `W4_Implementation_Baseline_v1.md §10.5`)

| Nhóm UC | Milestone | FR | BR / DEC / EX | UC | AD (`W4 §10`) | SD (Master Baseline) | AC (`W4 §6–6D`) | API | DB | UI (`M-01..03`, `D-01..03`) | Test Case (`TV5-03`/`TV5-04`) | Evidence | Mock | HTTP | PostgreSQL | E2E |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Trọng tâm** | `M1` | `FR-01`, `FR-02` (`FR-13`) | `BR-01..03`, `BR-12`; `DEC-01`, `DEC-06`; `EX-01`, `EX-03`, `EX-10a..c` | `UC-01` | `AD-01` (§10.1) | `SD-01` | `AC-01..AC-17` (§6.6) | `API-01`, `API-02`, `API-05` | `tables`, `dining_sessions` | `M-01`, `D-01`, `M-02` *(và `D-03`)* | `TV5-03`: `TC-M1-01..10` | [FINAL_ACCEPTANCE_REPORT.md](./docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) | PASS | PASS | PASS (`f5eaf23`) | PASS (2-ctx) · Pending Wi-Fi |
| **Trọng tâm** | `M2` | `FR-03`, `FR-04`, `FR-05`, `FR-14` (`FR-13`) | `BR-02`, `BR-04`, `BR-05`, `BR-12`; `DEC-02`, `DEC-06`; `EX-02`, `EX-03`, `EX-04a`, `EX-09a..e`, `EX-10a..c` | `UC-02` | `AD-02` (§10.2) | `SD-01` | `AC-02.01..AC-02.21` (§6B.6; `02.17` M4/M5) | `API-03`, `API-04` *(hỗ trợ `API-05`)* | `orders`, `order_items`, `menu_items`, `idempotency_keys` | `M-03`, `M-02`, `D-02`, `D-03` | `TC-B01..B10` *(Automated BE+FE)*; `TV5-04`: `TC-BILL-10B` | [FINAL_ACCEPTANCE_REPORT.md](./docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) | PASS | PASS | PASS (`f5eaf23`) | PASS (2-ctx) · Pending Wi-Fi |
| **Trọng tâm** | `M3` | `FR-05`, `FR-06`, `FR-14` (`FR-13`) | `BR-06`, `BR-08`, `BR-12`; `DEC-03`, `DEC-04`, `DEC-06`; `EX-03`, `EX-04b`, `EX-06`, `EX-10a..c` | `UC-04` | `AD-04` (§10.3) | `SD-02` | `AC-03.01..12` (§6C.6) | `API-06`, `API-07` | `order_items`, `menu_items` | `D-02` *(phản ánh `M-02`, `D-03`)* | `TC-C01..C03`, `TC-D04`, `TC-D05` *(Automated BE+FE)* | [FINAL_ACCEPTANCE_REPORT.md](./docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) | PASS | PASS | PASS (`f5eaf23`) | PASS (2-ctx) · Pending Wi-Fi |
| **Hỗ trợ** | `M3` | `FR-07`, `FR-08` (`FR-13`) | `BR-06`, `BR-07`, `BR-09`, `BR-12`; `DEC-03`, `DEC-04`, `DEC-06`; `EX-03`, `EX-06`, `EX-10a..c` | `UC-05` | Lồng `AD-04` (§10.3) | `SD-02` | `AC-04.01..06` (§6C.6; `04.07/08` M4/M5) | `API-05`, `API-07` | `order_items`, `dining_sessions` | `M-02` *(phối hợp `D-02`, `D-03`)* | `TC-C04..C06` *(Automated BE+FE)* | [FINAL_ACCEPTANCE_REPORT.md](./docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) | PASS | PASS | PASS (`f5eaf23`) | PASS (2-ctx) · Pending Wi-Fi |
| **Hỗ trợ** | `M4` | `FR-09`, `FR-10` (`FR-13`) | `BR-02`, `BR-04`, `BR-08`, `BR-09`, `BR-11`, `BR-12`; `DEC-02`, `DEC-06`, `DEC-07`; `EX-03`, `EX-07a`, `EX-10a..c` | `UC-06` | Lồng `AD-07` (§10.4) | `SD-03` | `AC-05.01..07` (§6D.6) | `API-05`, `API-08`, `API-09` | `dining_sessions`, `orders`, `order_items`, `payments` | `M-02`, `D-03` | `TV5-04`: `TC-BILL-01..03`, `TC-BILL-04B`, `TC-BILL-04C`, `TC-BILL-12`, `TC-BILL-13` | [FINAL_ACCEPTANCE_REPORT.md](./docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) | PASS | PASS | PASS (`f5eaf23`) | PASS (2-ctx) · Pending Wi-Fi |
| **Trọng tâm** | `M4` | `FR-12` (`FR-13`) | `BR-09`, `BR-10`, `BR-11`, `BR-12`; `DEC-02`, `DEC-05`, `DEC-06`, `DEC-07`; `EX-03`, `EX-07b`, `EX-09a..e`, `EX-10a..c` | `UC-07` | `AD-07` (§10.4) | `SD-03` | `AC-06.01..15, 17..19` (§6D.6; `06.16` M5) | `API-09`, `API-10` | `payments`, `dining_sessions`, `order_items`, `idempotency_keys` | `D-03` *(phản ánh `M-01`/`D-01`)* | `TV5-04`: `TC-BILL-04`, `05`, `06A`, `06B`, `07`, `09`, `10A`, `11`, `14..22` | [FINAL_ACCEPTANCE_REPORT.md](./docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) | PASS | PASS | PASS (`f5eaf23`) | PASS (2-ctx) · Pending Wi-Fi |
| **Ưu tiên sau** | `M5` | `FR-11` (`FR-13`) | `BR-08`, `BR-12`; `DEC-03`, `DEC-06`; `EX-05`, `EX-10a..c` | `UC-03` | Lồng `AD-04` | `SD-02` | Regression M5 (`NEW → CANCELLED`) | `API-07` | `order_items` | `M-02` | `TC-D01..D03` *(Automated BE+FE regression)* | [FINAL_ACCEPTANCE_REPORT.md](./docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) | PASS | PASS | PASS (`f5eaf23`) | Automated Regression PASS |
| **Ưu tiên sau** | `M5` | `FR-12` (`FR-13`) | `BR-08`, `BR-11`, `BR-12`; `DEC-03`, `DEC-06`; `EX-08`, `EX-10a..c` | `UC-06a` | Nhánh `OPEN → CLOSED` | `SD-04` | Regression M5 (`API-11`, `AC-06.16`) | `API-11` | `dining_sessions`, `order_items` | `M-02`, `D-03` | `TV5-04`: `TC-BILL-08A`, `TC-BILL-08B` `[M5]` | [FINAL_ACCEPTANCE_REPORT.md](./docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) | PASS | PASS | PASS (`f5eaf23`) | Automated Regression PASS |

---

## 3. Mapping API chi tiết (đồng bộ `CONTRACT.md` §9, tiền tố `/api/v1`)

| API ID | Method | Path | Role (`X-Role`) | UC | Mô tả |
|--------|--------|------|-----------------|-----|-------|
| `API-01` | `GET` | `/api/v1/tables` | `WAITER`, `MANAGER` | `UC-01` | Lấy danh sách bàn & `displayStatus` dẫn xuất |
| `API-02` | `POST` | `/api/v1/tables/{tableId}/dining-sessions` | `WAITER` | `UC-01` | Mở bàn / tạo phiên ăn `OPEN` mới (`201`) |
| `API-03` | `GET` | `/api/v1/menu-items` | `WAITER`, `MANAGER` | `UC-02` | Lấy thực đơn (gồm cả `isAvailable = false`) |
| `API-04` | `POST` | `/api/v1/dining-sessions/{id}/orders` | `WAITER` | `UC-02` | Tạo đơn gọi món (`Idempotency-Key` bắt buộc, `201`) |
| `API-05` | `GET` | `/api/v1/dining-sessions/{id}` | `WAITER`, `MANAGER` | **`UC-01`**, `UC-05`, `UC-06` | Lấy chi tiết phiên, lịch sử lượt/món và `summary` |
| `API-06` | `GET` | `/api/v1/order-items?status=NEW,PREPARING,READY` | `MANAGER` | `UC-04` | Lấy danh sách hàng đợi bếp/quầy bia (kitchen queue) |
| `API-07` | `PATCH` | `/api/v1/order-items/{itemId}/status` | `WAITER` (`SERVED`, `CANCELLED`)<br>`MANAGER` (`PREPARING`, `READY`, `REJECTED`) | `UC-03`, `UC-04`, `UC-05` | Cập nhật trạng thái dòng `OrderItem` theo 6 cặp chuyển hợp lệ |
| `API-08` | `POST` | `/api/v1/dining-sessions/{id}/bill-request` | `WAITER`, `MANAGER` | **`UC-06`** | Yêu cầu thanh toán (`OPEN → BILL_REQUESTED`, không tạo `Payment`) |
| `API-09` | `GET` | `/api/v1/dining-sessions/{id}/bill` | `WAITER`, `MANAGER` | `UC-06`, `UC-07` | Lấy phiếu tính tiền (tất cả dòng để đối soát; chỉ tính `SERVED`) |
| `API-10` | `POST` | `/api/v1/dining-sessions/{id}/payments` | `MANAGER` | `UC-07` | Xác nhận thanh toán `CASH`/`TRANSFER` & đóng bàn nguyên tử (`Idempotency-Key` bắt buộc, `201`) |
| `API-11` | `POST` | `/api/v1/dining-sessions/{id}/close-empty` | `WAITER`, `MANAGER` | `UC-06a` (M5) | Đóng phiên không thanh toán (`OPEN`, `pending = 0`, `served = 0`) |

---

## 4. Quy tắc dữ liệu quan trọng (đồng bộ TV4 seed & `CONTRACT.md` CR-06)

| Đối tượng | Quy tắc |
|-----------|---------|
| `OrderItemDto.lineTotal` | Giữ nguyên giá trị gọi gốc (`quantity × unitPrice`) ở **mọi trạng thái** (`NEW`, `PREPARING`, `READY`, `SERVED`, `CANCELLED`, `REJECTED`) |
| `BillLineDto.lineTotal` | Chỉ tính tiền khi `status = SERVED`; các trạng thái khác = `0` |
| Session ID | Dùng **số nguyên** (`1`, `2`, `3`...) thực tế từ seed TV4 thay vì `SES-xxx` |
| Fixture `QA06` | `QA06` (`sessionId = 6`, `BILL_REQUESTED`) = **`170.000đ`** (6 Bia hơi `SERVED` `90.000đ` + 1 Gà nướng `SERVED` `80.000đ`; không phải `200.000đ`) |
| Fixture `QA03` | `QA03` (`sessionId = 3`, `OPEN`) = **`245.000đ`** tổng lịch sử gọi gốc (`OrderItemDto.lineTotal`: 3 Bia hơi `SERVED` `45.000đ` + 1 Gà nướng `REJECTED` `80.000đ` + 2 Chân gà `CANCELLED` `120.000đ`), **bill chỉ tính `SERVED` = `45.000đ`** |
| Fixture `QA05` | `QA05` (`sessionId = 5`, `OPEN`) = món **`SERVED` giá `0đ`** (**2 Nước lọc** `0đ` `SERVED`); chặn `API-11` (`409 SESSION_NOT_EMPTY`), bắt buộc đi `API-08 → API-10` tạo `Payment = 0đ` |
| Race payment | Thanh toán trùng bằng `Idempotency-Key` mới trên phiên đã có `Payment` → **`409 PAYMENT_ALREADY_EXISTS`** |
| Mã lỗi hạ tầng & Client (`CR-06`) | Server: `ENDPOINT_NOT_FOUND` (404), `INTERNAL_ERROR` (500), `SERVICE_UNAVAILABLE` (503), `NOT_IMPLEMENTED` (501 chỉ scaffold). Client-only: `NETWORK_ERROR`, `REQUEST_TIMEOUT`, `INVALID_RESPONSE` |
| UI | Không nhập/hiển thị `Idempotency-Key` trên UI (chỉ test replay/conflict bằng API tool / integration test) |
| Phương thức thanh toán | `"Chuyển khoản TRANSFER xác nhận thủ công"` (không dùng `"QR nội bộ"` hay cổng QR tự động) |

---

## 5. Tóm tắt độ phủ Test Case & Trạng thái tài liệu trong Repo

| UC | Test Case trong repo / kế hoạch | Trạng thái độ phủ |
|----|---------------------------------|-------------------|
| `UC-01` Mở bàn (`M1`) | `TV5-03`: `TC-M1-01..10` (phủ đủ `AC-01..AC-17`, gồm `API-05`, `QA06`/`QA08`, biên `1`/`50`/`> capacity`, `404`, `note > 200`, concurrency, rollback) | ✅ Đủ trong `TV5-03` (`Not Run` chờ E2E) |
| `UC-02` Gọi món (`M2`) | `TC-B01..B10` *(Planned / Pending commit file)*; đã có automated integration test PG16 trong `backend/src/integration.db.test.ts` & `atomicity.db.test.ts` | ⏳ Pending commit file `TC-B` thủ công |
| `UC-04` Bếp & `UC-05` Phục vụ (`M3`) | `TC-C01..C06`, `TC-D04..D05` *(Planned / Pending commit file)*; đã có automated integration test PG16 | ⏳ Pending commit file `TC-C/D` thủ công |
| `UC-06` Hóa đơn & `UC-07` Thanh toán (`M4`) | `TV5-04`: `TC-BILL-01..22` (tách rạch ròi `UC-06` vs `UC-07` vs `UC-06a` `[M5]`, phủ đủ `AC-05.01..07`, `AC-06.01..15, 17..19`) | ✅ Đủ trong `TV5-04` (`Not Run` chờ E2E) |
| `UC-03`, `UC-06a` (`M5`) | `TC-D01..D03` *(Planned)*; `TV5-04`: `TC-BILL-08A`, `TC-BILL-08B` `[M5]` | ⏳ Regression M5 |

---

## 6. Checklist đồng bộ `INT-05`

- [x] `Session ID` số nguyên (`1..9`) + path API chuẩn theo `CONTRACT.md` §9 (`API-01..11`)
- [x] Bổ sung `API-05` và `M-02` vào phạm vi M1 (`UC-01`), tách rõ `API-08` thuộc `UC-06` (không gộp vào `UC-07`)
- [x] Thêm cột `Milestone` và `AC` đồng bộ 1:1 với `W4_Implementation_Baseline_v1.md §10.5` (`AD-01/02/04/07`, `SD-01..04`)
- [x] Fixture `QA06 = 170.000đ`, `QA03 = 245.000đ` lịch sử / `45.000đ` bill `SERVED`, tách riêng `QA05` = món `SERVED` giá `0đ` (2 Nước lọc)
- [x] Phân biệt `OrderItemDto.lineTotal` vs `BillLineDto.lineTotal`, chuẩn hóa nhãn `"Đóng phiên không thanh toán"` và `"Chuyển khoản TRANSFER xác nhận thủ công"`
- [x] Ghi trung thực trạng thái `Not Run` (không còn ghi `Blocked` do `501` cũ, không có `Pass` giả trước bằng chứng) và ghi rõ `Planned / Pending commit` cho các bộ `TC-B/C/D` chưa có file riêng trong repo
