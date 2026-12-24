import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { googleLogin, login, verifyEmailOtp } from '../redux/slices/authSlice';
import GoogleSignInButton from '../components/common/GoogleSignInButton';
import api from '../services/api';
import toast from 'react-hot-toast';

const Login = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);
  const [mode, setMode] = useState('password');
  const [challenge, setChallenge] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [formError, setFormError] = useState('');
  const redirectTo = location.state?.from?.pathname || '/';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    try {
      const result = await dispatch(login({ email, password })).unwrap();
      if (result.mfaRequired) {
        setEmail(result.email);
        setChallenge('mfa');
        return;
      }
      navigate(`/auth-redirect?returnTo=${encodeURIComponent(redirectTo)}`, {
        replace: true,
      });
    } catch {
      // The rejected thunk surfaces its error in the form and toast.
    }
  };

  const startEmailCode = async (event) => {
    event.preventDefault();
    setFormError('');
    try {
      const { data } = await api.post('/auth/email-otp/start', { email });
      setChallenge('signin');
      toast.success(data.message);
    } catch (requestError) {
      setFormError(
        requestError.response?.data?.message ||
          'Could not send a sign-in code.',
      );
    }
  };

  const verifyCode = async (event) => {
    event.preventDefault();
    setFormError('');
    try {
      await dispatch(
        verifyEmailOtp({ email, code, purpose: challenge }),
      ).unwrap();
      navigate(`/auth-redirect?returnTo=${encodeURIComponent(redirectTo)}`, {
        replace: true,
      });
    } catch (verificationError) {
      setFormError(
        verificationError || 'The verification code could not be confirmed.',
      );
    }
  };

  const handleGoogleCredential = useCallback(
    async (credential) => {
      setFormError('');
      try {
        const result = await dispatch(googleLogin({ credential })).unwrap();
        if (result.mfaRequired) {
          setEmail(result.email);
          setChallenge('mfa');
          return;
        }
        navigate(`/auth-redirect?returnTo=${encodeURIComponent(redirectTo)}`, {
          replace: true,
        });
      } catch {
        // The rejected thunk surfaces its error in the form and toast.
      }
    },
    [dispatch, navigate, redirectTo],
  );

  const handleGoogleError = useCallback((message) => setFormError(message), []);

  const cancelChallenge = () => {
    setChallenge('');
    setCode('');
    setMode('password');
    setFormError('');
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
            Welcome Back!
          </h1>
          <p className="text-slate-400 text-sm">
            Sign in to access your account
          </p>
          {location.state?.message && (
            <p role="status" className="mt-3 text-sm text-emerald-300">
              {location.state.message}
            </p>
          )}
        </div>

        <div className="glass-card p-6 sm:p-8">
          {challenge ? (
            <form onSubmit={verifyCode} className="space-y-5">
              <div>
                <h2 className="font-semibold text-white">
                  {challenge === 'mfa'
                    ? 'Verify your sign-in'
                    : 'Check your email'}
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Enter the 6-digit code sent to {email}.
                </p>
              </div>
              <div>
                <label htmlFor="login-code" className="input-label">
                  Verification code
                </label>
                <input
                  id="login-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={code}
                  onChange={(event) =>
                    setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  className="input-field text-center text-lg tracking-[0.4em]"
                  required
                />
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
                {loading ? 'Verifying…' : 'Verify and sign in'}
              </button>
              <button
                type="button"
                onClick={cancelChallenge}
                className="w-full py-2 text-sm text-slate-400 hover:text-white"
              >
                Use a different sign-in method
              </button>
            </form>
          ) : (
            <>
              <div className="mb-5 grid grid-cols-2 rounded-lg bg-white/5 p-1">
                <button
                  type="button"
                  onClick={() => setMode('password')}
                  className={`rounded-md py-2 text-sm ${mode === 'password' ? 'bg-white/10 text-white' : 'text-slate-400'}`}
                >
                  Password
                </button>
                <button
                  type="button"
                  onClick={() => setMode('emailOtp')}
                  className={`rounded-md py-2 text-sm ${mode === 'emailOtp' ? 'bg-white/10 text-white' : 'text-slate-400'}`}
                >
                  Email code
                </button>
              </div>
              <form
                onSubmit={mode === 'password' ? handleSubmit : startEmailCode}
                className="space-y-5"
              >
                <div>
                  <label htmlFor="login-email" className="input-label">
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="input-field"
                    autoComplete="email"
                    required
                  />
                </div>
                {mode === 'password' && (
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <label
                        htmlFor="login-password"
                        className="input-label mb-0"
                      >
                        Password
                      </label>
                      <Link
                        to="/forgot-password"
                        className="text-xs text-primary-300 hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <input
                      id="login-password"
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="input-field"
                      autoComplete="current-password"
                      required
                    />
                  </div>
                )}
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
                  {loading
                    ? mode === 'password'
                      ? 'Signing in…'
                      : 'Sending code…'
                    : mode === 'password'
                      ? 'Sign In'
                      : 'Send email code'}
                </button>
              </form>
              <div className="my-5 flex items-center gap-3 text-xs text-slate-500">
                <span className="h-px flex-1 bg-white/10" /> OR{' '}
                <span className="h-px flex-1 bg-white/10" />
              </div>
              <GoogleSignInButton
                onCredential={handleGoogleCredential}
                onError={handleGoogleError}
              />
            </>
          )}
          <p className="mt-6 text-center text-sm text-slate-400">
            Don’t have an account?{' '}
            <Link
              to="/register"
              className="text-indigo-300 hover:text-indigo-200"
            >
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
