'use client';
import { useEffect, useState } from 'react';
const rp = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');
async function api(url, opt) { const r = await fetch(url, { headers: { 'content-type': 'application/json' }, ...opt }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Gagal'); return d; }
export default function Page() {
  const [user, setUser] = useState(null), [campaigns, setCampaigns] = useState([]), [view, setView] = useState('home');
  const [msg, setMsg] = useState(''), [form, setForm] = useState({}), [admin, setAdmin] = useState(null), [subs, setSubs] = useState([]);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  async function load() { const me = await api('/api/auth/me').catch(() => ({ user: null })); setUser(me.user); const c = await api('/api/campaigns').catch(() => ({ campaigns: [] })); setCampaigns(c.campaigns || []); if (me.user) { const s = await api('/api/submissions').catch(() => ({ submissions: [] })); setSubs(s.submissions || []); } }
  useEffect(() => { load(); }, []);
  function needLogin(role) { if (!user) { setForm(f => ({ ...f, role })); setView('auth'); } else setView(role === 'brand' ? 'brand' : 'campaigns'); }
  async function act(fn) { setMsg(''); try { const d = await fn(); setMsg(d.message || 'Berhasil'); await load(); } catch (e) { setMsg(e.message); } }
  return <div className="wrap">
    <nav><b style={{ color: '#c8f542' }}>FYPAY</b><span className="sp" />
      <button className="ghost" onClick={() => setView('campaigns')}>Campaign</button>
      {user ? <><button className="ghost" onClick={() => { setForm(user); setView('profile'); }}>Profil · {rp(user.balance)}</button>
        {user.isAdmin && <button className="ghost" onClick={async () => { setAdmin(await api('/api/admin')); setView('admin'); }}>Admin</button>}
        <button className="ghost" onClick={() => act(async () => { await api('/api/auth/logout', { method: 'POST' }); setView('home'); return {}; })}>Keluar</button></>
        : <button onClick={() => setView('auth')}>Masuk / Daftar</button>}
    </nav>
    {msg && <p className="ok">{msg}</p>}
    {view === 'home' && <><section className="hero"><h1>Posting klip,<br />dibayar dari <em>views.</em></h1>
      <p className="muted">Brand pasang campaign, clipper bikin klip TikTok, Reels, atau Shorts. Setiap 1.000 views terverifikasi jadi Rupiah.</p>
      <div className="cta"><button onClick={() => needLogin('brand')}>Buat Campaign<br /><small>Brand — daftar akun dulu</small></button>
        <button className="ghost" onClick={() => needLogin('clipper')}>Join Campaign<br /><small>Clipper — login/daftar dulu</small></button></div></section>
      <CampaignList campaigns={campaigns} user={user} needLogin={needLogin} form={form} set={set} act={act} /></>}
    {view === 'campaigns' && <><h2>Join Campaign</h2><CampaignList campaigns={campaigns} user={user} needLogin={needLogin} form={form} set={set} act={act} />
      {user && <div className="card"><h3>Klip saya</h3>{subs.map(s => <p key={s.id}>{s.title} — {s.status} — {s.views} views — {rp(s.payout)}</p>)}</div>}</>}
    {view === 'auth' && <div className="card"><h2>Daftar / Masuk</h2>
      <a href="/api/auth/google"><button style={{ width: '100%' }}>Lanjut dengan Google</button></a><p className="muted">atau email</p>
      <label>Nama</label><input onChange={e => set('name', e.target.value)} />
      <label>Email</label><input type="email" onChange={e => set('email', e.target.value)} />
      <label>Password</label><input type="password" onChange={e => set('password', e.target.value)} />
      <label>Peran</label><select value={form.role || 'clipper'} onChange={e => set('role', e.target.value)}><option value="clipper">Clipper</option><option value="brand">Brand</option></select>
      <button onClick={() => act(async () => { const d = await api('/api/auth/register', { method: 'POST', body: JSON.stringify(form) }); setView('verify'); return d; })}>Daftar akun</button>{' '}
      <button className="ghost" onClick={() => act(async () => { await api('/api/auth/login', { method: 'POST', body: JSON.stringify(form) }); setView('home'); return { message: 'Login berhasil' }; })}>Masuk</button></div>}
    {view === 'verify' && <div className="card"><h2>Verifikasi email</h2><p className="muted">Masukkan kode 6 digit yang dikirim ke email kamu.</p>
      <label>Email</label><input value={form.email || ''} onChange={e => set('email', e.target.value)} />
      <label>Kode</label><input onChange={e => set('code', e.target.value)} />
      <button onClick={() => act(async () => { await api('/api/auth/verify', { method: 'POST', body: JSON.stringify(form) }); setView('home'); return { message: 'Email terverifikasi' }; })}>Verifikasi</button></div>}
    {view === 'brand' && (user ? <div className="card"><h2>Buat Campaign</h2>
      {[['brand_name', 'Nama brand'], ['title', 'Judul campaign'], ['brief', 'Brief'], ['hashtags', 'Hashtag wajib'], ['material_url', 'Link materi'], ['platforms', 'Platform (TikTok/Reels/Shorts)']].map(([k, l]) => <div key={k}><label>{l}</label><input onChange={e => set(k, e.target.value)} /></div>)}
      <label>Rate per 1.000 views (Rp)</label><input type="number" onChange={e => set('rate_per_1000', e.target.value)} />
      <label>Budget total (Rp)</label><input type="number" onChange={e => set('budget', e.target.value)} />
      <label>Min views</label><input type="number" defaultValue="1000" onChange={e => set('min_views', e.target.value)} />
      <label>Max views per klip</label><input type="number" defaultValue="2000000" onChange={e => set('max_views', e.target.value)} />
      <label>Deadline</label><input type="date" onChange={e => set('deadline', e.target.value)} />
      <button onClick={() => act(async () => { await api('/api/campaigns', { method: 'POST', body: JSON.stringify(form) }); setView('campaigns'); return { message: 'Campaign tayang' }; })}>Tayangkan campaign</button></div>
      : <Gate go={() => needLogin('brand')} />)}
    {view === 'profile' && user && <div className="card"><h2>Profil</h2><p>{user.email} · saldo {rp(user.balance)}</p>
      {[['name', 'Nama'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['instagram', 'Instagram'], ['payout_method', 'Metode payout (DANA/OVO/GoPay/Bank)'], ['payout_account', 'Nomor akun payout']].map(([k, l]) => <div key={k}><label>{l}</label><input value={form[k] || ''} onChange={e => set(k, e.target.value)} /></div>)}
      <button onClick={() => act(() => api('/api/auth/me', { method: 'PUT', body: JSON.stringify(form) }))}>Simpan profil</button>
      <h3>Tarik saldo</h3><label>Jumlah (min Rp10.000)</label><input type="number" onChange={e => set('amount', e.target.value)} />
      <button onClick={() => act(() => api('/api/withdrawals', { method: 'POST', body: JSON.stringify(form) }))}>Tarik</button></div>}
    {view === 'admin' && user?.isAdmin && admin && <div><h2>Admin</h2>
      <div className="card"><h3>User</h3>{admin.users.map(u => <p key={u.id}>{u.email} · {u.role} · {u.verified ? 'terverifikasi' : 'belum'} · {rp(u.balance)} {!u.verified && <button onClick={() => act(() => api('/api/admin', { method: 'POST', body: JSON.stringify({ action: 'activateUser', id: u.id }) }))}>Aktifkan</button>}</p>)}</div>
      <div className="card"><h3>Review klip</h3>{admin.submissions.map(s => <p key={s.id}>{s.title} · {s.email} · <a href={s.clip_url}>{s.clip_url}</a> · {s.status}
        <input placeholder="views" type="number" onChange={e => set('views' + s.id, e.target.value)} />
        <button onClick={() => act(() => api('/api/admin', { method: 'POST', body: JSON.stringify({ action: 'review', id: s.id, status: 'approved', views: form['views' + s.id] }) }))}>Approve</button>{' '}
        <button className="ghost" onClick={() => act(() => api('/api/admin', { method: 'POST', body: JSON.stringify({ action: 'review', id: s.id, status: 'rejected', views: 0 }) }))}>Reject</button></p>)}</div>
      <div className="card"><h3>Penarikan</h3>{admin.withdrawals.map(w => <p key={w.id}>{w.email} · {rp(w.amount)} · {w.method} {w.account} · {w.status} <button onClick={() => act(() => api('/api/admin', { method: 'POST', body: JSON.stringify({ action: 'withdrawal', id: w.id, status: 'paid' }) }))}>Tandai dibayar</button></p>)}</div></div>}
    <footer className="muted" style={{ padding: '30px 0' }}>FYPay — posting klip, dibayar dari views. · <a href="/privacy">Kebijakan Privasi</a> · <a href="/terms">Syarat &amp; Ketentuan</a></footer>
  </div>;
}
function Gate({ go }) { return <div className="card"><h2>Login dulu</h2><p className="muted">Buat campaign wajib daftar/login akun dulu.</p><button onClick={go}>Masuk / Daftar</button></div>; }
function CampaignList({ campaigns, user, needLogin, form, set, act }) {
  return <><h2>Campaign aktif</h2>{!campaigns.length && <p className="muted">Belum ada campaign aktif.</p>}<div className="grid">
    {campaigns.map(c => <div className="card" key={c.id}><h3>{c.title}</h3><p className="muted">{c.brand_name} · {c.platforms}</p><p>{c.brief}</p>
      <p><b>{rp(c.rate_per_1000)}</b> / 1.000 views · budget {rp(c.budget)}</p><p className="muted">{c.hashtags}</p>
      {user ? <><input placeholder="Link klip TikTok/Reels/Shorts" onChange={e => set('clip' + c.id, e.target.value)} />
        <button onClick={() => act(() => api('/api/submissions', { method: 'POST', body: JSON.stringify({ campaign_id: c.id, clip_url: form['clip' + c.id], platform: c.platforms }) }))}>Join & submit klip</button></>
        : <button onClick={() => needLogin('clipper')}>Join Campaign</button>}</div>)}
  </div></>;
}
