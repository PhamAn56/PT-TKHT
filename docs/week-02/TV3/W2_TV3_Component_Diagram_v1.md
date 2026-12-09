# W2 · TV3-02 — Component Diagram

| Mục | Giá trị |
|---|---|
| Owner | TV3 — Phạm Quốc Huy |
| Phiên bản | v1 · 09/12/2026 (bổ sung bằng chứng cho TV3-02 — Pending Verification) |
| Baseline | [`CONTRACT.md`](../../../CONTRACT.md) v2.1 §3, §5 (TECH-01..06) · Master Baseline C.3 |
| Đối chiếu code | `main` @ `e9c695d` |
| Reviewer | TV1 · TV4 |

> Quy ước: mũi tên liền = phụ thuộc lúc chạy (`A ──▶ B`: A gọi B qua interface ghi trên mũi tên). Mũi tên đứt = chỉ dùng khi phát triển, **không** nằm trong luồng demo 2 thiết bị. Không có actor/API đứng như một component, API là interface giữa FE và BE.

![Component Diagram](./W2_TV3_Component_Diagram.svg)

```mermaid
flowchart LR
    classDef comp fill:#eef4ff,stroke:#3b6fd8,color:#111
    classDef shared fill:#fff7e0,stroke:#c99a06,color:#111
    classDef db fill:#e9f7ee,stroke:#2f8f4e,color:#111
    classDef dev fill:#f4f4f4,stroke:#999,color:#555,stroke-dasharray: 4 3

    subgraph FE["«subsystem» Frontend SPA — React + Vite + TS (TECH-01, TECH-02)"]
        direction TB
        APP["«component» App Router<br/>App.tsx · 6 route + /"]:::comp
        ACC["«component» AccountPicker<br/>chọn tài khoản demo (TECH-05)"]:::comp
        subgraph FEM["4 module UI"]
            direction TB
            UT["«component» tables UI<br/>M-01 · M-02 · D-01"]:::comp
            UO["«component» ordering UI<br/>M-03"]:::comp
            US["«component» service UI<br/>D-02"]:::comp
            UB["«component» billing UI<br/>D-03"]:::comp
        end
        CL["«component» API Client — shared/api<br/>http.ts · endpoints.ts · hooks.ts (polling 3 s, useIdempotentAction) · session.ts (X-Role)"]:::comp
        FC["«library» shared/contract.ts + dto.ts (FE)"]:::shared
        MOCK["«component» MockServer — mock/<br/>chỉ khi VITE_USE_MOCK=true"]:::dev
    end

    subgraph BE["«subsystem» Backend — Node.js + Express + TS + Zod"]
        direction TB
        EXP["«component» Express App<br/>app.ts · /api/v1 · /health"]:::comp
        MW["«component» HTTP Middleware — shared/http.ts<br/>readRole · requireRole · requireIdempotencyKey · parseIdParam · parseBody(Zod) · errorHandler"]:::comp
        subgraph BEM["4 module router"]
            direction TB
            RT["«component» tables router<br/>API-01 · 02 · 05"]:::comp
            RO["«component» ordering router<br/>API-03 · 04"]:::comp
            RS["«component» service router<br/>API-06 · 07"]:::comp
            RB["«component» billing router<br/>API-08 · 09 · 10 · 11"]:::comp
        end
        SVC["«component» Business Services<br/>TablesService · OrderingService · ServiceModuleService · BillingService<br/>(hiện tại: notImplementedServices → 501)"]:::comp
        IDEM["«component» Idempotency — shared/idempotency.ts<br/>SHA-256 payload chuẩn hóa"]:::comp
        BC["«library» shared/contract.ts + dto.ts (BE)<br/>enum · transition · guard · error catalog"]:::shared
        DAL["«component» Data Access — db/ (TV4)<br/>Drizzle schema · pool · transaction + FOR UPDATE"]:::comp
    end

    PG[("«database» PostgreSQL 16<br/>6 bảng nghiệp vụ + idempotency_keys")]:::db
    CHK["«tool» scripts/check-contract.mjs<br/>FE ≡ BE"]:::dev

    APP --> ACC
    APP --> UT & UO & US & UB
    UT & UO & US & UB -->|"api.* (typed DTO)"| CL
    ACC -->|"setCurrentAccount"| CL
    CL -.->|"Transport (mock)"| MOCK
    CL -->|"HTTP/JSON · X-Role · Idempotency-Key<br/>{ data } / { error }"| EXP
    UT & UO & US & UB --> FC
    CL --> FC

    EXP --> MW
    MW --> RT & RO & RS & RB
    RT -->|"TablesService"| SVC
    RO -->|"OrderingService"| SVC
    RS -->|"ServiceModuleService"| SVC
    RB -->|"BillingService"| SVC
    RO & RB --> IDEM
    SVC --> BC
    MW --> BC
    SVC -->|"Repository / transaction API"| DAL
    DAL -->|"SQL (pg driver)"| PG

    CHK -.-> FC
    CHK -.-> BC
```

## Mô tả component & hướng phụ thuộc

| Component | Trách nhiệm | Phụ thuộc (interface) | Owner |
|---|---|---|---|
| App Router | Ánh xạ 6 route công khai + `/`, không chứa logic nghiệp vụ | 4 module UI | TV3 |
| 4 module UI | Hiển thị theo flag BE (`canRequestBill`, `canCloseEmpty`), không tự suy guard | API Client, `shared/contract` (label, `nextStatusesFor`) | TV2 |
| API Client (`shared/api`) | **Lối duy nhất** ra mạng: gắn `X-Role`, `Idempotency-Key`, chuẩn hóa lỗi, polling 3 s | `Transport` (fetch hoặc Mock) | TV3 |
| MockServer | Mô phỏng hợp đồng cho phát triển UI độc lập theo tab | `shared/contract` | TV3 |
| Express App + Middleware | Thứ tự kiểm tra §12 bước 1–4: role → quyền → key → validate | `shared/contract` (error catalog) | TV3 |
| 4 module router | Map endpoint → method service, không chứa logic nghiệp vụ | interface `*Service` | TV3 / TV4 |
| Business Services | Bước 5–7 §12: replay → tồn tại → guard; transaction & lock §15 | Data Access, Idempotency, `shared/contract` | TV4 |
| Data Access (`db/`) | Drizzle schema, pool, transaction helper | PostgreSQL | TV4 |
| `check-contract.mjs` | Chặn lệch `contract.ts` / `dto.ts` giữa FE và BE | — | TV3 |

**Quy tắc phụ thuộc:** chỉ đi một chiều UI → Client → HTTP → Middleware → Router → Service → Data Access → DB. Module không gọi chéo router của nhau. Logic dùng chung (enum, transition, công thức tiền) chỉ ở `shared/contract.ts`, có 2 bản FE/BE giống hệt nhau và được kiểm bằng `check-contract`.
