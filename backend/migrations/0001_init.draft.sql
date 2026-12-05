-- BẢN NHÁP do TV3 dựng từ 00_CONTRACT mục 3.2 — TV4 rà lại / chuyển sang Drizzle hoặc Prisma.
-- Tiền: INTEGER (VND) · Giờ: TIMESTAMPTZ · Enum: CHECK với chuỗi IN HOA (mục 4)

CREATE TABLE tables (
  id        SERIAL PRIMARY KEY,
  code      VARCHAR(10)  NOT NULL UNIQUE,           -- B01
  location  VARCHAR(100) NOT NULL,
  capacity  INTEGER      NOT NULL CHECK (capacity > 0)
  -- KHÔNG có cột status (TECH-04)
);

CREATE TABLE dining_sessions (
  id          SERIAL PRIMARY KEY,
  table_id    INTEGER     NOT NULL REFERENCES tables(id),
  guest_count INTEGER     NOT NULL CHECK (guest_count BETWEEN 1 AND 50),
  status      VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','BILL_REQUESTED','CLOSED')),
  opened_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at   TIMESTAMPTZ,
  note        VARCHAR(200),
  CHECK ((status = 'CLOSED') = (closed_at IS NOT NULL))
);
-- BR-03 / DEC-01: tối đa 1 phiên chưa đóng mỗi bàn
CREATE UNIQUE INDEX uq_dining_sessions_active_table ON dining_sessions(table_id) WHERE status <> 'CLOSED';

CREATE TABLE menu_items (
  id           SERIAL PRIMARY KEY,
  name         VARCHAR(100) NOT NULL,
  category     VARCHAR(10)  NOT NULL CHECK (category IN ('BEER','FOOD','DRINK')),
  unit         VARCHAR(20)  NOT NULL,
  price        INTEGER      NOT NULL CHECK (price >= 0),
  is_available BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE orders (
  id           SERIAL PRIMARY KEY,
  session_id   INTEGER     NOT NULL REFERENCES dining_sessions(id),
  round_number INTEGER     NOT NULL CHECK (round_number > 0),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  note         VARCHAR(200),
  UNIQUE (session_id, round_number)
);

CREATE TABLE order_items (
  id                  SERIAL PRIMARY KEY,
  order_id            INTEGER     NOT NULL REFERENCES orders(id),
  menu_item_id        INTEGER     NOT NULL REFERENCES menu_items(id),
  quantity            INTEGER     NOT NULL CHECK (quantity > 0),
  unit_price_snapshot INTEGER     NOT NULL CHECK (unit_price_snapshot >= 0),
  status              VARCHAR(20) NOT NULL DEFAULT 'NEW'
                      CHECK (status IN ('NEW','PREPARING','READY','SERVED','CANCELLED','REJECTED')),
  reject_reason       VARCHAR(200),
  note                VARCHAR(200),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (status <> 'REJECTED' OR reject_reason IS NOT NULL)
);
CREATE INDEX ix_order_items_status ON order_items(status);  -- API-06 kitchen board

CREATE TABLE payments (
  id           SERIAL PRIMARY KEY,
  session_id   INTEGER     NOT NULL UNIQUE REFERENCES dining_sessions(id),  -- BR-10
  total_amount INTEGER     NOT NULL CHECK (total_amount >= 0),
  method       VARCHAR(10) NOT NULL CHECK (method IN ('CASH','TRANSFER')),
  paid_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  status       VARCHAR(10) NOT NULL DEFAULT 'PAID' CHECK (status = 'PAID')
);

-- Hạ tầng (không phải thực thể nghiệp vụ): lưu response để replay khi trùng Idempotency-Key
CREATE TABLE idempotency_keys (
  route         VARCHAR(100) NOT NULL,   -- vd 'orders:12', 'payments:12'
  key           VARCHAR(100) NOT NULL,
  status_code   INTEGER      NOT NULL,
  response_body JSONB        NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  PRIMARY KEY (route, key)
);
