import { Navigate, Outlet } from "react-router";
import { hasValidSession } from "../utils/auth";
import { currentRole, homePathFor } from "../constants/roles";

export default function ProtectedAuth() {
  // Kalau sudah login (dan token masih berlaku), langsung ke halaman awal role-nya
  if (hasValidSession()) {
    return <Navigate to={homePathFor(currentRole())} replace />;
  }

  return <Outlet />;
}