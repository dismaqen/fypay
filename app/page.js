'use client';
import { useEffect, useMemo, useState } from 'react';
const rp=n=>'Rp'+Number(n||0).toLocaleString('id-ID');
const num=n=>Number(n||0).toLocaleString('id-ID');
async function api(url,opt){const r=await fetch(url,{headers:{'content-type':'application/json'},...opt});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Gagal');return d;}
const roleLabel=r=>({brand:'Brand',clipper:'Clipper',both:'Brand + Clipper'}[r]||'Belum pilih peran');
const statusLabel=s=>({active:'Aktif',pending_funding:'Menunggu dana',paused:'Jeda',ended:'Selesai',rejected:'Ditolak',pending:'Menunggu review',approved:'Disetujui',paid:'Dibayar'}[s]||s);
const badgeClass=s=>s==='active'||s==='approved'||s==='paid'?'badge green':s==='rejected'?'badge red':'badge amber';
const remaining=c=>Math.max(0,Number(c.creator_budget||0)-Number(c.spent||0)-Number(c.refunded_amount||0));
const fmtDate=d=>d?new Date(d).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}):'Tanpa deadline';

export default function Page(){
 const [user,setUser]=useState(null),[campaigns,setCampaigns]=useState([]),[myCampaigns,setMyCampaigns]=useState([]);
 const [view,setView]=useState('home'),[msg,setMsg]=useState(''),[form,setForm]=useState({}),[loading,setLoading]=useState(true);
 const [admin,setAdmin]=useState(null),[subs,setSubs]=useState([]),[brandSubs,setBrandSubs]=useState([]),[wds,setWds]=useState([]);
 const [selected,setSelected]=useState(null),[query,setQuery]=useState(''),[platform,setPlatform]=useState('all'),[sort,setSort]=useState('new'),[authMode,setAuthMode]=useState('login');
 const set=(k,v)=>setForm(f=>({...f,[k]:v}));
 async function load(){
  const me=await api('/api/auth/me').catch(()=>({user:null}));setUser(me.user);
  if(me.user)setView(v=>v==='home'||v==='auth'?'dashboard':v);
  const c=await api('/api/campaigns').catch(()=>({campaigns:[]}));setCampaigns(c.campaigns||[]);
  if(me.user){
   const [s,bs,mc,w]=await Promise.all([api('/api/submissions').catch(()=>({submissions:[]})),api('/api/submissions?scope=brand').catch(()=>({submissions:[]})),api('/api/campaigns?mine=1').catch(()=>({campaigns:[]})),api('/api/withdrawals').catch(()=>({withdrawals:[]}))]);
   setSubs(s.submissions||[]);setBrandSubs(bs.submissions||[]);setMyCampaigns(mc.campaigns||[]);setWds(w.withdrawals||[]);
   if(me.user.isAdmin)setAdmin(await api('/api/admin').catch(()=>null));
  } else {setSubs([]);setBrandSubs([]);setMyCampaigns([]);setWds([]);setAdmin(null);}
  setLoading(false);
 }
 useEffect(()=>{const q=new URLSearchParams(location.search);if(q.get('error')==='google')setMsg('Login Google gagal, coba lagi ya.');
  load().then(()=>{const v=q.get('view');if(v)setView(v);});},[]);
 function go(v){setView(v);window.scrollTo({top:0,behavior:'smooth'});}
 function needLogin(role){if(!user){setForm(f=>({...f,role}));setAuthMode('register');go('auth');return;}
  if(!user.role_chosen){go('dashboard');setMsg('Pilih peran dulu ya: Brand, Clipper, atau Keduanya.');return;}
  if(role==='brand'&&!(user.role==='brand'||user.role==='both'||user.isAdmin)){go('dashboard');setMsg('Akun kamu peran Clipper. Ganti peran di Profil kalau mau buat campaign.');return;}
  go(role==='brand'?'brand':'marketplace');}
 async function chooseRole(role){await act(async()=>{await api('/api/auth/me',{method:'PUT',body:JSON.stringify({role})});setView(role==='brand'?'brand':'dashboard');return{message:'Peran tersimpan: '+roleLabel(role)};});}
 async function act(fn){setMsg('');try{const d=await fn();setMsg(d.message||'Berhasil');await load();return d;}catch(e){setMsg(e.message);}}
 const filtered=useMemo(()=>{let rows=campaigns.filter(c=>(platform==='all'||String(c.platforms||'').toLowerCase().includes(platform))&&(`${c.title} ${c.brand_name} ${c.brief} ${c.hashtags}`.toLowerCase().includes(query.toLowerCase())));
  if(sort==='rate')rows=[...rows].sort((a,b)=>b.rate_per_1000-a.rate_per_1000);
  if(sort==='budget')rows=[...rows].sort((a,b)=>remaining(b)-remaining(a));
  if(sort==='deadline')rows=[...rows].sort((a,b)=>new Date(a.deadline||'2999-01-01')-new Date(b.deadline||'2999-01-01'));
  return rows;},[campaigns,query,platform,sort]);
 const totalBudget=campaigns.reduce((a,c)=>a+remaining(c),0),topRate=Math.max(0,...campaigns.map(c=>Number(c.rate_per_1000||0)));
 const pendingSubs=subs.filter(s=>s.status==='pending').length,totalViews=subs.reduce((a,s)=>a+Number(s.views||0),0),totalPayout=subs.reduce((a,s)=>a+Number(s.payout||0),0);
 const budget=Number(form.budget||0),fee=Math.floor(budget*.10);
 const navBtn=(v,label,hide)=> <button className={`${view===v?'on':''} ${hide?'hide-m':''}`} onClick={()=>go(v)}>{label}</button>;

 return <><header className="topbar"><div className="topbar-in">
  <div className="logo" onClick={()=>go(user?'dashboard':'home')}>FYP<span>AY</span></div><span className="sp"/>
  <nav className="navlinks">
   {navBtn('marketplace','Marketplace')}
   {!user&&<>{navBtn('how','Cara Kerja',1)}<button onClick={()=>{setAuthMode('login');go('auth');}}>Masuk</button><button className="balance-pill" onClick={()=>{setAuthMode('register');go('auth');}}>Daftar Gratis</button></>}
   {user&&<>{navBtn('dashboard','Dashboard')}{navBtn('myclips','Klip Saya',1)}{navBtn('brand','Brand',1)}
    <button className="balance-pill" onClick={()=>go('wallet')}>{rp(user.balance)}</button>
    <button className="hide-m" onClick={()=>{setForm(user);go('profile');}}>Profil</button>
    {user.isAdmin&&navBtn('admin','Admin')}
    <button className="hide-m" onClick={()=>act(async()=>{await api('/api/auth/logout',{method:'POST'});setUser(null);setView('home');return{message:'Sampai jumpa!'};})}>Logout</button></>}
  </nav></div></header>
 <main className="wrap">
  {loading&&<div className="toast">Memuat FYPay…</div>}{msg&&<div className="toast">{msg}</div>}

  {view==='home'&&<>
   <section className="hero"><div>
    <span className="eyebrow">● Content rewards dalam Rupiah</span>
    <h1>Posting klip,<br/>dibayar dari <em>views.</em></h1>
    <p className="lead">Brand pasang campaign, clipper bikin klip TikTok, Reels, atau Shorts. Setiap 1.000 views terverifikasi berubah jadi saldo. Fee platform cuma 10% dari budget brand — kreator tidak dipotong.</p>
    <div className="cta"><button onClick={()=>needLogin('clipper')}>Mulai Jadi Clipper<small>Lihat campaign & submit klip</small></button>
    <button className="ghost" onClick={()=>needLogin('brand')}>Buat Campaign<small>Untuk brand & bisnis</small></button></div>
   </div><div className="hero-panel"><h3>Kenapa FYPay?</h3>
    <div className="minirow"><span>Rate tertinggi aktif</span><b>{topRate?rp(topRate)+'/1rb views':'Segera hadir'}</b></div>
    <div className="minirow"><span>Budget kreator tersedia</span><b>{rp(totalBudget)}</b></div>
    <div className="minirow"><span>Fee kreator</span><b>Rp0</b></div>
    <div className="minirow"><span>Minimal tarik saldo</span><b>Rp10.000</b></div>
   </div></section>
   <section className="stats">
    <div className="stat"><b>{campaigns.length}</b><span>Campaign aktif</span></div>
    <div className="stat"><b>{rp(totalBudget)}</b><span>Sisa budget kreator</span></div>
    <div className="stat"><b>10%</b><span>Fee dari budget brand</span></div>
    <div className="stat"><b>3 platform</b><span>TikTok · Reels · Shorts</span></div>
   </section>
   <HowItWorks/>
   <section className="section"><div className="section-head"><div><span className="eyebrow">Marketplace</span><h2>Campaign yang bisa kamu join</h2></div><button className="ghost" onClick={()=>go('marketplace')}>Lihat semua →</button></div>
    <CampaignGrid campaigns={filtered.slice(0,6)} open={c=>{setSelected(c);go('detail');}} user={user} needLogin={needLogin}/></section>
  </>}

  {view==='how'&&<><h1 className="page-title">Cara kerja FYPay</h1><HowItWorks/>
   <div className="grid2"><div className="card"><h2>Untuk Clipper</h2><ul className="checklist"><li>Daftar gratis dan lengkapi akun sosial</li><li>Pilih campaign dengan rate terbaik</li><li>Edit materi jadi klip orisinal</li><li>Submit link, views diverifikasi</li><li>Saldo masuk dan bisa ditarik</li></ul><button onClick={()=>needLogin('clipper')}>Join Campaign</button></div>
   <div className="card"><h2>Untuk Brand</h2><ul className="checklist"><li>Atur brief, hashtag, rate, dan budget</li><li>Transfer budget manual ke admin</li><li>Campaign aktif setelah dana terkonfirmasi</li><li>Review klip dan views terverifikasi</li><li>Sisa budget bisa ditarik kembali</li></ul><button onClick={()=>needLogin('brand')}>Buat Campaign</button></div></div></>}

  {view==='marketplace'&&<><span className="eyebrow">Marketplace campaign</span><h1 className="page-title">Pilih campaign, bikin klip, kumpulin views.</h1>
   <p className="lead">Bandingkan rate, sisa budget, platform, dan deadline sebelum join. Baca brief lengkap di halaman detail.</p>
   <div className="toolbar"><input placeholder="Cari brand, produk, atau hashtag…" value={query} onChange={e=>setQuery(e.target.value)}/>
    <select value={platform} onChange={e=>setPlatform(e.target.value)}><option value="all">Semua platform</option><option value="tiktok">TikTok</option><option value="reels">Instagram Reels</option><option value="shorts">YouTube Shorts</option></select>
    <select value={sort} onChange={e=>setSort(e.target.value)}><option value="new">Terbaru</option><option value="rate">Rate tertinggi</option><option value="budget">Budget terbesar</option><option value="deadline">Deadline terdekat</option></select></div>
   <CampaignGrid campaigns={filtered} open={c=>{setSelected(c);go('detail');}} user={user} needLogin={needLogin}/></>}

  {view==='detail'&&selected&&<CampaignDetail c={selected} user={user} needLogin={needLogin} form={form} set={set} act={act} back={()=>go('marketplace')}/>}

  {view==='dashboard'&&(user?<>
   <span className="eyebrow">Dashboard {roleLabel(user.role)}{user.isAdmin?' · Admin':''}</span>
   <h1 className="page-title">Halo, {user.name||user.email} 👋</h1>
   <p className="lead">{user.email}. Ini ringkasan akun, saldo, campaign, dan klip kamu.</p>
   {!user.role_chosen&&<div className="card"><h2>Kamu mau jadi apa di FYPay?</h2><p className="muted">Pilih peran dulu biar menu yang tepat kebuka. Bisa diganti kapan aja di Profil.</p>
    <div className="cta" style={{justifyContent:'flex-start'}}><button onClick={()=>chooseRole('clipper')}>Clipper<small>Join campaign, dibayar dari views</small></button>
    <button onClick={()=>chooseRole('brand')}>Brand<small>Buat campaign</small></button><button className="ghost" onClick={()=>chooseRole('both')}>Keduanya</button></div></div>}
   <section className="kpis">
    <div className="kpi"><span>Saldo bisa ditarik</span><b>{rp(user.balance)}</b><button className="small ghost" onClick={()=>go('wallet')}>Buka dompet</button></div>
    <div className="kpi"><span>Klip pending review</span><b>{pendingSubs}</b><button className="small ghost" onClick={()=>go('myclips')}>Lihat klip</button></div>
    <div className="kpi"><span>Total views terverifikasi</span><b>{num(totalViews)}</b><span>{rp(totalPayout)} payout tercatat</span></div>
    <div className="kpi"><span>Campaign saya</span><b>{myCampaigns.length}</b><button className="small ghost" onClick={()=>needLogin('brand')}>Kelola brand</button></div>
   </section>
   <div className="cta" style={{justifyContent:'flex-start',margin:'0 0 22px'}}><button onClick={()=>needLogin('clipper')}>Cari Campaign</button><button className="ghost" onClick={()=>needLogin('brand')}>Buat Campaign</button><button className="ghost" onClick={()=>{setForm(user);go('profile');}}>Lengkapi Profil</button></div>
   <div className="grid2">
    <section className="card"><h3>Klip terbaru saya</h3>{!subs.length?<Empty small title="Belum ada klip" text="Join campaign pertamamu dari marketplace."/>:subs.slice(0,5).map(s=><ClipRow key={s.id} s={s}/>)}</section>
    <section className="card"><h3>Campaign saya</h3>{!myCampaigns.length?<Empty small title="Belum ada campaign" text="Brand bisa membuat campaign pertamanya di sini."/>:myCampaigns.slice(0,5).map(c=><div className="row" key={c.id}><div><b>{c.title}</b><div className="muted">Sisa budget kreator {rp(remaining(c))}</div></div><span className={badgeClass(c.status)}>{statusLabel(c.status)}</span></div>)}</section>
   </div>
   <section className="section"><div className="section-head"><h2>Rekomendasi campaign</h2><button className="ghost" onClick={()=>go('marketplace')}>Marketplace →</button></div>
    <CampaignGrid campaigns={filtered.slice(0,3)} open={c=>{setSelected(c);go('detail');}} user={user} needLogin={needLogin}/></section>
  </>:<Gate go={()=>go('auth')}/>)}

  {view==='myclips'&&(user?<><span className="eyebrow">Clipper</span><h1 className="page-title">Klip saya</h1>
   <section className="kpis"><div className="kpi"><span>Total klip</span><b>{subs.length}</b></div><div className="kpi"><span>Pending</span><b>{pendingSubs}</b></div><div className="kpi"><span>Views</span><b>{num(totalViews)}</b></div><div className="kpi"><span>Payout</span><b>{rp(totalPayout)}</b></div></section>
   <div className="card">{!subs.length?<Empty title="Belum ada klip" text="Pilih campaign aktif lalu submit link klip pertamamu." action={<button onClick={()=>go('marketplace')}>Cari Campaign</button>}/>:subs.map(s=><ClipRow key={s.id} s={s}/>)}</div></>:<Gate go={()=>go('auth')}/>)}

  {view==='wallet'&&(user?<><span className="eyebrow">Dompet</span><h1 className="page-title">{rp(user.balance)}</h1>
   <p className="lead">Saldo masuk setelah views klip terverifikasi. Penarikan diproses manual admin ke metode payout di profil.</p>
   <div className="grid2"><div className="card"><h2>Tarik saldo</h2><label>Jumlah (min Rp10.000)</label><input type="number" min="10000" onChange={e=>set('amount',e.target.value)}/>
    <p className="muted">Tujuan: {user.payout_method||'belum diatur'} {user.payout_account||''}</p>
    <button onClick={()=>act(()=>api('/api/withdrawals',{method:'POST',body:JSON.stringify({amount:form.amount})}))}>Ajukan Penarikan</button>{' '}
    <button className="ghost" onClick={()=>{setForm(user);go('profile');}}>Atur Payout</button></div>
   <div className="card"><h2>Riwayat penarikan</h2>{!wds.length?<Empty small title="Belum ada penarikan" text="Riwayat tarik saldo dan refund brand muncul di sini."/>:wds.map(w=><div className="row" key={w.id}><div><b>{rp(w.amount)}</b><div className="muted">{w.kind==='brand_refund'?'Sisa budget brand':'Saldo kreator'} · {w.method} {w.account}</div></div><span className={badgeClass(w.status)}>{statusLabel(w.status)}</span></div>)}</div></div></>:<Gate go={()=>go('auth')}/>)}

  {view==='auth'&&<div className="authwrap"><div className="card"><span className="eyebrow">Selamat datang di FYPay</span>
    <h2 style={{fontSize:36,letterSpacing:'-.04em'}}>Satu akun untuk brand dan clipper.</h2>
    <ul className="checklist"><li>Login Google langsung masuk dashboard</li><li>Marketplace campaign dalam Rupiah</li><li>Saldo, klip, dan campaign terpantau jelas</li><li>Admin tidak tampil untuk pengguna biasa</li></ul></div>
   <div className="card"><div className="tabs"><button className={authMode==='login'?'on':''} onClick={()=>setAuthMode('login')}>Masuk</button><button className={authMode==='register'?'on':''} onClick={()=>setAuthMode('register')}>Daftar</button></div>
    <a href="/api/auth/google"><button className="google">Lanjut dengan Google</button></a><div className="divider">atau email</div>
    {authMode==='register'&&<><label>Nama</label><input onChange={e=>set('name',e.target.value)}/><label>Peran</label><select value={form.role||'clipper'} onChange={e=>set('role',e.target.value)}><option value="clipper">Clipper</option><option value="brand">Brand</option><option value="both">Keduanya</option></select></>}
    <label>Email</label><input type="email" onChange={e=>set('email',e.target.value)}/>
    <label>Password</label><input type="password" onChange={e=>set('password',e.target.value)}/>
    {authMode==='register'?<button style={{width:'100%'}} onClick={()=>act(async()=>{const d=await api('/api/auth/register',{method:'POST',body:JSON.stringify(form)});setView('verify');return d;})}>Daftar akun</button>
    :<button style={{width:'100%'}} onClick={()=>act(async()=>{await api('/api/auth/login',{method:'POST',body:JSON.stringify(form)});setView('dashboard');return{message:'Login berhasil, selamat datang di dashboard.'};})}>Masuk ke Dashboard</button>}
    <p className="muted">Dengan lanjut, kamu setuju dengan <a href="/terms">Syarat & Ketentuan</a> dan <a href="/privacy">Kebijakan Privasi</a>.</p></div></div>}

  {view==='verify'&&<div className="card" style={{maxWidth:560,margin:'42px auto'}}><h2>Verifikasi email</h2><p className="muted">Masukkan kode 6 digit yang dikirim ke email kamu. Kalau email belum terhubung, hubungi admin untuk aktivasi manual.</p>
   <label>Email</label><input value={form.email||''} onChange={e=>set('email',e.target.value)}/><label>Kode</label><input inputMode="numeric" onChange={e=>set('code',e.target.value)}/>
   <button onClick={()=>act(async()=>{await api('/api/auth/verify',{method:'POST',body:JSON.stringify(form)});setView('dashboard');return{message:'Email terverifikasi'};})}>Verifikasi & Masuk Dashboard</button></div>}

  {view==='brand'&&(user?<>
   <span className="eyebrow">Brand center</span><h1 className="page-title">Campaign dan review klip</h1>
   <div className="stack"><div className="card"><h2>Buat Campaign</h2><div className="formgrid">
    {[['brand_name','Nama brand'],['title','Judul campaign'],['hashtags','Hashtag wajib'],['material_url','Link materi tanpa watermark'],['platforms','Platform (TikTok/Reels/Shorts)']].map(([k,l])=><div key={k}><label>{l}</label><input onChange={e=>set(k,e.target.value)}/></div>)}
    <div className="full"><label>Brief campaign</label><textarea rows="4" placeholder="Jelaskan hook, pesan wajib, larangan, durasi, dan contoh angle…" onChange={e=>set('brief',e.target.value)}/></div>
    <div><label>Rate per 1.000 views (Rp)</label><input type="number" min="1" onChange={e=>set('rate_per_1000',e.target.value)}/></div>
    <div><label>Budget total brand (Rp, min 10.000)</label><input type="number" min="10000" onChange={e=>set('budget',e.target.value)}/></div>
    <div><label>Min views dibayar</label><input type="number" defaultValue="1000" onChange={e=>set('min_views',e.target.value)}/></div>
    <div><label>Max views per klip</label><input type="number" defaultValue="2000000" onChange={e=>set('max_views',e.target.value)}/></div>
    <div><label>Cap payout per klip (0 = tanpa cap)</label><input type="number" defaultValue="0" onChange={e=>set('cap_payout',e.target.value)}/></div>
    <div><label>Deadline</label><input type="date" onChange={e=>set('deadline',e.target.value)}/></div></div>
    {budget>0&&<p className="toast">Fee platform 10%: {rp(fee)} · Budget kreator: {rp(budget-fee)} · Kreator tidak dipotong.</p>}
    <p className="muted">Setelah dibuat, transfer budget manual ke admin. Campaign tampil ke clipper hanya setelah dana terkonfirmasi.</p>
    <button onClick={()=>act(()=>api('/api/campaigns',{method:'POST',body:JSON.stringify(form)}))}>Buat Campaign</button></div>

   <div className="card"><h2>Campaign saya</h2>{!myCampaigns.length?<Empty small title="Belum ada campaign" text="Campaign yang kamu buat akan muncul di sini."/>:myCampaigns.map(c=>{const rem=remaining(c);const pct=c.creator_budget?Math.min(100,Number(c.spent)/Number(c.creator_budget)*100):0;return <div className="row" key={c.id}><div style={{flex:1}}><b>{c.title}</b> <span className={badgeClass(c.status)}>{statusLabel(c.status)}</span>
    <div className="muted">Budget {rp(c.budget)} · fee {rp(c.platform_fee)} · kreator {rp(c.creator_budget)} · terpakai {rp(c.spent)} · dana masuk {rp(c.funded_amount)} · sisa {rp(rem)}</div>
    <div className="progress" style={{marginTop:9}}><i style={{width:pct+'%'}}/></div>
    {c.status==='pending_funding'&&<div className="muted">Menunggu transfer manual {rp(Math.max(0,Number(c.budget)-Number(c.funded_amount)))} dan konfirmasi admin.</div>}</div>
    {rem>0&&Number(c.funded_amount)>0&&<button className="ghost small" onClick={()=>act(()=>api('/api/withdrawals',{method:'POST',body:JSON.stringify({kind:'brand_refund',campaign_id:c.id,amount:rem})}))}>Tarik sisa {rp(rem)}</button>}</div>;})}</div>

   <div className="card"><h2>Review klip masuk</h2>{!brandSubs.length?<Empty small title="Belum ada klip masuk" text="Klip clipper untuk campaign kamu akan masuk antrean review di sini."/>:brandSubs.map(s=><ReviewRow key={s.id} s={s} form={form} set={set} act={act}/>)}</div></div>
  </>:<Gate go={()=>needLogin('brand')}/>)}

  {view==='profile'&&(user?<><span className="eyebrow">Akun</span><h1 className="page-title">Profil & payout</h1>
   <div className="card"><p>{user.email} · saldo <b>{rp(user.balance)}</b> · peran <b>{roleLabel(user.role)}</b></p><div className="formgrid">
   <div><label>Peran</label><select value={form.role||user.role||'clipper'} onChange={e=>set('role',e.target.value)}><option value="clipper">Clipper</option><option value="brand">Brand</option><option value="both">Keduanya</option></select></div>
   {[['name','Nama'],['tiktok','Username TikTok'],['youtube','Channel YouTube'],['instagram','Username Instagram'],['payout_method','Metode payout (DANA/OVO/GoPay/Bank)'],['payout_account','Nomor akun payout']].map(([k,l])=><div key={k}><label>{l}</label><input value={form[k]||''} onChange={e=>set(k,e.target.value)}/></div>)}</div>
   <button onClick={()=>act(()=>api('/api/auth/me',{method:'PUT',body:JSON.stringify(form)}))}>Simpan Profil</button></div></>:<Gate go={()=>go('auth')}/>)}

  {view==='admin'&&user?.isAdmin&&admin&&<><span className="eyebrow">Owner only</span><h1 className="page-title">Admin FYPay</h1>
   <section className="kpis"><div className="kpi"><span>Dana brand masuk</span><b>{rp(admin.totals?.funded)}</b></div><div className="kpi"><span>Fee platform</span><b>{rp(admin.totals?.fees)}</b></div><div className="kpi"><span>Payout kreator</span><b>{rp(admin.totals?.spent)}</b></div><div className="kpi"><span>Refund brand</span><b>{rp(admin.totals?.refunded)}</b></div></section>
   <div className="stack">
   <div className="card"><h2>User</h2>{admin.users.map(u=><div className="row" key={u.id}><div><b>{u.email}</b><div className="muted">{roleLabel(u.role)} · {u.verified?'terverifikasi':'belum verifikasi'} · saldo {rp(u.balance)}</div></div>{!u.verified&&<button className="small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'activateUser',id:u.id})}))}>Aktifkan</button>}</div>)}</div>
   <div className="card"><h2>Campaign & dana brand</h2>{admin.campaigns.map(c=><div className="row" key={c.id}><div style={{flex:1}}><b>{c.title}</b> <span className={badgeClass(c.status)}>{statusLabel(c.status)}</span><div className="muted">{c.owner_email} · budget {rp(c.budget)} · fee {rp(c.platform_fee)} · masuk {rp(c.funded_amount)} · terpakai {rp(c.spent)}</div>
    <input placeholder="Nominal transfer masuk" type="number" onChange={e=>set('fund'+c.id,e.target.value)}/></div><div className="cta" style={{margin:0}}>
    <button className="small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'confirmFunding',id:c.id,amount:form['fund'+c.id]||c.budget})}))}>Konfirmasi Dana</button>
    {['paused','ended','rejected'].map(st=><button key={st} className="ghost small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'campaignStatus',id:c.id,status:st})}))}>{statusLabel(st)}</button>)}</div></div>)}</div>
   <div className="card"><h2>Review semua klip</h2>{!admin.submissions.length?<Empty small title="Belum ada klip" text="Antrean review kosong."/>:admin.submissions.map(s=><ReviewRow key={s.id} s={s} form={form} set={set} act={act}/>)}</div>
   <div className="card"><h2>Penarikan manual</h2>{!admin.withdrawals.length?<Empty small title="Belum ada penarikan" text="Permintaan tarik saldo muncul di sini."/>:admin.withdrawals.map(w=><div className="row" key={w.id}><div><b>{rp(w.amount)}</b><div className="muted">{w.email} · {w.kind==='brand_refund'?'refund brand':'kreator'} · {w.method} {w.account}</div></div>
    <span className={badgeClass(w.status)}>{statusLabel(w.status)}</span>{w.status==='pending'&&<><button className="small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'withdrawal',id:w.id,status:'paid'})}))}>Tandai Dibayar</button><button className="danger small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'withdrawal',id:w.id,status:'rejected'})}))}>Tolak</button></>}</div>)}</div>
   </div></>}

  <footer><b style={{color:'#f4f6ef'}}>FYPAY</b><span>Posting klip, dibayar dari views.</span><span className="sp"/><a href="/privacy">Kebijakan Privasi</a><a href="/terms">Syarat & Ketentuan</a></footer>
 </main>
 {user&&<nav className="mobile-nav">
  <button className={view==='dashboard'?'on':''} onClick={()=>go('dashboard')}>Dashboard</button>
  <button className={view==='marketplace'?'on':''} onClick={()=>go('marketplace')}>Campaign</button>
  <button className={view==='myclips'?'on':''} onClick={()=>go('myclips')}>Klip</button>
  <button className={view==='wallet'?'on':''} onClick={()=>go('wallet')}>Dompet</button>
  <button className={view==='profile'?'on':''} onClick={()=>{setForm(user);go('profile');}}>Profil</button>
 </nav>}
 </>;
}
function HowItWorks(){return <section className="section"><span className="eyebrow">Cara kerja</span><h2>Dari campaign sampai saldo cair</h2><div className="steps">
 {[['1','Brand pasang campaign','Brief, materi, hashtag, rate per 1.000 views, dan budget diatur sendiri oleh brand.'],
   ['2','Clipper bikin & submit klip','Clipper mengedit materi jadi konten orisinal lalu submit link TikTok, Reels, atau Shorts.'],
   ['3','Views diverifikasi, saldo masuk','Brand/admin memverifikasi views. Payout masuk saldo kreator dan bisa ditarik manual.']].map(x=><div className="card" key={x[0]}><div className="stepnum">{x[0]}</div><h3>{x[1]}</h3><p className="muted">{x[2]}</p></div>)}
</div></section>;}
function Empty({title,text,action,small}){return <div className="empty" style={small?{padding:26}:undefined}><div className="icon">◎</div><h3>{title}</h3><p className="muted">{text}</p>{action}</div>;}
function Gate({go}){return <div className="empty" style={{marginTop:42}}><div className="icon">🔐</div><h3>Login dulu ya</h3><p className="muted">Halaman ini khusus akun FYPay. Login Google langsung diarahkan ke dashboard.</p><button onClick={go}>Masuk / Daftar</button></div>;}
function CampaignGrid({campaigns,open,user,needLogin}){
 if(!campaigns.length)return <Empty title="Belum ada campaign aktif" text="Campaign baru tampil di sini setelah budget brand terkonfirmasi admin. Brand bisa membuat campaign pertama sekarang." action={<button onClick={()=>needLogin('brand')}>Buat Campaign</button>}/>;
 return <div className="grid">{campaigns.map(c=>{const rem=remaining(c),pct=c.creator_budget?Math.min(100,Number(c.spent)/Number(c.creator_budget)*100):0;return <article className="card campaign" key={c.id}>
  <div className="brandrow"><div className="avatar">{String(c.brand_name||'F').slice(0,1).toUpperCase()}</div><div><b>{c.brand_name||'Brand'}</b><div className="muted">{c.platforms||'TikTok'}</div></div><span className="sp"/><span className="badge green">Aktif</span></div>
  <h3 style={{fontSize:22,margin:0}}>{c.title}</h3><p className="muted" style={{margin:0}}>{String(c.brief||'Baca brief lengkap sebelum membuat klip.').slice(0,150)}{String(c.brief||'').length>150?'…':''}</p>
  <div className="rate">{rp(c.rate_per_1000)} <small>/ 1.000 views</small></div>
  <div><div className="row" style={{border:0,padding:'0 0 7px'}}><span className="muted">Sisa budget kreator</span><b>{rp(rem)}</b></div><div className="progress"><i style={{width:pct+'%'}}/></div></div>
  <div className="meta"><span>Min views<b>{num(c.min_views)}</b></span><span>Deadline<b>{fmtDate(c.deadline)}</b></span><span>Max/klip<b>{num(c.max_views)} views</b></span><span>Cap payout<b>{Number(c.cap_payout)>0?rp(c.cap_payout):'Tanpa cap'}</b></span></div>
  <div className="badges">{String(c.platforms||'TikTok').split(/[,/]/).map(x=><span className="badge" key={x}>{x.trim()}</span>)}</div>
  <button onClick={()=>open(c)}>{user?'Lihat Brief & Join':'Lihat Detail Campaign'}</button>
 </article>;})}</div>;}
function CampaignDetail({c,user,needLogin,form,set,act,back}){
 const rem=remaining(c),pct=c.creator_budget?Math.min(100,Number(c.spent)/Number(c.creator_budget)*100):0;
 const estViews=Number(form.estViews||10000),est=Math.min(rem,Math.floor(Math.min(estViews,Number(c.max_views||estViews))/1000*Number(c.rate_per_1000||0)));
 return <><button className="ghost small" onClick={back} style={{marginTop:24}}>← Marketplace</button>
 <div className="detail" style={{marginTop:18}}><div className="stack" style={{margin:0}}>
  <section className="card"><div className="brandrow"><div className="avatar">{String(c.brand_name||'F').slice(0,1).toUpperCase()}</div><div><b>{c.brand_name}</b><div className="muted">{c.platforms}</div></div><span className="sp"/><span className="badge green">Campaign aktif</span></div>
   <h1 style={{fontSize:'clamp(32px,5vw,52px)',letterSpacing:'-.04em',margin:'20px 0 10px'}}>{c.title}</h1>
   <div className="rate">{rp(c.rate_per_1000)} <small>per 1.000 views terverifikasi</small></div></section>
  <section className="card"><h2>Brief campaign</h2><p style={{lineHeight:1.75,whiteSpace:'pre-wrap'}}>{c.brief||'Brand belum menulis brief detail. Ikuti hashtag wajib dan tampilkan produk dengan jelas.'}</p>
   <h3>Hashtag wajib</h3><p><b>{c.hashtags||'Tidak ada hashtag wajib'}</b>{c.hashtags&&<> <button className="ghost small" onClick={()=>navigator.clipboard?.writeText(c.hashtags)}>Salin</button></>}</p>
   <h3>Materi</h3>{c.material_url?<p><a href={c.material_url} target="_blank" rel="noreferrer">Buka materi campaign ↗</a></p>:<p className="muted">Link materi belum disediakan brand.</p>}
   <h3>Aturan klip</h3><ul className="checklist"><li>Edit materi jadi klip orisinal, jangan reupload mentah</li><li>Pakai hashtag wajib di caption</li><li>Views palsu, bot, dan manipulasi dilarang</li><li>Submit link publik yang bisa dibuka reviewer</li></ul></section>
 </div><aside className="card sticky"><h2>Join campaign</h2>
  <div className="meta"><span>Sisa budget<b>{rp(rem)}</b></span><span>Deadline<b>{fmtDate(c.deadline)}</b></span><span>Min views<b>{num(c.min_views)}</b></span><span>Max views/klip<b>{num(c.max_views)}</b></span></div>
  <div className="progress" style={{margin:'16px 0'}}><i style={{width:pct+'%'}}/></div>
  <label>Estimasi views klip kamu</label><input type="number" defaultValue="10000" min="0" onChange={e=>set('estViews',e.target.value)}/>
  <p>Estimasi payout: <b style={{fontSize:24,color:'#c8f542'}}>{estViews>=Number(c.min_views||0)?rp(est):rp(0)}</b></p>
  {user?<><label>Platform posting</label><select value={form['platform'+c.id]||'TikTok'} onChange={e=>set('platform'+c.id,e.target.value)}><option>TikTok</option><option>Instagram Reels</option><option>YouTube Shorts</option></select>
   <label>Link klip kamu</label><input placeholder="https://www.tiktok.com/@akun/video/…" onChange={e=>set('clip'+c.id,e.target.value)}/>
   <button style={{width:'100%'}} onClick={()=>act(()=>api('/api/submissions',{method:'POST',body:JSON.stringify({campaign_id:c.id,clip_url:form['clip'+c.id],platform:form['platform'+c.id]||'TikTok'})}))}>Submit Klip</button>
   <p className="muted">Setelah submit, statusnya pending sampai brand/admin memverifikasi views.</p></>
  :<><button style={{width:'100%'}} onClick={()=>needLogin('clipper')}>Login untuk Join</button><p className="muted">Daftar gratis. Login Google langsung masuk dashboard.</p></>}
 </aside></div></>;}
function ClipRow({s}){return <div className="row"><div><b>{s.title}</b><div className="muted">{s.platform||'Klip'} · {num(s.views)} views · payout {rp(s.payout)} · <a href={s.clip_url} target="_blank" rel="noreferrer">lihat klip ↗</a></div></div><span className={badgeClass(s.status)}>{statusLabel(s.status)}</span></div>;}
function ReviewRow({s,form,set,act}){return <div className="row"><div style={{flex:1}}><b>{s.title}</b><div className="muted">{s.email} · {s.platform||''} · <a href={s.clip_url} target="_blank" rel="noreferrer">lihat klip ↗</a> · payout {rp(s.payout)}</div>
 {s.status==='pending'&&<input placeholder="Views terverifikasi" type="number" min="0" onChange={e=>set('views'+s.id,e.target.value)}/>}</div>
 <span className={badgeClass(s.status)}>{statusLabel(s.status)}</span>
 {s.status==='pending'&&<><button className="small" onClick={()=>act(()=>api('/api/submissions',{method:'PATCH',body:JSON.stringify({id:s.id,status:'approved',views:form['views'+s.id]})}))}>Approve + Bayar</button>
 <button className="danger small" onClick={()=>act(()=>api('/api/submissions',{method:'PATCH',body:JSON.stringify({id:s.id,status:'rejected',views:0})}))}>Reject</button></>}</div>;}
