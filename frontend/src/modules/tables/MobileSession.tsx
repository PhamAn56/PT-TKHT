import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, formatVND, usePolling } from '../../shared/api';
import { LABEL_VI, nextStatusesFor } from '../../shared/contract';
import { ErrorBox, ItemBadge, TopBar } from '../../shared/components/common';

/** /m/sessions/:id · UC-03, UC-05, UC-06 · API-05, API-07 (SERVED/CANCELLED), API-08, API-11 */
export function MobileSession() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const { data: s, error, refresh } = usePolling((signal) => api.getSession(id, { signal }), [id]);
  const [actionError, setActionError] = useState<unknown>(null);
  const act = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
    } catch (e) {
      setActionError(e);
    }
    refresh();
  };

  if (!s) return <div className="page mobile"><ErrorBox error={error} />Đang tải…</div>;
  return (
    <div className="page mobile">
      <TopBar title={`Bàn ${s.table.code} · ${LABEL_VI.session[s.status]}`} back="/m/tables" />
      <ErrorBox error={error ?? actionError} />
      {s.orders.map((o) => (
        <section key={o.id}>
          <h3>{o.roundNumber === 1 ? 'Gọi lần đầu' : `Gọi thêm lần ${o.roundNumber - 1}`}</h3>
          {o.items.map((it) => (
            <div key={it.id} className="row">
              <div>
                {it.menuItemName} × {it.quantity}
                <div className="muted">
                  {formatVND(it.lineTotal)} {it.rejectReason && `· ${it.rejectReason}`}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <ItemBadge status={it.status} />
                {s.status === 'OPEN' &&
                  nextStatusesFor(it.status, 'WAITER').map((to) => (
                    <button
                      key={to}
                      className={to === 'SERVED' ? 'primary' : ''}
                      onClick={() => act(() => api.updateItemStatus(it.id, { status: to }))}
                    >
                      {to === 'SERVED' ? 'Đã mang' : 'Hủy'}
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </section>
      ))}
      <div className="row">
        <span>Tạm tính (món đã phục vụ)</span>
        <span className="total">{formatVND(s.summary.servedTotal)}</span>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        {s.status === 'OPEN' && <Link to={`/m/sessions/${id}/order`}><button>+ Gọi thêm</button></Link>}
        {s.status === 'OPEN' && (
          <button
            className="primary"
            disabled={!s.summary.canRequestBill}
            title={
              s.summary.pendingItemCount
                ? `Còn ${s.summary.pendingItemCount} món chưa xong`
                : !s.summary.canRequestBill
                  ? 'Chưa có món đã phục vụ (SERVED)'
                  : ''
            }
            onClick={() => act(() => api.requestBill(id))}
          >
            Yêu cầu thanh toán
          </button>
        )}
        {s.summary.canCloseEmpty && (
          <button onClick={() => act(async () => { await api.closeEmpty(id); nav('/m/tables'); })}>
            Đóng phiên không thanh toán
          </button>
        )}
      </div>
    </div>
  );
}
