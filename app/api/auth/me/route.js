import { currentUser, json, cleanRole } from '@/lib/auth'; import { db } from '@/lib/db';
export async function GET() { return json({ user: await currentUser() }); }
export async function PUT(req) {
  const u = await currentUser(); if (!u) return json({ error: 'Login dulu' }, 401);
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== 'object') return json({ error: 'Data profil tidak valid' }, 400);
  const pick = (k, cur, max = 200) => b[k] === undefined ? (cur || '') : String(b[k] ?? '').slice(0, max);
  try {
    await db().query('UPDATE users SET name=$1,role=$2,role_chosen=true,tiktok=$3,youtube=$4,instagram=$5,payout_method=$6,payout_account=$7 WHERE id=$8',
      [pick('name', u.name, 100), cleanRole(b.role || u.role), pick('tiktok', u.tiktok, 100), pick('youtube', u.youtube, 100), pick('instagram', u.instagram, 100), pick('payout_method', u.payout_method, 50), pick('payout_account', u.payout_account, 100), u.id]);
  } catch (e) { console.error('profile_failed', e.message); return json({ error: 'Profil gagal disimpan, coba lagi ya.' }, 500); }
  return json({ ok: true, message: 'Profil tersimpan' });
}
