import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { register } from '../redux/slices/authSlice';

const Register = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [requestedRole, setRequestedRole] = useState('user');
  const [formError, setFormError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    try {
      await dispatch(
        register({ name, email, password, requestedRole }),
      ).unwrap();
      navigate('/auth-redirect', { replace: true });
    } catch {
      // The rejected thunk surfaces the server's message in the form and toast.
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 pt-20 pb-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-grid opacity-30" />
      <div
        className="absolute w-[500px] h-[500px] rounded-full blur-3xl animate-float"
        style={{
          background:
            'radial-gradient(circle, rgba(99,102,241,0.15), transparent)',
          top: '-10%',
          right: '-10%',
        }}
      />
      <div
        className="absolute w-[400px] h-[400px] rounded-full blur-3xl animate-float"
        style={{
          background:
            'radial-gradient(circle, rgba(217,70,239,0.1), transparent)',
          bottom: '-10%',
          left: '-10%',
          animationDelay: '2s',
        }}
      />

      <div className="w-full max-w-md relative z-10 animate-scale-in">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-6 group">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-white text-sm transition-transform group-hover:scale-110 group-hover:rotate-3 shadow-lg"
              style={{
                background: 'linear-gradient(135deg, #6366f1, #d946ef)',
              }}
            >
              SN
            </div>
            <span className="font-display font-bold text-2xl text-white">
              Shop<span className="gradient-text">Nova</span>
            </span>
          </Link>
          <h1 className="font-display font-bold text-3xl text-white mb-2">
            Create Account
          </h1>
          <p className="text-slate-400 text-sm">
            Join the ShopNova community today
          </p>
        </div>

        <div className="glass-card p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="signup-name" className="input-label">
                Full name
              </label>
              <input
                id="signup-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
                className="input-field"
                autoComplete="name"
                maxLength={80}
                minLength={2}
                required
              />
            </div>
            <div>
              <label htmlFor="signup-email" className="input-label">
                Email address
              </label>
              <input
                id="signup-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="input-field"
                autoComplete="email"
                required
              />
            </div>
            <div>
              <label htmlFor="signup-password" className="input-label">
                Password
              </label>
              <input
                id="signup-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="input-field"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>
            <div>
              <label htmlFor="signup-confirm-password" className="input-label">
                Confirm password
              </label>
              <input
                id="signup-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="input-field"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>
            <div>
              <label htmlFor="signup-role" className="input-label">
                Account type
              </label>
              <select
                id="signup-role"
                value={requestedRole}
                onChange={(event) => setRequestedRole(event.target.value)}
                className="input-field"
              >
                <option value="user">Customer</option>
                <option value="admin">Request sales admin access</option>
              </select>
              <p className="mt-2 text-xs text-slate-400">
                Sales admin access requires owner approval. Seller accounts are
                requested separately.
              </p>
            </div>
            {(formError || error) && (
              <p role="alert" className="text-sm text-rose-300">
                {formError || error}
              </p>
            )}
            <button
              type="submit"
              className="btn-primary w-full justify-center py-3"
              disabled={loading}
            >
              {loading ? 'Creating account…' : 'Create account'}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="text-indigo-300 hover:text-indigo-200">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;
