<<<<<<< HEAD
# TV5-05 — Khung Báo cáo Đồ án Phân tích & Thiết kế Hệ thống

**Đồ án:** Hệ thống quản lý nhà hàng bia hơi — Vận hành bàn & Quy trình chạy bàn  
**Nhiệm vụ:** TV5-05 — Khung Báo cáo & Kịch bản Demo nghiệm thu  
**Người thực hiện:** Trần Đức Anh — TV5  
**Ngày lập:** 12/12/2026  
**Tài liệu tham chiếu:** Convention v2.1 (TV1), SRS v2 & User Flow (TV2), Component/State Diagram & API Contract (TV3), ERD & Data Dictionary (TV4), Ma trận truy vết (TV5-02), Kịch bản kiểm thử chức năng (TV5-03), Kịch bản kiểm thử Tính tiền & Thanh toán (TV5-04)

---

## MỤC LỤC BÁO CÁO (Đề cương chi tiết)

> **Quy ước:** Các mục có thẻ **[TVx chèn nội dung/sơ đồ ... tại đây]** là phần do thành viên TVx phụ trách tổng hợp/cung cấp. TV5 sẽ đóng khung chung, ghép nhận và định dạng thống nhất vào Tuần 4.

---

## PHÂN CÔNG VIẾT BÁO CÁO CHI TIẾT (TV1 – TV5)

