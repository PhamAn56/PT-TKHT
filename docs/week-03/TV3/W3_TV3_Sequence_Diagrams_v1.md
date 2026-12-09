# W3 · TV3-04 — Sequence Diagrams (SD-01 .. SD-04)

| Mục | Giá trị |
|---|---|
| Owner | TV3 — Phạm Quốc Huy |
| Phiên bản | v1 · 09/12/2026 |
| Baseline | [`CONTRACT.md`](../../../CONTRACT.md) v2.1 (§6, §7, §9, §11, §12, §14, §15, §16) · [Master Baseline](../W2_W3_TEAM_Master_Baseline_v1.md) mục C.3 |
| Reviewer | TV1 (nghiệp vụ, guard) · TV4 (transaction, DB) |
| Trạng thái | Chờ review |

> `SD-xx` là tên sơ đồ, **không** phải UC/FR mới. Mỗi sơ đồ thể hiện: kiểm tra trước khi ghi (role → quyền → Idempotency-Key → validate → replay → tồn tại → guard nghiệp vụ, theo §12), **ranh giới transaction** (khung nền màu) và các nhánh lỗi `alt`.
> Ảnh xuất sẵn: `W3_TV3_SD-0x_*.svg` cùng thư mục (dùng cho báo cáo).

**Lifeline dùng chung**

| Lifeline | Thành phần thật trong repo |
|---|---|
| UI | `frontend/src/modules/<module>/*.tsx` (màn hình M-xx / D-xx) |
| API client | `frontend/src/shared/api/` (`http.ts` gắn `X-Role`, `Idempotency-Key`; `hooks.ts` polling 3 s, `useIdempotentAction`) |
| Router / Middleware | `backend/src/shared/http.ts` (`readRole`, `requireRole`, `requireIdempotencyKey`, `parseIdParam`, `parseBody` + Zod) + `backend/src/modules/<module>/routes.ts` |
| Service | Interface `*Service` trong `modules/<module>/routes.ts`; TV4 hiện thực bằng Drizzle |
| PostgreSQL | PostgreSQL 16 (bảng theo §8) |

---

## SD-01 — Mở bàn & Gọi món (UC-01, UC-02 · API-02, API-03, API-04)

![SD-01](./W3_TV3_SD-01_MoBan_GoiMon.svg)

