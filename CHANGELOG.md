# CHANGELOG

Mọi thay đổi đáng chú ý đối với hợp đồng hệ thống (`CONTRACT.md`) và nền tảng kỹ thuật của kho lưu trữ `PT-TKHT` được ghi nhận tại đây.

## [CR-06 & W4–W5 Integration Control] — 2026-12-22

> **Thẩm quyền:** TV1 (An — BA & Team Leader) phê duyệt `CR-06` và chốt quyết định tích hợp `INT-01..INT-12`; yêu cầu đồng thẩm định kỹ thuật từ TV3 (Huy) & TV4 (Việt) và đối chiếu QA từ TV5 (Đức Anh). Toàn bộ 18 mã lỗi nghiệp vụ, 11 endpoint, DTO, Enum, State Machine và công thức thanh toán của `CONTRACT v2.1` được **giữ nguyên 100%**.

### Change Request `CR-06` — Error Category & Infrastructure/Client Error Codes (`INT-03`)
- Bổ sung chính thức vào [CONTRACT.md §12](./CONTRACT.md#12-error-catalog--precedence) nhóm mã lỗi hạ tầng máy chủ (`ENDPOINT_NOT_FOUND` 404, `INTERNAL_ERROR` 500, `SERVICE_UNAVAILABLE` 503, `NOT_IMPLEMENTED` 501 chỉ cho scaffold) và nhóm mã lỗi chỉ phía Client (`NETWORK_ERROR`, `REQUEST_TIMEOUT`, `INVALID_RESPONSE`), đồng bộ 1:1 với `frontend/src/shared/contract.ts` và `backend/src/shared/contract.ts`.
- Nghiêm cấm sử dụng mã hạ tầng/client thay cho lỗi tài nguyên `404 *_NOT_FOUND` hoặc lỗi nghiệp vụ `409`, và không lộ thông tin DB/stack trace/credential cho client.

### Integration Conflict Decisions & Governance (`A-01`, `A-03`, `A-04`, `A-06..08`)
- Cập nhật [docs/W4_Implementation_Baseline_v1.md](./docs/W4_Implementation_Baseline_v1.md) bổ sung bảng quyết định xung đột `INT-01..INT-12`, chuẩn hóa signature hook `useIdempotentAction(scope, send)` cho 5 file FE giao nhau (`INT-01`), bảng đối chiếu Activity/Use Case (`UC-01/02/04/07` lồng `UC-05/06`), Milestone Acceptance Tracker theo SHA thực tế (`main 7d2a2cf`) và khung chốt báo cáo bảo vệ.
- Cập nhật [CONTRIBUTING.md](./CONTRIBUTING.md) đồng bộ với workflow CI 4 jobs (`Contract Check`, `Frontend Check`, `Backend Check`, `Database Check (PostgreSQL 16)` → `Merge Gate`), sửa quy ước tái sử dụng 1 nhánh/thành viên (`feature/TV2-ui-4uc`) và bổ sung chính sách bảo vệ nhánh `main` (`A-03`).

## [W4 Implementation Baseline v1.0] — 2026-12-18

> **Lưu ý:** Toàn bộ hợp đồng nghiệp vụ & kỹ thuật trong `CONTRACT.md` (`v2.1` + `CR-01..05`) — bao gồm Business Rules, mã định danh (`UC`, `FR`, `BR`, `API`), 11 endpoint, DTO, Enum, Error Code, State Machine và công thức thanh toán — được **giữ nguyên không thay đổi**.

### Implementation Scope & Governance (W4C-TV1-01, W4C-TV1-02, W4C-TV1-04)
- Ban hành [docs/W4_Implementation_Baseline_v1.md](./docs/W4_Implementation_Baseline_v1.md) chính thức hóa định hướng triển khai theo chiều sâu từ Tuần 4:
  - **4 Use Case trọng tâm:** `UC-01`, `UC-02`, `UC-04`, `UC-07`.
  - **2 Use Case hỗ trợ bắt buộc (nối luồng E2E):** `UC-05`, `UC-06`.
  - **2 Use Case ưu tiên triển khai sau (M5):** `UC-03`, `UC-06a` (giữ nguyên trong Contract/Baseline, không tự ý xóa).
- Làm rõ ranh giới phân tầng Backend để tránh chồng chéo và chờ đợi giữa TV3 và TV4:
  - **TV3 (Huy):** API Layer + **Business Service Layer** (logic nghiệp vụ, validation, phân quyền, idempotency, điều phối transaction, thay thế `notImplementedServices` theo từng milestone).
  - **TV4 (Việt):** Database + **Repository / Data Access Layer** (Drizzle ORM, schema/migration/seed, `withSessionLock`, khóa dữ liệu, rollback, QA fixtures).
- Chốt lộ trình cuốn chiếu **Vertical Slice (`M0–M5`)**, **Definition of Done**, **M1 Acceptance Gate** và hoàn thiện đặc tả chi tiết + 17 Acceptance Criteria cho `UC-01`.
- Cập nhật đồng bộ [CONTRACT.md](./CONTRACT.md), [README.md](./README.md), [CONTRIBUTING.md](./CONTRIBUTING.md) và comment phân công trong `backend/src/shared/services.ts` (giữ nguyên `docs/W2_W3_TEAM_Master_Baseline_v1.md` để truy vết lịch sử).

## [Unreleased] — Modular Repository Foundation (Baseline v2.1 / Master Baseline v1.0)

### Architecture & Repository Structure
- Hợp nhất scaffold kỹ thuật từ `feature/TV3-02-api-contract-scaffold` vào nền tảng **Modular Monolith** gồm đúng 4 business modules: `tables`, `ordering`, `service`, `billing` trên cả `frontend/src/modules/` và `backend/src/modules/`.
- Gom các thành phần dùng chung xuyên module về `frontend/src/shared/` và `backend/src/shared/` (contract, DTO, HTTP middleware, idempotency payload hashing, API client, polling hooks, UI primitives).
- Hợp nhất tài liệu hệ thống vào bộ tài liệu gốc (`README.md`, `CONTRACT.md`, `AGENTS.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `.github/pull_request_template.md`) và bổ sung `docs/W2_W3_TEAM_Master_Baseline_v1.md` làm tài liệu đối chiếu quy ước chung của nhóm.
- Loại bỏ tài liệu trùng lặp (`docs/00_CONTRACT_v2.0.md`, `docs/api-contract.md`) sau khi toàn bộ quy tắc hợp lệ đã được hợp nhất vào `CONTRACT.md` (lịch sử vẫn được bảo toàn trong Git).

### Contract & Business Rule Alignment (v2.0 → v2.1 + CR-01..05 + A.8)
- **Billing & Close-without-Payment Guards:**
  - `API-08` (`bill-request`): yêu cầu phiên `OPEN`, `pendingCount === 0`, `servedCount > 0`.
  - `API-10` (`payments`): yêu cầu `MANAGER`, phiên `BILL_REQUESTED`, `pendingCount === 0`, `servedCount > 0`, chưa có `Payment` thành công (trừ replay hợp lệ).
  - `API-11` (`close-empty`, nhãn UI *"Đóng phiên không thanh toán"*): yêu cầu phiên `OPEN`, `pendingCount === 0`, `servedCount === 0`; cho phép đóng phiên toàn `CANCELLED`/`REJECTED` và giữ nguyên lịch sử `Orders`/`OrderItems` không tạo `Payment`.
  - Món `SERVED` giá `0` VND vẫn bắt buộc đi qua `API-08` → `API-10` (tạo `Payment` bằng `0`), không được đóng qua `API-11`.
  - Cập nhật `SessionDetailDto.summary.canRequestBill` và `canCloseEmpty` theo `pendingCount` & `servedCount` (không dựa vào `orders.length` hay `grandTotal === 0`).
- **Idempotency & Validation:**
  - Bổ sung mã lỗi `409 IDEMPOTENCY_KEY_CONFLICT` khi trùng `(route, sessionId, idempotencyKey)` đã thành công nhưng khác payload chuẩn hóa.
  - Chuẩn hóa giới hạn `Idempotency-Key` tối đa `128` ký tự (thiếu/blank → `400 IDEMPOTENCY_KEY_REQUIRED`; >128 → `400 VALIDATION_ERROR`), ID trong miền `INTEGER` PostgreSQL (`1 .. 2_147_483_647`), và chống tràn INT32 bảo thủ cho tổng giá trị gốc phiên.
  - Chuẩn hóa thứ tự kiểm tra lỗi cho `API-07` (`OPEN` → cặp chuyển hợp lệ → quyền role) và các endpoint ghi khác.
- **Tech Stack Decisions (A.8):**
  - Chốt **PostgreSQL 16 + Drizzle ORM** cho tầng dữ liệu tập trung (`backend/src/db/`).
  - Bổ sung hàm băm payload `SHA-256` chuẩn hóa JSON (`backend/src/shared/idempotency.ts`).
  - Bổ sung các regression test cho toàn bộ quy tắc đã điều chỉnh trong `frontend/src/mock/contract.test.ts` và `backend/src/app.test.ts`.

## [0.1.0] — Week 1 Freeze & Week 2 Technical Scaffold
- Khởi tạo `00_CONTRACT v2.0` (freeze Tuần 1) trên `main`.
- Xây dựng scaffold Frontend (React + Vite + TypeScript + Mock Server + 6 màn hình khung) và Backend (Express + TypeScript + Zod + 11 endpoint khung trả `501`) trên nhánh `feature/TV3-02-api-contract-scaffold`.
