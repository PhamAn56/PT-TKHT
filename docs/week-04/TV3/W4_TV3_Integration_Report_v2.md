# W4 · TV3 — Báo cáo tích hợp FE ↔ BE ↔ PostgreSQL v2 (TV3-06, TV3-07)

| Mục | Nội dung |
|---|---|
| Người thực hiện | TV3 — Phạm Quốc Huy |
| Ngày | 19/12/2026 |
| Nhánh | `feature/integration-fe-be` (đã cập nhật `main` @ `39011d8` + merge `feature/TV4-database-schema` @ `2b8e4cf`) |
| Commit minh chứng | `6909cf5` (code) — kết quả bên dưới chạy trên đúng commit này |
| Thay thế | [v1](./W4_TV3_Integration_Report_v1.md) (12/12 — khi backend còn `501`) |
| Trạng thái | **TV3-06, TV3-07: E2E 2 vai trò chạy thật trên Backend + PostgreSQL 16 — chờ TV1 nghiệm thu, TV4 review repository, CI chạy trên GitHub** |

> Chỉ ghi kết quả đã chạy thật. Phần chưa làm ghi rõ ở mục 7.

---

## 1. Phạm vi đã thực hiện

Theo [W4 Implementation Baseline](../../W4_Implementation_Baseline_v1.md) §3–§4, TV3 chủ trì **API Layer + Business Service Layer**; TV4 chủ trì **DB + Repository**.

| Hạng mục | Owner | File | Ghi chú |
|---|---|---|---|
| Tích hợp schema/migration/seed của TV4 | TV4 | merge `feature/TV4-database-schema` | Không sửa file `db/**` |
| Business Service 11 API | TV3 | `backend/src/modules/*/service.ts`, `shared/{mappers,idempotent,services}.ts`, `server.ts` | Thay `notImplementedServices` khi có `DATABASE_URL`; không có DB vẫn trả `501` |
| Repository Data Access | **TV4 (bản nháp do TV3 viết để không chặn tiến độ)** | `backend/src/modules/{tables,ordering,billing}/repository.ts`, `shared/repository-common.ts` | Chỉ truy vấn Drizzle, không có quy tắc nghiệp vụ. **Cần Việt review / tiếp quản** (mục 6) |
| Test tích hợp HTTP + DB | TV3 | `backend/src/integration.db.test.ts` | 20 ca, chạy khi có `DATABASE_URL` |
| CI Database Check | TV3 | `.github/workflows/ci.yml` | Job mới nằm trong Merge Gate |

## 2. Xử lý các conflict tồn đọng

| Mã | Vấn đề | Cách xử lý | Kiểm chứng |
|---|---|---|---|
| **C02** | Retry giữ `Idempotency-Key` nhưng payload dựng lại từ state hiện tại | `useIdempotentAction(send)` → `run(payload)`: 1 ý định = (key, payload) chụp bằng `structuredClone` lúc bấm. Lỗi chưa rõ kết quả (`isOutcomeUnknown`: timeout, mất mạng, 500, 503) → giữ nguyên cặp; retry bỏ qua payload mới. 4xx nghiệp vụ → bỏ ý định, lần sau key mới. Thêm `unresolved`, `discard()`; M-03 hiện "Thử lại" + nút "Kiểm tra phiên"; D-03 khóa chọn phương thức khi đang chờ retry | `hooks.test.ts` (3 ca, **lỗi trên `hooks.ts` cũ**); E2E bước 2 trên BE thật |
| **C05** | Thứ tự lỗi API-04 chưa thống nhất | Chốt theo §12 + §15: *(1–4 middleware)* role → quyền → key → Zod · *(sau khi khóa phiên)* **5** replay/`IDEMPOTENCY_KEY_CONFLICT` → **6** `SESSION_NOT_FOUND` → `MENU_ITEM_NOT_FOUND` (mọi 404 trước) → **7** `SESSION_NOT_OPEN` → `MENU_ITEM_UNAVAILABLE` → `VALIDATION_ERROR` tràn INT32. Mock sửa cho khớp (trước đây kiểm OPEN trước 404 món) | BE: `integration.db.test.ts` "C05 thứ tự lỗi"; Mock: `contract.test.ts` ca C05 |
| **C07** | `refresh()` khi request đang chạy để lại 2 chuỗi timer; response cũ có thể ghi đè dữ liệu mới | Số thứ tự lượt gọi `latest`: chỉ lượt mới nhất được `setData` và hẹn nhịp kế; mỗi lượt hủy timer + request cũ trước khi chạy; tab ẩn vô hiệu lượt đang chạy, không để timer; `refresh()` trả `void` | `hooks.test.ts` (3 ca, **lỗi trên `hooks.ts` cũ**: 2 timer song song, response cũ ghi đè, còn timer khi tab ẩn) |
| **C10** | Error Catalog lẫn lộn; BE trả `INTERNAL_ERROR`, `NOT_FOUND` ngoài catalog; FE tự đặt `UNKNOWN_ERROR` | `shared/contract.ts` (FE ≡ BE): `ErrorCategory` = `BUSINESS` / `INFRASTRUCTURE` / `CLIENT`; thêm mã hạ tầng `ENDPOINT_NOT_FOUND` 404, `INTERNAL_ERROR` 500, `SERVICE_UNAVAILABLE` 503; mã chỉ ở FE `NETWORK_ERROR`, `REQUEST_TIMEOUT`, `INVALID_RESPONSE`; `errorCategory()`, `isOutcomeUnknown()`. BE: PostgreSQL mất kết nối → 503 (không lộ chi tiết). FE: bỏ `UNKNOWN_ERROR` | `app.test.ts` (3 ca), `shared-helpers.test.ts`, `http.test.ts` |
| **C12** | Business service chưa dùng helper datetime / db-errors | Mọi mapper DTO dùng `toIsoDateTime` / `toIsoDateTimeOrNull`; API-02 map `isUniqueViolation(e, 'dining_sessions_one_active_per_table_idx')` → 409; API-10 map `payments_session_id_unique` → 409 (lưới an toàn sau khóa) | Test: `openedAt`/`orderedAt` khớp `+07:00`; 10 request mở bàn đồng thời → 1×201 + 9×409 |
| **CI** | Chưa có Database Check | Job `database`: `postgres:16` → kiểm schema drift (`drizzle-kit generate` không sinh file mới) → `db:migrate` → `db:verify` (25 ca) → `npm test` có `DATABASE_URL`. Thêm vào `needs` của Merge Gate | Mô phỏng cục bộ đúng các bước: **xanh** (mục 3). **Chưa chạy trên GitHub Actions** |

