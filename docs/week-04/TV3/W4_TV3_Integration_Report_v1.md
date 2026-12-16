# W4 · TV3 — Báo cáo tích hợp FE ↔ BE v1 (TV3-06, TV3-07)

| Mục | Nội dung |
|---|---|
| Người thực hiện | TV3 — Phạm Quốc Huy |
| Ngày | 12/12/2026 |
| Nhánh | `feature/integration-fe-be` (tách từ `main` @ `ab64195`) |
| Phụ thuộc | TV4-06 (business service thật), TV2-06 (UI responsive), `feature/TV4-database-schema` (schema/seed) |
| Trạng thái | **Đã chuẩn bị phần tích hợp. Chưa chạy được luồng end-to-end** vì backend trên `main` vẫn trả `501 NOT_IMPLEMENTED` |

> Tài liệu chỉ ghi kết quả đã chạy thật. Bước nào chưa chạy thì để **Chưa chạy**, không ghi Pass.

---

## 1. Phạm vi tuần 4

| Mã | Việc | Định nghĩa xong | Trạng thái |
|---|---|---|---|
| TV3-06 | Ghép Mobile ↔ Desktop qua API thật | Luồng mở bàn → gọi món → bếp → phục vụ → yêu cầu bill → thanh toán → bàn Trống chạy trên BE + PostgreSQL, 2 thiết bị, `VITE_USE_MOCK=false` | Phía FE đã sẵn sàng · **chờ TV4-06** |
| TV3-07 | Desktop đổi trạng thái món, Mobile nhận trạng thái mới | D-02 (API-06/07) đổi `NEW→PREPARING→READY`/`REJECTED`; M-02 thấy thay đổi ≤ 1 chu kỳ 3 s | Mã FE đúng thiết kế (mục 3) · **chưa đo trên BE thật** |

---

## 2. Việc đã làm trên nhánh này

| Commit | Nội dung | Lý do tích hợp |
|---|---|---|
| `fix(mock)` | Bỏ import `isPending` thừa (cherry-pick từ `feature/TV3-04-sequence-architecture`) | `main` đang đỏ typecheck/build frontend |
| `fix(shared)` | Lớp HTTP FE: timeout 10 s → `NETWORK_ERROR`; body không phải JSON không còn ném `SyntaxError`; 2xx thiếu `{ data }` → `UNKNOWN_ERROR`; chặn bấm đúp bằng ref | Khi chạy BE thật trên Wi-Fi: request treo không bao giờ kết thúc; proxy Vite trả 500/502 không phải JSON khi BE tắt; bấm đúp nhanh có thể gửi 2 request |
| `feat(shared)` | `backend/src/shared/datetime.ts` (`toIsoDateTime` +07:00), `backend/src/shared/db-errors.ts` (`isUniqueViolation`) | Cột `TIMESTAMPTZ` đọc ra `Date` sẽ serialize thành `...Z`, lệch CONTRACT §10. drizzle-orm 0.45 bọc lỗi pg trong `DrizzleQueryError`, nên `23505` nằm ở `err.cause`; nếu không xử lý, API-02/API-10 sẽ trả 500 thay vì 409 |

**Đề nghị TV4** dùng 2 helper trên trong mapper DTO và khi bắt lỗi ở API-02 (`dining_sessions_one_active_per_table_idx` → `SESSION_ALREADY_ACTIVE`) và API-10 (`payments_session_id_unique` → `PAYMENT_ALREADY_EXISTS`).

---

## 3. Rà soát phía FE theo CONTRACT (đọc mã trên `main`)

