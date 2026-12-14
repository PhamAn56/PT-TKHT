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

## 4. GitHub Actions CI & Pre-Merge Quality Gate

Mọi Pull Request nhắm vào `main` đều được kiểm tra tự động bởi workflow [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) (**PR Quality Checks**).

### 4.1. Cách CI vận hành
- **Sự kiện kích hoạt:** `pull_request` nhắm vào `main` (`opened`, `synchronize`, `reopened`, `ready_for_review`), `push` lên `main` và chạy thủ công (`workflow_dispatch`).
- **Tự động hủy lượt chạy cũ:** Khi có commit mới được push lên cùng một PR, lượt chạy CI cũ của PR đó sẽ tự động bị hủy (`concurrency.cancel-in-progress: true`).
- **Kiểm tra trên simulated merge commit:** Với `pull_request`, GitHub Actions checkout commit hợp nhất giả lập giữa nhánh PR và `main` (khi không có xung đột văn bản) để phát hiện sớm lỗi tích hợp ngữ nghĩa (semantic conflict).
- **Bảo mật:** Workflow chỉ dùng quyền `contents: read`, không dùng `pull_request_target` và không yêu cầu secrets cho các bài kiểm tra PR thông thường.

### 4.2. Các kiểm tra bắt buộc (Required Checks)
1. **Contract Check:** Chạy `node scripts/check-contract.mjs` tại thư mục gốc để đảm bảo `frontend/src/shared/{contract,dto}.ts` và `backend/src/shared/{contract,dto}.ts` đồng bộ hoàn toàn.
2. **Frontend Check:** Chạy trong `frontend/` gồm `npm ci`, `npm run typecheck`, `npm test`, `npm run build`.
3. **Backend Check:** Chạy trong `backend/` gồm `npm ci`, `npm run typecheck`, `npm test`.
4. **Merge Gate (Required Status Check trên `main`):** Phụ thuộc cả 3 job trên (`if: always()`), **chỉ xanh khi cả 3 job đều `success`**. Bất kỳ job nào `failure`, `cancelled` hoặc `skipped` đều làm **Merge Gate** thất bại.

> **Lưu ý Database CI:** Các lệnh DB (`db:migrate`, `db:seed:qa`, `db:verify` trên nhánh `feature/TV4-database-schema`) chưa bật bắt buộc cho tới khi tầng PostgreSQL + Drizzle ORM được merge và kiểm chứng trên `main`. Sau đó sẽ bổ sung job dùng PostgreSQL 16 service container cô lập.

### 4.3. Cập nhật nhánh tính năng & Xử lý xung đột (Conflicts)
- **Phân biệt 2 loại xung đột:**
  - *Xung đột văn bản (Git merge conflict):* GitHub tự khóa nút Merge và **không thể** tạo simulated merge commit để chạy CI cho tới khi bạn giải quyết xong.
  - *Xung đột ngữ nghĩa (semantic conflict):* Không xung đột dòng code nhưng lệch hợp đồng/type/test khi ghép với `main` — được phát hiện bởi **Merge Gate** sau khi nhánh được cập nhật mới nhất với `main`.
- **Quy trình cập nhật nhánh trước khi merge:**
  ```bash
  git fetch origin
  git checkout <feature-branch>
  git merge origin/main
  # Nếu có conflict: tự xử lý thủ công, chạy lại test cục bộ, không dùng công cụ tự động ghi đè code của người khác
  git add <resolved-files>
  git commit
  git push origin <feature-branch>
  ```

### 4.4. Chính sách Review, Merge & Xem log CI khi lỗi
- **Review & Merge:** Mọi PR vào `main` yêu cầu tối thiểu **1 approval**, vượt qua **Merge Gate**, cập nhật mới nhất với `main` và giải quyết toàn bộ review comment. **Team Leader (TV1)** giữ quyền review cuối và thực hiện merge.
- **Cách xem log khi CI thất bại:**
  1. Mở Pull Request → kéo xuống khung **Checks** → nhấn **Details** tại job bị đỏ (`Contract Check`, `Frontend Check`, `Backend Check` hoặc `Merge Gate`).
  2. Mở bước (step) có dấu `×` đỏ để đọc chính xác lỗi TypeScript, test fail hoặc lệch contract.
  3. Sửa lỗi trên nhánh tính năng, chạy lại lệnh tương ứng ở máy cục bộ rồi push commit mới — CI sẽ tự chạy lại.

## 5. An toàn Git

- Không `git push --force`, không `git reset --hard` trên nhánh chung, không xóa nhánh của thành viên khác.
- Không commit file `.env`, thông tin bí mật, hoặc tài liệu phân tích/báo cáo học thuật.
