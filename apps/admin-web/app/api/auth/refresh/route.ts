import { type NextRequest, NextResponse } from 'next/server';

/**
 * Admin refresh token endpoint (server-side).
 *
 * Accepts an httpOnly refresh token from cookies and exchanges it for a new access token.
 * The new refresh token is set as a new httpOnly cookie.
 *
 * This is the server-side companion to authClient.ts (client-side).
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const refreshToken = request.cookies.get('refreshToken')?.value;

  if (!refreshToken) {
    return NextResponse.json({ error: 'No refresh token' }, { status: 401 });
  }

  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const response = await fetch(`${apiUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (!response.ok) {
      return NextResponse.json({ error: 'Refresh failed' }, { status: 401 });
    }

    const data = (await response.json()) as {
      accessToken: string;
      refreshToken: string;
      expiresInSeconds: number;
    };

    const result = NextResponse.json(
      { accessToken: data.accessToken, expiresInSeconds: data.expiresInSeconds },
      { status: 200 },
    );

    // Set the new refresh token as an httpOnly, Secure, SameSite cookie.
    // The client can never access it via JavaScript.
    result.cookies.set('refreshToken', data.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60, // 30 days
      path: '/',
    });

    return result;
  } catch (error) {
    console.error('Refresh token error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
