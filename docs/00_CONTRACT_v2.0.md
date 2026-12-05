# TEAM CONVENTION & HỢP ĐỒNG CHUNG (`00_CONTRACT` — v2.0 FREEZE TUẦN 1)

**Đề tài:** Phân tích, thiết kế và xây dựng bản demo Hệ thống Quản lý Nhà hàng Bia hơi (Vận hành bàn & Quy trình chạy bàn)  
**Cơ sở đồng bộ:** Hợp nhất trực tiếp 5 tài liệu Tuần 1 của **TV1 (An)**, **TV2 (Thanh)**, **TV3 (Huy)**, **TV4 (Hữu Việt)** và **TV5 (Đức Anh)**.  
**Nguyên tắc tối thượng:** Tài liệu này là **Nguồn sự thật duy nhất (SSOT)**. Từ Tuần 2 đến Tuần 5, mọi sơ đồ UML, SRS, ERD, API, Code và Test Case **bắt buộc dùng đúng mã ID, tên thực thể, Enum và quy tắc đã chốt dưới đây**.

---

## 1. Bảng Chốt Quyết Định Tuần 1 (`DEC-01..07` & `TECH-01..06`)

### 1.1. Quyết định Nghiệp vụ (Chốt từ TV1-02 + phản hồi TV3 + đối chiếu TV4/TV5)
| Mã | Nội dung câu hỏi | Phương án ĐÃ CHỐT cho MVP | Role chịu ảnh hưởng |
| :--- | :--- | :--- | :--- |
| **`DEC-01`** | 1 phiên/bàn & chuyển/gộp bàn? | Tối đa **01** `DiningSession` chưa đóng (`status != CLOSED`) trên mỗi bàn (khóa bằng partial unique index ở DB). **KHÔNG** làm chuyển bàn / gộp bàn trong MVP (`RB-15` = Out of MVP). | TV1, TV2, TV4, TV5 |
| **`DEC-02`** | Giá snapshot, VAT, giảm giá? | Chụp cứng đơn giá vào `OrderItem.unitPrice` (`unit_price_snapshot`) tại lúc gọi. Tiền là **số nguyên VND (`INT`)**. **KHÔNG** làm VAT, phụ phí, voucher, giảm giá (`discount = 0`, `VAT = 0`). | TV1, TV4, TV5 |
| **`DEC-03`** | Vòng đời & quyền hủy `OrderItem`? | Chuỗi chính: `NEW → PREPARING → READY → SERVED`. Chỉ cho phép `CANCELLED` khi món đang `NEW`. `REJECTED` (hết món) được phép từ `NEW` hoặc `PREPARING`. | TV1, TV3, TV4, TV5 |
| **`DEC-04`** | Xử lý hết món? | **Vẫn giữ dòng `OrderItem` và chuyển trạng thái `REJECTED`** (có lý do) để Mobile thấy rõ và có dấu vết khi đối soát hóa đơn. Các dòng `CANCELLED` và `REJECTED` **không tính tiền**. | TV1, TV2, TV3, TV4, TV5 |
| **`DEC-05`** | Phạm vi thanh toán? | Chỉ thanh toán **toàn bộ 1 lần/phiên** (`CASH` hoặc `TRANSFER`). **KHÔNG** thanh toán một phần, không tách hóa đơn, không hoàn tiền. Chống thanh toán trùng bằng `UNIQUE(session_id)` + `Idempotency-Key`. | TV1, TV3, TV4, TV5 |
| **`DEC-06`** | Phân quyền 2 giao diện? | **Mobile (`/m` · `WAITER`):** mở bàn, tạo Order/gọi thêm, hủy món `NEW`, xác nhận `SERVED`, gửi yêu cầu thanh toán. **Desktop (`/admin` · `MANAGER`):** xem sơ đồ bàn, mô phỏng bếp/quầy bia (`PREPARING`, `READY`, `REJECTED`), xác nhận thanh toán & đóng bàn. **Desktop KHÔNG tạo/sửa Order trong MVP.** | TV1, TV2, TV3 |
| **`DEC-07`** | Thanh toán khi còn món chưa xong & phiên rỗng? | **Khóa không cho yêu cầu thanh toán / đóng bàn** khi còn `OrderItem` ở `NEW`, `PREPARING`, `READY` (chạy bàn phải xác nhận `SERVED` hoặc hủy món `NEW` trước). Với **phiên rỗng** (mở bàn chưa gọi món nào): cho phép **Đóng bàn trống** (`CLOSED`, tổng = 0, không tạo `Payment`). | TV1, TV3, TV4, TV5 |

