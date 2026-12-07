import { useState } from 'react';
import { api, usePolling } from '../../shared/api';
import { LABEL_VI, nextStatusesFor, type OrderItemStatus } from '../../shared/contract';
import { ErrorBox, TopBar } from '../../shared/components/common';

const BTN: Partial<Record<OrderItemStatus, string>> = {
  PREPARING: 'Nhận làm',
  READY: 'Xong',
  REJECTED: 'Hết món',
};

/** /admin/kitchen · UC-04 · API-06 + API-07 (PREPARING/READY/REJECTED) — Quản lý mô phỏng bếp/quầy */
export function AdminKitchen() {
  const { data: items, error, refresh } = usePolling((signal) => api.listKitchenItems(undefined, { signal }));
  const [actionError, setActionError] = useState<unknown>(null);

  const change = async (itemId: number, to: OrderItemStatus) => {
    setActionError(null);
    let rejectReason: string | undefined;
    if (to === 'REJECTED') {
      rejectReason = prompt('Lý do hết món?', 'Hết nguyên liệu') ?? undefined;
      if (!rejectReason) return;
    }
    try {
      await api.updateItemStatus(itemId, { status: to, rejectReason });
    } catch (e) {
      setActionError(e);
    }
    refresh();
  };

  return (
    <div className="page">
      <TopBar title="Bếp / Quầy bia (mô phỏng)" back="/admin/tables" />
      <ErrorBox error={error ?? actionError} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
        {(['NEW', 'PREPARING', 'READY'] as const).map((col) => (
          <div key={col} className="card">
            <h3>{LABEL_VI.orderItem[col]}</h3>
            {items
              ?.filter((i) => i.status === col)
              .map((i) => (
                <div key={i.id} className="row">
                  <div>
                    <b>{i.tableCode}</b> · {i.menuItemName} × {i.quantity}
                    <div className="muted">
                      {LABEL_VI.category[i.category]} · lượt {i.roundNumber}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {nextStatusesFor(i.status, 'MANAGER').map((to) => (
                      <button key={to} onClick={() => change(i.id, to)}>
                        {BTN[to]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
