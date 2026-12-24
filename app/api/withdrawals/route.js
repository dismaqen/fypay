import { db, ensureSchema, tx } from '@/lib/db';
import { currentUser, json } from '@/lib/auth';
export async function GET() {
  const u = await currentUser(); if (!u) return json({ error: 'Login dulu' }, 401);
  try { await ensureSchema(); } catch (e) { console.error('withdrawals_get_failed', e.message); return json({ error: 'Riwayat penarikan gagal dimuat.' }, 500); }
  const { rows } = await db().query('SELECT w.*,c.title AS campaign_title FROM withdrawals w LEFT JOIN campaigns c ON c.id=w.campaign_id WHERE w.user_id=$1 ORDER BY w.id DESC', [u.id]);
  return json({ withdrawals: rows });
}
export async function POST(req) {
  const u = await currentUser(); if (!u) return json({ error: 'Login dulu' }, 401);
  const b = await req.json().catch(() => ({}));
  const method = String(b.method || u.payout_method || '').slice(0, 50), account = String(b.account || u.payout_account || '').slice(0, 100);
  if (!method || !account) return json({ error: 'Isi metode dan nomor akun payout di Profil dulu' }, 400);
  try {
    if (b.kind === 'brand_refund') {
      const out = await tx(async c => {
        const { rows } = await c.query('SELECT * FROM campaigns WHERE id=$1 AND owner_id=$2 FOR UPDATE', [b.campaign_id, u.id]);
        const camp = rows[0]; if (!camp) throw Object.assign(new Error('Campaign tidak ditemukan'), { status: 404 });
        if (!['active','paused','ended','pending_funding'].includes(camp.status)) throw Object.assign(new Error('Status campaign tidak bisa ditarik'), { status: 400 });
        const pending = await c.query("SELECT COALESCE(SUM(amount),0) s FROM withdrawals WHERE campaign_id=$1 AND kind='brand_refund' AND status='pending'", [camp.id]);
        const available = Number(camp.funded_amount) - Number(camp.platform_fee) - Number(camp.spent) - Number(camp.refunded_amount) - Number(pending.rows[0].s);
        const amt = Math.floor(Number(b.amount) || available);
        if (!(amt > 0) || amt > available) throw Object.assign(new Error(`Sisa budget yang bisa ditarik Rp${Math.max(0,available).toLocaleString('id-ID')}`), { status: 400 });
        const { rows: w } = await c.query("INSERT INTO withdrawals(user_id,amount,method,account,kind,campaign_id) VALUES($1,$2,$3,$4,'brand_refund',$5) RETURNING *", [u.id, amt, method, account, camp.id]);
        return w[0];
      });
      return json({ withdrawal: out, message: 'Permintaan tarik sisa budget terkirim, diproses manual admin.' });
    }
    const amt = Math.floor(Number(b.amount) || 0);
    if (amt < 10000) return json({ error: 'Minimal penarikan Rp10.000' }, 400);
    const out = await tx(async c => {
      const { rows } = await c.query('UPDATE users SET balance=balance-$1 WHERE id=$2 AND balance>=$1 RETURNING balance', [amt, u.id]);
      if (!rows[0]) throw Object.assign(new Error('Saldo tidak cukup'), { status: 400 });
      const { rows: w } = await c.query("INSERT INTO withdrawals(user_id,amount,method,account,kind) VALUES($1,$2,$3,$4,'creator') RETURNING *", [u.id, amt, method, account]);
      return w[0];
    });
    return json({ withdrawal: out, message: 'Penarikan terkirim, diproses manual admin.' });
  } catch (e) { return json({ error: e.message }, e.status || 500); }
}
