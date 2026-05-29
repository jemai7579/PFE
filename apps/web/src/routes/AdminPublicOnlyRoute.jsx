import { Navigate, Outlet } from "react-router-dom";
import { useAdminAuth } from "../hooks/useAdminAuth";

export function AdminPublicOnlyRoute() {
  const { admin, isLoading } = useAdminAuth();

  if (isLoading) {
    return <div className="page-state">Loading...</div>;
  }

  if (admin?.role === "admin") {
    return <Navigate replace to="/admin/dashboard" />;
  }

  return <Outlet />;
}
