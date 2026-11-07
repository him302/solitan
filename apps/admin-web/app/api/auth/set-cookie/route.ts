import { type NextRequest, NextResponse } from 'next/server';

/**
 * Set refresh token cookie endpoint (server-side).
 *
 * Called after login to store the refresh token as an httpOnly cookie.
 * The client receives the refreshToken from /auth/login and sends it to this endpoint,
 * which sets it as an httpOnly cookie that cannot be accessed via JavaScript.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = (await request.json()) as { refreshToken?: string };
  const refreshToken = body.refreshToken;

  if (!refreshToken) {
    return NextResponse.json({ error: 'No refresh token provided' }, { status: 400 });
  }

  const response = NextResponse.json({ ok: true });

  // Set the refresh token as an httpOnly, Secure, SameSite cookie.
  // The client can never access it via JavaScript.
  response.cookies.set('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 30 * 24 * 60 * 60, // 30 days
    path: '/',
  });

  return response;
}
