import { useState } from 'react';
import { api, usePolling } from '../../shared/api';
import {
  Frame,
  clock,
  ItemBadge,
  Loading,
  ErrorBox,
  Modal,
  useWrite,
} from '../../shared/components/common';
import type { KitchenItemDto } from '../../shared/dto';
import { LABEL_VI } from '../../shared/contract';
export function AdminKitchen() {
  const q = usePolling((signal) => api.listKitchenItems(undefined, { signal })),
    w = useWrite();
  const [group, setGroup] = useState(''),
    [filter, setFilter] = useState(''),
    [reason, setReason] = useState(''),
    [chosen, choose] = useState<KitchenItemDto>();
  const all = q.data || [],
    rows = all.filter((i) => (!group || group === i.category) && (!filter || i.status === filter));
  const valid = reason.trim().length > 0 && reason.trim().length <= 200;
  const stillActive = all.some((i) => i.id === chosen?.id && ['NEW', 'PREPARING'].includes(i.status));
  function update(i: KitchenItemDto, status: 'REJECTED' | 'READY' | 'PREPARING') {
    if (status === 'REJECTED' && (!valid || !stillActive)) return;
    w.run(async () => {
      try {
        await api.updateItemStatus(i.id, {
          status,
          ...(status === 'REJECTED' && { rejectReason: reason.trim() }),
        });
        choose(undefined);
      } finally {
        await q.refresh();
      }
    });
  }
  return (
    <Frame desk tab={1} title="Bảng chế biến" refresh={q.refresh}>
      <ErrorBox error={q.error} retry={q.refresh} />
      {!chosen && <ErrorBox error={w.error} />}
      {q.loading ? (
        <Loading />
      ) : (
        <>
          <div className="row wrap">
            <div className="tabs">
              {Object.entries({
                '': 'Tất cả',
                NEW: 'Mới gọi',
                PREPARING: 'Đang làm',
                READY: 'Sẵn sàng',
              }).map(([s, n]) => (
                <button key={s} aria-pressed={s === filter} onClick={() => setFilter(s)}>
                  {n} · {all.filter((i) => !s || i.status === s).length}
                </button>
              ))}
            </div>
            <select value={group} aria-label="Nhóm món" onChange={(e) => setGroup(e.target.value)}>
              <option value="">Tất cả nhóm món</option>
              {Object.entries(LABEL_VI.category).map(([s, n]) => (
                <option key={s} value={s}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          {q.data && (
            <div className="kitchen">
              {(['NEW', 'PREPARING', 'READY'] as const).map(status => {
                if (filter && filter !== status) return null;
                const column = rows.filter(item => item.status === status);
                return (
                  <section className="card" key={status}>
                    <h2>{LABEL_VI.orderItem[status]} · {column.length}</h2>
                    {column.map((i) => (
                      <div key={i.id} data-item={i.id} className="kitchen-item line">
                        <div>
                          <b>{i.tableCode}</b>
                          <small>Lượt {i.roundNumber}</small>
                        </div>
                        <div>
                          <b>
                            {i.menuItemName} × {i.quantity}
                          </b>
                          <small>{i.note || LABEL_VI.category[i.category]}</small>
                        </div>
                        <span>{clock(i.orderedAt)}</span>
                        <div>
                          <ItemBadge status={i.status} />
                        </div>
                        {i.status === 'READY' ? (
                          <small>Chờ nhân viên mang ra</small>
                        ) : (
                          <div className="actions">
                            <button
                              className="primary"
                              disabled={w.busy || !!q.error}
                              onClick={() => update(i, i.status === 'NEW' ? 'PREPARING' : 'READY')}
                            >
                              {i.status === 'NEW' ? 'Bắt đầu' : 'Hoàn tất'}
                            </button>
                            <button
                              className="danger"
                              disabled={w.busy || !!q.error}
                              onClick={() => {
                                w.clear();
                                choose(i);
                                setReason('');
                              }}
                            >
                              Báo hết
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                    {!column.length && <p>Không có món trong nhóm này.</p>}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
      {chosen && (
        <Modal title="Báo hết món" close={() => choose(undefined)} busy={w.busy}>
          <p>
            {chosen.tableCode} · {chosen.menuItemName} × {chosen.quantity}
          </p>
          <label>
            Lý do bắt buộc
            <textarea
              autoFocus
              disabled={w.busy}
              placeholder="Ví dụ, hết nguyên liệu"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <small className={!valid ? 'invalid' : ''}>
            Nhập từ 1 đến 200 ký tự sau khi bỏ khoảng trắng đầu và cuối.
          </small>
          {!stillActive && <p className="notice">Món đã đổi trạng thái.</p>}
          <ErrorBox error={w.error} />
          <div className="actions">
            <button disabled={w.busy} onClick={() => choose(undefined)}>
              Quay lại
            </button>
            <button
              className="red"
              disabled={w.busy || !valid || !stillActive || !!q.error}
              onClick={() => update(chosen, 'REJECTED')}
            >
              Xác nhận báo hết
            </button>
          </div>
        </Modal>
      )}
    </Frame>
  );
}
