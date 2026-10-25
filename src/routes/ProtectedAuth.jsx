import { Navigate, Outlet } from "react-router";
import { hasValidSession } from "../utils/auth";

export default function ProtectedAuth() {
  // Kalau sudah login (dan token masih berlaku), redirect ke dashboard bukan ke home
  if (hasValidSession()) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}