> **C10 là thay đổi `shared/contract.ts`** → cần TV1 duyệt nghiệp vụ, TV4 đồng thẩm định, và bổ sung dòng vào `CONTRACT.md` §12 + `CHANGELOG.md` (đề xuất **CR-06**). Mã nghiệp vụ cũ **giữ nguyên 100%**.

## 3. Lệnh kiểm tra đã chạy (commit `6909cf5`, PostgreSQL 16.15)

| Lệnh | Kết quả |
|---|---|
| `node scripts/check-contract.mjs` | ✓ 2/2 cặp FE ≡ BE |
| `frontend`: `npm ci` · `npm run typecheck` · `npm test` · `npm run build` | ✓ · ✓ · **34/34** · ✓ |
| `backend`: `npm ci` · `npm run typecheck` · `npm test` (không DB) | ✓ · ✓ · **25 passed, 20 skipped** (test DB tự bỏ qua) |
| `backend`: chuỗi Database Check trên DB sạch | drift ✓ · `db:migrate` ✓ · `db:verify` **25/25** · `npm test` **45/45** |

Ca chạy trên PostgreSQL thật (`integration.db.test.ts`): UC-01 AC-01..04, 06..15, 17 · UC-02 snapshot giá khi đổi giá menu, replay/conflict, C05, chống tràn INT32, 5 lượt gọi song song → round 1..5 · UC-03/04/05 bảng bếp, thứ tự guard API-07, `rejectReason` trim/blank, hủy sau `PREPARING` → 409 · UC-06/07 chỉ tính `SERVED` (cả món 0 ₫), replay sau `CLOSED`, `PAYMENT_ALREADY_EXISTS`, 5 thanh toán song song → đúng 1 Payment · UC-06a phiên toàn hủy/hết đóng không Payment, giữ lịch sử.

## 4. Kết quả E2E 2 thiết bị (TV3-06)

Môi trường: 1 máy chạy PostgreSQL 16.15 + Express `:3000` + Vite `:5173` (proxy `/api`), `VITE_USE_MOCK` tắt. Hai thiết bị mô phỏng bằng 2 phiên trình duyệt Chromium độc lập (Playwright): **Mobile 390×844 — WAITER**, **Desktop 1280×800 — MANAGER**. DB khởi tạo bằng `npm run db:seed` của TV4.

| # | Bước | Thiết bị | Endpoint | Kết quả |
|---|---|---|---|---|
| 1 | Mở bàn B05 (3 khách) | Mobile | API-02 | ✓ phiên mới `OPEN` |
| 2 | Desktop thấy B05 "Đang phục vụ" | Desktop | API-01 (poll) | ✓ sau **3,33 s** |
| 3 | Gọi 2 Bia hơi + 1 Đậu phụ rán; **phản hồi lần 1 bị chặn sau khi BE đã ghi** (giả lập mất Wi-Fi); người dùng sửa giỏ rồi bấm "Thử lại" | Mobile | API-04 | ✓ lần 2 gửi **cùng key + cùng payload cũ**, nhận replay 201; DB: **1 Order / 2 dòng** (C02) |
| 4 | Bảng bếp thấy 2 món của B05 | Desktop | API-06 (poll) | ✓ |
| 5 | Bia: Nhận làm → Xong | Desktop | API-07 | ✓ Mobile hiện "Đã mang" sau **2,83 s** |
| 6 | Đậu phụ: Hết món (lý do "Hết đậu phụ") | Desktop | API-07 | ✓ Mobile hiện "Hết món (Từ chối)" sau **3,31 s** |
| 7 | Xác nhận "Đã mang" → nút "Yêu cầu thanh toán" bật | Mobile | API-07, API-05 | ✓ theo `summary.canRequestBill` |
| 8 | Yêu cầu thanh toán | Mobile | API-08 | ✓ Desktop thấy "Chờ thanh toán" sau **3,33 s** |
| 9 | Phiếu tính tiền | Desktop | API-09 | ✓ 30.000 ₫ (Bia 2 × 15.000 `SERVED`; Đậu phụ `REJECTED` = 0 ₫) |
| 10 | Xác nhận thu tiền mặt & đóng bàn | Desktop | API-10 | ✓ Mobile thấy B05 "Trống" sau **3,34 s** |

