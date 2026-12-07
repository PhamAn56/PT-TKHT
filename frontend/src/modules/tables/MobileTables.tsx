import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, usePolling } from '../../shared/api';
import { ErrorBox, TableBadge, TopBar } from '../../shared/components/common';

/** /m/tables · UC-01 · API-01 + API-02 */
export function MobileTables() {
  const nav = useNavigate();
  const { data: tables, error, refresh } = usePolling((signal) => api.listTables({ signal }));
  const [actionError, setActionError] = useState<unknown>(null);

  const open = async (tableId: number, code: string) => {
    const raw = prompt(`Mở bàn ${code} — số khách?`, '1');
    if (!raw) return;
    try {
      const s = await api.openSession(tableId, { guestCount: Number(raw) });
      nav(`/m/sessions/${s.id}/order`);
    } catch (e) {
      setActionError(e);
      refresh(); // SESSION_ALREADY_ACTIVE → tải lại sơ đồ ngay
    }
  };

  return (
    <div className="page mobile">
      <TopBar title="Sơ đồ bàn" />
      <ErrorBox error={error ?? actionError} />
      <div className="grid">
        {tables?.map((t) => (
          <div
            key={t.id}
            className={`card ${t.displayStatus}`}
            onClick={() =>
              t.activeSession ? nav(`/m/sessions/${t.activeSession.id}`) : open(t.id, t.code)
            }
          >
            <b>{t.code}</b> <TableBadge status={t.displayStatus} />
            <div className="muted">
              {t.location} · {t.capacity} chỗ
            </div>
            {t.activeSession && t.activeSession.readyItemCount > 0 && (
              <div className="muted">🔔 {t.activeSession.readyItemCount} món sẵn sàng</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
