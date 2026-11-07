import { type NextRequest, NextResponse } from 'next/server';

/**
 * Logout endpoint (server-side).
 *
 * Clears the httpOnly refresh token cookie and optionally notifies the backend.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const refreshToken = request.cookies.get('refreshToken')?.value;

  if (refreshToken) {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      // Notify backend to revoke the token
      await fetch(`${apiUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // Continue with logout even if backend fails
    }
  }

  const response = NextResponse.json({ ok: true });
  // Clear the refresh token cookie
  response.cookies.delete('refreshToken');
  return response;
}
