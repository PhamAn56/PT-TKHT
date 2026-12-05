import { useNavigate } from 'react-router-dom';
import { DEMO_ACCOUNTS, getCurrentAccount, setCurrentAccount } from '../api';

/** TECH-05: chọn tài khoản demo → quyết định header X-Role */
export function AccountPicker() {
  const nav = useNavigate();
  const current = getCurrentAccount();
  return (
    <div className="page mobile">
      <header className="bar">
        <h1>Chọn tài khoản demo</h1>
      </header>
      {DEMO_ACCOUNTS.map((a) => (
        <div key={a.id} className="card row" style={{ marginBottom: 8 }}>
          <div>
            <b>{a.name}</b>
            <div className="muted">{a.role === 'WAITER' ? 'Mobile /m — Chạy bàn' : 'Desktop /admin — Quản lý'}</div>
          </div>
          <button
            className={current?.id === a.id ? 'primary' : ''}
            onClick={() => {
              setCurrentAccount(a.id);
              nav(a.home);
            }}
          >
            Vào
          </button>
        </div>
      ))}
    </div>
  );
}