```mermaid
sequenceDiagram
    autonumber
    actor W as WAITER
    participant UI as M-01 / M-03 (UI)
    participant C as API client
    participant R as Router + Middleware
    participant S as Tables / Ordering Service
    participant DB as PostgreSQL

    Note over W,DB: Phần A — Mở bàn (API-02)
    W->>UI: Chọn bàn AVAILABLE, nhập guestCount
    UI->>C: openSession(tableId, {guestCount, note?})
    C->>R: POST /tables/{tableId}/dining-sessions<br/>X-Role: WAITER
    R->>R: readRole → requireRole(WAITER) → parseIdParam → Zod body
    alt Thiếu/sai X-Role · role MANAGER · guestCount ∉ 1..50
        R-->>C: 403 ROLE_REQUIRED / 403 FORBIDDEN_ROLE / 400 VALIDATION_ERROR
    else Hợp lệ
        R->>S: openSession(tableId, body)
        S->>DB: SELECT tables WHERE id = tableId
        alt Không có bàn
            S-->>R: 404 TABLE_NOT_FOUND
        else Có bàn
            S->>DB: INSERT dining_sessions (status = OPEN)
            alt 23505 trên uq active session (bàn đã có phiên chưa CLOSED)
                DB-->>S: unique violation
                S-->>R: 409 SESSION_ALREADY_ACTIVE
                R-->>C: 409
                C-->>UI: ApiError → báo lỗi + refresh API-01 ngay
            else Thành công
                DB-->>S: session OPEN
                S-->>R: DiningSessionDto
                R-->>C: 201 { data }
                C-->>UI: chuyển sang M-03
            end
        end
    end

    Note over W,DB: Phần B — Gọi món lần đầu / gọi thêm (API-03, API-04)
    UI->>C: listMenuItems()
    C->>R: GET /menu-items
    R->>S: listMenuItems()
    S->>DB: SELECT menu_items
    R-->>C: 200 (gồm cả món isAvailable = false)
    W->>UI: Chọn món + số lượng, bấm "Gửi"
    UI->>UI: useIdempotentAction: sinh UUID cho ý định, khóa nút
    UI->>C: createOrder(sessionId, {items, note?}, key)
    C->>R: POST /dining-sessions/{sessionId}/orders<br/>X-Role: WAITER · Idempotency-Key
    R->>R: role → quyền → Idempotency-Key → Zod (items 1..30, quantity 1..99)
    alt Thiếu/blank key · key > 128 · payload sai
        R-->>C: 400 IDEMPOTENCY_KEY_REQUIRED / 400 VALIDATION_ERROR
    else Hợp lệ
        R->>S: createOrder(sessionId, normalizedBody, key)
        rect rgb(232, 240, 254)
            Note over S,DB: TRANSACTION — khóa phiên trước mọi bảng khác (§15)
            S->>DB: BEGIN
            S->>DB: SELECT … FROM dining_sessions WHERE id = $1 FOR UPDATE
            alt Không có phiên
                S->>DB: ROLLBACK
                S-->>R: 404 SESSION_NOT_FOUND
            else Đã khóa phiên
                S->>DB: SELECT idempotency_keys (route, sessionId, key)
                alt Cùng key + cùng request_hash (SHA-256 payload chuẩn hóa)
                    S->>DB: COMMIT
                    S-->>R: replay 201 + body cũ
                else Cùng key + khác hash
                    S->>DB: ROLLBACK
                    S-->>R: 409 IDEMPOTENCY_KEY_CONFLICT
                else Key mới
                    S->>DB: SELECT menu_items WHERE id IN (…)
                    alt Có menuItemId không tồn tại
                        S->>DB: ROLLBACK
                        S-->>R: 404 MENU_ITEM_NOT_FOUND
                    else Phiên không OPEN
                        S->>DB: ROLLBACK
                        S-->>R: 409 SESSION_NOT_OPEN
                    else Có món isAvailable = false
                        S->>DB: ROLLBACK
                        S-->>R: 409 MENU_ITEM_UNAVAILABLE
                    else Tổng lịch sử + Order mới > 2 147 483 647
                        S->>DB: ROLLBACK
                        S-->>R: 400 VALIDATION_ERROR (overflow)
                    else Đạt mọi guard
                        S->>DB: roundNumber = MAX(round_number) + 1
                        S->>DB: INSERT orders
                        S->>DB: INSERT order_items (status NEW,<br/>unit_price_snapshot = menu_items.price)
                        S->>DB: INSERT idempotency_keys (request_hash, 201, response)
                        S->>DB: COMMIT
                        S-->>R: OrderDto
                    end
                end
            end
        end
        R-->>C: 201 { data: OrderDto } hoặc { error }
    end
    alt Timeout / mất mạng (không nhận được phản hồi)
        C-->>UI: NETWORK_ERROR — GIỮ NGUYÊN key + payload
        W->>UI: Bấm "Thử lại"
        UI->>C: createOrder(…, cùng key)
        Note right of C: Nếu lần trước đã ghi → nhận replay 201,<br/>không tạo Order trùng
    else 201
        C-->>UI: sinh key mới cho ý định sau, refresh API-05, về M-02
    end
```

---

## SD-02 — Chế biến / Hủy / Phục vụ (UC-03, UC-04, UC-05 · API-05, API-06, API-07)

![SD-02](./W3_TV3_SD-02_CheBien_Huy_PhucVu.svg)

