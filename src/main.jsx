import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { BrowserRouter, Route, Routes, Navigate } from "react-router";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Detail from "./pages/Detail.jsx";
import UserPage from "./pages/User.jsx";
import MasterTable from "./pages/MasterTable.jsx";
import ActivityLog from "./pages/ActivityLog.jsx";
import Home from "./pages/Home.jsx";
import Driver from "./pages/Driver.jsx";
import ProtectedRole from "./routes/ProtectedRole.jsx";
import OrderTracking from "./pages/OrderTracking.jsx";
import ProtectedAuth from "./routes/ProtectedAuth.jsx";
import NotFound from "./pages/NotFound.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        {/* Landing page — public */}
        <Route path="/" element={<Home />} />

        {/* Login — hanya kalau belum login */}
        <Route element={<ProtectedAuth />}>
          <Route path="/login" element={<Login />} />
        </Route>

        {/* Admin & staff (staff hanya bisa melihat, tanpa Add / Edit / Delete) */}
        <Route element={<ProtectedRole allow={["admin", "staff"]} />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/detail" element={<Navigate to="/detail/key-account/indomaret" replace />} />
          <Route path="/detail/key-account" element={<Navigate to="/detail/key-account/indomaret" replace />} />
          {/* key beda per account supaya state (filter, tab aktif) direset saat pindah halaman */}
          <Route path="/detail/key-account/indomaret" element={<Detail key="indomaret" account="indomaret" />} />
          <Route path="/detail/key-account/alfamart" element={<Detail key="alfamart" account="alfamart" />} />
          {/* Modern Trade & General Trade memakai halaman yang sama dengan Key Account */}
          <Route path="/detail/modern-trade" element={<Detail key="mt" account="mt" />} />
          <Route path="/detail/general-trade" element={<Detail key="gt" account="gt" />} />
          <Route path="/order-tracking" element={<OrderTracking />} />
        </Route>

        {/* Admin only routes */}
        <Route element={<ProtectedRole allow={["admin"]} />}>
          <Route path="/user" element={<UserPage />} />
          <Route path="/master-table" element={<MasterTable />} />
          <Route path="/activity-log" element={<ActivityLog />} />
        </Route>

        {/* Driver: tampilan sendiri */}
        <Route element={<ProtectedRole allow={["driver"]} />}>
          <Route path="/driver" element={<Driver />} />
        </Route>

        {/* 404 */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);