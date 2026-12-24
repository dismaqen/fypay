import crypto from 'crypto';
import { db, ensureSchema } from '@/lib/db'; import { json, sendVerifyEmail } from '@/lib/auth';
export async function POST(req) {
  const b = await req.json().catch(() => null);
  const email = typeof b?.email === 'string' ? b.email.toLowerCase().trim() : '';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Email tidak valid' }, 400);
  try {
    await ensureSchema();
    const { rows } = await db().query('SELECT id,verified,verify_expires FROM users WHERE email=$1', [email]);
    const u = rows[0];
    if (u && !u.verified) {
      if (u.verify_expires && new Date(u.verify_expires).getTime() > Date.now() + 14 * 60 * 1000)
        return json({ error: 'Kode baru saja dikirim. Tunggu 1 menit sebelum minta lagi.' }, 429);
      const code = String(crypto.randomInt(100000, 1000000));
      await db().query(`UPDATE users SET verify_code=$1,verify_expires=now()+interval '15 minutes',verify_attempts=0 WHERE id=$2`, [code, u.id]);
      const mail = await sendVerifyEmail(email, code);
      if (!mail.sent) return json({ error: 'Email verifikasi belum terhubung. Hubungi admin untuk aktivasi manual.' }, 503);
    }
    return json({ ok: true, message: 'Kalau email terdaftar dan belum terverifikasi, kode baru sudah dikirim.' });
  } catch (e) { console.error('resend_failed', e.message); return json({ error: 'Server lagi bermasalah, coba lagi sebentar ya.' }, 500); }
}