```mermaid
sequenceDiagram
    autonumber
    actor M as MANAGER (mô phỏng Bếp/Quầy)
    participant D2 as D-02 /admin/kitchen
    actor W as WAITER
    participant M2 as M-02 /m/sessions/:id
    participant C as API client
    participant R as Router + Middleware
    participant S as Service module
    participant DB as PostgreSQL

    loop Mỗi 3 s khi tab hiển thị (dừng khi document.hidden)
      par D-02 poll bảng bếp
        D2->>C: GET /order-items?status=NEW,PREPARING,READY (MANAGER)
        C->>R: API-06
        R->>S: listKitchenItems(statuses)
        S->>DB: SELECT … ORDER BY orderedAt ASC, id ASC
        R-->>D2: 200 KitchenItemDto[]
      and M-02 poll chi tiết phiên
        M2->>C: GET /dining-sessions/{id} (WAITER)
        C->>R: API-05
        R->>S: getSessionDetail(id)
        R-->>M2: 200 SessionDetailDto (orders, items, summary)
      end
    end

    Note over M,DB: Cập nhật trạng thái món — dùng chung 1 luồng API-07
    M->>D2: "Nhận làm" / "Xong" / "Hết món" (+ lý do)
    D2->>C: updateItemStatus(itemId, {status, rejectReason?})
    C->>R: PATCH /order-items/{itemId}/status · X-Role: MANAGER
    R->>R: readRole → parseIdParam → Zod {status ∈ enum, REJECTED ⇒ rejectReason 1..200 sau trim}
    alt Payload sai / lý do rỗng
        R-->>C: 400 VALIDATION_ERROR
    else Hợp lệ
        R->>S: updateOrderItemStatus(itemId, role, body)
        rect rgb(232, 240, 254)
            Note over S,DB: TRANSACTION — khóa phiên trước, rồi mới khóa dòng món (§15)
            S->>DB: BEGIN
            S->>DB: SELECT order_items ⋈ orders → session_id
            alt Không có itemId
                S->>DB: ROLLBACK
                S-->>R: 404 ORDER_ITEM_NOT_FOUND
            else Có
                S->>DB: SELECT dining_sessions … FOR UPDATE
                S->>DB: SELECT order_items WHERE id = itemId FOR UPDATE (đọc lại sau khóa)
                alt Phiên không OPEN
                    S->>DB: ROLLBACK
                    S-->>R: 409 SESSION_NOT_OPEN
                else Cặp (from → to) ∉ 6 transition
                    S->>DB: ROLLBACK
                    S-->>R: 409 INVALID_STATUS_TRANSITION
                else Role không khớp cặp
                    S->>DB: ROLLBACK
                    S-->>R: 403 FORBIDDEN_ROLE
                else Hợp lệ
                    S->>DB: UPDATE order_items SET status, reject_reason, updated_at = now()
                    S->>DB: COMMIT
                    S-->>R: OrderItemDto
                end
            end
        end
        R-->>C: 200 / lỗi
        C-->>D2: refresh API-06 ngay (không chờ chu kỳ)
    end

    Note over W,M2: ≤ 3 s sau, M-02 thấy món READY
    W->>M2: "Đã mang" (READY → SERVED) hoặc "Hủy" (NEW → CANCELLED)
    M2->>C: PATCH /order-items/{itemId}/status · X-Role: WAITER
    C->>R: API-07 (cùng luồng kiểm tra như trên)
    alt Dữ liệu cũ (stale): món đã sang PREPARING khi WAITER bấm "Hủy"
        R-->>C: 409 INVALID_STATUS_TRANSITION
        C-->>M2: báo "Trạng thái món đã thay đổi" + refresh API-05
    else WAITER gửi READY / PREPARING (cặp của MANAGER)
        R-->>C: 403 FORBIDDEN_ROLE
    else Hợp lệ
        R-->>C: 200 OrderItemDto
        C-->>M2: refresh API-05 (servedTotal, pendingItemCount, flags)
    end
```

---

## SD-03 — Yêu cầu thanh toán & Xác nhận thanh toán (UC-06, UC-07 · API-08, API-09, API-10)

![SD-03](./W3_TV3_SD-03_YeuCauBill_ThanhToan.svg)

