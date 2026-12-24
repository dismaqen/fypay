import {db,ensureSchema} from '@/lib/db'; import {currentUser,json} from '@/lib/auth';
export async function GET(){const u=await currentUser();if(!u)return json({error:'Login dulu'},401);await ensureSchema();
const {rows}=await db().query('SELECT s.*,c.title FROM submissions s JOIN campaigns c ON c.id=s.campaign_id WHERE s.user_id=$1 ORDER BY s.id DESC',[u.id]);return json({submissions:rows});}
export async function POST(req){const u=await currentUser();if(!u)return json({error:'Login dulu untuk join campaign'},401);const b=await req.json();
if(!/^https:\/\//.test(b.clip_url||''))return json({error:'Link klip harus https'},400);
const {rows}=await db().query('INSERT INTO submissions(campaign_id,user_id,clip_url,platform) VALUES($1,$2,$3,$4) RETURNING *',[b.campaign_id,u.id,b.clip_url,b.platform||'TikTok']);
return json({submission:rows[0]});}
