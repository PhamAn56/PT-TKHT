# CONTRIBUTING.md — Quy trình Git & Cộng tác nhóm

Kho lưu trữ `PT-TKHT` áp dụng quy trình **feature-branch gọn nhẹ** xoay quanh một nhánh tích hợp ổn định duy nhất là `main`.

## 1. Quy ước nhánh (Branching)

- **`main`**: Nhánh ổn định duy nhất. Không push trực tiếp vào `main`.
- **Feature / Fix / Test branches:** Mỗi thành viên tạo một nhánh ngắn cho từng tác vụ nhỏ, độc lập và dễ review:
  - `feature/tables-ui`, `feature/tables-api`
  - `feature/ordering-ui`, `feature/ordering-api`
  - `feature/service-ui`, `feature/service-api`
  - `feature/billing-ui`, `feature/billing-api`
  - `feature/database-schema`
  - `test/billing`
  - `fix/billing-guard`
- Không tạo trước hàng loạt nhánh trống và không tạo thêm nhánh sống lâu dài (`develop`, `release`, …) nếu chưa thật sự cần thiết.

## 2. Quyền sở hữu & Phối hợp

Mỗi thành viên có thể tự do thêm/sửa file nội bộ bên trong module thuộc phạm vi nhiệm vụ của mình, nhưng phải phối hợp khi thay đổi các file dùng chung (`CONTRACT.md`, `shared/`, `db/`, `App.tsx`, `app.ts`).

| Thành viên | Phạm vi chịu trách nhiệm |
|---|---|
| **TV1 — An** | Quy tắc nghiệp vụ, `CONTRACT.md`, quyết định phạm vi, review cuối và merge vào `main` |
| **TV2 — Thanh** | Giao diện Frontend của các module, component và hành vi UI, presentation components dùng chung |
| **TV3 — Huy** | Kiến trúc kỹ thuật, tích hợp module, routing ứng dụng, hợp đồng kỹ thuật dùng chung, nhất quán FE/BE |
| **TV4 — Hữu Việt** | Backend business services, triển khai API, schema PostgreSQL/Drizzle, migrations và transactions |
| **TV5 — Đức Anh** | Kiểm thử hồi quy (regression), integration tests, xác minh tiêu chí chấp nhận |

> Quyền sở hữu module mang tính chức năng, không phải "mỗi module 1 người": ví dụ với `billing`, TV2 làm UI, TV4 làm backend service, TV3 tích hợp, TV5 kiểm thử và TV1 phê duyệt hành vi nghiệp vụ.

## 3. Quy trình Pull Request

1. Cập nhật nhánh `main` cục bộ từ `origin/main`:
   ```bash
   git checkout main
   git pull origin main
   ```
2. Tạo nhánh tính năng mới từ `main`:
   ```bash
   git checkout -b feature/<module-or-task>
   ```
3. Thực hiện thay đổi tập trung theo [CONTRACT.md](./CONTRACT.md).
4. Chạy các kiểm tra liên quan:
   - `node scripts/check-contract.mjs` (từ root)
   - `npm run typecheck`, `npm test`, `npm run build` (trong `frontend/`)
   - `npm run typecheck`, `npm test` (trong `backend/`)
5. Commit với thông điệp rõ ràng theo quy ước:
   - `feat(tables): implement table listing`
   - `feat(ordering): add order submission`
   - `fix(service): enforce valid item transitions`
   - `feat(billing): implement payment guards`
   - `test(billing): cover zero-price served items`
   - `refactor(shared): consolidate HTTP error handling`
6. Push nhánh lên remote và mở Pull Request nhắm vào `main` (điền đầy đủ mẫu PR tại `.github/pull_request_template.md`).
7. Gửi yêu cầu review cho các thành viên liên quan và xử lý nhận xét review.
8. **Team Leader (TV1)** phê duyệt và thực hiện merge vào `main`. Không tự merge Pull Request chưa được duyệt.

## 4. An toàn Git

- Không `git push --force`, không `git reset --hard` trên nhánh chung, không xóa nhánh của thành viên khác.
- Không commit file `.env`, thông tin bí mật, hoặc tài liệu phân tích/báo cáo học thuật.
