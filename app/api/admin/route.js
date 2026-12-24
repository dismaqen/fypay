import { db, ensureSchema, tx } from '@/lib/db';
import { currentUser, json } from '@/lib/auth';
async function guard() { const u = await currentUser(); return u?.isAdmin ? u : null; }
export async function GET() {
  if (!await guard()) return json({ error: 'Khusus owner' }, 403);
  try { await ensureSchema(); } catch (e) { console.error('admin_get_failed', e.message); return json({ error: 'Data admin gagal dimuat.' }, 500); }
  const [users, campaigns, subs, wds] = await Promise.all([
    db().query('SELECT id,email,name,role,verified,balance,tiktok,youtube,instagram FROM users ORDER BY id DESC'),
    db().query('SELECT c.*,u.email AS owner_email FROM campaigns c JOIN users u ON u.id=c.owner_id ORDER BY c.id DESC'),
    db().query('SELECT s.*,c.title,u.email FROM submissions s JOIN campaigns c ON c.id=s.campaign_id JOIN users u ON u.id=s.user_id ORDER BY s.id DESC'),
    db().query('SELECT w.*,u.email,c.title AS campaign_title FROM withdrawals w JOIN users u ON u.id=w.user_id LEFT JOIN campaigns c ON c.id=w.campaign_id ORDER BY w.id DESC')]);
  const totals = await db().query(`SELECT COALESCE(SUM(platform_fee),0) fees,COALESCE(SUM(funded_amount),0) funded,COALESCE(SUM(spent),0) spent,COALESCE(SUM(refunded_amount),0) refunded FROM campaigns`);
  return json({ users: users.rows, campaigns: campaigns.rows, submissions: subs.rows, withdrawals: wds.rows, totals: totals.rows[0] });
}
export async function POST(req) {
  const admin = await guard(); if (!admin) return json({ error: 'Khusus owner' }, 403);
  const b = await req.json().catch(() => ({}));
  try {
    if (b.action === 'activateUser') { const r = await db().query('UPDATE users SET verified=true,verify_code=NULL WHERE id=$1', [b.id]); if (!r.rowCount) throw new Error('User tidak ditemukan'); }
    else if (b.action === 'confirmFunding') {
      await tx(async c => {
        const { rows } = await c.query('SELECT * FROM campaigns WHERE id=$1 FOR UPDATE', [b.id]);
        const camp = rows[0]; if (!camp) throw new Error('Campaign tidak ditemukan');
        if (camp.status !== 'pending_funding') throw new Error('Dana campaign ini sudah terkonfirmasi / statusnya bukan menunggu dana');
        if (Number(camp.funded_amount) >= Number(camp.budget)) throw new Error('Dana campaign sudah penuh, tidak perlu konfirmasi lagi');
        const amt = Math.min(Math.floor(Number(b.amount) || Number(camp.budget)), Number(camp.budget) - Number(camp.funded_amount));
        if (amt <= 0) throw new Error('Nominal dana tidak valid');
        const funded = Number(camp.funded_amount) + amt;
        const status = funded >= Number(camp.budget) ? 'active' : 'pending_funding';
        await c.query('UPDATE campaigns SET funded_amount=$1,funding_note=$2,status=$3 WHERE id=$4', [funded, b.note || 'Transfer manual terkonfirmasi', status, b.id]);
      });
    } else if (b.action === 'campaignStatus') {
      if (!['active','paused','ended','pending_funding','rejected'].includes(b.status)) return json({ error: 'Status tidak valid' }, 400);
      if (b.status === 'active') {
        const { rows } = await db().query('SELECT funded_amount,budget FROM campaigns WHERE id=$1', [b.id]);
        if (!rows[0] || Number(rows[0].funded_amount) < Number(rows[0].budget)) return json({ error: 'Dana brand belum penuh, campaign belum bisa aktif' }, 400);
      }
      const r = await db().query('UPDATE campaigns SET status=$1,status_reason=$2 WHERE id=$3', [b.status, String(b.note||'').slice(0,500), b.id]); if (!r.rowCount) throw new Error('Campaign tidak ditemukan');
    } else if (b.action === 'withdrawal') {
      if (!['paid','rejected'].includes(b.status)) return json({ error: 'Status tidak valid' }, 400);
      await tx(async c => {
        const { rows } = await c.query('SELECT * FROM withdrawals WHERE id=$1 FOR UPDATE', [b.id]);
        const w = rows[0]; if (!w) throw new Error('Penarikan tidak ditemukan');
        if (w.status !== 'pending') throw new Error('Penarikan sudah diproses');
        await c.query('UPDATE withdrawals SET status=$1,note=$2 WHERE id=$3', [b.status, b.note || '', b.id]);
        if (b.status === 'rejected' && w.kind === 'creator') await c.query('UPDATE users SET balance=balance+$1 WHERE id=$2', [w.amount, w.user_id]);
        if (b.status === 'paid' && w.kind === 'brand_refund') await c.query('UPDATE campaigns SET refunded_amount=refunded_amount+$1 WHERE id=$2', [w.amount, w.campaign_id]);
      });
    } else return json({ error: 'Aksi tidak dikenal' }, 400);
    return json({ ok: true, message: 'Berhasil diproses admin.' });
  } catch (e) { return json({ error: e.message }, 400); }
}
