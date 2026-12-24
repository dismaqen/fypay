import { cookies } from 'next/headers';
import { db, ensureSchema } from '@/lib/db'; import { setSession } from '@/lib/auth';
export async function GET(req) {
  const url = new URL(req.url); const code = url.searchParams.get('code'); const state = url.searchParams.get('state');
  const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const saved = (await cookies()).get('fypay_oauth_state')?.value;
  (await cookies()).delete('fypay_oauth_state');
  if (!code || !state || state !== saved) return Response.redirect(`${base}/?view=auth&error=google`);
  const t = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: `${base}/api/auth/google/callback`, grant_type: 'authorization_code' }) }).then(r => r.json()).catch(() => ({}));
  if (!t.access_token) return Response.redirect(`${base}/?view=auth&error=google`);
  const info = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${t.access_token}` } }).then(r => r.json()).catch(() => ({}));
  if (!info.email || info.email_verified === false) return Response.redirect(`${base}/?view=auth&error=google`);
  await ensureSchema();
  const { rows } = await db().query(`INSERT INTO users(email,name,role,role_chosen,verified) VALUES($1,$2,NULL,false,true) ON CONFLICT(email) DO UPDATE SET verified=true,name=COALESCE(NULLIF(users.name,''),EXCLUDED.name) RETURNING id,email`, [info.email.toLowerCase(), info.name || '']);
  await setSession(rows[0]); return Response.redirect(`${base}/?view=dashboard`);
}