### 1.2. Quyết định Kỹ thuật (Chốt từ TV3-01)
| Mã | Nội dung | Phương án ĐÃ CHỐT | Đầu mối |
| :--- | :--- | :--- | :--- |
| **`TECH-01`** | Stack công nghệ | **TypeScript toàn bộ:** React + Vite + TypeScript + React Router (FE) · Node.js + Express + TypeScript + Zod (BE) · **PostgreSQL 16** + Drizzle ORM *(hoặc Prisma do TV4 chọn)*. | TV2, TV3, TV4 |
| **`TECH-02`** | Số ứng dụng Frontend | **01 ứng dụng React duy nhất** với 2 nhóm route: `/m` (Mobile chạy bàn) và `/admin` (Desktop quản lý), dùng chung `src/api/` và `src/types/`. | TV2, TV3 |
| **`TECH-03`** | Đồng bộ 2 thiết bị | **Polling mỗi 3 giây** khi tab đang mở (tạm dừng khi tab ẩn). Socket.IO là nâng cấp tùy chọn nếu dư thời gian ở Tuần 4. | TV3, TV4 |
| **`TECH-04`** | Cách quản lý `Table.status` | **Suy ra từ `DiningSession` đang mở** (không lưu cột `status` cứng trong bảng `tables` để tránh 2 nơi lệch dữ liệu). **Bỏ** trạng thái `Đặt trước / Bảo trì` khỏi MVP. | TV3, TV4, TV5 |
| **`TECH-05`** | Xác thực người dùng | Chọn tài khoản demo và gửi vai trò qua header **`X-Role: WAITER \| MANAGER`**; đăng nhập thật ngoài phạm vi MVP. | TV1, TV3 |
| **`TECH-06`** | Môi trường chạy demo | 1 laptop chạy API + PostgreSQL; điện thoại truy cập qua IP trong cùng Wi-Fi (deploy Render/Railway chỉ khi giảng viên yêu cầu). | Cả nhóm |

---

## 2. Bảng 1 — Đồng bộ Mã Định Danh (`ACT`, `UC`, `RB → FR`, `BR`, `AC`, `TC`)

### 2.1. Danh sách Actor chuẩn (Bám TV1 mục 1.4)
| Mã | Tên chuẩn | Vai trò kỹ thuật (`X-Role`) | Phân loại & Tương tác Demo |
| :--- | :--- | :--- | :--- |
| `ACT-01` | Nhân viên chạy bàn | `WAITER` | Actor trực tiếp — dùng **Mobile Web (`/m`)** |
| `ACT-02` | Quản lý nhà hàng | `MANAGER` | Actor trực tiếp — dùng **Desktop Web (`/admin`)** |
| `ACT-03` | Bếp / Quầy bia *(mô phỏng)* | `MANAGER` *(mô phỏng)* | Vai trò nghiệp vụ trong UML; không có UI riêng (`ACT-02` bấm mô phỏng) |
| `ACT-04` | Thu ngân *(mô phỏng)* | `MANAGER` *(mô phỏng)* | Vai trò nghiệp vụ trong UML; không có UI riêng (`ACT-02` thao tác thanh toán) |

### 2.2. Bảng Truy vết Lõi (`UC` ↔ `AC` ↔ `RB` ↔ `DEMO` ↔ `TC`)
> [!IMPORTANT]
> **TV1** dùng đúng `UC-01..07` khi vẽ Use Case & Activity; **TV2** map `RB-xx` sang `FR-xx` theo bảng này khi viết SRS Tuần 2; **TV5** dùng làm khung cho Traceability Matrix (`TV5-02`).

