import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './styles.css';
import { AccountPicker } from './pages/AccountPicker';
import { MobileTables } from './pages/mobile/MobileTables';
import { MobileSession } from './pages/mobile/MobileSession';
import { MobileOrder } from './pages/mobile/MobileOrder';
import { AdminTables } from './pages/desktop/AdminTables';
import { AdminKitchen } from './pages/desktop/AdminKitchen';
import { AdminSession } from './pages/desktop/AdminSession';

/**
 * 6 màn hình theo hợp đồng mục 5.1 — bản khung chạy được (TV3).
 * TV2 thay phần giao diện, GIỮ NGUYÊN cách gọi `api.*` và route.
 */
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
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
    </BrowserRouter>
  </React.StrictMode>,
);
