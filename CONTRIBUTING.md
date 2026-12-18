# CONTRIBUTING.md — Quy trình Git & Cộng tác nhóm

Kho lưu trữ `PT-TKHT` áp dụng quy trình **feature-branch gọn nhẹ** xoay quanh một nhánh tích hợp ổn định duy nhất là `main`.

## 1. Quy ước nhánh (Branching) — Chính sách 1 nhánh chính / thành viên (M0–M5)

- **`main`**: Nhánh ổn định duy nhất. Không push trực tiếp vào `main`.
- **Nguyên tắc chống phân mảnh nhánh từ Tuần 4 (xem [W4_Implementation_Baseline_v1.md](./docs/W4_Implementation_Baseline_v1.md)):**
  - **Mỗi thành viên chỉ sử dụng duy nhất 1 nhánh phát triển chính xuyên suốt các mốc `M0–M5`** và tái sử dụng lại nhánh đó cho các vòng PR tiếp theo (sau mỗi lần merge vào `main`, kéo `origin/main` về nhánh của mình và làm tiếp).
  - **Không** tạo nhánh mới theo từng Use Case, từng milestone, từng file repository hay từng bản sửa nhỏ.
  - **Không** tạo thêm nhánh sống lâu dài (`develop`, `release`, …).
  - Nhánh tài liệu/chuyên đề tạm thời (như `docs/w4-implementation-baseline`, `feature/TV3-04-sequence-architecture`) phải được xóa sau khi đã review, merge đầy đủ vào `main` và xác minh nội dung trên `main`.

| Thành viên | Nhánh phát triển chính xuyên suốt M0–M5 | Ghi chú sử dụng |
|---|---|---|
| **TV1 — An** | Nhánh tài liệu/CI tạm khi cần (hiện tại: `docs/w4-implementation-baseline`) | Xóa sau khi merge & xác minh trên `main`; không push thẳng lên `main` |
| **TV2 — Thanh** | Dùng nhánh hiện có hoặc tạo **tối đa 1** nhánh Frontend (vd: `feature/TV2-frontend-ui`) | Tái sử dụng xuyên suốt M0–M5 cho toàn bộ 6 màn hình |
| **TV3 — Huy** | `feature/integration-fe-be` | Nhánh chính cho Backend Business Service & tích hợp; riêng `feature/TV3-04-sequence-architecture` giữ đến khi merge xong UML rồi xóa |
| **TV4 — Hữu Việt** | `feature/TV4-database-schema` | Tái sử dụng xuyên suốt M0–M5 cho Database, migration, seed & Repository/Data Access |
| **TV5 — Đức Anh** | `feature/TV5_QA_BAO_CAO` | Tái sử dụng xuyên suốt M0–M5 cho QA, test case, RTM & tài liệu kiểm thử |

- Khi TV3 và TV4 phối hợp tích hợp Backend trên cùng nhánh `feature/integration-fe-be`, luôn `git pull` trước khi làm, tuân thủ bảng quyền sở hữu file ở Mục 2 và tách commit rõ theo phạm vi trách nhiệm.

## 2. Quyền sở hữu & Phối hợp

Mỗi thành viên có thể tự do thêm/sửa file nội bộ thuộc phạm vi nhiệm vụ của mình, nhưng phải phối hợp khi thay đổi các file dùng chung (`CONTRACT.md`, `shared/`, `db/`, `App.tsx`, `app.ts`).

| Thành viên | Phạm vi chịu trách nhiệm chính thức (W4+) |
|---|---|
| **TV1 — An** | Quy tắc nghiệp vụ, `CONTRACT.md`, Baseline, đặc tả UC & AC, Activity Diagram, CI/Merge Gate, review cuối, nghiệm thu từng UC và merge vào `main` |
| **TV2 — Thanh** | Giao diện Frontend (`frontend/src/modules/**`), 3 màn hình Mobile + 3 màn hình Desktop, tích hợp API thật, polling & xử lý retry/lỗi phía client |
| **TV3 — Huy** | Kiến trúc & UML kỹ thuật (Sequence, Class, Component, State, Deployment), API Layer (`routes.ts`, `http.ts`), **Business Service Layer** (`service.ts`, `services.ts`, `app.ts`, `server.ts`), Backend tests |
| **TV4 — Hữu Việt** | ERD, Data Dictionary, `backend/src/db/**` (PostgreSQL 16 + Drizzle schema, migrations, seed, `withSessionLock`), **Repository / Data Access Layer** (`repository.ts`), QA fixtures & DB integration tests |
| **TV5 — Đức Anh** | RTM, Test Case, Acceptance Test theo từng UC, E2E test 2 vai trò, Bug Report/Retest/Regression, minh chứng kiểm thử và tổng hợp báo cáo |

### Quyền sở hữu file trọng yếu tại Backend

| File / Thư mục | Owner chính | Reviewer |
|---|---|---|
| `backend/src/modules/*/routes.ts` | TV3 – Huy | TV1 – An |
| `backend/src/modules/*/service.ts` | TV3 – Huy | TV4 – Việt |
| `backend/src/modules/*/repository.ts` | TV4 – Việt | TV3 – Huy |
| `backend/src/db/**`, migrations & seed | TV4 – Việt | TV3 – Huy |
| `backend/src/shared/services.ts`, `http.ts`, `app.ts`, `server.ts` | TV3 – Huy | TV4 – Việt / TV1 – An |
| `frontend/src/shared/{contract,dto}.ts` & `backend/src/shared/{contract,dto}.ts` | TV3 & TV4 đồng thẩm định | TV1 – An |

> **Nguyên tắc Backend:** Không triển khai hai bộ Business Service độc lập và không đặt business logic trùng lặp vào Repository. TV3 quyết định phạm vi thao tác nguyên tử; TV4 cung cấp cơ chế transaction (`withSessionLock`) và các thao tác Repository dùng chung transaction context.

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
