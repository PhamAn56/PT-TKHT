import { actionScope } from '../../shared/api/hooks';
import { useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { api, formatVND as money, usePolling, useIdempotentAction } from '../../shared/api';
import type { BillDto, CreatePaymentRequest, OrderItemDto, PaymentDto } from '../../shared/dto';
import { LABEL_VI, type PaymentMethod } from '../../shared/contract';
import {
  Frame,
  Loading,
  Modal,
  ItemBadge,
  clock,
  ErrorBox,
  useWrite,
} from '../../shared/components/common';

type Intent = { kind: 'request' | 'close' | 'pay' } | { kind: 'cancel' | 'serve'; item: OrderItemDto };
const titles = {
  request: 'Yêu cầu thanh toán',
  close: 'Đóng phiên không thanh toán',
  pay: 'Xác nhận thanh toán',
  cancel: 'Hủy món',
  serve: 'Xác nhận đã phục vụ',
};
function Receipt({ bill: b }: { bill: BillDto }) {
  return (
    <>
      <div className="row">
        <h2>Phiếu tính tiền</h2>
        <b>{b.tableCode}</b>
      </div>
      {b.lines.map((l) => (
        <div className="row line" key={l.orderItemId}>
          <div>
            {l.menuItemName} × {l.quantity} <ItemBadge status={l.status} />
            <small>
              Lượt {l.roundNumber}
              {l.rejectReason ? ' · ' + l.rejectReason : !l.billable ? ' · Không tính tiền' : ''}
            </small>
          </div>
          <b>{money(l.lineTotal)}</b>
        </div>
      ))}
      {!b.lines.length && <p>Chưa có món.</p>}
      <div className="row total">
        Tổng phải trả <b>{money(b.grandTotal)}</b>
      </div>
      {!!b.blockingItemCount && (
        <div className="notice">Còn {b.blockingItemCount} dòng món chờ phục vụ.</div>
      )}
    </>
  );
}
export function Session({ desk = false }: { desk?: boolean }) {
  const id = Number(useParams().id);
  return <Detail key={id} id={id} desk={desk} />;
}
function Detail({ id, desk }: { id: number; desk: boolean }) {
  const [intent, ask] = useState<Intent>(),
    [view, show] = useState(false),
    [discarding, askDiscard] = useState(false),
    [reconcile, setReconcile] = useState<
      | { status: 'idle' }
      | { status: 'loading' }
      | { status: 'error'; message: string }
      | { status: 'done'; sessionStatus: string; payment: PaymentDto | null }
    >({ status: 'idle' }),
    [ackRisk, setAckRisk] = useState(false),
    [method, choose] = useState<PaymentMethod>('CASH');
  const [msg, notify] = useState(useLocation().state?.message as string | undefined);
  const w = useWrite();
  const pay = useIdempotentAction(actionScope('payments', id), (key, body: CreatePaymentRequest) =>
    api.pay(id, body, key),
  );
  const q = usePolling((signal) => api.getSession(id, { signal }));
  const bill = usePolling(
    (signal) => (desk || view ? api.getBill(id, { signal }) : Promise.resolve(null)),
    [view, desk],
  );
  const refresh = () => {
    q.refresh();
    bill.refresh();
  };
  const s = q.data,
    b = bill.data,
    open = s?.status === 'OPEN',
    closed = s?.status === 'CLOSED',
    pending = s?.summary.pendingItemCount;
  const all = s?.orders.flatMap((o) => o.items) || [];
  const frozen = !!q.error || w.busy || pay.pending || !!pay.unresolved;
  const canRequest = open && s?.summary.canRequestBill === true;
  const canClose = open && s?.summary.canCloseEmpty === true;
  const canPay =
    desk &&
    s?.status === 'BILL_REQUESTED' &&
    !s.payment &&
    b?.sessionId === id &&
    b.sessionStatus === s.status &&
    b.blockingItemCount === 0 &&
    b.lines.some(line => line.billable) &&
    !bill.error;
  const live = intent && 'item' in intent ? all.find((i) => i.id === intent.item.id) : undefined;
  const allowed =
    intent?.kind === 'request'
      ? canRequest
      : intent?.kind === 'close'
        ? canClose
        : intent?.kind === 'pay'
          ? canPay
          : open && live?.status === (intent?.kind === 'serve' ? 'READY' : 'NEW');
  const begin = (i: Intent) => {
    notify('');
    w.clear();
    ask(i);
  };
  async function settle() {
    if (!pay.unresolved && (!canPay || frozen)) return;
    const done = await pay.run({ method });
    if (done) notify('Đã thu ' + money(done.payment.totalAmount) + ' và đóng bàn.');
    ask(undefined);
    askDiscard(false);
    await Promise.all([q.refresh(), bill.refresh()]);
  }
  async function openReconcilePay() {
    setAckRisk(false);
    setReconcile({ status: 'loading' });
    askDiscard(true);
    try {
      const fresh = await api.getSession(id);
      setReconcile({ status: 'done', sessionStatus: fresh.status, payment: fresh.payment });
      refresh();
    } catch (e) {
      setReconcile({ status: 'error', message: e instanceof Error ? e.message : 'Không thể tải trạng thái phiên mới nhất.' });
    }
  }
  const canConfirmDiscardPay =
    reconcile.status === 'done' &&
    (reconcile.sessionStatus === 'CLOSED' || !!reconcile.payment || ackRisk);
  function confirmDiscardPay() {
    if (!canConfirmDiscardPay || pay.pending) return;
    pay.discardConfirmed();
    askDiscard(false);
    setReconcile({ status: 'idle' });
    setAckRisk(false);
    refresh();
  }
  function submit() {
    if (!intent || !allowed || frozen) return;
    if (intent.kind === 'pay') return settle();
    w.run(async () => {
      try {
        if (intent.kind === 'request') await api.requestBill(id);
        else if (intent.kind === 'close') await api.closeEmpty(id);
        else if ('item' in intent)
          await api.updateItemStatus(intent.item.id, {
            status: intent.kind === 'serve' ? 'SERVED' : 'CANCELLED',
          });
        ask(undefined);
        notify(
          {
            request: 'Đã gửi yêu cầu thanh toán.',
            close: 'Đã đóng phiên không thanh toán.',
            cancel: 'Đã hủy món.',
            serve: 'Đã xác nhận phục vụ.',
          }[intent.kind as Exclude<Intent['kind'], 'pay'>],
        );
      } finally {
        await Promise.all([q.refresh(), bill.refresh()]);
      }
    });
  }
  const receipt = (
    <>
      <ErrorBox error={bill.error} retry={bill.refresh} />
      {!b && !bill.error && <Loading />}
      {b && <Receipt bill={b} />}
    </>
  );
  return (
    <Frame
      desk={desk}
      id={id}
      tab={desk ? 2 : 1}
      title={s ? s.table.code + ' · Phiên #' + id : 'Chi tiết phiên'}
      refresh={refresh}
      sub={
        s && (
          <small>
            {s.guestCount} khách · Mở lúc {clock(s.openedAt)} {s.note && ' · ' + s.note}
          </small>
        )
      }
    >
      <ErrorBox error={q.error} retry={refresh} />
      {q.loading && <Loading />}
      {msg && (
        <div className="success" role="status">
          {msg}
        </div>
      )}
      <ErrorBox error={pay.error} />
      {desk && pay.unresolved && !pay.pending && (
        <div className="notice">
          {closed ? (
            <>
              Phiên đã đóng. Đối chiếu giao dịch bên dưới trước khi rời bàn.{' '}
              <button onClick={settle}>Kiểm tra lại giao dịch cũ</button>
              <button onClick={() => void openReconcilePay()}>Đối soát · Bỏ giữ giao dịch</button>
            </>
          ) : (
            <>
              Chưa xác minh giao dịch {LABEL_VI.paymentMethod[pay.unresolved.payload.method].toLowerCase()}.{' '}
              <button onClick={settle}>Thử lại giao dịch cũ</button>
              <button onClick={() => void openReconcilePay()}>Đối soát · Bỏ giữ giao dịch</button>
            </>
          )}
        </div>
      )}
      {discarding && pay.unresolved && (
        <Modal title="Đối soát giao dịch thanh toán chưa rõ kết quả" close={() => askDiscard(false)}>
          {reconcile.status === 'loading' && <p>Đang tải trạng thái thanh toán mới nhất từ máy chủ…</p>}
          {reconcile.status === 'error' && (
            <p className="notice">
              Chưa thể đối soát ({reconcile.message}). Không thể bỏ giữ giao dịch khi chưa lấy được dữ liệu mới nhất.
            </p>
          )}
          {reconcile.status === 'done' && (
            <>
              {reconcile.payment ? (
                <p>
                  Máy chủ đã ghi nhận thanh toán <b>{money(reconcile.payment.totalAmount)}</b> ({LABEL_VI.paymentMethod[reconcile.payment.method]}). Có thể bỏ giữ giao dịch cũ an toàn.
                </p>
              ) : reconcile.sessionStatus === 'CLOSED' ? (
                <p>Phiên đã ở trạng thái <b>CLOSED</b> trên máy chủ. Có thể bỏ giữ giao dịch cũ.</p>
              ) : (
                <>
                  <p className="notice">
                    Chưa thấy Payment mới sau khi tải lại <b>không chứng minh</b> giao dịch cũ đã thất bại — giao dịch cũ vẫn có thể đang xử lý hoặc commit muộn. Ưu tiên bấm <b>&ldquo;Thử lại an toàn cùng key cũ&rdquo;</b> trước.
                  </p>
                  <label>
                    <input type="checkbox" checked={ackRisk} onChange={(e) => setAckRisk(e.target.checked)} /> Tôi đã đối soát với thu ngân/hệ thống và chấp nhận bỏ giữ giao dịch này.
                  </label>
                </>
              )}
            </>
          )}
          <div className="actions">
            <button onClick={() => askDiscard(false)}>Quay lại</button>
            <button className="primary" disabled={pay.pending} onClick={settle}>
              Thử lại an toàn cùng key cũ
            </button>
            <button disabled={!canConfirmDiscardPay || pay.pending} onClick={confirmDiscardPay}>
              Xác nhận bỏ giữ giao dịch
            </button>
          </div>
        </Modal>
      )}
      {s && (
        <div className="columns">
          <div>
            <section className="card">
              <div className="row">
                <h2>Thông tin phiên</h2>
                <span className={'badge ' + s.status}>{LABEL_VI.session[s.status]}</span>
              </div>
              <div className="summary">
                <div>
                  Giá trị gọi gốc<b>{money(all.reduce((v, i) => v + i.lineTotal, 0))}</b>
                </div>
                <div>
                  Đã phục vụ<b>{money(s.summary.servedTotal)}</b>
                </div>
              </div>
              <div className="row">
                Dòng món chờ <b>{pending}</b>
              </div>
              {!desk && open && (
                <Link className="primary wide" to={'/m/sessions/' + id + '/order'}>
                  ＋ {s.orders.length ? 'Gọi thêm' : 'Gọi món'}
                </Link>
              )}
            </section>
            <section className="card">
              <div className="row">
                <h2>Lịch sử gọi món</h2>
                <small>
                  {s.orders.length} lượt · {all.length} dòng
                </small>
              </div>
              {!all.length && <p>Chưa gọi món.</p>}
              {s.orders.map((o) => (
                <div key={o.id}>
                  <div className="row band">
                    <b>Lượt {o.roundNumber}</b>
                    {clock(o.createdAt)}
                  </div>
                  {o.note && <p>{o.note}</p>}
                  {o.items.map((i) => (
                    <div className="line" key={i.id}>
                      <div className="row">
                        <b>
                          {i.menuItemName} × {i.quantity}
                        </b>
                        <ItemBadge status={i.status} />
                      </div>
                      <small>
                        {i.quantity} × {money(i.unitPrice)} = {money(i.lineTotal)}
                      </small>
                      {i.note && <small>{i.note}</small>}
                      {['CANCELLED', 'REJECTED'].includes(i.status) && (
                        <small className="invalid">
                          Không tính tiền {i.rejectReason && ' · ' + i.rejectReason}
                        </small>
                      )}
                      {!desk && open && (i.status === 'NEW' || i.status === 'READY') && (
                        <button
                          className={i.status === 'READY' ? 'primary wide' : 'danger wide'}
                          disabled={frozen}
                          onClick={() => begin({ kind: i.status === 'NEW' ? 'cancel' : 'serve', item: i })}
                        >
                          {i.status === 'NEW' ? 'Hủy món' : 'Xác nhận đã phục vụ'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </section>
          </div>
          <aside>
            <section className="card">
              {desk ? (
                receipt
              ) : (
                <button
                  className="wide"
                  onClick={() => {
                    show(true);
                    bill.refresh();
                  }}
                >
                  Xem phiếu tính tiền
                </button>
              )}
              {closed ? (
                <div className="success">
                  Phiên đã đóng · Chỉ xem
                  {s.payment ? (
                    <>
                      <b className="block">Đã thu {money(s.payment.totalAmount)}</b>
                      {LABEL_VI.paymentMethod[s.payment.method]} · {clock(s.payment.paidAt)} · #
                      {s.payment.id}
                    </>
                  ) : (
                    <b className="block">Không phát sinh thanh toán</b>
                  )}
                </div>
              ) : open ? (
                <>
                  {!!pending && !desk && (
                    <p className="notice">Còn món chờ. Hãy xử lý xong trước khi đóng bàn.</p>
                  )}
                  <button
                    className="primary wide"
                    disabled={frozen || !canRequest}
                    onClick={() => begin({ kind: 'request' })}
                  >
                    Yêu cầu thanh toán
                  </button>
                  <button
                    className="wide"
                    disabled={frozen || !canClose}
                    onClick={() => begin({ kind: 'close' })}
                  >
                    Đóng phiên không thanh toán
                  </button>
                </>
              ) : desk ? (
                <>
                  <label>
                    Phương thức thanh toán
                    <select
                      disabled={frozen || !canPay}
                      value={pay.unresolved?.payload.method ?? method}
                      onChange={(e) => choose(e.target.value as PaymentMethod)}
                    >
                      <option value="CASH">Tiền mặt</option>
                      <option value="TRANSFER">Chuyển khoản</option>
                    </select>
                  </label>
                  <button
                    className="primary wide"
                    disabled={frozen || !canPay}
                    onClick={() => begin({ kind: 'pay' })}
                  >
                    Xác nhận thanh toán
                  </button>
                </>
              ) : (
                <p className="notice">Đã yêu cầu thanh toán. Chờ quản lý xác nhận thu tiền.</p>
              )}
            </section>
          </aside>
        </div>
      )}
      {view && (
        <Modal title="Xem bill" close={() => show(false)}>
          {receipt}
        </Modal>
      )}
      {intent && (
        <Modal title={titles[intent.kind]} close={() => ask(undefined)} busy={w.busy || pay.pending}>
          <p>
            {s?.table.code} · Phiên #{id}
          </p>
          {'item' in intent ? (
            <p>
              {intent.item.menuItemName} × {intent.item.quantity} · Toàn bộ số lượng
            </p>
          ) : intent.kind === 'pay' ? (
            <>
              <div className="row total">
                {LABEL_VI.paymentMethod[method]} <b>{money(b?.grandTotal ?? 0)}</b>
              </div>
              <p>Xác nhận đã nhận đủ tiền và đóng bàn?</p>
            </>
          ) : (
            <p>
              {intent.kind === 'request'
                ? 'Sau khi yêu cầu thanh toán, bàn không thể gọi thêm món.'
                : 'Đóng bàn và giữ lịch sử. Không tạo giao dịch thanh toán.'}
            </p>
          )}
          {!allowed && <p className="notice">Trạng thái đã thay đổi. Vui lòng kiểm tra lại.</p>}
          <ErrorBox error={w.error} />
          <div className="actions">
            <button disabled={w.busy || pay.pending} onClick={() => ask(undefined)}>
              Quay lại
            </button>
            <button disabled={frozen || !allowed} className="primary" onClick={submit}>
              {w.busy || pay.pending ? 'Đang gửi…' : intent.kind === 'pay' ? 'Đã thu tiền' : 'Xác nhận'}
            </button>
          </div>
        </Modal>
      )}
    </Frame>
  );
}
