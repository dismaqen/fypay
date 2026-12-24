import crypto from 'crypto';
import { cookies } from 'next/headers';
import { db, ensureSchema } from './db';
const secret = () => {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === 'production') throw new Error('AUTH_SECRET belum diisi di server');
  return 'dev-secret-lokal-saja';
};
export function sign(payload) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 7 * 864e5 })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}
export async function setSession(user) {
  (await cookies()).set('fypay_session', sign({ id: user.id, email: user.email }), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 7 * 86400 });
}
export async function currentUser() {
  try {
    const token = (await cookies()).get('fypay_session')?.value;
    if (!token) return null;
    const [body, sig] = token.split('.');
    if (!body || !sig) return null;
    const expected = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const data = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!data.id || data.exp < Date.now()) return null;
    await ensureSchema();
    const { rows } = await db().query('SELECT id,email,name,role,role_chosen,verified,tiktok,youtube,instagram,payout_method,payout_account,balance FROM users WHERE id=$1', [data.id]);
    const u = rows[0]; if (!u || !u.verified) return null;
    u.isAdmin = !!process.env.ADMIN_EMAIL && u.email.toLowerCase() === process.env.ADMIN_EMAIL.toLowerCase();
    return u;
  } catch { return null; }
}
export async function sendVerifyEmail(email, code) {
  if (!process.env.BREVO_API_KEY || !process.env.BREVO_SENDER_EMAIL) return { sent: false, reason: 'Brevo belum terhubung' };
  let r; try { r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ sender: { email: process.env.BREVO_SENDER_EMAIL, name: process.env.BREVO_SENDER_NAME || 'FYPay' }, to: [{ email }], subject: 'Kode verifikasi FYPay', htmlContent: `<p>Kode verifikasi FYPay kamu: <b>${code}</b></p><p>Berlaku 15 menit.</p>` }), signal: AbortSignal.timeout(10000) });
   } catch (e) { return { sent: false, reason: 'Brevo tidak terjangkau' }; }
  return { sent: r.ok, reason: r.ok ? '' : `Brevo ${r.status}` };
}
export const json = (data, status = 200) => Response.json(data, { status });
export const cleanRole = r => ['brand','clipper','both'].includes(r) ? r : 'clipper';
export const canBrand = u => !!u && (u.isAdmin || u.role === 'brand' || u.role === 'both');
export const canClip = u => !!u && (u.isAdmin || u.role === 'clipper' || u.role === 'both');
