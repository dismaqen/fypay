import { cookies } from 'next/headers';
import { db, ensureSchema } from '@/lib/db'; import { setSession } from '@/lib/auth';
export async function GET(req) {
  const url = new URL(req.url); const base = url.origin;
  const fail = (code, detail) => { console.error('google_login_failed', code, detail || ''); return Response.redirect(`${base}/?view=auth&error=${code}`); };
  const code = url.searchParams.get('code'); const state = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');
  const saved = (await cookies()).get('fypay_oauth_state')?.value;
  (await cookies()).delete('fypay_oauth_state');
  if (oauthError) return fail(oauthError === 'access_denied' ? 'google_denied' : 'google_oauth', oauthError);
  if (!code || !state || !saved || state !== saved) return fail('google_state', !saved ? 'state cookie missing' : 'state mismatch');
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return fail('google_config');
  let t;
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: `${base}/api/auth/google/callback`, grant_type: 'authorization_code' }), signal: AbortSignal.timeout(10000) });
    t = await r.json().catch(() => ({}));
    if (!r.ok || !t.access_token) return fail('google_token', t.error || `http ${r.status}`);
  } catch (e) { return fail('google_token', e.message); }
  let info;
  try {
    const r = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${t.access_token}` }, signal: AbortSignal.timeout(10000) });
    info = await r.json().catch(() => ({}));
    if (!r.ok || !info.email) return fail('google_userinfo', info.error || `http ${r.status}`);
  } catch (e) { return fail('google_userinfo', e.message); }
  if (info.email_verified === false || info.email_verified === 'false') return fail('google_unverified');
  try {
    await ensureSchema();
    const { rows } = await db().query(`INSERT INTO users(email,name,role,role_chosen,verified) VALUES($1,$2,NULL,false,true) ON CONFLICT(email) DO UPDATE SET verified=true,verify_code=NULL,name=COALESCE(NULLIF(users.name,''),EXCLUDED.name) RETURNING id,email`, [String(info.email).toLowerCase(), info.name || '']);
    await setSession(rows[0]);
  } catch (e) { return fail('google_db', e.message); }
  return Response.redirect(`${base}/?view=dashboard`);
}
