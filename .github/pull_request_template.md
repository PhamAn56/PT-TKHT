## Purpose

<!-- Mô tả ngắn gọn mục tiêu của Pull Request này -->

## Module Affected

- [ ] `tables`
- [ ] `ordering`
- [ ] `service`
- [ ] `billing`
- [ ] `shared` / `db` / Infrastructure

## Related Task & Baseline

- **Task ID / Conflict ID:** <!-- Ví dụ: A-01, INT-02, TV2-04, TV5-04 -->
- **Baseline SHA (`origin/main`):** <!-- Ghi commit SHA của origin/main đã sync -->

## Contract References

<!-- Liệt kê các mục liên quan trong CONTRACT.md / W4 Baseline (ví dụ: CR-06, UC-06a, BR-09, API-11) -->

## Summary of Changes

- 

## Test Evidence

<!-- Ghi rõ lệnh đã chạy, số Pass/Fail/Skip và môi trường thực tế (không ghi Pass nếu chưa chạy) -->

- [ ] `git diff --check` (không còn conflict marker / trailing whitespace lỗi)
- [ ] `node scripts/check-contract.mjs`
- [ ] `frontend`: `npm run typecheck` / `npm test` / `npm run build`
- [ ] `backend`: `npm run typecheck` / `npm test`
- [ ] `database` (PostgreSQL 16 test DB, nếu chạm DB/Repo/Service): `db:migrate` / `db:seed:qa` / `db:verify` / `integration.db.test.ts`

## Cross-Module Impact

<!-- Ghi rõ ảnh hưởng tới module khác, shared/, CONTRACT.md hoặc database schema (hoặc "None") -->

## Known Limitations / Not Run

<!-- Ghi rõ giới hạn, phần chưa hoàn thiện, test Not Run hoặc phụ thuộc còn lại (hoặc "None") -->

## Review Confirmation

- **Reviewer yêu cầu:** <!-- Theo bảng ownership trong CONTRIBUTING.md -->
- [ ] Đã tự kiểm tra phạm vi file ownership và **không tự merge** khi chưa đủ approval + CI `Merge Gate` xanh.