| STT | Chương / Mục báo cáo | Nội dung & Sản phẩm cần bàn giao | Người phụ trách | Nguồn tài liệu tham chiếu | Hạn hoàn thành | Trạng thái |
|-----|----------------------|----------------------------------|-----------------|---------------------------|----------------|------------|
| 1 | Chương 1: Tổng quan bài toán & Phạm vi | 1.1 Giới thiệu bài toán, bối cảnh nghiệp vụ<br>1.2 Bảng phạm vi MVP (7 UC, 6 thực thể, 11 API, 2 role, 6 màn hình)<br>1.3 Danh sách Out-of-MVP<br>1.4 Ràng buộc kỹ thuật: PostgreSQL, React + Express, polling 3s, header X-Role, idempotency-key, TECH-01..TECH-05<br>1.5 Tóm tắt Convention v2.1, Change Log CR-01..05, độ ưu tiên P0/P1/P2 | TV1 (An) | Convention v2.1, W2_TV1_BanGiao_Tuan2, Change Log | Tuần 4 đầu | Chờ bàn giao |
| 2 | Chương 2, Mục 2.1: Use Case Spec & Exception | UC-01..07, UC-06a, Exception Flow EX-01..10, quyền API, transition trạng thái | TV1 (An) | W2_TV1_UseCaseSpec_Exceptions_v2, Convention 2.1/2.2/2.3 | Tuần 4 đầu | Chờ bàn giao |
| 3 | Chương 2, Mục 2.2: Business Rules & Decisions | BR-01..12, DEC-01..07 đầy đủ: trạng thái bàn/phiên/món, chuyển trạng thái hợp lệ, quyền API, tính tiền SERVED, snapshot giá, idempotency, giới hạn tiền, đóng không thanh toán | TV1 (An) | Convention 2.1/2.2/2.3/2.5, Conflict Resolution mục 2 | Tuần 4 đầu | Chờ bàn giao |
| 4 | Chương 2, Mục 2.3: Functional Requirements (SRS v2) | FR-01..16, NFR-01..04, mapping FR ↔ RB ↔ UC, phân loại Must/Out, quy tắc tính tiền thay thế ví dụ giao từng phần | TV2 (Thanh) | W2_TV2_SRS_v2, Conflict Resolution mục 5 | Tuần 4 đầu | Chờ bàn giao |
| 5 | Chương 2, Mục 2.4: User Flow & Screen Map | 6 route (M-01..M-03, D-01..D-03), luồng chính/ngoại lệ, trạng thái disabled/nút ẩn theo quyền, sơ đồ User Flow | TV2 (Thanh) | W2_TV2_UserFlow_ScreenMap_v2 | Tuần 4 đầu | Chờ bàn giao |
| 6 | Chương 2, Mục 2.5: Ma trận truy vết (RTM) | RTM tóm tắt: FR/RB ↔ UC ↔ BR/DEC ↔ API ↔ DEMO/TC chuẩn ↔ TC chi tiết ↔ Trạng thái design/execution, link file Excel đầy đủ | TV5 (Đức Anh) | TV5-02_Ma_tran_truy_vet_yeu_cau.xlsx, TV5-03, TV5-04 | Tuần 4 đầu | TV5 tự làm |
| 7 | Chương 3, Mục 3.1: Component Diagram | Sơ đồ Component: React App, API Client, Express Middleware/Routes/Services, PostgreSQL, Mock mode riêng (nguồn PlantUML + ảnh) | TV3 (Huy) | W2_TV3_ComponentDiagram_v2 | Tuần 4 đầu | Chờ bàn giao |
| 8 | Chương 3, Mục 3.2: State Diagram | Sơ đồ State: 6 trạng thái OrderItem, 3 trạng thái DiningSession, guard/role đúng Convention 2.3, Table là trạng thái suy ra (nguồn PlantUML + ảnh) | TV3 (Huy) | W2_TV3_StateDiagram_v2 | Tuần 4 đầu | Chờ bàn giao |
| 9 | Chương 3, Mục 3.3: Activity Diagram (AD-01..03) | AD-01 Quy trình tổng quan End-to-End, AD-02 Quy trình gọi món, AD-03 Thanh toán và kết thúc phiên — swimlane theo 2 role (WAITER/MANAGER) | TV1 (An) | W3_TV1_Activity_Swimlane_v2 | Tuần 4 đầu | Chờ bàn giao |
| 10 | Chương 3, Mục 3.4: Sequence Diagram | Sequence các luồng chính: Mở bàn, Gọi món (idempotency), Bếp cập nhật, Phục vụ, Yêu cầu bill, Thanh toán CASH/TRANSFER, Đóng không thanh toán, Race condition | TV3 (Huy) | TV3-04 Sequence Diagram | Tuần 4 đầu | Chờ bàn giao |
| 11 | Chương 3, Mục 3.5: ERD & Entity Spec | ERD v2: 6 thực thể, partial unique index, idempotency_keys bảng hạ tầng, Entity Spec chi tiết (nguồn + ảnh) | TV4 (Hữu Việt) | W2_TV4_ERD_v2, W2_TV4_EntitySpec_v2 | Tuần 4 đầu | Chờ bàn giao |
| 12 | Chương 3, Mục 3.6: Data Dictionary | Data Dictionary v2: kiểu/độ dài/default, ENUM, guest_count, quantity, note, reject_reason, closed_at, round_number, unit_price_snapshot, derived fields | TV4 (Hữu Việt) | W2_TV4_Data_Dictionary_v2 | Tuần 4 đầu | Chờ bàn giao |
| 13 | Chương 3, Mục 3.7: API Contract chính thức | 11 endpoint, DTO request/response, error catalog, validation, idempotency scope, pagination, polling (docs/api-contract.md) | TV3 (Huy) + TV4 (Hữu Việt) | docs/api-contract.md, TV3/TV4 bàn giao | Tuần 4 đầu | Chờ bàn giao |
| 14 | Chương 3, Mục 3.8: Wireframe & UI Spec | Wireframe 6 màn hình (Mobile 3, Desktop 3), responsive ≤480px/≥1024px, màu trạng thái bàn, nút ≥44px, font ≥16px | TV2 (Thanh) | W2_TV2_Wireframe_v2 (TV2-04/05) | Tuần 4 đầu | Chờ bàn giao |
| 15 | Chương 3, Mục 3.9: Architecture/Integration Map | FE-BE contract, DB migration/seed, mock server, CI checks (typecheck, test, build, contract check) | TV3 (Huy) | TV3-05 Architecture Map | Tuần 4 đầu | Chờ bàn giao |
| 16 | Chương 4: Kiểm thử & Đảm bảo chất lượng QA (toàn bộ) | 4.1 Chiến lược kiểm thử, 4.2 RTM Excel, 4.3 TC Chức năng (TV5-03), 4.4 TC Billing (TV5-04), 4.5 Kết quả thực thi (TV5-06), 4.6 NFR verification | TV5 (Đức Anh) | TV5-02, TV5-03, TV5-04, TV5-06 evidence | Tuần 4 giữa | TV5 tự làm |
| 17 | Chương 5: Kết quả & Hướng phát triển | 5.1 Tóm tắt sản phẩm nghiệm thu, 5.2 Điểm mạnh, 5.3 Hạn chế & Technical Debt, 5.4 Roadmap Post-MVP (không có UC-06a vì đã thuộc MVP), 5.5 Phụ lục & Manifest | TV5 (Đức Anh) biên tập tổng hợp, TV1/TV3/TV4/TV5 đóng góp | Tất cả deliverables Tuần 2-3, TV5-06 kết quả | Tuần 4 cuối | TV5 tổng hợp |
| 18 | Biên tập, định dạng, xuất Word/PDF cuối cùng | Ghép nối toàn bộ chương, thống nhất font Times New Roman 11, mục lục tự động, trang bìa, danh mục hình/bảng, xuất PDF | TV5 (Đức Anh) | File .md/.xlsx/.pdf các thành viên bàn giao | Tuần 4 cuối | TV5 tự làm |

---

### CHƯƠNG 1: TỔNG QUAN BÀI TOÁN & PHẠM VI NHÀ HÀNG BIA HƠI

| Mục | Nội dung chính | Trạng thái / Ghi chú |
|-----|----------------|----------------------|
| 1.1 | Giới thiệu bài toán: Mô hình nhà hàng bia hơi, đặc thúc vận hành bàn, quy trình gọi món — chạy bàn — thanh toán | [TV1 chèn nội dung bối cảnh nghiệp vụ tại đây] |
| 1.2 | Phạm vi hệ thống (MVP): 7 Use Case lõi, 6 thực thể nghiệp vụ, 11 API endpoint, 2 role (WAITER/MANAGER), 6 màn hình chính | [TV1 chèn bảng phạm vi MVP tại đây] |
| 1.3 | Ngoài phạm vi (Out-of-MVP): Chuyển/gộp bàn, VAT/giảm giá, tách bill/hoàn tiền, audit log, quản trị kho, login thật, quản trị 5 role | [TV1 chèn danh sách Out-of-MVP tại đây] |
| 1.4 | Ràng buộc kỹ thuật: PostgreSQL, React + Express, polling 3s, demo 2 role qua header `X-Role`, idempotency-key bắt buộc | [TV3 chèn ràng buộc kỹ thuật & TECH-01..TECH-05 tại đây] |
| 1.5 | Quy ước nhóm: Baseline `00_CONTRACT v2.1`, Change Log CR-01..05, quy tắc độ ưu tiên P0/P1/P2 | [TV1 chèn tóm tắt Convention v2.1 tại đây] |

