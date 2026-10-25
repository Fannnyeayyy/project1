import { Navigate, Outlet } from "react-router";
import { hasValidSession } from "../utils/auth";

export default function ProtectedUser() {
  // Pesan "sesi berakhir" hanya muncul kalau sebelumnya memang sudah login
  const hadToken = !!localStorage.getItem("token");
  if (!hasValidSession()) {
    return <Navigate to={hadToken ? "/login?expired=1" : "/login"} replace />;
  }

  return <Outlet />;
}