| Mã UC | Tên Use Case chuẩn | Tiêu chí TV1 | Backlog TV2 (MVP) | Checklist TV5 |
| :--- | :--- | :--- | :--- | :--- |
| **`UC-01`** | Xem sơ đồ bàn & Mở bàn | `AC-01` | `RB-01`, `RB-02` | `DEMO-01`, `DEMO-02` (`TC-01..02`) |
| **`UC-02`** | Gọi món lần đầu & Gọi thêm | `AC-02` | `RB-03`, `RB-04`, `RB-05`* | `DEMO-03`, `DEMO-04` (`TC-03..04`, `TC-BILL-02..04, 09`) |
| **`UC-03`** | Hủy món trước khi chế biến | *(Bổ sung mục 2.5)* | `RB-11` *(rút gọn: chỉ hủy khi `NEW`)* | `DEMO-05`, `DEMO-06` (`TC-05..06`, `TC-BILL-05..06`) |
| **`UC-04`** | Mô phỏng Bếp/Quầy bia cập nhật trạng thái & báo hết món | `AC-03` | `RB-06`*, `RB-14`* | `DEMO-07`, `DEMO-09` (`TC-07, 09`) |
| **`UC-05`** | Theo dõi & Xác nhận phục vụ (đã mang món) | `AC-04` | `RB-07`, `RB-08` *(rút gọn: xác nhận theo dòng món)* | `DEMO-08` (`TC-08`) |
| **`UC-06`** | Xem chi tiết phiên & Gửi yêu cầu thanh toán | `AC-05` | `RB-09`, `RB-10`* | `DEMO-10` (`TC-10`) |
| **`UC-07`** | Xác nhận thanh toán & Đóng bàn | `AC-05`, `AC-06` | `RB-12`* | `DEMO-11..14` (`TC-11..14`, `TC-BILL-01, 07, 08, 10`) |

*\*Ghi chú chỉnh phạm vi cho TV2 (`RB-01..16`):*
- `RB-05, RB-06, RB-10, RB-12, RB-14`: Ghi rõ thao tác **do Quản lý (`ACT-02`) mô phỏng trên Desktop `/admin`**, không tạo giao diện riêng cho Bếp/Quầy bia/Thu ngân.
- **Đưa ra ngoài MVP (`Could / Out-of-MVP`):** `RB-13` (phân quyền 5 vai trò thật), `RB-15` (chuyển bàn), `RB-16` (audit log thao tác nhạy cảm), và phần *sửa số lượng sau khi đã gọi* trong `RB-11`.

### 2.3. Giữ nguyên bộ 12 Business Rules của TV1 (`BR-01..12` — Đã chốt)
- `BR-01`: `Table` tách biệt `DiningSession`.
- `BR-02`: `1 Table → N DiningSession → N Order → N OrderItem`.
- `BR-03`: Tối đa 1 phiên chưa đóng (`status != CLOSED`) trên mỗi bàn *(ép bằng partial unique index DB)*.
- `BR-04`: Chỉ tạo `Order` khi phiên đang `OPEN` *(không nhận Order mới khi `BILL_REQUESTED` hoặc `CLOSED`)*; gọi thêm tạo `Order` mới, không ghi đè `Order` cũ.
- `BR-05`: `OrderItem` lưu `menuItemId`, `quantity` (nguyên dương `> 0`), `unitPrice` (snapshot tại lúc gọi), `status`.
- `BR-06`: Desktop mô phỏng cập nhật trạng thái chế biến; Mobile xác nhận phục vụ.
- `BR-07`: Chỉ cho phép chuyển `SERVED` khi món đang ở `READY`.
- `BR-08`: Món `CANCELLED` (chỉ từ `NEW`) và `REJECTED` (hết món từ `NEW`/`PREPARING`) không tính tiền.
- `BR-09`: `grandTotal = SUM(quantity * unitPrice)` của mọi `OrderItem` thuộc phiên có `status = SERVED` *(hoặc `NOT IN ('CANCELLED', 'REJECTED')` — hai cách cho kết quả giống hệt nhau nhờ `DEC-07` khóa thanh toán khi còn món chưa `SERVED`)*. `discount = 0`, `VAT = 0`, đơn vị VND nguyên.
- `BR-10`: Tối đa 1 `Payment` thành công cho 1 phiên (`UNIQUE(session_id)` + `Idempotency-Key`).
- `BR-11`: Phiên chỉ đóng sau thanh toán thành công (trừ trường hợp đóng phiên rỗng chưa có món); sau khi `CLOSED` không nhận `Order` mới.
- `BR-12`: Mobile `/m` chỉ thao tác chạy bàn (`WAITER`); Desktop `/admin` thao tác quản lý & mô phỏng bếp/quầy bia/thu ngân (`MANAGER`).

