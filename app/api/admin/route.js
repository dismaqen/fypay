import { db, ensureSchema, tx } from '@/lib/db';
import { currentUser, json } from '@/lib/auth';
async function guard() { const u = await currentUser(); return u?.isAdmin ? u : null; }
export async function GET() {
  if (!await guard()) return json({ error: 'Khusus owner' }, 403);
  try { await ensureSchema(); } catch (e) { console.error('admin_get_failed', e.message); return json({ error: 'Data admin gagal dimuat.' }, 500); }
  const [users, campaigns, subs, wds, methods, deposits] = await Promise.all([
    db().query('SELECT id,email,name,role,verified,balance,tiktok,youtube,instagram FROM users ORDER BY id DESC'),
    db().query('SELECT c.*,u.email AS owner_email FROM campaigns c JOIN users u ON u.id=c.owner_id ORDER BY c.id DESC'),
    db().query('SELECT s.*,c.title,u.email FROM submissions s JOIN campaigns c ON c.id=s.campaign_id JOIN users u ON u.id=s.user_id ORDER BY s.id DESC'),
    db().query('SELECT w.*,u.email,c.title AS campaign_title FROM withdrawals w JOIN users u ON u.id=w.user_id LEFT JOIN campaigns c ON c.id=w.campaign_id ORDER BY w.id DESC'),
    db().query('SELECT * FROM payment_methods ORDER BY sort_order,id'),
    db().query(`SELECT d.*,u.email,c.title AS campaign_title,c.budget AS campaign_budget,c.funded_amount FROM deposits d JOIN users u ON u.id=d.user_id JOIN campaigns c ON c.id=d.campaign_id ORDER BY CASE WHEN d.status='pending' THEN 0 ELSE 1 END,d.id DESC`)]);
  const totals = await db().query(`SELECT COALESCE(SUM(platform_fee),0) fees,COALESCE(SUM(funded_amount),0) funded,COALESCE(SUM(spent),0) spent,COALESCE(SUM(refunded_amount),0) refunded FROM campaigns`);
  return json({ users: users.rows, campaigns: campaigns.rows, submissions: subs.rows, withdrawals: wds.rows, paymentMethods: methods.rows, deposits: deposits.rows, totals: totals.rows[0] });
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
    } else if (b.action === 'savePaymentMethod') {
      const kind = b.kind === 'ewallet' ? 'ewallet' : 'bank';
      const provider = String(b.provider_name || '').trim().slice(0, 80);
      const accountNumber = String(b.account_number || '').trim().slice(0, 40);
      const accountName = String(b.account_name || '').trim().slice(0, 100);
      const instructions = String(b.instructions || '').trim().slice(0, 1000);
      const sortOrder = Math.max(0, Math.min(999, Math.floor(Number(b.sort_order) || 0)));
      if (!provider || !accountName) return json({ error: 'Nama bank/e-wallet dan atas nama wajib diisi.' }, 400);
      if (!/^[+0-9][0-9\s-]{4,38}$/.test(accountNumber)) return json({ error: 'Nomor rekening/e-wallet tidak valid (angka, spasi, strip, atau awalan + saja).' }, 400);
      if (b.id) {
        const r = await db().query(`UPDATE payment_methods SET kind=$1,provider_name=$2,account_number=$3,account_name=$4,instructions=$5,is_active=$6,sort_order=$7,updated_at=now() WHERE id=$8`,
          [kind, provider, accountNumber, accountName, instructions, b.is_active !== false, sortOrder, b.id]);
        if (!r.rowCount) throw new Error('Akun deposit tidak ditemukan');
      } else {
        await db().query(`INSERT INTO payment_methods(kind,provider_name,account_number,account_name,instructions,is_active,sort_order) VALUES($1,$2,$3,$4,$5,$6,$7)`,
          [kind, provider, accountNumber, accountName, instructions, b.is_active !== false, sortOrder]);
      }
    } else if (b.action === 'togglePaymentMethod') {
      const r = await db().query('UPDATE payment_methods SET is_active=NOT is_active,updated_at=now() WHERE id=$1', [b.id]);
      if (!r.rowCount) throw new Error('Akun deposit tidak ditemukan');
    } else if (b.action === 'reviewDeposit') {
      if (!['confirmed', 'rejected'].includes(b.status)) return json({ error: 'Status deposit tidak valid' }, 400);
      await tx(async c => {
        const { rows } = await c.query('SELECT * FROM deposits WHERE id=$1 FOR UPDATE', [b.id]);
        const dep = rows[0]; if (!dep) throw new Error('Deposit tidak ditemukan');
        if (dep.status !== 'pending') throw new Error('Deposit sudah diproses');
        if (b.status === 'confirmed') {
          if (!dep.proof_url) throw new Error('Brand belum mengirim link bukti transfer');
          const { rows: camps } = await c.query('SELECT * FROM campaigns WHERE id=$1 FOR UPDATE', [dep.campaign_id]);
          const camp = camps[0]; if (!camp) throw new Error('Campaign tidak ditemukan');
          if (camp.status !== 'pending_funding') throw new Error('Campaign tidak sedang menunggu dana');
          const remaining = Number(camp.budget) - Number(camp.funded_amount);
          if (Number(dep.amount) > remaining) throw new Error('Nominal deposit melebihi sisa budget campaign. Tolak deposit ini dan minta brand deposit sebesar sisa budget.');
          const funded = Number(camp.funded_amount) + Number(dep.amount);
          const status = funded >= Number(camp.budget) ? 'active' : 'pending_funding';
          await c.query('UPDATE campaigns SET funded_amount=$1,funding_note=$2,status=$3 WHERE id=$4',
            [funded, `Deposit #${dep.id} terkonfirmasi (total transfer ${dep.total_amount}, kode unik ${dep.unique_code})`, status, camp.id]);
        }
        await c.query(`UPDATE deposits SET status=$1,review_note=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$4`,
          [b.status, String(b.note || '').slice(0, 500), admin.id, dep.id]);
      });
    } else return json({ error: 'Aksi tidak dikenal' }, 400);
    return json({ ok: true, message: 'Berhasil diproses admin.' });
  } catch (e) { return json({ error: e.message }, 400); }
}