**Dữ liệu DB sau cùng:** `payments` = `30000 | CASH | PAID` · phiên `CLOSED`, `closed_at` có giá trị · `Bia hơi: SERVED 2×15000`, `Đậu phụ rán: REJECTED 1×40000`. Không có lỗi JavaScript trên cả 2 trang.

Ảnh minh chứng (ngoài repo, đưa lên Drive): `01_desktop_B05_occupied`, `02_mobile_order_retry`, `03_desktop_kitchen`, `04_mobile_ready_rejected`, `05_desktop_billing`, `06_desktop_bill`, `07_mobile_B05_available`.

## 5. Đo độ trễ đồng bộ TV3-07 (Desktop → Mobile)

Desktop chuyển món `PREPARING → READY` qua API thật; đo từ lúc API trả 200 tới lúc Mobile hiện nút "Đã mang". 10 lần, mỗi lần lệch pha khác nhau so với nhịp poll:

| Mẫu (ms) | Min | Trung bình | Max |
|---|---|---|---|
| 3361 · 2317 · 1817 · 1302 · 198 · 2839 · 1815 · 1309 · 806 · 2829 | **198 ms** | **1,86 s** | **3,36 s** |

Kết quả phù hợp thiết kế polling 3 s (TECH-03): độ trễ = phần còn lại của chu kỳ poll + thời gian request (~0,1–0,4 s), tối đa ≈ 1 chu kỳ. Đo trên localhost; **chưa đo qua Wi-Fi thật** với điện thoại.

## 6. Việc cần phối hợp

| Với | Nội dung |
|---|---|
| **TV4 — Việt** | (1) Review / tiếp quản 4 file repository (mục 1). Hàm UC-01 so với §6.5: có `findTablesWithActiveSessions`, `findTableById`, `findActiveSessionByTableId`, `insertDiningSession`; **chi tiết phiên lấy bằng `findSessionWithTable` + `findOrdersBySession` + `findItemsBySession` + `findPaymentBySession`** thay cho 1 hàm `findSessionDetail` — đề nghị chốt tên. (2) `withSessionLock` đang dùng `getDb()` singleton, chưa nhận `db` truyền vào — đủ dùng, nhưng nếu muốn test song song nhiều DB thì cần thêm tham số. (3) Đồng thẩm định C10 (`contract.ts`). |
| **TV2 — Thanh** | `useIdempotentAction` đổi chữ ký: `useIdempotentAction((key, payload) => api.xxx(..., payload, key))` rồi gọi `run(payload)`. Hai màn M-03, D-03 đã sửa tối thiểu (chỉ chỗ gọi hook + thông báo "Thử lại"); khi làm lại UI giữ nguyên cách gọi này. Nên khóa sửa giỏ khi `submit.unresolved` khác `null`. |
| **TV1 — An** | Duyệt C10 (CR-06 đề xuất); nghiệm thu M1 theo AC-01..17 (AC-05 BILLING và AC-16 Mobile→Desktop đã có trong E2E bước 2, 8). |
| **TV5 — Đức Anh** | Dùng `npm run db:seed` / `db:seed:qa` của TV4 + kịch bản mục 4 để chạy lại trên 2 thiết bị thật qua Wi-Fi và ghi log/ảnh. |

## 7. Giới hạn & phần chưa làm

- **CI Database Check chưa chạy trên GitHub Actions** (nhánh chưa push lúc viết báo cáo); mới mô phỏng các bước trên PostgreSQL 16.15 cục bộ.
- E2E dùng 2 phiên trình duyệt trên cùng máy, **chưa chạy với điện thoại thật qua Wi-Fi** (hướng dẫn ở báo cáo v1 mục 6 vẫn đúng; giờ thêm `DATABASE_URL` trong `backend/.env` là backend chạy thật).
- Repository là **bản nháp chờ TV4 review**, chưa được TV4 xác nhận.
- `UC-03` (hủy món) và `UC-06a` (đóng không thanh toán) đã chạy trong test tích hợp; theo Baseline chúng thuộc M5 nên chưa đưa vào kịch bản E2E chính.
- Giao diện 6 màn hình vẫn là bản khung của TV3; UI thật của TV2 chưa có trên remote để kiểm tích hợp (`W4C-TV2-01`).