---

### CHƯƠNG 2: PHÂN TÍCH YÊU CẦU & USE CASE / BUSINESS RULES

| Mục | Nội dung chính | Trạng thái / Ghi chú |
|-----|----------------|----------------------|
| 2.1 | Danh sách Use Case: UC-01 Xem & Mở bàn, UC-02 Gọi món & Gọi thêm, UC-03 Hủy món, UC-04 Bếp cập nhật trạng thái, UC-05 Phục vụ & Theo dõi, UC-06 Xem chi tiết & Hóa đơn, UC-07 Thanh toán & Đóng phiên, UC-06a Đóng không thanh toán (bổ trợ) | [TV1 chèn Use Case Spec & Exception Flow tại đây] |
| 2.2 | Business Rules (BR-01..12) & Decisions (DEC-01..07): trạng thái bàn/phiên/món, chuyển trạng thái hợp lệ, quyền API, tính tiền chỉ SERVED, snapshot đơn giá, idempotency, giới hạn tiền, đóng không thanh toán | [TV1 chèn bảng BR/DEC đầy đủ tại đây] |
| 2.3 | Functional Requirements (FR-01..16, NFR-01..04) theo SRS v2: mapping FR ↔ RB ↔ UC, phân loại Must/Out | [TV2 chèn bảng FR/NFR đã chốt (mục 5 Conflict Resolution) tại đây] |
| 2.4 | User Flow & Screen Map: 6 route (M-01..M-03, D-01..D-03), luồng chính & luồng ngoại lệ, trạng thái disabled/nút ẩn theo quyền | [TV2 chèn sơ đồ User Flow & bảng Screen Map tại đây] |
| 2.5 | Ma trận truy vết (RTM): FR/RB ↔ UC ↔ BR/DEC ↔ API ↔ DEMO/TC chuẩn ↔ TC chi tiết ↔ Trạng thái design/execution | [TV5 chèn bản tóm tắt từ TV5-02, kèm link file Excel đầy đủ] |

---

### CHƯƠNG 3: THIẾT KẾ KIẾN TRÚC / DỮ LIỆU / GIAO DIỆN

| Mục | Nội dung chính | Trạng thái / Ghi chú |
|-----|----------------|----------------------|
| 3.1 | Component Diagram: 1 React App, API Client, Express Middleware/Routes/Services, PostgreSQL, Mock mode riêng | [TV3 chèn sơ đồ Component (nguồn PlantUML + ảnh) tại đây] |
| 3.2 | State Diagram: 6 trạng thái OrderItem, 3 trạng thái DiningSession, guard/role đúng Convention 2.3, Table chỉ là trạng thái suy ra | [TV3 chèn sơ đồ State (nguôn PlantUML + ảnh) tại đây] |
| 3.3 | Activity Diagram (AD-01..03): AD-01 Quy trình tổng quan End-to-End, AD-02 Quy trình gọi món, AD-03 Thanh toán và kết thúc phiên — swimlane theo 2 role (WAITER/MANAGER) | [TV1 chèn Activity Diagram PlantUML + ảnh tại đây] |
| 3.4 | Sequence Diagram các luồng chính: Mở bàn, Gọi món (idempotency), Bếp cập nhật, Phục vụ, Yêu cầu bill, Thanh toán CASH/TRANSFER, Đóng không thanh toán, Race condition | [TV3 chèn Sequence Diagram (TV3-04) tại đây] |
| 3.5 | ERD & Entity Spec: 6 thực thể (Table, DiningSession, Order, OrderItem, MenuItem, Payment), partial unique index, idempotency_keys bảng hạ tầng | [TV4 chèn ERD v2 (nguôn + ảnh) & Entity Spec tại đây] |
| 3.6 | Data Dictionary: kiểu/độ dài/default, ENUM, guest_count, quantity, note, reject_reason, closed_at, round_number, unit_price_snapshot, derived fields | [TV4 chèn Data Dictionary v2 đầy đủ tại đây] |
| 3.7 | API Contract chính thức: 11 endpoint, DTO request/response, error catalog, validation, idempotency scope, pagination, polling | [TV3/TV4 chèn `docs/api-contract.md` hoàn chỉnh tại đây] |
| 3.8 | Wireframe & UI Spec: 6 màn hình (Mobile 3, Desktop 3), responsive ≤480px / ≥1024px, màu trạng thái bàn, nút ≥44px, font ≥16px | [TV2 chèn Wireframe Desktop/Mobile 6 màn hình (TV2-04/05) tại đây] |
| 3.9 | Architecture/Integration Map: FE-BE contract, DB migration/seed, mock server, CI checks (typecheck, test, build, contract check) | [TV3 chèn Architecture Map (TV3-05) tại đây] |

