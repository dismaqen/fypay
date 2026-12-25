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
    const { rows } = await db().query(`SELECT c.id,c.brand_name,c.title,c.brief,c.hashtags,c.material_url,c.platforms,c.rate_per_1000,c.budget,c.platform_fee,c.creator_budget,c.spent,c.refunded_amount,c.min_views,c.max_views,c.cap_payout,c.deadline,c.status,c.status_reason,c.created_at,(SELECT COUNT(*)::int FROM submissions s WHERE s.campaign_id=c.id) AS submissions_count,(SELECT COALESCE(SUM(s.views),0) FROM submissions s WHERE s.campaign_id=c.id AND s.status='approved') AS approved_views FROM campaigns c WHERE c.status='active' AND (c.deadline IS NULL OR c.deadline>=CURRENT_DATE) ORDER BY c.id DESC`);
    return json({ campaigns: rows });
  } catch (e) { console.error('campaigns_get_failed', e.message); return json({ campaigns: [], error: 'Campaign gagal dimuat, coba refresh ya.' }, 500); }
}
export async function POST(req) {
 try {
  const u = await currentUser();
  if (!u) return json({ error: 'Login dulu untuk buat campaign' }, 401);
  if (!canBrand(u)) return json({ error: 'Akun ini bukan brand. Ubah peran di Profil jadi Brand/Keduanya.' }, 403);
  const b = await req.json().catch(() => ({}));
  const rate = Math.floor(Number(b.rate_per_1000)), budget = Math.floor(Number(b.budget));
  if (typeof b.title !== 'string' || !b.title.trim() || !(rate > 0) || rate > 1000000 || !(budget >= 10000) || budget > 1000000000) return json({ error: 'Judul, rate, dan budget minimal Rp10.000 wajib' }, 400);
  const material = String(b.material_url || '').trim();
  if (material && !/^https:\/\//.test(material)) return json({ error: 'Link materi harus diawali https://' }, 400);
  const platforms = String(b.platforms || 'TikTok').split(/[,/]/).map(x => x.trim()).filter(x => ['TikTok', 'Instagram Reels', 'Reels', 'YouTube Shorts', 'Shorts'].includes(x));
  if (!platforms.length) return json({ error: 'Platform harus TikTok, Instagram Reels, atau YouTube Shorts' }, 400);
  let deadline = null;
  if (b.deadline) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.deadline) || b.deadline < new Date().toISOString().slice(0, 10)) return json({ error: 'Deadline tidak boleh lewat dari hari ini' }, 400);
    deadline = b.deadline;
  }
  const min = Math.max(1, Math.floor(Number(b.min_views) || 1000));
  const max = Math.max(min, Math.floor(Number(b.max_views) || 2000000));
  const cap = Math.max(0, Math.floor(Number(b.cap_payout) || 0));
  const split = splitBudget(budget);
  const { rows } = await db().query(
    `INSERT INTO campaigns(owner_id,brand_name,title,brief,hashtags,material_url,platforms,rate_per_1000,budget,platform_fee,creator_budget,min_views,max_views,cap_payout,deadline,status)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'pending_funding') RETURNING *`,
    [u.id, String(b.brand_name || u.name || u.email).slice(0,100), b.title.trim().slice(0,200), String(b.brief || '').slice(0,5000), String(b.hashtags || '').slice(0,500), material.slice(0,1000), platforms.join(', '), rate, split.budget, split.platform_fee, split.creator_budget, min, max, cap, deadline]);
  return json({ campaign: rows[0], message: 'Campaign dibuat. Buka menu Deposit Budget, transfer ke akun deposit FYPay sesuai instruksi + kode unik, lalu kirim link bukti. Campaign aktif setelah deposit terkonfirmasi admin.' });
 } catch (e) { console.error('campaign_create_failed', e.message); return json({ error: 'Campaign gagal dibuat, coba lagi ya.' }, 500); }
}