---

## 3. Bảng 2 — Hợp đồng 6 Thực thể Lõi & Chuẩn Dữ liệu

### 3.1. Quy ước chuyển đổi tên & kiểu dữ liệu
| Tầng | Quy ước đặt tên | Ví dụ | Kiểu tiền & Thời gian |
| :--- | :--- | :--- | :--- |
| **UML / ERD** | `PascalCase` | `DiningSession`, `OrderItem` | — |
| **PostgreSQL (TV4)** | `snake_case` (bảng số nhiều, PK là `id`, FK là `<bang>_id`) | `dining_sessions`, `session_id`, `unit_price_snapshot` | Tiền: **`INTEGER` (VND)** · Giờ: **`TIMESTAMPTZ`** |
| **API JSON & TypeScript (TV2, TV3, TV4)** | `camelCase` (`id`, `<thựcThể>Id`) | `sessionId`, `unitPrice`, `openedAt` | Tiền: **`number` (nguyên VND)** · Giờ: **ISO 8601 (`+07:00`)** |

### 3.2. Đặc tả 6 Thực thể chuẩn (Thống nhất TV1, TV3, TV4, TV5)

| Entity (UML) | Bảng PostgreSQL | Thuộc tính chuẩn (DB `snake_case` ↔ JSON `camelCase`) | Ràng buộc bắt buộc |
| :--- | :--- | :--- | :--- |
| **`Table`** | `tables` | `id` ↔ `id`, `code` ↔ `code` (`B01`), `location` ↔ `location`, `capacity` ↔ `capacity` | `code` `UNIQUE`. **Không lưu cột `status` cứng** (`TECH-04`: API tự tính `displayStatus` từ phiên mở). |
| **`DiningSession`** | `dining_sessions` | `id` ↔ `id`, `table_id` ↔ `tableId`, `guest_count` ↔ `guestCount`, `status` ↔ `status`, `opened_at` ↔ `openedAt`, `closed_at` ↔ `closedAt`, `note` ↔ `note` | Partial unique index: `UNIQUE(table_id) WHERE status <> 'CLOSED'` (`BR-03`). |
| **`MenuItem`** | `menu_items` | `id` ↔ `id`, `name` ↔ `name`, `category` ↔ `category` (`BEER` \| `FOOD` \| `DRINK`), `unit` ↔ `unit`, `price` ↔ `price` (`INT`), `is_available` ↔ `isAvailable` | *(TV5 nhớ bổ sung thực thể này vào mục 1.2 của `TV5-01`.)* |
| **`Order`** | `orders` | `id` ↔ `id`, `session_id` ↔ `sessionId`, `round_number` ↔ `roundNumber`, `created_at` ↔ `createdAt`, `note` ↔ `note` | Trạng thái của `Order` là **suy ra tự động** từ các `OrderItem` con, không cập nhật độc lập. |
| **`OrderItem`** | `order_items` | `id` ↔ `id`, `order_id` ↔ `orderId`, `menu_item_id` ↔ `menuItemId`, `quantity` ↔ `quantity`, `unit_price_snapshot` ↔ `unitPrice`, `status` ↔ `status`, `reject_reason` ↔ `rejectReason`, `note` ↔ `note`, `updated_at` ↔ `updatedAt` | `quantity > 0`; `unit_price_snapshot >= 0`; `lineTotal = quantity * unitPrice` (tính ở BE/API). |
| **`Payment`** | `payments` | `id` ↔ `id`, `session_id` ↔ `sessionId`, `total_amount` ↔ `totalAmount` (`INT`), `method` ↔ `method` (`CASH` \| `TRANSFER`), `paid_at` ↔ `paidAt`, `status` ↔ `status` (`PAID`) | `UNIQUE(session_id)` (`BR-10`). MVP không dùng `discount_amount`, `received`, `change`, `REFUNDED`. |

