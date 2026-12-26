# W4–W5 · TV3 — Báo cáo tích hợp Backend v3 (B-01 → B-07)

| Mục | Nội dung |
|---|---|
| Người thực hiện | TV3 — Phạm Quốc Huy |
| Ngày | 26/12/2026 |
| Nhánh | `feature/integration-fe-be` |
| Baseline | `main` @ `1b450f4` (PR #10, #12 đã merge, `CR-06` đã duyệt) + `feature/TV4-database-schema` @ `f772511` |
| Bổ sung cho | [v2](./W4_TV3_Integration_Report_v2.md) — kết quả E2E và độ trễ ở v2 vẫn là số đo **localhost** |
| Trạng thái | PR #14. CI trên `19ccd3e` xanh cả 5 job, gồm Database Check (PostgreSQL 16); các commit sau đó chờ CI chạy lại. **Chờ review của TV4 và TV1** |

## 1. Conflict đã xử lý

| ID | Lỗi tái hiện được trước khi sửa | Cách sửa |
|---|---|---|
| `INT-02` | `response_body` lưu DTO thô, replay bỏ qua `status_code` đã lưu | `saveReplay` lưu và trả chính `{ statusCode: 201, body: { data } }`; `findReplay` trả lại nguyên bản ghi; route gửi thẳng, không bọc lần hai. Body HTTP phía client **không đổi** |
| `INT-06` | Thiếu test, không phát hiện lỗi code | TV4 đã thêm rollback và same-key (`atomicity.db.test.ts`). TV3 thêm các điểm ghi còn thiếu (`orders`, `payments`, API-07), retry cùng key sau rollback, và kiểm `500` không lộ nội dung lỗi DB |
| `INT-12` | API-05 trả phiên `BILL_REQUESTED` kèm Payment `PAID`; API-09 và API-01 trả phiên `OPEN` với dòng món của phiên bản sau | API-01/05/09 đọc trong `withReadSnapshot` của TV4 (`REPEATABLE READ`, `READ ONLY`), không thêm khóa ghi |

Bản ghi `idempotency_keys` cũ ở dạng DTO thô vẫn replay đúng `{ data }` (TV1 bổ sung ở `19ccd3e`, có test).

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
- **Race:** AC-02.17 (với API-11), AC-03.11, AC-04.07a/b/c, AC-06.10, AC-06.14, AC-06.16a/b/c. Mỗi ca chấp nhận mọi thứ tự khóa hợp lệ, không giả định luôn một thành công một thất bại.

## 4. Kết quả đã chạy (26/12/2026, Windows, Node 26, PostgreSQL **17.11**, DB riêng `qbh_test`)

| Lệnh | Kết quả |
|---|---|
| Backend `npm test` có DB, **trước** khi sửa service | 74 passed, **5 failed** (2 ca INT-02, 3 ca INT-12) |
| Backend `npm test` có DB, sau khi sửa | 79/79; sau khi thêm AC-04.07c, AC-06.16c và test replay cũ: **83/83**, chạy 3 lần liên tiếp |
| Backend `npm test` không DB | 25 passed, 58 skipped |
| Backend `typecheck` · `db:migrate` · schema drift | ✓ · ✓ · không lệch |
| `db:verify:qa` (ngay sau `db:seed:qa`) · `db:verify` | 9/9 · 25/25 |
| Frontend `typecheck` · `npm test` · `build` | ✓ · 34/34 · ✓ |
| `check-contract.mjs` · `git diff --check` | 2/2 · ✓ |

Máy này dùng PostgreSQL 17 và Node 26; kết quả trên PostgreSQL 16 và Node 22 lấy theo CI **Database Check**.

`backend/vitest.config.ts` mới: test DB chỉ chạy khi `DATABASE_URL` được truyền từ shell hoặc CI. Trước đó `npm test` tự đọc `backend/.env` và TRUNCATE luôn DB demo.

## 5. Tích hợp với UI mới (B-05, 26/12/2026)

Ghép thử cục bộ PR #14 (`19ccd3e`), #13 (`cd43cca`), #15 (`6133772`), #11 (`795dde4`): không xung đột; `check-contract` 2/2; frontend typecheck, 48/48 test và build đạt.

E2E trên bản ghép đó: Microsoft Edge không giao diện, hai phiên trình duyệt tách biệt (WAITER 390px, MANAGER 1366px), API thật và PostgreSQL 17.11, **tất cả trên localhost của một laptop**.

| Luồng | Kết quả |
|---|---|
| UC-01 mở bàn, D-01 cập nhật | Đạt |
| UC-02 mất phản hồi `201`, tải lại trang, gửi lại | Đạt: hai request cùng key và body, DB có 1 Order |
| UC-04, UC-05 chế biến và phục vụ | Đạt |
| UC-06, UC-07 mất phản hồi `201` khi thanh toán, gửi lại | Đạt: 1 Payment, phiên `CLOSED`, bàn `AVAILABLE` |
| UC-06a đóng phiên không thanh toán | Đạt |

Độ trễ đồng bộ đo một lần mỗi ca, trên localhost: 2,8 s (mở bàn), 2,9 s (món sẵn sàng), 2,9 s (yêu cầu bill). Không dùng thay số đo Wi-Fi.

### Lỗi phát hiện, cần TV2 sửa trước khi merge PR #13

**M-03 có thể gọi trùng món khi "Bỏ giữ lượt" lúc mất mạng** (`frontend/src/modules/ordering/MobileOrder.tsx`, `confirmDiscard`).

1. Gửi Order, máy chủ đã ghi nhưng mất phản hồi và mất mạng ngay lúc đó.
2. Bấm "Đã đối soát · Bỏ giữ lượt". Hộp thoại dùng dữ liệu cũ, báo "hiện có **0** lượt đã lưu" trong khi DB đã có 1; nút "Xác nhận đã đối soát" vẫn bấm được.
3. Có mạng lại, gọi lại món: DB có **2 Order**.

Đề xuất: khi bấm "Bỏ giữ", gọi `api.getSession(id)` và chỉ mở nút xác nhận khi lần đọc đó thành công, hiển thị số lượt từ chính kết quả vừa đọc. `billing/Session.tsx` có cùng mẫu; backend chặn thu trùng bằng `409 PAYMENT_ALREADY_EXISTS`, nhưng nên sửa giống nhau.

## 6. UML (B-06)

[UML_Software_Design_v2](../../design/UML_Software_Design_v2.md) của PR #15 được đối chiếu với code và sửa: thứ tự tham số `createOrder`/`pay`, thêm Class thực thể và hàm repository, thêm tầng Repository cùng nhánh lỗi/rollback ở SD-01..04, thêm Deployment và bảng SD → Class → API → Repository. Các khối Mermaid của UML và ERD đều render được bằng Mermaid 11. Không lấy thay đổi `mockServer.ts` từ `feature/TV3-04-sequence-architecture`.

## 7. Not Run / còn chờ

- E2E hai thiết bị thật qua Wi-Fi và độ trễ trên Wi-Fi (`INT-10`).
- TV2 sửa lỗi ở mục 5 và chạy lại ca mất mạng.
- Review: TV4 (`withReadSnapshot`, `response_body`, tên hàm repository trong UML), TV1 (nghiệp vụ, UML).
