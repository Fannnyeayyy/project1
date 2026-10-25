import { Navigate, Outlet } from "react-router";
import { hasValidSession } from "../utils/auth";

export default function ProtectedAdmin() {
  // Pesan "sesi berakhir" hanya muncul kalau sebelumnya memang sudah login
  const hadToken = !!localStorage.getItem("token");
  if (!hasValidSession()) {
    return <Navigate to={hadToken ? "/login?expired=1" : "/login"} replace />;
  }

  const admin =
    (JSON.parse(localStorage.getItem("user"))?.role || "").toLowerCase() === "admin";
  if (!admin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}