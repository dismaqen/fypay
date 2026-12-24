import bcrypt from 'bcryptjs'; import {db,ensureSchema} from '@/lib/db'; import {json,setSession} from '@/lib/auth';
export async function POST(req){
  const b=await req.json().catch(()=>null);
  if(!b||typeof b.email!=='string'||typeof b.password!=='string')return json({error:'Email dan password wajib diisi'},400);
  try{
    await ensureSchema();
    const {rows}=await db().query('SELECT * FROM users WHERE email=$1',[b.email.toLowerCase().trim()]);
    const u=rows[0];
    if(!u||!u.password_hash||!(await bcrypt.compare(b.password,u.password_hash)))return json({error:'Email/password salah'},401);
    if(!u.verified)return json({error:'Email belum terverifikasi. Masukkan kode verifikasi atau minta kode baru.'},403);
    await setSession(u);return json({ok:true,message:'Login berhasil'});
  }catch(e){console.error('login_failed',e.message);return json({error:'Server lagi bermasalah, coba lagi sebentar ya.'},500);}
}
