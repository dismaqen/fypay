# FYPay

Platform content rewards: brand buat campaign, clipper join campaign dan dibayar per 1.000 views (Rupiah).

## Stack gratis
- Next.js di Vercel (Hobby, gratis)
- Database Postgres gratis: Neon (neon.tech) atau Supabase
- Email verifikasi: Brevo gratis (300 email/hari)
- Login Google: Google Cloud OAuth (gratis)

## Deploy
1. Push repo ini ke GitHub (akun dismaqen), repo baru misalnya `fypay`.
2. Buka vercel.com, login pakai GitHub, **Add New Project**, pilih repo `fypay`, deploy.
3. Buat database gratis di neon.tech, salin connection string.
4. Di Vercel project → Settings → Environment Variables, isi semua dari `.env.example`:
   - `DATABASE_URL` dari Neon
   - `AUTH_SECRET` string acak panjang
   - `ADMIN_EMAIL` email owner (hanya email ini yang melihat menu Admin)
   - `NEXT_PUBLIC_APP_URL` URL Vercel, mis. `https://fypay.vercel.app`
   - `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` dari brevo.com (verifikasi email pengirim dulu)
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (lihat bawah)
5. Redeploy. Tabel database dibuat otomatis saat pertama dipakai.

## Login Google
1. console.cloud.google.com → buat project → APIs & Services → Credentials → OAuth client ID (Web application).
2. Authorized redirect URI: `https://DOMAIN-VERCEL/api/auth/google/callback`
3. Salin Client ID + Secret ke env Vercel, redeploy.

## Lokal
```bash
npm install
cp .env.example .env.local  # isi DATABASE_URL dll
npm run dev
```

## Alur
- Brand: daftar/login → Buat Campaign (brief, hashtag, materi, rate/1.000 views, budget, deadline).
- Clipper: daftar/login → Join Campaign → submit link klip TikTok/Reels/Shorts.
- Admin (owner): aktivasi user manual, review klip + isi views terverifikasi → payout otomatis ke saldo clipper (dibatasi budget & max views), proses penarikan.
- Fee platform tetap 10% dari budget total brand; 90% adalah budget kreator, kreator tidak dipotong.
- Deposit budget brand: admin mengatur akun deposit (bank/e-wallet: nama bank/e-wallet, nomor, atas nama, instruksi) di menu Admin → Akun Deposit Brand. Brand membuka menu Deposit Budget, memilih campaign + nominal + metode, mendapat total transfer = nominal + kode unik 3 digit, transfer, lalu mengirim link bukti. Admin mengonfirmasi/menolak deposit di menu Admin → Deposit Brand; deposit terkonfirmasi menambah `funded_amount` campaign dan campaign aktif begitu dana penuh. Nomor rekening tidak di-hardcode di kode — wajib diisi owner di admin.
- Brand/admin mereview klip dan mengisi views terverifikasi; payout masuk saldo kreator sekali saja, dibatasi min/max views, cap per klip, dan sisa budget kreator.
- Sisa budget kreator bisa diminta kembali brand; penarikan kreator dan refund brand diproses manual admin.
