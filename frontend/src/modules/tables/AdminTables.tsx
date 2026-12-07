import { Link, useNavigate } from 'react-router-dom';
import { api, usePolling } from '../../shared/api';
import { ErrorBox, TableBadge, TopBar } from '../../shared/components/common';

/** /admin/tables · UC-01 (xem) · API-01 — Desktop KHÔNG mở bàn/tạo Order (DEC-06) */
export function AdminTables() {
  const nav = useNavigate();
  const { data: tables, error } = usePolling((signal) => api.listTables({ signal }));
  const billing = tables?.filter((t) => t.displayStatus === 'BILLING') ?? [];
  return (
    <div className="page">
      <TopBar title="Quản lý · Sơ đồ bàn" />
      <p>
        <Link to="/admin/kitchen">→ Bảng bếp / quầy bia (mô phỏng)</Link>
      </p>
      <ErrorBox error={error} />
      {billing.length > 0 && <div className="error">⚠ {billing.length} bàn đang chờ thanh toán</div>}
      <div className="grid">
        {tables?.map((t) => (
          <div
            key={t.id}
            className={`card ${t.displayStatus}`}
            onClick={() => t.activeSession && nav(`/admin/sessions/${t.activeSession.id}`)}
          >
            <b>{t.code}</b> <TableBadge status={t.displayStatus} />
            <div className="muted">{t.location}</div>
            {t.activeSession && (
              <div className="muted">
                {t.activeSession.guestCount} khách · {t.activeSession.pendingItemCount} món đang chờ
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
