import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError, usePolling } from '../../shared/api';
import { LABEL_VI, TABLE_DISPLAY_STATUSES } from '../../shared/contract';
import type { TableDto } from '../../shared/dto';
import { clock, Frame, Icon, Modal, Loading, ErrorBox, useWrite } from '../../shared/components/common';

export function Tables({ desk = false }: { desk?: boolean }) {
  const q = usePolling((signal) => api.listTables({ signal })),
    write = useWrite(),
    nav = useNavigate();
  const [area, setArea] = useState(''),
    [status, setStatus] = useState(''),
    [term, setTerm] = useState('');
  const [chosen, choose] = useState<TableDto>(),
    [guests, count] = useState('1'),
    [note, setNote] = useState(''),
    [conflict, setConflict] = useState(false);
  const all = q.data || [],
    areas = Array.from(new Set(all.map((t) => t.location)));
  const rows = all.filter(
    (t) =>
      (!area || area === t.location) &&
      (!status || t.displayStatus === status) &&
      t.code.toLowerCase().includes(term.trim().toLowerCase()),
  );
  const current = all.find((t) => t.id === chosen?.id)?.activeSession;
  const valid = /^[0-9]+$/.test(guests) && +guests >= 1 && +guests <= 50;
  const go = (id: number) => nav((desk ? '/admin' : '/m') + '/sessions/' + id);
  function open() {
    if (!chosen || !valid || note.trim().length > 200 || desk || conflict || current) return;
    write.run(async () => {
      try {
        const s = await api.openSession(chosen.id, {
          guestCount: +guests,
          ...(note.trim() && { note: note.trim() }),
        });
        go(s.id);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'SESSION_ALREADY_ACTIVE') {
          setConflict(true);
          await q.refresh();
          return;
        }
        await q.refresh();
        throw e;
      }
    });
  }
  return (
    <Frame desk={desk} tab={0} title="Sơ đồ bàn" refresh={q.refresh}>
      <ErrorBox error={q.error} retry={q.refresh} />
      {q.loading && <Loading />}
      {q.data && (
        <>
          <div className="stats">
            {[null, ...TABLE_DISPLAY_STATUSES].map((s) => (
              <button key={s || 'all'} className={'stat ' + (s || '')} onClick={() => setStatus(s || '')}>
                {s ? LABEL_VI.table[s] : 'Tổng số bàn'}
                <b>{s ? all.filter((t) => t.displayStatus === s).length : all.length}</b>
              </button>
            ))}
          </div>
          <div className="filters">
            <select aria-label="Khu vực" value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">Tất cả khu vực</option>
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            <select aria-label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Tất cả trạng thái</option>
              {TABLE_DISPLAY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {LABEL_VI.table[s]}
                </option>
              ))}
            </select>
            <input
              type="search"
              value={term}
              placeholder="Tìm mã bàn…"
              onChange={(e) => setTerm(e.target.value)}
            />
          </div>
          {!rows.length && <p className="card">Không có bàn phù hợp.</p>}
          {areas.map((a) => {
            const group = rows.filter((t) => t.location === a);
            return (
              group.length > 0 && (
                <section key={a}>
                  <h2>
                    {a} <small>{group.length} bàn</small>
                  </h2>
                  <div className="tables">
                    {group.map((t) => {
                      const s = t.activeSession;
                      return (
                        <button
                          key={t.id}
                          data-table={t.code}
                          className={'card table ' + t.displayStatus}
                          disabled={!s && (desk || t.displayStatus !== 'AVAILABLE')}
                          onClick={() => {
                            if (s) return go(s.id);
                            write.clear();
                            count('1');
                            setNote('');
                            setConflict(false);
                            choose(t);
                          }}
                        >
                          <span className="row">
                            <b>{t.code}</b>
                            <span className={'badge ' + t.displayStatus}>
                              {LABEL_VI.table[t.displayStatus]}
                            </span>
                          </span>
                          <small>
                            <Icon name="people" /> {t.capacity} chỗ{s && ' · ' + s.guestCount + ' khách'}
                          </small>
                          <span className="row">
                            {s ? (
                              <>
                                <span>Phiên #{s.id}</span>
                                {clock(s.openedAt)}
                              </>
                            ) : (
                              <>Chưa có phiên</>
                            )}
                          </span>
                          <span className="row foot">
                            {s ? (
                              <>
                                <span>
                                  {s.readyItemCount
                                    ? s.readyItemCount + ' sẵn sàng'
                                    : s.pendingItemCount
                                      ? s.pendingItemCount + ' dòng chờ'
                                      : s.status === 'BILL_REQUESTED'
                                        ? 'Chờ thu'
                                        : 'Đã cập nhật'}
                                </span>{' '}
                                Chi tiết ›
                              </>
                            ) : desk ? (
                              'Chưa có khách'
                            ) : (
                              '+ Mở bàn'
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )
            );
          })}
        </>
      )}
      {chosen && (
        <Modal title={'Mở bàn ' + chosen.code} close={() => choose(undefined)} busy={write.busy}>
          {conflict || current ? (
            <>
              <p role="alert" className="notice">
                {write.error
                  ? 'Bàn đã có phiên sau khi kiểm tra lại kết nối.'
                  : 'Bàn ' + chosen.code + ' vừa được người khác mở.'}{' '}
                Không tạo thêm phiên.
              </p>
              <ErrorBox error={q.error} />
              {current ? (
                <button className="primary wide" onClick={() => go(current.id)}>
                  Xem phiên #{current.id} · {current.guestCount} khách
                </button>
              ) : (
                <button className="wide" onClick={q.refresh}>
                  Cập nhật sơ đồ bàn
                </button>
              )}
            </>
          ) : (
            <>
              <small>
                {chosen.location} · {chosen.capacity} chỗ
              </small>
              <label>
                Số khách
                <input
                  autoFocus
                  type="text"
                  inputMode="numeric"
                  value={guests}
                  disabled={write.busy}
                  onChange={(e) => count(e.target.value)}
                />
              </label>
              <small className={valid ? '' : 'invalid'}>Nhập số nguyên từ 1 đến 50.</small>
              <label>
                Ghi chú{' '}
                <input
                  disabled={write.busy}
                  placeholder="Không bắt buộc"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              {note.trim().length > 200 && <small className="invalid">Tối đa 200 ký tự.</small>}
              <ErrorBox error={write.error} />
              <ErrorBox error={q.error} retry={q.refresh} />
              <div className="actions">
                <button disabled={write.busy} onClick={() => choose(undefined)}>
                  Hủy
                </button>
                <button
                  className="primary"
                  disabled={!valid || write.busy || note.trim().length > 200 || !!q.error}
                  onClick={open}
                >
                  {write.busy ? 'Đang mở…' : 'Xác nhận mở bàn'}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </Frame>
  );
}
