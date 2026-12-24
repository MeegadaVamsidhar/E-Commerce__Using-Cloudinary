import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Loader from './Loader';
import AuthProfileError from './AuthProfileError';

const SellerRoute = ({ children }) => {
  const { isAuthenticated, loading, user, error } = useSelector(
    (state) => state.auth,
  );
  const location = useLocation();

  if (loading) return <Loader fullScreen />;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!user) return <AuthProfileError message={error} />;

  // Check if user has seller status
  if (!user?.isSeller) {
    return <Navigate to="/become-seller" state={{ from: location }} replace />;
  }

  return children;
};

export default SellerRoute;
