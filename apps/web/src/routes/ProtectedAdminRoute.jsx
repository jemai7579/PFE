import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAdminAuth } from "../hooks/useAdminAuth";

export function ProtectedAdminRoute() {
  const { admin, isAuthenticated, isLoading } = useAdminAuth();
  const location = useLocation();

  if (isLoading) {
    return <div className="page-state">Loading admin session...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate replace to={`/admin/login?redirect=${encodeURIComponent(location.pathname)}`} />;
  }

  if (admin?.role !== "admin") {
    return <Navigate replace to="/admin/login" />;
  }

  return <Outlet />;
}
