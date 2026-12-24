import { currentUser, json, cleanRole } from '@/lib/auth'; import { db } from '@/lib/db';
export async function GET() { try { return json({ user: await currentUser() }); } catch (e) { return json({ user: null, error: e.message }); } }
export async function PUT(req) {
  const u = await currentUser(); if (!u) return json({ error: 'Login dulu' }, 401);
  const b = await req.json().catch(() => ({}));
  const pick=(k,cur)=>b[k]===undefined?cur||'':b[k];
  await db().query('UPDATE users SET name=$1,role=$2,role_chosen=true,tiktok=$3,youtube=$4,instagram=$5,payout_method=$6,payout_account=$7 WHERE id=$8',
    [pick('name',u.name), cleanRole(b.role || u.role), pick('tiktok',u.tiktok), pick('youtube',u.youtube), pick('instagram',u.instagram), pick('payout_method',u.payout_method), pick('payout_account',u.payout_account), u.id]);
  return json({ ok: true, message: 'Profil tersimpan' });
}