---

### CHƯƠNG 4: KIỂM THỬ & ĐẢM BẢO CHẤT LƯỢNG QA (TRÁCH NHIỆM TV5)

| Mục | Nội dung chính | Trạng thái / Ghi chú |
|-----|----------------|----------------------|
| 4.1 | Chiến lược kiểm thử: Risk-based, bao phủ FR/NFR MVP, ca Đúng/Sai/Biên, 2 thiết bị thật dùng chung BE/DB, không mock tab riêng làm bằng chứng | TV5 tự viết |
| 4.2 | Ma trận truy vết (RTM) bản đầy đủ: file `TV5-02_Ma_tran_truy_vet_yeu_cau.xlsx` — cột FR, RB, UC, BR/DEC, API, AC/DEMO, TC chuẩn, TC chi tiết, trạng thái design/execution | [TV5 chèn link file Excel + bảng tóm tắt coverage % tại đây] |
| 4.3 | Kịch bản kiểm thử chức năng: file `TV5-03_Kich_ban_kiem_thu_chuc_nang.md` — 5 nhóm TC-A..E (32 ca), mapping DEMO-01..14 | [TV5 chèn tóm tắt 5 nhóm + link file đầy đủ tại đây] |
| 4.4 | Kịch bản kiểm thử Tính tiền & Thanh toán: file `TV5-04_Kich_ban_kiem_thu_tinh_tien_thanh_toan.md` — 10 ca TC-BILL-01..10 | [TV5 chèn tóm tắt 10 ca + link file đầy đủ tại đây] |
| 4.5 | Kết quả thực thi (TV5-06): Bảng Pass/Fail theo từng TC, evidence (screenshot/log), defect log, traceability cập nhật execution status | [TV5 chèn sau khi chạy TV5-06, Tuần 4] |
| 4.6 | Non-functional verification: NFR-01 (hiệu năng polling 3s, latency thực tế), NFR-02 (X-Role demo, 403 ROLE_REQUIRED/FORBIDDEN_ROLE), NFR-03 (Responsive 2 thiết bị), NFR-04 (idempotency replay, race, atomicity) | [TV5 chèn kết quả đo thực tế tại đây] |

---

### CHƯƠNG 5: KẾT QUẢ ĐẠT ĐƯỢC & HƯỚNG PHÁT TRIỂN

| Mục | Nội dung chính | Trạng thái / Ghi chú |
|-----|----------------|----------------------|
| 5.1 | Tóm tắt sản phẩm đã nghiệm thu: 7 UC, 11 API, 6 màn hình, coverage 100% FR MVP, test Pass/Fail có evidence | [TV1/TV5 tổng hợp tại đây] |
| 5.2 | Điểm mạnh: Truy vết đầy đủ, idempotency đúng chuẩn, atomicity DB, responsive thật 2 thiết bị, convention chặt chẽ | [TV5 tự viết] |
| 5.3 | Hạn chế & Technical Debt: Mock chỉ dev, BE scaffold 501, chưa có login thật/audit/kho, polling không SLA tuyệt đối | [TV3/TV4/TV5 đóng góp tại đây] |
| 5.4 | Hướng phát triển (Post-MVP): Chuyển/gộp bàn, VAT/giảm giá, Audit log, Quản trị 5 role, QR gateway thật, WebSocket thay polling | [TV1 chèn roadmap tại đây] |
| 5.5 | Phụ lục: Convention v2.1, Change Log, API Contract, RTM Excel, Test Case Excel, Evidence zip, GitHub repo manifest | [TV1 chèn danh sách phụ lục & link tại đây] |

---

## DANH SÁCH FILE ĐÍNH KÈM / MANIFEST (CẬP NHẬT TUẦN 4)

| Task | Owner | Sản phẩm | Link Repo/Drive | Version | Reviewer | Trạng thái |
|------|-------|----------|-----------------|---------|----------|------------|
| TV1-03/04/05 | TV1 | Convention v2.1, UC/EX Spec, Activity Swimlane | [TV1 điền] | v2.1 | TV2, TV5 | Review |
| TV2-02/03/04/05 | TV2 | SRS v2, User Flow, Screen Map, Wireframe 6 màn hình | [TV2 điền] | v2 | TV1, TV5 | Review |
| TV3-02/03/04/05 | TV3 | Component/State/Sequence Diagram, API Contract, Scaffold PR | [TV3 điền] | v2 | TV1, TV4 | Review |
| TV4-02/03/04/05 | TV4 | ERD v2, Entity Spec, Data Dictionary v2, Migration/Seed | [TV4 điền] | v2 | TV1, TV3 | Review |
| TV5-02/03/04/05/06 | TV5 | RTM, TC Chức năng, TC Billing, Khung Báo cáo, Demo Script, Kết quả chạy | [TV5 điền] | v2 | TV1, TV2 | Review |

=======
# TV5-05 — Khung Báo cáo Đồ án Phân tích & Thiết kế Hệ thống

