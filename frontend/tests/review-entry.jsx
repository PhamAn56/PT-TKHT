import { createRoot } from 'react-dom/client';
import { App } from './src/App';
import { MockServer } from './src/mock/mockServer';
import { SEED_MENU } from './src/mock/seed';
import { setCurrentAccount, setTransport, ApiError } from './src/shared/api';
import { saveDraft, loadDraft } from './src/shared/api/hooks';
const mode = document.body.dataset.mode;
const db = new MockServer();
const name = 'bh.review.' + mode;
let history = loadDraft(name);
if (!history || !location.hash) {
  history = [];
  for (let i = 1; i <= 9; i++) {
    saveDraft('bh.cart.' + i, null);
    for (const a of ['orders', 'payments']) saveDraft('bh.intent.' + a + '/' + i, null);
  }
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
  saveDraft(name, history);
  if (mode === 'Gio_hang')
    saveDraft('bh.cart.2', {
      lines: [
        { item: SEED_MENU[0], qty: 3, note: 'Ít bọt' },
        { item: SEED_MENU[5], qty: 1, note: 'Để riêng tương ớt' },
      ],
      note: 'Mang bia ra trước',
    });
  location.hash =
    mode === 'Gio_hang' ? '/m/sessions/2/order' : mode === 'Desktop' ? '/admin/tables' : '/m/tables';
} else history.forEach((r) => db.handle(r));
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
createRoot(document.getElementById('root')).render(<App />);
