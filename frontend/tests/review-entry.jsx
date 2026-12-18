import { useState, useEffect } from 'react';
import { Modal, RefreshMenu } from './src/shared/components/common';
import { createRoot } from 'react-dom/client';
import { App } from './src/App';
import { MockServer } from './src/mock/mockServer';
import { SEED_MENU } from './src/mock/seed';
import { setCurrentAccount, setTransport, ApiError } from './src/shared/api';
import { saveDraft, loadDraft } from './src/shared/api/hooks';
const mode = document.body.dataset.mode;
const db = new MockServer();
const name = 'bh.review.' + mode;
const restored = location.hash === '#/reset-demo';
const tableHome = mode === 'Desktop' ? '/admin/tables' : '/m/tables';
let history = restored ? null : loadDraft(name);
if (!history || (!location.hash && history.length > 0)) {
  history = [];
  // Session numbers increase as tables are opened again. Clear only this tab's demo drafts.
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (/^bh\.(cart\.|intent\.(orders|payments)\/)\d+$/.test(key)) saveDraft(key, null);
    }
  } catch {
    // Without sessionStorage, reloading already clears in-memory drafts.
  }
  if (!restored) seedExampleOrders();
  saveDraft(name, history);
  const home = !restored && mode === 'Gio_hang' ? '/m/sessions/2/order' : tableHome;
  window.history.replaceState(null, '', '#' + home);
} else {
  history.forEach((r) => db.handle(r));
  if (!location.hash) window.history.replaceState(null, '', '#' + tableHome);
}

// New MockServer instances already include tables and menu, with no open sessions.
function seedExampleOrders() {
  let n = 0;
  function add(method, path, body, manager = false) {
    const request = {
      method,
      path: '/api/v1' + path,
      headers: { 'X-Role': manager ? 'MANAGER' : 'WAITER', 'Idempotency-Key': 'sample-' + ++n },
      body,
    };
    const res = db.handle(request);
    if (res.status >= 400) throw Error(JSON.stringify(res));
    history.push(request);
    return res.body.data;
  }
  function seed(t, guests, items, bill = false) {
    const { id } = add('POST', '/tables/' + t + '/dining-sessions', { guestCount: guests });
    if (items.length) {
      const o = add('POST', '/dining-sessions/' + id + '/orders', {
        items: items.map(([menuItemId, quantity, , note]) => ({ menuItemId, quantity, note })),
      });
      o.items.forEach((i, k) => {
        const goal = items[k][2];
        const steps =
          goal === 'REJECTED' || goal === 'CANCELLED'
            ? [goal]
            : ['PREPARING', 'READY', 'SERVED'].slice(0, goal);
        for (const status of steps)
          add(
            'PATCH',
            '/order-items/' + i.id + '/status',
            { status, ...(status === 'REJECTED' ? { rejectReason: 'Bếp đã hết nguyên liệu' } : {}) },
            !['SERVED', 'CANCELLED'].includes(status),
          );
      });
    }
    if (bill) add('POST', '/dining-sessions/' + id + '/bill-request');
  }
  seed(1, 4, [
    [1, 4, 0, 'Ít bọt'],
    [6, 1, 1],
    [5, 1, 0],
  ]);
  seed(2, 3, [
    [1, 3, 3],
    [7, 1, 2, 'Rán giòn'],
  ]);
  seed(
    3,
    4,
    [
      [1, 3, 3],
      [6, 1, 'REJECTED'],
      [11, 1, 'CANCELLED'],
    ],
    true,
  );
  seed(5, 2, [[13, 2, 3]]);
  seed(6, 3, [[7, 1, 'REJECTED']]);
  seed(8, 5, [
    [8, 2, 1],
    [11, 2, 2],
  ]);
  if (mode === 'Gio_hang')
    saveDraft('bh.cart.2', {
      lines: [
        { item: SEED_MENU[0], qty: 3, note: 'Ít bọt' },
        { item: SEED_MENU[5], qty: 1, note: 'Để riêng tương ớt' },
      ],
      note: 'Mang bia ra trước',
    });
}
setCurrentAccount(location.hash.startsWith('#/admin') ? 'manager-1' : 'waiter-1');
setTransport(async (method, path, headers, body) => {
  const r = { method, path, headers, body };
  await new Promise((resolve) => setTimeout(resolve, 150));
  if (TEST) {
    window.calls ??= [];
    window.calls.push(r);
    if (window.fault === 'race' && method === 'POST') {
      window.fault = '';
      db.handle({ ...r, body: { guestCount: 4 } });
    }
    if (window.fault === 'before' && method === 'POST') {
      window.fault = '';
      throw new ApiError(0, 'NETWORK_ERROR', 'Mất kết nối trước khi ghi');
    }
    if (window.fault === 'offline') throw new ApiError(0, 'NETWORK_ERROR', 'Mất kết nối');
  }
  const res = db.handle(r);
  if (method !== 'GET' && res.status < 400) {
    history.push(r);
    saveDraft(name, history);
  }
  if (TEST) {
    if (window.fault === 'deny' && res.body.data?.summary)
      res.body.data.summary = { ...res.body.data.summary, canRequestBill: false, canCloseEmpty: false };
    if (method === 'POST' && window.fault) {
      const f = window.fault;
      window.fault = '';
      if (f === 'lost') throw new ApiError(0, 'NETWORK_ERROR', 'Mất kết nối');
      if (f === 'invalid') return { status: 201, body: { data: {} } };
      if (f === 'server') return { status: 503, body: null };
    }
  }
  return res;
});
function Review() {
  const [refresh, choose] = useState(null);
  const [message, announce] = useState(restored ? 'Tất cả bàn đã trống.' : '');
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => announce(''), 2200);
    return () => clearTimeout(timer);
  }, [message]);

  function restore() {
    // Restart the isolated mock, even when browser storage is disabled.
    window.history.replaceState(null, '', '#/reset-demo');
    location.reload();
  }
  return (
    <RefreshMenu.Provider value={(fn) => choose(() => fn)}>
      <App />
      {refresh && (
        <Modal title="Làm mới dữ liệu" close={() => choose(null)}>
          <p>Tải lại để xem dữ liệu mới nhất và giữ các thay đổi của bạn.</p>
          <button className="wide primary" onClick={() => { choose(null); refresh(); }}>
            Tải lại dữ liệu
          </button>
          <hr style={{border: 0, borderTop: '1px solid #dce6ef', margin: '20px 0 14px'}} />
          <b>Đặt lại toàn bộ bàn</b>
          <p>Thao tác này xóa mọi phiên, giỏ hàng, món chờ và hóa đơn trong bản chạy thử này. Sơ đồ bàn và thực đơn được giữ nguyên.</p>
          <button className="wide danger" onClick={restore}>Đưa tất cả bàn về trống</button>
        </Modal>
      )}
      {message && <div role="status" style={{
        position:'fixed', bottom:'20px', left:'50%', transform:'translateX(-50%)', zIndex:20,
        background:'#145735', color:'#fff', padding:'10px 16px', borderRadius:9,
        pointerEvents:'none', width:'max-content', maxWidth:'94vw',
      }}>{message}</div>}
    </RefreshMenu.Provider>
  );
}
createRoot(document.getElementById('root')).render(<Review />);