**Đồ án:** Hệ thống quản lý nhà hàng bia hơi — Vận hành bàn & Quy trình chạy bàn  
**Nhiệm vụ:** TV5-05 — Khung Báo cáo & Kịch bản Demo nghiệm thu  
**Người thực hiện:** Trần Đức Anh — TV5  
**Ngày lập:** 12/12/2026  
**Tài liệu tham chiếu:** Convention v2.1 (TV1), SRS v2 & User Flow (TV2), Component/State Diagram & API Contract (TV3), ERD & Data Dictionary (TV4), Ma trận truy vết (TV5-02), Kịch bản kiểm thử chức năng (TV5-03), Kịch bản kiểm thử Tính tiền & Thanh toán (TV5-04)

---

## MỤC LỤC BÁO CÁO (Đề cương chi tiết)

> **Quy ước:** Các mục có thẻ **[TVx chèn nội dung/sơ đồ ... tại đây]** là phần do thành viên TVx phụ trách tổng hợp/cung cấp. TV5 sẽ đóng khung chung, ghép nhận và định dạng thống nhất vào Tuần 4.

---

## PHÂN CÔNG VIẾT BÁO CÁO CHI TIẾT (TV1 – TV5)

| STT | Chương / Mục báo cáo | Nội dung & Sản phẩm cần bàn giao | Người phụ trách | Nguồn tài liệu tham chiếu | Hạn hoàn thành | Trạng thái |
|-----|----------------------|----------------------------------|-----------------|---------------------------|----------------|------------|
| 1 | Chương 1: Tổng quan bài toán & Phạm vi | 1.1 Giới thiệu bài toán, bối cảnh nghiệp vụ<br>1.2 Bảng phạm vi MVP (7 UC, 6 thực thể, 11 API, 2 role, 6 màn hình)<br>1.3 Danh sách Out-of-MVP<br>1.4 Ràng buộc kỹ thuật: PostgreSQL, React + Express, polling 3s, header X-Role, idempotency-key, TECH-01..TECH-05<br>1.5 Tóm tắt Convention v2.1, Change Log CR-01..05, độ ưu tiên P0/P1/P2 | TV1 (An) | Convention v2.1, W2_TV1_BanGiao_Tuan2, Change Log | Tuần 4 đầu | Chờ bàn giao |
| 2 | Chương 2, Mục 2.1: Use Case Spec & Exception | UC-01..07, UC-06a, Exception Flow EX-01..10, quyền API, transition trạng thái | TV1 (An) | W2_TV1_UseCaseSpec_Exceptions_v2, Convention 2.1/2.2/2.3 | Tuần 4 đầu | Chờ bàn giao |
| 3 | Chương 2, Mục 2.2: Business Rules & Decisions | BR-01..12, DEC-01..07 đầy đủ: trạng thái bàn/phiên/món, chuyển trạng thái hợp lệ, quyền API, tính tiền SERVED, snapshot giá, idempotency, giới hạn tiền, đóng không thanh toán | TV1 (An) | Convention 2.1/2.2/2.3/2.5, Conflict Resolution mục 2 | Tuần 4 đầu | Chờ bàn giao |
| 4 | Chương 2, Mục 2.3: Functional Requirements (SRS v2) | FR-01..16, NFR-01..04, mapping FR ↔ RB ↔ UC, phân loại Must/Out, quy tắc tính tiền thay thế ví dụ giao từng phần | TV2 (Thanh) | W2_TV2_SRS_v2, Conflict Resolution mục 5 | Tuần 4 đầu | Chờ bàn giao |
| 5 | Chương 2, Mục 2.4: User Flow & Screen Map | 6 route (M-01..M-03, D-01..D-03), luồng chính/ngoại lệ, trạng thái disabled/nút ẩn theo quyền, sơ đồ User Flow | TV2 (Thanh) | W2_TV2_UserFlow_ScreenMap_v2 | Tuần 4 đầu | Chờ bàn giao |
| 6 | Chương 2, Mục 2.5: Ma trận truy vết (RTM) | RTM tóm tắt: FR/RB ↔ UC ↔ BR/DEC ↔ API ↔ DEMO/TC chuẩn ↔ TC chi tiết ↔ Trạng thái design/execution, link file Excel đầy đủ | TV5 (Đức Anh) | TV5-02_Ma_tran_truy_vet_yeu_cau.xlsx, TV5-03, TV5-04 | Tuần 4 đầu | TV5 tự làm |
| 7 | Chương 3, Mục 3.1: Component Diagram | Sơ đồ Component: React App, API Client, Express Middleware/Routes/Services, PostgreSQL, Mock mode riêng (nguồn PlantUML + ảnh) | TV3 (Huy) | W2_TV3_ComponentDiagram_v2 | Tuần 4 đầu | Chờ bàn giao |
| 8 | Chương 3, Mục 3.2: State Diagram | Sơ đồ State: 6 trạng thái OrderItem, 3 trạng thái DiningSession, guard/role đúng Convention 2.3, Table là trạng thái suy ra (nguồn PlantUML + ảnh) | TV3 (Huy) | W2_TV3_StateDiagram_v2 | Tuần 4 đầu | Chờ bàn giao |
| 9 | Chương 3, Mục 3.3: Activity Diagram (AD-01..03) | AD-01 Quy trình tổng quan End-to-End, AD-02 Quy trình gọi món, AD-03 Thanh toán và kết thúc phiên — swimlane theo 2 role (WAITER/MANAGER) | TV1 (An) | W3_TV1_Activity_Swimlane_v2 | Tuần 4 đầu | Chờ bàn giao |
| 10 | Chương 3, Mục 3.4: Sequence Diagram | Sequence các luồng chính: Mở bàn, Gọi món (idempotency), Bếp cập nhật, Phục vụ, Yêu cầu bill, Thanh toán CASH/TRANSFER, Đóng không thanh toán, Race condition | TV3 (Huy) | TV3-04 Sequence Diagram | Tuần 4 đầu | Chờ bàn giao |
| 11 | Chương 3, Mục 3.5: ERD & Entity Spec | ERD v2: 6 thực thể, partial unique index, idempotency_keys bảng hạ tầng, Entity Spec chi tiết (nguồn + ảnh) | TV4 (Hữu Việt) | W2_TV4_ERD_v2, W2_TV4_EntitySpec_v2 | Tuần 4 đầu | Chờ bàn giao |
| 12 | Chương 3, Mục 3.6: Data Dictionary | Data Dictionary v2: kiểu/độ dài/default, ENUM, guest_count, quantity, note, reject_reason, closed_at, round_number, unit_price_snapshot, derived fields | TV4 (Hữu Việt) | W2_TV4_Data_Dictionary_v2 | Tuần 4 đầu | Chờ bàn giao |
| 13 | Chương 3, Mục 3.7: API Contract chính thức | 11 endpoint, DTO request/response, error catalog, validation, idempotency scope, pagination, polling (docs/api-contract.md) | TV3 (Huy) + TV4 (Hữu Việt) | docs/api-contract.md, TV3/TV4 bàn giao | Tuần 4 đầu | Chờ bàn giao |
| 14 | Chương 3, Mục 3.8: Wireframe & UI Spec | Wireframe 6 màn hình (Mobile 3, Desktop 3), responsive ≤480px/≥1024px, màu trạng thái bàn, nút ≥44px, font ≥16px | TV2 (Thanh) | W2_TV2_Wireframe_v2 (TV2-04/05) | Tuần 4 đầu | Chờ bàn giao |
| 15 | Chương 3, Mục 3.9: Architecture/Integration Map | FE-BE contract, DB migration/seed, mock server, CI checks (typecheck, test, build, contract check) | TV3 (Huy) | TV3-05 Architecture Map | Tuần 4 đầu | Chờ bàn giao |
| 16 | Chương 4: Kiểm thử & Đảm bảo chất lượng QA (toàn bộ) | 4.1 Chiến lược kiểm thử, 4.2 RTM Excel, 4.3 TC Chức năng (TV5-03), 4.4 TC Billing (TV5-04), 4.5 Kết quả thực thi (TV5-06), 4.6 NFR verification | TV5 (Đức Anh) | TV5-02, TV5-03, TV5-04, TV5-06 evidence | Tuần 4 giữa | TV5 tự làm |
| 17 | Chương 5: Kết quả & Hướng phát triển | 5.1 Tóm tắt sản phẩm nghiệm thu, 5.2 Điểm mạnh, 5.3 Hạn chế & Technical Debt, 5.4 Roadmap Post-MVP (không có UC-06a vì đã thuộc MVP), 5.5 Phụ lục & Manifest | TV5 (Đức Anh) biên tập tổng hợp, TV1/TV3/TV4/TV5 đóng góp | Tất cả deliverables Tuần 2-3, TV5-06 kết quả | Tuần 4 cuối | TV5 tổng hợp |
| 18 | Biên tập, định dạng, xuất Word/PDF cuối cùng | Ghép nối toàn bộ chương, thống nhất font Times New Roman 11, mục lục tự động, trang bìa, danh mục hình/bảng, xuất PDF | TV5 (Đức Anh) | File .md/.xlsx/.pdf các thành viên bàn giao | Tuần 4 cuối | TV5 tự làm |

