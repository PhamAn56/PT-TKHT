# AGENTS.md — Hướng dẫn cho Coding Agents

Tệp này quy định các nguyên tắc bắt buộc khi sử dụng AI coding agent để phát triển mã nguồn trong kho lưu trữ `PT-TKHT`.

## Nguyên tắc bắt buộc trước và trong khi thực hiện

1. **Đọc `CONTRACT.md` trước khi viết mã:** Mọi quy tắc nghiệp vụ, state machine, API, DTO, mã lỗi và ràng buộc dữ liệu đều lấy từ [CONTRACT.md](./CONTRACT.md). Không suy diễn hoặc tự đặt thêm quy tắc nghiệp vụ.
2. **Kiểm tra trạng thái repository trước khi sửa:** Xem nhánh hiện tại, lịch sử commit và mã nguồn liên quan trước khi thay đổi.
3. **Chỉ làm việc trên feature branch được giao:** Tuyệt đối không push trực tiếp lên `main`, không force-push, không tự merge Pull Request.
4. **Tôn trọng ranh giới 4 module nghiệp vụ (`tables`, `ordering`, `service`, `billing`):**
   - Chỉ chỉnh sửa trong phạm vi module/nhiệm vụ được giao.
   - Không tự ý sửa đổi các module không liên quan hoặc refactor diện rộng ngoài yêu cầu.
   - Tổ chức thư mục nội bộ bên trong module linh hoạt theo nhu cầu thực tế; không cần áp đặt cấu trúc thư mục con giống hệt nhau giữa các module và không cần xin phép Leader cho các file/component nội bộ thông thường trong module được phân công.
5. **Bảo toàn hợp đồng công khai và tính nhất quán miền dữ liệu:**
   - Giữ nguyên 6 route Frontend công khai, 11 endpoint `/api/v1/...`, tên trường DTO, mã enum và mã lỗi trong `CONTRACT.md`.
   - Mọi thay đổi đối với `CONTRACT.md`, `shared/contract.ts`, `shared/dto.ts`, schema DB, đường dẫn API hoặc hành vi xuyên module phải được phối hợp và review bởi các chủ sở hữu liên quan (TV1 cho nghiệp vụ, TV3/TV4 cho kỹ thuật).
   - Khi sửa `contract.ts` hoặc `dto.ts`, luôn giữ hai bản FE/BE giống hệt nhau và xác minh bằng `node scripts/check-contract.mjs`.
6. **Không ngụy tạo kết quả và không che giấu phần chưa làm:**
   - Không thay thế service `501 NOT_IMPLEMENTED` bằng dữ liệu giả thành công.
   - Thêm test tương ứng với thay đổi và chạy đầy đủ các lệnh kiểm tra khả dụng (`typecheck`, `test`, `build`, `check-contract`).
   - Báo cáo trung thực lệnh đã chạy, lỗi gặp phải, blocker môi trường và các phần chưa hoàn thiện; tuyệt đối không bịa đặt kết quả test.
7. **Vệ sinh repository:**
   - Tuyệt đối không copy, stage hoặc commit các tài liệu phân tích học thuật bên ngoài (báo cáo tuần, file SRS/PDF/DOCX/XLSX, file baseline tham khảo cục bộ) hay tệp bí mật (`.env`).
