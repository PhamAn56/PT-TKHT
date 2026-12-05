# quan-bia-hoi — Hệ thống Quản lý Nhà hàng Bia hơi (MVP)

Bản bàn giao **Tuần 2 — TV3 (Huy)**. Bám `docs/00_CONTRACT_v2.0.md` (SSOT).

## Chạy nhanh
```bash
# Frontend chạy độc lập bằng mock (TV2 dựng UI ngay, chưa cần BE)
cd frontend && npm i && npm run dev:mock      # http://<IP-laptop>:5173
# Frontend + Backend thật
cd backend && npm i && npm run dev            # :3000 (hiện trả 501 tới khi TV4 cắm DB)
cd frontend && npm run dev                    # proxy /api → :3000
# Kiểm tra
cd frontend && npm test && npm run typecheck  # 19 test hợp đồng
cd backend  && npm test && npm run typecheck  # 6 test lớp HTTP
node scripts/check-contract.mjs               # 2 bản contract FE/BE phải giống hệt
```
> Mock mode lưu dữ liệu **trong từng tab trình duyệt** → điện thoại và laptop KHÔNG thấy dữ liệu của nhau. Muốn demo 2 thiết bị phải chạy BE thật.

## Đã làm trong Tuần 2 (TV3)
| Hạng mục | File | Truy vết |
| :--- | :--- | :--- |
| API Contract chi tiết 11 endpoint, mã lỗi, quyền, thứ tự kiểm tra | `docs/api-contract.md` | API-01..11, mục 5 |
| Ví dụ request/response sinh tự động | `docs/mock-data.json` (`scripts/gen-mock-data.ts`) | — |
| Enum + nhãn VI + ma trận chuyển trạng thái + tính tiền dùng chung | `frontend/src/domain/contract.ts` ≡ `backend/src/domain/contract.ts` | DEC-02/03/07, BR-07..09, TECH-04 |
| DTO TypeScript | `frontend/src/types/dto.ts` ≡ `backend/src/domain/dto.ts` | mục 3.2 |
| Lớp gọi API duy nhất: `X-Role`, `Idempotency-Key`, chuẩn hóa lỗi | `frontend/src/api/` | TECH-02, TECH-05 |
| `usePolling` 3 s (dừng khi ẩn tab), `useIdempotentAction` chống bấm đúp | `frontend/src/api/hooks.ts` | TECH-03, BR-10 |
| Mock server đúng quy tắc nghiệp vụ (bản tham chiếu cho BE) | `frontend/src/mock/mockServer.ts` | BR-01..12 |
| 6 màn hình khung chạy được + chọn tài khoản demo | `frontend/src/pages/` | UC-01..07, DEC-06 |
| BE skeleton: Express + Zod, role guard, idempotency guard, format lỗi, interface `Services` | `backend/src/` | mục 5.2 |
| DDL PostgreSQL bản nháp (đã thử partial unique index) | `backend/migrations/0001_init.draft.sql` | BR-03, BR-10 |

## Bàn giao cho các thành viên
- **TV2 (Thanh):** thay giao diện trong `src/pages/*` và `styles.css`; **giữ nguyên** route và lời gọi `api.*`. Dùng `LABEL_VI` cho mọi nhãn tiếng Việt, `nextStatusesFor()` để hiện nút.
- **TV4 (Hữu Việt):** rà `0001_init.draft.sql` → chuyển sang Drizzle/Prisma; hiện thực `backend/src/services/types.ts` (checklist ở đầu file), thay `notImplementedServices` trong `server.ts`. Hành vi phải khớp `mockServer.ts`.
- **TV5 (Đức Anh):** `frontend/src/mock/contract.test.ts` đã gắn mã TC trong tên test — map vào Traceability; dùng `docs/mock-data.json` làm dữ liệu kỳ vọng.
- **TV1 (An):** duyệt mục 7 của `docs/api-contract.md` (CR-01), đặc biệt **câu hỏi mở #5**.

## Đề xuất dòng Change Log
| Mã CR | Ngày | Người đề xuất | Nội dung | Ảnh hưởng | TV1 duyệt | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CR-01` | 05/12/2026 | TV3 | Bổ sung chi tiết API contract (mục 7 `api-contract.md`): wrapper `{data}`, ID số nguyên, 7 mã lỗi mới, field dẫn xuất, API-10 yêu cầu `BILL_REQUESTED`, bảng `idempotency_keys` | TV2, TV4, TV5 | Chờ | Đề xuất |