---

### CHƯƠNG 1: TỔNG QUAN BÀI TOÁN & PHẠM VI NHÀ HÀNG BIA HƠI

| Mục | Nội dung chính | Trạng thái / Ghi chú |
|-----|----------------|----------------------|
| 1.1 | Giới thiệu bài toán: Mô hình nhà hàng bia hơi, đặc thúc vận hành bàn, quy trình gọi món — chạy bàn — thanh toán | [TV1 chèn nội dung bối cảnh nghiệp vụ tại đây] |
| 1.2 | Phạm vi hệ thống (MVP): 7 Use Case lõi, 6 thực thể nghiệp vụ, 11 API endpoint, 2 role (WAITER/MANAGER), 6 màn hình chính | [TV1 chèn bảng phạm vi MVP tại đây] |
| 1.3 | Ngoài phạm vi (Out-of-MVP): Chuyển/gộp bàn, VAT/giảm giá, tách bill/hoàn tiền, audit log, quản trị kho, login thật, quản trị 5 role | [TV1 chèn danh sách Out-of-MVP tại đây] |
| 1.4 | Ràng buộc kỹ thuật: PostgreSQL, React + Express, polling 3s, demo 2 role qua header `X-Role`, idempotency-key bắt buộc | [TV3 chèn ràng buộc kỹ thuật & TECH-01..TECH-05 tại đây] |
| 1.5 | Quy ước nhóm: Baseline `00_CONTRACT v2.1`, Change Log CR-01..05, quy tắc độ ưu tiên P0/P1/P2 | [TV1 chèn tóm tắt Convention v2.1 tại đây] |

