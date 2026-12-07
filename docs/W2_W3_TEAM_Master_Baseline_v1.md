# HỒ SƠ CHỐT CHUNG TUẦN 2 & KICKOFF TUẦN 3

**Project:** Hệ thống Quản lý Nhà hàng Bia hơi — Vận hành bàn & Quy trình chạy bàn (MVP)  
**Owner:** TV1 – An (BA / Team Leader)  
**Phiên bản hồ sơ:** v1.0 — 07/12/2026  
**Baseline nghiệp vụ:** `00_CONTRACT v2.1`, CR-01..05  
**Quyết định quản lý đề xuất để Leader phát hành:** Week 2 = Conditional Close; Week 3 = In Progress.  
**Đối tượng:** TV1 An · TV2 Thanh · TV3 Huy · TV4 Hữu Việt · TV5 Đức Anh.

> **Cách sử dụng:** Đây là bản hợp nhất nội dung cuối của các role, đã sửa các conflict phát hiện qua review; mọi thành viên đọc phần A (chuẩn chung), phần B (SRS/RTM chuẩn), sau đó thực hiện phần C của role mình. Khi Leader phát hành, dùng hồ sơ này để giải quyết cách diễn đạt mâu thuẫn giữa các tài liệu Tuần 2. Không tự thay đổi ID, endpoint, enum, scope. Các lựa chọn kỹ thuật cụ thể hóa mới được nêu rõ ở A.8. Không coi tài liệu này là bằng chứng code đã được sửa, test đã pass hoặc thành viên đã ký nghiệm thu.

## Mục lục

