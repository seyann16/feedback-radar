import React from "react";
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from "../stores/useAuthStore";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireWorkspace?: boolean;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireWorkspace = true
}) => {
  const { token } = useAuthStore();
  const { currentWorkspace } = useWorkspaceStore();
  const location = useLocation();

  console.log(currentWorkspace);

  // Check authentication
  if (!token) {
    // Redirect to login
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Check if workspace is required and selected
  if (requireWorkspace && !currentWorkspace) {
    // Redirect to workspace selection
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <>{children}</>
};

export default ProtectedRoute;