| Hạng mục | Yêu cầu | Hiện trạng |
|---|---|---|
| 11 endpoint | `frontend/src/shared/api/endpoints.ts` | ✓ đủ 11 hàm, đúng method/path |
| `X-Role` | Gắn ở mọi request | ✓ `request()` luôn gắn, lấy từ tài khoản demo hoặc theo route |
| `Idempotency-Key` | API-04, API-10; giữ key khi lỗi/timeout, key mới sau khi thành công | ✓ `useIdempotentAction`; timeout giờ cũng giữ key (commit `fix(shared)`) |
| Wrapper | `{ data }` / `{ error: { code, message } }` | ✓ (kèm kiểm tra wrapper thành công) |
| Polling §16 | M-01/D-01 → API-01 · M-02 → API-05 · D-02 → API-06 · D-03 → API-05 + API-09 | ✓ đúng endpoint, chu kỳ 3000 ms, dừng khi `document.hidden`, chạy lại khi tab hiện |
| Refresh sau mutation | Gọi lại ngay sau thao tác ghi | ✓ M-01, M-02, D-02, D-03 gọi `refresh()` |
| Nút theo flag BE | `canRequestBill`, `canCloseEmpty`, `nextStatusesFor()` | ✓ M-02, D-02, D-03 không tự suy từ `orders.length` / `grandTotal` |
| M-02 đọc API-09 khi xem bill | §16 | ⚠ M-02 chưa hiển thị phiếu tính tiền từ API-09 — **chuyển TV2** (UI) |
| Thông báo lỗi theo `error.code` | Tiếng Việt cho 400/403/404/409 | ✓ ưu tiên message từ BE, có bảng dự phòng cho một số mã |

### TV3-07 — độ trễ lý thuyết
- D-02 bấm chuyển trạng thái → `refresh()` ngay trên Desktop.
- M-02 poll API-05 mỗi 3 s → Mobile thấy thay đổi sau tối đa ~3 s + thời gian một request.
- **Chưa có số đo thật** — sẽ đo khi có BE (mục 6).

---

## 4. Lệnh kiểm tra đã chạy (12/12/2026)

| Lệnh | Kết quả |
|---|---|
| `node scripts/check-contract.mjs` | ✓ 2/2 (`contract.ts`, `dto.ts` FE ↔ BE giống hệt) |
| `frontend: npm run typecheck` | ✓ |
| `frontend: npm test` | ✓ 27/27 (contract 20 + http 7) |
| `frontend: npm run build` | ✓ |
| `backend: npm run typecheck` | ✓ |
| `backend: npm test` | ✓ 19/19 (app 11 + shared helpers 8) |

### 4.1. Nhánh schema TV4 (`feature/TV4-database-schema` @ `2b8e4cf`, chạy trên worktree tạm, không sửa nhánh)

| Lệnh | Kết quả |
|---|---|
| `npm run typecheck` | ✓ |
| `npm test` | ✓ 13/13 |
| `drizzle-kit migrate` | ✓ trên **PGlite in-memory** (chưa phải PostgreSQL 16 thật) |
| `db:verify` | ✓ 25/25 ca ràng buộc |
| `db:seed`, `db:seed:qa` | ✓ |

---

## 5. Lỗi / lệch tích hợp đã phát hiện

| # | Bước | Mô tả | Kỳ vọng theo CONTRACT | Owner | Trạng thái |
|---|---|---|---|---|---|
| I-01 | Build | `main` đỏ typecheck FE do import `isPending` thừa | Build xanh | TV3 | Đã sửa (cherry-pick) |
| I-02 | Mọi API ghi | Backend `main` trả `501 NOT_IMPLEMENTED` | Service thật | TV4 | **Blocker** — chờ TV4-06 |
| I-03 | API-02, API-10 | Lỗi `23505` bị Drizzle bọc trong `cause` | `409 SESSION_ALREADY_ACTIVE` / `PAYMENT_ALREADY_EXISTS` | TV4 (dùng helper TV3) | Đã có helper, chờ service áp dụng |
| I-04 | Mọi DTO có giờ | `Date` serialize ra `Z` | ISO 8601 `+07:00` | TV4 (dùng helper TV3) | Đã có helper, chờ service áp dụng |
| I-05 | API-07 | `order_items.updated_at` không có trigger | `updatedAt` đổi khi chuyển trạng thái | TV4 | Ghi chú cho service |
| I-06 | Seed demo | Seed TV4 (B01–B06; menu Bia hơi, Gà nướng, Chân gà, Nước lọc 0đ, Món tạm hết, Đậu phụ rán, Trà đá) **khác** dữ liệu trong `TV5-05` (B01–B10, Nước ngọt 12.000, Đậu phộng 25.000, phiên `SES-DEMO-01..04` với tổng 125.000/350.000) | Một bộ seed thống nhất cho demo | TV4 + TV5 | Cần chốt |
| I-07 | Kịch bản demo | `TV5-05` dùng mã phiên dạng `SES-xxx`, nhưng `id` là số nguyên (CONTRACT §8, §10) | `/m/sessions/{id}` với id số | TV5 | Cần sửa kịch bản |
| I-08 | DEMO-12 | Checklist TV5 yêu cầu "hiển thị key trên màn hình"; UI hiện chưa có | Không bắt buộc theo CONTRACT | TV2 + TV5 | Cần chốt có làm không |
| I-09 | Lỗi ngoài catalog | BE trả `NOT_FOUND` (path lạ) và `INTERNAL_ERROR` (500), không có trong §12 | — | TV1 quyết định | TV4 đã nêu trong `docs/api-contract.md` §0 |

