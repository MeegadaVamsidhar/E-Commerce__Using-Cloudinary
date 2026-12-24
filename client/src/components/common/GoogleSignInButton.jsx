import { useEffect, useRef, useState } from 'react';

const GOOGLE_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

const GoogleSignInButton = ({ onCredential, onError }) => {
  const containerRef = useRef(null);
  const handlersRef = useRef({ onCredential, onError });
  const [message, setMessage] = useState('');
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    handlersRef.current = { onCredential, onError };
  }, [onCredential, onError]);

  useEffect(() => {
    if (!clientId) {
      setMessage('Google sign-in needs a configured client ID.');
      return undefined;
    }

    let active = true;
    const renderGoogleButton = () => {
      if (!active || !containerRef.current || !window.google?.accounts?.id)
        return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response.credential)
            handlersRef.current.onCredential(response.credential);
          else
            handlersRef.current.onError(
              'Google did not return a sign-in credential.',
            );
        },
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        width: Math.min(containerRef.current.clientWidth || 360, 360),
      });
    };

    if (window.google?.accounts?.id) {
      renderGoogleButton();
    } else {
      const script = document.createElement('script');
      script.src = GOOGLE_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.onload = renderGoogleButton;
      script.onerror = () => {
        if (active) setMessage('Google sign-in could not be loaded.');
      };
      document.head.appendChild(script);
    }

    return () => {
      active = false;
    };
  }, [clientId]);

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="flex min-h-10 justify-center" />
      {message && (
        <p role="status" className="text-center text-xs text-slate-400">
          {message}
        </p>
      )}
    </div>
  );
};

export default GoogleSignInButton;