---

## 4. Bảng 3 — Hợp đồng Trạng thái (Enum Contract — 1 Bản Duy Nhất)

> [!CAUTION]
> **TV3, TV4, TV5 phải dùng y hệt các chuỗi IN HOA này.** Đổi `PAYMENT_REQUESTED` (TV4) → **`BILL_REQUESTED`**; đổi `PENDING` (TV4) → **`NEW`**; bổ sung **`REJECTED`**; bỏ `Đặt trước / Bảo trì / Hoàn tiền` (TV5).

| Đối tượng | Giá trị kỹ thuật (DB / API / Code) | Nhãn tiếng Việt (UI / Báo cáo) | Ghi chú nghiệp vụ |
| :--- | :--- | :--- | :--- |
| **`Table` *(suy ra)*** | `AVAILABLE` | Trống | Không có `DiningSession` nào đang mở |
| **`Table` *(suy ra)*** | `OCCUPIED` | Đang phục vụ | Có `DiningSession` ở trạng thái `OPEN` |
| **`Table` *(suy ra)*** | `BILLING` | Chờ thanh toán | Có `DiningSession` ở trạng thái `BILL_REQUESTED` |
| **`DiningSession.status`** | `OPEN` | Đang mở | Được phép tạo `Order` / gọi thêm |
| **`DiningSession.status`** | `BILL_REQUESTED` | Chờ thanh toán | Khóa tạo `Order` mới; hiển thị nổi bật trên Desktop |
| **`DiningSession.status`** | `CLOSED` | Đã đóng | Đã thanh toán xong (hoặc đóng phiên rỗng), bàn về `AVAILABLE` |
| **`OrderItem.status`** | `NEW` | Chờ chế biến | Vừa gửi từ Mobile; **được phép hủy (`CANCELLED`)** |
| **`OrderItem.status`** | `PREPARING` | Đang làm / Đang rót | Bếp/Quầy bia đã nhận; **không cho khách/chạy bàn hủy** |
| **`OrderItem.status`** | `READY` | Sẵn sàng | Bếp/Quầy bia làm xong, chờ chạy bàn mang ra |
| **`OrderItem.status`** | `SERVED` | Đã phục vụ | Chạy bàn xác nhận đã mang ra bàn — **được tính tiền** |
| **`OrderItem.status`** | `CANCELLED` | Đã hủy | Hủy từ `NEW` — **không tính tiền** |
| **`OrderItem.status`** | `REJECTED` | Hết món (Từ chối) | Bếp/Quầy báo hết từ `NEW`/`PREPARING` — **không tính tiền** |
| **`Payment.status`** | `PAID` | Đã thanh toán | Ghi nhận khi Quản lý xác nhận thu tiền thành công |

### Sơ đồ chuyển trạng thái chuẩn của `OrderItem`
```mermaid
stateDiagram-v2
    [*] --> NEW : "Mobile gửi Order (UC-02)"
    NEW --> CANCELLED : "Hủy món trước khi làm (UC-03)"
    NEW --> REJECTED : "Desktop báo hết món (UC-04)"
    NEW --> PREPARING : "Desktop nhận làm (UC-04)"
    PREPARING --> REJECTED : "Desktop báo hết món (UC-04)"
    PREPARING --> READY : "Desktop báo sẵn sàng (UC-04)"
    READY --> SERVED : "Mobile xác nhận mang món (UC-05)"
    SERVED --> [*]
    CANCELLED --> [*]
    REJECTED --> [*]
```

