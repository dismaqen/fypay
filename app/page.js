'use client';
import { useEffect, useState } from 'react';
const rp = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');
async function api(url, opt) { const r = await fetch(url, { headers: { 'content-type': 'application/json' }, ...opt }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Gagal'); return d; }
const statusLabel = s => ({active:'Aktif',pending_funding:'Menunggu dana',paused:'Jeda',ended:'Selesai',rejected:'Ditolak',pending:'Pending',approved:'Disetujui',paid:'Dibayar'}[s] || s);
export default function Page() {
  const [user,setUser]=useState(null),[campaigns,setCampaigns]=useState([]),[myCampaigns,setMyCampaigns]=useState([]);
  const [view,setView]=useState('home'),[msg,setMsg]=useState(''),[form,setForm]=useState({});
  const [admin,setAdmin]=useState(null),[subs,setSubs]=useState([]),[brandSubs,setBrandSubs]=useState([]),[wds,setWds]=useState([]);
  const set=(k,v)=>setForm(f=>({...f,[k]:v}));
  async function load(){
    const me=await api('/api/auth/me').catch(()=>({user:null})); setUser(me.user);
    const c=await api('/api/campaigns').catch(()=>({campaigns:[]})); setCampaigns(c.campaigns||[]);
    if(me.user){
      const [s,bs,mc,w]=await Promise.all([
        api('/api/submissions').catch(()=>({submissions:[]})),
        api('/api/submissions?scope=brand').catch(()=>({submissions:[]})),
        api('/api/campaigns?mine=1').catch(()=>({campaigns:[]})),
        api('/api/withdrawals').catch(()=>({withdrawals:[]}))]);
      setSubs(s.submissions||[]); setBrandSubs(bs.submissions||[]); setMyCampaigns(mc.campaigns||[]); setWds(w.withdrawals||[]);
      if(me.user.isAdmin) setAdmin(await api('/api/admin').catch(()=>null));
    }
  }
  useEffect(()=>{load();},[]);
  function needLogin(role){ if(!user){setForm(f=>({...f,role}));setView('auth');} else setView(role==='brand'?'brand':'campaigns'); }
  async function act(fn){setMsg('');try{const d=await fn();setMsg(d.message||'Berhasil');await load();return d;}catch(e){setMsg(e.message);}}
  const budget=Number(form.budget||0), fee=Math.floor(budget*0.10);
  return <div className="wrap">
    <nav><b style={{color:'#c8f542'}}>FYPAY</b><span className="sp"/>
      <button className="ghost" onClick={()=>setView('campaigns')}>Campaign</button>
      {user?<>
        {(user.role==='brand'||user.role==='both'||user.isAdmin)&&<button className="ghost" onClick={()=>setView('brand')}>Brand</button>}
        <button className="ghost" onClick={()=>{setForm(user);setView('profile');}}>Profil · {rp(user.balance)}</button>
        {user.isAdmin&&<button className="ghost" onClick={async()=>{setAdmin(await api('/api/admin'));setView('admin');}}>Admin</button>}
        <button className="ghost" onClick={()=>act(async()=>{await api('/api/auth/logout',{method:'POST'});setUser(null);setView('home');return{message:'Keluar'};})}>Keluar</button></>
      :<button onClick={()=>setView('auth')}>Masuk / Daftar</button>}
    </nav>
    {msg&&<p className="ok">{msg}</p>}
    {view==='home'&&<><section className="hero"><h1>Posting klip,<br/>dibayar dari <em>views.</em></h1>
      <p className="muted">Brand pasang campaign, clipper bikin klip TikTok, Reels, atau Shorts. Setiap 1.000 views terverifikasi jadi Rupiah. Fee platform 10% dari budget brand, kreator tidak dipotong.</p>
      <div className="cta"><button onClick={()=>needLogin('brand')}>Buat Campaign<br/><small>Brand — daftar akun dulu</small></button>
      <button className="ghost" onClick={()=>needLogin('clipper')}>Join Campaign<br/><small>Clipper — login/daftar dulu</small></button></div></section>
      <CampaignList campaigns={campaigns} user={user} needLogin={needLogin} form={form} set={set} act={act}/></>}
    {view==='campaigns'&&<><h2>Join Campaign</h2><CampaignList campaigns={campaigns} user={user} needLogin={needLogin} form={form} set={set} act={act}/>
      {user&&<div className="card"><h3>Klip saya</h3>{!subs.length&&<p className="muted">Belum ada klip.</p>}{subs.map(s=><p key={s.id}>{s.title} — {statusLabel(s.status)} — {Number(s.views).toLocaleString('id-ID')} views — {rp(s.payout)}</p>)}</div>}</>}
    {view==='auth'&&<div className="card"><h2>Daftar / Masuk</h2>
      <a href="/api/auth/google"><button style={{width:'100%'}}>Lanjut dengan Google</button></a><p className="muted">atau email</p>
      <label>Nama</label><input onChange={e=>set('name',e.target.value)}/>
      <label>Email</label><input type="email" onChange={e=>set('email',e.target.value)}/>
      <label>Password</label><input type="password" onChange={e=>set('password',e.target.value)}/>
      <label>Peran</label><select value={form.role||'clipper'} onChange={e=>set('role',e.target.value)}><option value="clipper">Clipper</option><option value="brand">Brand</option><option value="both">Keduanya</option></select>
      <button onClick={()=>act(async()=>{const d=await api('/api/auth/register',{method:'POST',body:JSON.stringify(form)});setView('verify');return d;})}>Daftar akun</button>{' '}
      <button className="ghost" onClick={()=>act(async()=>{await api('/api/auth/login',{method:'POST',body:JSON.stringify(form)});setView('home');return{message:'Login berhasil'};})}>Masuk</button></div>}
    {view==='verify'&&<div className="card"><h2>Verifikasi email</h2><p className="muted">Masukkan kode 6 digit yang dikirim ke email kamu. Kalau email belum terhubung, hubungi admin untuk aktivasi manual.</p>
      <label>Email</label><input value={form.email||''} onChange={e=>set('email',e.target.value)}/>
      <label>Kode</label><input inputMode="numeric" onChange={e=>set('code',e.target.value)}/>
      <button onClick={()=>act(async()=>{await api('/api/auth/verify',{method:'POST',body:JSON.stringify(form)});setView('home');return{message:'Email terverifikasi'};})}>Verifikasi</button></div>}
    {view==='brand'&&(user?<>
      <div className="card"><h2>Buat Campaign</h2>
      {[['brand_name','Nama brand'],['title','Judul campaign'],['brief','Brief'],['hashtags','Hashtag wajib'],['material_url','Link materi tanpa watermark'],['platforms','Platform (TikTok/Reels/Shorts)']].map(([k,l])=><div key={k}><label>{l}</label><input onChange={e=>set(k,e.target.value)}/></div>)}
      <label>Rate per 1.000 views (Rp)</label><input type="number" min="1" onChange={e=>set('rate_per_1000',e.target.value)}/>
      <label>Budget total brand (Rp, min 10.000)</label><input type="number" min="10000" onChange={e=>set('budget',e.target.value)}/>
      {budget>0&&<p className="muted">Fee platform 10%: {rp(fee)} · Budget kreator: {rp(budget-fee)} · Kreator tidak dipotong.</p>}
      <label>Min views untuk dibayar</label><input type="number" defaultValue="1000" onChange={e=>set('min_views',e.target.value)}/>
      <label>Max views per klip</label><input type="number" defaultValue="2000000" onChange={e=>set('max_views',e.target.value)}/>
      <label>Cap payout per klip (Rp, 0 = tanpa cap)</label><input type="number" defaultValue="0" onChange={e=>set('cap_payout',e.target.value)}/>
      <label>Deadline</label><input type="date" onChange={e=>set('deadline',e.target.value)}/>
      <p className="muted">Setelah dibuat, transfer budget manual ke admin. Campaign tampil ke clipper hanya setelah dana terkonfirmasi admin.</p>
      <button onClick={()=>act(async()=>{const d=await api('/api/campaigns',{method:'POST',body:JSON.stringify(form)});return d;})}>Buat campaign</button></div>
      <div className="card"><h3>Campaign saya</h3>{!myCampaigns.length&&<p className="muted">Belum ada campaign.</p>}
      {myCampaigns.map(c=>{const remaining=Number(c.creator_budget)-Number(c.spent)-Number(c.refunded_amount);return <div key={c.id} style={{borderTop:'1px solid #333',padding:'10px 0'}}>
        <p><b>{c.title}</b> — {statusLabel(c.status)}</p>
        <p className="muted">Budget {rp(c.budget)} · fee {rp(c.platform_fee)} · kreator {rp(c.creator_budget)} · terpakai {rp(c.spent)} · dana masuk {rp(c.funded_amount)} · sisa kreator {rp(remaining)}</p>
        {c.status==='pending_funding'&&<p className="muted">Menunggu transfer manual {rp(Number(c.budget)-Number(c.funded_amount))} dan konfirmasi admin.</p>}
        {remaining>0&&Number(c.funded_amount)>0&&<button className="ghost" onClick={()=>act(()=>api('/api/withdrawals',{method:'POST',body:JSON.stringify({kind:'brand_refund',campaign_id:c.id,amount:remaining})}))}>Tarik sisa budget {rp(remaining)}</button>}
      </div>;})}</div>
      <div className="card"><h3>Review klip campaign saya</h3>{!brandSubs.length&&<p className="muted">Belum ada klip masuk.</p>}
      {brandSubs.map(s=><p key={s.id}>{s.title} · {s.email} · <a href={s.clip_url} target="_blank" rel="noreferrer">lihat klip</a> · {statusLabel(s.status)} · {rp(s.payout)}
        {s.status==='pending'&&<><input placeholder="views terverifikasi" type="number" onChange={e=>set('views'+s.id,e.target.value)}/>
        <button onClick={()=>act(()=>api('/api/submissions',{method:'PATCH',body:JSON.stringify({id:s.id,status:'approved',views:form['views'+s.id]})}))}>Approve + bayar</button>{' '}
        <button className="ghost" onClick={()=>act(()=>api('/api/submissions',{method:'PATCH',body:JSON.stringify({id:s.id,status:'rejected',views:0})}))}>Reject</button></>}</p>)}</div>
    </>:<Gate go={()=>needLogin('brand')}/>)}
    {view==='profile'&&user&&<div className="card"><h2>Profil</h2><p>{user.email} · saldo {rp(user.balance)}</p>
      <label>Peran</label><select value={form.role||user.role} onChange={e=>set('role',e.target.value)}><option value="clipper">Clipper</option><option value="brand">Brand</option><option value="both">Keduanya</option></select>
      {[['name','Nama'],['tiktok','TikTok'],['youtube','YouTube'],['instagram','Instagram'],['payout_method','Metode payout (DANA/OVO/GoPay/Bank)'],['payout_account','Nomor akun payout']].map(([k,l])=><div key={k}><label>{l}</label><input value={form[k]||''} onChange={e=>set(k,e.target.value)}/></div>)}
      <button onClick={()=>act(()=>api('/api/auth/me',{method:'PUT',body:JSON.stringify(form)}))}>Simpan profil</button>
      <h3>Tarik saldo kreator</h3><label>Jumlah (min Rp10.000)</label><input type="number" onChange={e=>set('amount',e.target.value)}/>
      <button onClick={()=>act(()=>api('/api/withdrawals',{method:'POST',body:JSON.stringify({amount:form.amount})}))}>Tarik</button>
      <h3>Riwayat penarikan</h3>{!wds.length&&<p className="muted">Belum ada penarikan.</p>}
      {wds.map(w=><p key={w.id}>{w.kind==='brand_refund'?'Sisa budget brand':'Saldo kreator'} · {rp(w.amount)} · {w.method} {w.account} · {statusLabel(w.status)}{w.campaign_title?` · ${w.campaign_title}`:''}</p>)}
    </div>}
    {view==='admin'&&user?.isAdmin&&admin&&<div><h2>Admin</h2>
      <div className="card"><h3>Ringkasan dana</h3><p>Dana brand masuk {rp(admin.totals?.funded)} · fee platform {rp(admin.totals?.fees)} · payout kreator {rp(admin.totals?.spent)} · refund brand {rp(admin.totals?.refunded)}</p></div>
      <div className="card"><h3>User</h3>{admin.users.map(u=><p key={u.id}>{u.email} · {u.role} · {u.verified?'terverifikasi':'belum'} · {rp(u.balance)} {!u.verified&&<button onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'activateUser',id:u.id})}))}>Aktifkan</button>}</p>)}</div>
      <div className="card"><h3>Campaign & dana brand</h3>{admin.campaigns.map(c=><div key={c.id} style={{borderTop:'1px solid #333',padding:'10px 0'}}>
        <p><b>{c.title}</b> · {c.owner_email} · {statusLabel(c.status)}</p>
        <p className="muted">Budget {rp(c.budget)} · fee {rp(c.platform_fee)} · kreator {rp(c.creator_budget)} · masuk {rp(c.funded_amount)} · terpakai {rp(c.spent)} · refund {rp(c.refunded_amount)}</p>
        <input placeholder="nominal transfer masuk" type="number" onChange={e=>set('fund'+c.id,e.target.value)}/>
        <button onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'confirmFunding',id:c.id,amount:form['fund'+c.id]||c.budget})}))}>Konfirmasi dana masuk</button>{' '}
        {['paused','ended','rejected'].map(st=><button key={st} className="ghost" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'campaignStatus',id:c.id,status:st})}))}>{statusLabel(st)}</button>)}
      </div>)}</div>
      <div className="card"><h3>Review klip</h3>{admin.submissions.map(s=><p key={s.id}>{s.title} · {s.email} · <a href={s.clip_url} target="_blank" rel="noreferrer">klip</a> · {statusLabel(s.status)} · {rp(s.payout)}
        {s.status==='pending'&&<><input placeholder="views" type="number" onChange={e=>set('views'+s.id,e.target.value)}/>
        <button onClick={()=>act(()=>api('/api/submissions',{method:'PATCH',body:JSON.stringify({id:s.id,status:'approved',views:form['views'+s.id]})}))}>Approve</button>{' '}
        <button className="ghost" onClick={()=>act(()=>api('/api/submissions',{method:'PATCH',body:JSON.stringify({id:s.id,status:'rejected',views:0})}))}>Reject</button></>}</p>)}</div>
      <div className="card"><h3>Penarikan manual</h3>{admin.withdrawals.map(w=><p key={w.id}>{w.email} · {w.kind==='brand_refund'?'refund brand':'kreator'} · {rp(w.amount)} · {w.method} {w.account} · {statusLabel(w.status)}
        {w.status==='pending'&&<><button onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'withdrawal',id:w.id,status:'paid'})}))}>Tandai dibayar</button>{' '}
        <button className="ghost" onClick={()=>act(()=>api('/api/admin',{method:'POST',body:JSON.stringify({action:'withdrawal',id:w.id,status:'rejected'})}))}>Tolak</button></>}</p>)}</div>
    </div>}
    <footer className="muted" style={{padding:'30px 0'}}>FYPay — posting klip, dibayar dari views. · <a href="/privacy">Kebijakan Privasi</a> · <a href="/terms">Syarat &amp; Ketentuan</a></footer>
  </div>;
}
function Gate({go}){return <div className="card"><h2>Login dulu</h2><p className="muted">Buat campaign wajib daftar/login akun dulu.</p><button onClick={go}>Masuk / Daftar</button></div>;}
function CampaignList({campaigns,user,needLogin,form,set,act}){
  return <><h2>Campaign aktif</h2>{!campaigns.length&&<p className="muted">Belum ada campaign aktif.</p>}<div className="grid">
    {campaigns.map(c=><div className="card" key={c.id}><h3>{c.title}</h3><p className="muted">{c.brand_name} · {c.platforms}</p><p>{c.brief}</p>
      <p><b>{rp(c.rate_per_1000)}</b> / 1.000 views · sisa budget kreator {rp(Number(c.creator_budget)-Number(c.spent))}</p>
      <p className="muted">Min {Number(c.min_views).toLocaleString('id-ID')} views · max {Number(c.max_views).toLocaleString('id-ID')} views/klip{Number(c.cap_payout)>0?` · cap ${rp(c.cap_payout)}/klip`:''}{c.deadline?` · deadline ${c.deadline}`:''}</p>
      <p className="muted">{c.hashtags}</p>{c.material_url&&<p><a href={c.material_url} target="_blank" rel="noreferrer">Materi campaign</a></p>}
      {user?<><input placeholder="Link klip TikTok/Reels/Shorts" onChange={e=>set('clip'+c.id,e.target.value)}/>
        <button onClick={()=>act(()=>api('/api/submissions',{method:'POST',body:JSON.stringify({campaign_id:c.id,clip_url:form['clip'+c.id],platform:c.platforms})}))}>Join & submit klip</button></>
      :<button onClick={()=>needLogin('clipper')}>Join Campaign</button>}</div>)}
  </div></>;
}
