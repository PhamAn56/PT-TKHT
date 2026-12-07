# CHANGELOG

Mọi thay đổi đáng chú ý đối với hợp đồng hệ thống (`CONTRACT.md`) và nền tảng kỹ thuật của kho lưu trữ `PT-TKHT` được ghi nhận tại đây.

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
