import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export function RoleRoute({ allowedRoles, redirectTo = "/app/dashboard" }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <div className="page-state">Loading your workspace...</div>;
  }

  if (!user) {
    return <Navigate replace to={redirectTo} />;
  }

  if (allowedRoles.includes("admin") && user.role !== "admin") {
    return <Navigate replace to={redirectTo} />;
  }

  if (allowedRoles.includes("photographer") && !user.features?.canUsePhotographerTools) {
    return <Navigate replace to="/app/account-type?type=photographer" />;
  }

  return <Outlet />;
}
