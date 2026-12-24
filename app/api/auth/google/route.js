import crypto from 'crypto'; import { cookies } from 'next/headers';
export async function GET(req) {
  const id = process.env.GOOGLE_CLIENT_ID;
  const base = new URL(req.url).origin;
  if (!id || !process.env.GOOGLE_CLIENT_SECRET) return Response.redirect(`${base}/?view=auth&error=google_config`);
  const state = crypto.randomBytes(24).toString('base64url');
  (await cookies()).set('fypay_oauth_state', state, { httpOnly: true, sameSite: 'lax', secure: base.startsWith('https:'), path: '/', maxAge: 600 });
  const p = new URLSearchParams({ client_id: id, redirect_uri: `${base}/api/auth/google/callback`, response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account' });
  return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${p}`);
}
