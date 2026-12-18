import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError, errorMessageVI, getCurrentAccount, usePolling } from '../api';
import type { OrderItemStatus } from '../contract';

const names = {
  NEW: 'Mới gọi',
  PREPARING: 'Đang làm',
  READY: 'Sẵn sàng',
  SERVED: 'Đã phục vụ',
  CANCELLED: 'Đã hủy',
  REJECTED: 'Hết món',
};
export function ItemBadge({ status }: { status: OrderItemStatus }) {
  return <span className={'badge ' + status}>{names[status]}</span>;
}
export function ErrorBox({ error, retry }: { error: unknown; retry?: () => void }) {
  if (!error) return null;
  return (
    <div role="alert" className="error">
      {error instanceof ApiError && error.status === 501
        ? 'Máy chủ chưa triển khai thao tác này.'
        : errorMessageVI(error)}{' '}
      {error instanceof ApiError && <small>{error.code}</small>}{' '}
      {retry && <button onClick={retry}>Thử lại</button>}
    </div>
  );
}
export const clock = (s: string) =>
  new Date(s).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
const paths = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  bill: 'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6M9 12h6M9 16h3',
  food: 'M2 19h20M4 16a8 8 0 0 1 16 0zM12 8V5m-1 0h2',
  refresh: 'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  people: 'M15 21v-2a6 5 0 0 0-12 0v2M9 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8M16 4a4 4 0 0 1 0 7M21 21v-2q0-4-4-5',
  cart: 'M2 3h3l3 12h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0M20 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Modal({
  title,
  children,
  close,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Đóng" disabled={busy} onClick={close}>
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Loading() {
  return (
    <section role="status" className="card">
      <b>Đang tải dữ liệu…</b>
      <div className="skeleton" />
    </section>
  );
}
function Choose({ desk, order, close }: { desk: boolean; order: boolean; close: () => void }) {
  const nav = useNavigate();
  const q = usePolling((signal) => api.listTables({ signal }));
  const rows = q.data?.filter((t) => t.activeSession && (!order || t.activeSession.status === 'OPEN'));
  return (
    <Modal title={order ? 'Chọn bàn gọi món' : 'Chọn phiên đang hoạt động'} close={close}>
      <ErrorBox error={q.error} retry={q.refresh} />
      {q.loading && <Loading />}
      {rows?.map((t) => (
        <button
          className="row wide"
          key={t.id}
          onClick={() => {
            close();
            nav((desk ? '/admin' : '/m') + '/sessions/' + t.activeSession!.id + (order ? '/order' : ''));
          }}
        >
          {t.code} · {t.activeSession!.guestCount} khách <span>Phiên #{t.activeSession!.id} ›</span>
        </button>
      ))}
      {rows?.length === 0 && <p>Chưa có bàn phù hợp.</p>}
    </Modal>
  );
}
// Only the standalone review entry provides a reset option.
export const RefreshMenu = createContext<((refresh: () => void) => void) | null>(null);

export function Frame({
  desk = false,
  tab,
  id,
  title,
  refresh,
  children,
  sub,
}: {
  desk?: boolean;
  tab: number;
  id?: number;
  title: string;
  refresh?: () => void;
  children: ReactNode;
  sub?: ReactNode;
}) {
  const openMenu = useContext(RefreshMenu);
  const [pick, setPick] = useState<number>();
  const base = desk ? '/admin' : '/m';
  const acc = getCurrentAccount();
  const tabs = desk
    ? ['Sơ đồ bàn', 'Bảng chế biến', 'Phiên & thanh toán']
    : ['Sơ đồ bàn', 'Chi tiết phiên', 'Gọi món'];
  const targets = desk
    ? ['/tables', '/kitchen', id ? '/sessions/' + id : null]
    : ['/tables', id ? '/sessions/' + id : null, id ? '/sessions/' + id + '/order' : null];
  const icons = desk ? (['grid', 'food', 'bill'] as const) : (['grid', 'bill', 'food'] as const);
  return (
    <div className={desk ? 'desk' : 'phone'}>
      <header className="bar">
        <div className="logo">BH</div>
        <div>
          <strong>Quản lý nhà hàng bia hơi</strong>
          <small>{desk ? 'Quản lý nhà hàng' : 'Nhân viên chạy bàn'}</small>
        </div>
        <Link to="/" aria-label="Đổi tài khoản">
          {acc?.name.split(' ').pop() || 'Đổi vai'} ⇄
        </Link>
      </header>
      <nav>
        {tabs.map((label, i) => {
          const content = (
            <>
              <Icon name={icons[i]} />
              {label}
            </>
          );
          return targets[i] ? (
            <Link key={i} aria-current={tab === i ? 'page' : undefined} to={base + targets[i]}>
              {content}
            </Link>
          ) : (
            <button key={i} onClick={() => setPick(i)}>
              {content}
            </button>
          );
        })}
      </nav>
      <main>
        <div className="row heading">
          <div>
            <h1>{title}</h1>
            {sub}
          </div>
          {refresh && (
            <button onClick={openMenu ? () => openMenu(refresh) : refresh} aria-label="Làm mới">
              <Icon name="refresh" />
              <span>Làm mới</span>
            </button>
          )}
        </div>
        {children}
      </main>
      {pick !== undefined && (
        <Choose desk={desk} order={!desk && pick === 2} close={() => setPick(undefined)} />
      )}
    </div>
  );
}
export function useWrite() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>();
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { run, busy, error, clear: () => setError(null) };
}
