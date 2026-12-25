import crypto from 'crypto';
import { db, ensureSchema, tx } from '@/lib/db';
import { currentUser, json, canBrand } from '@/lib/auth';

async function guard() {
  const u = await currentUser();
  if (!u) return { error: json({ error: 'Login dulu untuk deposit budget brand' }, 401) };
  if (!canBrand(u)) return { error: json({ error: 'Deposit budget khusus akun Brand. Ubah peran di Profil jadi Brand/Keduanya.' }, 403) };
  return { u };
}

export async function GET() {
  const { u, error } = await guard(); if (error) return error;
  try {
    await ensureSchema();
    const [methods, deposits] = await Promise.all([
      db().query(`SELECT id,kind,provider_name,account_number,account_name,instructions,sort_order FROM payment_methods WHERE is_active=true ORDER BY sort_order,id`),
      db().query(`SELECT d.*,c.title AS campaign_title,c.budget AS campaign_budget,c.funded_amount,c.status AS campaign_status FROM deposits d JOIN campaigns c ON c.id=d.campaign_id WHERE d.user_id=$1 ORDER BY d.id DESC`, [u.id]),
    ]);
    return json({ methods: methods.rows, deposits: deposits.rows });
  } catch (e) { console.error('deposits_get_failed', e.message); return json({ error: 'Data deposit gagal dimuat, coba refresh ya.' }, 500); }
}

// Buat instruksi deposit: nominal budget + kode unik 3 digit = total transfer.
// Kode unik hanya penanda identifikasi transfer, tidak dihitung sebagai budget campaign.
export async function POST(req) {
  const { u, error } = await guard(); if (error) return error;
  const b = await req.json().catch(() => ({}));
  const campaignId = Number(b.campaign_id), methodId = Number(b.payment_method_id);
  const amount = Math.floor(Number(b.amount));
  if (!Number.isInteger(campaignId) || !Number.isInteger(methodId) || !(amount > 0)) return json({ error: 'Pilih campaign, metode deposit, dan nominal yang valid ya.' }, 400);
  try {
    const deposit = await tx(async c => {
      const { rows: camps } = await c.query('SELECT * FROM campaigns WHERE id=$1 FOR UPDATE', [campaignId]);
      const camp = camps[0];
      if (!camp) throw new Error('Campaign tidak ditemukan');
      if (camp.owner_id !== u.id && !u.isAdmin) throw new Error('Campaign ini bukan milik akun kamu');
      if (camp.status !== 'pending_funding') throw new Error('Campaign ini tidak sedang menunggu dana');
      const remaining = Number(camp.budget) - Number(camp.funded_amount);
      if (remaining <= 0) throw new Error('Dana campaign sudah penuh');
      if (amount > remaining) throw new Error(`Nominal melebihi sisa budget yang perlu dideposit (${remaining}). Deposit maksimal sebesar sisa itu ya.`);
      const { rows: methods } = await c.query('SELECT * FROM payment_methods WHERE id=$1 AND is_active=true', [methodId]);
      const method = methods[0];
      if (!method) throw new Error('Metode deposit tidak tersedia. Admin mungkin belum mengatur akun deposit.');
      // Hindari total transfer yang sama persis dengan deposit pending lain di metode yang sama.
      let code = 0, total = 0;
      for (let i = 0; i < 30; i++) {
        code = crypto.randomInt(100, 1000); total = amount + code;
        const { rows: clash } = await c.query(`SELECT id FROM deposits WHERE payment_method_id=$1 AND total_amount=$2 AND status='pending' LIMIT 1`, [methodId, total]);
        if (!clash.length) break;
        code = 0;
      }
      if (!code) throw new Error('Kode unik gagal dibuat, coba lagi ya.');
      const label = `${method.kind === 'ewallet' ? 'E-wallet' : 'Bank'} ${method.provider_name}`;
      const { rows } = await c.query(
        `INSERT INTO deposits(user_id,campaign_id,payment_method_id,method_label,account_number,account_name,amount,unique_code,total_amount,status)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending') RETURNING *`,
        [u.id, campaignId, methodId, label, method.account_number, method.account_name, amount, code, total]);
      return { ...rows[0], campaign_title: camp.title, instructions: method.instructions || '' };
    });
    return json({ deposit, message: 'Instruksi deposit dibuat. Transfer sesuai total + kode unik, lalu kirim link bukti transfer.' });
  } catch (e) { return json({ error: e.message }, 400); }
}

// Konfirmasi deposit: brand mengirim link bukti transfer untuk deposit pending miliknya.
export async function PATCH(req) {
  const { u, error } = await guard(); if (error) return error;
  const b = await req.json().catch(() => ({}));
  const id = Number(b.id);
  const proof = String(b.proof_url || '').trim();
  if (!Number.isInteger(id)) return json({ error: 'Deposit tidak valid' }, 400);
  if (!/^https:\/\//.test(proof) || proof.length > 1000) return json({ error: 'Link bukti transfer harus diawali https:// (upload bukti ke Drive/Imgur lalu tempel linknya).' }, 400);
  try {
    await ensureSchema();
    const { rows } = await db().query(
      `UPDATE deposits SET proof_url=$1,note=$2,submitted_at=now() WHERE id=$3 AND user_id=$4 AND status='pending' RETURNING *`,
      [proof, String(b.note || '').slice(0, 500), id, u.id]);
    if (!rows.length) return json({ error: 'Deposit tidak ditemukan atau sudah diproses admin.' }, 400);
    return json({ deposit: rows[0], message: 'Konfirmasi deposit terkirim. Admin akan memeriksa bukti dan mengaktifkan campaign sesuai dana yang masuk.' });
  } catch (e) { console.error('deposits_patch_failed', e.message); return json({ error: 'Konfirmasi deposit gagal dikirim, coba lagi ya.' }, 500); }
}
