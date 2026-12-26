import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, formatVND, useIdempotentAction } from '../../shared/api';
import { LABEL_VI } from '../../shared/contract';
import type { CreateOrderRequest, MenuItemDto } from '../../shared/dto';
import { ErrorBox, TopBar } from '../../shared/components/common';

/** /m/sessions/:id/order · UC-02 · API-03 + API-04 (Idempotency-Key) */
export function MobileOrder() {
  const sessionId = Number(useParams().id);
  const nav = useNavigate();
  const [menu, setMenu] = useState<MenuItemDto[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [loadError, setLoadError] = useState<unknown>(null);

  useEffect(() => {
    api.listMenuItems().then(setMenu, setLoadError);
  }, []);

  // C02: payload được chụp lúc bấm gửi; retry sau timeout gửi lại ĐÚNG payload + key cũ
  const submit = useIdempotentAction((key: string, payload: CreateOrderRequest) =>
    api.createOrder(sessionId, payload, key),
  );
  const buildPayload = (): CreateOrderRequest => ({
    items: Object.entries(cart)
      .filter(([, q]) => q > 0)
      .map(([menuItemId, quantity]) => ({ menuItemId: Number(menuItemId), quantity })),
  });

  const total = useMemo(
    () => menu.reduce((s, m) => s + (cart[m.id] ?? 0) * m.price, 0),
    [menu, cart],
  );
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const add = (id: number, d: number) =>
    setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(99, (c[id] ?? 0) + d)) }));

  return (
    <div className="page mobile">
      <TopBar title="Gọi món" back={`/m/sessions/${sessionId}`} />
      <ErrorBox error={loadError ?? submit.error} />
      {(['BEER', 'FOOD', 'DRINK'] as const).map((cat) => (
        <section key={cat}>
          <h3>{LABEL_VI.category[cat]}</h3>
          {menu
            .filter((m) => m.category === cat)
            .map((m) => (
              <div key={m.id} className="row" style={{ opacity: m.isAvailable ? 1 : 0.4 }}>
                <div>
                  {m.name}
                  <div className="muted">
                    {formatVND(m.price)} / {m.unit} {!m.isAvailable && '· Tạm hết'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <button disabled={!cart[m.id]} onClick={() => add(m.id, -1)}>−</button>
                  <span>{cart[m.id] ?? 0}</span>
                  <button disabled={!m.isAvailable} onClick={() => add(m.id, 1)}>+</button>
                </div>
              </div>
            ))}
        </section>
      ))}
      {submit.unresolved && (
        <div className="error">
          Chưa rõ đơn trước ({submit.unresolved.payload.items.length} dòng) đã tới bếp chưa. "Thử lại" sẽ gửi lại
          đúng đơn đó, không tạo đơn trùng.{' '}
          <button onClick={() => { submit.discard(); nav(`/m/sessions/${sessionId}`); }}>Kiểm tra phiên</button>
        </div>
      )}
      <div className="row">
        <span>
          {count} món · <b>{formatVND(total)}</b>
        </span>
        <button
          className="primary"
          disabled={(count === 0 && !submit.unresolved) || submit.pending}
          onClick={async () => {
            const order = await submit.run(buildPayload());
            if (order) nav(`/m/sessions/${sessionId}`);
          }}
        >
          {submit.pending ? 'Đang gửi…' : submit.unresolved ? 'Thử lại' : 'Gửi bếp/quầy'}
        </button>
      </div>
    </div>
  );
}
