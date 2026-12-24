import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/password/reset', { token, newPassword });
      navigate('/login', {
        replace: true,
        state: {
          message:
            'Password reset successfully. Sign in with your new password.',
        },
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Could not reset your password.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 pt-16">
      <div className="w-full max-w-md glass-card p-8">
        <h1 className="text-2xl font-bold text-white mb-2">
          Choose a new password
        </h1>
        <p className="text-slate-400 text-sm mb-7">
          Reset links expire after 30 minutes and can only be used once.
        </p>
        {!token ? (
          <div>
            <p role="alert" className="mb-5 text-sm text-rose-300">
              This password reset link is invalid or incomplete.
            </p>
            <Link
              to="/forgot-password"
              className="btn-primary inline-flex px-5 py-3"
            >
              Request another link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="new-password" className="input-label">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                minLength={8}
                autoComplete="new-password"
                className="input-field"
                required
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="input-label">
                Confirm new password
              </label>
              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={8}
                autoComplete="new-password"
                className="input-field"
                required
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-rose-300">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="btn-primary w-full justify-center py-3"
              disabled={loading}
            >
              {loading ? 'Updating…' : 'Update password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ResetPassword;
