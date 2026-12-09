'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError } from '@soliton/api-client';
import { api } from '../lib/api';
import { authClient } from '../lib/authClient';
import { Button, InlineAlert } from '../components/ui/primitives';
import { Puff } from '../components/ui/Puff';

/**
 * Admin login screen. Authenticates via the API and stores the session in memory.
 * Only admin-role users should access this; the backend enforces role checks on
 * protected endpoints. (Auth flow unchanged by the Calm Momentum redesign.)
 */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !email || !password) return;
    setError('');
    setLoading(true);
    try {
      const tokens = await api.auth.login(email, password);
      const user = await api.auth.me();

      // Store the refresh token as an httpOnly cookie on the server side
      await fetch('/api/auth/set-cookie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: tokens.refreshToken }),
      });

      // Store access token in memory and set expiry
      await authClient.setSession(tokens.accessToken, user, tokens.expiresInSeconds);
      router.push('/dashboard');
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 0
          ? 'Could not reach the Soliton API. Check that it is running, then try again.'
          : err instanceof ApiError && err.status === 429
            ? 'Too many sign-in attempts. Please wait a minute and try again.'
            : 'Invalid email or password.',
      );
      setLoading(false);
    }
  };

  return (
    <div className="center-page">
      <main className="login">
        <section className="login__art" aria-label="About Soliton Admin">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Puff state="greeting" size={72} />
            <div>
              <p className="brand__name" style={{ fontSize: 22 }}>
                Soliton
              </p>
              <p className="brand__sub">Admin console</p>
            </div>
          </div>
          <div className="login__stack" aria-hidden>
            <div className="login__stack-card">Approve new salons</div>
            <div className="login__stack-card">Keep reviews fair and kind</div>
            <div className="login__stack-card">Resolve customer complaints</div>
          </div>
          <p style={{ color: 'var(--sl-color-ink)', opacity: 0.88, maxWidth: '36ch' }}>
            A calm place to keep neighbourhood salons moving.
          </p>
        </section>

        <section className="login__form" aria-labelledby="login-title">
          <div>
            <h1 id="login-title">Welcome back</h1>
            <p style={{ color: 'var(--sl-color-ink-muted)', marginTop: 6 }}>
              Sign in with your platform admin account.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate={false}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div className="field">
              <label className="field__label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                className="input"
                type="email"
                autoComplete="username"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="password">
                Password
              </label>
              <div className="pw-wrap">
                <input
                  id="password"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'login-error' : undefined}
                />
                <Button
                  variant="ghost"
                  iconOnly
                  icon={showPassword ? 'eyeOff' : 'eye'}
                  className="pw-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((s) => !s)}
                />
              </div>
            </div>

            {error ? (
              <div id="login-error">
                <InlineAlert tone="danger">{error}</InlineAlert>
              </div>
            ) : null}

            <Button type="submit" variant="primary" block loading={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          {/* Local-development hint only; Next.js strips this from production builds. */}
          {process.env.NODE_ENV !== 'production' && (
            <p className="dev-hint">Dev credentials: admin@soliton.local / Passw0rd!dev</p>
          )}
        </section>
      </main>
    </div>
  );
}