```mermaid
sequenceDiagram
    autonumber
    actor W as WAITER
    participant M2 as M-02
    actor M as MANAGER (mô phỏng Thu ngân)
    participant D3 as D-03 /admin/sessions/:id
    participant C as API client
    participant R as Router + Middleware
    participant S as Billing Service
    participant DB as PostgreSQL

    W->>M2: Xem phiếu tính tiền
    M2->>C: GET /dining-sessions/{id}/bill
    C->>R: API-09 (WAITER | MANAGER)
    R->>S: getBill(id)
    S->>DB: SELECT order_items ⋈ orders ⋈ menu_items WHERE session_id
    S-->>R: BillDto (mọi dòng · chỉ SERVED billable, grandTotal = Σ SERVED)
    R-->>M2: 200

    Note over W,DB: Gửi yêu cầu thanh toán (API-08) — nút bật theo summary.canRequestBill
    W->>M2: "Yêu cầu thanh toán"
    M2->>C: POST /dining-sessions/{id}/bill-request
    C->>R: API-08 · X-Role: WAITER (MANAGER cũng được)
    R->>S: requestBill(id)
    rect rgb(232, 240, 254)
        Note over S,DB: TRANSACTION
        S->>DB: BEGIN · SELECT dining_sessions … FOR UPDATE
        S->>DB: Đếm pendingCount (NEW|PREPARING|READY), servedCount (SERVED)
        alt Không có phiên
            S-->>R: 404 SESSION_NOT_FOUND
        else status ≠ OPEN
            S-->>R: 409 SESSION_NOT_OPEN
        else pendingCount > 0
            S-->>R: 409 ITEMS_NOT_SERVED
        else servedCount = 0 (chưa gọi / toàn CANCELLED·REJECTED)
            S-->>R: 409 SESSION_EMPTY → hướng sang SD-04
        else Đạt guard
            S->>DB: UPDATE dining_sessions SET status = BILL_REQUESTED
            S->>DB: COMMIT
            S-->>R: DiningSessionDto
        end
        Note over S,DB: Mọi nhánh lỗi → ROLLBACK, không ghi gì
    end
    R-->>C: 200 / 409
    C-->>M2: refresh API-05 (khóa gọi món: phiên không còn OPEN)

    loop Mỗi 3 s
        D3->>C: GET API-05 + API-09
        C-->>D3: Bàn hiển thị BILLING (Chờ thanh toán)
    end

    Note over M,DB: Xác nhận thanh toán (API-10) — chỉ MANAGER
    M->>D3: Chọn CASH / TRANSFER, "Xác nhận đã thu"
    D3->>D3: useIdempotentAction: UUID + khóa nút
    D3->>C: pay(id, {method}, key)
    C->>R: POST /dining-sessions/{id}/payments · X-Role: MANAGER · Idempotency-Key
    R->>R: role → requireRole(MANAGER) → key (≤ 128) → Zod {method}
    alt WAITER gọi · thiếu key · method sai
        R-->>C: 403 FORBIDDEN_ROLE / 400 IDEMPOTENCY_KEY_REQUIRED / 400 VALIDATION_ERROR
    else Hợp lệ
        R->>S: pay(id, body, key)
        rect rgb(232, 240, 254)
            Note over S,DB: TRANSACTION — Payment + CLOSED + idempotency là NGUYÊN TỬ
            S->>DB: BEGIN · SELECT dining_sessions … FOR UPDATE
            alt Không có phiên
                S-->>R: 404 SESSION_NOT_FOUND
            else Đã khóa
                S->>DB: SELECT idempotency_keys (route, sessionId, key)
                alt Cùng key + cùng hash
                    S-->>R: replay 201 + body cũ (kể cả phiên đã CLOSED)
                else Cùng key + khác hash
                    S-->>R: 409 IDEMPOTENCY_KEY_CONFLICT
                else Đã có Payment (key khác)
                    S-->>R: 409 PAYMENT_ALREADY_EXISTS
                else status ≠ BILL_REQUESTED
                    S-->>R: 409 SESSION_NOT_BILL_REQUESTED
                else pendingCount > 0
                    S-->>R: 409 ITEMS_NOT_SERVED
                else servedCount = 0
                    S-->>R: 409 SESSION_EMPTY
                else Đạt guard
                    S->>DB: totalAmount = Σ quantity × unit_price_snapshot (SERVED) — BE tự tính
                    S->>DB: INSERT payments (status PAID) — UNIQUE(session_id)
                    S->>DB: UPDATE dining_sessions SET status = CLOSED, closed_at = now()
                    S->>DB: INSERT idempotency_keys (request_hash, 201, response)
                    alt Lỗi DB bất kỳ (vd. 23505 payments.session_id)
                        S->>DB: ROLLBACK — không có Payment dở dang, phiên giữ BILL_REQUESTED
                        S-->>R: 409 PAYMENT_ALREADY_EXISTS / 500
                    else
                        S->>DB: COMMIT
                        S-->>R: { payment, session }
                    end
                end
            end
        end
        R-->>C: 201 / lỗi
    end
    alt Timeout sau khi đã gửi
        C-->>D3: NETWORK_ERROR — giữ key + payload
        M->>D3: "Thử lại" → cùng key → replay 201, không thu tiền 2 lần
    else 201
        C-->>D3: về D-01 · bàn dẫn xuất AVAILABLE
    end
```