---

### CHƯƠNG 2: PHÂN TÍCH YÊU CẦU & USE CASE / BUSINESS RULES

| Mục | Nội dung chính | Trạng thái / Ghi chú |
|-----|----------------|----------------------|
| 2.1 | Danh sách Use Case: UC-01 Xem & Mở bàn, UC-02 Gọi món & Gọi thêm, UC-03 Hủy món, UC-04 Bếp cập nhật trạng thái, UC-05 Phục vụ & Theo dõi, UC-06 Xem chi tiết & Hóa đơn, UC-07 Thanh toán & Đóng phiên, UC-06a Đóng không thanh toán (bổ trợ) | [TV1 chèn Use Case Spec & Exception Flow tại đây] |
| 2.2 | Business Rules (BR-01..12) & Decisions (DEC-01..07): trạng thái bàn/phiên/món, chuyển trạng thái hợp lệ, quyền API, tính tiền chỉ SERVED, snapshot đơn giá, idempotency, giới hạn tiền, đóng không thanh toán | [TV1 chèn bảng BR/DEC đầy đủ tại đây] |
| 2.3 | Functional Requirements (FR-01..16, NFR-01..04) theo SRS v2: mapping FR ↔ RB ↔ UC, phân loại Must/Out | [TV2 chèn bảng FR/NFR đã chốt (mục 5 Conflict Resolution) tại đây] |
| 2.4 | User Flow & Screen Map: 6 route (M-01..M-03, D-01..D-03), luồng chính & luồng ngoại lệ, trạng thái disabled/nút ẩn theo quyền | [TV2 chèn sơ đồ User Flow & bảng Screen Map tại đây] |
| 2.5 | Ma trận truy vết (RTM): FR/RB ↔ UC ↔ BR/DEC ↔ API ↔ DEMO/TC chuẩn ↔ TC chi tiết ↔ Trạng thái design/execution | [TV5 chèn bản tóm tắt từ TV5-02, kèm link file Excel đầy đủ] |

---

### CHƯƠNG 3: THIẾT KẾ KIẾN TRÚC / DỮ LIỆU / GIAO DIỆN

| Mục | Nội dung chính | Trạng thái / Ghi chú |
|-----|----------------|----------------------|
| 3.1 | Component Diagram: 1 React App, API Client, Express Middleware/Routes/Services, PostgreSQL, Mock mode riêng | [TV3 chèn sơ đồ Component (nguồn PlantUML + ảnh) tại đây] |
| 3.2 | State Diagram: 6 trạng thái OrderItem, 3 trạng thái DiningSession, guard/role đúng Convention 2.3, Table chỉ là trạng thái suy ra | [TV3 chèn sơ đồ State (nguôn PlantUML + ảnh) tại đây] |
| 3.3 | Activity Diagram (AD-01..03): AD-01 Quy trình tổng quan End-to-End, AD-02 Quy trình gọi món, AD-03 Thanh toán và kết thúc phiên — swimlane theo 2 role (WAITER/MANAGER) | [TV1 chèn Activity Diagram PlantUML + ảnh tại đây] |
| 3.4 | Sequence Diagram các luồng chính: Mở bàn, Gọi món (idempotency), Bếp cập nhật, Phục vụ, Yêu cầu bill, Thanh toán CASH/TRANSFER, Đóng không thanh toán, Race condition | [TV3 chèn Sequence Diagram (TV3-04) tại đây] |
| 3.5 | ERD & Entity Spec: 6 thực thể (Table, DiningSession, Order, OrderItem, MenuItem, Payment), partial unique index, idempotency_keys bảng hạ tầng | [TV4 chèn ERD v2 (nguôn + ảnh) & Entity Spec tại đây] |
| 3.6 | Data Dictionary: kiểu/độ dài/default, ENUM, guest_count, quantity, note, reject_reason, closed_at, round_number, unit_price_snapshot, derived fields | [TV4 chèn Data Dictionary v2 đầy đủ tại đây] |
| 3.7 | API Contract chính thức: 11 endpoint, DTO request/response, error catalog, validation, idempotency scope, pagination, polling | [TV3/TV4 chèn `docs/api-contract.md` hoàn chỉnh tại đây] |
| 3.8 | Wireframe & UI Spec: 6 màn hình (Mobile 3, Desktop 3), responsive ≤480px / ≥1024px, màu trạng thái bàn, nút ≥44px, font ≥16px | [TV2 chèn Wireframe Desktop/Mobile 6 màn hình (TV2-04/05) tại đây] |
| 3.9 | Architecture/Integration Map: FE-BE contract, DB migration/seed, mock server, CI checks (typecheck, test, build, contract check) | [TV3 chèn Architecture Map (TV3-05) tại đây] |

---

