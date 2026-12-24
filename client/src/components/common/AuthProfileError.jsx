const AuthProfileError = ({ message }) => (
  <div className="min-h-[60vh] flex items-center justify-center px-4">
    <div className="glass-card max-w-lg p-8 text-center">
      <h1 className="text-xl font-bold text-white mb-3">Account unavailable</h1>
      <p className="text-slate-400 mb-6">
        {message || 'Your account profile could not be loaded.'}
      </p>
      <button
        type="button"
        className="btn-primary px-6 py-3"
        onClick={() => window.location.reload()}
      >
        Retry
      </button>
    </div>
  </div>
);

export default AuthProfileError;
