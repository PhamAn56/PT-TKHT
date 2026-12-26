# W4–W5 · TV3 — Báo cáo tích hợp Backend v3 (B-01 → B-04)

| Mục | Nội dung |
|---|---|
| Người thực hiện | TV3 — Phạm Quốc Huy |
| Ngày | 26/12/2026 |
| Nhánh | `feature/integration-fe-be` |
| Baseline | `main` @ `1b450f4` (PR #10, #12 đã merge, `CR-06` đã duyệt) + `feature/TV4-database-schema` @ `f772511` |
| Bổ sung cho | [v2](./W4_TV3_Integration_Report_v2.md) — kết quả E2E và độ trễ ở v2 vẫn là số đo **localhost** |
| Trạng thái | Code và test xong ở máy cục bộ; **chờ CI PostgreSQL 16 và review của TV4, TV1** |

## 1. Conflict đã xử lý

| ID | Lỗi tái hiện được trước khi sửa | Cách sửa |
|---|---|---|
| `INT-02` | `response_body` lưu DTO thô, replay bỏ qua `status_code` đã lưu | `saveReplay` lưu và trả chính `{ statusCode: 201, body: { data } }`; `findReplay` trả lại nguyên bản ghi; route gửi thẳng, không bọc lần hai. Body HTTP phía client **không đổi** |
| `INT-06` | Thiếu test, không phát hiện lỗi code | TV4 đã thêm rollback và same-key (`atomicity.db.test.ts`). TV3 thêm các điểm ghi còn thiếu (`orders`, `payments`, API-07), retry cùng key sau rollback, và kiểm `500` không lộ nội dung lỗi DB |
| `INT-12` | API-05 trả phiên `BILL_REQUESTED` kèm Payment `PAID`; API-09 và API-01 trả phiên `OPEN` với dòng món của phiên bản sau | API-01/05/09 đọc trong `withReadSnapshot` của TV4 (`REPEATABLE READ`, `READ ONLY`), không thêm khóa ghi |

Bản ghi `idempotency_keys` tạo trước thay đổi này còn ở dạng DTO thô: DB demo cũ cần seed lại trước khi thử replay.

## 2. Bảng API / guard / transaction (B-02)

Trước các guard dưới đây luôn là: `X-Role` → quyền endpoint → `Idempotency-Key` (API-04/10) → Zod. Service do TV3 sở hữu, repository do TV4 sở hữu.

| API | Guard theo thứ tự | Transaction |
|---|---|---|
| 01 | — | Snapshot chỉ đọc |
| 02 | `TABLE_NOT_FOUND` → `SESSION_ALREADY_ACTIVE` (từ `23505` đúng constraint) | Một câu `INSERT`, dựa vào partial unique index |
| 03 | — | Một câu `SELECT` |
| 04 | replay/conflict → `SESSION_NOT_FOUND` → `MENU_ITEM_NOT_FOUND` → `SESSION_NOT_OPEN` → `MENU_ITEM_UNAVAILABLE` → `VALIDATION_ERROR` (tràn INT32, gồm cả lịch sử) | Khóa phiên; Order + OrderItem + replay |
| 05 | `SESSION_NOT_FOUND` | Snapshot chỉ đọc |
| 06 | — | Một câu `SELECT` |
| 07 | `ORDER_ITEM_NOT_FOUND` → `SESSION_NOT_OPEN` → `INVALID_STATUS_TRANSITION` → `FORBIDDEN_ROLE` | Khóa phiên, đọc lại và khóa dòng món |
| 08 | `SESSION_NOT_FOUND` → `SESSION_NOT_OPEN` → `ITEMS_NOT_SERVED` → `SESSION_EMPTY` | Khóa phiên |
| 09 | `SESSION_NOT_FOUND` | Snapshot chỉ đọc |
| 10 | replay/conflict → `SESSION_NOT_FOUND` → `PAYMENT_ALREADY_EXISTS` → `SESSION_NOT_BILL_REQUESTED` → `ITEMS_NOT_SERVED` → `SESSION_EMPTY` | Khóa phiên; Payment + `CLOSED` + replay |
| 11 | `SESSION_NOT_FOUND` → `SESSION_NOT_OPEN` → `ITEMS_NOT_SERVED` → `SESSION_NOT_EMPTY` | Khóa phiên |

## 3. AC có thêm test trên PostgreSQL

- **Rollback:** AC-02.21, AC-03.12, AC-06.15.
- **Phòng vệ và 404:** AC-06.17, AC-06.18, AC-06.19.
- **Race:** AC-02.17 (với API-11), AC-03.11, AC-04.07a/b, AC-06.10, AC-06.14, AC-06.16a/b. Mỗi ca chấp nhận mọi thứ tự khóa hợp lệ, không giả định luôn một thành công một thất bại.
- **Chưa có test race:** AC-04.07c (API-07 với API-10), AC-06.16c (API-10 với API-11).

## 4. Kết quả đã chạy (26/12/2026, Windows, Node 26, PostgreSQL **17.11**, DB riêng `qbh_test`)

| Lệnh | Kết quả |
|---|---|
| Backend `npm test` có DB, **trước** khi sửa service | 74 passed, **5 failed** (2 ca INT-02, 3 ca INT-12) |
| Backend `npm test` có DB, sau khi sửa | **79/79**, chạy 3 lần liên tiếp |
| Backend `npm test` không DB | 25 passed, 54 skipped |
| Backend `typecheck` · `db:migrate` · schema drift | ✓ · ✓ · không lệch |
| `db:verify:qa` (ngay sau `db:seed:qa`) · `db:verify` | 9/9 · 25/25 |
| Frontend `typecheck` · `npm test` · `build` | ✓ · 34/34 · ✓ |
| `check-contract.mjs` · `git diff --check` | 2/2 · ✓ |

Máy này dùng PostgreSQL 17 và Node 26; kết quả trên PostgreSQL 16 và Node 22 lấy theo CI **Database Check**.

`backend/vitest.config.ts` mới: test DB chỉ chạy khi `DATABASE_URL` được truyền từ shell hoặc CI. Trước đó `npm test` tự đọc `backend/.env` và TRUNCATE luôn DB demo.

## 5. Not Run / còn chờ

- E2E hai thiết bị qua Wi-Fi trên UI cuối (`INT-10`): chờ PR UI merge.
- Đồng bộ UML với code cuối (B-06, `INT-07`): chưa làm.
- CI chưa gọi `db:verify:qa` ngay sau `db:seed:qa` (`INT-09`): thuộc `.github/workflows`, đề nghị TV1.
- TV4 review các thay đổi dùng `withReadSnapshot` và định dạng `response_body`.
