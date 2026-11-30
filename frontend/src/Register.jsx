import { useState } from 'react';
import { useAuth } from './context/AuthContext';
import {
  Sparkles,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  Store,
  ArrowLeft,
} from 'lucide-react';
import './Login.css';

export default function Register({ onNavigateLogin, onRegisterSuccess, onExploreDemo }) {
  const { registerWithEmail, loginWithGoogle, startDemoSession } = useAuth();

  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password should be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      await registerWithEmail({
        email,
        password,
        businessName: businessName.trim() || 'My Kirana Store',
        ownerName: ownerName.trim() || 'Store Owner',
        phone: phone.trim(),
      });
      if (onRegisterSuccess) onRegisterSuccess();
    } catch (err) {
      setError(err.message || 'Registration could not be completed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDirectRegister = async () => {
    setError('');
    setLoading(true);
    try {
      await registerWithEmail(
        {
          email,
          password,
          businessName: businessName.trim() || 'My Kirana Store',
          ownerName: ownerName.trim() || 'Store Owner',
          phone: phone.trim(),
        },
        true // bypass Firebase client SDK
      );
      if (onRegisterSuccess) onRegisterSuccess();
    } catch (err) {
      setError(err.message || 'Direct registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
      if (onRegisterSuccess) onRegisterSuccess();
    } catch (err) {
      setError(err.message || 'Google sign-up could not be completed.');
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
      } else if (onRegisterSuccess) {
        onRegisterSuccess();
      }
    } catch (err) {
      setError(err.message || 'Could not start demo session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card" style={{ maxWidth: '480px' }}>
        <button
          type="button"
          className="auth-back-btn"
          onClick={() => {
            if (onExploreDemo) onExploreDemo();
            else if (onNavigateLogin) onNavigateLogin();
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
          <h1>Register Your Store</h1>
          <p>Get your voice-first inventory, POS billing, and real-time AI assistant ready in seconds.</p>
        </div>

        {error && (
          <div className="auth-alert auth-alert-error" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
            {(error.includes('Firebase') || error.includes('operation-not-allowed') || error.includes('configuration-not-found') || error.includes('disabled') || error.includes('Cloud authentication')) && (
              <button
                type="button"
                className="auth-switch-link"
                style={{ fontWeight: 800, marginTop: '4px', textDecoration: 'underline' }}
                onClick={handleDirectRegister}
              >
                👉 Click here to create your store "{businessName || 'My Store'}" directly and continue
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="form-group">
              <label>Store / Business Name</label>
              <input
                type="text"
                placeholder="e.g. Sri Lakshmi Kirana"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Owner Name</label>
              <input
                type="text"
                placeholder="e.g. Ramesh Kumar"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="ramesh@kirana.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label>Phone Number (WhatsApp)</label>
              <input
                type="tel"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Password</label>
            <div className="password-field">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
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

          <button type="submit" className="login-button" disabled={loading}>
            {loading ? (
              'Creating your store...'
            ) : (
              <>
                Create Store Account <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <div className="auth-divider">
          <span>OR</span>
        </div>

        <button
          type="button"
          className="google-button"
          onClick={handleGoogleSignUp}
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
          Register with Google
        </button>

        <button
          type="button"
          className="demo-entry-button"
          onClick={handleDemoClick}
          disabled={loading}
        >
          <Sparkles size={16} />
          <span>Explore Public Kirana Demo</span>
          <span className="demo-pill">Instant</span>
        </button>

        <div className="signup-text">
          Already registered?{' '}
          <button
            type="button"
            className="auth-switch-link"
            onClick={onNavigateLogin}
          >
            Sign In here
          </button>
        </div>

        <div className="login-footer">
          Isolated business database • Cloud Encrypted & AI Powered
        </div>
      </div>
    </div>
  );
}
