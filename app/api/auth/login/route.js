import bcrypt from 'bcryptjs'; import {db,ensureSchema} from '@/lib/db'; import {json,setSession} from '@/lib/auth';
export async function POST(req){await ensureSchema();const b=await req.json();
const {rows}=await db().query('SELECT * FROM users WHERE email=$1',[(b.email||'').toLowerCase()]);
const u=rows[0];if(!u||!u.password_hash||!(await bcrypt.compare(b.password||'',u.password_hash)))return json({error:'Email/password salah'},401);
if(!u.verified)return json({error:'Email belum terverifikasi'},403);await setSession(u);return json({ok:true});}
