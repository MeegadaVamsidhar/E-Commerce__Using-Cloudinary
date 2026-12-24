import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { setUser, updateProfile } from '../redux/slices/authSlice';
import api from '../services/api';
import toast from 'react-hot-toast';

const AccountSettings = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [mfaAction, setMfaAction] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaError, setMfaError] = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (newPassword !== confirmPassword) {
      setFormError('New passwords do not match.');
      return;
    }

    const startMfaChange = async () => {
      const enabled = !user?.emailMfaEnabled;
      setMfaError('');
      setMfaLoading(true);
      try {
        const { data } = await api.post('/auth/mfa/email/settings/start', {
          enabled,
        });
        setMfaAction(enabled ? 'enable' : 'disable');
        toast.success(data.message);
      } catch (requestError) {
        setMfaError(
          requestError.response?.data?.message ||
            'Could not start the email MFA update.',
        );
      } finally {
        setMfaLoading(false);
      }
    };

    const confirmMfaChange = async (event) => {
      event.preventDefault();
      setMfaError('');
      setMfaLoading(true);
      try {
        const { data } = await api.post('/auth/mfa/email/settings/verify', {
          enabled: mfaAction === 'enable',
          code: mfaCode,
        });
        dispatch(setUser(data.user));
        setMfaAction('');
        setMfaCode('');
        toast.success(
          `Email two-step verification ${data.user.emailMfaEnabled ? 'enabled' : 'disabled'}.`,
        );
      } catch (requestError) {
        setMfaError(
          requestError.response?.data?.message ||
            'Could not confirm the email MFA update.',
        );
      } finally {
        setMfaLoading(false);
      }
    };

    setSaving(true);
    try {
      await dispatch(updateProfile({ currentPassword, newPassword })).unwrap();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      setFormError(error || 'Unable to update your password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center px-4 pt-24 pb-16">
      <div className="w-full max-w-3xl mb-6">
        <Link
          to="/dashboard"
          className="text-sm text-primary-400 hover:text-primary-300"
        >
          Back to dashboard
        </Link>
        <h1 className="font-display font-bold text-3xl text-white mt-4">
          Account Settings
        </h1>
        <p className="text-slate-400 text-sm mt-2">
          Manage your ShopNova password and sign-in security.
        </p>
      </div>
      <div className="w-full max-w-3xl glass-card p-4 sm:p-8">
        <form onSubmit={handleSubmit} className="max-w-lg space-y-5">
          <div>
            <label htmlFor="current-password" className="input-label">
              Current password
            </label>
            <input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="input-field"
              autoComplete="current-password"
              required
            />
          </div>
          <div>
            <label htmlFor="new-password" className="input-label">
              New password
            </label>
            <input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="input-field"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>
          <div>
            <label htmlFor="confirm-new-password" className="input-label">
              Confirm new password
            </label>
            <input
              id="confirm-new-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="input-field"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>
          {formError && (
            <p role="alert" className="text-sm text-rose-300">
              {formError}
            </p>
          )}
          <button
            type="submit"
            className="btn-primary px-6 py-3"
            disabled={saving}
          >
            {saving ? 'Saving…' : 'Update password'}
          </button>
        </form>
      </div>
      <section
        className="mt-6 w-full max-w-3xl glass-card p-4 sm:p-8"
        aria-labelledby="email-mfa-title"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2
              id="email-mfa-title"
              className="text-lg font-semibold text-white"
            >
              Email two-step verification
            </h2>
            <p className="mt-2 max-w-xl text-sm text-slate-400">
              When enabled, password and Google sign-ins require a one-time
              email code. Email-code sign-in remains available.
            </p>
            <p className="mt-3 text-sm text-slate-300">
              Status:{' '}
              <span
                className={
                  user?.emailMfaEnabled
                    ? 'font-semibold text-emerald-300'
                    : 'text-slate-400'
                }
              >
                {user?.emailMfaEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </p>
          </div>
          {!mfaAction && (
            <button
              type="button"
              onClick={startMfaChange}
              disabled={mfaLoading}
              className="btn-secondary px-4 py-2.5 text-sm"
            >
              {mfaLoading
                ? 'Sending code…'
                : user?.emailMfaEnabled
                  ? 'Disable email MFA'
                  : 'Enable email MFA'}
            </button>
          )}
        </div>
        {mfaAction && (
          <form onSubmit={confirmMfaChange} className="mt-5 max-w-md space-y-3">
            <label htmlFor="mfa-confirmation-code" className="input-label">
              Enter the code sent to your email
            </label>
            <input
              id="mfa-confirmation-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={mfaCode}
              onChange={(event) =>
                setMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))
              }
              className="input-field tracking-[0.3em]"
              required
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={mfaLoading}
                className="btn-primary px-4 py-2.5 text-sm"
              >
                {mfaLoading ? 'Verifying…' : 'Confirm change'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMfaAction('');
                  setMfaCode('');
                  setMfaError('');
                }}
                className="btn-secondary px-4 py-2.5 text-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        {mfaError && (
          <p role="alert" className="mt-3 text-sm text-rose-300">
            {mfaError}
          </p>
        )}
      </section>
    </div>
  );
};

export default AccountSettings;
