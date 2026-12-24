import React from 'react';
import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Loader from './Loader';
import AuthProfileError from './AuthProfileError';

const AdminRoute = ({ children, ownerOnly = false }) => {
  const { isAuthenticated, user, loading, error } = useSelector(
    (state) => state.auth,
  );
  if (loading) return <Loader fullScreen />;
  if (isAuthenticated && !user) return <AuthProfileError message={error} />;
  const canAccessAdmin = ['admin', 'sales_admin'].includes(user?.role);
  const canAccessOwnerTools = user?.isMasterAdmin && user?.role === 'admin';
  return isAuthenticated &&
    canAccessAdmin &&
    (!ownerOnly || canAccessOwnerTools) ? (
    children
  ) : (
    <Navigate to="/" replace />
  );
};

export default AdminRoute;