---

## 6. Hướng dẫn chạy demo 2 thiết bị (khi TV4-06 xong)

Cấu hình đã có trên `main`: Vite `host: true`, cổng `5173`, proxy `/api` → `http://localhost:3000`; Express listen `0.0.0.0:3000`.

1. **CSDL:** cài PostgreSQL 16, tạo DB `quan_bia_hoi`. Trong `backend/`: `cp .env.example .env`, sửa `DATABASE_URL`.
2. **Migrate + seed** (trong `backend/`):
   ```bash
   npm ci
   npm run db:migrate
   npm run db:verify      # phải 25/25
   npm run db:seed        # CẢNH BÁO: xóa toàn bộ dữ liệu cũ
   ```
3. **Chạy BE:** `npm run dev` → `http://0.0.0.0:3000/api/v1`. Kiểm tra `curl http://localhost:3000/health`.
4. **Chạy FE với BE thật** (trong `frontend/`): `npm run dev`. Không có biến `VITE_USE_MOCK` thì mặc định gọi BE thật; mock chỉ bật khi chạy `npm run dev:mock`. Không tạo `.env.local` vì `.gitignore` hiện chỉ chặn đúng file `.env`.
5. **Lấy IP laptop:** `ipconfig` → mục Wi-Fi, IPv4 (vd. `192.168.1.23`).
6. **Mở firewall Windows** cho cổng 5173 (chạy PowerShell quyền Admin, một lần):
   ```powershell
   New-NetFirewallRule -DisplayName "Vite 5173" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow -Profile Private
   ```
   Mạng Wi-Fi phải ở chế độ **Private**. Không cần mở 3000 vì điện thoại đi qua proxy Vite.
7. **Điện thoại:** `http://<IP>:5173/` → chọn tài khoản WAITER → `/m/tables`. **Laptop:** `http://localhost:5173/` → MANAGER → `/admin/tables`.
8. Chạy `TV5-05` DEMO-01 → DEMO-14; ghi kết quả vào mục 7.

**Đo độ trễ TV3-07:** Desktop bấm `PREPARING → READY` và bấm giờ; ghi thời điểm Mobile đổi nhãn. Lặp lại 10 lần, ghi min/trung bình/max.

---

## 7. Kết quả end-to-end (điền khi chạy được)

| Bước | Endpoint | Thiết bị | Kết quả | Ghi chú |
|---|---|---|---|---|
| Mở bàn | API-02 | Mobile | Chưa chạy | Chờ TV4-06 |
| Gọi món | API-03, API-04 | Mobile | Chưa chạy | |
| Bếp cập nhật | API-06, API-07 | Desktop | Chưa chạy | |
| Mobile thấy trạng thái mới | API-05 (poll) | Mobile | Chưa chạy | Độ trễ đo: — |
| Phục vụ | API-07 | Mobile | Chưa chạy | |
| Yêu cầu bill | API-08 | Mobile | Chưa chạy | |
| Thanh toán | API-10 | Desktop | Chưa chạy | |
| Bàn về Trống | API-01 (poll) | Cả 2 | Chưa chạy | |