- [0. Kiểm tra nguồn và GitHub](#0-kiểm-tra-nguồn-và-github)
- [A. Baseline chung](#a-baseline-chung)
- [B. SRS và ma trận truy vết chuẩn](#b-srs-và-ma-trận-truy-vết-chuẩn)
- [C. Bàn giao riêng từng role](#c-bàn-giao-riêng-từng-role)
- [D. Bộ test chuẩn hóa và backlog QA](#d-bộ-test-chuẩn-hóa-và-backlog-qa)
- [E. Nghiệm thu Tuần 2 và triển khai Tuần 3](#e-nghiệm-thu-tuần-2-và-triển-khai-tuần-3)

## 0. Kiểm tra nguồn và GitHub

### 0.1. Nguồn được đối chiếu

| Nguồn | Phiên bản/sản phẩm sử dụng |
|---|---|
| Convention | `team_convention_bia_hoi.md` v2.0; `00_CONTRACT_v2.1.md` trong bộ TV1 v2 |
| Quyết định Leader | `W2_TEAM_Conflict_Resolution_v1.md` — CR-01..05 |
| TV1 | `eeeW2_TV1_BanGiao_Tuan2_Full_v2.pdf` (17 trang, đặc tả UC, EX, phân quyền, RTM và UML); file Markdown nguồn trong bộ TV1 v2 |
| TV2 | `báo-cáo-v2-tuần-2-thanh.docx` — SRS, User Flow, Screen Map, wireframe sơ bộ |
| TV3 | Repo GitHub tại snapshot bên dưới; API draft, DTO, routes, mock, DDL, README; chưa có Component/State Diagram chính thức |
| TV4 | `W2_TV4_EntitySpec_v2.md`, `W2_TV4_Data_Dictionary_v2.md` — 6 thực thể, ERD, constraint, transaction |
| TV5 | `TV5-02_Ma_tran_truy_vet_yeu_cau(1).xlsx` (16 FR + 4 NFR); `TV5-03_Kich_ban_kiem_thu_chuc_nang(1).xlsx` (32 TC, 5 nhóm) |

Khi nội dung nguồn mâu thuẫn, giữ các quyết định v2.1, sửa SRS và RTM theo phần B, không lấy RTM cũ hoặc mock làm nguồn nghiệp vụ. Bản v2.0 và hồ sơ cũ giữ để truy lịch sử.

### 0.2. Snapshot repository được kiểm tra lại ngày 07/12/2026

Repo: <https://github.com/PhamAn56/PT-TKHT>

| Branch | HEAD hiện tại | So với review trước |
|---|---|---|
| [`main`](https://github.com/PhamAn56/PT-TKHT/tree/211cd2383bd59e057146b0ed9d5e6090cf873c6c) | `211cd2383bd59e057146b0ed9d5e6090cf873c6c` | Không đổi; chỉ `.gitignore`, `docs/00_CONTRACT_v2.0.md` |
| [`feature/TV3-02-api-contract-scaffold`](https://github.com/PhamAn56/PT-TKHT/tree/c538434f3997dc24a7d97d20fe41db8130d06392) | `c538434f3997dc24a7d97d20fe41db8130d06392` | Không đổi; có FE/BE scaffold, API/SQL draft, mock, tests |

Đã kiểm tra cây file recursive của cả hai HEAD (không bị truncate), danh sách branch, PR và Issue: 2 branch, 0 PR, 0 Issue. Không thấy v2.1, bản chốt mới, Component Diagram hay State Diagram trong repo. Đã đọc lại các file trọng yếu của branch scaffold. Không đồng nghĩa mọi file ở máy cá nhân/Drive chưa tồn tại. Không chạy build/test/merge; README ghi 19 test mock và 6 test HTTP, chưa xác minh kết quả thực thi. Backend nghiệp vụ còn `notImplementedServices` (501); mock theo tab không chứng minh đồng bộ hai thiết bị.

### 0.3. Conflict ledger (đóng về mặt quyết định, không đồng nghĩa đã sửa file)

| ID | Hiện trạng | Quyết định thay thế | Owner áp dụng | Trạng thái |
|---|---|---|---|---|
| FC-01 | TV2/TV5 gán BR theo số FR; BR-14 không tồn tại | Dùng BR-01..12 và bảng B.1 | TV2/TV5 | Đã chốt nội dung; file cũ cần đồng bộ |
| FC-02 | SRS ghi “theo quy tắc gốc” về validation/bill/giá | Dùng A.3–A.6 và B.1 trực tiếp | TV2 | Đã chốt nội dung |
| FC-03 | 11 khung A/B chưa map route, thiếu sơ đồ bàn MANAGER/đóng không Payment WAITER | 6 route; A/B là panel/dialog, không thêm route | TV2/TV3 | Đã chốt nội dung |
| FC-04 | Một số TC có expected mơ hồ, sai tổng, QR, SLA | Thay expected bằng D.1 | TV5 | Đã chốt nội dung |
| FC-05 | Coverage còn thiếu nhưng RTM ghi hoàn thiện | D.2 và B.2; Not Run | TV5 | Backlog W3, chưa có kết quả chạy |
| FC-06 | SQL draft SERIAL/CHECK, DTO guard cũ; ORM chưa chọn | A.6–A.8: IDENTITY, ENUM, Drizzle, giữ tên DTO | TV3/TV4 | Đã chốt thiết kế; chưa triển khai |
| FC-07 | TV3 chưa có sơ đồ UML xác minh | C.3 yêu cầu nộp link/nguồn | TV3 | Thiếu bằng chứng; không đánh Done |
| FC-08 | Repo v2.0, chưa peer review/PR | E.1–E.3 | TV1/TV3/cả nhóm | Chờ phát hành/ghi nhận |
| FC-09 | Mock bill/close dùng số Order, không dùng SERVED; key không hash | A.3/A.5, C.3 | TV3/TV4 | Đã chốt; repo chưa sửa |

---

## A. Baseline chung

### A.1. Phạm vi, actor và mã nghiệp vụ

Giữ 7 UC lõi, UC-06a bổ trợ, 6 thực thể nghiệp vụ, 11 API, 2 role kỹ thuật, 6 màn hình chính. Không mở rộng project 5 tuần.

| Actor | Vai trò | Giao diện |
|---|---|---|
| ACT-01 — Nhân viên chạy bàn | WAITER | Mobile `/m` |
| ACT-02 — Quản lý nhà hàng | MANAGER | Desktop `/admin` |
| ACT-03 — Bếp/Quầy bia | ACT-02 mô phỏng | Không tài khoản/UI độc lập |
| ACT-04 — Thu ngân | ACT-02 mô phỏng | Không tài khoản/UI độc lập |

| UC | Tên chuẩn | Actor/hành vi chính | API |
|---|---|---|---|
| UC-01 | Xem sơ đồ bàn & Mở bàn | Cả hai xem; WAITER mở | 01,02 |
| UC-02 | Gọi món lần đầu & Gọi thêm | Cả hai xem menu; WAITER tạo Order | 03,04 |
| UC-03 | Hủy món trước khi chế biến | WAITER hủy toàn dòng NEW | 07 |
| UC-04 | Mô phỏng Bếp/Quầy bia cập nhật trạng thái & báo hết món | MANAGER chế biến/từ chối | 06,07 |
| UC-05 | Theo dõi & Xác nhận phục vụ (đã mang món) | Cả hai theo dõi; WAITER xác nhận READY | 05,07 |
| UC-06 | Xem chi tiết phiên & Gửi yêu cầu thanh toán | Cả hai; WAITER luồng chính | 05,08,09 |
| UC-06a | Đóng phiên không thanh toán | Cả hai; độc lập UC-06 | 11 |
| UC-07 | Xác nhận thanh toán & Đóng bàn | MANAGER xác nhận, đóng nguyên tử; cả hai xem bill | 09,10 |

**Ngoài MVP:** login/xác thực thật, 5 tài khoản/role độc lập, chuyển/gộp/đặt bàn, quản lý kho/menu chuyên biệt, audit log nhạy cảm, giao từng phần, hủy sau NEW, sửa quantity sau gửi, mở lại BILL_REQUESTED, VAT/phụ phí/voucher/giảm giá, thanh toán từng phần, tách bill, hoàn tiền, QR gateway/in hóa đơn riêng. `X-Role` là mô phỏng demo, không phải bảo mật production. Báo hết món là Must Have.

### A.2. BR, DEC và TECH — giữ nguyên ID

| Mã | Quy tắc chốt |
|---|---|
| BR-01 | Table tách biệt DiningSession |
| BR-02 | Table → DiningSession → Order → OrderItem; lịch sử độc lập |
| BR-03 | Mỗi bàn tối đa 1 DiningSession chưa CLOSED |
| BR-04 | Chỉ tạo Order khi OPEN; gọi thêm tạo Order mới |
| BR-05 | OrderItem có menuItemId, quantity 1–99, unitPrice snapshot, status |
| BR-06 | Desktop mô phỏng chế biến, Mobile xác nhận phục vụ |
| BR-07 | Chỉ READY → SERVED |
| BR-08 | CANCELLED chỉ từ NEW; REJECTED từ NEW/PREPARING; không tính tiền, giữ lịch sử |
| BR-09 | SUM(quantity × unitPrice) chỉ SERVED; VND nguyên, VAT/discount=0 |
| BR-10 | Tối đa 1 Payment thành công/phiên; unique + idempotency |
| BR-11 | Đóng sau thanh toán hoặc API-11 đủ guard; CLOSED chỉ tra cứu (trừ replay hợp lệ) |
| BR-12 | WAITER/MANAGER theo quyền ở A.4 |

| Mã | Quyết định |
|---|---|
| DEC-01 | Một phiên hoạt động/bàn; không chuyển/gộp |
| DEC-02 | Snapshot giá, VND nguyên, không VAT/giảm giá |
| DEC-03 | State Model ở A.3; không hủy sau NEW |
| DEC-04 | REJECTED có lý do, giữ lịch sử, không tính tiền |
| DEC-05 | Thanh toán toàn bộ một lần CASH/TRANSFER; unique và idempotency |
| DEC-06 | Quyền hai role ở A.4 |
| DEC-07 | Điều kiện kết thúc phiên ở A.3 |
| TECH-01 | React/Vite/TypeScript/React Router; Express/TypeScript/Zod; PostgreSQL 16 + Drizzle ORM (chốt lựa chọn tại A.8) |
| TECH-02 | Một FE, hai nhóm route, dùng chung API client và DTO |
| TECH-03 | Polling 3 giây khi tab hoạt động, dừng khi ẩn, refresh sau thao tác/hiện tab |
| TECH-04 | Table.displayStatus dẫn xuất, không lưu DB |
| TECH-05 | Chọn role demo, X-Role; không login thật |
| TECH-06 | Laptop chạy FE/BE/DB, điện thoại cùng Wi-Fi, dùng IP laptop; mock chỉ chạy riêng tab |

### A.3. State Model và guard thanh toán

- `DiningSession.status`: OPEN, BILL_REQUESTED, CLOSED. Tạo mới OPEN. Không có transition quay lại OPEN.
- `Table.displayStatus`: AVAILABLE (không phiên chưa CLOSED), OCCUPIED (OPEN), BILLING (BILL_REQUESTED).
- `OrderItem.status`: NEW, PREPARING, READY, SERVED, CANCELLED, REJECTED.
- `MenuItem.category`: BEER, FOOD, DRINK. `Payment.method`: CASH, TRANSFER. `Payment.status`: PAID.
- Order không lưu status độc lập và không expose `Order.status` trong W3 contract. UI hiển thị trạng thái từng dòng.

| Nguồn | Đích | Role | Guard |
|---|---|---|---|
| NEW | PREPARING | MANAGER | Phiên OPEN |
| PREPARING | READY | MANAGER | Phiên OPEN |
| READY | SERVED | WAITER | Phiên OPEN, phục vụ toàn bộ quantity |
| NEW | CANCELLED | WAITER | Phiên OPEN, hủy toàn bộ quantity |
| NEW hoặc PREPARING | REJECTED | MANAGER | Phiên OPEN, rejectReason hợp lệ |

Mọi cặp khác không hợp lệ, kể cả chuyển cùng trạng thái. Ba trạng thái cuối không có transition tiếp theo. REJECTED không tự cập nhật MenuItem.isAvailable.

`pendingCount` = số dòng NEW/PREPARING/READY, `servedCount` = số dòng SERVED. Đây là số dòng, không phải tổng quantity. `pendingCount` là tên nghiệp vụ, không tự thêm/đổi tên DTO (A.6).

| Phiên / dữ liệu | API-08 yêu cầu bill | API-10 xác nhận thanh toán | API-11 đóng không thanh toán |
|---|---|---|---|
| OPEN, pending > 0 | 409 ITEMS_NOT_SERVED | 409 SESSION_NOT_BILL_REQUESTED | 409 ITEMS_NOT_SERVED |
| OPEN, pending=0, served>0 | 200 → BILL_REQUESTED | 409 SESSION_NOT_BILL_REQUESTED | 409 SESSION_NOT_EMPTY |
| OPEN, chưa gọi món | 409 SESSION_EMPTY | 409 SESSION_NOT_BILL_REQUESTED | 200 → CLOSED, không Payment |
| OPEN, toàn CANCELLED/REJECTED (kể cả kết hợp) | 409 SESSION_EMPTY | 409 SESSION_NOT_BILL_REQUESTED | 200 → CLOSED, giữ lịch sử, không Payment |
| BILL_REQUESTED, pending=0, served>0, chưa Payment | 409 SESSION_NOT_OPEN | 201 → Payment PAID + CLOSED | 409 SESSION_NOT_OPEN |
| CLOSED, đã có Payment | 409 SESSION_NOT_OPEN | 409 PAYMENT_ALREADY_EXISTS nếu khác key; replay 201 nếu đúng key/payload | 409 SESSION_NOT_OPEN |
| CLOSED, không Payment | 409 SESSION_NOT_OPEN | 409 SESSION_NOT_BILL_REQUESTED | 409 SESSION_NOT_OPEN |

Bảng giả định role, payload, key và đối tượng hợp lệ; ưu tiên lỗi theo A.5. Trường hợp bất thường BILL_REQUESTED còn pending/không SERVED bị chặn API-10. Có món SERVED giá 0 vẫn phải qua API-08/10, Payment=0; API-11 không dựa grandTotal.

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> BILL_REQUESTED: API-08 [pending=0, served>0]
    BILL_REQUESTED --> CLOSED: API-10 [guards] / Payment PAID
    OPEN --> CLOSED: API-11 [pending=0, served=0] / no Payment
    CLOSED --> [*]
```

### A.4. Screen Map và phân quyền API

| Screen | Route chính | Nội dung / thao tác |
|---|---|---|
| M-01 | `/m/tables` | Sơ đồ bàn, mở bàn AVAILABLE, chọn phiên hiện có |
| M-02 | `/m/sessions/:id` | Chi tiết/lịch sử, hủy NEW, xác nhận READY, xem bill, yêu cầu bill, đóng không thanh toán |
| M-03 | `/m/sessions/:id/order` | Menu, giỏ, số lượng/note, gửi Order; chỉ vào để gọi khi OPEN |
| D-01 | `/admin/tables` | Sơ đồ bàn, chọn phiên D-03 hoặc đi D-02; không mở bàn |
| D-02 | `/admin/kitchen` | Danh sách món, lọc nhóm, chuyển trạng thái, REJECTED có lý do |
| D-03 | `/admin/sessions/:id` | Chi tiết phiên, bill, yêu cầu bill hỗ trợ, thanh toán, đóng không Payment |

M-01 → M-02 ↔ M-03. D-01 → D-02 hoặc D-03, độc lập; không phải qua kitchen mới thanh toán. Chọn role demo là bước vào ứng dụng, không thêm màn hình nghiệp vụ thứ 7.

Prefix tất cả endpoint: `/api/v1`. Các path dưới đây tương đối với prefix. W=WAITER, M=MANAGER.

| API | Method/path | Role | Request | Success data |
|---|---|---|---|---|
| 01 | GET `/tables` | W,M | — | 200 TableDto[] |
| 02 | POST `/tables/{tableId}/dining-sessions` | W | guestCount, note? | 201 DiningSessionDto |
| 03 | GET `/menu-items` | W,M | — | 200 MenuItemDto[]; gồm unavailable |
| 04 | POST `/dining-sessions/{sessionId}/orders` | W | note?, items[{menuItemId,quantity,note?}], key | 201 OrderDto |
| 05 | GET `/dining-sessions/{sessionId}` | W,M | — | 200 SessionDetailDto |
| 06 | GET `/order-items?status=NEW,PREPARING,READY` | M | status query tùy chọn (mặc định như path) | 200 KitchenItemDto[] |
| 07 | PATCH `/order-items/{itemId}/status` | W,M theo transition | status, rejectReason? | 200 OrderItemDto |
| 08 | POST `/dining-sessions/{sessionId}/bill-request` | W,M | — | 200 DiningSessionDto |
| 09 | GET `/dining-sessions/{sessionId}/bill` | W,M | — | 200 BillDto |
| 10 | POST `/dining-sessions/{sessionId}/payments` | M | method, key | 201 {payment,session} |
| 11 | POST `/dining-sessions/{sessionId}/close-empty` | W,M | — | 200 DiningSessionDto |

Giữ path API-11 cũ nhưng UI dùng nhãn “Đóng phiên không thanh toán”. API-01/03/05/09 cho phép tra cứu không phụ thuộc guard của thao tác ghi. API-06 mặc định món chờ, sắp xếp orderedAt tăng dần (khi bằng nhau dùng ID để ổn định — chi tiết triển khai A.8). MANAGER có quyền API-03 nhưng không cần màn hình quản trị menu. API-07 dùng quyền theo cặp trạng thái, không chỉ trạng thái đích.

### A.5. Validation, HTTP error, idempotency

- Header mọi API `X-Role: WAITER | MANAGER`; `Content-Type: application/json` khi có body; `Idempotency-Key` bắt buộc API-04/10.
- Success `{ "data": ... }`; error `{ "error": { "code": "...", "message": "..." } }`. Test kiểm status/code; message tiếng Việt có thể chỉnh câu chữ.
- ID số nguyên dương trong miền INTEGER PostgreSQL; guestCount bắt buộc 1–50, UI mặc định 1, không giới hạn theo capacity; quantity 1–99, 1–30 dòng mỗi Order; note tối đa 200 ký tự sau trim theo Zod hiện tại; rejectReason bắt buộc 1–200 ký tự sau trim khi REJECTED. Không cắt cụt; không ghi Order dở dang. Giá lấy BE, không nhận tiền từ client để tính.
- Giữ các dòng cùng menuItemId riêng nếu payload gửi nhiều dòng; FE chỉ gộp trước gửi nếu cùng món/note và quantity vẫn hợp lệ. unavailable bị chặn ở UI và BE. Không tự thay đổi availability khi REJECTED.

| HTTP | Code | Khi nào |
|---|---|---|
| 400 | VALIDATION_ERROR | Payload/param/query sai, giới hạn sai, lý do REJECTED thiếu/blank, overflow |
| 400 | IDEMPOTENCY_KEY_REQUIRED | Thiếu/blank key trên API-04/10 |
| 403 | ROLE_REQUIRED | Thiếu/sai X-Role |
| 403 | FORBIDDEN_ROLE | Role không được phép gọi endpoint/transition hợp lệ |
| 404 | TABLE_NOT_FOUND / SESSION_NOT_FOUND / MENU_ITEM_NOT_FOUND / ORDER_ITEM_NOT_FOUND | Đối tượng tương ứng không tồn tại |
| 409 | SESSION_ALREADY_ACTIVE | Mở trùng bàn |
| 409 | SESSION_NOT_OPEN | Hành vi cần OPEN nhưng không OPEN |
| 409 | SESSION_NOT_BILL_REQUESTED | API-10 chưa BILL_REQUESTED |
| 409 | ITEMS_NOT_SERVED | Còn món chờ ở API-08/10/11 sau guard phiên |
| 409 | SESSION_EMPTY | API-08/10 không có SERVED sau guard trước |
| 409 | SESSION_NOT_EMPTY | API-11 có SERVED |
| 409 | INVALID_STATUS_TRANSITION | Cặp chuyển trạng thái món sai |
| 409 | MENU_ITEM_UNAVAILABLE | Món không khả dụng |
| 409 | PAYMENT_ALREADY_EXISTS | Đã có Payment (không phải replay hợp lệ) |
| 409 | IDEMPOTENCY_KEY_CONFLICT | Cùng phạm vi key thành công, khác payload chuẩn hóa |
| 501 | NOT_IMPLEMENTED | Chỉ scaffold, không được dùng cho backend nghiệp vụ đã nghiệm thu |

Thứ tự lỗi: role header → role endpoint → key bắt buộc → validate payload/param/query → replay/conflict → tồn tại → guard nghiệp vụ. API-07: OPEN → transition hợp lệ → role transition. API-08/11: OPEN → pending → served. API-10: Payment đã tồn tại → BILL_REQUESTED → pending → served. API-04 kiểm OPEN trước availability, rồi validate tài nguyên món và tổng tiền trong transaction (ID menu không tồn tại trả 404; nếu nhiều lỗi đồng thời theo thứ tự guard nêu trên, chi tiết TV4 ghi API Contract). Không dùng mã cũ `UNSERVED_ITEMS_REMAINING`, `HAS_UNFINISHED_ITEMS`, `ITEM_NOT_AVAILABLE`, `SESSION_CLOSED`.

**Idempotency:** phạm vi (endpoint mẫu, sessionId, key), kiểm tra quyền trước replay. Key UUID do FE sinh cho mỗi ý định; tối đa 128 ký tự (A.8). Hash payload đã validate/normalize; cùng key/payload đã thành công replay đúng status 201 và body cũ kể cả phiên CLOSED; cùng key khác payload trả 409; khác key là ý định mới, hai lượt gọi hợp lệ tạo hai Order; Payment thứ hai bị chặn. Không lưu lỗi như kết quả thành công. FE khóa ý định, giữ key và payload khi timeout; chỉ tạo key mới khi ý định mới hoặc đã xác định lần trước không thành công. BE lưu replay nguyên tử cùng nghiệp vụ và xử lý request concurrent, không chỉ dựa nút disabled.

### A.6. DTO chuẩn dùng cho W3 (giữ tương thích scaffold)

Giữ toàn bộ tên field dưới đây; không tự rename `pendingItemCount` thành `pendingCount` hoặc `blockingItemCount` trong SessionDetailDto. Tên biến nội bộ khác được phép. `servedCount` dùng nội bộ tính guard, chưa cần expose thêm. FE dùng flag BE, không dựa `orders.length` hoặc `grandTotal`.

| DTO | Field bắt buộc |
|---|---|
| TableDto | id, code, location, capacity, displayStatus, activeSession (null hoặc id,status,guestCount,openedAt,pendingItemCount,readyItemCount) |
| DiningSessionDto | id, tableId, guestCount, status, openedAt, closedAt (nullable), note (nullable) |
| MenuItemDto | id, name, category, unit, price, isAvailable |
| OrderItemDto | id, orderId, menuItemId, menuItemName, quantity, unitPrice, lineTotal, status, rejectReason (nullable), note (nullable), updatedAt |
| OrderDto | id, sessionId, roundNumber, createdAt, note (nullable), items[] |
| PaymentDto | id, sessionId, totalAmount, method, paidAt, status |
| SessionDetailDto | toàn bộ DiningSessionDto + table{id,code}, orders[], summary{servedTotal,pendingItemCount,canRequestBill,canCloseEmpty}, payment (nullable) |
| BillLineDto | orderItemId, roundNumber, menuItemName, quantity, unitPrice, lineTotal, status, billable, rejectReason (nullable) |
| BillDto | sessionId, tableCode, sessionStatus, lines[], subtotal, discount=0, vat=0, grandTotal, blockingItemCount |
| KitchenItemDto | toàn bộ OrderItemDto + sessionId, tableCode, roundNumber, category, orderedAt |

- `OrderItemDto.lineTotal = quantity * unitPrice` cho mọi trạng thái, là giá trị gốc lịch sử. Nếu UI có tổng giá trị gọi thì cộng tất cả dòng gốc; không dùng làm số phải trả. Có thể hiển thị tổng món còn hiệu lực như thông tin UI riêng nhưng không đánh đồng với tổng lịch sử/servedTotal.
- `BillDto.lines[].billable = (status === SERVED)`, `lineTotal = billable ? quantity*unitPrice : 0`; bao gồm mọi dòng trong bill. SERVED giá 0 vẫn billable=true.
- `summary.servedTotal = BillDto.subtotal = BillDto.grandTotal = SUM(SERVED)`; `Payment.totalAmount` tự tính khi chốt. Không lưu subtotal vào DB.
- `pendingItemCount` và `blockingItemCount` là cùng công thức số dòng chờ; `readyItemCount` đếm riêng READY. `canRequestBill = OPEN && pending=0 && served>0`; `canCloseEmpty = OPEN && pending=0 && served=0`.
- ID number nguyên dương, tiền number nguyên VND, date ISO 8601 `+07:00`; null khác field thiếu; schema không thêm Order.status.
- Poll API-01 ở M-01/D-01, API-05 ở M-02, API-06 ở D-02, API-05/09 ở D-03; M-02 đọc/refresh API-09 khi hiển thị bill. Dừng poll khi tab ẩn; refresh sau mutation/hiện tab. Độ trễ không phải SLA 3s, đo thật và ghi lại.

### A.7. Mô hình dữ liệu chính thức (TV4 làm owner)

PostgreSQL 16, snake_case; API camelCase. PK tất cả bảng `id INTEGER GENERATED BY DEFAULT AS IDENTITY`. 6 thực thể lõi và 1 bảng hạ tầng.

| Bảng | Cột và constraint chính (ngoài id) |
|---|---|
| tables | code VARCHAR(20) NOT NULL UNIQUE; location VARCHAR(100) NOT NULL; capacity INTEGER NOT NULL DEFAULT 4 CHECK >0; không status |
| dining_sessions | table_id FK NOT NULL; guest_count INTEGER NOT NULL CHECK 1–50, không DB default; status session_status NOT NULL DEFAULT OPEN; opened_at TIMESTAMPTZ DEFAULT now() NOT NULL; closed_at nullable iff CLOSED; note VARCHAR(200) nullable; partial unique table_id WHERE status <> CLOSED |
| menu_items | name VARCHAR(100) NOT NULL; category menu_category NOT NULL; unit VARCHAR(20) NOT NULL; price INTEGER NOT NULL >=0; is_available BOOLEAN NOT NULL DEFAULT TRUE |
| orders | session_id FK NOT NULL; round_number INTEGER NOT NULL >=1, service cấp; created_at TIMESTAMPTZ NOT NULL DEFAULT now(); note VARCHAR(200) nullable; UNIQUE(session_id,round_number); không status |
| order_items | order_id FK, menu_item_id FK đều NOT NULL; quantity INTEGER NOT NULL 1–99; unit_price_snapshot INTEGER NOT NULL >=0; status order_item_status NOT NULL DEFAULT NEW; reject_reason VARCHAR(200) nullable, CHECK REJECTED thì trim length 1–200 và NOT NULL; note VARCHAR(200) nullable; updated_at TIMESTAMPTZ NOT NULL DEFAULT now(); không subtotal |
| payments | session_id FK NOT NULL UNIQUE; total_amount INTEGER NOT NULL >=0; method payment_method NOT NULL; paid_at TIMESTAMPTZ NOT NULL DEFAULT now(); status payment_status NOT NULL DEFAULT PAID |
| idempotency_keys (hạ tầng) | route VARCHAR(100), session_id INTEGER, idempotency_key VARCHAR(128), request_hash VARCHAR(64), status_code INTEGER, response_body JSONB, created_at TIMESTAMPTZ DEFAULT now(); tất cả NOT NULL; UNIQUE(route,session_id,idempotency_key) |

Enum PostgreSQL theo A.3: session_status, order_item_status, menu_category, payment_method, payment_status. Quan hệ: Table 1–0..N DiningSession; DiningSession 1–0..N Order; Order 1–1..N OrderItem; MenuItem 1–0..N OrderItem; DiningSession 1–0..1 Payment. Order tối thiểu 1 dòng do service/transaction đảm bảo, không nhầm FK có thể ép parent phải có con. Không xóa lịch sử. Bảng idempotency không phải thực thể nghiệp vụ thứ 7.

**Concurrency/transaction:** API-02 bắt unique violation 23505 đúng constraint và map SESSION_ALREADY_ACTIVE. API-04/07/08/10/11 khóa cùng hàng DiningSession (`SELECT ... FOR UPDATE`); sau khi lock phải kiểm tra lại replay/guards trước ghi (lookup ban đầu không đủ); nhất quán thứ tự lock session trước item/order/payment; API-04 cấp roundNumber trong lock, lấy giá snapshot và kiểm tồn tại/availability, ghi Order + items + replay; API-10 Payment + CLOSED + replay; API-11 đóng và giữ lịch sử. Mọi lỗi rollback toàn bộ. Kiểm tiền trung gian an toàn, không để phép nhân/sum tràn trước so sánh. `closed_at` và `updated_at` do service cập nhật đúng thời điểm. FK/unique/check là lớp bảo vệ cuối, không thay logic quyền/trạng thái.

### A.8. Những lựa chọn triển khai cụ thể hóa để tránh conflict Tuần 3

Các lựa chọn dưới đây nằm trong phạm vi v2.1; ghi nhận để Leader phát hành, không giả định TV3/TV4 đã đồng ý hoặc đã code. Nếu nhóm muốn đổi, ghi change log, không tự sửa riêng.

| Vấn đề chưa ghi thống nhất ở output | Chốt sử dụng |
|---|---|
| ORM | Drizzle ORM + PostgreSQL 16 (chọn một trong hai phương án TECH-01, không triển khai song song Prisma) |
| Tên DTO | Giữ API draft ở A.6; `servedCount` nội bộ; không thêm alias API dư thừa |
| Key và hash | UUID FE; BE chấp nhận chuỗi không blank tối đa 128 ký tự; key dài hơn trả 400 VALIDATION_ERROR; hash SHA-256 của JSON chuẩn hóa sau Zod, sort key object ổn định, giữ thứ tự items; optional field thống nhất theo schema; không hash dữ liệu giá lấy từ DB |
| Replay đồng thời | Serialize theo khóa phiên, recheck key trong transaction; lỗi unique do cạnh tranh phải đọc/replay hoặc conflict sau khi transaction lỗi rollback, không trả lỗi ngẫu nhiên |
| Giới hạn tiền | Giữ INT; giới hạn bảo thủ tổng giá trị gốc tất cả dòng lịch sử trong phiên + Order mới ≤ 2.147.483.647 VND (kể cả hủy/hết) để mọi tổng lịch sử/tiềm năng an toàn; lỗi 400 trước ghi. Đây là cách cụ thể hóa guard overflow, không dựa grandTotal hiện tại |
| Thời gian | Lưu TIMESTAMPTZ, serialize ISO 8601 +07:00; UI hiển thị giờ địa phương VN; test so sánh thời điểm thay vì chuỗi giờ tùy máy |
| Sort kitchen | orderedAt ASC, id ASC khi cùng thời điểm (ổn định) |
| Order status | Không expose trong W3, không tạo enum mới |
| NFR | Chu kỳ poll 3s (không SLA), kiểm responsive theo viewport đã thiết kế (TC-E01 ≤480px, TC-E02 ≥1024px); ghi latency thực tế, không tự tuyên bố ngưỡng hiệu năng đã đạt |

---

## B. SRS và ma trận truy vết chuẩn

### B.1. Functional Requirements đã sửa — TV2 và TV5 dùng cùng bảng

Mỗi FR-xx giữ ánh xạ RB-xx tương ứng, không được gán BR-xx theo số FR. BR/DEC/TECH tham chiếu A.2. Bảng này là nội dung thay thế phần FR/BR của SRS và RTM cũ; không tạo bộ FR thứ hai.

| FR/RB | Yêu cầu cuối và tiêu chí chấp nhận | UC | BR/DEC/TECH | API | Scope |
|---|---|---|---|---|---|---|
| 01 | Cả hai xem sơ đồ bàn; trạng thái suy từ phiên, đúng 3 trạng thái; không mở lại phiên | 01 | BR-01,02,03,12; TECH-04 | 01 | Must |
| 02 | WAITER mở bàn AVAILABLE, guestCount bắt buộc 1–50, note ≤200; 201; mở trùng 409; một phiên chưa đóng/bàn | 01 | BR-01,02,03,12; DEC-01 | 02 | Must |
| 03 | WAITER tạo Order mới mỗi lần khi OPEN; giữ lịch sử, roundNumber tăng; cùng key/payload replay 201 | 02 | BR-02,04,05,12; DEC-02,06 | 04 | Must |
| 04 | Xem menu; chọn 1–30 dòng, quantity 1–99, note ≤200; kiểm bàn/giỏ, availability, snapshot giá, overflow; lỗi không ghi một phần | 02 | BR-04,05,12; DEC-02 | 03,04 | Must |
| 05 | Lưu lượt, thời gian, phân nhóm BEER/FOOD/DRINK; MANAGER xem bảng chế biến; không thêm lưu người tạo/tài khoản bếp | 02,04 | BR-04,05,06,12; DEC-06 | 04,06 | Must |
| 06 | MANAGER cập nhật NEW→PREPARING→READY khi phiên OPEN, không nhảy cóc | 04 | BR-06,12; DEC-03,06 | 06,07 | Must |
| 07 | Cả hai xem tiến độ/lịch sử, mã bàn, READY/REJECTED và lý do; poll 3s khi tab hoạt động | 05 | BR-06,12; DEC-04; TECH-03 | 05,06 (06 chỉ M) | Must |
| 08 | WAITER xác nhận toàn dòng READY→SERVED khi OPEN; không giao từng phần | 05 | BR-06,07,12; DEC-03 | 07 | Must |
| 09 | Cả hai xem chi tiết phiên, các lượt, toàn bộ trạng thái và Payment nếu có; đọc được CLOSED | 06 | BR-02,11,12 | 05 | Must |
| 10 | Cả hai xem bill (tất cả dòng, tính tiền chỉ SERVED); cả hai gửi bill khi OPEN, pending=0, served>0; 200 BILL_REQUESTED, không Payment; khóa Order | 06 | BR-04,08,09,12; DEC-02,06,07 | 08,09 | Must |
| 11 | WAITER chỉ hủy toàn dòng NEW khi OPEN; giữ lịch sử, không đổi giá trị gốc; chặn hủy sau NEW; không điều chỉnh tiền | 03 | BR-08,12; DEC-03 | 07 | Must |
| 12 | MANAGER chốt CASH/TRANSFER thủ công, BILL_REQUESTED, pending=0, served>0, chưa Payment; tạo Payment+đóng nguyên tử; cả hai đóng không Payment khi OPEN, pending=0, served=0; giữ lịch sử; SERVED giá 0 vẫn thanh toán | 07,06a | BR-09,10,11,12; DEC-05,06,07 | 09,10,11 | Must |
| 13 | Phân quyền 2 role qua X-Role bắt buộc, chặn gọi API trái quyền; quản trị tài khoản/5 role thật ngoài MVP | 01..07,06a | BR-12; TECH-05 | 01..11 | Một phần: demo Must; tài khoản Out |
| 14 | MANAGER REJECTED từ NEW/PREPARING khi OPEN, lý do sau trim 1–200; giữ dòng, không tính tiền; chặn chọn/gửi menu unavailable | 04,02 | BR-05,06,08,12; DEC-04 | 03,04,06,07 | Must |
| 15 | Chuyển/gộp bàn | — | DEC-01 | — | Out |
| 16 | Audit log nhạy cảm | — | — | — | Out |

Phạm vi: 13 FR toàn phần Must (01–12,14), FR-13 có phần demo bắt buộc và phần tài khoản Out; FR-15/16 Out. Không dùng số lượng 3 FR ngoài MVP mà bỏ mất phần quyền demo. Các yêu cầu cũ đã rút gọn không được đưa trở lại wireframe.

### B.2. Traceability Matrix — mapping cuối theo nhóm nghiệp vụ

TC chuẩn là mã convention; TC chi tiết là mã workbook TV5, không đổi mã đã có. Mapping theo hành vi test, một TC có thể hỗ trợ nhiều FR; dải mã không đồng nghĩa full coverage. TV5 cập nhật từng dòng RTM theo B.1+B.2 và đánh dấu Partial Coverage nơi có gap. Tất cả execution vẫn Not Run, không điền Pass từ review tài liệu.

| UC | FR/RB | AC / DEMO / TC chuẩn | TC chi tiết liên quan | Gap còn lại |
|---|---|---|---|---|
| UC-01 | 01,02 | AC-01; DEMO-01/02; TC-01/02 | A01–05 | race mở bàn, thiếu role, MANAGER mở, biên hợp lệ 1/50 |
| UC-02 | 03,04,05,14 | AC-02; DEMO-03/04; TC-03/04; TC-BILL-02..04,09 | B01–10 | snapshot đổi giá, overflow, replay thực tế và race; API-03 tra cứu |
| UC-03 | 11 | DEMO-05/06; TC-05/06; TC-BILL-05/06 | D01–03 | nguồn SERVED/CANCELLED/REJECTED; guard phiên; sai role |
| UC-04 | 05,06,14 | AC-03; DEMO-07/09; TC-07/09 | C01–03, C06, D04/05 | rejectReason thiếu/blank, sai role hợp lệ, nguồn READY |
| UC-05 | 07,08 | AC-04; DEMO-08; TC-08; theo dõi REJECTED TC-09 | C04–06, D04/05 | sai role, nguồn cuối, phiên CLOSED; polling thực tế |
| UC-06 | 09,10 | AC-05; DEMO-10/14; TC-10/14 | D06/D08 một phần; E01/E02 | API-08 cả hai role; tra cứu độc lập; 409 theo guard |
| UC-06a | 12 | TC-BILL-01 (liên kết UC-07 theo baseline) | A06, D08 | các tổ hợp hủy/hết riêng và cả hai role, SERVED giá 0 chặn API-11 |
| UC-07 | 12 | AC-05/06; DEMO-11..14; TC-11..14; TC-BILL-07/08/10 | D06–08, E01/E02 | API-10 khi OPEN, wrong role, race, rollback, khác payload |
| Xuyên suốt | 13 | BR-12/TECH-05; kiểm role | TC hiện có hỗ trợ một phần; bổ sung D.2 | trực tiếp API, 403 đúng code |

TC-14 = chặn bill khi còn món chưa hoàn tất; chống thanh toán trùng = DEMO-12/TC-12 và TC-BILL-08, không đặt lại TC-14. TC-BILL-01 = đóng không Payment (UC-06a bổ trợ). Các TC-BILL khác giữ ID theo tài liệu QA chuẩn, không phát sinh ID chính thức nếu chưa đối chiếu tên test; dùng ID scenario W3-Qxx ở D.2 cho backlog riêng.

### B.3. NFR chuẩn

| NFR | Yêu cầu / tiêu chí | Truy vết |
|---|---|---|
| NFR-01 | Hiệu năng mục tiêu thử nghiệm: polling mỗi 3s khi tab hiện, refresh sau thao tác; đo latency thực tế dưới môi trường ghi rõ; không SLA ≤3s/5s chưa duyệt | TECH-03,06; C06, E01/02; Not Run |
| NFR-02 | Quyền demo header X-Role, thiếu/sai role 403 ROLE_REQUIRED, role hợp lệ nhưng trái quyền 403 FORBIDDEN_ROLE theo thứ tự A.5; không login thật | BR-12/TECH-05; UC-01..07,06a; API-01..11; D.2 |
| NFR-03 | Responsive/usability, màn hình 6 route, thao tác rõ ràng, không tràn ngang; test viewport điện thoại ≤480px (chọn 375/390px đại diện), desktop ≥1024px; nút chính mobile hướng tới ≥44px, chữ nội dung ≥16px theo test cũ | UC-01..07,06a; E01/02; mục tiêu thiết kế chứ chưa đo |
| NFR-04 | Retry, atomicity, persistence; kiểm unique active session/round/payment, idempotency, rollback, race; DB thật | BR-03,04,10,11; API-02/04/07/08/10/11; B10,D07,D.2 |

---

## C. Bàn giao riêng từng role

### C.1. TV1 — An | BA & Leader

**Tuần 2: TV1-03, TV1-04 — nội dung đạt; cần ghi nhận nghiệm thu.** Dùng hồ sơ `W2_TV1_BanGiao_Tuan2_Full_v2.pdf` làm bản BA chính. Không vẽ lại Use Case. Trang 3 và 6–7 đã đúng guard; trang 8–9 đúng EX; trang 11–12 dùng TC ứng viên, nay thay nguồn mapping bằng B.1/B.2. Nếu giữ PDF nguyên để tiết kiệm thời gian, gắn hồ sơ này làm phụ lục hiệu chỉnh RTM (không coi PDF cũ tự đổi).

**Đặc tả BA chốt để thiết kế Tuần 3:**

| UC | Luồng chính | Luồng phụ / ngoại lệ | Hậu điều kiện |
|---|---|---|---|
| 01 | Xem bàn; WAITER chọn AVAILABLE; nhập khách/note; mở | Bàn bận vào phiên hiện có; BILLING không gọi thêm; MANAGER chỉ xem; EX-01/03/10 | OPEN, OCCUPIED; đọc không ghi |
| 02 | Xem menu → chọn giỏ → xác nhận → gửi key → BE kiểm OPEN/availability/snapshot/transaction | Gọi thêm lặp, menu rỗng chỉ xem, retry không nhân đôi; EX-02/03/04/09/10 | Order mới, roundNumber, dòng NEW |
| 03 | WAITER chọn NEW, xác nhận hủy toàn dòng | Bỏ xác nhận; stale state sai bị chặn; EX-05/10 | CANCELLED, giữ quantity/giá/lịch sử |
| 04 | MANAGER đọc bảng bếp → NEW→PREPARING→READY | NEW/PREPARING→REJECTED với lý do là mục tiêu riêng; EX-04/06/10 | Trạng thái đúng, giữ lịch sử |
| 05 | Theo dõi mọi trạng thái; WAITER mang toàn dòng READY → SERVED | REJECTED hiện lý do, có thể gọi thay thế khi OPEN; EX-06/10 | SERVED, cộng servedTotal |
| 06 | Cả hai xem phiên/bill → yêu cầu bill đủ guard | Còn pending chặn; không SERVED chuyển hướng UC-06a nếu đủ guard; EX-07/10 | BILL_REQUESTED, khóa ghi món, chưa Payment |
| 06a | Cả hai đối chiếu phiên, xác nhận đóng không thanh toán → API-11 | Chặn pending/SERVED, kể cả giá 0; bỏ xác nhận không ghi; EX-08/10 | CLOSED, AVAILABLE, không Payment |
| 07 | MANAGER xem bill, chọn CASH/TRANSFER, xác nhận → API-10, tạo Payment + đóng phiên nguyên tử | Retry, khác key, rollback, sai role/guard; EX-07/09/10 | PAID, CLOSED, AVAILABLE |

**Ngoại lệ chuẩn TV1-04:**

| EX | Phạm vi và kết quả |
|---|---|
| EX-01 | mở trùng 409 SESSION_ALREADY_ACTIVE, tối đa 1 phiên |
| EX-02 | Order khi phiên không OPEN: 409 SESSION_NOT_OPEN |
| EX-03 | input/overflow sai: 400 VALIDATION_ERROR, không ghi dở |
| EX-04a/b | menu unavailable: 409 MENU_ITEM_UNAVAILABLE; báo hết hợp lệ 200, thiếu/blank lý do 400 VALIDATION_ERROR |
| EX-05 | hủy không từ NEW: 409 INVALID_STATUS_TRANSITION; ưu tiên guard phiên |
| EX-06 | phục vụ sai READY hoặc sai transition bếp: 409 INVALID_STATUS_TRANSITION; role sai transition hợp lệ 403; ưu tiên guard phiên |
| EX-07a/b | API-08/10 theo A.3/A.5, không ghi sai phiên/Payment |
| EX-08a/b | API-11 đủ guard 200; không đủ 409 theo A.3/A.5 |
| EX-09a..e | thiếu key 400; replay 201; khác payload 409; khác key ý định mới; timeout giữ key/payload |
| EX-10a..c | role 403, dữ liệu cũ 409/tài nguyên thiếu 404, network không giả định HTTP; refresh và retry đúng |

**Tuần 3 — TV1-05 (3h): Activity Diagram Swimlane.** Output `W3_TV1_Activity_Swimlane_v1.pdf` (và nguồn nếu có). Lane WAITER, Hệ thống, MANAGER (ghi chú mô phỏng Bếp/Quầy bia và Thu ngân; có thể tách lane nghiệp vụ nếu chú thích). Một sơ đồ tổng quan end-to-end, có thể dùng sơ đồ con cho gọi món và kết thúc phiên nếu quá rộng.

- [ ] Mở bàn/đọc phiên hiện có, guard AVAILABLE, lỗi đồng thời quay lại tra cứu.
- [ ] Gọi món lần đầu/gọi thêm, kiểm giỏ, gửi thành công, lỗi giữ giỏ, retry giữ key; không biến mọi request thành action nghiệp vụ.
- [ ] Nhánh chế biến, hủy NEW, REJECTED có lý do, READY→SERVED; dùng decision/merge với guard, vòng lặp gọi thêm khi OPEN.
- [ ] Nhánh kết thúc: pending>0 quay lại xử lý; pending=0 và served>0 gửi bill bởi W/M rồi MANAGER xác nhận thu; pending=0 và served=0 đóng trực tiếp bởi W/M, không Payment.
- [ ] Có SERVED giá 0 vẫn qua bill/payment; không mở lại phiên; refresh bàn AVAILABLE; kết thúc khi CLOSED, không yêu cầu mọi món SERVED (cho phép CANCELLED/REJECTED).
- [ ] Sơ đồ khớp A.3, B.1, EX; TV2/TV3/TV5 review. Không lạm dụng fork/join để mô hình hóa các thao tác tùy chọn.

Leader phát hành file này và v2.1, duyệt PR, thu link bản cuối của các role, ghi nhận Accepted/Conditional/Pending theo E.1. Không yêu cầu đóng tất cả W2 trước khi bắt đầu W3.

### C.2. TV2 — Thanh | Requirements & UX

**Tuần 2: TV2-02/03 — Conditional Accepted.** Bản DOCX v2 đã bỏ giao từng phần, hủy sau chế biến, mở lại bill, tài khoản thật; đưa báo hết vào MVP. Các lỗi còn lại có phương án thay thế chính xác ngay dưới đây, không cần viết lại báo cáo.

| Vị trí DOCX v2 | Thay bằng nội dung đã chốt |
|---|---|
| Trang 1–2, bảng FR | B.1 (đầy đủ guard và validation); giữ FR-01..16, RB tương ứng |
| Trang 3, NFR | B.3; không cam kết SLA; FR-13/NFR-02 phân biệt demo và account thật |
| Trang 3, bảng BR/DEC | A.2 và B.1; xóa BR-14, không map BR theo số FR; sửa BR-03/07/08/09/10/11 đúng nghĩa |
| Trang 3, tính tiền | A.6; snapshot khi tạo Order; ví dụ 150.000 SERVED + 80.000 READY → bill 150.000, không được yêu cầu bill vì còn READY |
| Trang 4, MVP | 13 FR Must toàn phần + phần quyền demo FR-13; FR-15/16 và phần account thật FR-13 Out |
| Hình 1, trang 4 | WAITER: M-01 mở/chọn phiên → M-02 thao tác theo guard; M-03 gọi thêm; API-08 và API-11 là hai mục tiêu độc lập, không chỉ xem hóa đơn |
| Hình 2, trang 5 | MANAGER: D-01 xem bàn → D-02 hoặc D-03 độc lập; có hỗ trợ API-08; chỉ MANAGER API-10; API-11 cả hai role |
| Hình 3, bảng 8, trang 5–6 | 6 route A.4, các khung cũ là panel/dialog/trạng thái; không thêm B00 route |
| Wireframe trang 7–8 | Giữ thiết kế phù hợp, bổ sung sơ đồ bàn MANAGER, nút close-empty ở M-02, guard ở D-03/A07/A08; không render READY có thể bấm từ NEW |

**Map khung A/B cũ sang route (không bắt vẽ lại 11 khung):**

| Khung cũ | Nơi sử dụng |
|---|---|
| A01 + phần mở bàn của A02 | M-01, dialog nhập số khách/note |
| A02 chi tiết phiên, A05 giao, A06 hủy, A07 hóa đơn | M-02; panel/dialog thao tác theo guard |
| A03 chọn món, A04 kiểm tra giỏ | M-03; cùng route |
| B00 | D-01; bổ sung grid bàn, điều hướng D-02/D-03 |
| B01, B02 | D-02; list/panel chi tiết dòng |
| A07 (bản MANAGER), A08 | D-03; panel bill, xác nhận thanh toán/đóng không Payment |

**Tuần 3 — TV2-04 Desktop + TV2-05 Mobile (tổng 8h):** Bàn giao 6 wireframe và screen map, chú thích route, role, FR/UC, API, UI state; có thể dùng Figma/Docs/PDF. Không cần code UI hoàn chỉnh nếu kế hoạch chưa yêu cầu, nhưng thiết kế phải tích hợp được scaffold.

| Màn hình | Nội dung bắt buộc / nghiệm thu |
|---|---|
| D-01 | Grid bàn theo khu vực, code/capacity/displayStatus; active session; badge READY; chọn phiên; không nút mở bàn |
| D-02 | List lọc BEER/FOOD/DRINK, NEW/PREPARING/READY, code bàn/lượt/quantity/note; nút đúng transition; dialog REJECTED trim reason; refresh sau ghi |
| D-03 | Phiên/lịch sử và bill mọi dòng, nhãn không tính tiền, pending; API-08 hỗ trợ khi canRequestBill; chọn CASH/TRANSFER và API-10 khi BILL_REQUESTED đủ guard; API-11 khi canCloseEmpty; không QR thật |
| M-01 | Grid mobile, mở AVAILABLE (guestCount mặc định 1, giới hạn 1–50), chọn OCCUPIED/BILLING vào phiên, lỗi mở trùng reload |
| M-02 | Nhóm lượt, trạng thái, note/reason, giá gốc và tiền SERVED phân biệt; NEW hủy, READY phục vụ toàn dòng khi OPEN; gọi thêm khi OPEN, bill/close theo flags, CLOSED đọc-only; không xác nhận Payment |
| M-03 | Mã bàn rõ, menu có unavailable disabled, category, 1–99, giỏ 1–30 dòng, note ≤200; kiểm giỏ/confirm; gửi đang xử lý không bấm lại, timeout giữ payload/key, lỗi giữ giỏ |

Mỗi màn hình có Loading, Empty, Error, Success, Disabled/Confirmation nếu liên quan; không chỉ dùng màu để phân biệt trạng thái. D-03 có đủ OPEN/BILL_REQUESTED/CLOSED và trường hợp chưa gọi/toàn hủy/hết/SERVED giá 0. M-02 không tự suy guard bằng tổng tiền. Dùng label tiếng Việt thống nhất; mã enum không đổi. TV3 review route/API, TV1 review nghiệp vụ, TV5 review usability/coverage. Bàn giao link 6 màn hình + bảng mapping; không tạo thêm FR.

### C.3. TV3 — Huy | UML & Technical

**Tuần 2: TV3-02/03 — Pending Verification.** Scaffold có thật nhưng chưa thấy Component Diagram/State Diagram; gửi link hoặc file nguồn hai sơ đồ. Repo không đổi nên chưa đồng bộ v2.1. Không nghiệm thu thay sơ đồ bằng code.

**Component Diagram chuẩn:** FE React (Mobile/Desk) → API client → Express Router/Middleware/Zod → Services/Domain Rules → PostgreSQL (Drizzle). Mock adapter dùng cho UI độc lập, không nằm trong luồng production/demo hai thiết bị. Component phụ thuộc nhau bằng interface, không dùng API như actor; mô tả FE/BE/DB và hướng dependency. State Diagram: OrderItem đúng 6 transition (NEW/PREPARING → REJECTED tính 2); DiningSession đúng 3 transition; Table trạng thái dẫn xuất; Order không state độc lập; Payment chỉ PAID. Label role, guard OPEN, rejectReason, guard bill/close; không dùng transition BILL_REQUESTED→OPEN.

**Patch list theo path thực tế trên HEAD c538434f:**

| File | Hiện trạng / yêu cầu sửa cụ thể |
|---|---|
| `docs/00_CONTRACT_v2.0.md`, `README.md` | Giữ v2.0 lịch sử; bổ sung v2.1 + master này, sửa link SSOT và ghi rõ mock/BE thật; không ghi test pass nếu chưa chạy |
| `docs/api-contract.md` | API-08 không dùng “có ≥1 món”, phải có SERVED; API-10 thêm served>0; API-11 OPEN, pending=0, served=0; sửa định nghĩa SESSION_EMPTY/NOT_EMPTY; thêm IDEMPOTENCY_KEY_CONFLICT và thứ tự lỗi A.5; cập nhật CR-01 đã chốt nội dung |
| `frontend/src/mock/mockServer.ts` | `summary.canRequestBill` đang dựa orders.length; `canCloseEmpty` dựa chưa CLOSED + orders.length=0; thay theo A.3. `requestBill()` không dùng its.length; `closeEmpty()` không dựa Order count; `pay()` kiểm đủ guard. Cập nhật API-07 guard OPEN, REJECTED, role; overflow; validate theo A.5. `idempotent()` so sánh hash/payload đã normalize; replay đúng 201 |
| `frontend/src/domain/contract.ts`, `backend/src/domain/contract.ts` | Đồng bộ enum, transition, error catalog/label; guard phiên và payment; thêm IDEMPOTENCY_KEY_CONFLICT; giữ hai bản giống nhau |
| `frontend/src/types/dto.ts`, `backend/src/domain/dto.ts` | Giữ tên A.6, sửa comment canRequestBill/canCloseEmpty và lineTotal; không tự rename field |
| `backend/src/routes/schemas.ts`, `backend/src/middleware/http.ts`, `backend/src/routes/index.ts` | Hiện đã có Zod guestCount/quantity/items/rejectReason; đồng bộ key ≤128, ID INTEGER, error precedence; đảm bảo role trước replay, parse query/body/param đúng code; service kiểm guard thật, không chỉ route |
| `frontend/src/api/hooks.ts`, `frontend/src/api/http.ts`, `frontend/src/api/session.ts` | Giữ polling; khóa ý định và payload/key khi timeout; refresh sau mutation/hiện tab; đảm bảo lỗi backend đúng wrapper và không đổi key ngầm |
| `frontend/src/pages/mobile/MobileSession.tsx`, `frontend/src/pages/desktop/AdminSession.tsx` | Cả hai có bill request và close không Payment; API-10 chỉ MANAGER; dùng flags, không total=0; sửa label và lý do disabled |
| `frontend/src/pages/mobile/MobileOrder.tsx`, `frontend/src/pages/desktop/AdminKitchen.tsx` | Kiểm UI state theo A.4/B.1, chống gọi khi phiên khóa, REJECTED có lý do, giữ giỏ khi lỗi |
| `frontend/src/mock/contract.test.ts`, `backend/src/app.test.ts` | Sửa expected cũ, bổ sung D.2; TC-14 chặn món pending, duplicate TC-12/TC-BILL-08; phân biệt mock test, HTTP test và DB integration |
| `backend/migrations/0001_init.draft.sql` | Không sử dụng draft làm migration chính thức; TV4 thay bằng migration Drizzle/SQL đã review theo A.7 |
| `docs/mock-data.json`, `scripts/gen-mock-data.ts` | Regenerate ví dụ từ mock đã sửa, không sửa tay lệch code |
| `scripts/check-contract.mjs` | Chạy kiểm đồng bộ DTO/contract sau mỗi thay đổi |
| `backend/src/services/types.ts`, `backend/src/services/notImplemented.ts`, `backend/src/server.ts` | Thống nhất service interface với TV4; còn 501 thì ghi đúng scaffold; không giả định DB thật hoạt động |

**Tuần 3 — TV3-04 Sequence Diagram, TV3-05 Architecture/Integration Map (7h):**

| Sequence cần có | Nội dung bắt buộc |
|---|---|
| SD-01 Mở bàn/gọi món | Role/validate; unique active session; transaction/lock session; snapshot, roundNumber, idempotency; alt duplicate/invalid/timeout |
| SD-02 Chế biến/hủy/phục vụ | API-06/07/05; transition role, OPEN; rejectReason; poll và refresh; alt stale state/forbidden |
| SD-03 Yêu cầu bill/thanh toán | API-08/09/10; guard pending/served, Payment chưa có; transaction Payment+CLOSED+replay; alt 409, rollback và replay |
| SD-04 Đóng phiên không Payment | API-11 OPEN,pending=0,served=0; cả hai role; giữ history; alt có pending hoặc SERVED, kể cả giá 0 |

Các SD-xx là tên sơ đồ đề xuất, không phải UC/FR mới. Lifeline: Actor, UI, API client (nếu cần), Controller/Router, Service, DB. Sơ đồ phải cho thấy transaction boundary và lỗi trước mutation, không dùng DB thành actor Use Case. Kiến trúc v1 ghi dependency, env, HTTP, polling, FE/BE/DB thật và mock; chỉ một source DTO/contract logic đồng bộ. Reviewer TV1/TV4.

**Kiểm trước PR:** chạy riêng `npm ci`, `npm test`, `npm run typecheck` ở frontend/backend; chạy build nếu script tồn tại; từ root `node scripts/check-contract.mjs`; kiểm mock-data regenerated. Ghi lệnh, commit SHA, output thực tế; không gắn Pass cho test chưa chạy. PR cần TV1/TV4 review; không merge schema draft trái baseline.

### C.4. TV4 — Hữu Việt | Data & API

**Tuần 2: TV4-02/03 — nội dung đạt.** EntitySpec và Data Dictionary v2 đã đúng 6 entity, IDENTITY/ENUM, key constraints, tiền snapshot, idempotency và khóa phiên. Không thiết kế lại ERD. Dùng A.6 để sửa alias DTO trong dictionary (`pendingItemCount` cho summary; `blockingItemCount` cho Bill; `servedCount` nội bộ); EntitySpec mô tả lineTotal của bill là 0 với mọi trạng thái khác SERVED, SERVED giá 0 vẫn bằng 0. Cập nhật ORM thành Drizzle và giới hạn key như A.8. Sửa nguồn tham chiếu v2.1/master. TV3 xác nhận schema/DTO trước đóng task.

**Tuần 3 — TV4-04 Schema & Sample Data, TV4-05 API Contract (8h):**

- [ ] Drizzle schema/migration PostgreSQL 16 theo A.7, các ENUM, FK, NOT NULL, CHECK, partial unique và unique composite; migration chạy trên DB trống; kiểm lại các constraint bằng dữ liệu sai.
- [ ] Schema không lưu Table.status, Order.status, subtotal hoặc bảng Bill riêng. 6 entity + idempotency_keys hạ tầng; index hỗ trợ FK/lookup session, order, menu, status; index partial unique đúng điều kiện.
- [ ] Seed có bàn AVAILABLE/OCCUPIED/BILLING và MenuItem BEER/FOOD/DRINK, một unavailable, giá 0, nhiều lượt/mọi trạng thái hợp lệ; không seed BILL_REQUESTED còn pending, CLOSED sai guard, Payment mồ côi. Seed QA tách fixture reset được; không ghi dữ liệu cá nhân thật.
- [ ] API Contract chính thức `docs/api-contract.md` đủ 11 API theo A.4, DTO A.6, header, request/response ví dụ, code/precedence A.5, guard và transaction A.7. Không tạo endpoint ngoài phạm vi. Ghi rõ phần đã triển khai/chưa.
- [ ] Cùng TV3 chốt service interface, lock session, replay sau lock, hash, safe arithmetic, DB constraints. DDL cũ giữ lịch sử hoặc đánh dấu superseded, không để hai migration cùng tạo bảng.
- [ ] Thống nhất DB connection/env.example, script migration/seed, hướng dẫn reset; không commit secrets. Nghiệm thu TV1/TV3; TV5 nhận fixture để viết Billing Tests. Backend service thật được triển khai theo kế hoạch tích hợp, không tuyên bố đã hoàn tất chỉ vì có schema.

**Ví dụ dataset Billing dùng chung (fixture đề xuất, không khẳng định seed repo hiện có):**

| MenuItem | Giá VND | Trạng thái availability |
|---|---:|---|
| Bia hơi (BEER) | 15000 | true |
| Gà nướng (FOOD) | 80000 | true |
| Chân gà (FOOD) | 60000 | true |
| Nước lọc (DRINK) | 0 | true |
| Món tạm hết (FOOD) | 50000 | false |

Order 1: 3 bia × 15.000 + 1 gà × 80.000 = 125.000 giá trị gốc; Order 2: 2 chân gà ×60.000 =120.000; tổng gọi 245.000. Nếu chỉ bia SERVED, gà REJECTED, chân gà CANCELLED hợp lệ từ NEW, grandTotal=45.000, pending=0; API-08/10 thành công, Payment=45.000. Nếu tất cả NEW, servedTotal=0, API-08/11 chặn ITEMS_NOT_SERVED. Fixture zero: Nước lọc SERVED, pending=0, API-11 chặn; API-08/10 tạo Payment=0. Thay giá bia sau Order 1 thành 20.000 thì lượt 1 vẫn 15.000; lượt mới snapshot 20.000.

### C.5. TV5 — Đức Anh | QA & Báo cáo

**Tuần 2: TV5-02 Minor Revision; TV5-03 Conditional Accepted.** Giữ 20 dòng RTM và 32 TC; dùng B.1–B.3 thay mapping, D.1 thay expected; không tạo file test mới độc lập với SRS. Những dòng FR-09/10/12/13/14, NFR-02/04 còn gap phải ghi Partial Coverage; các dòng khác chỉ đánh Designed/Full design coverage khi từng scenario đã đủ. Execution Not Run, actual/pass-fail để trống. Không đánh Pass dựa trên review.

- [ ] Sửa BR-03 cho FR-02; FR-03 dùng BR-04; FR-08 dùng BR-07; FR-10 dùng BR-09; FR-11 dùng BR-08; FR-12 thêm BR-10; FR-14 bỏ BR-14; toàn bộ mapping lấy B.1.
- [ ] FR-01 chỉ API-01 (mở bàn thuộc FR-02); FR-04 có API-03; FR-05 có API-06; FR-10 map TC-14; FR-12 thêm A06/UC-06a; FR-14 thêm B08; FR-13 phân tách demo Must và account Out; NFR-03 phủ UC-01..07/06a.
- [ ] Giữ TC chuẩn và mã chi tiết; thêm cột mapping nếu cần. Không xem mọi TC trong một dải mã là cover toàn bộ FR.
- [ ] Sửa 32 TC theo D.1, tách test UI disabled/hidden và request trực tiếp khi thao tác bị chặn; mỗi test fixture/reset riêng, status/code rõ, dữ liệu trước/sau, role, key, expected, actual.

**Tuần 3 — TV5-04 Billing Test Cases và TV5-05 Report Outline (7h):**

Bộ Billing Test có dữ liệu cụ thể và công thức expected, tách Design/Execution; dùng TC-BILL chuẩn hiện có, bổ sung scenario W3-Qxx ở D.2. Test 0 đồng, nhiều lượt, snapshot, hủy/hết, pending, API-08/10/11, phân quyền và idempotency là bắt buộc trong thiết kế. Race/rollback/persistence chỉ chạy được khi có BE/DB thật; đánh Blocked/Not Run nếu chưa có môi trường. Không cần ép chạy đủ toàn hệ thống ở W3 nếu tích hợp thuộc W4.

Report Outline đề xuất (TV5-05): (1) giới thiệu đề tài, khảo sát/phạm vi; (2) yêu cầu & BR/UC; (3) Activity/State/Sequence/Component; (4) thiết kế UI; (5) ERD/Data Dictionary/Schema; (6) kiến trúc/API; (7) cài đặt/demo; (8) kiểm thử/RTM/UAT và kết quả thực tế; (9) kết luận, hạn chế, hướng phát triển. Owner: TV1 chương 1–2/Activity; TV2 UI/SRS; TV3 UML kỹ thuật/architecture/tích hợp; TV4 data/API; TV5 QA, outline/tổng hợp/format. Chốt template heading, caption hình/bảng, trích dẫn, version, deadline nội bộ theo lịch nhóm (chưa có ngày cụ thể nên không tự gán). Hình UML/ERD nguồn rõ, PDF báo cáo lưu Drive; không sử dụng ảnh mock làm bằng chứng backend thật.

---

## D. Bộ test chuẩn hóa và backlog QA

### D.1. Expected result thay thế cho 32 TC hiện có

Bảng dưới đây chốt nội dung kiểm thử theo workbook mới nhất. Giữ các bước hợp lệ hiện có; thay các bước không thể thực hiện vì UI ẩn nút bằng test API trực tiếp và kiểm UI riêng. Mỗi trường hợp chạy fixture độc lập hoặc ghi rõ thứ tự phụ thuộc. Với API-04/10 luôn có key hợp lệ trừ test thiếu key; với các test lỗi nghiệp vụ role/payload đúng để không gặp lỗi sớm hơn. Không sửa lịch sử số tiền để khớp test.

| TC | Expected cuối |
|---|---|
| A01 | API-02 201, phiên OPEN, bàn OCCUPIED, guestCount=4, sessionId, refresh/poll phản ánh; không cam kết độ trễ cứng |
| A02 | Bàn OCCUPIED: UI vào phiên hiện có/không mở mới; API-02 trực tiếp 409 SESSION_ALREADY_ACTIVE; DB vẫn một phiên |
| A03 | Bàn BILLING: UI không mở mới; API-02 trực tiếp 409 SESSION_ALREADY_ACTIVE; giữ BILL_REQUESTED |
| A04 | guestCount=0: UI báo lỗi; API-02 400 VALIDATION_ERROR, không tạo phiên |
| A05 | guestCount=51: 400 VALIDATION_ERROR, không tạo phiên; bổ sung ca hợp lệ 50 trong D.2 |
| A06 | Hai fixture OPEN chưa gọi món riêng: MANAGER/WAITER lần lượt API-11 200, CLOSED, closedAt, AVAILABLE, không Payment; không đóng cùng một phiên hai lần |
| B01 | 201 Order round=1, 2 dòng NEW, snapshot 15.000/80.000, giá trị gọi 125.000, servedTotal=0 |
| B02 | 201 Order round=2 độc lập, giá 60.000 ×2, lượt cũ nguyên; giá trị gọi 245.000, servedTotal=0 nếu tất cả NEW |
| B03 | Round 3,4,5 độc lập; giá trị gọi 410.000 theo fixture gốc, servedTotal=0 nếu tất cả NEW; không mất/trùng dòng |
| B04 | Phiên BILL_REQUESTED tồn tại: UI khóa gọi thêm; API-04 409 SESSION_NOT_OPEN; không Order/items mới |
| B05 | Phiên CLOSED tồn tại: 409 SESSION_NOT_OPEN (không cho 404); sessionId thật sự không tồn tại là scenario 404 SESSION_NOT_FOUND riêng |
| B06 | quantity=0: 400 VALIDATION_ERROR, không tạo cả Order/dòng |
| B07 | quantity=100: 400 VALIDATION_ERROR; 99 hợp lệ ở ca biên riêng |
| B08 | Món unavailable: UI không chọn; API-04 trực tiếp 409 MENU_ITEM_UNAVAILABLE; rollback cả Order |
| B09 | Cùng menuItemId, note khác, quantity tổng 3: 201, hai dòng riêng, không gộp/xóa note |
| B10 | Cùng key/payload replay 201 cùng body; cùng key khác payload đã xử lý 409 IDEMPOTENCY_KEY_CONFLICT; key mới + payload hợp lệ tạo Order mới; timeout sau commit retry key/payload cũ |
| C01 | MANAGER, OPEN: NEW→PREPARING→READY mỗi lần 200, updatedAt; Mobile cập nhật khi poll/refresh |
| C02 | NEW→READY trực tiếp 409 INVALID_STATUS_TRANSITION; giữ NEW |
| C03 | MANAGER PREPARING→SERVED 409 INVALID_STATUS_TRANSITION (transition sai trước role); role sai với transition hợp lệ test riêng |
| C04 | WAITER READY→SERVED 200 toàn quantity=3; cập nhật servedTotal theo snapshot; biến mất khỏi kitchen mặc định sau poll |
| C05 | WAITER PREPARING→SERVED 409 INVALID_STATUS_TRANSITION; giữ PREPARING |
| C06 | 2 thiết bị chung BE/DB; poll 3s khi tab active, dừng khi ẩn, refresh khi hiện; quan sát cuối cùng nhất quán; đo latency từng lần, bỏ yêu cầu ≤3s/không quá 5s tuyệt đối |
| D01 | NEW→CANCELLED 200, giữ quantity=2, unitPrice, lineTotal gốc; tổng giá trị lịch sử không đổi, bill lineTotal=0, servedTotal không đổi; không bắt lý do hủy |
| D02 | PREPARING→CANCELLED 409 INVALID_STATUS_TRANSITION, giữ PREPARING; chưa tính tiền cho đến SERVED |
| D03 | READY→CANCELLED 409 INVALID_STATUS_TRANSITION, giữ READY; không tính tiền cho đến SERVED |
| D04 | MANAGER NEW→REJECTED 200 với reason; giữ giá trị gốc; billable=false, bill lineTotal=0; Mobile thấy reason, isAvailable không tự đổi |
| D05 | MANAGER PREPARING→REJECTED 200 với reason; expected như D04; thiếu reason test riêng 400 |
| D06 | Fixture BILL_REQUESTED, tất cả dòng tính tiền SERVED, tổng snapshot=410.000 theo fixture gốc, không pending/Payment; API-10 CASH 201, đúng Payment PAID, CLOSED+closedAt và AVAILABLE; nếu test có CANCELLED/REJECTED phải tính lại expected chỉ SERVED |
| D07 | Đổi tên “Xác nhận chuyển khoản thủ công (TRANSFER)”; 201 Payment; replay cùng key/payload 201; khác key 409 PAYMENT_ALREADY_EXISTS; đúng một Payment, không QR gateway |
| D08 | Tách ca: OPEN pending>0 thì API-08/11 409 ITEMS_NOT_SERVED; API-10 OPEN 409 SESSION_NOT_BILL_REQUESTED. OPEN toàn CANCELLED/REJECTED API-11 200, không Payment. SERVED giá 0/pending=0: API-11 409 SESSION_NOT_EMPTY, API-08 200, API-10 201 Payment=0. Fixture riêng cho từng ca |
| E01 | Mobile viewport đại diện ≤480px, thao tác UC-01/02/03/05/06/06a, phối hợp UC-04/07 Desktop; không tràn, nút/chữ theo B.3; poll/refresh đúng; test end-to-end thật, bổ sung nhánh hủy/đóng không Payment fixture riêng |
| E02 | Desktop ≥1024px, D-01/02/03 đúng quyền, nhóm món, guard/nút; CASH/TRANSFER thủ công (bỏ QR); hóa đơn đúng, bàn AVAILABLE; phối hợp Mobile cùng BE/DB; không dùng mock riêng tab làm bằng chứng |

### D.2. Scenario bổ sung W3-Qxx (mã backlog, TV5 cấp mã TC chi tiết nếu cần)

| ID | Ưu tiên | Dữ liệu / thao tác | Expected |
|---|---|---|---|
| Q01 | P0 | API-08 W và M, hai fixture OPEN, 1 SERVED, pending=0 | 200 BILL_REQUESTED, chưa Payment; TC-10/14 |
| Q02 | P0 | OPEN: pending từng trạng thái NEW/PREPARING/READY | API-08/11 409 ITEMS_NOT_SERVED; không mutation |
| Q03 | P0 | Phiên chưa Order / toàn CANCELLED / toàn REJECTED / kết hợp, cả hai role | API-08 409 SESSION_EMPTY; API-11 200, no Payment, giữ lịch sử |
| Q04 | P0 | SERVED giá 0, không pending | API-11 409 SESSION_NOT_EMPTY; API-08/10 success, Payment=0 |
| Q05 | P0 | OPEN hoặc CLOSED không Payment gọi API-10 | 409 SESSION_NOT_BILL_REQUESTED |
| Q06 | P0 | WAITER API-10; MANAGER API-02/04; WAITER API-06 | 403 FORBIDDEN_ROLE, không ghi |
| Q07 | P0 | API-07 transition hợp lệ nhưng role sai; NEW→READY sai transition; phiên không OPEN | lần lượt 403 FORBIDDEN_ROLE, 409 INVALID_STATUS_TRANSITION, 409 SESSION_NOT_OPEN (guard phiên ưu tiên) |
| Q08 | P0 | Thiếu/sai X-Role; role hợp lệ nhưng sai endpoint; thiếu key API-04/10 | 403 ROLE_REQUIRED; 403 FORBIDDEN_ROLE; 400 IDEMPOTENCY_KEY_REQUIRED theo thứ tự |
| Q09 | P0 | NEW/PREPARING→REJECTED thiếu/blank/201 ký tự; nguồn READY có reason | 400 VALIDATION_ERROR; 409 INVALID_STATUS_TRANSITION; giữ dòng |
| Q10 | P0 | Snapshot: 3 bia 15.000 ở lượt 1, đổi giá 20.000, 1 bia lượt 2, tất cả SERVED | tổng 65.000; Payment=65.000; giá cũ không đổi |
| Q11 | P0 | Fixture A.7/A.8/C.4: 125.000+120.000, chỉ bia SERVED, gà REJECTED, chân gà CANCELLED | giá trị gốc 245.000, bill 45.000; Payment=45.000; giữ history |
| Q12 | P1 | guestCount 1/50, quantity 1/99, items 1/30; 0/31 dòng, thiếu guestCount, note >200, key >128, ID không hợp lệ | ca hợp lệ success; ca sai 400 VALIDATION_ERROR, không ghi |
| Q13 | P1 | API-04/10 cùng key/payload sau timeout đã commit; khác payload; key khác cùng phiên payment | replay 201 đúng body; conflict 409; Payment tồn tại 409; không duplicate |
| Q14 | P1 | Hai WAITER mở cùng bàn đồng thời | 1 success 201, 1 409 SESSION_ALREADY_ACTIVE, duy nhất 1 active session |
| Q15 | P1 | Hai Order khác key cùng OPEN đồng thời | hai 201, roundNumber khác nhau, snapshot đúng |
| Q16 | P1 | Order mới đua API-08 hoặc API-11 trên fixture đủ guard | theo thứ tự lock: Order trước thì pending chặn bill/close; bill/close trước thì Order 409 SESSION_NOT_OPEN; không tạo sau khi khóa |
| Q17 | P1 | Hai API-10 khác key đồng thời, fixture BILL_REQUESTED | đúng 1 Payment, 1 response 201, request kia 409 PAYMENT_ALREADY_EXISTS; CLOSED |
| Q18 | P1 | Hai API-04 cùng key đồng thời (cùng và khác payload) | một lần ghi, replay 201 hoặc conflict 409 |
| Q19 | P1 | Inject lỗi giữa Order/items/replay hoặc Payment/CLOSED/replay; tổng gọi tiềm năng vượt INT | rollback toàn bộ; overflow 400 VALIDATION_ERROR trước ghi; không kẹt phiên |
| Q20 | P1 | Đọc phiên CLOSED; không tồn tại table/session/menu/item; REJECTED có reason | đọc 200 giữ lịch sử; 404 code tương ứng; không tự đổi menu availability |
| Q21 | P1 | Hai thiết bị cùng Wi-Fi, chung BE/DB, reload, poll/tab hidden/refresh, khởi động lại | dữ liệu bền, đúng trạng thái; ghi latency thực tế; không mock-only |

Q14–Q19 và persistence cần môi trường DB thật để xác minh; mock chỉ giúp phát hiện lỗi logic đơn luồng. Đưa P0 vào thiết kế Billing/Functional coverage ngay; P1 có thể thiết kế trong W3 và thực thi khi integration sẵn sàng. Không tự tăng scope UI để chạy negative test.

---

## E. Nghiệm thu Tuần 2 và triển khai Tuần 3

### E.1. Trạng thái task hiện tại (đề xuất cập nhật Sheet)

| Task | Trạng thái | Điều kiện cuối / Reviewer |
|---|---|---|
| TV1-03 | Accepted về nội dung | TV2/TV5 xác nhận, dùng B.2 cập nhật mapping |
| TV1-04 | Accepted về nội dung | TV4/TV5 đối chiếu EX/error, Leader ghi nhận |
| TV2-02 | Minor Revision | B.1/B.3 thay FR/BR/guard; TV1/TV5 review |
| TV2-03 | Conditional Accepted | Map 6 route, đúng role/guard trước khóa wireframe; TV1/TV3 |
| TV3-02 | Pending Verification | Component Diagram và link/source, PR scaffold; TV1/TV4 |
| TV3-03 | Pending Verification | State Diagram và rules v2.1; TV1/TV4 |
| TV4-02 | Accepted về nội dung | TV3 xác nhận ERD v2 |
| TV4-03 | Accepted về nội dung | TV3 xác nhận dictionary, A.6/A.8 |
| TV5-02 | Minor Revision | RTM sửa B.1/B.2, bỏ BR-14 và coverage khai quá; TV1/TV2 |
| TV5-03 | Conditional Accepted | D.1 sửa expected, D.2 ghi backlog; TV1/TV4 |

4 task đạt nội dung, 4 task cần sửa/điều kiện, 2 task thiếu bằng chứng. Không phải 10/10 Done. Cho phép W3 bắt đầu ngay, không yêu cầu xuất lại mọi PDF hoặc làm code BE thật mới được chuyển tuần. Freeze chính thức khi điều kiện dưới đây có bằng chứng.

### E.2. Kế hoạch W3 (theo phân công hiện có)

| Role | Task | Output chính | Dependency / nghiệm thu |
|---|---|---|---|
| TV1 (3h) | TV1-05 | Activity Diagram Swimlane | A.3/B.1; TV2/3/5 review |
| TV2 (8h) | TV2-04 / TV2-05 | Wireframe Desktop 3 + Mobile 3 | A.4/B.1; sửa SRS/route trước lock; TV1/3 |
| TV3 (7h) | TV3-04 / TV3-05 | Sequence Diagram, Architecture & Integration Map | API A.4/A.5, data A.7; TV1/4 |
| TV4 (8h) | TV4-04 / TV4-05 | Schema/migration/sample data, API Contract chính thức | Drizzle, DTO/error, transaction; TV1/3 |
| TV5 (7h) | TV5-04 / TV5-05 | Billing Tests, Report Outline | B/D, fixtures TV4; TV1/4 và team |

Tổng 9 task, 33h kế hoạch. Các role làm song song từ baseline này; không cần chờ Activity Diagram mới bắt đầu. TV1 review giao điểm khi khóa thiết kế; TV3/4 phối hợp API trước khi FE phụ thuộc DTO mới. TV5 viết test từ quy tắc đã chốt, cập nhật fixture sau khi TV4 bàn giao; outline độc lập. Không tự tạo deadline cụ thể nếu Sheet chưa quy định.

### E.3. Quản lý repo và output

GitHub là nguồn kỹ thuật/chốt version; Drive/Docs/Sheets là nơi lưu báo cáo và sản phẩm trình bày. Không bắt cả 5 người học Git để upload PDF.

**TV1/TV3 cần đưa lên repo qua PR (ưu tiên):**

```text
docs/
  00_CONTRACT_v2.0.md                    # lịch sử, không ghi đè
  00_CONTRACT_v2.1.md                    # baseline chính thức sau phát hành
  W2_W3_TEAM_Master_Baseline_v1.md       # tài liệu chốt chung này
  W2_TEAM_Conflict_Resolution_v1.md      # lịch sử CR (khuyến khích)
  api-contract.md                       # TV3/TV4 đồng bộ v2.1
  mock-data.json                        # regenerate từ mock đã sửa
  CHANGELOG.md                          # ghi CR và các cụ thể hóa A.8
  week-02/README.md                     # manifest link output W2
  week-03/README.md                     # manifest link output W3
frontend/                               # scaffold và code
backend/                                # schema, migration, seed, service
scripts/                                # kiểm contract, seed, build/test
```

Các file mới nêu trên là cấu trúc đích, chưa tồn tại trên main ở snapshot kiểm tra. Mỗi role gửi một link bản cuối có version, owner, trạng thái review; PDF/DOCX/XLSX/Figma có thể để Drive quyền đọc phù hợp, không công khai dữ liệu riêng tư; PUML/SQL/Markdown source nên lưu GitHub nếu nhóm thuận tiện. Chỉ một bản authoritative cho mỗi output, manifest link rõ ràng.

| Bước | Owner | Điều kiện |
|---|---|---|
| 1. Phát hành baseline | TV1 | Gửi file này; đưa v2.1/master lên nhánh docs, PR review; không sửa v2.0 |
| 2. Đồng bộ branch TV3 | TV3 | Lấy baseline mới, áp dụng patch C.3, mở PR feature/TV3-02-api-contract-scaffold; không merge draft trái v2.1 |
| 3. Review API/schema | TV3, TV4, TV1 | Đối chiếu A.4–A.8, chạy check/test; chưa có BE thật ghi scaffold |
| 4. Update docs/RTM | TV2, TV5 | Dùng B/D, gửi link bản sửa và xác nhận; TV1 cập nhật mapping ứng viên |
| 5. Merge & baseline | TV3/TV1 | PR ít nhất 1 reviewer; checks đạt theo phần đã triển khai; merge có kiểm soát; không push thẳng main thay đổi lớn |
| 6. Freeze | TV1 | Các gate E.4 đủ; lưu link/commit/tag `week-2-freeze` nếu cần; W3 branch từ main đã thống nhất |

Git branch `feature/<task>-<description>`, commit `feat/fix/docs/test/refactor: ...`; không commit `.env` hay secret; chỉ `.env.example`. TV2/TV4/TV5 không sửa trực tiếp contract/DTO nếu chưa đồng bộ TV3/TV1. Nếu W3 cần code trước merge, tạo branch từ scaffold đã đồng bộ v2.1 và ghi rõ dependency; không duy trì hai schema chính thức song song.

### E.4. Release Gate — checklist Leader thực hiện

- [ ] TV1 phát hành master/v2.1, ghi các lựa chọn A.8 và CR-01..05; team xác nhận đã đọc.
- [ ] TV1-03/04 có link bản chính và reviewer xác nhận; B.2 thay RTM ứng viên cũ.
- [ ] TV2 sửa FR/BR, guard, screen map đúng B.1/A.4; gửi SRS/FR bản cuối.
- [ ] TV3 gửi Component/State Diagram và xác nhận baseline; cập nhật mock/API/DTO, cung cấp PR và kết quả kiểm thực tế (không cần backend full ở W2).
- [ ] TV4 xác nhận EntitySpec/Dictionary theo A.6/A.8 với TV3.
- [ ] TV5 sửa RTM/expected theo B/D, ghi coverage gap và execution thật; không đánh Pass nếu chưa chạy.
- [ ] Leader lưu manifest output, xác nhận reviewer và trạng thái task trên Sheet; đóng W2 khi đủ bằng chứng.

**Definition of Done W3:** Activity đúng luồng/guard; 6 wireframe đúng quyền/route/UI state; Sequence + Architecture có transaction/alt/guard; schema/migration/seed đúng constraints, có hướng dẫn chạy; API Contract đủ 11 endpoint/request/response/error/DTO; Billing Tests expected định lượng + gap; Report Outline phân công rõ. Đánh giá thực thi riêng với thiết kế, không gộp.

### E.5. Biên bản quyết định quản lý và thông báo team

- Baseline nghiệp vụ giữ v2.1, không mở lại scope. Master này chuẩn hóa các conflict còn sót và cụ thể hóa A.8; Leader phát hành thì áp dụng thống nhất.
- Week 2: Conditional Close (đóng nội dung nghiệp vụ, chưa đóng toàn bộ task). Week 3: In Progress (được bắt đầu ngay khi Leader phát hành).
- Các tài liệu cũ không được dùng để suy ra rule trái baseline. Không cần mọi người làm lại toàn bộ tài liệu; sửa mục liên quan hoặc gắn master làm phụ lục chính thức, nhưng các file nguồn dùng để code/test phải đồng bộ thật.
- Những việc chưa xác minh: sơ đồ TV3, PR/build/test, backend DB thật, peer-review, output đã sửa sau tài liệu này. Không tự ghi nhận ký duyệt thay thành viên.

**Tin nhắn gửi nhóm:**

> @All mình đã chốt bản `W2_W3_TEAM_Master_Baseline_v1.md` tổng hợp output của cả 5 role và sửa các conflict còn lại. Mọi người dùng phần A+B làm chuẩn chung, đọc mục C đúng role của mình (TV5 đọc thêm D) để đồng bộ output và làm task tuần 3. Không tự đổi nghiệp vụ, FR/BR, route, DTO hay API ngoài file này. TV3/TV4 ưu tiên đồng bộ repo/API/schema; TV2/TV5 sửa SRS/RTM/test theo bảng đã chốt. TV1 sẽ làm Activity Diagram. Docs/Drive vẫn dùng bình thường, chỉ các tài liệu chuẩn và code/schema/API cần đưa lên GitHub. Mọi người gửi lại link output và xác nhận đã follow baseline để mình đóng tuần 2; triển khai tuần 3 song song luôn nhé.

---

**Kết thúc hồ sơ.** Bản chốt nội dung không thay thế bằng chứng nghiệm thu và không tự cập nhật GitHub. Những lựa chọn A.8 là các quyết định cụ thể hóa được đề xuất thay mặt Leader để giảm conflict, cần được phát hành cùng tài liệu; không phải kết quả đã triển khai. 