---

## SD-04 — Đóng phiên không thanh toán (UC-06a · API-11)

![SD-04](./W3_TV3_SD-04_DongPhienKhongThanhToan.svg)

```mermaid
sequenceDiagram
    autonumber
    actor U as WAITER hoặc MANAGER
    participant UI as M-02 / D-03
    participant C as API client
    participant R as Router + Middleware
    participant S as Billing Service
    participant DB as PostgreSQL

    UI->>C: GET API-05 (polling)
    C-->>UI: summary.canCloseEmpty (BE tính: OPEN ∧ pending = 0 ∧ served = 0)
    Note over UI: Nút "Đóng phiên không thanh toán" chỉ bật theo flag,<br/>KHÔNG suy từ orders.length hay grandTotal = 0
    U->>UI: "Đóng phiên không thanh toán" → xác nhận
    UI->>C: closeEmpty(id)
    C->>R: POST /dining-sessions/{id}/close-empty · X-Role
    R->>R: readRole → requireRole(WAITER, MANAGER) → parseIdParam
    R->>S: closeEmpty(id)
    rect rgb(232, 240, 254)
        Note over S,DB: TRANSACTION
        S->>DB: BEGIN · SELECT dining_sessions … FOR UPDATE
        S->>DB: Đếm pendingCount, servedCount (sau khi khóa)
        alt Không có phiên
            S-->>R: 404 SESSION_NOT_FOUND
        else status ≠ OPEN (BILL_REQUESTED / CLOSED)
            S-->>R: 409 SESSION_NOT_OPEN
        else pendingCount > 0
            S-->>R: 409 ITEMS_NOT_SERVED
        else servedCount > 0 (kể cả món SERVED giá 0 ₫)
            S-->>R: 409 SESSION_NOT_EMPTY → phải đi SD-03 (Payment 0 ₫)
        else Chưa gọi món hoặc toàn CANCELLED / REJECTED
            S->>DB: UPDATE dining_sessions SET status = CLOSED, closed_at = now()
            Note over S,DB: Giữ nguyên orders / order_items (lịch sử), KHÔNG tạo Payment
            S->>DB: COMMIT
            S-->>R: DiningSessionDto (CLOSED)
        end
        Note over S,DB: Nhánh lỗi → ROLLBACK
    end
    R-->>C: 200 / 409
    C-->>UI: refresh API-01 → bàn dẫn xuất AVAILABLE
```

---

## Đối chiếu yêu cầu C.3

| Sơ đồ | Yêu cầu bắt buộc (Master Baseline C.3) | Vị trí trong sơ đồ |
|---|---|---|
| SD-01 | Role/validate; unique active session; transaction/lock session; snapshot, roundNumber, idempotency; alt duplicate/invalid/timeout | A: bước role/Zod, `23505 → SESSION_ALREADY_ACTIVE`; B: khung TRANSACTION, `FOR UPDATE`, replay/conflict, `unit_price_snapshot`, `MAX(round_number)+1`, nhánh timeout giữ key |
| SD-02 | API-06/07/05; transition role, OPEN; rejectReason; poll và refresh; alt stale state/forbidden | `loop` polling, guard OPEN → transition → role, Zod `rejectReason`, nhánh stale `INVALID_STATUS_TRANSITION`, `FORBIDDEN_ROLE` |
| SD-03 | API-08/09/10; guard pending/served, Payment chưa có; transaction Payment+CLOSED+replay; alt 409, rollback và replay | 2 khung TRANSACTION, thứ tự guard §12, `ROLLBACK` khi lỗi DB, replay khi timeout |
| SD-04 | API-11 OPEN, pending = 0, served = 0; cả hai role; giữ history; alt có pending hoặc SERVED kể cả giá 0 | `requireRole(WAITER, MANAGER)`, 3 guard theo thứ tự, ghi chú giữ lịch sử, nhánh `SESSION_NOT_EMPTY` cho món 0 ₫ |
