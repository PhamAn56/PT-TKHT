import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, formatVND, useIdempotentAction, usePolling } from '../../shared/api';
import { LABEL_VI, type PaymentMethod } from '../../shared/contract';
import { ErrorBox, ItemBadge, TopBar } from '../../shared/components/common';

/** /admin/sessions/:id · UC-06, UC-07 · API-05, API-08, API-09, API-10 (Idempotency-Key), API-11 */
export function AdminSession() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const session = usePolling((signal) => api.getSession(id, { signal }), [id]);
  const bill = usePolling((signal) => api.getBill(id, { signal }), [id]);
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [actionError, setActionError] = useState<unknown>(null);
  // C02: phương thức được chụp lúc bấm; retry sau timeout dùng đúng key + phương thức cũ
  const pay = useIdempotentAction((key: string, body: { method: PaymentMethod }) => api.pay(id, body, key));

  const s = session.data;
  const b = bill.data;
  if (!s || !b) return <div className="page"><ErrorBox error={session.error ?? bill.error} />Đang tải…</div>;

  const refreshAll = () => {
    session.refresh();
    bill.refresh();
  };

  return (
    <div className="page">
      <TopBar title={`Bàn ${b.tableCode} · ${LABEL_VI.session[s.status]}`} back="/admin/tables" />
      <ErrorBox error={actionError ?? pay.error} />
      <div className="card">
        {b.lines.map((l) => (
          <div key={l.orderItemId} className="row">
            <span>
              {l.menuItemName} × {l.quantity} <span className="muted">@ {formatVND(l.unitPrice)}</span>
            </span>
            <span style={{ display: 'flex', gap: 8 }}>
              <ItemBadge status={l.status} />
              <b>{formatVND(l.lineTotal)}</b>
            </span>
          </div>
        ))}
        <div className="row">
          <span>Tổng cộng (giảm giá 0 · VAT 0)</span>
          <span className="total">{formatVND(b.grandTotal)}</span>
        </div>
        {b.blockingItemCount > 0 && (
          <div className="error">Còn {b.blockingItemCount} món chưa phục vụ — chưa thể thanh toán (DEC-07)</div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        {s.status === 'OPEN' && (
          <button
            disabled={!s.summary.canRequestBill}
            title={
              s.summary.pendingItemCount
                ? `Còn ${s.summary.pendingItemCount} món chưa xong`
                : !s.summary.canRequestBill
                  ? 'Chưa có món đã phục vụ (SERVED)'
                  : ''
            }
            onClick={async () => {
              setActionError(null);
              try { await api.requestBill(id); } catch (e) { setActionError(e); }
              refreshAll();
            }}
          >
            Chuyển sang chờ thanh toán
          </button>
        )}
        {s.status === 'BILL_REQUESTED' && (
          <>
            <select
              value={pay.unresolved?.payload.method ?? method}
              disabled={!!pay.unresolved}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            >
              <option value="CASH">{LABEL_VI.paymentMethod.CASH}</option>
              <option value="TRANSFER">{LABEL_VI.paymentMethod.TRANSFER}</option>
            </select>
            <button
              className="primary"
              disabled={pay.pending || b.blockingItemCount > 0}
              onClick={async () => {
                const r = await pay.run({ method });
                if (r) nav('/admin/tables');
              }}
            >
              {pay.unresolved ? 'Thử lại xác nhận thu tiền' : `Xác nhận đã thu ${formatVND(b.grandTotal)} & đóng bàn`}
            </button>
          </>
        )}
        {s.summary.canCloseEmpty && (
          <button
            onClick={async () => {
              try { await api.closeEmpty(id); nav('/admin/tables'); } catch (e) { setActionError(e); }
            }}
          >
            Đóng phiên không thanh toán
          </button>
        )}
        {s.payment && (
          <span className="muted">
            Đã thu {formatVND(s.payment.totalAmount)} · {LABEL_VI.paymentMethod[s.payment.method]}
          </span>
        )}
      </div>
    </div>
  );
}
