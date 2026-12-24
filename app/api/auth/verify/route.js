import {db,ensureSchema} from '@/lib/db'; import {json,setSession} from '@/lib/auth';
export async function POST(req){
  const b=await req.json().catch(()=>null);
  if(!b||typeof b.email!=='string'||!b.code)return json({error:'Email dan kode verifikasi wajib diisi'},400);
  try{
    await ensureSchema();
    const email=b.email.toLowerCase().trim();
    const {rows}=await db().query(`UPDATE users SET verified=true,verify_code=NULL,verify_attempts=0 WHERE email=$1 AND verify_code=$2 AND verify_expires>now() AND COALESCE(verify_attempts,0)<5 RETURNING id,email`,[email,String(b.code).trim()]);
    if(rows[0]){await setSession(rows[0]);return json({ok:true,message:'Email terverifikasi'});}
    const {rows:u}=await db().query('UPDATE users SET verify_attempts=COALESCE(verify_attempts,0)+1 WHERE email=$1 AND verified=false AND verify_code IS NOT NULL RETURNING verify_attempts',[email]);
    if(u[0]&&u[0].verify_attempts>=5){await db().query('UPDATE users SET verify_code=NULL WHERE email=$1',[email]);return json({error:'Terlalu banyak kode salah. Minta kode baru ya.'},429);}
    return json({error:'Kode salah atau kedaluwarsa'},400);
  }catch(e){console.error('verify_failed',e.message);return json({error:'Server lagi bermasalah, coba lagi sebentar ya.'},500);}
}
