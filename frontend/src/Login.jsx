import { useState } from 'react';
import { useAuth } from './context/AuthContext';
import {
  Sparkles,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Store,
} from 'lucide-react';
import './Login.css';

export default function Login({ onNavigateRegister, onLoginSuccess, onExploreDemo }) {
  const { loginWithEmail, loginWithGoogle, startDemoSession, resetPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [isForgotMode, setIsForgotMode] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!isForgotMode && !password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);

    try {
      if (isForgotMode) {
        await resetPassword(cleanEmail);
        setInfo('Password reset instructions sent to your email. Check your inbox.');
        setIsForgotMode(false);
      } else {
        await loginWithEmail(cleanEmail, password);
        if (onLoginSuccess) onLoginSuccess();
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
      if (onLoginSuccess) onLoginSuccess();
    } catch (err) {
      setError(err.message || 'Google sign-in could not be completed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoClick = async () => {
    setError('');
    setLoading(true);
    try {
      await startDemoSession();
      if (onExploreDemo) {
        onExploreDemo();
      } else if (onLoginSuccess) {
        onLoginSuccess();
      }
    } catch (err) {
      setError(err.message || 'Could not start demo session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <button
          type="button"
          className="auth-back-btn"
          onClick={() => {
            if (isForgotMode) {
              setIsForgotMode(false);
            } else if (onExploreDemo) {
              onExploreDemo();
            }
          }}
        >
          <ArrowLeft size={16} /> Back to StockSaathi
        </button>

        <div className="login-brand">
          <div className="brand-icon">
            <Store size={22} />
          </div>
          <h2>
            StockSaathi<span> AI</span>
          </h2>
        </div>

        <div className="login-heading">
          <h1>{isForgotMode ? 'Reset password' : 'Welcome back'}</h1>
          <p>
            {isForgotMode
              ? 'Enter your registered email to receive recovery instructions.'
              : 'Sign in to manage your Kirana store with voice & live AI.'}
          </p>
        </div>

        {error && (
          <div className="auth-alert auth-alert-error" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
            {(error.includes('Firebase') || error.includes('activated') || error.includes('disabled') || error.includes('configuration-not-found') || error.includes('operation-not-allowed') || error.includes('Cloud authentication')) && (
              <button
                type="button"
                className="auth-switch-link"
                style={{ fontWeight: 800, marginTop: '4px', textDecoration: 'underline' }}
                onClick={handleDemoClick}
              >
                👉 Click here to enter instantly with your store session
              </button>
            )}
          </div>
        )}

        {info && (
          <div className="auth-alert auth-alert-success">
            <CheckCircle2 size={18} />
            <span>{info}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email address</label>
            <div style={{ position: 'relative' }}>
              <input
                type="email"
                placeholder="store.owner@kirana.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
          </div>

          {!isForgotMode && (
            <div className="form-group">
              <label>Password</label>
              <div className="password-field">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          {!isForgotMode && (
            <div className="login-options">
              <label className="remember">
                <input type="checkbox" defaultChecked />
                Remember me
              </label>

              <button
                type="button"
                className="auth-switch-link"
                onClick={() => setIsForgotMode(true)}
              >
                Forgot password?
              </button>
            </div>
          )}

          <button type="submit" className="login-button" disabled={loading}>
            {loading ? (
              'Processing...'
            ) : isForgotMode ? (
              'Send Reset Link'
            ) : (
              <>
                Sign In <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        {!isForgotMode && (
          <>
            <div className="auth-divider">
              <span>OR</span>
            </div>

            <button
              type="button"
              className="google-button"
              onClick={handleGoogleSignIn}
              disabled={loading}
            >
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              Sign in with Google
            </button>

            <button
              type="button"
              className="demo-entry-button"
              onClick={handleDemoClick}
              disabled={loading}
            >
              <Sparkles size={16} />
              <span>Explore Store Workspace</span>
              <span className="demo-pill">Instant</span>
            </button>
          </>
        )}

        <div className="signup-text">
          {isForgotMode ? (
            <button
              type="button"
              className="auth-switch-link"
              onClick={() => setIsForgotMode(false)}
            >
              Back to Sign In
            </button>
          ) : (
            <>
              Don't have an account?{' '}
              <button
                type="button"
                className="auth-switch-link"
                onClick={onNavigateRegister}
              >
                Register your store
              </button>
            </>
          )}
        </div>

        <div className="login-footer">
          Voice-first retail intelligence • Built for Kirana stores
        </div>
      </div>
    </div>
  );
}
