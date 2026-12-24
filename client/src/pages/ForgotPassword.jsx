import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import api from '../services/api';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/password/forgot', { email });
      setMessage(data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Could not send password recovery instructions.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 pt-16">
      <div className="w-full max-w-md glass-card p-8">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl mx-auto mb-6 bg-primary-500/10 text-primary-400">
          🔑
        </div>
        <h1 className="text-center text-2xl font-bold text-white mb-2">
          Reset your password
        </h1>
        <p className="text-center text-slate-400 text-sm mb-8">
          Enter your account email and we’ll send a one-time reset link.
        </p>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="reset-email" className="input-label">
              Email address
            </label>
            <input
              id="reset-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="input-field"
              autoComplete="email"
              required
            />
          </div>
          {message && (
            <p role="status" className="text-sm text-emerald-300">
              {message}
            </p>
          )}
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
            {loading ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
        <Link
          to="/login"
          className="mt-6 inline-flex w-full items-center justify-center gap-2 text-sm text-slate-400 hover:text-white"
        >
          <FiArrowLeft size={14} /> Back to sign in
        </Link>
      </div>
    </div>
  );
};

export default ForgotPassword;
