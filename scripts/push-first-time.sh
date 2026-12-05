#!/usr/bin/env bash
# Đẩy repo lần đầu lên GitHub nhóm theo quy ước mục 6.1 của 00_CONTRACT:
#   - main: chỉ có convention + .gitignore (luôn chạy được)
#   - feature/TV3-02-api-contract-scaffold: phần Tuần 2 của TV3 → mở PR, 1 người duyệt
# Chạy từ thư mục gốc quan-bia-hoi:  bash scripts/push-first-time.sh
set -euo pipefail
REMOTE="${1:-https://github.com/PhamAn56/PT-TKHT.git}"
BRANCH="feature/TV3-02-api-contract-scaffold"

[ -d .git ] && { echo "Đã có .git — script này chỉ dùng cho lần đầu."; exit 1; }
git config --global user.name >/dev/null || { echo "Chưa cấu hình git user.name/email"; exit 1; }

git init -q -b main
git remote add origin "$REMOTE"

git add .gitignore docs/00_CONTRACT_v2.0.md
git commit -qm "docs: thêm 00_CONTRACT v2.0 (freeze Tuần 1)"

git checkout -qb "$BRANCH"
git add docs/api-contract.md docs/mock-data.json
git commit -qm "docs: TV3-02 API contract chi tiết 11 endpoint + mock data"
git add frontend/src/domain frontend/src/types backend/src/domain scripts/check-contract.mjs
git commit -qm "feat: contract dùng chung FE/BE (enum, chuyển trạng thái, tính tiền, DTO)"
git add frontend
git commit -qm "feat: frontend React+Vite — lớp src/api, polling 3s, mock server, 6 màn hình khung"
git add backend
git commit -qm "feat: backend Express+Zod skeleton, role/idempotency guard, DDL nháp"
git add -A
git commit -qm "docs: README bàn giao Tuần 2 + script sinh mock data" || true

git push -u origin main
git push -u origin "$BRANCH"
echo
echo "Xong. Mở PR: https://github.com/PhamAn56/PT-TKHT/compare/main...$BRANCH"
