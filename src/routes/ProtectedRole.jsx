import { Navigate, Outlet } from "react-router";
import { hasValidSession } from "../utils/auth";
import { currentRole, homePathFor } from "../constants/roles";

/**
 * Hanya role yang ada di `allow` yang boleh membuka halaman di dalamnya.
 * Role lain diarahkan ke halaman awalnya sendiri (admin/staff → Dashboard, driver → /driver).
 */
export default function ProtectedRole({ allow }) {
  // Pesan "sesi berakhir" hanya muncul kalau sebelumnya memang sudah login
  const hadToken = !!localStorage.getItem("token");
  if (!hasValidSession()) {
    return <Navigate to={hadToken ? "/login?expired=1" : "/login"} replace />;
  }

  const role = currentRole();
  if (!allow.includes(role)) {
    return <Navigate to={homePathFor(role)} replace />;
  }

  return <Outlet />;
}
