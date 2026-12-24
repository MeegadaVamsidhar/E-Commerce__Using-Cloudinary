import { Link, Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Loader from './Loader';
import AuthProfileError from './AuthProfileError';

const AuthRedirect = () => {
  const { isAuthenticated, loading, user, error } = useSelector(
    (state) => state.auth,
  );
  const location = useLocation();

  if (loading) return <Loader fullScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!user) return <AuthProfileError message={error} />;
  if (user.adminRequestStatus === 'pending') {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 pt-20">
        <div className="glass-card max-w-lg p-8 text-center">
          <h1 className="font-display font-bold text-2xl text-white mb-3">
            Sales admin access pending
          </h1>
          <p className="text-slate-300">
            Your account remains a customer while the owner reviews your sales
            admin request.
          </p>
          <Link to="/" className="btn-primary inline-flex mt-6">
            Continue to ShopNova
          </Link>
        </div>
      </div>
    );
  }

  const requestedPath =
    new URLSearchParams(location.search).get('returnTo') || '/';
  const safePath =
    requestedPath.startsWith('/') && !requestedPath.startsWith('//')
      ? requestedPath
      : '/';

  if (user.role === 'admin' || user.role === 'sales_admin')
    return <Navigate to="/admin" replace />;
  if (user.role === 'seller') return <Navigate to="/seller" replace />;
  return <Navigate to={safePath} replace />;
};

export default AuthRedirect;
