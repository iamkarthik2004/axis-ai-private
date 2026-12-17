import React, { useEffect, useState } from 'react';
import { saveAuthSession } from '../auth';
import './Auth.css';

const FEATURES = [
  'Access to all AI models',
  'Unlimited projects',
  'Team collaboration features',
  '24/7 priority support',
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let gsiScriptPromise = null;
function loadGoogleIdentityScript() {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve(window.google);
  }
  if (gsiScriptPromise) {
    return gsiScriptPromise;
  }
  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google));
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script.')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.oauth2) {
        resolve(window.google);
      } else {
        reject(new Error('Google Sign-In library did not initialize properly.'));
      }
    };
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('Could not load Google Sign-In script. Check your internet connection.'));
    };
    document.head.appendChild(script);
  });
  return gsiScriptPromise;
}

export default function Auth({ initialMode = 'signup', onAuthSuccess, onBackHome }) {
  const [mode, setMode] = useState(initialMode === 'login' ? 'login' : 'signup');
  const [formData, setFormData] = useState({
    fullname: '',
    email: '',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('error') || '';
  });
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleConfig, setGoogleConfig] = useState(null);

  const isSignup = mode === 'signup';

  const fetchProviders = async () => {
    try {
      const response = await fetch('/api/auth/providers');
      if (!response.ok) return null;
      const data = await response.json();
      const cfg = data?.google || null;
      setGoogleConfig(cfg);
      return cfg;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    fetchProviders();
  }, []);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrors({});
    setServerError('');
    setInfoMessage('');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setServerError('');
  };

  const validateForm = () => {
    const newErrors = {};

    if (isSignup) {
      if (!formData.fullname.trim()) {
        newErrors.fullname = 'Full name is required';
      } else if (formData.fullname.trim().length < 2) {
        newErrors.fullname = 'Full name must be at least 2 characters';
      }
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!EMAIL_PATTERN.test(formData.email.trim())) {
      newErrors.email = 'Enter a valid email address';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (isSignup && formData.password.length < 8) {
      newErrors.password = 'Password must contain at least 8 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    setInfoMessage('');

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isSignup ? '/api/auth/signup' : '/api/auth/login';
      const payload = isSignup
        ? {
            fullname: formData.fullname.trim(),
            email: formData.email.trim(),
            password: formData.password,
          }
        : {
            email: formData.email.trim(),
            password: formData.password,
          };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error(
          'Cannot reach the backend server. Start the backend and try again.'
        );
      }

      if (!response.ok) {
        const detail =
          typeof data?.detail === 'string'
            ? data.detail
            : Array.isArray(data?.detail) && data.detail[0]?.msg
              ? data.detail[0].msg
              : 'Authentication failed. Please try again.';
        throw new Error(detail);
      }

      saveAuthSession(data.token, data.user);
      if (onAuthSuccess) {
        onAuthSuccess(data.user);
      } else {
        window.location.href = '/app';
      }
    } catch (err) {
      setServerError(
        err instanceof TypeError
          ? 'Cannot reach the backend server. Start the backend and try again.'
          : err.message
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setServerError('');
    setInfoMessage('');
    setGoogleBusy(true);

    try {
      const cfg = googleConfig || (await fetchProviders());
      if (!cfg) {
        throw new Error(
          'Cannot reach the backend server. Start the backend and try again.'
        );
      }

      const nextTarget =
        new URLSearchParams(window.location.search).get('next') || '/app';

      if (cfg.mode === 'oauth') {
        window.location.href = `/api/auth/google/login?next=${encodeURIComponent(
          nextTarget
        )}`;
        return;
      }

      if (cfg.mode === 'gsi' && cfg.client_id) {
        const google = await loadGoogleIdentityScript();
        const tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: cfg.client_id,
          scope: 'openid email profile',
          callback: async (tokenResponse) => {
            if (tokenResponse.error) {
              setServerError(
                tokenResponse.error === 'access_denied'
                  ? 'Google sign-in was cancelled.'
                  : `Google sign-in failed: ${tokenResponse.error}`
              );
              setGoogleBusy(false);
              return;
            }
            try {
              const resp = await fetch('/api/auth/google', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ access_token: tokenResponse.access_token }),
              });
              const data = await resp.json();
              if (!resp.ok) {
                throw new Error(data?.detail || 'Google authentication failed.');
              }
              saveAuthSession(data.token, data.user);
              if (onAuthSuccess) {
                onAuthSuccess(data.user);
              } else {
                window.location.href = '/app';
              }
            } catch (err) {
              setServerError(err.message || 'Google authentication failed.');
              setGoogleBusy(false);
            }
          },
          error_callback: () => {
            setServerError('Google sign-in popup was closed before completing.');
            setGoogleBusy(false);
          },
        });
        tokenClient.requestAccessToken({ prompt: 'select_account' });
        return;
      }

      setInfoMessage(
        `Google Sign-In needs a Google OAuth Client ID. Add GOOGLE_CLIENT_ID (and GOOGLE_CLIENT_SECRET for redirect flow) to backend/.env, set Authorized Redirect URI to ${
          cfg.redirect_uri || 'http://localhost:5173/api/auth/google/callback'
        } in Google Cloud Console, and restart the backend.`
      );
      setGoogleBusy(false);
    } catch (err) {
      setServerError(err.message || 'Google authentication failed.');
      setGoogleBusy(false);
    }
  };

  const handleSocialClick = (provider) => {
    setServerError('');
    setInfoMessage(
      `${provider} sign-in is not configured yet. Use Google Sign-In or email and password.`
    );
  };

  const handleHomeClick = (e) => {
    if (onBackHome) {
      e.preventDefault();
      onBackHome();
    }
  };

  return (
    <div className="auth-page">
      <div className="signup-container">
        <section className="signup-left">
          <div className="brand-row">
            <a href="/" className="auth-brand" onClick={handleHomeClick}>
              <span className="brand-icon">⚡</span>
              <span>AXIS AI</span>
            </a>
            <a href="/" className="auth-back-link" onClick={handleHomeClick}>
              ← Home
            </a>
          </div>

          <div className="left-content">
            <h1>
              {isSignup
                ? 'Start your AI journey today.'
                : 'Welcome back to AXIS AI.'}
            </h1>

            <p className="left-description">
              Join the intelligent workspace platform. No credit card required
              for the 14-day free trial.
            </p>

            <div className="features-list">
              {FEATURES.map((feature) => (
                <div className="feature-item" key={feature}>
                  <span className="check-icon">✓</span>
                  <span>{feature}</span>
                </div>
              ))}
            </div>

            <div className="social-proof">
              <div className="avatar-group">
                <div className="avatar">A</div>
                <div className="avatar">J</div>
                <div className="avatar">M</div>
                <div className="avatar">R</div>
              </div>

              <div className="rating">
                <div className="stars">★★★★★</div>
                <p>Loved by 10,000+ users</p>
              </div>
            </div>
          </div>
        </section>

        <section className="signup-right">
          <div className="signup-form-container">
            <h2>{isSignup ? 'Create an account' : 'Log in to your account'}</h2>

            <p className="login-text">
              {isSignup ? (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    className="auth-switch-link"
                    onClick={() => switchMode('login')}
                  >
                    Log in
                  </button>
                </>
              ) : (
                <>
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    className="auth-switch-link"
                    onClick={() => switchMode('signup')}
                  >
                    Create an account
                  </button>
                </>
              )}
            </p>

            {serverError && (
              <div className="auth-alert auth-alert-error" role="alert">
                {serverError}
              </div>
            )}

            {infoMessage && (
              <div className="auth-alert auth-alert-info" role="status">
                {infoMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              {isSignup && (
                <div className="form-group">
                  <label htmlFor="fullname">Full Name</label>

                  <input
                    type="text"
                    id="fullname"
                    name="fullname"
                    autoComplete="name"
                    placeholder="John Doe"
                    value={formData.fullname}
                    onChange={handleChange}
                  />

                  {errors.fullname && (
                    <p className="error-message">{errors.fullname}</p>
                  )}
                </div>
              )}

              <div className="form-group">
                <label htmlFor="email">Email address</label>

                <input
                  type="email"
                  id="email"
                  name="email"
                  autoComplete="email"
                  placeholder="john@example.com"
                  value={formData.email}
                  onChange={handleChange}
                />

                {errors.email && (
                  <p className="error-message">{errors.email}</p>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="password">Password</label>

                <input
                  type="password"
                  id="password"
                  name="password"
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  placeholder={
                    isSignup ? '8+ characters' : 'Enter your password'
                  }
                  value={formData.password}
                  onChange={handleChange}
                />

                {errors.password && (
                  <p className="error-message">{errors.password}</p>
                )}
              </div>

              <button
                type="submit"
                className="create-account-btn"
                disabled={submitting || googleBusy}
              >
                {submitting
                  ? isSignup
                    ? 'Creating Account…'
                    : 'Logging in…'
                  : isSignup
                    ? 'Create Account'
                    : 'Log In'}
              </button>
            </form>

            <div className="divider">
              <span></span>
              <p>Or continue with</p>
              <span></span>
            </div>

            <div className="social-buttons">
              <button
                type="button"
                className="social-btn"
                disabled={googleBusy || submitting}
                onClick={handleGoogleSignIn}
              >
                <span className="google-icon">G</span>
                {googleBusy ? 'Connecting to Google…' : 'Continue with Google'}
              </button>

              <button
                type="button"
                className="social-btn"
                disabled={googleBusy || submitting}
                onClick={() => handleSocialClick('Facebook')}
              >
                <span className="facebook-icon">f</span>
                Continue with Facebook
              </button>

              <button
                type="button"
                className="social-btn"
                disabled={googleBusy || submitting}
                onClick={() => handleSocialClick('GitHub')}
              >
                <span className="github-icon">●</span>
                Continue with GitHub
              </button>
            </div>

            <p className="terms-text">
              By {isSignup ? 'creating an account' : 'continuing'}, you agree to
              our{' '}
              <a href="#terms" onClick={(e) => e.preventDefault()}>
                Terms of Service
              </a>{' '}
              and{' '}
              <a href="#privacy" onClick={(e) => e.preventDefault()}>
                Privacy Policy
              </a>
              .
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
