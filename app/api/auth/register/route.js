import bcrypt from 'bcryptjs'; import crypto from 'crypto';
import {db,ensureSchema} from '@/lib/db'; import {json,sendVerifyEmail} from '@/lib/auth';
export async function POST(req){try{await ensureSchema();const b=await req.json();const email=(b.email||'').toLowerCase().trim();
if(!email||!b.password||b.password.length<6)return json({error:'Email dan password minimal 6 karakter wajib'},400);
const code=String(crypto.randomInt(100000,1000000));const hash=await bcrypt.hash(b.password,10);
const {rows}=await db().query(`INSERT INTO users(email,name,password_hash,role,verify_code,verify_expires) VALUES($1,$2,$3,$4,$5,now()+interval '15 minutes') ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name,password_hash=EXCLUDED.password_hash,role=EXCLUDED.role,verify_code=EXCLUDED.verify_code,verify_expires=EXCLUDED.verify_expires RETURNING id,email,verified`,[email,b.name||'',hash,b.role==='brand'?'brand':'clipper',code]);
const mail=await sendVerifyEmail(email,code);
return json({ok:true,pendingVerification:!rows[0].verified,emailSent:mail.sent,message:mail.sent?'Kode verifikasi terkirim ke email':'Akun dibuat, email belum terhubung: hubungi admin untuk aktivasi manual'});}catch(e){return json({error:e.message},500)}}
