import {db,ensureSchema} from '@/lib/db'; import {json,setSession} from '@/lib/auth';
export async function POST(req){await ensureSchema();const b=await req.json();
const {rows}=await db().query(`UPDATE users SET verified=true,verify_code=NULL WHERE email=$1 AND verify_code=$2 AND verify_expires>now() RETURNING id,email`,[(b.email||'').toLowerCase(),String(b.code||'')]);
if(!rows[0])return json({error:'Kode salah atau kedaluwarsa'},400);await setSession(rows[0]);return json({ok:true});}
