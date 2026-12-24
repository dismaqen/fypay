import crypto from 'crypto'; import { cookies } from 'next/headers';
export async function GET() {
  const id = process.env.GOOGLE_CLIENT_ID; const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  if (!id) return Response.json({ error: 'Google login belum terhubung: isi GOOGLE_CLIENT_ID di Vercel' }, { status: 501 });
  const state = crypto.randomBytes(24).toString('base64url');
  (await cookies()).set('fypay_oauth_state', state, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 600 });
  const p = new URLSearchParams({ client_id: id, redirect_uri: `${base}/api/auth/google/callback`, response_type: 'code', scope: 'openid email profile', state });
  return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${p}`);
}
