import { db, ensureSchema, tx } from '@/lib/db';
import { currentUser, json, canClip } from '@/lib/auth';
import { payoutFor } from '@/lib/money';
export async function GET(req) {
  const u = await currentUser(); if (!u) return json({ error: 'Login dulu' }, 401);
  try { await ensureSchema(); } catch (e) { console.error('submissions_get_failed', e.message); return json({ error: 'Klip gagal dimuat, coba refresh ya.' }, 500); }
  const scope = new URL(req.url).searchParams.get('scope');
  if (scope === 'brand') {
    const { rows } = await db().query('SELECT s.*,c.title,c.brand_name,c.rate_per_1000,c.status AS campaign_status,c.owner_id,u.email,u.tiktok,u.youtube,u.instagram FROM submissions s JOIN campaigns c ON c.id=s.campaign_id JOIN users u ON u.id=s.user_id WHERE c.owner_id=$1 ORDER BY s.id DESC', [u.id]);
    return json({ submissions: rows });
  }
  const { rows } = await db().query('SELECT s.*,c.title,c.brand_name,c.rate_per_1000,c.status AS campaign_status FROM submissions s JOIN campaigns c ON c.id=s.campaign_id WHERE s.user_id=$1 ORDER BY s.id DESC', [u.id]);
  return json({ submissions: rows });
}
export async function POST(req) {
  const u = await currentUser(); if (!u) return json({ error: 'Login dulu untuk join campaign' }, 401);
  if (!canClip(u)) return json({ error: 'Akun ini bukan clipper. Ubah peran di Profil jadi Clipper/Keduanya.' }, 403);
  const b = await req.json().catch(() => ({}));
  if (!Number.isInteger(Number(b.campaign_id)) || Number(b.campaign_id) <= 0) return json({ error: 'Campaign tidak valid' }, 400);
  if (typeof b.clip_url !== 'string' || !/^https:\/\//.test(b.clip_url.trim()) || b.clip_url.length > 1000) return json({ error: 'Link klip harus https' }, 400);
  if (b.brief_ack !== true) return json({ error: 'Centang dulu: sudah baca brief & aturan campaign' }, 400);
  try {
    const out = await tx(async c => {
      const { rows: camps } = await c.query("SELECT * FROM campaigns WHERE id=$1 AND status='active' AND (deadline IS NULL OR deadline>=CURRENT_DATE) FOR UPDATE", [b.campaign_id]);
      if (!camps[0]) throw Object.assign(new Error('Campaign tidak aktif atau sudah deadline'), { status: 400 });
      if (camps[0].owner_id === u.id) throw Object.assign(new Error('Brand tidak bisa submit klip ke campaign sendiri'), { status: 400 });
      const allowed = String(camps[0].platforms || 'TikTok').split(/[,/]/).map(x => x.trim().toLowerCase());
      const plat = String(b.platform || 'TikTok');
      const platKey = plat.toLowerCase().includes('tiktok') ? 'tiktok' : plat.toLowerCase().includes('reels') || plat.toLowerCase().includes('instagram') ? 'reels' : plat.toLowerCase().includes('shorts') || plat.toLowerCase().includes('youtube') ? 'shorts' : '';
      if (!platKey || !allowed.some(a => a.includes(platKey) || (platKey === 'reels' && a.includes('instagram')) || (platKey === 'shorts' && a.includes('youtube'))))
        throw Object.assign(new Error(`Campaign ini hanya menerima klip ${camps[0].platforms}`), { status: 400 });
      const { rows } = await c.query('INSERT INTO submissions(campaign_id,user_id,clip_url,platform) VALUES($1,$2,$3,$4) RETURNING *', [Number(b.campaign_id), u.id, b.clip_url.trim(), plat]);
      return rows[0];
    });
    return json({ submission: out, message: 'Klip terkirim, menunggu review brand/admin.' });
  } catch (e) {
    if (e.code === '23505') return json({ error: 'Link klip ini sudah pernah disubmit ke campaign tersebut' }, 409);
    return json({ error: e.message }, e.status || 500);
  }
}
export async function PATCH(req) {
  // Review oleh brand pemilik campaign atau admin. Idempotent: hanya pending yang bisa diproses.
  const u = await currentUser(); if (!u) return json({ error: 'Login dulu' }, 401);
  const b = await req.json().catch(() => ({}));
  if (!['approved','rejected'].includes(b.status) || !Number.isInteger(Number(b.id)) || Number(b.id) <= 0) return json({ error: 'Status/klip tidak valid' }, 400);
  try {
    const out = await tx(async c => {
      const { rows } = await c.query('SELECT s.*,c.owner_id,c.rate_per_1000,c.creator_budget,c.spent,c.refunded_amount,c.min_views,c.max_views,c.cap_payout FROM submissions s JOIN campaigns c ON c.id=s.campaign_id WHERE s.id=$1 FOR UPDATE OF s,c', [b.id]);
      const s = rows[0]; if (!s) throw Object.assign(new Error('Klip tidak ditemukan'), { status: 404 });
      if (!u.isAdmin && s.owner_id !== u.id) throw Object.assign(new Error('Hanya brand pemilik campaign atau admin yang bisa review'), { status: 403 });
      if (s.status !== 'pending') throw Object.assign(new Error('Klip sudah direview, payout tidak diproses dua kali'), { status: 409 });
      const views = Math.max(0, Math.floor(Number(b.views) || 0));
      const remaining = Number(s.creator_budget) - Number(s.spent) - Number(s.refunded_amount || 0);
      const payout = b.status === 'approved' ? payoutFor({ views, rate_per_1000: s.rate_per_1000, min_views: s.min_views, max_views: s.max_views, cap_payout: s.cap_payout, remaining }) : 0;
      if (b.status === 'approved' && views < Number(s.min_views)) throw Object.assign(new Error(`Views belum mencapai minimum ${s.min_views}`), { status: 400 });
      if (b.status === 'approved' && payout <= 0) throw Object.assign(new Error('Budget kreator campaign sudah habis'), { status: 400 });
      const reason = String(b.reason || '').trim().slice(0, 500);
      if (b.status === 'rejected' && !reason) throw Object.assign(new Error('Isi alasan penolakan biar kreator tahu yang harus diperbaiki'), { status: 400 });
      const payment_status = b.status === 'approved' && payout > 0 ? 'credited' : 'not_paid';
      await c.query('UPDATE submissions SET status=$1,views=$2,payout=$3,reviewed_by=$4,reviewed_at=now(),payment_status=$5,review_reason=$6 WHERE id=$7', [b.status, views, payout, u.id, payment_status, reason, b.id]);
      if (payout > 0) {
        await c.query('UPDATE users SET balance=balance+$1 WHERE id=$2', [payout, s.user_id]);
        await c.query('UPDATE campaigns SET spent=spent+$1 WHERE id=$2', [payout, s.campaign_id]);
      }
      return { payout, views };
    });
    return json({ ok: true, ...out, message: b.status === 'approved' ? `Klip disetujui, payout Rp${out.payout.toLocaleString('id-ID')} masuk saldo kreator.` : 'Klip ditolak.' });
  } catch (e) { return json({ error: e.message }, e.status || 500); }
}
