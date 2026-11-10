
import { useState } from "react";
import "./Login.css";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = (e) => {
    e.preventDefault();

    // UI only for now. Backend authentication will be connected later.
    console.log("Login details:", { email, password });
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-icon">✦</div>
          <h2>StockSaathi<span> AI</span></h2>
        </div>

        <div className="login-heading">
          <h1>Welcome back 👋</h1>
          <p>Sign in to manage your business smarter.</p>
        </div>

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label>Email address</label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Password</label>

            <div className="password-field">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <div className="login-options">
            <label className="remember">
              <input type="checkbox" />
              Remember me
            </label>

            <a href="#">Forgot password?</a>
          </div>

          <button type="submit" className="login-button">
            Sign In <span>→</span>
          </button>
        </form>

        <div className="signup-text">
          Don't have an account? <a href="#">Create account</a>
        </div>

        <div className="login-footer">
          Your business. Your growth. Your Saathi.
        </div>
      </div>
    </div>
  );
}
