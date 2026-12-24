import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Loader from './Loader';
import AuthProfileError from './AuthProfileError';

const PrivateRoute = ({ children }) => {
  const { isAuthenticated, loading, user, error } = useSelector(
    (state) => state.auth,
  );
  const location = useLocation();
  if (loading) return <Loader fullScreen />;
  if (!isAuthenticated)
    return <Navigate to="/login" state={{ from: location }} replace />;
  return user ? children : <AuthProfileError message={error} />;
};

export default PrivateRoute;
