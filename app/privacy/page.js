export const metadata = { title: 'Kebijakan Privasi — FYPay', description: 'Kebijakan privasi FYPay: data akun, klip, views, dan payout.' };

export default function PrivacyPage() {
  return (
    <main className="wrap">
      <nav><a href="/" style={{ color: '#c8f542', fontWeight: 800, textDecoration: 'none' }}>FYPAY</a></nav>
      <h1>Kebijakan Privasi</h1>
      <p className="muted">Terakhir diperbarui: 24 Desember 2026</p>

      <p>FYPay adalah platform campaign klip: brand memasang campaign, clipper membuat dan mengirim klip TikTok, Instagram Reels, atau YouTube Shorts, lalu dibayar berdasarkan views terverifikasi. Halaman ini menjelaskan data apa yang kami kumpulkan dan untuk apa.</p>

      <h2>Data yang kami kumpulkan</h2>
      <ul>
        <li><b>Data akun:</b> nama, alamat email, peran akun (brand atau clipper), dan kata sandi yang disimpan dalam bentuk ter-hash, bukan teks asli.</li>
        <li><b>Login Google:</b> bila kamu masuk dengan Google, kami menerima nama dan alamat email dari akun Google kamu untuk membuat dan mengenali akun FYPay. Kami tidak menerima kata sandi Google kamu.</li>
        <li><b>Profil sosial media:</b> username TikTok, YouTube, dan Instagram yang kamu isi sendiri di profil, untuk mencocokkan klip yang kamu kirim dengan akunmu.</li>
        <li><b>Klip dan views:</b> tautan klip yang kamu submit, platform-nya, jumlah views, dan status review (menunggu, disetujui, atau ditolak).</li>
        <li><b>Payout:</b> saldo, riwayat penghasilan per klip, metode payout (misalnya DANA, OVO, GoPay, atau bank), nomor akun payout yang kamu isi, dan riwayat penarikan saldo.</li>
        <li><b>Campaign brand:</b> nama brand, brief, hashtag, tautan materi, rate per 1.000 views, dan budget campaign.</li>
      </ul>

      <h2>Cookie sesi</h2>
      <p>Kami memakai cookie sesi agar kamu tetap masuk setelah login. Cookie ini hanya untuk mengenali sesi akunmu di FYPay, bukan untuk iklan atau pelacakan lintas situs.</p>

      <h2>Untuk apa data dipakai</h2>
      <ul>
        <li>Membuat dan mengamankan akun, termasuk mengirim kode verifikasi ke email kamu.</li>
        <li>Menjalankan campaign: menampilkan campaign, menerima submit klip, memeriksa views, dan menghitung payout.</li>
        <li>Memproses penarikan saldo ke metode payout yang kamu pilih.</li>
        <li>Mencegah penyalahgunaan, misalnya klip duplikat, views palsu, atau akun ganda untuk menguras budget campaign.</li>
      </ul>

      <h2>Kami tidak menjual data</h2>
      <p>Kami tidak menjual data pribadi kamu ke pihak mana pun. Data hanya dibagikan seperlunya untuk menjalankan layanan, misalnya ke penyedia hosting, database, dan pengiriman email verifikasi, serta bila diwajibkan oleh hukum.</p>

      <h2>Hak kamu</h2>
      <p>Kamu bisa meminta melihat, memperbaiki, atau menghapus data akunmu dengan menghubungi admin. Penghapusan akun dapat ditunda bila masih ada saldo, penarikan, atau sengketa campaign yang belum selesai.</p>

      <h2>Kontak admin</h2>
      <p>Pertanyaan soal privasi atau data akun: <a href="mailto:muhammadnurmarifat13@gmail.com">muhammadnurmarifat13@gmail.com</a></p>

      <footer className="muted" style={{ padding: '30px 0' }}>
        <a href="/">Beranda</a> · <a href="/terms">Syarat &amp; Ketentuan</a>
      </footer>
    </main>
  );
}
