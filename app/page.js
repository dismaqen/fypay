'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
const rp=n=>'Rp'+Number(n||0).toLocaleString('id-ID');
const num=n=>Number(n||0).toLocaleString('id-ID');
async function api(url,opt){const r=await fetch(url,{headers:{'content-type':'application/json'},...opt});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Gagal');return d;}
const roleLabel=r=>({brand:'Brand',clipper:'Clipper',both:'Brand + Clipper'}[r]||'Belum pilih peran');
const statusLabel=s=>({active:'Aktif',pending_funding:'Menunggu dana',paused:'Jeda',ended:'Selesai',rejected:'Ditolak',pending:'Menunggu review',approved:'Disetujui',paid:'Dibayar',confirmed:'Terkonfirmasi'}[s]||s);
const depLabel=s=>({pending:'Menunggu konfirmasi',confirmed:'Terkonfirmasi',rejected:'Ditolak'}[s]||s);
const payLabel=s=>({unpaid:'Belum dibayar',credited:'Masuk saldo',not_paid:'Tidak dibayar',pending:'Penarikan diproses',paid:'Sudah ditransfer',rejected:'Penarikan ditolak'}[s]||s||'Belum dibayar');
const badgeClass=s=>['active','approved','paid','credited','confirmed'].includes(s)?'badge green':['rejected','not_paid'].includes(s)?'badge red':'badge amber';
const remaining=c=>Math.max(0,Number(c.creator_budget||0)-Number(c.spent||0)-Number(c.refunded_amount||0));
const fmtDate=d=>d?new Date(d).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}):'Tanpa deadline';

