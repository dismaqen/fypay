export const metadata = { title: 'Syarat & Ketentuan — FYPay', description: 'Syarat dan ketentuan penggunaan FYPay untuk brand dan clipper.' };

export default function TermsPage() {
  return (
    <main className="wrap">
      <nav><a href="/" style={{ color: '#c8f542', fontWeight: 800, textDecoration: 'none' }}>FYPAY</a></nav>
      <h1>Syarat &amp; Ketentuan</h1>
      <p className="muted">Terakhir diperbarui: 24 Desember 2026</p>

      <p>Dengan mendaftar dan memakai FYPay, kamu menyetujui syarat berikut. FYPay menghubungkan brand yang memasang campaign klip dengan clipper yang membuat klip TikTok, Instagram Reels, atau YouTube Shorts dan dibayar berdasarkan views terverifikasi.</p>

      <h2>Akun</h2>
      <ul>
        <li>Buat campaign dan join campaign wajib punya akun FYPay, daftar dengan email atau login Google.</li>
        <li>Satu orang satu akun. Data profil, termasuk username TikTok, YouTube, dan Instagram, harus milikmu sendiri dan benar.</li>
        <li>Jaga kerahasiaan kata sandi dan akses email/Google kamu. Aktivitas dari akunmu adalah tanggung jawabmu.</li>
      </ul>

      <h2>Untuk brand</h2>
      <ul>
        <li>Brand mengatur campaign sendiri: brief, hashtag wajib, tautan materi, platform, rate per 1.000 views, budget total, batas views, dan deadline.</li>
        <li>Fee platform FYPay 10% dari budget total brand; 90% sisanya adalah budget kreator dan kreator tidak dipotong lagi.</li>
        <li>Dana brand didepositkan manual ke akun deposit FYPay (bank/e-wallet) yang tampil di halaman Deposit Budget, memakai nominal + kode unik sesuai instruksi, lalu brand mengirim link bukti transfer. Deposit dicatat per campaign dan campaign hanya aktif setelah deposit terkonfirmasi admin dan dana penuh. Pastikan nomor tujuan dan total transfer persis seperti instruksi; kesalahan transfer di luar instruksi adalah tanggung jawab brand. Sisa budget kreator yang tidak terpakai dapat diminta kembali oleh brand dan diproses manual; fee platform tidak dikembalikan setelah campaign aktif.</li>
        <li>Budget kreator dipakai membayar clipper sesuai rate yang tertera. Campaign berhenti menghasilkan payout baru bila budget kreator habis atau deadline lewat.</li>
        <li>Brief dan materi tidak boleh melanggar hukum, hak cipta pihak lain, atau kebijakan platform tujuan.</li>
      </ul>

      <h2>Untuk clipper</h2>
      <ul>
        <li>Klip harus mengikuti brief campaign, memakai hashtag wajib, dan diunggah dari akun sosial media yang terdaftar di profilmu.</li>
        <li>Klip harus hasil editmu sendiri dari materi campaign, bukan unggahan ulang mentah, bukan klip milik orang lain, dan tidak boleh memakai views palsu, bot, atau cara curang lain.</li>
        <li>Klip yang tidak sesuai brief, melanggar kebijakan platform, atau terdeteksi curang dapat ditolak dan tidak menghasilkan payout.</li>
      </ul>

      <h2>Views dan payout</h2>
      <ul>
        <li>Payout dihitung dari views terverifikasi sesuai rate campaign, dengan batas minimum dan maksimum views per klip yang tertera di campaign.</li>
        <li>Angka views dapat berubah mengikuti data platform dan pemeriksaan admin. Keputusan verifikasi admin bersifat final untuk perhitungan payout.</li>
        <li>Saldo dapat ditarik ke metode payout yang kamu daftarkan (misalnya DANA, OVO, GoPay, atau bank) setelah mencapai batas minimum penarikan yang berlaku. Pastikan nomor akun payout benar; kesalahan nomor adalah tanggung jawab pemilik akun.</li>
      </ul>

      <h2>Larangan</h2>
      <ul>
        <li>Dilarang membuat akun ganda, memanipulasi views, mengirim klip yang sama berulang kali, atau menguras budget campaign dengan cara tidak wajar.</li>
        <li>Dilarang mengunggah konten yang melanggar hukum, menipu, atau melanggar hak pihak lain.</li>
        <li>Pelanggaran dapat berakibat penolakan klip, pembekuan saldo hasil pelanggaran, dan penutupan akun.</li>
      </ul>

      <h2>Perubahan layanan</h2>
      <p>FYPay dapat mengubah fitur, rate, atau syarat ini. Perubahan penting akan diumumkan di situs. Pemakaian berlanjut setelah perubahan berarti kamu menyetujui syarat yang baru.</p>

      <h2>Kontak admin</h2>
      <p>Pertanyaan soal campaign, payout, atau akun: <a href="mailto:muhammadnurmarifat13@gmail.com">muhammadnurmarifat13@gmail.com</a></p>

      <footer className="muted" style={{ padding: '30px 0' }}>
        <a href="/">Beranda</a> · <a href="/privacy">Kebijakan Privasi</a>
      </footer>
    </main>
  );
}
