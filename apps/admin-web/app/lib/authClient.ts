import type { CurrentUser } from '@soliton/api-contract';

/**
 * Admin auth client foundation (Next.js).
 *
 * Security approach:
 *  - The short-lived ACCESS token is held in memory only (module scope) — never in
 *    localStorage/sessionStorage, so it is not readable by injected scripts and does
 *    not persist on disk.
 *  - The long-lived REFRESH token is stored by the server-side route handler as an
 *    httpOnly, Secure, SameSite cookie. Never exposed to browser JavaScript.
 *  - No long-lived secrets live in browser code.
 *
 * Refresh flow:
 *  1. On login, the backend returns accessToken + refreshToken
 *  2. authClient stores accessToken in memory
 *  3. A Next.js server-side call to /api/auth/refresh/set-cookie stores the
 *     refreshToken in an httpOnly cookie
 *  4. When access token expires or API returns 401, the client calls
 *     /api/auth/refresh to get a new access token
 *  5. The refresh endpoint validates the httpOnly cookie and returns a new token
 */
let accessToken: string | null = null;
let accessTokenExpiresAt: number | null = null;
let currentUser: CurrentUser | null = null;

export const authClient = {
  getAccessToken(): string | null {
    return accessToken;
  },
  getUser(): CurrentUser | null {
    return currentUser;
  },
  async setSession(token: string, user: CurrentUser, expiresInSeconds?: number): Promise<void> {
    accessToken = token;
    currentUser = user;
    if (expiresInSeconds) {
      accessTokenExpiresAt = Date.now() + expiresInSeconds * 1000;
    }
  },
  async refreshAccessToken(): Promise<string | null> {
    try {
      const response = await fetch('/api/auth/refresh', { method: 'POST' });
      if (!response.ok) {
        this.clear();
        return null;
      }
      const data = (await response.json()) as { accessToken: string; expiresInSeconds: number };
      accessToken = data.accessToken;
      accessTokenExpiresAt = Date.now() + data.expiresInSeconds * 1000;
      return accessToken;
    } catch {
      this.clear();
      return null;
    }
  },
  isAccessTokenExpired(): boolean {
    if (!accessTokenExpiresAt) return false;
    return Date.now() >= accessTokenExpiresAt - 60_000; // Refresh 1 minute before expiry
  },
  clear(): void {
    accessToken = null;
    accessTokenExpiresAt = null;
    currentUser = null;
    // Delete the refresh token cookie on the server
    void fetch('/api/auth/logout', { method: 'POST' }).catch(() => {
      /* ignored */
    });
  },
};
