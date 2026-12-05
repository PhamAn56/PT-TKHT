import { Link } from 'react-router-dom';
import { LABEL_VI, type OrderItemStatus, type TableDisplayStatus } from '../domain/contract';
import { ApiError, errorMessageVI, getCurrentAccount } from '../api';

export function ItemBadge({ status }: { status: OrderItemStatus }) {
  return <span className={`badge ${status}`}>{LABEL_VI.orderItem[status]}</span>;
}

export function TableBadge({ status }: { status: TableDisplayStatus }) {
  return <span className="badge">{LABEL_VI.table[status]}</span>;
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  const code = error instanceof ApiError ? ` (${error.code})` : '';
  return <div className="error">{errorMessageVI(error) + code}</div>;
}

export function TopBar({ title, back }: { title: string; back?: string }) {
  const acc = getCurrentAccount();
  return (
    <header className="bar">
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {back && <Link to={back}>‹</Link>}
        <h1>{title}</h1>
      </div>
      <Link to="/" className="muted">
        {acc ? acc.name : 'Chọn tài khoản'}
      </Link>
    </header>
  );
}
