import { db, ensureSchema } from '@/lib/db';
import { currentUser, json, canBrand } from '@/lib/auth';
import { splitBudget } from '@/lib/money';
export async function GET(req) {
  try {
    await ensureSchema();
    const u = await currentUser();
    const mine = new URL(req.url).searchParams.get('mine') === '1';
    if (mine) {
      if (!u) return json({ error: 'Login dulu' }, 401);
      const { rows } = await db().query('SELECT * FROM campaigns WHERE owner_id=$1 ORDER BY id DESC', [u.id]);
      return json({ campaigns: rows });
    }
    const { rows } = await db().query(`SELECT id,brand_name,title,brief,hashtags,material_url,platforms,rate_per_1000,budget,platform_fee,creator_budget,spent,min_views,max_views,cap_payout,deadline,status,created_at FROM campaigns WHERE status='active' AND (deadline IS NULL OR deadline>=CURRENT_DATE) ORDER BY id DESC`);
    return json({ campaigns: rows });
  } catch (e) { return json({ campaigns: [], error: e.message }); }
}
export async function POST(req) {
  const u = await currentUser();
  if (!u) return json({ error: 'Login dulu untuk buat campaign' }, 401);
  if (!canBrand(u)) return json({ error: 'Akun ini bukan brand. Ubah peran di Profil jadi Brand/Keduanya.' }, 403);
  const b = await req.json().catch(() => ({}));
  const rate = Math.floor(Number(b.rate_per_1000)), budget = Math.floor(Number(b.budget));
  if (!b.title?.trim() || !(rate > 0) || !(budget >= 10000)) return json({ error: 'Judul, rate, dan budget minimal Rp10.000 wajib' }, 400);
  const min = Math.max(1, Math.floor(Number(b.min_views) || 1000));
  const max = Math.max(min, Math.floor(Number(b.max_views) || 2000000));
  const cap = Math.max(0, Math.floor(Number(b.cap_payout) || 0));
  const split = splitBudget(budget);
  const { rows } = await db().query(
    `INSERT INTO campaigns(owner_id,brand_name,title,brief,hashtags,material_url,platforms,rate_per_1000,budget,platform_fee,creator_budget,min_views,max_views,cap_payout,deadline,status)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'pending_funding') RETURNING *`,
    [u.id, b.brand_name || u.name || u.email, b.title.trim(), b.brief || '', b.hashtags || '', b.material_url || '', b.platforms || 'TikTok', rate, split.budget, split.platform_fee, split.creator_budget, min, max, cap, b.deadline || null]);
  return json({ campaign: rows[0], message: 'Campaign dibuat. Transfer budget manual ke admin, campaign aktif setelah dana terkonfirmasi.' });
}