---

## 5. Bảng 4 — Hợp đồng 6 Màn hình ↔ API (`/api/v1`)

### 5.1. Danh sách Endpoint chuẩn (Khung từ TV3-01, TV4 hoàn thiện schema ở Tuần 3 `TV4-05`)
| Mã API | Method & Endpoint | Vai trò (`X-Role`) | Màn hình gọi | Tiêu chí |
| :--- | :--- | :--- | :--- | :--- |
| `API-01` | `GET /api/v1/tables` | `WAITER`, `MANAGER` | `/m/tables`, `/admin/tables` | `AC-01` |
| `API-02` | `POST /api/v1/tables/{tableId}/dining-sessions` | `WAITER` | `/m/tables` | `AC-01` |
| `API-03` | `GET /api/v1/menu-items` | `WAITER`, `MANAGER` | `/m/sessions/{id}/order` | `AC-02` |
| `API-04` | `POST /api/v1/dining-sessions/{sessionId}/orders` | `WAITER` | `/m/sessions/{id}/order` | `AC-02` |
| `API-05` | `GET /api/v1/dining-sessions/{sessionId}` | `WAITER`, `MANAGER` | `/m/sessions/{id}`, `/admin/sessions/{id}` | `AC-03` |
| `API-06` | `GET /api/v1/order-items?status=NEW,PREPARING,READY` | `MANAGER` | `/admin/kitchen` (Mô phỏng bếp/quầy) | `AC-03` |
| `API-07` | `PATCH /api/v1/order-items/{itemId}/status` | `WAITER` (`SERVED`, `CANCELLED`) · `MANAGER` (`PREPARING`, `READY`, `REJECTED`) | `/m/sessions/{id}`, `/admin/kitchen` | `AC-03`, `AC-04` |
| `API-08` | `POST /api/v1/dining-sessions/{sessionId}/bill-request` | `WAITER`, `MANAGER` | `/m/sessions/{id}`, `/admin/sessions/{id}` | `AC-05` |
| `API-09` | `GET /api/v1/dining-sessions/{sessionId}/bill` | `WAITER`, `MANAGER` | `/m/sessions/{id}`, `/admin/sessions/{id}` | `AC-05` |
| `API-10` | `POST /api/v1/dining-sessions/{sessionId}/payments` | `MANAGER` | `/admin/sessions/{id}` | `AC-05`, `AC-06` |
| `API-11` | `POST /api/v1/dining-sessions/{sessionId}/close-empty` | `WAITER`, `MANAGER` | `/m/sessions/{id}`, `/admin/sessions/{id}` | `TC-BILL-01` |

### 5.2. Quy ước HTTP, Header & Lỗi chuẩn (Theo TV3-01)
- **Header bắt buộc:**
  - `X-Role`: `WAITER` hoặc `MANAGER`.
  - `Idempotency-Key`: bắt buộc cho `API-04` (tạo Order) và `API-10` (thanh toán) để chống bấm đúp.
- **Mã HTTP:** `200` (đọc/sửa), `201` (tạo mới), `400` (dữ liệu sai), `403` (sai vai trò `X-Role`), `404` (không tìm thấy), `409` (sai chuyển trạng thái hoặc trùng phiên/trùng thanh toán).
- **Định dạng lỗi thống nhất:**
```json
{
  "error": {
    "code": "SESSION_ALREADY_ACTIVE",
    "message": "Bàn B05 đang có phiên mở"
  }
}
```

---

## 6. Cấu trúc Repo GitHub, Quy ước File & Sơ đồ

