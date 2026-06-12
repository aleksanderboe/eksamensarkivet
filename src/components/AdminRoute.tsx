import { Navigate, Outlet, useLocation } from "react-router-dom";
import PageLoader from "./PageLoader";
import { useAuth } from "../contexts/AuthContext";

export default function AdminRoute() {
  const { session, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="Checking access..." />;

  if (!session || !isAdmin) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  return <Outlet />;
}
