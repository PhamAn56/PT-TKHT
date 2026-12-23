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
| **TV2 — Thanh** | `feature/TV2-ui-4uc` | Tái sử dụng xuyên suốt M0–M5 cho toàn bộ 6 màn hình; đồng bộ `origin/main` trước khi mở PR UI |
| **TV3 — Huy** | `feature/integration-fe-be` | Nhánh chính cho Backend Business Service & tích hợp; riêng `feature/TV3-04-sequence-architecture` chỉ dùng đồng bộ tài liệu UML rồi xóa |
| **TV4 — Hữu Việt** | `feature/TV4-database-schema` | Tái sử dụng xuyên suốt M0–M5 cho Database, migration, seed & Repository/Data Access |
| **TV5 — Đức Anh** | `feature/TV5_QA_BAO_CAO` | Tái sử dụng xuyên suốt M0–M5 cho QA, test case, RTM & tài liệu kiểm thử |

- Khi TV3 và TV4 phối hợp tích hợp Backend, luôn `git pull` trước khi làm, tuân thủ bảng quyền sở hữu file ở Mục 2 và tách commit rõ theo phạm vi trách nhiệm; không chỉnh đồng thời cùng một file shared.

## 2. Quyền sở hữu & Phối hợp

Mỗi thành viên có thể tự do thêm/sửa file nội bộ thuộc phạm vi nhiệm vụ của mình, nhưng phải phối hợp khi thay đổi các file dùng chung (`CONTRACT.md`, `shared/`, `db/`, `App.tsx`, `app.ts`, `.github/workflows/`).

| Thành viên | Phạm vi chịu trách nhiệm chính thức (W4+) |
|---|---|
| **TV1 — An** | Quy tắc nghiệp vụ, `CONTRACT.md`, `CHANGELOG.md`, Baseline, đặc tả UC & AC, Activity Diagram, `.github/workflows` & `CONTRIBUTING.md`, review cuối, nghiệm thu từng UC và merge vào `main` |
| **TV2 — Thanh** | Giao diện Frontend (`frontend/src/modules/**`, `App.tsx`, `styles.css`, UI tests), 3 màn hình Mobile + 3 màn hình Desktop, tích hợp API thật, phối hợp đồng nhất `frontend/src/shared/api/**` với TV3 |
| **TV3 — Huy** | Kiến trúc & UML kỹ thuật (Sequence, Class, Component, State, Deployment), API Layer (`routes.ts`, `http.ts`), **Business Service Layer** (`service.ts`, `services.ts`, `idempotent.ts`, `mappers.ts`, `app.ts`, `server.ts`), Backend tests, đồng sở hữu `frontend/src/shared/api/**` |
| **TV4 — Hữu Việt** | ERD, Data Dictionary, `backend/src/db/**` (PostgreSQL 16 + Drizzle schema, migrations, seed, `withSessionLock`), **Repository / Data Access Layer** (`backend/src/modules/*/repository.ts`, `backend/src/shared/repository-common.ts`), QA fixtures & DB integration tests |
| **TV5 — Đức Anh** | RTM, Test Case, Acceptance Test theo từng UC, E2E test 2 vai trò, Bug Report/Retest/Regression, minh chứng kiểm thử và tổng hợp báo cáo |

### Quyền sở hữu file trọng yếu

| File / Thư mục | Owner chính | Reviewer bắt buộc |
|---|---|---|
| `CONTRACT.md`, `CHANGELOG.md`, `docs/W4_Implementation_Baseline_v1.md` | TV1 – An | TV3 – Huy + TV4 – Việt (kỹ thuật); TV5 – Đức Anh (QA) |
| `.github/workflows/**`, `CONTRIBUTING.md` | TV1 – An | TV3 – Huy + TV4 – Việt (không hạ chuẩn CI) |
| `frontend/src/modules/**`, `App.tsx`, `styles.css` | TV2 – Thanh | TV3 – Huy (API/behavior) |
| `frontend/src/shared/api/**`, `frontend/src/mock/**` | TV2 – Thanh + TV3 – Huy | Đồng thuận cả hai; TV1 – An nếu thay Contract |
| `backend/src/modules/*/routes.ts`, `service.ts` | TV3 – Huy | TV4 – Việt (DB) + TV1 – An (guard) |
| `backend/src/modules/*/repository.ts`, `backend/src/shared/repository-common.ts` | TV4 – Việt | TV3 – Huy |
| `backend/src/db/**`, migrations & seed | TV4 – Việt | TV3 – Huy |
| `backend/src/shared/services.ts`, `http.ts`, `idempotent.ts`, `mappers.ts`, `app.ts`, `server.ts` | TV3 – Huy | TV4 – Việt / TV1 – An |
| `frontend/src/shared/{contract,dto}.ts` & `backend/src/shared/{contract,dto}.ts` | TV3 – Huy phối hợp TV2 – Thanh | TV1 – An + TV4 – Việt; cập nhật hai phía trong cùng PR |

