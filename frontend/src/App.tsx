import { getCurrentAccount } from './shared/api';
import { BrowserRouter, useLocation, Navigate, Route, Routes } from 'react-router-dom';
import { AdminSession } from './modules/billing/AdminSession';
import { MobileOrder } from './modules/ordering/MobileOrder';
import { AdminKitchen } from './modules/service/AdminKitchen';
import { AdminTables } from './modules/tables/AdminTables';
import { MobileSession } from './modules/tables/MobileSession';
import { MobileTables } from './modules/tables/MobileTables';
import { AccountPicker } from './shared/AccountPicker';

/**
 * 6 màn hình nghiệp vụ chính theo CONTRACT.md (3 Mobile /m + 3 Desktop /admin)
 * và trang chọn tài khoản demo (TECH-05).
 */
export function App() {
  return (
    <BrowserRouter>
      <RoleRoutes />
    </BrowserRouter>
  );
}
function RoleRoutes() {
  const path = useLocation().pathname;
  const acc = getCurrentAccount();
  if (
    (path.startsWith('/admin/') && acc?.role !== 'MANAGER') ||
    (path.startsWith('/m/') && acc?.role !== 'WAITER')
  )
    return <Navigate to="/" replace />;

  return (
    <Routes>
      <Route path="/" element={<AccountPicker />} />
      <Route path="/m" element={<Navigate to="/m/tables" replace />} />
      <Route path="/m/tables" element={<MobileTables />} />
      <Route path="/m/sessions/:id" element={<MobileSession />} />
      <Route path="/m/sessions/:id/order" element={<MobileOrder />} />
      <Route path="/admin" element={<Navigate to="/admin/tables" replace />} />
      <Route path="/admin/tables" element={<AdminTables />} />
      <Route path="/admin/kitchen" element={<AdminKitchen />} />
      <Route path="/admin/sessions/:id" element={<AdminSession />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
