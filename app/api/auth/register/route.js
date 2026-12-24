import bcrypt from 'bcryptjs'; import crypto from 'crypto';
import { db, ensureSchema } from '@/lib/db'; import { json, sendVerifyEmail, cleanRole } from '@/lib/auth';
export async function POST(req) {
  try {
    const b = await req.json().catch(() => ({}));
    const email = typeof b.email === 'string' ? b.email.toLowerCase().trim() : '';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || typeof b.password !== 'string' || b.password.length < 6 || b.password.length > 200) return json({ error: 'Email valid dan password minimal 6 karakter wajib' }, 400);
    await ensureSchema();
    const { rows: existing } = await db().query('SELECT id,verified FROM users WHERE email=$1', [email]);
    if (existing[0]?.verified) return json({ error: 'Email sudah terdaftar, silakan masuk' }, 409);
    const code = String(crypto.randomInt(100000, 1000000)); const hash = await bcrypt.hash(b.password, 10);
    await db().query(`INSERT INTO users(email,name,password_hash,role,role_chosen,verify_code,verify_expires) VALUES($1,$2,$3,$4,true,$5,now()+interval '15 minutes')
      ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name,password_hash=EXCLUDED.password_hash,role=EXCLUDED.role,role_chosen=true,verify_code=EXCLUDED.verify_code,verify_expires=EXCLUDED.verify_expires,verify_attempts=0
      WHERE users.verified=false`, [email, String(b.name || '').slice(0, 100), hash, cleanRole(b.role), code]);
    const mail = await sendVerifyEmail(email, code);
    return json({ ok: true, pendingVerification: true, emailSent: mail.sent, message: mail.sent ? 'Kode verifikasi terkirim ke email' : 'Akun dibuat, tetapi email verifikasi belum terhubung. Hubungi admin untuk aktivasi manual.' });
  } catch (e) { console.error('register_failed', e.message); return json({ error: 'Server lagi bermasalah, coba lagi sebentar ya.' }, 500); }
}
