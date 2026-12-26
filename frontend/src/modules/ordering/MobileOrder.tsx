import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, formatVND as money, useIdempotentAction, usePolling } from '../../shared/api';
import { actionScope, loadDraft, saveDraft } from '../../shared/api/hooks';
import type { MenuItemDto, CreateOrderRequest } from '../../shared/dto';
import { Frame, Loading, Modal, Icon, ErrorBox } from '../../shared/components/common';
type Line = { item: MenuItemDto; qty: number; note: string };
type Draft = { lines: Line[]; note: string };
const groups = { ALL: 'Tất cả', BEER: 'Bia', FOOD: 'Món ăn', DRINK: 'Đồ uống' };
export function MobileOrder() {
  const id = Number(useParams().id);
  return <Order key={id} id={id} />;
}
function Order({ id }: { id: number }) {
  const nav = useNavigate();
  const scope = actionScope('orders', id);
  const slot = 'bh.cart.' + scope;
  const q = usePolling(async (signal) =>
    Promise.all([api.getSession(id, { signal }), api.listMenuItems({ signal })]),
  );
  const send = useIdempotentAction(scope, (key, body: CreateOrderRequest) =>
    api.createOrder(id, body, key),
  );
  const [draft, set] = useState<Draft>(() => loadDraft<Draft>(slot) ?? { lines: [], note: '' });
  const [cart, show] = useState(!!send.unresolved || !!draft.lines.length),
    [confirm, ask] = useState(false),
    [discarding, askDiscard] = useState(false),
    [reconcile, setReconcile] = useState<
      | { status: 'idle' }
      | { status: 'loading' }
      | { status: 'error'; message: string }
      | { status: 'done'; sessionStatus: string; orderCount: number }
    >({ status: 'idle' }),
    [ackRisk, setAckRisk] = useState(false);
  const [cat, group] = useState('ALL'),
    [term, search] = useState('');
  const [session, menu] = q.data ?? [null, []],
    { lines, note } = draft;
  const blocked = !!send.unresolved || session?.status !== 'OPEN' || !!q.error;
  const amount = lines.reduce((s, l) => s + l.qty * l.item.price, 0),
    units = lines.reduce((s, l) => s + l.qty, 0);
  const current = (l: Line) => menu.find((m) => m.id === l.item.id);
  const invalid = (l: Line) => !current(l)?.isAvailable || current(l)?.price !== l.item.price;
  const valid =
    !!lines.length &&
    lines.length <= 30 &&
    note.trim().length <= 200 &&
    lines.every((l) => l.qty > 0 && l.qty <= 99 && l.note.trim().length <= 200 && !invalid(l));
  const target = '/m/sessions/' + id;
  useEffect(() => {
    if (send.unresolved && !send.pending) show(true);
  }, [send.unresolved, send.pending]);
  function change(next: Draft) {
    if (blocked) return;
    saveDraft(slot, next);
    set(next);
  }
  function patch(i: number, p: Partial<Line>) {
    change({ ...draft, lines: lines.map((l, j) => (i === j ? { ...l, ...p } : l)) });
  }
  async function submit() {
    if (!send.unresolved && (!valid || blocked)) return;
    const result = await send.run({
      ...(note.trim() && { note: note.trim() }),
      items: lines.map((l) => ({
        menuItemId: l.item.id,
        quantity: l.qty,
        ...(l.note.trim() && { note: l.note.trim() }),
      })),
    });
    ask(false);
    askDiscard(false);
    if (result) {
      saveDraft(slot, null);
      nav(target, { replace: true, state: { message: 'Đã gửi lượt ' + result.roundNumber + ' đến bếp.' } });
    } else q.refresh();
  }
  async function openReconcile() {
    setAckRisk(false);
    setReconcile({ status: 'loading' });
    askDiscard(true);
    try {
      const fresh = await api.getSession(id);
      setReconcile({ status: 'done', sessionStatus: fresh.status, orderCount: fresh.orders.length });
      void q.refresh();
    } catch (e) {
      setReconcile({ status: 'error', message: e instanceof Error ? e.message : 'Không thể tải trạng thái phiên mới nhất.' });
    }
  }
  const canConfirmDiscard =
    reconcile.status === 'done' && (reconcile.sessionStatus !== 'OPEN' || ackRisk);
  function confirmDiscard() {
    if (!canConfirmDiscard || send.pending) return;
    send.discardConfirmed();
    saveDraft(slot, null);
    set({ lines: [], note: '' });
    askDiscard(false);
    setReconcile({ status: 'idle' });
    setAckRisk(false);
    q.refresh();
  }
  const list = menu.filter(
    (m) =>
      (cat === 'ALL' || cat === m.category) && m.name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  return (
    <Frame
      tab={2}
      id={id}
      title={(cart ? 'Giỏ hàng' : 'Gọi món') + (session ? ' · ' + session.table.code : '')}
      refresh={q.refresh}
      sub={
        session && (
          <small>
            Phiên #{id} · {session.guestCount} khách
          </small>
        )
      }
    >
      <ErrorBox error={q.error} retry={q.refresh} />
      {q.loading && <Loading />}
      {session && session.status !== 'OPEN' && (
        <p className="notice">
          Phiên đã ngừng nhận món. <button onClick={() => nav(target)}>Xem phiên</button>
        </p>
      )}
      <ErrorBox error={send.error} />
      {send.unresolved && !send.pending && (
        <div className="notice">
          Chưa rõ kết quả. Giỏ đã khóa để tránh gọi trùng.{' '}
          <button className="wide" onClick={submit}>
            Gửi lại đúng lượt này
          </button>
          <button onClick={() => nav(target)}>Kiểm tra phiên</button>
          <button onClick={() => void openReconcile()}>Đối soát · Bỏ giữ lượt</button>
        </div>
      )}
      {discarding && send.unresolved && (
        <Modal title="Đối soát lượt gọi món chưa rõ kết quả" close={() => askDiscard(false)}>
          {reconcile.status === 'loading' && <p>Đang tải trạng thái phiên mới nhất từ máy chủ…</p>}
          {reconcile.status === 'error' && (
            <p className="notice">
              Chưa thể đối soát ({reconcile.message}). Không thể bỏ giữ lượt khi chưa lấy được dữ liệu mới nhất.
            </p>
          )}
          {reconcile.status === 'done' && (
            <>
              <p>
                Trạng thái phiên mới nhất: <b>{reconcile.sessionStatus}</b> · Hiện có <b>{reconcile.orderCount}</b> lượt đã lưu.
              </p>
              {reconcile.sessionStatus === 'OPEN' && (
                <>
                  <p className="notice">
                    Chưa thấy lượt mới sau khi tải lại <b>không chứng minh</b> request cũ đã thất bại — request cũ vẫn có thể đang xử lý hoặc commit muộn ở máy chủ. Ưu tiên bấm <b>&ldquo;Gửi lại an toàn cùng key cũ&rdquo;</b> trước.
                  </p>
                  <label>
                    <input type="checkbox" checked={ackRisk} onChange={(e) => setAckRisk(e.target.checked)} /> Tôi đã đối soát trực tiếp với bếp/phiên và chấp nhận bỏ giữ lượt này.
                  </label>
                </>
              )}
            </>
          )}
          <div className="actions">
            <button onClick={() => askDiscard(false)}>Quay lại</button>
            <button className="primary" disabled={send.pending} onClick={submit}>
              Gửi lại an toàn cùng key cũ
            </button>
            <button disabled={!canConfirmDiscard || send.pending} onClick={confirmDiscard}>
              Xác nhận bỏ giữ lượt
            </button>
          </div>
        </Modal>
      )}
      {!cart ? (
        <>
          {session && (
            <>
              <div className="tabs">
                {Object.entries(groups).map(([key, name]) => (
                  <button key={key} aria-pressed={cat === key} onClick={() => group(key)}>
                    {name}
                  </button>
                ))}
              </div>
              <input
                type="search"
                placeholder="Tìm món trong thực đơn…"
                value={term}
                onChange={(e) => search(e.target.value)}
              />
              <section className="card menu">
                <div className="row band">
                  Thực đơn <span>Đơn giá　 Chọn</span>
                </div>
                {list.map((m) => (
                  <div key={m.id} className="row line">
                    <div>
                      <b>{m.name}</b>
                      <small>
                        {groups[m.category]} · {m.unit}
                      </small>
                    </div>
                    <strong>{money(m.price)}</strong>
                    <button
                      aria-label={'Thêm ' + m.name}
                      disabled={blocked || !m.isAvailable || lines.length >= 30}
                      onClick={() => change({ ...draft, lines: [...lines, { item: m, qty: 1, note: '' }] })}
                    >
                      {m.isAvailable ? '＋' : 'Hết'}
                    </button>
                  </div>
                ))}
                {!list.length && <p>Không tìm thấy món.</p>}
              </section>
              {lines.length >= 30 && <p className="notice">Đã đủ 30 dòng cho lượt này.</p>}
              <div className="sticky">
                <button className="primary wide row" onClick={() => show(true)}>
                  <Icon name="cart" />
                  Giỏ hàng · {units} món <strong>{money(amount)} ›</strong>
                </button>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className="row">
            <button disabled={!!send.unresolved} onClick={() => show(false)}>
              ‹ Thực đơn
            </button>
            <small>
              {lines.length} dòng · {units} món
            </small>
          </div>
          {!lines.length && <p className="card">Giỏ hàng đang trống.</p>}
          {lines.map((l, i) => (
            <section key={i} className="card">
              <div className="row">
                <h2>{l.item.name}</h2>
                <strong>{money(l.qty * l.item.price)}</strong>
              </div>
              <div className="row">
                <small>
                  {money(l.item.price)} / {l.item.unit}
                </small>
                <div className="step">
                  <button
                    disabled={blocked || l.qty <= 1}
                    aria-label={'Giảm ' + l.item.name}
                    onClick={() => patch(i, { qty: l.qty - 1 })}
                  >
                    −
                  </button>
                  <b>{l.qty}</b>
                  <button
                    disabled={blocked || l.qty >= 99}
                    aria-label={'Tăng ' + l.item.name}
                    onClick={() => patch(i, { qty: l.qty + 1 })}
                  >
                    ＋
                  </button>
                </div>
              </div>
              <div className="row">
                <input
                  disabled={blocked}
                  placeholder="Ghi chú món"
                  aria-label={'Ghi chú món ' + (i + 1)}
                  value={l.note}
                  onChange={(e) => patch(i, { note: e.target.value })}
                />
                <button
                  className="danger"
                  disabled={blocked}
                  onClick={() => change({ ...draft, lines: lines.filter((_, j) => i !== j) })}
                >
                  Bỏ
                </button>
              </div>
              {l.note.trim().length > 200 && <small className="invalid">Ghi chú tối đa 200 ký tự.</small>}
              {session && !send.unresolved && invalid(l) && (
                <small className="invalid">Món đã hết hoặc đổi giá. Bỏ dòng này rồi chọn lại.</small>
              )}
            </section>
          ))}
          <label>
            Ghi chú cả lượt
            <input
              disabled={blocked}
              value={note}
              placeholder="Không bắt buộc"
              onChange={(e) => change({ ...draft, note: e.target.value })}
            />
          </label>
          {note.trim().length > 200 && <small className="invalid">Tối đa 200 ký tự.</small>}
          <div className="sticky">
            <div className="row total">
              Tổng tiền <b>{money(amount)}</b>
            </div>
            <button className="primary wide" disabled={blocked || !valid} onClick={() => ask(true)}>
              Xác nhận gọi món
            </button>
          </div>
        </>
      )}
      {confirm && (
        <Modal title="Xác nhận gọi món" close={() => ask(false)} busy={send.pending}>
          <small>
            {session?.table.code} · {units} món
          </small>
          {lines.map((l, i) => (
            <div className="row line" key={i}>
              <div>
                {l.item.name} × {l.qty}
                <small>{l.note}</small>
              </div>
              <b>{money(l.qty * l.item.price)}</b>
            </div>
          ))}
          {note && <p>{note}</p>}
          <div className="row total">
            Tổng tiền <b>{money(amount)}</b>
          </div>
          <div className="actions">
            <button disabled={send.pending} onClick={() => ask(false)}>
              Quay lại
            </button>
            <button disabled={blocked || !valid} onClick={submit} className="primary">
              {send.pending ? 'Đang gửi…' : 'Gửi đến bếp'}
            </button>
          </div>
        </Modal>
      )}
    </Frame>
  );
}