export default function Page(){
 const [user,setUser]=useState(null),[campaigns,setCampaigns]=useState([]),[myCampaigns,setMyCampaigns]=useState([]);
 const [view,setView]=useState('home'),[msg,setMsg]=useState(''),[form,setForm]=useState({}),[loading,setLoading]=useState(true);
 const [admin,setAdmin]=useState(null),[subs,setSubs]=useState([]),[brandSubs,setBrandSubs]=useState([]),[wds,setWds]=useState([]),[depData,setDepData]=useState({methods:[],deposits:[]}),[depInstr,setDepInstr]=useState(null);
 const [selected,setSelected]=useState(null),[query,setQuery]=useState(''),[platform,setPlatform]=useState('all'),[sort,setSort]=useState('new'),[authMode,setAuthMode]=useState('login');
 const [clipTab,setClipTab]=useState('all'),[detailTab,setDetailTab]=useState('detail'),[briefAck,setBriefAck]=useState(false),[wizard,setWizard]=useState(1),[calc,setCalc]=useState({budget:1000000,rate:7000});
 const set=(k,v)=>setForm(f=>({...f,[k]:v}));
 async function load(){
  const me=await api('/api/auth/me').catch(()=>({user:null}));setUser(me.user);
  if(me.user)setView(v=>v==='home'||v==='auth'?'dashboard':v);
  const c=await api('/api/campaigns').catch(e=>{setMsg(e.message);return{campaigns:[]};});setCampaigns(c.campaigns||[]);
  setSelected(sel=>sel?(c.campaigns||[]).find(x=>x.id===sel.id)||sel:sel);
  if(me.user){
   const [s,bs,mc,w,dep]=await Promise.all([api('/api/submissions').catch(()=>({submissions:[]})),api('/api/submissions?scope=brand').catch(()=>({submissions:[]})),api('/api/campaigns?mine=1').catch(()=>({campaigns:[]})),api('/api/withdrawals').catch(()=>({withdrawals:[]})),api('/api/deposits').catch(()=>({methods:[],deposits:[]}))]);
   setSubs(s.submissions||[]);setBrandSubs(bs.submissions||[]);setMyCampaigns(mc.campaigns||[]);setWds(w.withdrawals||[]);setDepData(dep);
   if(me.user.isAdmin)setAdmin(await api('/api/admin').catch(()=>null));
  } else {setSubs([]);setBrandSubs([]);setMyCampaigns([]);setWds([]);setDepData({methods:[],deposits:[]});setAdmin(null);}
  setLoading(false);
 }
 useEffect(()=>{const q=new URLSearchParams(location.search);
  const gerr={google:'Login Google gagal, coba lagi ya.',google_state:'Sesi login Google kedaluwarsa atau pindah browser. Klik Lanjut dengan Google lagi dari browser yang sama ya.',google_denied:'Login Google dibatalkan. Klik Lanjut dengan Google kalau mau coba lagi.',google_token:'Google menolak proses login. Coba lagi sebentar ya; kalau terus gagal, kabari admin.',google_userinfo:'Data akun Google gagal dibaca. Coba lagi ya.',google_unverified:'Email Google kamu belum terverifikasi di Google. Verifikasi dulu atau daftar pakai email.',google_config:'Login Google belum terhubung di server. Kabari admin ya.',google_db:'Akun gagal dibuat di server. Coba lagi sebentar ya.',google_oauth:'Login Google gagal dari sisi Google. Coba lagi ya.'};
  if(gerr[q.get('error')])setMsg(gerr[q.get('error')]);
  load().then(()=>{const v=q.get('view');const ok=['home','how','marketplace','dashboard','myclips','wallet','auth','verify','brand','deposit','profile','admin'];
   if(v&&ok.includes(v))setView(v);});},[]);
 function go(v){setView(v);window.scrollTo({top:0,behavior:'smooth'});}
 function needLogin(role){if(!user){setForm(f=>({...f,role}));setAuthMode('register');go('auth');return;}
  if(!user.role_chosen){go('dashboard');setMsg('Pilih peran dulu ya: Brand, Clipper, atau Keduanya.');return;}
  if(role==='brand'&&!(user.role==='brand'||user.role==='both'||user.isAdmin)){go('dashboard');setMsg('Akun kamu peran Clipper. Ganti peran di Profil kalau mau buat campaign.');return;}
  go(role==='brand'?'brand':'marketplace');}
 function goDeposit(c){if(!user){needLogin('brand');return;}
  if(!(user.role==='brand'||user.role==='both'||user.isAdmin)){go('dashboard');setMsg('Deposit budget khusus akun Brand. Ganti peran di Profil jadi Brand/Keduanya.');return;}
  const target=c||myCampaigns.find(x=>x.status==='pending_funding');
  setForm(f=>({...f,dep_campaign:target?String(target.id):f.dep_campaign,dep_amount:target?String(Math.max(0,Number(target.budget)-Number(target.funded_amount))):f.dep_amount}));
  go('deposit');}
 async function chooseRole(role){await act(async()=>{await api('/api/auth/me',{method:'PUT',body:JSON.stringify({role})});setView(role==='brand'?'brand':'dashboard');return{message:'Peran tersimpan: '+roleLabel(role)};});}
 const busy=useRef(false);
 async function act(fn){if(busy.current)return;busy.current=true;setMsg('');try{const d=await fn();setMsg(d.message||'Berhasil');await load();return d;}catch(e){setMsg(e.message);}finally{busy.current=false;}}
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
   <button className={`${view==='marketplace'?'on':''} hide-s`} onClick={()=>go('marketplace')}>Marketplace</button>
   {!user&&<>{navBtn('how','Cara Kerja',1)}<button onClick={()=>{setAuthMode('login');go('auth');}}>Masuk</button><button className="balance-pill" onClick={()=>{setAuthMode('register');go('auth');}}>Daftar Gratis</button></>}
   {user&&<>{navBtn('dashboard','Dashboard')}{navBtn('myclips','Klip Saya',1)}<button className={`hide-m ${view==='brand'?'on':''}`} onClick={()=>needLogin('brand')}>Brand</button>
    <button className="balance-pill" onClick={()=>go('wallet')}>{rp(user.balance)}</button>
    <button className="hide-m" onClick={()=>{setForm(user);go('profile');}}>Profil</button>
    {user.isAdmin&&navBtn('admin','Admin')}
    <button className="hide-m" onClick={()=>act(async()=>{await api('/api/auth/logout',{method:'POST'});setUser(null);setView('home');return{message:'Sampai jumpa!'};})}>Logout</button></>}
  </nav></div></header>
 <div className={user?'shell':'wrap'}>{user&&<aside className="sidebar">
   <div className="side-user"><div className="avatar">{String(user.name||user.email||'F').slice(0,1).toUpperCase()}</div><div><b>{user.name||user.email}</b><div className="muted">{roleLabel(user.role)}{user.isAdmin?' · Admin':''}</div></div></div>
   {[['dashboard','⌂ Dashboard'],['marketplace','◎ Campaigns'],['wallet','◉ Pendapatan'],['profile','☺ Profil']].map(([v,l])=><button key={v} className={view===v?'on':''} onClick={()=>{if(v==='profile')setForm(user);go(v);}}>{l}</button>)}
   <div className="side-sep">Kreator</div><button className={view==='myclips'?'on':''} onClick={()=>go('myclips')}>▷ Klip Saya <span className="sp"/>{pendingSubs>0&&<span className="badge amber">{pendingSubs} pending</span>}</button>
   <div className="side-sep">Brand</div><button className={view==='brand'?'on':''} onClick={()=>needLogin('brand')}>＋ Buat / Kelola Campaign</button>
   <button className={view==='deposit'?'on':''} onClick={()=>goDeposit()}>⬆ Deposit Budget {depData.deposits.some(d=>d.status==='pending')&&<span className="badge amber">{depData.deposits.filter(d=>d.status==='pending').length} pending</span>}</button>
   {user.isAdmin&&<button className={view==='admin'?'on':''} onClick={()=>go('admin')}>⚙ Admin</button>}
   <span className="sp"/><div className="side-balance"><span>Saldo</span><b>{rp(user.balance)}</b></div>
   <button onClick={()=>act(async()=>{await api('/api/auth/logout',{method:'POST'});setUser(null);setView('home');return{message:'Sampai jumpa!'};})}>↩ Logout</button>
  </aside>}<main className={user?'content':'plain'}>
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
   <section className="section"><span className="eyebrow">Dua jalur, satu platform</span><h2>Kamu brand atau creator?</h2>
    <div className="grid2">
     <div className="card path-card"><span className="badge green">Untuk Creator / Clipper</span><h3>Dibayar dari views klipmu</h3><ul className="checklist"><li>Pilih campaign dengan rate jelas per 1.000 views</li><li>Baca brief, edit materi, submit link</li><li>Views terverifikasi = saldo masuk, tanpa potongan</li></ul><button onClick={()=>needLogin('clipper')}>Lihat Campaigns →</button></div>
     <div className="card path-card"><span className="badge">Untuk Brand</span><h3>Bayar hanya untuk views nyata</h3><ul className="checklist"><li>Atur brief, hashtag, rate, dan budget sendiri</li><li>Fee platform 10%, sisa budget bisa ditarik</li><li>Review klip sebelum payout keluar</li></ul><button className="ghost" onClick={()=>needLogin('brand')}>Buat Campaign →</button></div>
    </div></section>
   <section className="card calc"><div><span className="eyebrow">Kalkulator budget brand</span><h2 style={{margin:'10px 0'}}>Budget segini, dapat berapa views?</h2>
    <p className="muted">Geser budget dan rate. Estimasi memakai budget kreator setelah fee platform 10%.</p>
    <label>Budget total: <b>{rp(calc.budget)}</b></label><input type="range" min="100000" max="10000000" step="50000" value={calc.budget} onChange={e=>setCalc({...calc,budget:+e.target.value})}/>
    <label>Rate per 1.000 views: <b>{rp(calc.rate)}</b></label><input type="range" min="1000" max="20000" step="500" value={calc.rate} onChange={e=>setCalc({...calc,rate:+e.target.value})}/></div>
    <div className="calc-out"><span>Budget kreator (90%)</span><b>{rp(Math.floor(calc.budget*.9))}</b><span>Estimasi views terbayar</span><b className="big">{num(Math.floor(Math.floor(calc.budget*.9)/calc.rate)*1000)} views</b><span>Fee platform (10%)</span><b>{rp(Math.floor(calc.budget*.1))}</b>
    <button onClick={()=>needLogin('brand')}>Mulai Campaign Ini</button></div></section>
   <HowItWorks/>
   <section className="section"><div className="section-head"><div><span className="eyebrow">Marketplace</span><h2>Campaign yang bisa kamu join</h2></div><button className="ghost" onClick={()=>go('marketplace')}>Lihat semua →</button></div>
    <CampaignGrid campaigns={filtered.slice(0,6)} open={c=>{setSelected(c);setDetailTab('detail');setBriefAck(false);go('detail');}} user={user} needLogin={needLogin}/></section>
  </>}

  {view==='how'&&<><h1 className="page-title">Cara kerja FYPay</h1><HowItWorks/>
   <div className="grid2"><div className="card"><h2>Untuk Clipper</h2><ul className="checklist"><li>Daftar gratis dan lengkapi akun sosial</li><li>Pilih campaign dengan rate terbaik</li><li>Edit materi jadi klip orisinal</li><li>Submit link, views diverifikasi</li><li>Saldo masuk dan bisa ditarik</li></ul><button onClick={()=>needLogin('clipper')}>Join Campaign</button></div>
   <div className="card"><h2>Untuk Brand</h2><ul className="checklist"><li>Atur brief, hashtag, rate, dan budget</li><li>Deposit budget ke akun deposit FYPay (bank/e-wallet) pakai kode unik</li><li>Kirim link bukti transfer, campaign aktif setelah deposit terkonfirmasi admin</li><li>Review klip dan views terverifikasi</li><li>Sisa budget bisa ditarik kembali</li></ul><button onClick={()=>needLogin('brand')}>Buat Campaign</button></div></div></>}

  {view==='marketplace'&&<><span className="eyebrow">Marketplace campaign</span><h1 className="page-title">Pilih campaign, bikin klip, kumpulin views.</h1>
   <p className="lead">Bandingkan rate, sisa budget, platform, dan deadline sebelum join. Baca brief lengkap di halaman detail.</p>
   <div className="toolbar"><input placeholder="Cari brand, produk, atau hashtag…" value={query} onChange={e=>setQuery(e.target.value)}/>
    <select value={platform} onChange={e=>setPlatform(e.target.value)}><option value="all">Semua platform</option><option value="tiktok">TikTok</option><option value="reels">Instagram Reels</option><option value="shorts">YouTube Shorts</option></select>
    <select value={sort} onChange={e=>setSort(e.target.value)}><option value="new">Terbaru</option><option value="rate">Rate tertinggi</option><option value="budget">Budget terbesar</option><option value="deadline">Deadline terdekat</option></select></div>
   <CampaignGrid campaigns={filtered} open={c=>{setSelected(c);setDetailTab('detail');setBriefAck(false);go('detail');}} user={user} needLogin={needLogin}/></>}

  {view==='detail'&&!selected&&<Empty title="Campaign tidak ditemukan" text="Pilih campaign dari marketplace ya." action={<button onClick={()=>go('marketplace')}>Ke Marketplace</button>}/>}
  {view==='detail'&&selected&&<CampaignDetail c={selected} user={user} needLogin={needLogin} form={form} set={set} act={act} back={()=>go('marketplace')} subs={subs.filter(x=>x.campaign_id===selected.id)} tab={detailTab} setTab={setDetailTab} ack={briefAck} setAck={setBriefAck} go={go}/>}

  {view==='dashboard'&&(user?<>
   <span className="eyebrow">Dashboard {roleLabel(user.role)}{user.isAdmin?' · Admin':''}</span>
   <h1 className="page-title">Halo, {user.name||user.email} 👋</h1>
   <p className="lead">{user.email}. Ini ringkasan akun, saldo, campaign, dan klip kamu.</p>
   {!user.role_chosen&&<div className="card"><h2>Kamu mau jadi apa di FYPay?</h2><p className="muted">Pilih peran dulu biar menu yang tepat kebuka. Bisa diganti kapan aja di Profil.</p>
    <div className="cta" style={{justifyContent:'flex-start'}}><button onClick={()=>chooseRole('clipper')}>Clipper<small>Join campaign, dibayar dari views</small></button>
    <button onClick={()=>chooseRole('brand')}>Brand<small>Buat campaign</small></button><button className="ghost" onClick={()=>chooseRole('both')}>Keduanya</button></div></div>}
   <section className="kpis">
    <div className="kpi"><span>Saldo bisa ditarik</span><b>{rp(user.balance)}</b><button className="small ghost" onClick={()=>go('wallet')}>Buka dompet</button></div>
    <div className="kpi"><span>Video / klip saya</span><b>{subs.length}</b><span>{pendingSubs} pending review</span></div>
    <div className="kpi"><span>Total views terverifikasi</span><b>{num(totalViews)}</b><span>{rp(totalPayout)} payout tercatat</span></div>
    <div className="kpi"><span>Campaign saya</span><b>{myCampaigns.length}</b><button className="small ghost" onClick={()=>needLogin('brand')}>Kelola brand</button></div>
   </section>
   <div className="cta" style={{justifyContent:'flex-start',margin:'0 0 22px'}}><button onClick={()=>needLogin('clipper')}>Cari Campaign</button><button className="ghost" onClick={()=>needLogin('brand')}>Buat Campaign</button><button className="ghost" onClick={()=>{setForm(user);go('profile');}}>Lengkapi Profil</button></div>
   <div className="tabs clip-tabs">{[['all','Semua'],['pending','Pending'],['approved','Disetujui'],['rejected','Ditolak']].map(([v,l])=><button key={v} className={clipTab===v?'on':''} onClick={()=>setClipTab(v)}>{l} ({v==='all'?subs.length:subs.filter(x=>x.status===v).length})</button>)}</div>
   <div className="grid2">
    <section className="card"><h3>Klip saya — {clipTab==='all'?'semua status':statusLabel(clipTab)}</h3>{!subs.filter(x=>clipTab==='all'||x.status===clipTab).length?<Empty small title="Belum ada klip di tab ini" text="Join campaign dari marketplace, lalu pantau statusnya di sini."/>:subs.filter(x=>clipTab==='all'||x.status===clipTab).slice(0,8).map(s=><ClipRow key={s.id} s={s}/>)}</section>
    <section className="card"><h3>Campaign saya</h3>{!myCampaigns.length?<Empty small title="Belum ada campaign" text="Brand bisa membuat campaign pertamanya di sini."/>:myCampaigns.slice(0,5).map(c=><div className="row" key={c.id}><div><b>{c.title}</b><div className="muted">Sisa budget kreator {rp(remaining(c))}{c.status==='pending_funding'?' · perlu deposit '+rp(Math.max(0,Number(c.budget)-Number(c.funded_amount))):''}</div></div><span className={badgeClass(c.status)}>{statusLabel(c.status)}</span>{c.status==='pending_funding'&&<button className="small" onClick={()=>goDeposit(c)}>Deposit Budget</button>}</div>)}</section>
   </div>
   <section className="section"><div className="section-head"><h2>Rekomendasi campaign</h2><button className="ghost" onClick={()=>go('marketplace')}>Marketplace →</button></div>
    <CampaignGrid campaigns={filtered.slice(0,3)} open={c=>{setSelected(c);setDetailTab('detail');setBriefAck(false);go('detail');}} user={user} needLogin={needLogin}/></section>
  </>:<Gate go={()=>go('auth')}/>)}

  {view==='myclips'&&(user?<><span className="eyebrow">Clipper</span><h1 className="page-title">Klip saya</h1>
   <section className="kpis"><div className="kpi"><span>Total klip</span><b>{subs.length}</b></div><div className="kpi"><span>Pending</span><b>{pendingSubs}</b></div><div className="kpi"><span>Views</span><b>{num(totalViews)}</b></div><div className="kpi"><span>Payout</span><b>{rp(totalPayout)}</b></div></section>
   <div className="tabs clip-tabs">{[['all','Semua'],['pending','Pending'],['approved','Disetujui'],['rejected','Ditolak']].map(([v,l])=><button key={v} className={clipTab===v?'on':''} onClick={()=>setClipTab(v)}>{l} ({v==='all'?subs.length:subs.filter(x=>x.status===v).length})</button>)}</div>
   <div className="card">{!subs.filter(x=>clipTab==='all'||x.status===clipTab).length?<Empty title="Belum ada klip di tab ini" text="Pilih campaign aktif lalu submit link klip pertamamu." action={<button onClick={()=>go('marketplace')}>Cari Campaign</button>}/>:subs.filter(x=>clipTab==='all'||x.status===clipTab).map(s=><ClipRow key={s.id} s={s}/>)}</div></>:<Gate go={()=>go('auth')}/>)}

  {view==='wallet'&&(user?<><span className="eyebrow">Pendapatan / Dompet</span><h1 className="page-title">{rp(user.balance)}</h1>
   <p className="lead">Saldo masuk setelah views klip terverifikasi. Penarikan diproses manual admin ke metode payout di profil.</p>
   <div className="grid2"><div className="card"><h2>Tarik saldo</h2><label>Jumlah (min Rp10.000)</label><input type="number" min="10000" onChange={e=>set('amount',e.target.value)}/>
    <p className="muted">Tujuan: {user.payout_method||'belum diatur'} {user.payout_account||''}</p>
    <button onClick={()=>act(()=>api('/api/withdrawals',{method:'POST',body:JSON.stringify({amount:form.amount})}))}>Ajukan Penarikan</button>{' '}
    <button className="ghost" onClick={()=>{setForm(user);go('profile');}}>Atur Payout</button></div>
   <div className="card"><h2>Riwayat penarikan</h2>{!wds.length?<Empty small title="Belum ada penarikan" text="Riwayat tarik saldo dan refund brand muncul di sini."/>:wds.map(w=><div className="row" key={w.id}><div><b>{rp(w.amount)}</b><div className="muted">{w.kind==='brand_refund'?'Refund sisa budget brand'+(w.campaign_title?': '+w.campaign_title:''):'Penarikan saldo kreator'} · {w.method} {w.account} · {fmtDate(w.created_at)}{w.note?' · Alasan/catatan: '+w.note:''}</div></div><span className={badgeClass(w.status)}>{payLabel(w.status)}</span></div>)}</div></div></>:<Gate go={()=>go('auth')}/>)}

  {view==='auth'&&<div className="authwrap"><div className="card"><span className="eyebrow">Selamat datang di FYPay</span>
    <h2 style={{fontSize:36,letterSpacing:'-.04em'}}>Satu akun untuk brand dan clipper.</h2>
    <ul className="checklist"><li>Login Google langsung masuk dashboard</li><li>Marketplace campaign dalam Rupiah</li><li>Saldo, klip, dan campaign terpantau jelas</li><li>Admin tidak tampil untuk pengguna biasa</li></ul></div>
   <div className="card"><div className="tabs"><button className={authMode==='login'?'on':''} onClick={()=>setAuthMode('login')}>Masuk</button><button className={authMode==='register'?'on':''} onClick={()=>setAuthMode('register')}>Daftar</button></div>
    <a href="/api/auth/google" className="google-btn">Lanjut dengan Google</a><div className="divider">atau email</div>
    {authMode==='register'&&<><label>Nama</label><input onChange={e=>set('name',e.target.value)}/><label>Peran</label><select value={form.role||'clipper'} onChange={e=>set('role',e.target.value)}><option value="clipper">Clipper</option><option value="brand">Brand</option><option value="both">Keduanya</option></select></>}
    <label>Email</label><input type="email" onChange={e=>set('email',e.target.value)}/>
    <label>Password</label><input type="password" onChange={e=>set('password',e.target.value)}/>
    {authMode==='register'?<button style={{width:'100%'}} onClick={()=>act(async()=>{const d=await api('/api/auth/register',{method:'POST',body:JSON.stringify(form)});setView('verify');return d;})}>Daftar akun</button>
    :<button style={{width:'100%'}} onClick={()=>act(async()=>{await api('/api/auth/login',{method:'POST',body:JSON.stringify(form)});setView('dashboard');return{message:'Login berhasil, selamat datang di dashboard.'};})}>Masuk ke Dashboard</button>}
    <p className="muted">Dengan lanjut, kamu setuju dengan <a href="/terms">Syarat & Ketentuan</a> dan <a href="/privacy">Kebijakan Privasi</a>.</p></div></div>}

  {view==='verify'&&<div className="card" style={{maxWidth:560,margin:'42px auto'}}><h2>Verifikasi email</h2><p className="muted">Masukkan kode 6 digit yang dikirim ke email kamu. Kalau email belum terhubung, hubungi admin untuk aktivasi manual.</p>
   <label>Email</label><input value={form.email||''} onChange={e=>set('email',e.target.value)}/><label>Kode</label><input inputMode="numeric" onChange={e=>set('code',e.target.value)}/>
   <button onClick={()=>act(async()=>{await api('/api/auth/verify',{method:'POST',body:JSON.stringify(form)});setView('dashboard');return{message:'Email terverifikasi'};})}>Verifikasi & Masuk Dashboard</button>{' '}
   <button className="ghost" onClick={()=>act(()=>api('/api/auth/resend',{method:'POST',body:JSON.stringify({email:form.email})}))}>Kirim Ulang Kode</button>{' '}
   <button className="ghost" onClick={()=>{setAuthMode('login');go('auth');}}>Kembali Masuk</button></div>}

  {view==='brand'&&(user&&!(user.role==='brand'||user.role==='both'||user.isAdmin)?<div className="empty" style={{marginTop:42}}><div className="icon">🏷️</div><h3>Akun kamu peran {roleLabel(user.role)}</h3><p className="muted">Buat campaign khusus peran Brand. Ganti peran di Profil jadi Brand atau Keduanya dulu ya.</p><button onClick={()=>{setForm(user);go('profile');}}>Ganti Peran di Profil</button></div>:user?<>
   <span className="eyebrow">Brand center</span><h1 className="page-title">Campaign dan review klip</h1>
   <div className="stack"><div className="card"><h2>Buat Campaign</h2>
    <div className="wizard-steps">{['1 · Info & Brief','2 · Budget & Rate','3 · Review'].map((l,i)=><button key={l} className={wizard===i+1?'on':''} onClick={()=>setWizard(i+1)}>{l}</button>)}</div>
    {wizard===1&&<><div className="formgrid">
    {[['brand_name','Nama brand'],['title','Judul campaign'],['hashtags','Hashtag wajib'],['material_url','Link materi tanpa watermark'],['platforms','Platform (TikTok/Reels/Shorts)']].map(([k,l])=><div key={k}><label>{l}</label><input value={form[k]||''} onChange={e=>set(k,e.target.value)}/></div>)}
    <div className="full"><label>Brief campaign</label><textarea rows="5" value={form.brief||''} placeholder="Hook, pesan wajib, larangan, durasi, contoh angle…" onChange={e=>set('brief',e.target.value)}/></div></div>
    <button disabled={!form.title} onClick={()=>setWizard(2)}>Lanjut: Budget & Rate →</button>{!form.title&&<span className="muted"> Isi judul campaign dulu ya.</span>}</>}
    {wizard===2&&<><div className="formgrid">
    <div><label>Rate per 1.000 views (Rp)</label><input type="number" min="1" value={form.rate_per_1000||''} onChange={e=>set('rate_per_1000',e.target.value)}/></div>
    <div><label>Budget total brand (Rp, min 10.000)</label><input type="number" min="10000" value={form.budget||''} onChange={e=>set('budget',e.target.value)}/></div>
    <div><label>Min views dibayar</label><input type="number" value={form.min_views||1000} onChange={e=>set('min_views',e.target.value)}/></div>
    <div><label>Max views per klip</label><input type="number" value={form.max_views||2000000} onChange={e=>set('max_views',e.target.value)}/></div>
    <div><label>Cap payout per klip (0 = tanpa cap)</label><input type="number" value={form.cap_payout||0} onChange={e=>set('cap_payout',e.target.value)}/></div>
    <div><label>Deadline</label><input type="date" min={new Date().toISOString().slice(0,10)} value={form.deadline||''} onChange={e=>set('deadline',e.target.value)}/></div></div>
    {budget>0&&Number(form.rate_per_1000)>0&&<p className="toast">Fee platform 10%: {rp(fee)} · Budget kreator: {rp(budget-fee)} · Estimasi views terbayar: <b>{num(Math.floor((budget-fee)/Number(form.rate_per_1000))*1000)} views</b></p>}
    <button className="ghost" onClick={()=>setWizard(1)}>← Kembali</button>{' '}<button disabled={!(budget>=10000&&Number(form.rate_per_1000)>0)} onClick={()=>setWizard(3)}>Lanjut: Review →</button></>}
    {wizard===3&&<><div className="meta review-meta">
    <span>Brand<b>{form.brand_name||user.name||user.email}</b></span><span>Judul<b>{form.title||'-'}</b></span>
    <span>Platform<b>{form.platforms||'TikTok'}</b></span><span>Hashtag<b>{form.hashtags||'-'}</b></span>
    <span>Rate<b>{rp(form.rate_per_1000)}/1.000 views</b></span><span>Budget total<b>{rp(budget)}</b></span>
    <span>Fee platform 10%<b>{rp(fee)}</b></span><span>Budget kreator<b>{rp(budget-fee)}</b></span>
    <span>Min–max views/klip<b>{num(form.min_views||1000)} – {num(form.max_views||2000000)}</b></span><span>Deadline<b>{form.deadline?fmtDate(form.deadline):'Tanpa deadline'}</b></span></div>
    <p className="muted">Brief: {form.brief||'Belum ditulis.'}</p>
    <p className="muted">Setelah dibuat, status campaign <b>Menunggu dana</b>. Buka menu <b>Deposit Budget</b>, transfer ke akun deposit FYPay (bank/e-wallet) sesuai nominal + kode unik, kirim link bukti; campaign aktif dan tampil ke clipper hanya setelah deposit terkonfirmasi admin.</p>
    <button className="ghost" onClick={()=>setWizard(2)}>← Kembali</button>{' '}
    <button onClick={()=>act(async()=>{const d=await api('/api/campaigns',{method:'POST',body:JSON.stringify(form)});setWizard(1);if(d.campaign)goDeposit(d.campaign);return d;})}>Buat Campaign & Deposit</button></>}
    </div>

   <div className="card"><h2>Campaign saya</h2>{!myCampaigns.length?<Empty small title="Belum ada campaign" text="Campaign yang kamu buat akan muncul di sini."/>:myCampaigns.map(c=>{const rem=remaining(c);const pct=c.creator_budget?Math.min(100,Number(c.spent)/Number(c.creator_budget)*100):0;return <div className="row" key={c.id}><div style={{flex:1}}><b>{c.title}</b> <span className={badgeClass(c.status)}>{statusLabel(c.status)}</span>
    <div className="muted">Budget {rp(c.budget)} · fee {rp(c.platform_fee)} · kreator {rp(c.creator_budget)} · terpakai {rp(c.spent)} · dana masuk {rp(c.funded_amount)} · sisa {rp(rem)}</div>
    <div className="progress" style={{marginTop:9}}><i style={{width:pct+'%'}}/></div>
    {c.status==='pending_funding'&&<div className="muted">Menunggu deposit {rp(Math.max(0,Number(c.budget)-Number(c.funded_amount)))} dan konfirmasi admin. <button className="small" onClick={()=>goDeposit(c)}>Deposit Budget</button></div>}{c.status_reason&&<div className="muted">Alasan status: {c.status_reason}</div>}</div>
    {rem>0&&Number(c.funded_amount)>0&&<button className="ghost small" onClick={()=>act(()=>api('/api/withdrawals',{method:'POST',body:JSON.stringify({kind:'brand_refund',campaign_id:c.id,amount:rem})}))}>Tarik sisa {rp(rem)}</button>}</div>;})}</div>

   <div className="card"><h2>Review klip masuk</h2>{!brandSubs.length?<Empty small title="Belum ada klip masuk" text="Klip clipper untuk campaign kamu akan masuk antrean review di sini."/>:brandSubs.map(s=><ReviewRow key={s.id} s={s} form={form} set={set} act={act}/>)}</div></div>
  </>:<Gate go={()=>needLogin('brand')}/>)}

  {view==='deposit'&&(user&&!(user.role==='brand'||user.role==='both'||user.isAdmin)?<div className="empty" style={{marginTop:42}}><div className="icon">🏷️</div><h3>Deposit budget khusus Brand</h3><p className="muted">Akun kamu peran {roleLabel(user.role)}. Ganti peran di Profil jadi Brand atau Keduanya dulu ya.</p><button onClick={()=>{setForm(user);go('profile');}}>Ganti Peran di Profil</button></div>:user?<>
   <span className="eyebrow">Brand · Deposit Budget</span><h1 className="page-title">Deposit budget campaign</h1>
   <p className="lead">Transfer ke akun deposit FYPay di bawah sesuai <b>total transfer (nominal + kode unik)</b>, lalu kirim link bukti transfer. Campaign aktif setelah admin mengonfirmasi deposit masuk; deposit sebagian tercatat dan campaign aktif begitu dana penuh.</p>
   <div className="grid2">
   <div className="card"><h2>1 · Buat instruksi deposit</h2>
    {!myCampaigns.filter(c=>c.status==='pending_funding').length?<Empty small title="Tidak ada campaign menunggu dana" text="Buat campaign dulu, atau semua campaign kamu sudah terdanai." action={<button onClick={()=>needLogin('brand')}>Buat Campaign</button>}/>:<>
    <label>Campaign</label><select value={form.dep_campaign||''} onChange={e=>{const c=myCampaigns.find(x=>String(x.id)===e.target.value);set('dep_campaign',e.target.value);if(c)set('dep_amount',String(Math.max(0,Number(c.budget)-Number(c.funded_amount))));}}>
     <option value="">Pilih campaign menunggu dana…</option>
     {myCampaigns.filter(c=>c.status==='pending_funding').map(c=><option key={c.id} value={c.id}>{c.title} — perlu {rp(Math.max(0,Number(c.budget)-Number(c.funded_amount)))} dari budget {rp(c.budget)}</option>)}</select>
    <label>Nominal deposit budget (Rp)</label><input type="number" min="1" value={form.dep_amount||''} onChange={e=>set('dep_amount',e.target.value)}/>
    <p className="muted">Nominal ini yang dihitung masuk budget campaign. Kode unik 3 digit ditambahkan di total transfer hanya untuk identifikasi.</p>
    <label>Metode deposit</label>
    {!depData.methods.length?<Empty small title="Akun deposit belum diatur admin" text="Admin FYPay belum mengisi akun bank/e-wallet tujuan deposit. Hubungi admin, atau kalau kamu owner, isi di menu Admin → Akun Deposit Brand."/>
    :depData.methods.map(m=><label key={m.id} className="method-card"><input type="radio" name="dep_method" checked={String(form.dep_method||depData.methods[0].id)===String(m.id)} onChange={()=>set('dep_method',String(m.id))}/>
     <span><b>{m.kind==='ewallet'?'E-wallet':'Bank'} {m.provider_name}</b><br/><span className="method-num">{m.account_number}</span> <button type="button" className="ghost small" onClick={e=>{e.preventDefault();navigator.clipboard?.writeText(m.account_number);setMsg('Nomor akun deposit disalin.');}}>Salin nomor</button><br/>
     <span className="muted">a.n. {m.account_name}{m.instructions?' · '+m.instructions:''}</span></span></label>)}
    <button disabled={!form.dep_campaign||!(Number(form.dep_amount)>0)||!depData.methods.length} onClick={()=>act(async()=>{const d=await api('/api/deposits',{method:'POST',body:JSON.stringify({campaign_id:Number(form.dep_campaign),amount:Number(form.dep_amount),payment_method_id:Number(form.dep_method||depData.methods[0].id)})});setDepInstr(d.deposit);return d;})}>Buat Kode Deposit</button>
    </>}
   </div>
   <div className="card"><h2>2 · Transfer & kirim bukti</h2>
    {depInstr?<>
     <div className="budget-box"><div className="row" style={{border:0,padding:'0 0 7px'}}><span>Total transfer persis</span><b className="budget-big">{rp(depInstr.total_amount)}</b></div>
     <div className="muted">Nominal budget {rp(depInstr.amount)} + kode unik <b>{depInstr.unique_code}</b> · Campaign: {depInstr.campaign_title||('#'+depInstr.campaign_id)}</div>
     <div className="muted" style={{marginTop:7}}>Tujuan: <b>{depInstr.method_label}</b> · <span className="method-num">{depInstr.account_number}</span> a.n. {depInstr.account_name} <button type="button" className="ghost small" onClick={()=>{navigator.clipboard?.writeText(String(depInstr.total_amount));setMsg('Total transfer disalin.');}}>Salin total</button></div>
     {depInstr.instructions&&<div className="muted" style={{marginTop:7}}>{depInstr.instructions}</div>}
     <div className="muted" style={{marginTop:7}}>Kalau ada kolom berita/catatan transfer, tulis: <b>FYPAY-{depInstr.campaign_id}-{depInstr.unique_code}</b></div></div>
     <label style={{marginTop:14,display:'block'}}>Link bukti transfer (https://…)</label>
     <input placeholder="https://drive.google.com/… atau link gambar bukti" value={form['proof'+depInstr.id]||''} onChange={e=>set('proof'+depInstr.id,e.target.value)}/>
     <label>Catatan (opsional)</label><input placeholder="Nama pengirim / jam transfer" value={form['depnote'+depInstr.id]||''} onChange={e=>set('depnote'+depInstr.id,e.target.value)}/>
     <button disabled={!form['proof'+depInstr.id]} onClick={()=>act(async()=>{const d=await api('/api/deposits',{method:'PATCH',body:JSON.stringify({id:depInstr.id,proof_url:form['proof'+depInstr.id],note:form['depnote'+depInstr.id]||''})});setDepInstr(null);return d;})}>Kirim Konfirmasi Deposit</button>
    </>:<Empty small title="Belum ada instruksi deposit aktif" text="Isi campaign, nominal, dan metode di sebelah kiri, lalu klik Buat Kode Deposit. Total transfer + kode unik tampil di sini."/>}
   </div></div>
   <div className="card" style={{marginTop:16}}><h2>Riwayat deposit saya</h2>
    {!depData.deposits.length?<Empty small title="Belum ada deposit" text="Deposit yang kamu buat tampil di sini dengan status pending, terkonfirmasi, atau ditolak."/>
    :depData.deposits.map(d=><div className="row" key={d.id}><div style={{flex:1}}><b>{rp(d.amount)}</b> <span className="muted">total transfer {rp(d.total_amount)} · kode unik {d.unique_code}</span>
     <div className="muted">{d.campaign_title} · {d.method_label} {d.account_number} a.n. {d.account_name} · {fmtDate(d.created_at)}{d.proof_url?<> · <a href={d.proof_url} target="_blank" rel="noreferrer">bukti transfer ↗</a></>:' · bukti belum dikirim'}{d.review_note?' · Catatan admin: '+d.review_note:''}</div>
     {d.status==='pending'&&!d.proof_url&&<><input placeholder="Link bukti transfer https://…" value={form['proof'+d.id]||''} onChange={e=>set('proof'+d.id,e.target.value)}/>
      <button className="small" disabled={!form['proof'+d.id]} onClick={()=>act(()=>api('/api/deposits',{method:'PATCH',body:JSON.stringify({id:d.id,proof_url:form['proof'+d.id]})}))}>Kirim Bukti</button></>}
     </div><span className={badgeClass(d.status)}>{depLabel(d.status)}</span></div>)}
   </div>
  </>:<Gate go={()=>needLogin('brand')}/>)}

  {view==='profile'&&(user?<><span className="eyebrow">Akun</span><h1 className="page-title">Profil & payout</h1>
   <div className="card"><p>{user.email} · saldo <b>{rp(user.balance)}</b> · peran <b>{roleLabel(user.role)}</b></p><div className="formgrid">
   <div><label>Peran</label><select value={form.role||user.role||'clipper'} onChange={e=>set('role',e.target.value)}><option value="clipper">Clipper</option><option value="brand">Brand</option><option value="both">Keduanya</option></select></div>
   {[['name','Nama'],['tiktok','Username TikTok'],['youtube','Channel YouTube'],['instagram','Username Instagram'],['payout_method','Metode payout (DANA/OVO/GoPay/Bank)'],['payout_account','Nomor akun payout']].map(([k,l])=><div key={k}><label>{l}</label><input value={form[k]||''} onChange={e=>set(k,e.target.value)}/></div>)}</div>
   <button onClick={()=>act(()=>api('/api/auth/me',{method:'PUT',body:JSON.stringify(form)}))}>Simpan Profil</button></div></>:<Gate go={()=>go('auth')}/>)}

  {view==='admin'&&user?.isAdmin&&!admin&&<Empty title="Data admin gagal dimuat" text="Coba refresh halaman. Kalau terus gagal, cek koneksi database server." action={<button onClick={()=>load()}>Muat Ulang</button>}/>}
  {view==='admin'&&!user?.isAdmin&&<Gate go={()=>go(user?'dashboard':'auth')}/>}
  {view==='admin'&&user?.isAdmin&&admin&&<><span className="eyebrow">Owner only</span><h1 className="page-title">Admin FYPay</h1>
   <section className="kpis"><div className="kpi"><span>Dana brand masuk</span><b>{rp(admin.totals?.funded)}</b></div><div className="kpi"><span>Fee platform</span><b>{rp(admin.totals?.fees)}</b></div><div className="kpi"><span>Payout kreator</span><b>{rp(admin.totals?.spent)}</b></div><div className="kpi"><span>Refund brand</span><b>{rp(admin.totals?.refunded)}</b></div></section>
   <div className="stack">
   <div className="card"><h2>Akun Deposit Brand</h2>
    <p className="muted">Akun bank/e-wallet tujuan deposit budget brand. Ini yang tampil di halaman Deposit Budget brand — isi nomor rekening/e-wallet kamu sendiri di sini, jangan dibagikan lewat chat.</p>
    <div className="formgrid">
     <div><label>Jenis</label><select value={form.pm_kind||'bank'} onChange={e=>set('pm_kind',e.target.value)}><option value="bank">Bank</option><option value="ewallet">E-wallet</option></select></div>
     <div><label>Nama bank / e-wallet</label><input placeholder="BCA / BRI / DANA / OVO / GoPay…" value={form.pm_provider||''} onChange={e=>set('pm_provider',e.target.value)}/></div>
     <div><label>Nomor rekening / e-wallet</label><input placeholder="Nomor tujuan deposit" value={form.pm_number||''} onChange={e=>set('pm_number',e.target.value)}/></div>
     <div><label>Atas nama</label><input placeholder="Nama pemilik akun" value={form.pm_name||''} onChange={e=>set('pm_name',e.target.value)}/></div>
     <div><label>Urutan tampil</label><input type="number" min="0" value={form.pm_sort||0} onChange={e=>set('pm_sort',e.target.value)}/></div>
     <div><label>Instruksi tambahan (opsional)</label><input placeholder="Mis. transfer antarbank pakai BI-FAST" value={form.pm_instructions||''} onChange={e=>set('pm_instructions',e.target.value)}/></div>
    </div>
    <button onClick={()=>act(async()=>{const d=await api('/api/admin',{method:'POST',body:JSON.stringify({action:'savePaymentMethod',id:form.pm_id||undefined,kind:form.pm_kind||'bank',provider_name:form.pm_provider,account_number:form.pm_number,account_name:form.pm_name,instructions:form.pm_instructions||'',sort_order:Number(form.pm_sort||0),is_active:true})});setForm(f=>({...f,pm_id:'',pm_provider:'',pm_number:'',pm_name:'',pm_instructions:'',pm_sort:0}));return{message:form.pm_id?'Akun deposit diperbarui.':'Akun deposit ditambahkan dan tampil ke brand.'};})}>{form.pm_id?'Simpan Perubahan Akun Deposit':'Tambah Akun Deposit'}</button>
    {form.pm_id&&<>{' '}<button className="ghost" onClick={()=>setForm(f=>({...f,pm_id:'',pm_provider:'',pm_number:'',pm_name:'',pm_instructions:'',pm_sort:0}))}>Batal Edit</button></>}
    {!(admin.paymentMethods||[]).length?<Empty small title="Belum ada akun deposit" text="Brand belum bisa deposit sebelum kamu mengisi minimal satu akun bank/e-wallet di form atas."/>
    :(admin.paymentMethods||[]).map(m=><div className="row" key={m.id}><div><b>{m.kind==='ewallet'?'E-wallet':'Bank'} {m.provider_name}</b> <span className={m.is_active?'badge green':'badge red'}>{m.is_active?'Aktif':'Nonaktif'}</span>
     <div className="muted"><span className="method-num">{m.account_number}</span> a.n. {m.account_name}{m.instructions?' · '+m.instructions:''}</div></div>
     <button className="ghost small" onClick={()=>setForm(f=>({...f,pm_id:m.id,pm_kind:m.kind,pm_provider:m.provider_name,pm_number:m.account_number,pm_name:m.account_name,pm_instructions:m.instructions||'',pm_sort:m.sort_order||0}))}>Edit</button>
     <button className="ghost small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'togglePaymentMethod',id:m.id})}))}>{m.is_active?'Nonaktifkan':'Aktifkan'}</button></div>)}
   </div>
   <div className="card"><h2>Deposit Brand</h2>
    {!(admin.deposits||[]).length?<Empty small title="Belum ada deposit brand" text="Konfirmasi deposit brand masuk antrean di sini."/>
    :(admin.deposits||[]).map(d=><div className="row" key={d.id}><div style={{flex:1}}><b>{rp(d.amount)}</b> <span className="muted">total transfer {rp(d.total_amount)} · kode unik {d.unique_code}</span> <span className={badgeClass(d.status)}>{depLabel(d.status)}</span>
     <div className="muted">{d.email} · {d.campaign_title} (budget {rp(d.campaign_budget)}, dana masuk {rp(d.funded_amount)}) · {d.method_label} {d.account_number} a.n. {d.account_name} · {fmtDate(d.created_at)}{d.note?' · Catatan brand: '+d.note:''}{d.review_note?' · Catatan admin: '+d.review_note:''}</div>
     {d.proof_url?<div><a href={d.proof_url} target="_blank" rel="noreferrer">Lihat bukti transfer ↗</a></div>:<div className="muted">Bukti transfer belum dikirim brand.</div>}
     {d.status==='pending'&&<input placeholder="Catatan admin (alasan tolak / keterangan)" value={form['depadmin'+d.id]||''} onChange={e=>set('depadmin'+d.id,e.target.value)}/>}
     </div>
     {d.status==='pending'&&<><button className="small" disabled={!d.proof_url} onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'reviewDeposit',id:d.id,status:'confirmed',note:form['depadmin'+d.id]||''})}))}>Konfirmasi Deposit</button>
     <button className="danger small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'reviewDeposit',id:d.id,status:'rejected',note:form['depadmin'+d.id]||''})}))}>Tolak</button></>}
     </div>)}
   </div>
   <div className="card"><h2>User</h2>{!admin.users.length?<Empty small title="Belum ada user" text="User terdaftar muncul di sini."/>:admin.users.map(u=><div className="row" key={u.id}><div><b>{u.email}</b><div className="muted">{roleLabel(u.role)} · {u.verified?'terverifikasi':'belum verifikasi'} · saldo {rp(u.balance)}</div></div>{!u.verified&&<button className="small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'activateUser',id:u.id})}))}>Aktifkan</button>}</div>)}</div>
   <div className="card"><h2>Campaign & dana brand</h2>{!admin.campaigns.length?<Empty small title="Belum ada campaign" text="Campaign brand muncul di sini untuk konfirmasi dana."/>:admin.campaigns.map(c=><div className="row" key={c.id}><div style={{flex:1}}><b>{c.title}</b> <span className={badgeClass(c.status)}>{statusLabel(c.status)}</span><div className="muted">{c.owner_email} · budget {rp(c.budget)} · fee {rp(c.platform_fee)} · masuk {rp(c.funded_amount)} · terpakai {rp(c.spent)}</div>
    <input placeholder="Nominal transfer masuk" type="number" onChange={e=>set('fund'+c.id,e.target.value)}/><input placeholder="Alasan status (jeda/selesai/ditolak)" onChange={e=>set('cnote'+c.id,e.target.value)}/></div><div className="cta" style={{margin:0}}>
    <button className="small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'confirmFunding',id:c.id,amount:form['fund'+c.id]||c.budget})}))}>Konfirmasi Dana</button>
    {['paused','ended','rejected'].map(st=><button key={st} className="ghost small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'campaignStatus',id:c.id,status:st,note:form['cnote'+c.id]||''})}))}>{statusLabel(st)}</button>)}</div></div>)}</div>
   <div className="card"><h2>Review semua klip</h2>{!admin.submissions.length?<Empty small title="Belum ada klip" text="Antrean review kosong."/>:admin.submissions.map(s=><ReviewRow key={s.id} s={s} form={form} set={set} act={act}/>)}</div>
   <div className="card"><h2>Penarikan manual</h2>{!admin.withdrawals.length?<Empty small title="Belum ada penarikan" text="Permintaan tarik saldo muncul di sini."/>:admin.withdrawals.map(w=><div className="row" key={w.id}><div><b>{rp(w.amount)}</b><div className="muted">{w.email} · {w.kind==='brand_refund'?'refund brand':'kreator'} · {w.method} {w.account}</div></div>
    <span className={badgeClass(w.status)}>{statusLabel(w.status)}</span>{w.status==='pending'&&<><input placeholder="Catatan/alasan" style={{maxWidth:220,margin:0}} onChange={e=>set('wnote'+w.id,e.target.value)}/><button className="small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'withdrawal',id:w.id,status:'paid',note:form['wnote'+w.id]||''})}))}>Tandai Dibayar</button><button className="danger small" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'withdrawal',id:w.id,status:'rejected',note:form['wnote'+w.id]||''})}))}>Tolak</button></>}</div>)}</div>
   </div></>}

  <footer><b style={{color:'#f4f6ef'}}>FYPAY</b><span>Posting klip, dibayar dari views.</span><span className="sp"/><a href="/privacy">Kebijakan Privasi</a><a href="/terms">Syarat & Ketentuan</a></footer>
 </main></div>
 {user&&<nav className="mobile-nav">
  <button className={view==='dashboard'?'on':''} onClick={()=>go('dashboard')}>Dashboard</button>
  <button className={view==='marketplace'?'on':''} onClick={()=>go('marketplace')}>Campaigns</button>
  <button className={view==='myclips'?'on':''} onClick={()=>go('myclips')}>Klip Saya</button>
  <button className={view==='wallet'?'on':''} onClick={()=>go('wallet')}>Pendapatan</button>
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
  <div className="budget-box"><div className="row" style={{border:0,padding:'0 0 7px'}}><span>Sisa budget kreator</span><b className="budget-big">{rp(rem)}</b></div><div className="progress"><i style={{width:pct+'%'}}/></div><div className="muted" style={{marginTop:7}}>{num(c.submissions_count||0)} klip masuk · {num(c.approved_views||0)} views terbayar</div></div>
  <div className="meta"><span>Min views<b>{num(c.min_views)}</b></span><span>Deadline<b>{fmtDate(c.deadline)}</b></span><span>Max/klip<b>{num(c.max_views)} views</b></span><span>Cap payout<b>{Number(c.cap_payout)>0?rp(c.cap_payout):'Tanpa cap'}</b></span></div>
  <div className="badges">{String(c.platforms||'TikTok').split(/[,/]/).map(x=><span className="badge" key={x}>{x.trim()}</span>)}</div>
  <button onClick={()=>open(c)}>{user?'Lihat Brief & Join':'Lihat Detail Campaign'}</button>
 </article>;})}</div>;}
function CampaignDetail({c,user,needLogin,form,set,act,back,subs,tab,setTab,ack,setAck,go}){
 const rem=remaining(c),pct=c.creator_budget?Math.min(100,Number(c.spent)/Number(c.creator_budget)*100):0;
 const estViews=Number(form.estViews||10000);let est=Math.floor(Math.min(estViews,Number(c.max_views||estViews))/1000)*Number(c.rate_per_1000||0);
 if(Number(c.cap_payout)>0)est=Math.min(est,Number(c.cap_payout));est=Math.min(rem,est);
 return <><button className="ghost small" onClick={back} style={{marginTop:24}}>← Campaigns</button>
 <div className="detail" style={{marginTop:18}}><div className="stack" style={{margin:0}}>
  <section className="card"><div className="brandrow"><div className="avatar">{String(c.brand_name||'F').slice(0,1).toUpperCase()}</div><div><b>{c.brand_name}</b><div className="muted">{c.platforms}</div></div><span className="sp"/><span className={badgeClass(c.status)}>Campaign: {statusLabel(c.status)}</span></div>
   <h1 style={{fontSize:'clamp(32px,5vw,52px)',letterSpacing:'-.04em',margin:'20px 0 10px'}}>{c.title}</h1>
   <div className="rate">{rp(c.rate_per_1000)} <small>per 1.000 views terverifikasi</small></div>
   <div className="budget-box" style={{marginTop:14}}><div className="row" style={{border:0,padding:'0 0 7px'}}><span>Sisa budget kreator</span><b className="budget-big">{rp(rem)}</b></div>
   <div className="progress"><i style={{width:pct+'%'}}/></div><div className="muted" style={{marginTop:7}}>{num(c.submissions_count||0)} klip masuk · {num(c.approved_views||0)} views terbayar{c.status_reason?' · Alasan status: '+c.status_reason:''}</div></div></section>
  <div className="tabs detail-tabs">{[['detail','Detail'],['brief','Brief & Materi'],['mine','My Submissions']].map(([v,l])=><button key={v} className={tab===v?'on':''} onClick={()=>setTab(v)}>{l}{v==='mine'&&subs?.length?' ('+subs.length+')':''}</button>)}</div>
  {tab==='detail'&&<section className="card"><h2>Detail campaign</h2>
   <div className="meta review-meta"><span>Rate<b>{rp(c.rate_per_1000)}/1.000 views</b></span><span>Sisa budget<b>{rp(rem)}</b></span>
   <span>Platform<b>{c.platforms||'TikTok'}</b></span><span>Deadline<b>{fmtDate(c.deadline)}</b></span>
   <span>Min views dibayar<b>{num(c.min_views)}</b></span><span>Max views/klip<b>{num(c.max_views)}</b></span>
   <span>Cap payout/klip<b>{Number(c.cap_payout)>0?rp(c.cap_payout):'Tanpa cap'}</b></span><span>Status campaign<b>{statusLabel(c.status)}</b></span></div>
   <h3 style={{marginTop:22}}>Cara dibayar</h3><ul className="checklist"><li>Submit link klip publik setelah baca brief</li><li>Brand/admin verifikasi views dan kesesuaian brief</li><li>Payout = views terverifikasi ÷ 1.000 × rate, dibatasi cap dan sisa budget</li><li>Payout disetujui langsung masuk saldo, lalu bisa ditarik di Pendapatan</li></ul></section>}
  {tab==='brief'&&<section className="card"><h2>Brief & materi</h2><p style={{lineHeight:1.75,whiteSpace:'pre-wrap'}}>{c.brief||'Brand belum menulis brief detail. Ikuti hashtag wajib dan tampilkan produk dengan jelas.'}</p>
   <h3>Hashtag wajib</h3><p><b>{c.hashtags||'Tidak ada hashtag wajib'}</b>{c.hashtags&&<> <button className="ghost small" onClick={()=>navigator.clipboard?.writeText(c.hashtags)}>Salin</button></>}</p>
   <h3>Materi</h3>{c.material_url?<p><a href={c.material_url} target="_blank" rel="noreferrer">Buka materi campaign ↗</a></p>:<p className="muted">Link materi belum disediakan brand.</p>}
   <h3>Aturan klip</h3><ul className="checklist"><li>Edit materi jadi klip orisinal, jangan reupload mentah</li><li>Pakai hashtag wajib di caption</li><li>Views palsu, bot, dan manipulasi dilarang</li><li>Submit link publik yang bisa dibuka reviewer</li></ul></section>}
  {tab==='mine'&&<section className="card"><h2>My Submissions</h2>
   {!user?<Empty small title="Login dulu" text="Submission kamu di campaign ini tampil setelah login." action={<button onClick={()=>needLogin('clipper')}>Login</button>}/>
   :!subs?.length?<Empty small title="Belum submit klip" text="Baca tab Brief & Materi, centang konfirmasi, lalu submit link klip di panel kanan."/>
   :subs.map(x=><ClipRow key={x.id} s={x}/>)}</section>}
 </div><aside className="card sticky"><h2>Join campaign</h2>
  <div className="meta"><span>Sisa budget<b>{rp(rem)}</b></span><span>Deadline<b>{fmtDate(c.deadline)}</b></span><span>Min views<b>{num(c.min_views)}</b></span><span>Max views/klip<b>{num(c.max_views)}</b></span></div>
  <div className="progress" style={{margin:'16px 0'}}><i style={{width:pct+'%'}}/></div>
  <label>Estimasi views klip kamu</label><input type="number" defaultValue="10000" min="0" onChange={e=>set('estViews',e.target.value)}/>
  <p>Estimasi payout: <b style={{fontSize:24,color:'#c8f542'}}>{estViews>=Number(c.min_views||0)?rp(est):rp(0)}</b></p>
  {user?<><label>Platform posting</label><select value={form['platform'+c.id]||'TikTok'} onChange={e=>set('platform'+c.id,e.target.value)}><option>TikTok</option><option>Instagram Reels</option><option>YouTube Shorts</option></select>
   <label>Link klip kamu</label><input placeholder="https://www.tiktok.com/@akun/video/…" onChange={e=>set('clip'+c.id,e.target.value)}/>
   <label className="ack"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/> Saya sudah baca brief, hashtag wajib, dan aturan campaign ini.</label>
   <button style={{width:'100%'}} disabled={!ack||!form['clip'+c.id]} onClick={()=>act(async()=>{const d=await api('/api/submissions',{method:'POST',body:JSON.stringify({campaign_id:c.id,clip_url:form['clip'+c.id],platform:form['platform'+c.id]||'TikTok',brief_ack:true})});setTab('mine');return d;})}>Submit Klip</button>
   <p className="muted">{!ack?'Centang konfirmasi brief dulu biar tombol submit aktif. ':'Status klip: pending review. Status pembayaran terpisah di My Submissions.'}</p></>
  :<><button style={{width:'100%'}} onClick={()=>needLogin('clipper')}>Login untuk Join</button><p className="muted">Daftar gratis. Login Google langsung masuk dashboard.</p></>}
 </aside></div></>;}
function ClipRow({s}){return <div className="row"><div style={{flex:1}}><b>{s.title}</b>
 <div className="muted">{s.brand_name?s.brand_name+' · ':''}{s.platform||'Klip'} · {num(s.views)} views · payout {rp(s.payout)} · {fmtDate(s.created_at)} · <a href={s.clip_url} target="_blank" rel="noreferrer">lihat klip ↗</a></div>
 {s.review_reason&&<div className="muted">Alasan review: {s.review_reason}</div>}</div>
 <div className="status-stack"><span className={badgeClass(s.status)}>Klip: {statusLabel(s.status)}</span><span className={badgeClass(s.payment_status||'unpaid')}>Bayar: {payLabel(s.payment_status)}</span></div></div>;}
function ReviewRow({s,form,set,act}){return <div className="row"><div style={{flex:1}}><b>{s.title}</b><div className="muted">{s.email} · {s.platform||''} · <a href={s.clip_url} target="_blank" rel="noreferrer">lihat klip ↗</a> · payout {rp(s.payout)}{s.review_reason?' · alasan: '+s.review_reason:''}</div>
 {s.status==='pending'&&<><input placeholder="Views terverifikasi" type="number" min="0" onChange={e=>set('views'+s.id,e.target.value)}/>
 <input placeholder="Alasan review (wajib kalau reject)" onChange={e=>set('reason'+s.id,e.target.value)}/></>}</div>
 <div className="status-stack"><span className={badgeClass(s.status)}>Klip: {statusLabel(s.status)}</span><span className={badgeClass(s.payment_status||'unpaid')}>Bayar: {payLabel(s.payment_status)}</span></div>
 {s.status==='pending'&&<><button className="small" onClick={()=>act(()=>api('/api/submissions',{method:'PATCH',body:JSON.stringify({id:s.id,status:'approved',views:form['views'+s.id],reason:form['reason'+s.id]||''})}))}>Approve + Bayar</button>
 <button className="danger small" disabled={!form['reason'+s.id]} onClick={()=>act(()=>api('/api/submissions',{method:'PATCH',body:JSON.stringify({id:s.id,status:'rejected',views:0,reason:form['reason'+s.id]})}))}>Reject</button></>}</div>;}