### 6.1. Cấu trúc Repo (`quan-bia-hoi/` — theo TV3-01)
```text
quan-bia-hoi/
├── frontend/                 # TV2 dựng giao diện, TV3 ghép nối API
│   └── src/
│       ├── pages/mobile/     # Route /m/* (Chạy bàn)
│       ├── pages/desktop/    # Route /admin/* (Quản lý + mô phỏng bếp/thanh toán)
│       ├── components/       # UI dùng chung
│       ├── api/              # Lớp gọi API duy nhất (TV3 chính)
│       └── types/            # TypeScript interfaces khớp API Contract
├── backend/                  # TV4 chính, TV3 hỗ trợ
│   ├── src/
│   │   ├── routes/           # Endpoint + validate Zod
│   │   ├── services/         # Logic nghiệp vụ & tính tiền
│   │   ├── domain/           # Quy tắc chuyển trạng thái dùng chung
│   │   └── db/               # Schema + seed data (bàn, menu, tài khoản demo)
│   └── migrations/
└── docs/                     # Convention, api-contract.md, mock-data.json
```
- **Git:** `main` luôn chạy được; nhánh làm việc `feature/<mã-task>-<mô-tả>` (VD: `feature/TV4-06-payment-api`); PR có tối thiểu 1 người duyệt.
- **Commit:** `<loại>: <nội dung>` (`feat`, `fix`, `docs`, `refactor`, `test`). Không đẩy `.env`, luôn giữ `.env.example`.
- **Đặt tên file tài liệu & ảnh báo cáo:** `[Tuan]_[Role]_[TenSanPham]_v[PhienBan].[ext]` (VD: `W2_TV4_ERD_v1.png`, ảnh xuất PNG nền trắng, scale 2x).

---

## 7. Checklist Việc Cần Làm Ngay Để **Freeze Tuần 1** (15–20 phút/người)

- [ ] **TV1 · An:** Xác nhận 7 đáp án `DEC-01..07` theo Mục 1.1; thêm bảng `UC-01..07` và 2 dòng *Hết món / Hủy món* vào mục 2.5 của `BA_Tuan1_BanGiao`.
- [ ] **TV2 · Thanh:** Cập nhật Bảng 3 (`RB-01..16`): ghi rõ *Quản lý mô phỏng trên Desktop* cho `RB-05, 06, 10, 12, 14`; gắn nhãn `Out of MVP / Could` cho `RB-13, RB-15, RB-16` và phần sửa số lượng ở `RB-11`.
- [ ] **TV3 · Huy:** Dán link tài liệu `TV3-01` vào cột I của Google Sheet Tuần 1; khởi tạo repo `quan-bia-hoi/` sau khi TV2 & TV4 chốt `TECH-01`.
- [ ] **TV4 · Hữu Việt:** Xóa đoạn note nháp *"Các điểm chưa ổn (theo AI)"* ở trang 4–5 file `TV4-01`; đồng bộ Enum (`BILL_REQUESTED`, `NEW`, `REJECTED`), bỏ cột `tables.status` cứng (theo `TECH-04`), đổi kiểu tiền về `INT` (VND) và bỏ `discount/received/change` khỏi MVP.
- [ ] **TV5 · Đức Anh:** Bổ sung `MenuItem` vào mục 1.2 của `TV5-01`; bỏ `Đặt trước/Bảo trì`, `Chuyển bàn`, `Hoàn tiền`; sửa `TC-BILL-06` thành test **chặn hủy khi đã `PREPARING/READY`** (trả lỗi `409`); đồng bộ bảng Traceability trang 9 sang `UC-01..07`.

---

## 8. Bảng Change Log (Dán ở cuối tab `00_CONTRACT` trong Google Sheet)

> [!WARNING]
> Từ Tuần 2 trở đi, **cấm tự sửa ngầm** tên trường, Enum, API hoặc Business Rules đã chốt ở trên. Mọi thay đổi phải ghi 1 dòng vào bảng này và tag đủ role bị ảnh hưởng.

| Mã CR | Ngày | Người đề xuất | Nội dung thay đổi | Ảnh hưởng đến | TV1 duyệt | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CR-00` | 23/11/2026 | TV1 + TV3 | Chốt bản hợp đồng hợp nhất v2.0 từ 5 tài liệu Tuần 1 | TV1–TV5 | Đã chốt | Freeze Tuần 1 |