> **Nguyên tắc Backend:** Không triển khai hai bộ Business Service độc lập và không đặt business logic trùng lặp vào Repository. TV3 quyết định phạm vi thao tác nguyên tử; TV4 cung cấp cơ chế transaction (`withSessionLock`) và các thao tác Repository dùng chung transaction context (`AppTransaction`).

## 3. Quy trình Pull Request

1. Kiểm tra trạng thái làm việc và đồng bộ nhánh chính được phân công của bạn với `origin/main` (**không tạo nhánh mới** cho từng sửa nhỏ):
   ```bash
   git fetch origin --prune
   git switch <nhanh-duoc-phan-cong>
   git status --short
   # Dừng nếu working tree còn thay đổi chưa commit/stash
   git merge origin/main
   ```
2. Thực hiện thay đổi tập trung theo [CONTRACT.md](./CONTRACT.md) và đúng phạm vi file ownership.
3. Chạy đầy đủ các lệnh kiểm tra chuẩn trên đúng commit trước khi push:
   - `git diff --check` (từ root)
   - `node scripts/check-contract.mjs` (từ root)
   - `(cd frontend && npm ci && npm run typecheck && npm test && npm run build)`
   - `(cd backend && npm ci && npm run typecheck && npm test)`
   - Nếu chạm DB/Repository/Service: chạy thêm `db:migrate`, `db:seed:qa`, `db:verify` và `npm test` trên PostgreSQL 16 test DB cô lập (không chạy trên dữ liệu thật).
4. Commit với thông điệp rõ ràng theo quy ước:
   - `feat(tables): implement table listing`
   - `feat(ordering): add order submission`
   - `fix(service): enforce valid item transitions`
   - `feat(billing): implement payment guards`
   - `test(billing): cover zero-price served items`
   - `docs(contract): approve CR-06 error categories`
5. Push lên nhánh được giao (`git push origin HEAD`, tuyệt đối không `--force`) và mở Pull Request nhắm vào `main` (điền đầy đủ mẫu PR tại `.github/pull_request_template.md`, nêu rõ baseline SHA, task ID, danh sách file, lệnh test + kết quả Pass/Fail/Skip, known limitations và reviewer).
6. Gửi yêu cầu review cho các thành viên liên quan và xử lý toàn bộ review comment.
7. **Team Leader (TV1)** kiểm tra CI trên HEAD mới nhất, phê duyệt và thực hiện merge vào `main`. Không tự merge Pull Request chưa được duyệt hoặc khi còn discussion blocker.

## 4. GitHub Actions CI & Pre-Merge Quality Gate

Mọi Pull Request nhắm vào `main` đều được kiểm tra tự động bởi workflow [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) (**PR Quality Checks**).

### 4.1. Cách CI vận hành
- **Sự kiện kích hoạt:** `pull_request` nhắm vào `main` (`opened`, `synchronize`, `reopened`, `ready_for_review`), `push` lên `main` và chạy thủ công (`workflow_dispatch`).
- **Tự động hủy lượt chạy cũ:** Khi có commit mới được push lên cùng một PR, lượt chạy CI cũ của PR đó sẽ tự động bị hủy (`concurrency.cancel-in-progress: true`).
- **Kiểm tra trên simulated merge commit:** Với `pull_request`, GitHub Actions checkout commit hợp nhất giả lập giữa nhánh PR và `main` (khi không có xung đột văn bản) để phát hiện sớm lỗi tích hợp ngữ nghĩa (semantic conflict).
- **Bảo mật:** Workflow chỉ dùng quyền `contents: read`, không dùng `pull_request_target` và không yêu cầu secrets cho các bài kiểm tra PR thông thường.

