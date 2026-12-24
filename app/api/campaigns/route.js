import {db,ensureSchema} from '@/lib/db'; import {currentUser,json} from '@/lib/auth';
export async function GET(){try{await ensureSchema();const {rows}=await db().query("SELECT * FROM campaigns WHERE status='active' ORDER BY id DESC");return json({campaigns:rows})}catch(e){return json({campaigns:[],error:e.message})}}
export async function POST(req){const u=await currentUser();if(!u)return json({error:'Login dulu untuk buat campaign'},401);const b=await req.json();
if(!b.title||!b.rate_per_1000||!b.budget)return json({error:'Judul, rate, budget wajib'},400);
const {rows}=await db().query(`INSERT INTO campaigns(owner_id,brand_name,title,brief,hashtags,material_url,platforms,rate_per_1000,budget,min_views,max_views,deadline) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,[u.id,b.brand_name||u.name,b.title,b.brief||'',b.hashtags||'',b.material_url||'',b.platforms||'TikTok',b.rate_per_1000,b.budget,b.min_views||1000,b.max_views||2000000,b.deadline||null]);
return json({campaign:rows[0]});}