### CHƯƠNG 4: KIỂM THỬ & ĐẢM BẢO CHẤT LƯỢNG QA (TRÁCH NHIỆM TV5)

| Mục | Nội dung chính | Trạng thái / Ghi chú |
|-----|----------------|----------------------|
| 4.1 | Chiến lược kiểm thử: Risk-based, bao phủ FR/NFR MVP, ca Đúng/Sai/Biên, 2 thiết bị thật dùng chung BE/DB, không mock tab riêng làm bằng chứng | TV5 tự viết |
| 4.2 | Ma trận truy vết (RTM) bản đầy đủ: file `TV5-02_Ma_tran_truy_vet_yeu_cau.xlsx` — cột FR, RB, UC, BR/DEC, API, AC/DEMO, TC chuẩn, TC chi tiết, trạng thái design/execution | [TV5 chèn link file Excel + bảng tóm tắt coverage % tại đây] |
| 4.3 | Kịch bản kiểm thử chức năng: file `TV5-03_Kich_ban_kiem_thu_chuc_nang.md` — 5 nhóm TC-A..E (32 ca), mapping DEMO-01..14 | [TV5 chèn tóm tắt 5 nhóm + link file đầy đủ tại đây] |
| 4.4 | Kịch bản kiểm thử Tính tiền & Thanh toán: file `TV5-04_Kich_ban_kiem_thu_tinh_tien_thanh_toan.md` — 10 ca TC-BILL-01..10 | [TV5 chèn tóm tắt 10 ca + link file đầy đủ tại đây] |
| 4.5 | Kết quả thực thi (TV5-06): Bảng Pass/Fail theo từng TC, evidence (screenshot/log), defect log, traceability cập nhật execution status | [TV5 chèn sau khi chạy TV5-06, Tuần 4] |
| 4.6 | Non-functional verification: NFR-01 (hiệu năng polling 3s, latency thực tế), NFR-02 (X-Role demo, 403 ROLE_REQUIRED/FORBIDDEN_ROLE), NFR-03 (Responsive 2 thiết bị), NFR-04 (idempotency replay, race, atomicity) | [TV5 chèn kết quả đo thực tế tại đây] |

---

### CHƯƠNG 5: KẾT QUẢ ĐẠT ĐƯỢC & HƯỚNG PHÁT TRIỂN

| Mục | Nội dung chính | Trạng thái / Ghi chú |
|-----|----------------|----------------------|
| 5.1 | Tóm tắt sản phẩm đã nghiệm thu: 7 UC, 11 API, 6 màn hình, coverage 100% FR MVP, test Pass/Fail có evidence | [TV1/TV5 tổng hợp tại đây] |
| 5.2 | Điểm mạnh: Truy vết đầy đủ, idempotency đúng chuẩn, atomicity DB, responsive thật 2 thiết bị, convention chặt chẽ | [TV5 tự viết] |
| 5.3 | Hạn chế & Technical Debt: Mock chỉ dev, BE scaffold 501, chưa có login thật/audit/kho, polling không SLA tuyệt đối | [TV3/TV4/TV5 đóng góp tại đây] |
| 5.4 | Hướng phát triển (Post-MVP): Chuyển/gộp bàn, VAT/giảm giá, Audit log, Quản trị 5 role, QR gateway thật, WebSocket thay polling | [TV1 chèn roadmap tại đây] |
| 5.5 | Phụ lục: Convention v2.1, Change Log, API Contract, RTM Excel, Test Case Excel, Evidence zip, GitHub repo manifest | [TV1 chèn danh sách phụ lục & link tại đây] |

---

## DANH SÁCH FILE ĐÍNH KÈM / MANIFEST (CẬP NHẬT TUẦN 4)

| Task | Owner | Sản phẩm | Link Repo/Drive | Version | Reviewer | Trạng thái |
|------|-------|----------|-----------------|---------|----------|------------|
| TV1-03/04/05 | TV1 | Convention v2.1, UC/EX Spec, Activity Swimlane | [TV1 điền] | v2.1 | TV2, TV5 | Review |
| TV2-02/03/04/05 | TV2 | SRS v2, User Flow, Screen Map, Wireframe 6 màn hình | [TV2 điền] | v2 | TV1, TV5 | Review |
| TV3-02/03/04/05 | TV3 | Component/State/Sequence Diagram, API Contract, Scaffold PR | [TV3 điền] | v2 | TV1, TV4 | Review |
| TV4-02/03/04/05 | TV4 | ERD v2, Entity Spec, Data Dictionary v2, Migration/Seed | [TV4 điền] | v2 | TV1, TV3 | Review |
| TV5-02/03/04/05/06 | TV5 | RTM, TC Chức năng, TC Billing, Khung Báo cáo, Demo Script, Kết quả chạy | [TV5 điền] | v2 | TV1, TV2 | Review |

>>>>>>> e65becf (fix(tv5): resolve all PR #4 review items, sync QA seed & add M1 UC-01 suite)
> **Lưu ý:** Các ô `[TVx chèn ... tại đây]` sẽ được thay thế nội dung thực tế khi từng thành viên bàn giao. TV5 chịu trách nhiệm ghép nối, định dạng thống nhất, xuất PDF cuối cùng Tuần 4.