### 4.2. Các kiểm tra bắt buộc (Required Checks)
1. **Contract Check:** Chạy `node scripts/check-contract.mjs` tại thư mục gốc để đảm bảo `frontend/src/shared/{contract,dto}.ts` và `backend/src/shared/{contract,dto}.ts` giống nhau byte-for-byte.
2. **Frontend Check:** Chạy trong `frontend/` gồm `npm ci`, `npm run typecheck`, `npm test`, `npm run build`.
3. **Backend Check:** Chạy trong `backend/` gồm `npm ci`, `npm run typecheck`, `npm test`.
4. **Database Check (PostgreSQL 16):** Chạy với service container `postgres:16` cô lập, gồm kiểm tra schema drift (`drizzle-kit generate`), `db:migrate`, `db:seed:qa`, `db:seed`, `db:verify` (25 DB constraints) và toàn bộ `integration.db.test.ts` (không được `continue-on-error` hay skip test DB).
5. **Merge Gate (Required Status Check trên `main`):** Phụ thuộc cả 4 job trên (`needs: [contract, frontend, backend, database]`, `if: always()`), **chỉ xanh khi cả 4 job đều `success`**. Bất kỳ job nào `failure`, `cancelled` hoặc `skipped` đều làm **Merge Gate** thất bại.

> **Lưu ý:** CI xanh là điều kiện cần, **không** thay thế review chuyên môn nội dung nghiệp vụ/tài liệu. Sau mỗi lần merge vào `main`, phải kiểm tra workflow `push` trên `main` xanh ở đúng commit SHA mới nhất.

### 4.3. Cập nhật nhánh tính năng & Xử lý xung đột (Conflicts)
- **Phân biệt 2 loại xung đột:**
  - *Xung đột văn bản (Git merge conflict):* GitHub tự khóa nút Merge và **không thể** tạo simulated merge commit để chạy CI cho tới khi bạn giải quyết xong.
  - *Xung đột ngữ nghĩa (semantic conflict):* Không xung đột dòng code nhưng lệch hợp đồng/type/test khi ghép với `main` — được phát hiện bởi **Merge Gate** sau khi nhánh được cập nhật mới nhất với `main`.
- **Quy trình cập nhật nhánh trước khi merge:**
  ```bash
  git fetch origin --prune
  git switch <feature-branch>
  git status --short
  git merge origin/main
  # Nếu có conflict: đọc diff và xử lý thủ công từng file; TUYỆT ĐỐI không dùng git checkout --ours/--theirs cho cả file
  git diff --check
  git push origin HEAD
  ```

### 4.4. Chính sách Bảo vệ nhánh `main` (Branch Protection / Rulesets) & Review
Cấu hình bắt buộc trên nhánh `main` (Settings → Branches / Rulesets):
- Yêu cầu Pull Request trước khi merge, **tối thiểu 1 approval** từ reviewer khác author (Leader không tự xem PR của mình là đã có review độc lập).
- **Dismiss stale pull request approvals** khi có commit mới được push.
- **Require conversation resolution** trước khi merge.
- **Require status checks to pass** với check bắt buộc là `Merge Gate` và bật **Require branches to be up to date before merging**.
- Khóa **force push** và khóa **branch deletion**; hạn chế bypass nếu gói GitHub cho phép. (Nếu gói tài khoản không hỗ trợ bật tự động một tùy chọn nào đó, phải ghi rõ blocker và áp dụng checklist review thủ công tương ứng — không tuyên bố đã cưỡng chế tự động.)

### 4.5. Cách xem log khi CI thất bại
1. Mở Pull Request → kéo xuống khung **Checks** → nhấn **Details** tại job bị đỏ (`Contract Check`, `Frontend Check`, `Backend Check`, `Database Check (PostgreSQL 16)` hoặc `Merge Gate`).
2. Mở bước (step) có dấu `×` đỏ để đọc chính xác lỗi TypeScript, schema drift, constraint, test fail hoặc lệch contract.
3. Sửa lỗi trên nhánh tính năng, chạy lại lệnh tương ứng ở máy cục bộ rồi push commit mới — CI sẽ tự chạy lại.

## 5. An toàn Git

- Không `git push --force`, không `git reset --hard` trên nhánh chung, không xóa nhánh của thành viên khác.
- Không commit file `.env`, thông tin bí mật, hoặc tài liệu phân tích/báo cáo học thuật.
