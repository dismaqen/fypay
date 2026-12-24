import { currentUser, json, cleanRole } from '@/lib/auth'; import { db } from '@/lib/db';
export async function GET() { try { return json({ user: await currentUser() }); } catch (e) { return json({ user: null, error: e.message }); } }
export async function PUT(req) {
  const u = await currentUser(); if (!u) return json({ error: 'Login dulu' }, 401);
  const b = await req.json().catch(() => ({}));
  await db().query('UPDATE users SET name=$1,role=$2,tiktok=$3,youtube=$4,instagram=$5,payout_method=$6,payout_account=$7 WHERE id=$8',
    [b.name || '', cleanRole(b.role || u.role), b.tiktok || '', b.youtube || '', b.instagram || '', b.payout_method || '', b.payout_account || '', u.id]);
  return json({ ok: true, message: 'Profil tersimpan' });
}
