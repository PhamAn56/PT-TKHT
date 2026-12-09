# W2 · TV3-03 — State Diagrams

| Mục | Giá trị |
|---|---|
| Owner | TV3 — Phạm Quốc Huy |
| Phiên bản | v1 · 09/12/2026 (bổ sung bằng chứng cho TV3-03 — Pending Verification) |
| Baseline | [`CONTRACT.md`](../../../CONTRACT.md) v2.1 §6, §7, §8, §13 · Master Baseline C.3 |
| Reviewer | TV1 · TV4 |

Phạm vi theo C.3: **OrderItem** đúng 6 transition, **DiningSession** đúng 3 transition, **Table** là trạng thái dẫn xuất, **Order** không có state độc lập, **Payment** chỉ có `PAID`. Không có transition `BILL_REQUESTED → OPEN`.

Ký hiệu nhãn: `sự kiện (API · role) [guard] / hành động`.

## 1. OrderItem — 6 transition

![OrderItem](./W2_TV3_State_OrderItem.svg)

```mermaid
stateDiagram-v2
    direction LR
    [*] --> NEW: API-04 (WAITER) [phiên OPEN] / snapshot unitPrice
    NEW --> PREPARING: API-07 (MANAGER) [phiên OPEN]
    PREPARING --> READY: API-07 (MANAGER) [phiên OPEN]
    READY --> SERVED: API-07 (WAITER) [phiên OPEN] / phục vụ toàn bộ quantity
    NEW --> CANCELLED: API-07 (WAITER) [phiên OPEN] / hủy toàn bộ quantity
    NEW --> REJECTED: API-07 (MANAGER) [phiên OPEN, rejectReason 1..200]
    PREPARING --> REJECTED: API-07 (MANAGER) [phiên OPEN, rejectReason 1..200]
    SERVED --> [*]
    CANCELLED --> [*]
    REJECTED --> [*]

    note right of SERVED
        Tính tiền (billable).
        SERVED giá 0 đ vẫn billable.
    end note
    note right of REJECTED
        Không tính tiền, giữ lịch sử.
        Không tự đổi MenuItem.isAvailable.
    end note
```

| # | Từ → Sang | Role | Guard | Lỗi khi vi phạm (thứ tự §12) |
|---|---|---|---|---|
| 1 | `NEW → PREPARING` | MANAGER | Phiên `OPEN` | `SESSION_NOT_OPEN` → `INVALID_STATUS_TRANSITION` → `FORBIDDEN_ROLE` |
| 2 | `PREPARING → READY` | MANAGER | Phiên `OPEN` | như trên |
| 3 | `READY → SERVED` | WAITER | Phiên `OPEN` | như trên |
| 4 | `NEW → CANCELLED` | WAITER | Phiên `OPEN` | như trên |
| 5 | `NEW → REJECTED` | MANAGER | Phiên `OPEN`, `rejectReason` 1..200 sau trim | `400 VALIDATION_ERROR` nếu thiếu lý do |
| 6 | `PREPARING → REJECTED` | MANAGER | như #5 | như #5 |

Mọi cặp khác, kể cả tự chuyển sang chính nó và đi ra từ 3 trạng thái cuối, trả `409 INVALID_STATUS_TRANSITION`.

## 2. DiningSession — 3 transition

![DiningSession](./W2_TV3_State_DiningSession.svg)

```mermaid
stateDiagram-v2
    direction LR
    [*] --> OPEN: API-02 (WAITER) [bàn không có phiên chưa CLOSED]
    OPEN --> BILL_REQUESTED: API-08 (WAITER/MANAGER) [pending = 0, served > 0]
    BILL_REQUESTED --> CLOSED: API-10 (MANAGER) [chưa có Payment, pending = 0, served > 0] / tạo Payment PAID, closed_at
    OPEN --> CLOSED: API-11 (WAITER/MANAGER) [pending = 0, served = 0] / closed_at, không Payment
    CLOSED --> [*]

    note right of OPEN
        Chỉ trạng thái OPEN nhận Order mới
        và cập nhật trạng thái món.
    end note
    note right of CLOSED
        Chỉ tra cứu. Không có
        BILL_REQUESTED → OPEN hay CLOSED → OPEN.
    end note
```

`pending` = số dòng `NEW|PREPARING|READY` · `served` = số dòng `SERVED` (không dùng tổng tiền = 0 thay cho `served = 0`).

## 3. Table — trạng thái dẫn xuất (không lưu DB, TECH-04)

![Table](./W2_TV3_State_Table.svg)

```mermaid
stateDiagram-v2
    direction LR
    state "AVAILABLE (Trống)" as AVAILABLE
    state "OCCUPIED (Đang phục vụ)" as OCCUPIED
    state "BILLING (Chờ thanh toán)" as BILLING
    [*] --> AVAILABLE
    AVAILABLE --> OCCUPIED: phiên mới OPEN (API-02)
    OCCUPIED --> BILLING: phiên → BILL_REQUESTED (API-08)
    BILLING --> AVAILABLE: phiên → CLOSED (API-10)
    OCCUPIED --> AVAILABLE: phiên → CLOSED (API-11)

    note right of AVAILABLE
        displayStatus = f(phiên chưa CLOSED của bàn)
        không có → AVAILABLE · OPEN → OCCUPIED · BILL_REQUESTED → BILLING
        Không có cột status trong bảng tables.
    end note
```

## 4. Order và Payment

| Thực thể | State | Ghi chú |
|---|---|---|
| `Order` | **Không có state độc lập** | Không có cột `status`, không expose `Order.status`. UI hiển thị trạng thái từng `OrderItem`. |
| `Payment` | Chỉ `PAID` | Bản ghi chỉ được tạo khi thanh toán thành công (API-10), cùng transaction đóng phiên. Không có `PENDING`, `FAILED`, `REFUNDED` trong MVP. Tối đa 1 Payment/phiên (`UNIQUE(session_id)`). |
